import {readSetting,writeSetting} from './rom-store.mjs';
import {HOSTED} from './collection.mjs';
import {launchPlan} from './launch-plan.mjs?v=09';
import {createControlBar,controlsSummary,parseBindingRows,controlRows} from './player-controls.mjs';
const $=s=>document.querySelector(s);
const engines=await fetch('./engines.json',{cache:'no-store'}).then(r=>r.ok?r.json():{}).catch(()=>({}));
let frame=null,active=null,activeGame=null,bar=null,closing=false,closeTimer=null;
const start=$('#start-game'),state=$('#engine-state');
function update(){const g=window.jam?.selectedGame(),plan=launchPlan(g?.id,window.jam?.filesFor(g?.id)||[],engines);start.disabled=!plan.enabled||!!frame;start.textContent=plan.label;$('#game-controls').textContent=g&&plan.enabled?controlsSummary(g):'BROWSER ENGINE NOT CONNECTED';state.textContent=g?.kind==='rom'?'WEBRETRO · LOCAL ROM':g?.kind==='hosted'?'HOSTED WEB PORT':g?.kind==='native'&&plan.enabled?'BROWSER ENGINE INCLUDED':'BROWSER ENGINE NOT CONNECTED'}
window.addEventListener('jam-selection',update);
function help(kind){
 const dialog=$('#player-help'),content=$('#player-help-content');content.replaceChildren();
 const p=text=>{const node=document.createElement('p');node.textContent=text;content.append(node)};
 if(kind==='audio'){
  p(active?.kind==='hosted'?'Click inside the game screen after it has loaded, then use its Audio settings. The hosted page controls its own audio.':'Start the game, then click Enable audio. If an Enable audio button appears inside the game screen, click that directly.');
  p('If the audio engine is running but you hear nothing, check the game’s music/SFX volume, browser tab mute and your selected system output device.');
  if(active?.kind==='hosted')p('If the embedded player stays silent, use OPEN SEPARATELY and activate audio in that tab.');
 }else{
  for(const [label,value] of controlRows(activeGame))p(label+': '+value);
  if(activeGame?.id==='s3')p('These are A.I.R.’s documented defaults. Custom mappings can be changed inside Options → Controls. F1 shows its hotkey overview.');
  if(activeGame?.id==='s4')p('Open Help & Options inside Sonic 4 to view its current action keys. Some menus and stages use mouse or touch.');
  if(active?.kind==='webretro')p('Use Controls → Keybinds in the player to view or change the actual keys. The footer updates when that table is opened.');
 }
 dialog.showModal();
}
function ownedWindow(){try{return frame?.contentWindow?.location.origin===location.origin?frame.contentWindow:null}catch{return null}}
async function enableAudio(){
 if(active?.kind==='hosted'){help('audio');return}
 const requested=frame,requestedBar=bar,target=ownedWindow();
 try{
  target?.focus?.();target?.document?.getElementById('canvas')?.focus?.();
  if(target?.JamAudio){const result=await target.JamAudio.resume();if(frame===requested&&bar===requestedBar)bar?.setAudio(result||target.JamAudio.inspect())}
  else{frame?.contentWindow?.postMessage({type:'jam-enable-audio'},location.origin);bar?.setMessage('Audio helper loading · Start the game, then click its screen or Enable audio.')}
 }catch{if(frame===requested&&bar===requestedBar)bar?.setAudio({state:'error'})}
}
function showControls(){
 const doc=ownedWindow()?.document;
 if(active?.kind==='webretro'&&doc?.readyState==='complete'){
  const button=doc.getElementById('keybindsbutton');
  if(button){button.addEventListener('click',e=>e.preventDefault(),{once:true,capture:true});button.click();frame.focus();return}
 }
 help('controls');
}
function pause(){
 const doc=ownedWindow()?.document,id=active?.kind==='native'?'suspend':'pause',button=doc?.getElementById(id);
 if(button&&!button.hidden&&!button.disabled&&!button.classList?.contains('disabled')){button.click();return}
 bar?.setMessage('Start the game first. Use its in-game pause control if the player is still loading.');
}
start.onclick=()=>{
 const g=window.jam.selectedGame();if(!g||frame)return;const plan=launchPlan(g.id,window.jam.filesFor(g.id),engines);if(!plan.enabled)return;if(plan.import){window.jam.openImport();return}
 active=plan;activeGame=g;$('#player-title').textContent=g.name;frame=document.createElement('iframe');frame.title=g.name;frame.allow='autoplay; fullscreen; gamepad';frame.referrerPolicy='no-referrer';
 if(plan.kind==='hosted')frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-pointer-lock allow-downloads allow-forms allow-popups');frame.src=plan.url;
 bar=createControlBar($('#player-controls'),g,{onAudio:enableAudio,onControls:showControls,onPause:pause,openURL:HOSTED[g.id]?.url});
 if(plan.kind==='webretro'){const launched=frame;readSetting('control-bindings-v1:'+g.core).then(rows=>{if(frame===launched&&Array.isArray(rows))bar?.setBindings(rows)}).catch(()=>{})}
 document.body.classList.add('game-is-running');window.dispatchEvent?.(new Event('jam-player-state'));$('#player-frame').append(frame);$('#player').hidden=false;$('#return-menu').focus();update();
};
function removeFrame(){document.body.classList.remove('game-is-running');window.dispatchEvent?.(new Event('jam-player-state'));clearTimeout(closeTimer);frame?.remove();frame=null;active=null;activeGame=null;bar=null;closing=false;$('#player').hidden=true;$('#player-help').close();$('#player-controls').replaceChildren();$('#return-menu').disabled=false;$('#force-exit').hidden=true;$('#return-menu').textContent='RETURN TO MENU';update();start.focus()}
$('#return-menu').onclick=()=>{
 if(!frame||closing)return;if(active.kind!=='native'){removeFrame();return}
 closing=true;$('#return-menu').disabled=true;$('#return-menu').textContent='SAVING…';frame.contentWindow.postMessage({type:'jam-close'},location.origin);
 closeTimer=setTimeout(()=>{if(!closing)return;$('#return-menu').disabled=false;$('#return-menu').textContent='SAVE TAKING TOO LONG — RETRY';closing=false;$('#force-exit').hidden=false},15000);
};
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==frame?.contentWindow)return;
 if(e.data?.type==='jam-audio-status'&&active?.kind!=='hosted'){bar?.setAudio(e.data.status);return}
 if(e.data?.type==='jam-control-bindings'&&active?.kind==='webretro'&&Array.isArray(e.data.rows)){const bindings=parseBindingRows(e.data.rows);if(bindings.length){bar?.setBindings(bindings);void writeSetting('control-bindings-v1:'+activeGame.core,bindings).catch(()=>{})}return}
 if(active?.kind!=='native')return;
 if(e.data?.type==='jam-closed')removeFrame();
 if(e.data?.type==='jam-close-error'){clearTimeout(closeTimer);closing=false;$('#return-menu').disabled=false;$('#return-menu').textContent='RETRY RETURN TO MENU'}
});
$('#force-exit').onclick=()=>{if(confirm('Force exit? Recent progress may be lost because the engine has not confirmed its save flush.'))removeFrame()};window.jamPlay=()=>start.click();update();
