// Owned WebRetro realm: seed the keyboard profile once, then preserve edits.
(()=>{'use strict';
 if(window.JamWebretro)return;
 let storageFacade,storageOverride=false;const config=window.jamWebretroData||{},storageKeys=new Set();let defaultsApplied=false,defaults=null,currentBindings=null,migrated=false;
 const prefix='sonic-jammed:keybinds:v14:'+String(config.scope||'/')+':'+String(config.system||config.core||'default'),marker=prefix+':installed';
 const desired={up:'up',down:'down',left:'left',right:'right',start:'enter',select:'rshift',a:'a',b:'s',x:'d',y:'z',l:'q',r:'e'};
 if(config.system==='md')Object.assign(desired,{y:'a',b:'s',a:'d',x:'z'});
 if(['sms','gg','ngp'].includes(config.system))Object.assign(desired,{b:'a',a:'s',y:'d',x:'z'});
 const action=key=>key.toLowerCase().replace(/^input_player1_|^player1_|^key_/,'');
 const numeric={38:{up:38,down:40,left:37,right:39,enter:13,rshift:16,a:65,s:83,d:68,z:90,q:81,e:69},273:{up:273,down:274,left:276,right:275,enter:13,rshift:303,a:97,s:115,d:100,z:122,q:113,e:101},82:{up:82,down:81,left:80,right:79,enter:40,rshift:229,a:4,s:22,d:7,z:29,q:20,e:8}};
 function transform(original){
  if(!original||typeof original!=='object'||Array.isArray(original))return {value:original,count:0};
  const result={...original},up=Object.entries(original).find(([key])=>action(key)==='up')?.[1],numberMap=numeric[up];let count=0;
  for(const [key,value] of Object.entries(original)){const next=desired[action(key)];if(!next)continue;if(typeof value==='string'){result[key]=/^Arrow|^Key|^ShiftRight$|^Enter$/.test(value)?({up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight',enter:'Enter',rshift:'ShiftRight'})[next]||'Key'+next.toUpperCase():value.length===1&&value===value.toUpperCase()?next.toUpperCase():next;count++}else if(typeof value==='number'&&numberMap){result[key]=numberMap[next];count++}}
  if(count>=6)return {value:result,count};
  // Some versions keep bindings inside a larger settings object. Touch only
  // the named keyboard field; retain unrelated preferences verbatim.
  for(const key of Object.keys(original))if(/keybind|keyboard|keymap/i.test(key)){const nested=transform(original[key]);if(nested.count>=6)return {value:{...original,[key]:nested.value},count:nested.count}}
  return {value:original,count:0};
 }
 function bindingRows(value){
  if(!value||typeof value!=='object')return [];
  const up=Object.entries(value).find(([key])=>action(key)==='up')?.[1],map=numeric[up],reverse=map?Object.fromEntries(Object.entries(map).map(([key,n])=>[n,key])):{};
  const names={up:'Up',down:'Down',left:'Left',right:'Right',a:'A',b:'B',x:'X',y:'Y',l:'L',r:'R',start:'Start',select:'Select'};
  const rows=Object.entries(value).filter(([key,item])=>names[action(key)]&&['number','string'].includes(typeof item)).map(([key,item])=>{let text=typeof item==='number'?(reverse[item]||String(item)):item;text=String(text).replace(/^Key/,'');if(text.length===1)text=text.toUpperCase();return [names[action(key)],text]});
  if(rows.length>=6)return rows;for(const key of Object.keys(value))if(/keybind|keyboard|keymap/i.test(key)){const nested=bindingRows(value[key]);if(nested.length)return nested}return [];
 }
 function publish(){if(!window.parent||window.parent===window)return;const rows=bindingRows(currentBindings||defaults);window.parent.postMessage({type:'jam-keyboard-status',configured:defaultsApplied||rows.length>=6,persisted:migrated},location.origin);if(rows.length)window.parent.postMessage({type:'jam-control-bindings',rows},location.origin)}
 function configureDefaults(original){const result=transform(original);defaultsApplied=result.count>=6;if(defaultsApplied)defaults=result.value;return result.value}
 const isKeyboardKey=key=>storageKeys.has(String(key))||/keybind|keymap|keyboard|(?:^|[_-])keys(?:$|[_-])/i.test(String(key));
 try{
  const store=window.localStorage,proto=window.Storage?.prototype;
  if(store&&proto){const get=proto.getItem,set=proto.setItem,remove=proto.removeItem;migrated=get.call(store,marker)==='1';
   function seed(key,raw){let parsed=null;try{parsed=raw===null?defaults:JSON.parse(raw)}catch{}let result=transform(parsed);if(result.count<6&&defaults)result=transform(defaults);if(result.count<6)return raw;const value=JSON.stringify(result.value);set.call(store,prefix+':'+key,value);set.call(store,marker,'1');migrated=true;currentBindings=result.value;return value}
   proto.getItem=function(key){if(this!==store||!isKeyboardKey(key))return get.call(this,key);let raw=get.call(this,prefix+':'+key);if(raw===null&&!migrated)raw=get.call(this,key);if(!migrated)raw=seed(key,raw);if(raw!==null)try{currentBindings=JSON.parse(raw)}catch{}return raw};
   proto.setItem=function(key,value){if(this!==store||!isKeyboardKey(key))return set.call(this,key,value);let raw=String(value);if(!migrated){const seeded=seed(key,raw);if(seeded!==null)raw=seeded}set.call(this,prefix+':'+key,raw);try{currentBindings=JSON.parse(raw)}catch{}publish()};
   proto.removeItem=function(key){return remove.call(this,this===store&&isKeyboardKey(key)?prefix+':'+key:key)};
   storageFacade=new Proxy(store,{get(target,key){if(typeof key==='string'&&isKeyboardKey(key))return target.getItem(key);const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value},set(target,key,value){if(typeof key==='string'&&isKeyboardKey(key)){target.setItem(key,value);return true}return Reflect.set(target,key,value,target)},deleteProperty(target,key){if(typeof key==='string'&&isKeyboardKey(key)){target.removeItem(key);return true}return Reflect.deleteProperty(target,key)}});
   try{Object.defineProperty(window,'localStorage',{configurable:true,get:()=>storageFacade});storageOverride=true}catch{}
  }
 }catch{ /* Storage denial keeps defaults usable without claiming persistence. */ }
 function advisory(value){const text=String(value);return /\bchrome\b/i.test(text)&&/best|better|optimal|recommend/i.test(text)&&/performance|experience|results|browser/i.test(text)&&!/not supported|unsupported|failed|error|security|permission|SharedArrayBuffer/i.test(text)}
 const alert=window.alert?.bind(window),confirm=window.confirm?.bind(window);if(alert)window.alert=value=>{if(!advisory(value))return alert(value)};if(confirm)window.confirm=value=>advisory(value)?true:confirm(value);
 window.JamWebretro={storage:storageFacade,configureDefaults,registerStorageKeys:keys=>keys.forEach(key=>storageKeys.add(key)),inspect:()=>({defaultsApplied,persisted:migrated,storageOverride,system:config.system}),isPerformanceAdvisory:advisory};
 window.addEventListener('load',publish);
 function removeAdvisories(){for(const node of document.querySelectorAll?.('[role="dialog"],.jswindow,.jswindowcontainer')||[])if(advisory(node.textContent))node.remove()}
 document.addEventListener('DOMContentLoaded',()=>{removeAdvisories();if(typeof MutationObserver==='function')new MutationObserver(removeAdvisories).observe(document.body,{childList:true,subtree:true})});
})();
