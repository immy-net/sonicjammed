// Owned emulator frames only. Mute the output gain, never suspend emulation.
(()=>{'use strict';if(window.JamGameMute)return;
 const prototype=window.AudioNode?.prototype,connect=prototype?.connect,disconnect=prototype?.disconnect,masters=new Map(),originalMedia=new Map();let muted=false;
 function master(context){if(masters.has(context))return masters.get(context);if(!context?.createGain||!connect)return null;const gain=context.createGain();gain.gain.value=muted?0:1;connect.call(gain,context.destination);masters.set(context,gain);return gain}
 if(connect){prototype.connect=function(destination,...args){if(destination===this.context?.destination&&typeof this.context?.startRendering!=='function'){const gain=master(this.context);if(gain&&this!==gain){const result=connect.call(this,gain,...args);return result===gain?destination:result}}return connect.call(this,destination,...args)};
  if(disconnect)prototype.disconnect=function(...args){if(args[0]===this.context?.destination&&masters.has(this.context))args[0]=masters.get(this.context);return disconnect.apply(this,args)};
 }
 function applyMedia(){if(!muted){for(const [item,previous] of originalMedia)item.muted=previous;originalMedia.clear();return}for(const item of document.querySelectorAll?.('audio,video')||[]){if(!originalMedia.has(item))originalMedia.set(item,item.muted);item.muted=true}}
 const mediaPrototype=window.HTMLMediaElement?.prototype;if(mediaPrototype?.play){const play=mediaPrototype.play;mediaPrototype.play=function(...args){if(muted){if(!originalMedia.has(this))originalMedia.set(this,this.muted);this.muted=true}return play.apply(this,args)}}
 const inspect=()=>({available:!!connect||!!window.HTMLMediaElement,muted});
 function set(value){muted=!!value;for(const gain of masters.values())gain.gain.value=muted?0:1;applyMedia();if(parent!==window)parent.postMessage({type:'jam-game-mute-status',status:inspect()},location.origin);return inspect()}
 window.JamGameMute={set,inspect};
 const observer=typeof MutationObserver==='function'?new MutationObserver(()=>{if(muted)applyMedia()}):null;observer?.observe(document.documentElement,{childList:true,subtree:true});
 window.addEventListener('message',event=>{if(event.source===parent&&event.origin===location.origin&&event.data?.type==='jam-game-mute')set(event.data.muted)});
 window.addEventListener('pagehide',()=>observer?.disconnect());
})();
