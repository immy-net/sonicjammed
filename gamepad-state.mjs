// Shared controller selection; keep an active pad stable across sparse browser slots.
export const padKey=pad=>pad?String(pad.index)+':'+pad.id:null;
export const padActive=pad=>!!pad&&(Array.from(pad.buttons||[]).some(b=>b?.pressed||b?.value>.5)||Array.from(pad.axes||[]).some(a=>Math.abs(a)>.3));
export function mergeGamepads(...lists){
 const found=new Map();
 for(const list of lists)for(const pad of Array.from(list||[])){
  if(!pad||pad.connected===false||!Number.isInteger(pad.index)||pad.index<0)continue;
  const key=padKey(pad),old=found.get(key);
  const previousTime=Number(old?.timestamp)||0,nextTime=Number(pad.timestamp)||0;
  if(!old||nextTime>previousTime||(nextTime===previousTime&&!padActive(old)&&padActive(pad)))found.set(key,pad);
 }
 return [...found.values()].sort((a,b)=>a.index-b.index);
}
export function selectPrimary(pads,previous,preferred){
 const current=pads.find(p=>padKey(p)===previous),chosen=pads.find(p=>padKey(p)===preferred);
 return chosen||(current&&(padActive(current)?current:pads.find(p=>padActive(p))||current))||pads.find(p=>padActive(p))||pads[0]||null;
}
export function snapshotPad(pad){
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,Number(n)||0));
 return {id:String(pad.id||'Controller'),index:pad.index,connected:true,mapping:pad.mapping==='standard'?'standard':'',timestamp:Number(pad.timestamp)||0,
  axes:Array.from(pad.axes||[]).slice(0,8).map(a=>clamp(a,-1,1)),buttons:Array.from(pad.buttons||[]).slice(0,32).map(b=>({pressed:!!b?.pressed,touched:!!b?.touched,value:clamp(b?.value,0,1)}))};
}
export function createExitGesture(holdMs=1000){
 let since=null,identity=null,latched=false;
 return {update(pad,time,enabled=true){
  const key=padKey(pad),held=enabled&&!!pad?.buttons[8]?.pressed&&!!pad?.buttons[9]?.pressed;
  if(!held||key!==identity){since=null;latched=false}identity=key;
  if(!held)return {held:false,fire:false,progress:0};
  if(since===null)since=time;
  const fire=!latched&&time-since>=holdMs;if(fire)latched=true;
  return {held:true,fire,progress:Math.min(1,(time-since)/holdMs)};
 }};
}
export function createCursorIdle(timeout=1000){
 let last=null;
 return {move(time){last=time},hide(){last=null},visible:time=>last!==null&&time-last<timeout};
}
