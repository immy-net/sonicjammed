// Event-driven menu animation; no animation loop runs behind an active game.
export function createMotion({body,system=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)'),clock=()=>performance.now(),events=globalThis.window}={}){
 let preference=false,lastDetail=-Infinity;const active=new Set(),byElement=new WeakMap();
 const reduced=()=>preference||!!system?.matches;
 function sync(){body.classList.toggle('calm',reduced());if(reduced())for(const animation of [...active])animation.cancel();}
 function animate(element,frames,options={}){
  byElement.get(element)?.cancel();
  if(!element||reduced()||body.classList.contains('game-is-running')||typeof element.animate!=='function')return null;
  const animation=element.animate(frames,{duration:230,easing:'cubic-bezier(.2,.8,.2,1)',...options});active.add(animation);byElement.set(element,animation);
  const remove=()=>active.delete(animation);animation.addEventListener?.('finish',remove,{once:true});animation.addEventListener?.('cancel',remove,{once:true});return animation;
 }
 events?.addEventListener?.('jam-player-state',()=>{if(body.classList.contains('game-is-running'))for(const animation of [...active])animation.cancel()});
 system?.addEventListener?.('change',sync);sync();
 return {reduced,animate,setPreference(value){preference=!!value;sync()},enter(element){return animate(element,[{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}])},details(element){const now=clock(),quick=now-lastDetail<100;lastDetail=now;if(quick){byElement.get(element)?.cancel();return null}return this.enter(element)}};
}
