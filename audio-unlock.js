// Unlock engine audio devices before asynchronous startup. No test tones or
// new music are created. resume() changes audio state, never the game loop.
(()=>{'use strict';
 if(window.JamAudio)return;
 const contexts=new Set(),wrapped=new WeakMap(),media=new Set(),blockedMedia=new Set(),pausedMedia=new Set();let lastError='',lastSent='',primed=null,primeClaimed=false,unlocked=false;
 const nativeWarmup=window.jamAudioScope?.kind==='native'&&['s1','s2'].includes(window.jamAudioScope?.game);
 const AudioConstructor=window.AudioContext||window.webkitAudioContext;
 // The collection can unlock a device in its trusted START click before the
 // iframe and asynchronous engine loader exist. Only its designated child
 // may claim this device; sample-rate compatibility is checked below.
 if(nativeWarmup)try{const lease=window.parent?.jamAudioLease;if(lease?.owner===window&&lease.game===window.jamAudioScope.game&&lease.context?.state!=='closed'){primed=lease.context;unlocked=primed.state==='running'}}catch{}
 function prime(){
  if(!nativeWarmup||primed||typeof AudioConstructor!=='function')return;
  try{primed=new AudioConstructor({sampleRate:44100,latencyHint:'interactive'})}catch{try{primed=new AudioConstructor()}catch{return}}
  try{Promise.resolve(primed.resume()).then(()=>{unlocked=primed.state==='running'}).catch(()=>{})}catch{}
 }
 function gamePaused(){
  if(window.jamPlayerState?.paused)return true;
  if(window.jamAudioScope?.kind==='native'){const label=document.getElementById('pause-label');return !!label&&!label.hidden}
  if(window.jamAudioScope?.kind==='webretro'){const panel=document.getElementById('resume');if(!panel||panel.hidden)return false;const style=window.getComputedStyle?.(panel);return !!panel.getClientRects?.().length&&style?.display!=='none'&&style?.visibility!=='hidden'}
  return false;
 }
 function register(context){
  if(!context||typeof context.resume!=='function'||typeof context.state!=='string'||contexts.has(context))return;
  contexts.add(context);context.addEventListener?.('statechange',publish);publish();
  if(window.jamAudioScope?.autoUnlock!==false&&(unlocked||window.navigator?.userActivation?.isActive)&&!document.hidden&&!gamePaused())void resume();
 }
 function discover(){
  for(const context of [window.SDL2?.audioContext,window.SDL?.audioContext,window.Module?.SDL2?.audioContext,window.AL?.currentCtx?.audioCtx])register(context);
 }
 function inspect(){
  const states=[...contexts].map(c=>c.state),live=states.filter(s=>s!=='closed');
  if(document.hidden||gamePaused())return {state:'paused',contexts:live.length,detail:'Audio follows the paused player.'};
  if(blockedMedia.size)return {state:'blocked',contexts:live.length,detail:'Game audio playback was blocked. Click inside the game or Enable audio.'};
  if(!states.length&&!media.size)return {state:'waiting',contexts:0,detail:'Start the game, then click its screen or Enable audio.'};
  if(!states.length&&media.size)return {state:[...media].some(item=>!item.paused)?'running':'waiting',contexts:0,detail:'Game media playback status.'};
  if(!live.length)return {state:'closed',contexts:0,detail:'The audio device was closed. Restart this player.'};
  if(live.every(s=>s==='running'))return {state:'running',contexts:live.length,detail:'Audio engine running. If silent, check the game volume and browser tab mute.'};
  return {state:'blocked',contexts:live.length,detail:lastError?'Audio is still blocked. Click Enable audio inside the game screen.':'Click Enable audio or click inside the game screen.'};
 }
 function publish(){
  const status=inspect();
  const signature=JSON.stringify(status);if(signature!==lastSent){lastSent=signature;if(window.parent!==window)window.parent.postMessage({type:'jam-audio-status',status},location.origin);}
  const ready=!!document.body;if(!ready)return;
  let button=document.getElementById('jam-enable-sound');
  if(!button){button=document.createElement('button');button.id='jam-enable-sound';button.type='button';button.textContent='ENABLE AUDIO';button.setAttribute('aria-label','Enable game sound');Object.assign(button.style,{position:'fixed',right:'12px',bottom:'12px',zIndex:'11000',padding:'11px 15px',background:'#e8d55b',color:'#101525',border:'1px solid #e8d55b',font:'bold 11px monospace',cursor:'pointer'});button.onclick=()=>void resume();document.body.append(button)}
  const hidden=status.state!=='blocked';if(button.hidden!==hidden)button.hidden=hidden;return status;
 }
 async function resume(){
  lastError='';if(window.navigator?.userActivation?.isActive)prime();discover();
  if(document.hidden||gamePaused())return publish();
  const requests=[];
  for(const item of [...blockedMedia,...pausedMedia]){pausedMedia.delete(item);try{requests.push(Promise.resolve(item.play()).catch(error=>{lastError=error?.message||'Game audio is blocked.'}))}catch(error){lastError=error?.message||'Game audio is blocked.'}}
  for(const context of contexts)if(context.state!=='closed'&&context.state!=='running'){
   try{requests.push(Promise.resolve(context.resume()).then(()=>{if(context.state==='running')unlocked=true}).catch(e=>{lastError=e?.message||'Audio could not resume.'}))}catch(e){lastError=e?.message||'Audio could not resume.'}
  }
  await Promise.all(requests);return publish();
 }
 for(const name of ['AudioContext','webkitAudioContext']){
  const Original=window[name];if(typeof Original!=='function')continue;
  let ProxyConstructor=wrapped.get(Original);
  if(!ProxyConstructor){ProxyConstructor=new Proxy(Original,{construct(target,args,newTarget){const rate=args[0]?.sampleRate,usePrime=nativeWarmup&&primed&&!primeClaimed&&primed.state!=='closed'&&(!rate||rate===primed.sampleRate)&&(newTarget===ProxyConstructor||newTarget===Original);const context=usePrime?primed:Reflect.construct(target,args,newTarget);if(usePrime)primeClaimed=true;register(context);return context}});wrapped.set(Original,ProxyConstructor)}
  try{window[name]=ProxyConstructor}catch{}
 }
 const Media=window.HTMLMediaElement?.prototype;
 if(Media?.play){const play=Media.play,pause=Media.pause;Media.play=function(...args){media.add(this);const result=play.apply(this,args);if(result?.then)result.then(()=>{blockedMedia.delete(this);publish()},error=>{if(error?.name==='NotAllowedError'){blockedMedia.add(this);lastError=error.message;publish()}});return result};if(pause)Media.pause=function(...args){blockedMedia.delete(this);pausedMedia.delete(this);return pause.apply(this,args)}}
 async function suspend(){const jobs=[];for(const item of media)if(!item.paused){item.pause();pausedMedia.add(item)}for(const context of contexts)if(context.state==='running'&&typeof context.suspend==='function')jobs.push(Promise.resolve(context.suspend()).catch(()=>{}));await Promise.all(jobs);return publish()}
 window.JamAudio={resume,suspend,inspect:()=>{discover();return inspect()},report:()=>({status:inspect(),nativeWarmup,primed:!!primed,primeClaimed,contexts:[...contexts].map(context=>({state:context.state,sampleRate:context.sampleRate})),mediaCount:media.size,blockedMedia:blockedMedia.size,lastError})};
 const gesture=e=>{if(window.jamAudioScope?.autoUnlock!==false&&e.isTrusted&&!document.hidden&&!gamePaused()){prime();void resume()}};
 for(const type of ['pointerdown','pointerup','keydown','touchend'])window.addEventListener(type,gesture,{capture:true,passive:true});
 window.addEventListener('message',e=>{if(e.source!==window.parent||e.origin!==location.origin)return;if(e.data?.type==='jam-enable-audio')void resume();if(e.data?.type==='jam-audio-query'){discover();publish()}});
 document.addEventListener('visibilitychange',publish);
 window.addEventListener('pagehide',()=>{if(primed&&!primeClaimed&&primed.state!=='closed')void primed.close?.()});
 document.addEventListener('DOMContentLoaded',()=>{
  if(window.jamAudioScope?.kind==='native'&&window.parent!==window){const controls=document.getElementById('controls');if(controls)controls.hidden=true}
  if(typeof MutationObserver==='function')for(const id of ['pause-label','resume','canvasmask']){const node=document.getElementById(id);if(node)new MutationObserver(publish).observe(node,{attributes:true,attributeFilter:['hidden','style','class']})}
  discover();publish();
 });
 discover();publish();
})();
