import {prepareWebretroScript} from './webretro-config.mjs?v=27';
import {GAME_BY_ID} from './collection.mjs?v=31';
import {readRom,readSetting,writeSetting} from './rom-store.mjs';
import {fingerprint,fetchDatabase,matchRom} from './rom-identify.mjs?v=31';
import {WEBRETRO_BASE,prepareWebretroHTML,stableRomName} from './webretro-host.mjs?v=31';
const id=new URLSearchParams(location.search).get('game'),game=GAME_BY_ID[id],status=document.querySelector('#status'),button=document.querySelector('#start');
let rom,html;
function fail(error){status.textContent=error.message||String(error);button.hidden=true;document.querySelector('#retry').hidden=false}
document.querySelector('#retry').onclick=()=>location.reload();
async function initialise(){
 if(game?.kind!=='rom')throw Error('This game is not a WebRetro cartridge entry.');document.querySelector('#title').textContent=game.name;
 document.querySelector('#ds-controls-tip').hidden=game.system!=='nds';
 const record=await readRom(id),data=new Uint8Array(await record.blob.arrayBuffer());if(await fingerprint(data)!==record.sha1)throw Error('The stored ROM failed its integrity check. Re-import the original.');
 const rows=await fetchDatabase(game.system,{readCache:readSetting,writeCache:writeSetting});matchRom(rows,record.sha1,data.length,id);
 rom=new File([data],stableRomName(game,record),{type:'application/octet-stream'});status.textContent='Loading WebRetro’s browser interface…';
 const response=await fetch(WEBRETRO_BASE+'index.html');if(!response.ok)throw Error('WebRetro could not be loaded. Check your connection and retry.');
 const page=await response.text(),baseResponse=await fetch(WEBRETRO_BASE+'assets/base.js');if(!baseResponse.ok)throw Error('WebRetro keyboard configuration could not be loaded. Retry.');const prepared=prepareWebretroScript(await baseResponse.text());const scriptURL=URL.createObjectURL(new Blob([prepared.source],{type:'text/javascript'}));html=prepareWebretroHTML(page,WEBRETRO_BASE,new URL('./webretro-bridge.js?v=14',location.href).href,scriptURL,game.system);status.textContent=record.identifiedName+'\nReady. Review the controls tip below, then continue to the game.';button.hidden=false;
}
button.onclick=()=>{
 button.disabled=true;const url=new URL(location.href);url.searchParams.set('core',game.core);url.searchParams.set('nobundle','1');url.searchParams.set('noautorefocus','1');history.replaceState(null,'',url);
 // No ROM URL or network upload: the bridge supplies this File to the picker.
 window.jamAudioScope={kind:'webretro'};window.jamWebretroData={rom,scope:new URL('./',location.href).pathname,system:game.system,game:game.id};document.open();document.write(html);document.close();
};
initialise().catch(fail);
