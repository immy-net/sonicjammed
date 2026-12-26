import {readImportedData} from './imported-data.mjs';
import {PLAYABLE,validateData,localPath} from './catalogue.mjs';
import {bootLegacy} from './legacy-runtime.mjs';
const $=s=>document.querySelector(s),id=new URLSearchParams(location.search).get('game'),game=PLAYABLE[id];
let runtime,session=null,closing=false,booting=false,bootFinished=Promise.resolve();
function report(message){$('#status').textContent=message;$('#boot').hidden=false}
async function readGameData(){return readImportedData(id)}
async function initialise(){
 if(!game)throw new Error('This game is not connected.');$('#title').textContent=game.title;
 const entries=await fetch('./engines.json',{cache:'no-store'}).then(r=>r.json());runtime=entries[id];
 if(runtime?.kind!=='emscripten-legacy')throw new Error('The local browser engine is missing.');
 localPath(runtime.js);localPath(runtime.wasm);
 report('Press START GAME to load your locally imported data.');$('#run').disabled=false;
}
$('#run').onclick=()=>{
 if(booting)return;booting=true;$('#run').disabled=true;
 bootFinished=(async()=>{
  try{
   report('Reading game data…');const data=await readGameData();validateData(id,data);
   report('Starting browser engine…');
   session=await bootLegacy({entry:runtime,data,canvas:$('#canvas'),namespace:game.namespace,
    onStatus:text=>{$('#save-warning').textContent=text},onError:e=>report(e.message)});
   if(document.hidden)await session.pause('visibility');
   $('#boot').hidden=true;$('#canvas').focus();
  }catch(e){report(e.message||String(e));$('#run').textContent='RELOAD PLAYER TO RETRY';$('#run').disabled=false;$('#run').onclick=()=>location.reload()}
 })();
};
async function closeSession(){if(closing)return;closing=true;try{
 report('Saving progress and closing…');$('#run').hidden=true;
 await bootFinished;await session?.close();parent.postMessage({type:'jam-closed'},location.origin);
}catch(e){report('Save failed: '+e.message+'. Retry, or explicitly exit without saving.');$('#retry-save').hidden=false;$('#discard-exit').hidden=false;parent.postMessage({type:'jam-close-error'},location.origin)}finally{closing=false}}
$('#retry-save').onclick=closeSession;
$('#discard-exit').onclick=()=>{if(confirm('Exit without completing the save? Recent progress may be lost.'))parent.postMessage({type:'jam-closed'},location.origin)};
window.addEventListener('message',e=>{if(e.source===parent&&e.origin===location.origin&&e.data?.type==='jam-close')closeSession()});
document.addEventListener('visibilitychange',()=>{if(session)Promise.resolve(document.hidden?session.pause('visibility'):session.resume('visibility')).then(()=>document.hidden?session.flush():null).catch(e=>{$('#save-warning').textContent='Save/pause failed: '+e.message})});
$('#canvas').addEventListener('pointerdown',()=>session?.unlockAudio().catch(e=>{$('#save-warning').textContent='Click again to enable audio: '+e.message}));
initialise().catch(e=>report(e.message||String(e)));
