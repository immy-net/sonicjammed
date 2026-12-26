// Display size only: the engine owns canvas.width/height and its render target.
export function nativeDisplaySize(width,height,viewWidth,viewHeight,mode='standard'){
 const w=Number(width)>0?Number(width):424,h=Number(height)>0?Number(height):240;
 const availableWidth=Math.max(0,Number(viewWidth)-32),availableHeight=Math.max(0,Number(viewHeight)-32);
 // Some SDL ports double their drawing buffer. The standard cap is based on
 // the logical 424×240 picture, not that backing buffer's pixel count.
 const scale=Math.max(0,Math.min(availableWidth/w,availableHeight/h,mode==='fit'?Infinity:1272/w,mode==='fit'?Infinity:720/h));
 return {width:w*scale,height:h*scale,scale};
}
export function fitNativeCanvas(canvas,stage,mode='standard'){
 const box=stage.getBoundingClientRect(),size=nativeDisplaySize(canvas.width,canvas.height,box.width,box.height,mode);
 // SDL writes inline !important pixel sizes. Replace those after a resize,
 // rather than fighting them with a lower-priority stylesheet rule.
 for(const name of ['width','height']){const value=size[name]+'px';if(canvas.style.getPropertyValue(name)!==value||canvas.style.getPropertyPriority(name)!=='important')canvas.style.setProperty(name,value,'important')}
 return size;
}
