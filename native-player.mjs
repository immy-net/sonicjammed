import {GAME_BY_ID} from './collection.mjs?v=14';
import {readNativeData,readNativeState,writeNativeState,nativeSettings,snapshotNativeFS,restoreNativeFS,NATIVE_PROFILE,NATIVE_AUDIO_PROFILE} from './native-state.mjs?v=25';
import {fitNativeCanvas} from './native-display.mjs?v=16';
import {observeNativeAudio} from './native-audio-meter.mjs?v=15';
import {CD_CUTSCENES,cdCutsceneURL} from './cd-cutscene-catalogue.mjs?v=17';
import {createCDCutscenePlayer} from './cd-cutscene-player.mjs?v=20';
import {createNativeDropDash,loadDropDashWasm} from './native-drop-dash.mjs?v=28';
import {createNativePixelPresenter} from './native-pixel-presenter.mjs?v=18';
const game=new URLSearchParams(location.search).get('game'),entry=GAME_BY_ID[game],$=id=>document.getElementById(id),canvas=$('canvas');
let data=null,saved=null,engine=null,audio=null,movies=null,pixels=null,gameMuted=false,audioGain=null,routedAudioNode=null,previousMovieMute=false,starting=false,running=false,paused=false,closing=false,timer=null,saveTimer=null,idleSave=null,persisting=Promise.resolve(),lastPublish='',lastPlayerPublish='',meter=null,frameRate=60,displayMode='standard',fitPending=false,displayGeometry=null,log=[];
const dropDashControl=$('drop-dash');
const dropDashKey='sonic-jammed:drop-dash:'+new URL('./',location.href).pathname+':'+game;
let dropDash=null;
try{dropDashControl.checked=localStorage.getItem(dropDashKey)==='true'}catch{}
dropDashControl.onchange=()=>{try{localStorage.setItem(dropDashKey,String(dropDashControl.checked))}catch{}};
const cdRendererKey='sonic-jammed:cd-renderer:'+new URL('./',location.href).pathname;
let cdRenderer='software',lastCdFrame=null,cdStallSamples=0;
const note=text=>{$('player-note').textContent=text};
const send=(type,values={})=>{if(parent!==window)parent.postMessage({type,...values},location.origin)};
function report(){return {build:28,game,dropDash:dropDash?.inspect()||{enabled:false},cdRenderer:game==='cd'?cdRenderer:undefined,engineFrame:engine?.JamRuntime?.Browser.mainLoop.currentFrameNumber,experimental:true,running,paused,targetFrameRate:frameRate,cutscene:movies?.inspect(),pixels:pixels?.inspect(),audio:{state:audio?.state||'waiting',sampleRate:audio?.sampleRate,...meter?.inspect(),SDLDevice:!!engine?.SDL2?.audio?.scriptProcessorNode},canvas:{width:canvas.width,height:canvas.height,displayWidth:canvas.clientWidth,displayHeight:canvas.clientHeight,mode:displayMode,geometry:displayGeometry,configuredScalingMode:0},log:log.slice(-18)}}
function playerStatus(){const movie=movies?.inspect();return movie?.active?{available:movie.canToggle,paused:movie.paused}:{available:running&&!movie?.resuming,paused}}
function audioStatus(){const movie=movies?.inspect();if(movie?.active)return {state:movie.phase==='playing'?'running':movie.phase==='ready'?'blocked':movie.phase==='loading'?'waiting':movie.phase==='error'?'error':'paused',detail:movie.phase==='playing'?'Cutscene audio playing · '+movie.label:movie.phase==='ready'?'Press Play cutscene inside the screen to enable sound.':movie.phase==='loading'?'Loading '+movie.label+'…':movie.phase==='error'?'Cutscene unavailable · Retry or Skip inside the screen.':'Cutscene paused · Resume or Skip inside the screen.',contexts:audio?1:0};const detected=!!meter?.inspect().nonzeroBuffers;let state=paused?'paused':!running?'waiting':audio?.state==='running'?'running':'blocked';return {state,detail:paused?'Sound paused with the player.':!running?'Start the game to initialise audio.':audio?.state!=='running'?'Click the game or Enable audio to unlock sound.':detected?'Game audio output detected · Check game volume and tab mute if silent.':'Audio device running; game output has not yet been detected.',contexts:audio?1:0}}
function publish(force=false){const value=audioStatus(),key=JSON.stringify(value);if(force||key!==lastPublish){lastPublish=key;send('jam-audio-status',{status:value})}const status=playerStatus(),playerKey=JSON.stringify(status);if(force||playerKey!==lastPlayerPublish){lastPlayerPublish=playerKey;send('jam-player-status',{status})}}
function observeAudio(){const node=engine?.SDL2?.audio?.scriptProcessorNode;meter=observeNativeAudio(node)||meter;if(node&&node!==routedAudioNode&&audio?.createGain){audioGain||=audio.createGain();audioGain.gain.value=gameMuted?0:1;node.disconnect();node.connect(audioGain);if(!routedAudioNode)audioGain.connect(audio.destination);routedAudioNode=node}}
function setGameMuted(value){const next=!!value;if(next!==gameMuted){if(next)previousMovieMute=$('cd-movie').muted;gameMuted=next;if(audioGain)audioGain.gain.value=gameMuted?0:1;$('cd-movie').muted=gameMuted||previousMovieMute}const status={available:true,muted:gameMuted};send('jam-game-mute-status',{status});return status}
window.JamGameMute={set:setGameMuted,inspect:()=>({available:true,muted:gameMuted})};
function fit(){if(fitPending)return;fitPending=true;requestAnimationFrame(()=>{fitPending=false;displayGeometry=pixels?pixels.layout():fitNativeCanvas(canvas,$('stage'),displayMode)})}
new MutationObserver(fit).observe(canvas,{attributes:true,attributeFilter:['width','height','style']});
window.addEventListener('resize',fit);if(typeof ResizeObserver==='function')new ResizeObserver(fit).observe($('stage'));
function watchPixelRatio(){const query=window.matchMedia?.('(resolution: '+(window.devicePixelRatio||1)+'dppx)');query?.addEventListener('change',()=>{fit();watchPixelRatio()},{once:true})}watchPixelRatio();
if(['s1','s2'].includes(game)){displayMode='fit';try{pixels=createNativePixelPresenter({source:canvas,target:$('pixel-surface'),stage:$('stage'),onChange:value=>{displayGeometry=value;$('display-size').textContent='PIXELS: '+(value.integerScaling?value.pixelScale+'×':'SMALL WINDOW')+' · '+displayMode.toUpperCase()},onFailure:error=>note('Pixel presentation unavailable: '+error.message+' Use Controls → Save player report.')})}catch(error){note(error.message)}}
$('display-size').onclick=()=>{displayMode=displayMode==='standard'?'fit':'standard';if(pixels)pixels.setMode(displayMode);else $('display-size').textContent='SIZE: '+displayMode.toUpperCase();$('display-size').setAttribute('aria-pressed',String(displayMode==='fit'));fit();canvas.focus()};fit();
async function enableAudio(){if(document.hidden)return audioStatus();if(movies?.inspect().active){await movies.play();publish();return audioStatus()}if(paused)return audioStatus();try{await audio?.resume();observeAudio();publish()}catch(error){note('Audio could not resume: '+error.message)}return audioStatus()}
async function togglePause(){if(document.hidden)return playerStatus();if(movies?.inspect().active){const result=await movies.togglePause();publish();return result}if(!running)return playerStatus();try{if(paused){engine.resumeMainLoop();paused=false;await enableAudio()}else{dropDash?.reset();engine.pauseMainLoop();paused=true;await audio?.suspend()}publish();return {available:true,paused}}catch(error){note(error.message);return {available:false,paused,detail:error.message}}}
window.JamAudio={resume:enableAudio,inspect:audioStatus,report};window.JamPlayer={inspect:playerStatus,togglePause};window.JamNativeCompat={inspect:report};
if(game==='cd'){
 const renderer=$('cd-renderer-mode');
 try{renderer.value=localStorage.getItem(cdRendererKey)==='hardware'?'hardware':'software'}catch{}
 renderer.onchange=()=>{try{localStorage.setItem(cdRendererKey,renderer.value)}catch{}};
 $('cd-renderer').hidden=false;
 $('cd-cutscenes').hidden=false;
 for(const slot of CD_CUTSCENES){const option=document.createElement('option');option.value=slot.file;option.textContent=slot.label;$('cd-movie-select').append(option)}
 movies=createCDCutscenePlayer({video:$('cd-movie'),overlay:$('cd-movie-layer'),title:$('cd-movie-title'),status:$('cd-movie-status'),playButton:$('cd-movie-play'),skipButton:$('cd-movie-skip'),readClip:cdCutsceneURL,onNotice:note,onChange:()=>publish(),
  onSuspend(){dropDash?.reset();const lease={wasRunning:running||starting,wasPaused:paused,audioPause:Promise.resolve()};if(lease.wasRunning){if(engine?.JamRuntime?.Browser.mainLoop.func)engine.pauseMainLoop();paused=true;lease.audioPause=audio?.suspend().catch(()=>{})||Promise.resolve()}lease.ready=lease.audioPause;return lease},
  async onResume(lease){await lease.audioPause;if(closing)return;if(lease.wasRunning){paused=lease.wasPaused;if(running&&!paused){engine.resumeMainLoop();await enableAudio();canvas.focus()}}else $('cd-preview').focus();publish()},
 });
 $('cd-preview').onclick=()=>movies.request($('cd-movie-select').value);
 window.addEventListener('keydown',event=>movies.keydown(event),true);
}
function failure(error){starting=false;dropDashControl.disabled=false;clearInterval(timer);clearInterval(saveTimer);$('display-size').hidden=true;$('native-start').textContent=engine?'RELOAD PLAYER':'START GAME';$('native-start').disabled=false;$('boot').hidden=false;$('status').className='error';$('status').textContent=error.message||String(error);publish()}
function cdEngineFailure(error){
 if(!running)return;
 running=false;paused=true;cancelAutosave();
 try{engine.pauseMainLoop()}catch{}
 void audio?.suspend().catch(()=>{});
 const message=error.message||String(error);
 const trace=String(error.stack||'').split('\n').filter(line=>/wasm/i.test(line)).slice(0,6).map(line=>line.trim().replace(/(https?|blob):[^\s)]*\//g,''));
 log.push('CD '+cdRenderer+' renderer: '+message,...trace);
 failure(Error(message+' Your last local save is available after restarting. '+(cdRenderer==='software'?'Try Hardware 3D before restarting.':'Try Software before restarting.')+(trace.length?'\n\nCrash location:\n'+trace.join('\n'):'')));
}
function monitorCDLoop(){
 if(game!=='cd')return;
 const frame=engine.JamRuntime.Browser.mainLoop.currentFrameNumber;
 const suspended=document.hidden||paused||closing||movies?.inspect().active||movies?.inspect().resuming;
 cdStallSamples=!suspended&&frame===lastCdFrame?cdStallSamples+1:0;
 lastCdFrame=frame;
 if(cdStallSamples>=4)cdEngineFailure(Error('Sonic CD stopped advancing frames.'));
}
function persist(){if(!running||!engine?.JamRuntime)return Promise.resolve();persisting=persisting.catch(()=>{}).then(async()=>{const write=engine.asm?.jamWriteSave;if(typeof write==='function'&&write()===0)throw Error('The engine did not confirm its save write.');const value={version:1,game,keyboardProfile:NATIVE_PROFILE,audioProfile:NATIVE_AUDIO_PROFILE,updated:Date.now(),files:snapshotNativeFS(engine.JamRuntime.FS)};await writeNativeState(game,value);saved=value});return persisting}
function cancelAutosave(){if(idleSave!==null){if(typeof cancelIdleCallback==='function')cancelIdleCallback(idleSave);else clearTimeout(idleSave);idleSave=null}}
function autosave(){if(closing||!running||idleSave!==null)return;const save=()=>{idleSave=null;if(!closing&&running)void persist().catch(error=>note('Autosave could not finish: '+error.message))};idleSave=typeof requestIdleCallback==='function'?requestIdleCallback(save,{timeout:5000}):setTimeout(save,0)}
async function close(){if(closing)return;closing=true;cancelAutosave();const hadMovie=movies?.inspect().active,wasPaused=paused&&!hadMovie;try{await movies?.stopForClose();if(running&&!paused)await togglePause();await persist();send('jam-closed')}catch(error){closing=false;send('jam-close-error',{message:error.message});if(running&&!wasPaused&&paused)await togglePause();note('Save failed: '+error.message)}}
window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==parent)return;if(event.data?.type==='jam-close')void close();if(event.data?.type==='jam-enable-audio')void enableAudio();if(event.data?.type==='jam-audio-query'||event.data?.type==='jam-player-query')publish(true)});
window.addEventListener('pagehide',()=>{closing=true;clearInterval(timer);clearInterval(saveTimer);cancelAutosave();void movies?.dispose();void audio?.close?.().catch(()=>{})});document.addEventListener('visibilitychange',()=>{if(document.hidden){dropDash?.reset();movies?.pause();if(running&&!closing){cancelAutosave();void persist().catch(()=>{})}}publish()});
// Z is a fourth jump key. Aggregate A/Z so releasing one does not release the other.
const held=new Set(),synthetic=new WeakSet();let keyTarget=canvas;
function action(event){if(synthetic.has(event)||!running||(event.type==='keydown'&&movies?.inspect().active)||event.ctrlKey||event.altKey||event.metaKey||event.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;if(!['KeyA','KeyZ','KeyX'].includes(event.code))return;event.preventDefault();event.stopImmediatePropagation();keyTarget=event.target;const wasDown=held.size>0;if(event.type==='keydown')held.add(event.code);else held.delete(event.code);const isDown=held.size>0;if(wasDown===isDown)return;const copy=new KeyboardEvent(isDown?'keydown':'keyup',{key:'a',code:'KeyA',keyCode:65,which:65,bubbles:true,cancelable:true});for(const key of ['keyCode','which'])if(copy[key]!==65)Object.defineProperty(copy,key,{get:()=>65});synthetic.add(copy);keyTarget.dispatchEvent(copy)}
window.addEventListener('keydown',action,true);window.addEventListener('keyup',action,true);canvas.addEventListener('pointerdown',()=>{canvas.focus();void enableAudio()});
async function start(){
 if(starting||running||!data||movies?.inspect().active||movies?.inspect().resuming)return;if(engine){location.reload();return}starting=true;if(game==='cd')cdRenderer=$('cd-renderer-mode').value;dropDashControl.disabled=true;$('native-start').disabled=true;$('status').className='';$('status').textContent='Loading the supplied WASM engine…';
 // Create/resume on the actual in-frame click, then hand this device directly
 // to the supplied SDL2 implementation. No AudioContext proxy or parent lease.
 try{const Audio=window.AudioContext||window.webkitAudioContext;audio=new Audio({sampleRate:44100,latencyHint:'interactive'});void audio.resume().catch(()=>{})}catch(error){failure(Error('Web Audio could not initialise: '+error.message));return}
 try{
  const response=await fetch('./native-engines.json?v=18',{cache:'no-store'});if(!response.ok)throw Error('The native engine manifest is missing. Upload native-engines.json and the vendor folders from this update.');const config=(await response.json())[game];if(!config)throw Error('Unknown native engine.');
  let dropDashBytes;
  if(dropDashControl.checked){
   try{dropDashBytes=await loadDropDashWasm(game,new URL(config.wasm,location.href));}
   catch(error){note('Drop Dash is unavailable for this engine. '+error.message);}
  }
  let resolveReady,rejectReady;const ready=new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject});
  const module={canvas,noInitialRun:true,noExitRuntime:true,jamDataSize:data.bytes.byteLength,SDL2:{audioContext:audio},getPreloadedPackage:()=>data.bytes,locateFile:name=>new URL(name.endsWith('.wasm')?config.wasm:config.script,location.href).href,preRun:[()=>{const runtime=module.JamRuntime;runtime.ENV.SDL_AUDIODRIVER='emscripten';restoreNativeFS(runtime.FS,saved?.files);let ini='';try{ini=runtime.FS.readFile('/settings.ini',{encoding:'utf8'})}catch{}runtime.FS.writeFile('/settings.ini',nativeSettings(game,ini,saved?.keyboardProfile!==NATIVE_PROFILE,saved?.audioProfile!==NATIVE_AUDIO_PROFILE,cdRenderer))}],onRuntimeInitialized:()=>resolveReady(),onAbort:reason=>{const error=Error(String(reason));if(game==='cd'&&running){cdEngineFailure(error)}else if(running){running=false;paused=true;clearInterval(timer);void audio?.suspend().catch(()=>{});failure(error)}else rejectReady(error)},print:text=>{log.push(String(text));if(log.length>60)log.shift()},printErr:text=>{log.push(String(text));if(log.length>60)log.shift()}};
  if(dropDashBytes)module.wasmBinary=dropDashBytes;
  if(movies)module.JamVideo={request:name=>movies.request(name)};
  if(pixels){module.JamPixels=pixels;const prepare=module.preRun[0];module.preRun[0]=()=>{prepare();module.JamRuntime.ENV.SDL_RENDER_SCALE_QUALITY='nearest'}}
  window.Module=module;engine=module;const script=document.createElement('script');script.src=new URL(config.script,location.href).href;script.onerror=()=>rejectReady(Error('The native engine script could not load. Upload the vendor folders from this update.'));document.head.append(script);await ready;
  const result=module.asm.jamSDLInit(0x10);if(result<0)log.push('SDL audio subsystem initialisation failed: '+module.JamRuntime.UTF8ToString(module.asm.jamSDLError()));
  canvas.hidden=false;
  try{module.JamRuntime.callMain([])}catch(error){if(error!=='unwind')throw error}
  const loop=module.JamRuntime.Browser.mainLoop;
  if(!loop.func)throw Error('The engine could not start its game loop. This port remains experimental; use SAVE PLAYER REPORT from Controls for the engine log.');
  if(dropDashBytes)dropDash=createNativeDropDash(game,module);
  if(game==='cd'||dropDash){
   const iterate=loop.runIter;
   loop.runIter=function(callback){
    let result;
    try{result=iterate.call(this,callback)}
    catch(error){if(game!=='cd')throw error;cdEngineFailure(error);return;}
    if(dropDash&&running&&!paused&&!closing&&!document.hidden&&!movies?.inspect().active){
     try{dropDash.step();}
     catch(error){dropDash=null;note('Drop Dash was disabled. '+error.message);}
    }
    return result;
   };
  }
  module.JamRuntime.setTiming(0,1000/60);frameRate=60;running=true;if(movies?.inspect().active){engine.pauseMainLoop();paused=true;void audio?.suspend()}
  if(!module.SDL2?.audio?.scriptProcessorNode)try{module.asm.jamSDLInit(0x10);module.asm.jamInitAudio()}catch(error){log.push('Audio recovery: '+error.message)}
  observeAudio();$('boot').hidden=true;$('display-size').hidden=false;fit();canvas.focus();starting=false;publish();timer=setInterval(()=>{monitorCDLoop();if(running){observeAudio();publish()}},1000);saveTimer=setInterval(autosave,60000);
 }catch(error){failure(error)}
}
$('native-start').onclick=start;
$('data-file').onchange=async event=>{const file=event.target.files?.[0];if(!file)return;data={name:file.name,bytes:await file.arrayBuffer()};$('status').textContent='Ready with '+file.name+'. Your archive stays in this browser.';$('native-start').disabled=false};
$('export-save').onclick=async()=>{try{if(running)await persist();if(!saved)throw Error('No new-player save is stored yet.');const out={format:'sonic-jammed-native-save-v1',game,keyboardProfile:saved.keyboardProfile,audioProfile:saved.audioProfile,files:saved.files.map(file=>({name:file.name,base64:btoa(Array.from(file.data,byte=>String.fromCharCode(byte)).join(''))}))};const url=URL.createObjectURL(new Blob([JSON.stringify(out)],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download=game+'-native-save.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}catch(error){note(error.message)}};
$('save-file').onchange=async event=>{try{if(running||starting)throw Error('Return and reopen the player before restoring a save.');const file=event.target.files?.[0];if(!file)return;if(file.size>5*1024*1024)throw Error('That save is too large.');const value=JSON.parse(await file.text());if(value.format!=='sonic-jammed-native-save-v1'||value.game!==game||!Array.isArray(value.files))throw Error('Choose a save exported for this game.');saved={version:1,game,keyboardProfile:value.keyboardProfile,audioProfile:value.audioProfile,updated:Date.now(),files:value.files.map(item=>({name:item.name,data:Uint8Array.from(atob(item.base64),c=>c.charCodeAt(0))}))};await writeNativeState(game,saved);note('Save restored. Start the game to use it.')}catch(error){note(error.message)}};
(async()=>{if(entry?.kind!=='native')throw Error('Choose Sonic 1, Sonic 2 or Sonic CD.');$('title').textContent=entry.name;$('legacy-link').href='./runner.html?game='+encodeURIComponent(game);[data,saved]=await Promise.all([readNativeData(game),readNativeState(game)]);if(data){$('status').textContent='Ready with your locally imported '+data.name+'. Press START GAME.';$('native-start').disabled=false}else{$('status').textContent='Import your game data in the collection, or choose a local Data.rsdk here.';$('data-label').hidden=false}})().catch(failure);
