import {readSave,writeSave} from './save-store.mjs';
const SAVE_NAMES=['SData.bin','SGame.bin','UData.bin','settings.ini'];
export const DEFAULT_SETTINGS='[Dev]\nDevMenu=false\n[Window]\nFullScreen=false\nWindowScale=2\nVSync=true\nScreenWidth=424\n';
export function collectSaves(FS){
 const files={};
 for(const name of SAVE_NAMES){try{if(FS.analyzePath('/'+name).exists)files[name]=FS.readFile('/'+name).slice()}catch(e){throw new Error('Could not read '+name+': '+e.message)}}
 return files;
}
export async function bootLegacy({entry,data,canvas,namespace,onStatus=()=>{},onError=()=>{}}){
 let saved={},storageFailure=null,readyResolve,readyReject,dead=false,closed=false;
 const owners=new Set();let queue=Promise.resolve();
 try{saved=await readSave(namespace)}catch(e){storageFailure=e;onStatus('Save storage is unavailable. You can play, but progress may not persist.');}
 const ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject});
 let timeout;
 const module={
  canvas,noInitialRun:true,noExitRuntime:true,
  locateFile:name=>{if(name!=='index.wasm')throw new Error('Unexpected engine resource '+name);return new URL(entry.wasm,location.href).href},
  print:message=>console.log('[Sonic Jam native]',message),
  printErr:message=>console.warn('[Sonic Jam native]',message),
  onAbort:reason=>{const error=new Error('Engine aborted: '+reason);dead=true;readyReject(error);onError(error)},
  preRun:[()=>{
   const FS=module.jam.FS;
   FS.writeFile('/Data.rsdk',data,{canOwn:true});
   FS.writeFile('/settings.ini',DEFAULT_SETTINGS);
   for(const name of SAVE_NAMES)if(saved[name] instanceof Uint8Array)FS.writeFile('/'+name,saved[name]);
  }],
  onRuntimeInitialized:()=>readyResolve(),
 };
 window.Module=module;
 const script=document.createElement('script');script.src=new URL(entry.js,location.href).href;
 script.onerror=()=>readyReject(new Error('Could not load the local engine JavaScript.'));
 document.head.append(script);
 timeout=setTimeout(()=>readyReject(new Error('Engine initialization timed out. Check the browser console.')),60000);
 try{await ready}finally{clearTimeout(timeout)}
 if(!module.jam)throw new Error('Engine bridge is missing.');
 module.jam.start();
 if(module.jam.aborted()||!module.jam.running())throw new Error('Engine main loop did not start.');
 if(!module.jam.contextReady())throw new Error('WebGL graphics initialization failed. Enable WebGL/hardware acceleration and reload the player.');
 function flush(){
  if(closed)return Promise.resolve();
  let snapshot;
  try{snapshot=collectSaves(module.jam.FS)}catch(e){return Promise.reject(e)}
  queue=queue.catch(()=>{}).then(()=>writeSave(namespace,snapshot));return queue;
 }
 const interval=setInterval(()=>flush().catch(e=>{storageFailure=e;onStatus('Automatic save backup failed: '+e.message)}),5000);
 return {
  module,
  async pause(owner){if(dead||closed)return;const was=owners.size;owners.add(owner);if(!was)await module.jam.pause()},
  async resume(owner){if(dead||closed)return;owners.delete(owner);if(!owners.size)await module.jam.resume()},
  async unlockAudio(){if(!owners.size&&!closed)await module.jam.resume()},
  flush,
  async close(){if(closed)return;await this.pause('exit');await flush();clearInterval(interval);closed=true},
  get storageWarning(){return storageFailure?.message||null},
  get running(){return !dead&&!closed&&module.jam.running()},
 };
}
