// Owned game frames only. Keep a connected Player 1 while menus neutralise input.
(()=>{'use strict';
 if(window.JamGamepads)return;
 const webretro=!!window.jamWebretroData;
 const ds=window.jamWebretroData?.system==='nds';
 const reconnectGraceMs=1000;
 const nativeRead=typeof navigator.getGamepads==='function'?navigator.getGamepads.bind(navigator):()=>[];
 const add=window.addEventListener.bind(window),remove=window.removeEventListener.bind(window),synthetic=new WeakSet(),listeners=new Map();
 const configPaths=new Set(['/retroarch.cfg','/home/web_user/retroarch/userdata/retroarch.cfg','/home/web_user/retroarch/retroarch.cfg','/home/web_user/.config/retroarch/retroarch.cfg']);
 let supplied=null,suppliedAt=0,preferred=null,blocked=false,releaseGate=false,slots=[],topology='',disposed=false,override=false,announcing=false;
 let configWrites=0,moduleConfigured=false,configuredModules=new WeakSet(),configuredFS=new WeakSet();
 let webretroPad=null,missingSince=null;
 const key=p=>String(p.index)+':'+p.id;
 const active=p=>Array.from(p?.buttons||[]).some(b=>b?.pressed||b?.value>.5)||Array.from(p?.axes||[]).some(a=>Math.abs(a)>.3);
 function rawGamepads(){try{return Array.from(nativeRead()||[]).filter(p=>p&&p.connected!==false)}catch{return []}}
 function validPads(values){return Array.isArray(values)&&values.length<=16&&values.every(p=>p&&Number.isInteger(p.index)&&p.index>=0&&typeof p.id==='string'&&p.id.length<=1024&&Array.isArray(p.axes)&&p.axes.length<=8&&p.axes.every(Number.isFinite)&&Array.isArray(p.buttons)&&p.buttons.length<=32&&p.buttons.every(b=>b&&typeof b.pressed==='boolean'&&Number.isFinite(b.value)))}
 function copy(p,index,neutral,connected=true){
  const buttons=Array.from(p.buttons||[],b=>({pressed:!neutral&&!!b.pressed,touched:!neutral&&!!b.touched,value:neutral?0:Number(b.value)||0}));
  if(p.mapping==='standard'){
   while(buttons.length<16)buttons.push({pressed:false,touched:false,value:0});
   const directions={12:(p.axes[1]||0)<-.5,13:(p.axes[1]||0)>.5,14:(p.axes[0]||0)<-.5,15:(p.axes[0]||0)>.5};
   for(const [button,pressed] of Object.entries(directions))if(pressed&&!neutral)buttons[button]={pressed:true,touched:true,value:1};
  }
  return {id:p.id,index,connected,mapping:p.mapping||'',timestamp:neutral?performance.now():p.timestamp||0,
   axes:Array.from(p.axes||[],a=>neutral?0:a),buttons,vibrationActuator:p.vibrationActuator||null};
 }
 function emit(type,pad,callback){
  let event;try{event=new GamepadEvent(type,{gamepad:pad})}catch{event=new Event(type);Object.defineProperty(event,'gamepad',{value:pad})}
  synthetic.add(event);if(callback){if(typeof callback==='function')callback.call(window,event);else callback?.handleEvent?.(event)}else window.dispatchEvent(event);
 }
 function refreshWebretro(now){
  const pads=supplied&&now-suppliedAt<250?supplied:rawGamepads();
  const selected=pads.find(p=>key(p)===preferred)||pads[0];
  let current=webretroPad&&pads.find(p=>key(p)===key(webretroPad));
  if(!current&&webretroPad){
   // A browser can expose the same model at a new physical index on reattach.
   // Keep the virtual slot and mapping when there is one unambiguous match.
   const matches=pads.filter(p=>p.id===webretroPad.id&&p.mapping===webretroPad.mapping);
   if(matches.length===1)current=matches[0];
  }
  if(current){
   webretroPad=current;
   missingSince=null;
  }else if(webretroPad){
   missingSince??=now;
   if(!disposed&&(document.hidden||now-missingSince<reconnectGraceMs)){
    slots=[copy(webretroPad,0,true)];
    return slots;
   }
  }
  const previous=webretroPad;
  const next=disposed?null:current||selected||null;
  webretroPad=next;
  missingSince=null;
  if(releaseGate&&next&&!active(next))releaseGate=false;
  slots=next?[copy(next,0,blocked||releaseGate||document.hidden)]:[];
  if(previous&&!current)emit('gamepaddisconnected',copy(previous,0,true,false));
  if(next&&!current)emit('gamepadconnected',slots[0]);
  return slots;
 }
 function refresh(){
  if(webretro)return refreshWebretro(performance.now());
  let pads=supplied&&performance.now()-suppliedAt<250?supplied:rawGamepads();
  const primary=pads.find(p=>key(p)===preferred)||pads[0];if(primary)pads=[primary,...pads.filter(p=>p!==primary)];
  if(releaseGate&&!pads.some(active))releaseGate=false;
  const neutral=blocked||releaseGate||document.hidden,next=pads.map((p,i)=>copy(p,i,neutral));
  const shape=pads.map(p=>key(p)).join('|');
  if(shape!==topology){
   const before=slots;slots=next;topology=shape;
   if(!announcing){announcing=true;try{for(const pad of before)emit('gamepaddisconnected',pad);for(const pad of next)emit('gamepadconnected',pad)}finally{announcing=false}}
  }else slots=next;
  return slots;
 }
 try{Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>refresh()});override=true}catch{}
 function publish(){if(parent!==window)parent.postMessage({type:'jam-controller-status',status:inspect()},location.origin)}
 function inspect(){return {available:override,connected:slots.length,primary:slots[0]?.id||null,blocked:blocked||releaseGate,player:slots.length?1:null,moduleConfigured,configWrites}}
 function setBlocked(value){const next=!!value;if(blocked&&!next)releaseGate=true;blocked=next;refresh()}
 function update(state){if(!state||!validPads(state.pads))return false;supplied=state.pads;suppliedAt=performance.now();preferred=typeof state.primary==='string'?state.primary:null;setBlocked(state.blocked);return true}
 // Replay an already-visible pad to consumers that install their listener after
 // startup. This avoids waiting for a physical disconnect/connect event.
 window.addEventListener=function(type,callback,options){
  if(type!=='gamepadconnected'||!callback)return add(type,callback,options);
  const capture=typeof options==='boolean'?options:!!options?.capture;
  let registrations=listeners.get(callback);if(!registrations){registrations=new Map();listeners.set(callback,registrations)}
  if(registrations.has(capture)||options?.signal?.aborted)return;
  refresh();const record={active:true,delivered:false,wrapped(event){if(!record.active)return;record.delivered=true;if(options?.once){record.active=false;registrations.delete(capture);remove(type,record.wrapped,options)}if(typeof callback==='function')callback.call(window,event);else callback.handleEvent?.(event)}};
  registrations.set(capture,record);add(type,record.wrapped,options);
  options?.signal?.addEventListener('abort',()=>{record.active=false;registrations.delete(capture)},{once:true});
  queueMicrotask(()=>{if(disposed||!record.active||record.delivered)return;refresh();if(!record.delivered)for(const pad of slots){if(!record.active)break;emit(type,pad,record.wrapped)}});
 };
 window.removeEventListener=function(type,callback,options){if(type==='gamepadconnected'){const registrations=listeners.get(callback),capture=typeof options==='boolean'?options:!!options?.capture,record=registrations?.get(capture);if(record){record.active=false;registrations.delete(capture);return remove(type,record.wrapped,options)}}return remove(type,callback,options)};
 // Translate real browser topology events into the same normalised slots used
 // by polling, rather than mixing physical and emulated Player 1 indices.
 for(const type of ['gamepadconnected','gamepaddisconnected'])add(type,event=>{
  if(synthetic.has(event)||!override)return;
  event.stopImmediatePropagation();
  // In WebRetro the next forwarded sample or native poll confirms the change.
  // Clearing the parent source here can expose a different physical index.
  if(!webretro)supplied=null;
  refresh();publish();
 },true);
 add('message',event=>{if(event.source!==parent||event.origin!==location.origin)return;if(event.data?.type==='jam-controller-state')update(event.data.state)});
 document.addEventListener('visibilitychange',()=>{releaseGate=true;missingSince=null;refresh()});
 document.addEventListener('keydown',event=>{
  if(event.ctrlKey&&event.shiftKey&&!event.altKey&&!event.metaKey&&event.code==='Backspace'&&!event.repeat){event.preventDefault();event.stopImmediatePropagation();if(parent!==window)parent.postMessage({type:'jam-return-menu'},location.origin)}
 },true);
 function forceConfig(data){
  if(ArrayBuffer.isView(data)){try{const next=forceConfig(new TextDecoder('utf-8',{fatal:true}).decode(data));return new TextEncoder().encode(next)}catch{return data}}
  if(typeof data!=='string')return data;
  let result=data;for(const [name,value] of [['input_player1_joypad_index','0'],['input_autodetect_enable','true']]){
   const expression=new RegExp('^\\s*'+name+'\\s*=.*$','gm'),line=name+' = "'+value+'"';
   result=expression.test(result)?result.replace(expression,line):result.replace(/\n?$/,'\n')+line+'\n';
  }return result;
 }
 const isConfig=path=>typeof path==='string'&&/(?:^|\/)retroarch\.cfg$/.test(path);
 function configureDSTouch(fs,path,data){
  if(!ds||typeof fs.readFile!=='function'||typeof fs.writeFile!=='function')return;
  try{
   const config=typeof data==='string'?data:new TextDecoder().decode(data);
   const parent=path.includes('/')?path.slice(0,path.lastIndexOf('/')+1):'';
   const configuredPath=config.match(/^\s*core_options_path\s*=\s*"([^"]+)"/m)?.[1];
   const optionsFile=configuredPath?.startsWith('/')?configuredPath:parent+(configuredPath||'retroarch-core-options.cfg');
   if(isConfig(optionsFile))return;
   let options='';
   try{options=fs.readFile(optionsFile,{encoding:'utf8'})}catch{}
   if(!/^\s*melonds_touch_mode\s*=/m.test(options)){
    fs.writeFile(optionsFile,options.replace(/\n?$/,'\n')+'melonds_touch_mode = "Touch"\n');
   }
  }catch{
   // The emulator's Core Options remain available if its config is read-only.
  }
 }
 function hookFS(fs){
  if(!fs)return;
  if(!configuredFS.has(fs)){
   configuredFS.add(fs);
   if(typeof fs.writeFile==='function'){
    const write=fs.writeFile;
    fs.writeFile=function(path,data,...args){
     if(!isConfig(path))return write.call(this,path,data,...args);
     configPaths.add(path);
     const config=forceConfig(data);
     const result=write.call(this,path,config,...args);
     configureDSTouch(this,path,config);
     configWrites++;
     return result;
    };
   }
   if(typeof fs.createDataFile==='function'){
    const create=fs.createDataFile;
    fs.createDataFile=function(parent,name,data,...args){
     if(name!=='retroarch.cfg')return create.call(this,parent,name,data,...args);
     const config=forceConfig(data);
     const result=create.call(this,parent,name,config,...args);
     if(typeof parent==='string'){
      const path=parent.replace(/\/$/,'')+'/'+name;
      configPaths.add(path);
      configureDSTouch(this,path,config);
     }
     configWrites++;
     return result;
    };
   }
  }
  if(!fs.readFile||!fs.writeFile)return;
  for(const path of configPaths)try{
   const text=fs.readFile(path,{encoding:'utf8'}),next=forceConfig(text);
   if(next!==text)fs.writeFile(path,next);
   else configureDSTouch(fs,path,next);
  }catch{}
 }
 function configureModule(module){
  if(!module||configuredModules.has(module))return module;configuredModules.add(module);moduleConfigured=true;
  const existing=typeof module.preRun==='function'?[module.preRun]:Array.isArray(module.preRun)?module.preRun:[];
  module.preRun=[...existing,()=>{hookFS(module.FS||(typeof FS!=='undefined'?FS:null));refresh()}];return module;
 }
 window.JamGamepads={rawGamepads,update,setBlocked,inspect,refresh,configureModule,forceConfig};
 // WebRetro's initializer calls this before loading its selected core. No
 // module setter or existing runtime callback is replaced.
 window.JamWebretroController={configureModule};
 add('load',()=>{refresh();publish()});
 add('pagehide',()=>{disposed=true;supplied=[];blocked=true;refresh()});
 let last='';function poll(){if(disposed)return;
  if(window.jamWebretroData)try{const module=typeof Module!=='undefined'?Module:window.Module;if(module){configureModule(module);const fs=module.FS||(typeof FS!=='undefined'?FS:null);if(fs&&!configuredFS.has(fs))hookFS(fs)}}catch{}
  refresh();const status=JSON.stringify(inspect());if(status!==last){last=status;publish()}requestAnimationFrame(poll)}requestAnimationFrame(poll);
})();
