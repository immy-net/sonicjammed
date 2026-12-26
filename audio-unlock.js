// Observe only this player realm's existing game audio. No test tones or new
// music are created. resume() changes audio state, never the game loop.
(()=>{'use strict';
 if(window.JamAudio)return;
 const contexts=new Set(),wrapped=new WeakMap();let lastError='',lastSent='';
 function gamePaused(){
  if(window.jamAudioScope?.kind==='native'){const label=document.getElementById('pause-label');return !!label&&!label.hidden}
  if(window.jamAudioScope?.kind==='webretro'){const panel=document.getElementById('resume');if(!panel||panel.hidden)return false;const style=window.getComputedStyle?.(panel);return !!panel.getClientRects?.().length&&style?.display!=='none'&&style?.visibility!=='hidden'}
  return false;
 }
 function register(context){
  if(!context||typeof context.resume!=='function'||typeof context.state!=='string'||contexts.has(context))return;
  contexts.add(context);context.addEventListener?.('statechange',publish);publish();
  if(window.jamAudioScope?.autoUnlock!==false&&window.navigator?.userActivation?.isActive&&!document.hidden&&!gamePaused())void resume();
 }
 function discover(){
  for(const context of [window.SDL2?.audioContext,window.SDL?.audioContext,window.Module?.SDL2?.audioContext])register(context);
 }
 function inspect(){
  const states=[...contexts].map(c=>c.state),live=states.filter(s=>s!=='closed');
  if(document.hidden||gamePaused())return {state:'paused',contexts:live.length,detail:'Audio follows the paused player.'};
  if(!states.length)return {state:'waiting',contexts:0,detail:'Start the game, then click its screen or Enable audio.'};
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
  lastError='';discover();
  if(document.hidden||gamePaused())return publish();
  const requests=[];
  for(const context of contexts)if(context.state!=='closed'&&context.state!=='running'){
   try{requests.push(Promise.resolve(context.resume()).catch(e=>{lastError=e?.message||'Audio could not resume.'}))}catch(e){lastError=e?.message||'Audio could not resume.'}
  }
  await Promise.all(requests);return publish();
 }
 for(const name of ['AudioContext','webkitAudioContext']){
  const Original=window[name];if(typeof Original!=='function')continue;
  let ProxyConstructor=wrapped.get(Original);
  if(!ProxyConstructor){ProxyConstructor=new Proxy(Original,{construct(target,args,newTarget){const context=Reflect.construct(target,args,newTarget);register(context);return context}});wrapped.set(Original,ProxyConstructor)}
  try{window[name]=ProxyConstructor}catch{}
 }
 window.JamAudio={resume,inspect:()=>{discover();return inspect()}};
 const gesture=e=>{if(window.jamAudioScope?.autoUnlock!==false&&e.isTrusted&&!document.hidden&&!gamePaused())void resume()};
 for(const type of ['pointerdown','pointerup','keydown','touchend'])window.addEventListener(type,gesture,{capture:true,passive:true});
 window.addEventListener('message',e=>{if(e.source!==window.parent||e.origin!==location.origin)return;if(e.data?.type==='jam-enable-audio')void resume();if(e.data?.type==='jam-audio-query'){discover();publish()}});
 document.addEventListener('visibilitychange',publish);
 document.addEventListener('DOMContentLoaded',()=>{
  if(window.jamAudioScope?.kind==='native'&&window.parent!==window){const controls=document.getElementById('controls');if(controls)controls.hidden=true}
  if(typeof MutationObserver==='function')for(const id of ['pause-label','resume','canvasmask']){const node=document.getElementById(id);if(node)new MutationObserver(publish).observe(node,{attributes:true,attributeFilter:['hidden','style','class']})}
  discover();publish();
 });
 discover();publish();
})();
