// Explicit engine pause API. Never click an element selected by a guessed ID.
(()=>{'use strict';
 if(window.JamPlayer)return;
 let paused=false;
 const state=window.jamPlayerState={paused:false};
 function module(){try{return typeof Module!=='undefined'?Module:window.Module}catch{return window.Module}}
 function inspect(){const engine=module();return {available:typeof engine?.pauseMainLoop==='function'&&typeof engine?.resumeMainLoop==='function',paused}}
 function publish(){const status=inspect();if(window.parent!==window)window.parent.postMessage({type:'jam-player-status',status},location.origin);return status}
 async function togglePause(){
  if(document.hidden)return {...inspect(),detail:'Return to the game tab first.'};
  const engine=module();if(!inspect().available)return {available:false,paused,detail:'Use Enter or the game’s own pause menu.'};
  try{
   if(paused){engine.resumeMainLoop();paused=false;state.paused=false;await window.JamAudio?.resume?.()}
   else{engine.pauseMainLoop();paused=true;state.paused=true;await window.JamAudio?.suspend?.()}
   return publish();
  }catch(error){return {...inspect(),detail:error.message||'Pause is unavailable.'}}
 }
 window.JamPlayer={inspect,publish,togglePause};
 window.addEventListener('message',event=>{if(event.source!==window.parent||event.origin!==location.origin)return;if(event.data?.type==='jam-player-query')publish()});
 let attempts=0,timer;function check(){if(publish().available||++attempts>=120)clearInterval(timer)}
 document.addEventListener('DOMContentLoaded',()=>{check();if(!inspect().available)timer=setInterval(check,1000)});publish();
})();
