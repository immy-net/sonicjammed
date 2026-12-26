// Display size only: the engine owns canvas.width/height and its render target.
export function nativeDisplaySize(width,height,viewWidth,viewHeight,mode='standard',pixelRatio=1){
 const positive=(value,fallback)=>Number.isFinite(Number(value))&&Number(value)>0?Number(value):fallback;
 const w=positive(width,424),h=positive(height,240),ratio=positive(pixelRatio,1);
 const vw=positive(viewWidth,0),vh=positive(viewHeight,0);
 // SDL may double the 240-line picture. Measure magnification from the logical
 // source pixels, rather than treating repeated backing-buffer pixels as new art.
 const multiple=h%240===0&&Number.isInteger(w/(h/240))?Math.max(1,h/240):1;
 const logicalWidth=w/multiple,logicalHeight=h/multiple;
 const availableWidth=Math.floor(Math.max(0,vw-32)*ratio),availableHeight=Math.floor(Math.max(0,vh-32)*ratio);
 const limit=Math.max(0,Math.min(availableWidth/logicalWidth,availableHeight/logicalHeight,mode==='fit'?Infinity:Math.floor(1272*ratio)/logicalWidth,mode==='fit'?Infinity:Math.floor(720*ratio)/logicalHeight));
 // A fractional reduction is only necessary when even 1x cannot fit. Every
 // enlargement repeats a logical pixel into a whole number of display pixels.
 const pixelScale=limit>=1?Math.floor(limit):limit;
 const physicalWidth=logicalWidth*pixelScale,physicalHeight=logicalHeight*pixelScale;
 return {width:physicalWidth/ratio,height:physicalHeight/ratio,scale:physicalWidth/ratio/w,
  left:Math.round((vw*ratio-physicalWidth)/2)/ratio,top:Math.round((vh*ratio-physicalHeight)/2)/ratio,
  pixelScale,logicalWidth,logicalHeight,pixelRatio:ratio,integerScaling:limit>=1};
}
export function fitNativeCanvas(canvas,stage,mode='standard',pixelRatio=globalThis.devicePixelRatio||1){
 const box=stage.getBoundingClientRect(),size=nativeDisplaySize(canvas.width,canvas.height,box.width,box.height,mode,pixelRatio);
 // SDL writes inline !important pixel sizes. Replace those after a resize,
 // rather than fighting them with a lower-priority stylesheet rule.
 for(const name of ['width','height','left','top']){const value=size[name]+'px';if(canvas.style.getPropertyValue(name)!==value||canvas.style.getPropertyPriority(name)!=='important')canvas.style.setProperty(name,value,'important')}
 return size;
}
