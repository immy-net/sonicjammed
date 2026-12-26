// Keep the shared iframe's viewport integral in both CSS pixels and, for
// ordinary screen/zoom densities, physical pixels. This applies to hosted
// games as well as owned native/emulator frames; it never scales their content.
export function viewportQuantum(ratio){
 for(let step=1;step<=20;step++)if(Math.abs(step*ratio-Math.round(step*ratio))<1e-5)return step;
 return 1;
}
export function playerViewportBox(rect,pixelRatio=1){
 const ratio=Number.isFinite(pixelRatio)&&pixelRatio>0?pixelRatio:1,step=viewportQuantum(ratio);
 let width=Math.max(0,Math.floor(rect.width/step)*step),height=Math.max(0,Math.floor(rect.height/step)*step);
 const align=(origin,available,size)=>{const first=Math.ceil(origin*ratio-1e-7),last=Math.floor((origin+available-size)*ratio+1e-7);return first<=last?Math.max(first,Math.min(last,Math.round((origin+(available-size)/2)*ratio)))/ratio:null};
 let globalLeft=align(rect.left,rect.width,width),globalTop=align(rect.top,rect.height,height);
 if(globalLeft===null){width=Math.max(0,width-step);globalLeft=align(rect.left,rect.width,width)??rect.left}
 if(globalTop===null){height=Math.max(0,height-step);globalTop=align(rect.top,rect.height,height)??rect.top}
 return {left:globalLeft-rect.left,top:globalTop-rect.top,width,height,pixelRatio:ratio,quantum:step,globalLeft,globalTop};
}
export function createPlayerViewport(container,frame,{host=window,onLayout=()=>{}}={}){
 let disposed=false,pending=false,last=null,query=null;
 function layout(){if(disposed)return;const box=playerViewportBox(container.getBoundingClientRect(),host.devicePixelRatio||1);for(const name of ['left','top','width','height']){const value=box[name]+'px';if(frame.style.getPropertyValue(name)!==value)frame.style.setProperty(name,value)}last=box;onLayout(box)}
 function schedule(){if(disposed||pending)return;pending=true;host.requestAnimationFrame(()=>{pending=false;layout()})}
 function watchDensity(){query?.removeEventListener?.('change',densityChanged);query=host.matchMedia?.('(resolution: '+(host.devicePixelRatio||1)+'dppx)');query?.addEventListener?.('change',densityChanged,{once:true})}
 function densityChanged(){watchDensity();schedule()}
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;observer?.observe(container);host.addEventListener('resize',schedule);host.visualViewport?.addEventListener('resize',schedule);watchDensity();layout();
 return {update:schedule,inspect:()=>last,dispose(){disposed=true;observer?.disconnect();host.removeEventListener('resize',schedule);host.visualViewport?.removeEventListener('resize',schedule);query?.removeEventListener?.('change',densityChanged)}};
}
