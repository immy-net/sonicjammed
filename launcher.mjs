import {readSetting,writeSetting} from './rom-store.mjs';
import {HOSTED} from './collection.mjs?v=31';
import {launchPlan} from './launch-plan.mjs?v=35';
import {createControlBar,controlsSummary,parseBindingRows,controlRows} from './player-controls.mjs?v=31';
import {createPlayerViewport} from './player-viewport.mjs?v=18';
const $=s=>document.querySelector(s);
const engines=await fetch('./native-engines.json?v=18',{cache:'no-store'}).then(r=>r.ok?r.json():{}).catch(()=>({}));
let frame=null,active=null,activeGame=null,bar=null,viewport=null,manualMute=false,closing=false,closeTimer=null;
const start=$('#start-game'),state=$('#engine-state');
function update(){const g=window.jam?.selectedGame(),plan=launchPlan(g?.id,window.jam?.filesFor(g?.id)||[],engines);start.disabled=!plan.enabled||!!frame;start.textContent=plan.label;$('#game-controls').textContent=g&&plan.enabled?controlsSummary(g):'BROWSER ENGINE NOT CONNECTED';state.textContent=g?.kind==='rom'?'WEBRETRO · LOCAL ROM':g?.kind==='hosted'?'HOSTED WEB PORT':g?.kind==='native'&&plan.enabled?'EXPERIMENTAL NATIVE WASM':'BROWSER ENGINE NOT CONNECTED'}
window.addEventListener('jam-selection',update);
function applyGameMute(){const muted=manualMute||!!window.jamMusic?.wantsGameMute();if(active?.kind==='hosted')return;const target=ownedWindow();if(target?.JamGameMute)bar?.setMuted?.(target.JamGameMute.set(muted));else if(frame)frame.contentWindow.postMessage({type:'jam-game-mute',muted},location.origin)}
window.addEventListener('jam-game-mute-request',applyGameMute);
function toggleGameMute(){if(active?.kind==='hosted'){help('audio');return}if(window.jamMusic?.wantsGameMute()){manualMute=false;window.jamMusic.setGameMutePreference(false)}else manualMute=!manualMute;applyGameMute()}
function help(kind){
 const dialog=$('#player-help'),content=$('#player-help-content');content.replaceChildren();
 const p=text=>{const node=document.createElement('p');node.textContent=text;content.append(node)};
 if(kind==='audio'){
  p(active?.kind==='hosted'?'Click inside the game screen after it has loaded, then use its Audio settings. The hosted page controls its own audio.':'Start the game, then click Enable audio. If an Enable audio button appears inside the game screen, click that directly.');
  p('If the audio engine is running but you hear nothing, check the game’s music/SFX volume, browser tab mute and your selected system output device.');
  if(active?.kind==='hosted')p('To play your Music library over this game, lower or mute its audio in the game’s own options. This site cannot directly mute a different website’s game.');
  if(active?.kind==='hosted')p('If the embedded player stays silent, use OPEN SEPARATELY and activate audio in that tab.');
 }else{
  for(const [label,value] of controlRows(activeGame))p(label+': '+value);
  if(activeGame?.id==='s3')p('These are A.I.R.’s documented defaults. Custom mappings can be changed inside Options → Controls. F1 shows its hotkey overview.');
  if(activeGame?.id==='mania')p('Use the controls menu inside the hosted Sonic Mania port to check or change its keyboard and gamepad bindings. Save inside the game before returning to the collection.');
  if(activeGame?.id==='s4')p('Open Help & Options inside Sonic 4 to view its current action keys. Some menus and stages use mouse or touch.');
  if(active?.kind==='webretro')p('Use Controls → Keybinds in the player to view or change the actual keys. The footer updates when that table is opened.');
 }
 p('Return to the Games menu: hold Select + Start (View + Menu / Create + Options) for one second, or press Ctrl + Shift + Backspace. Save using WebRetro’s Saves / States menu first.');
 {const report=document.createElement('button');report.textContent='SAVE PLAYER REPORT';report.className='secondary';report.onclick=()=>{const target=ownedWindow(),canvas=target?.document?.getElementById('canvas'),data={game:activeGame?.id,viewport:viewport?.inspect(),controller:target?.JamGamepads?.inspect?.(),browser:{devicePixelRatio:window.devicePixelRatio,visualViewport:window.visualViewport?{scale:window.visualViewport.scale,width:window.visualViewport.width,height:window.visualViewport.height}:null,frame:frame?.getBoundingClientRect?.().toJSON?.(),transform:frame?getComputedStyle(frame).transform:null,filter:frame?getComputedStyle(frame).filter:null},audio:target?.JamAudio?.report?.(),video:target?.JamNativeCompat?.inspect?.(),pause:target?.JamPlayer?.inspect?.(),keyboard:target?.JamWebretro?.inspect?.(),canvas:canvas?{width:canvas.width,height:canvas.height,displayWidth:canvas.clientWidth,displayHeight:canvas.clientHeight}:null};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download='sonic-jammed-player-report.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000)};content.append(report)}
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
async function pause(){
 const requested=frame,target=ownedWindow();
 try{const status=await target?.JamPlayer?.togglePause?.();if(frame!==requested)return;bar?.setPause?.(status);if(status?.detail)bar?.setMessage(status.detail);if(!status)bar?.setMessage('Use Enter or the game’s own pause menu.')}catch{bar?.setMessage('Pause is unavailable. Use the in-game pause control.')}
}
start.onclick=()=>{
 const g=window.jam.selectedGame();if(!g||frame)return;const plan=launchPlan(g.id,window.jam.filesFor(g.id),engines);if(!plan.enabled)return;if(plan.import){window.jam.openImport();return}
 manualMute=false;active=plan;activeGame=g;$('#player-title').textContent=g.name;frame=document.createElement('iframe');frame.title=g.name;frame.allow='autoplay; fullscreen; gamepad';frame.referrerPolicy='no-referrer';
 if(plan.kind==='hosted')frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-pointer-lock allow-downloads allow-forms allow-popups');frame.src=plan.url;frame.addEventListener?.('load',applyGameMute);
 bar=createControlBar($('#player-controls'),g,{onAudio:enableAudio,onControls:showControls,onPause:pause,onMute:toggleGameMute,openURL:HOSTED[g.id]?.url});
 if(plan.kind==='webretro'){const launched=frame;readSetting('control-bindings-v14:'+g.system).then(rows=>{if(frame===launched&&Array.isArray(rows))bar?.setBindings(rows)}).catch(()=>{})}
 document.body.classList.add('game-is-running');window.dispatchEvent?.(new Event('jam-player-state'));$('#player-frame').append(frame);$('#player').hidden=false;viewport=createPlayerViewport($('#player-frame'),frame);$('#return-menu').focus();update();
};
function removeFrame(saved=false){viewport?.dispose();viewport=null;document.body.classList.remove('game-is-running');window.dispatchEvent?.(new Event('jam-player-state'));clearTimeout(closeTimer);frame?.remove();const lease=window.jamAudioLease;window.jamAudioLease=null;if(lease?.context?.state!=='closed')void lease?.context?.close?.().catch(()=>{});frame=null;active=null;activeGame=null;bar=null;closing=false;$('#player').hidden=true;$('#player-help').close();$('#player-controls').replaceChildren();$('#return-menu').disabled=false;$('#force-exit').hidden=true;$('#return-menu').textContent='RETURN TO MENU';update();document.querySelector('nav button[data-page="collection"]')?.click?.();start.focus();if(saved)window.dispatchEvent?.(new Event('jam-game-returned'))}
$('#return-menu').onclick=()=>{
 if(!frame||closing)return;if(active.kind!=='native'){removeFrame(active.kind==='webretro');return}
 closing=true;$('#return-menu').disabled=true;$('#return-menu').textContent='SAVING…';frame.contentWindow.postMessage({type:'jam-close'},location.origin);
 closeTimer=setTimeout(()=>{if(!closing)return;$('#return-menu').disabled=false;$('#return-menu').textContent='SAVE TAKING TOO LONG — RETRY';closing=false;$('#force-exit').hidden=false},15000);
};
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==frame?.contentWindow)return;
 if(e.data?.type==='jam-return-menu'){$('#return-menu').click();return}
 if(e.data?.type==='jam-game-mute-status'){bar?.setMuted?.(e.data.status);return}
 if(e.data?.type==='jam-player-status'){bar?.setPause?.(e.data.status);return}
 if(e.data?.type==='jam-keyboard-status'&&active?.kind==='webretro'&&!e.data.configured){bar?.setBindings([]);bar?.setMessage('This WebRetro version did not expose its default-key configuration. Use Controls → Keybinds to inspect the current keys.');return}
 if(e.data?.type==='jam-audio-status'&&active?.kind!=='hosted'){bar?.setAudio(e.data.status);applyGameMute();return}
 if(e.data?.type==='jam-control-bindings'&&active?.kind==='webretro'&&Array.isArray(e.data.rows)){const bindings=parseBindingRows(e.data.rows);if(bindings.length){bar?.setBindings(bindings);void writeSetting('control-bindings-v14:'+activeGame.system,bindings).catch(()=>{})}return}
 if(active?.kind!=='native')return;
 if(e.data?.type==='jam-closed')removeFrame(true);
 if(e.data?.type==='jam-close-error'){clearTimeout(closeTimer);closing=false;$('#return-menu').disabled=false;$('#return-menu').textContent='RETRY RETURN TO MENU'}
});
$('#force-exit').onclick=()=>{if(confirm('Force exit? Recent progress may be lost because the engine has not confirmed its save flush.'))removeFrame()};window.jamPlay=()=>start.click();update();
