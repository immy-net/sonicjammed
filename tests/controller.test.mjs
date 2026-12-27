import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {padKey,mergeGamepads,selectPrimary,snapshotPad,createExitGesture,createCursorIdle} from '../gamepad-state.mjs';
import {prepareWebretroController,prepareWebretroScript} from '../webretro-config.mjs';
import {prepareWebretroHTML} from '../webretro-host.mjs';
import {KEYS,loadMap,pressed} from '../pad-map.mjs';

const pad=(index=3,id='DualSense',pressed=[],axes=[0,0,0,0])=>({index,id,connected:true,mapping:'standard',timestamp:10,axes,buttons:Array.from({length:18},(_,i)=>({pressed:pressed.includes(i),touched:pressed.includes(i),value:pressed.includes(i)?1:0}))});
async function realm(initial=[],webretro=false){
 let raw=initial,time=0;const tasks=[],frames=[],messages=[],events=new EventTarget(),docEvents=new EventTarget(),document={hidden:false,addEventListener:docEvents.addEventListener.bind(docEvents)},parent={postMessage:(...args)=>messages.push(args)};
 const context={window:null,parent,navigator:{getGamepads:()=>raw},document,location:{origin:'https://jam.example'},Event,WeakSet,Map,Set,TextEncoder,TextDecoder,performance:{now:()=>time},queueMicrotask:fn=>tasks.push(fn),requestAnimationFrame:fn=>frames.push(fn),
  addEventListener:events.addEventListener.bind(events),removeEventListener:events.removeEventListener.bind(events),dispatchEvent:events.dispatchEvent.bind(events)};context.window=context;
 if(webretro)context.jamWebretroData={};
 vm.runInNewContext(await readFile(new URL('../gamepad-bridge.js',import.meta.url),'utf8'),context);
 const event=(type,fields={})=>{const event=new Event(type,{cancelable:true});for(const [key,value] of Object.entries(fields))Object.defineProperty(event,key,{value});return event};
 return {context,bridge:context.JamGamepads,messages,event,raw:value=>{raw=value},time:value=>{time=value},flush(){while(tasks.length)tasks.shift()()},step(){frames.shift()?.()},message(data,origin='https://jam.example',source=parent){events.dispatchEvent(event('message',{data,origin,source}))},key(fields){const e=event('keydown',fields);docEvents.dispatchEvent(e);return e},visibility(hidden){document.hidden=hidden;docEvents.dispatchEvent(event('visibilitychange'))}};
}

test('controller selection handles sparse slots, chooses newly connected pads and preserves the active pad',()=>{
 const a=pad(3,'A'),b=pad(7,'B'),busy=pad(7,'B',[0]);
 const merged=mergeGamepads([null,null,null,a],[a,null,b]);assert.equal(merged.length,2);assert.equal(selectPrimary(merged,null),a);assert.equal(selectPrimary(merged,padKey(a),padKey(b)),b);assert.equal(selectPrimary(merged,padKey(b)),b);assert.equal(selectPrimary([a,busy],padKey(a)),busy);assert.equal(selectPrimary([a],padKey(b)),a);
 const snapshot=snapshotPad(a);assert.notEqual(snapshot.buttons,a.buttons);assert.equal(snapshot.index,3);assert.equal(snapshot.mapping,'standard');
 const released={...pad(3,'A'),timestamp:100},stale={...pad(3,'A',[0]),timestamp:50};assert.equal(mergeGamepads([released],[stale])[0],released,'stale pressed input cannot overwrite a newer release');
});
test('the right-stick pointer expires exactly one second after its last movement',()=>{
 const idle=createCursorIdle();assert.equal(idle.visible(0),false);idle.move(10);assert.equal(idle.visible(1009),true);assert.equal(idle.visible(1010),false);idle.move(2000);assert.equal(idle.visible(2500),true);idle.hide();assert.equal(idle.visible(2500),false);
});
test('return needs a continuous one-second Select+Start hold and fires once until released',()=>{
 const gesture=createExitGesture(),both=pad(3,'A',[8,9]);assert.equal(gesture.update(both,0).fire,false);assert.equal(gesture.update(both,999).fire,false);assert.equal(gesture.update(both,1000).fire,true);assert.equal(gesture.update(both,2000).fire,false);gesture.update(pad(),2100);assert.equal(gesture.update(both,2200).fire,false);assert.equal(gesture.update(both,3200).fire,true);
 gesture.update(both,4000);assert.equal(gesture.update(pad(7,'B',[8,9]),5000).fire,false);assert.equal(gesture.update(both,6000,false).held,false);
});
test('an already connected physical pad becomes Player 1 before a late core listener is installed',async()=>{
 const h=await realm([null,null,null,pad()]),received=[];assert.equal(h.context.navigator.getGamepads()[0].index,0);assert.equal(h.context.navigator.getGamepads()[0].id,'DualSense');h.context.addEventListener('gamepadconnected',e=>received.push(e.gamepad));h.flush();assert.equal(received.length,1);assert.equal(received[0].index,0);assert.equal(h.bridge.rawGamepads()[0].index,3);assert.equal(h.bridge.inspect().available,true);
});
test('parent input reaches a child whose own Gamepad API is still empty; forged messages are ignored',async()=>{
 const h=await realm(),snapshot=snapshotPad(pad(7,'Xbox',[0],[1,0,0,0])),state={pads:[snapshot],primary:padKey(snapshot),blocked:false};
 h.message({type:'jam-controller-state',state},'https://evil.example');assert.equal(h.context.navigator.getGamepads().length,0);h.message({type:'jam-controller-state',state},'https://jam.example',{});assert.equal(h.context.navigator.getGamepads().length,0);
 h.message({type:'jam-controller-state',state});const read=h.context.navigator.getGamepads()[0];assert.equal(read.id,'Xbox');assert.equal(read.index,0);assert.equal(read.buttons[0].pressed,true);assert.equal(read.axes[0],1);assert.equal(h.bridge.update({pads:[{id:'malformed'}]}),false);
 assert.equal(read.buttons[15].pressed,true,'standard left stick also drives the D-pad');assert.equal(read.buttons[14].pressed,false);
});
test('quick-menu blocking keeps the controller connected, releases input and waits for held controls on resume',async()=>{
 const raw=pad(3,'A',[0],[1,0,0,0]),h=await realm([raw]),connect=[],disconnect=[];h.context.addEventListener('gamepadconnected',e=>connect.push(e.gamepad));h.context.addEventListener('gamepaddisconnected',e=>disconnect.push(e.gamepad));h.flush();
 h.bridge.setBlocked(true);let read=h.context.navigator.getGamepads()[0];assert.equal(read.connected,true);assert.equal(read.buttons[0].pressed,false);assert.equal(read.axes[0],0);h.bridge.setBlocked(false);assert.equal(h.context.navigator.getGamepads()[0].buttons[0].pressed,false,'held input is gated');
 h.raw([pad(3,'A')]);h.bridge.refresh();h.raw([raw]);assert.equal(h.context.navigator.getGamepads()[0].buttons[0].pressed,true);assert.equal(connect.length,1);assert.equal(disconnect.length,0);
});
test('primary switching and unplugging update core topology without a physical reconnect',async()=>{
 const a=pad(3,'A'),b=pad(7,'B'),h=await realm([a,b]),connected=[],disconnected=[];h.context.addEventListener('gamepadconnected',e=>connected.push(e.gamepad.id));h.context.addEventListener('gamepaddisconnected',e=>disconnected.push(e.gamepad.id));h.flush();assert.deepEqual(connected,['A','B']);
 h.bridge.update({pads:[snapshotPad(a),snapshotPad(b)],primary:padKey(b),blocked:false});assert.equal(h.context.navigator.getGamepads()[0].id,'B');assert.deepEqual(disconnected,['A','B']);assert.deepEqual(connected,['A','B','B','A']);h.raw([]);h.bridge.update({pads:[],primary:null,blocked:false});assert.equal(h.context.navigator.getGamepads().length,0);
});
test('WebRetro keeps one Player 1 through alternating browser indices and missed samples',async()=>{
 const first=pad(3,'DualSense',[0]),other=pad(7,'DualSense'),h=await realm([first],true);
 const changes=[];
 h.context.addEventListener('gamepadconnected',event=>changes.push(['connect',event.gamepad.index]));
 h.context.addEventListener('gamepaddisconnected',event=>changes.push(['disconnect',event.gamepad.index]));
 h.flush();
 const feed=(...pads)=>h.bridge.update({pads:pads.map(snapshotPad),primary:padKey(pads.at(-1)),blocked:false});
 const slots=()=>h.context.navigator.getGamepads();
 for(let i=1;i<=200;i++){
  h.time(i*20);
  if(i%4===0){
   feed();
   assert.equal(slots()[0].buttons[0].pressed,false);
  }else{
   feed(...(i%4===1?[first,other]:[other]));
  }
  assert.equal(slots().length,1);
  assert.equal(slots()[0].index,0);
 }
 assert.deepEqual(changes,[['connect',0]]);
});
test('WebRetro resumes input after reconnect and adopts another pad after a sustained disconnect',async()=>{
 const first=pad(3,'DualSense',[0]),other=pad(7,'Xbox',[1]),h=await realm([first],true),changes=[];
 for(const type of ['gamepadconnected','gamepaddisconnected'])h.context.addEventListener(type,event=>changes.push([type,event.gamepad.index,event.gamepad.id,event.gamepad.connected]));
 h.flush();
 h.time(100);h.raw([]);assert.equal(h.bridge.refresh()[0].buttons[0].pressed,false);
 h.time(800);h.raw([pad(5,'DualSense',[0])]);assert.equal(h.bridge.refresh()[0].buttons[0].pressed,true);
 h.time(900);h.raw([other]);assert.equal(h.bridge.refresh()[0].id,'DualSense');
 h.time(1899);assert.equal(h.bridge.refresh()[0].buttons[1].pressed,false);
 h.time(1900);const slots=h.bridge.refresh();assert.equal(slots[0].id,'Xbox');assert.equal(slots[0].buttons[1].pressed,true);
 assert.deepEqual(changes,[['gamepadconnected',0,'DualSense',true],['gamepaddisconnected',0,'DualSense',false],['gamepadconnected',0,'Xbox',true]]);
});
test('gamepad listener replay respects once, explicit removal, AbortSignal and duplicate listener registration',async()=>{
 const h=await realm([pad()]);let once=0,removed=0,aborted=0,duplicate=0;const a=()=>once++,b=()=>removed++,c=()=>aborted++,d=()=>duplicate++;const controller=new AbortController();
 h.context.addEventListener('gamepadconnected',a,{once:true});h.context.addEventListener('gamepadconnected',b);h.context.removeEventListener('gamepadconnected',b);h.context.addEventListener('gamepadconnected',c,{signal:controller.signal});controller.abort();h.context.addEventListener('gamepadconnected',d);h.context.addEventListener('gamepadconnected',d);h.flush();assert.deepEqual([once,removed,aborted,duplicate],[1,0,0,1]);
 h.raw([]);h.bridge.refresh();h.raw([pad()]);h.bridge.refresh();assert.deepEqual([once,removed,aborted,duplicate],[1,0,0,2]);
});
test('backgrounding releases controls and focus return does not replay buttons still held',async()=>{
 const h=await realm([pad(3,'A',[0])]);h.visibility(true);assert.equal(h.context.navigator.getGamepads()[0].buttons[0].pressed,false);h.visibility(false);assert.equal(h.context.navigator.getGamepads()[0].buttons[0].pressed,false);h.raw([pad(3,'A')]);h.bridge.refresh();h.raw([pad(3,'A',[0])]);assert.equal(h.context.navigator.getGamepads()[0].buttons[0].pressed,true);
});
test('owned-frame return shortcut is forwarded once and leaves ordinary Backspace alone',async()=>{
 const h=await realm();assert.equal(h.key({ctrlKey:false,shiftKey:false,code:'Backspace'}).defaultPrevented,false);const e=h.key({ctrlKey:true,shiftKey:true,code:'Backspace'});assert.equal(e.defaultPrevented,true);h.key({ctrlKey:true,shiftKey:true,code:'Backspace',repeat:true});assert.equal(h.messages.filter(([message])=>message.type==='jam-return-menu').length,1);
});
test('RetroArch config forces auto-detection and Player 1 while preserving keybinds and existing preRun hooks',async()=>{
 const h=await realm(),files=new Map([['/retroarch.cfg','input_player1_joypad_index = "4"\ninput_autodetect_enable = "false"\ninput_player1_a = "k"\naudio_volume = "-6"\n']]);let existing=0;
 const fs={readFile:path=>{if(!files.has(path))throw Error();return files.get(path)},writeFile:(path,data)=>files.set(path,data),createDataFile:(path,name,data)=>files.set(path+'/'+name,data)};
 const module={FS:fs,preRun:()=>existing++};assert.equal(h.bridge.configureModule(module),module);for(const hook of module.preRun)hook();assert.equal(existing,1);assert.match(files.get('/retroarch.cfg'),/joypad_index = "0"/);assert.match(files.get('/retroarch.cfg'),/autodetect_enable = "true"/);assert.match(files.get('/retroarch.cfg'),/input_player1_a = "k"/);assert.match(files.get('/retroarch.cfg'),/audio_volume = "-6"/);
 fs.writeFile('/settings.ini','untouched');assert.equal(files.get('/settings.ini'),'untouched');fs.writeFile('/retroarch.cfg',new TextEncoder().encode('input_player1_joypad_index = "9"'));assert.match(new TextDecoder().decode(files.get('/retroarch.cfg')),/joypad_index = "0"/);
 fs.createDataFile('/new','retroarch.cfg','input_autodetect_enable = "false"');assert.match(files.get('/new/retroarch.cfg'),/autodetect_enable = "true"/);assert.ok(h.bridge.inspect().configWrites>=3);
});
test('WebRetro runtime initializer and early HTML injection install the bridge before core setup',()=>{
 const input='var Module={preRun:[()=>{window.old=true}],nested:{label:"}"}};window.value=Module;',prepared=prepareWebretroController(input);assert.equal(prepared.patched,true);let seen=0;const context={window:{JamWebretroController:{configureModule(module){seen++;return module}}}};vm.runInNewContext(prepared.source,context);assert.equal(seen,1);assert.equal(context.window.value.preRun.length,1);assert.deepEqual(prepareWebretroController('let unrelated={};'),{source:'let unrelated={};',patched:false});
 const full=prepareWebretroScript('var defaultKeybinds={up:"up",down:"down"};'+input);assert.match(full.source,/JamWebretro\.configureDefaults/);assert.match(full.source,/JamWebretroController/);
 const html=prepareWebretroHTML('<head></head><body><input id="upload"><script src="assets/base.js"></script></body>','https://cdn.example/','https://jam.example/project/webretro-bridge.js');assert.ok(html.indexOf('gamepad-bridge.js')<html.indexOf('assets/base.js'));
});
test('controller and music browsing updates preserve the source catalogue, artwork, movies, native engines and storage helpers byte for byte',async()=>{
 const root=new URL('../',import.meta.url),report=JSON.parse(await readFile(new URL('BUILD19-ASSET-CHECKS.json',root),'utf8'));
 assert.ok(report.files.some(item=>item.file==='music-catalogue.json'));
 const updatedMusicUi=new Set(['music-ui.mjs','music.css']);
 for(const item of report.files.filter(item=>!updatedMusicUi.has(item.file))){const bytes=await readFile(new URL(item.file,root));assert.equal(bytes.length,item.bytes,item.file);assert.equal(createHash('sha256').update(bytes).digest('hex'),item.sha256,item.file)}
});
test('late runtime discovery still configures the owned WebRetro module when its initializer shape is unfamiliar',async()=>{
 const h=await realm();h.context.jamWebretroData={};h.context.Module={FS:{readFile(){throw Error()},writeFile(){}},preRun:[]};h.step();assert.equal(h.bridge.inspect().moduleConfigured,true);assert.equal(h.context.Module.preRun.length,1);
 const expression='var Module={pattern:/}/,preRun:[]};';assert.doesNotThrow(()=>new vm.Script(prepareWebretroController(expression).source));
});
test('native key mirroring releases held keys on menu blocking and disconnect',async()=>{
 let device=pad(3,'A',[0]),blocked=false;const keys=[],frames=[],canvas={dispatchEvent:event=>keys.push([event.type,event.code])};
 const context={window:null,document:{hidden:false,getElementById:()=>canvas},navigator:{getGamepads:()=>device?[device]:[]},JamGamepads:{inspect:()=>({blocked})},KEYS,loadMap,pressed,KeyboardEvent:class{constructor(type,options){this.type=type;Object.assign(this,options)}},requestAnimationFrame:fn=>frames.push(fn)};context.window=context;
 vm.runInNewContext((await readFile(new URL('../pad-keys.mjs',import.meta.url),'utf8')).replace(/^import .*?;\s*$/gm,''),context);frames.shift()();assert.deepEqual(keys,[['keydown','KeyA']]);blocked=true;frames.shift()();assert.deepEqual(keys.at(-1),['keyup','KeyA']);blocked=false;frames.shift()();assert.deepEqual(keys.at(-1),['keydown','KeyA']);device=null;frames.shift()();assert.deepEqual(keys.at(-1),['keyup','KeyA']);
});
