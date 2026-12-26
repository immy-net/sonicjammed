// Native-player fixes loaded before the installed engine, scoped to this frame.
(()=>{'use strict';
 if(window.JamNativeCompat)return;
 const game=new URLSearchParams(location.search).get('game');
 const repaired=new WeakSet();let viewportRepairs=0;
 function wrapGL(gl){
  if(!gl||repaired.has(gl)||typeof gl.viewport!=='function')return gl;repaired.add(gl);
  for(const method of ['viewport','scissor']){const original=gl[method];if(typeof original!=='function')continue;
  gl[method]=function(x,y,width,height){
   // CD's SDL viewport can be in CSS pixels while its drawing buffer is in
   // device pixels. Only repair a full-aspect, default-framebuffer DPR mismatch.
   const w=this.drawingBufferWidth,h=this.drawingBufferHeight,dpr=window.devicePixelRatio||1;
   const binding=this.DRAW_FRAMEBUFFER_BINDING??this.FRAMEBUFFER_BINDING;
   const fullScreen=game==='cd'&&x===0&&y===0&&width>0&&height>0&&dpr>1.05&&w>width&&h>height&&Math.abs(w/width-dpr)<.06*dpr&&Math.abs(h/height-dpr)<.06*dpr&&Math.abs(width/height-w/h)<.025;
   if(fullScreen&&this.getParameter(binding)===null){viewportRepairs++;return original.call(this,0,0,w,h)}
   return original.call(this,x,y,width,height);
  }}return gl;
 }
 const Canvas=window.HTMLCanvasElement;
 if(game==='cd'&&Canvas?.prototype?.getContext){const getContext=Canvas.prototype.getContext;Canvas.prototype.getContext=function(type,...args){const context=getContext.call(this,type,...args);return /^(?:experimental-)?webgl2?$/.test(type)?wrapGL(context):context}}
 function layout(){
  if(game!=='cd'||document.getElementById('jam-native-layout'))return;
  const style=document.createElement('style');style.id='jam-native-layout';style.textContent='html,body{margin:0!important;padding:0!important;width:100%;min-height:100%;background:#000}canvas#canvas{position:fixed!important;inset:0!important;margin:0!important;padding:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;object-fit:contain!important;image-rendering:pixelated}';(document.head||document.documentElement).append(style);
 }
 layout();document.addEventListener('DOMContentLoaded',layout);
 // The native launcher already supports Z as jump. ASDZ all use that safe
 // action. X is retained as a jump alias, bypassing its older pause collision.
 const injected=new WeakSet(),held=new Set();let target=null;
 function emit(type){if(!target?.dispatchEvent)return;const event=new KeyboardEvent(type,{key:'z',code:'KeyZ',keyCode:90,which:90,bubbles:true,cancelable:true});for(const name of ['keyCode','which'])if(event[name]!==90)Object.defineProperty(event,name,{get:()=>90});injected.add(event);target.dispatchEvent(event)}
 function input(event){
  if(injected.has(event)||event.ctrlKey||event.metaKey||event.altKey||event.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;
  const code=event.code||'Key'+String(event.key||'').toUpperCase();if(!['KeyA','KeyS','KeyD','KeyZ','KeyX'].includes(code))return;
  if(event.isTrusted&&['s1','s2'].includes(game))void window.JamAudio?.resume?.();event.preventDefault();event.stopImmediatePropagation();target=event.target;
  if(event.type==='keydown'){const empty=held.size===0;held.add(code);if(empty)emit('keydown')}
  else if(held.delete(code)&&held.size===0)emit('keyup');
 }
 if(['s1','s2','cd'].includes(game)){window.addEventListener('keydown',input,true);window.addEventListener('keyup',input,true);window.addEventListener('blur',()=>{if(held.size){held.clear();emit('keyup')}})}
 window.JamNativeCompat={inspect:()=>({game,devicePixelRatio:window.devicePixelRatio||1,viewportRepairs}),wrapGL};
})();
