// The completed engine frame is copied immediately, before the WebGL drawing
// buffer can be discarded. The visible canvas has a physical-pixel backing
// store: source pixels are repeated by an integer factor, with no CSS upscale.
export function pixelPresentationBox(sourceWidth,sourceHeight,viewWidth,viewHeight,pixelRatio=1,mode='fit'){
 const ratio=Number.isFinite(pixelRatio)&&pixelRatio>0?pixelRatio:1;
 const width=Math.max(1,Math.trunc(sourceWidth)),height=Math.max(1,Math.trunc(sourceHeight));
 const availableWidth=Math.max(0,Math.floor((viewWidth-32)*ratio)),availableHeight=Math.max(0,Math.floor((viewHeight-32)*ratio));
 const limit=Math.min(availableWidth/width,availableHeight/height,mode==='standard'?1272*ratio/width:Infinity,mode==='standard'?720*ratio/height:Infinity);
 const factor=limit>=1?Math.floor(limit):Math.max(0,limit);
 const backingWidth=Math.max(1,Math.floor(width*factor)),backingHeight=Math.max(1,Math.floor(height*factor));
 return {sourceWidth:width,sourceHeight:height,backingWidth,backingHeight,width:backingWidth/ratio,height:backingHeight/ratio,
  left:Math.round((viewWidth*ratio-backingWidth)/2)/ratio,top:Math.round((viewHeight*ratio-backingHeight)/2)/ratio,
  pixelRatio:ratio,pixelScale:factor,integerScaling:factor>=1};
}
export function createNativePixelPresenter({source,target,stage,createCanvas=()=>document.createElement('canvas'),density=()=>globalThis.devicePixelRatio||1,onChange=()=>{},onFailure=()=>{}}){
 const context=target.getContext('2d',{alpha:false});if(!context)throw Error('A 2D pixel presentation surface could not be created.');
 const snapshot=createCanvas(),copyContext=snapshot.getContext('2d',{alpha:false});if(!copyContext)throw Error('A native frame snapshot could not be created.');
 let width=424,height=240,mode='fit',geometry=null,dirty=true,frames=0,failed=false;
 function layout(){
  const rect=stage.getBoundingClientRect();geometry=pixelPresentationBox(width,height,rect.width,rect.height,density(),mode);
  if(target.width!==geometry.backingWidth)target.width=geometry.backingWidth;
  if(target.height!==geometry.backingHeight)target.height=geometry.backingHeight;
  for(const canvas of [source,target])for(const key of ['width','height','left','top']){const value=geometry[key]+'px';if(canvas.style.getPropertyValue(key)!==value||canvas.style.getPropertyPriority(key)!=='important')canvas.style.setProperty(key,value,'important')}
  context.imageSmoothingEnabled=false;dirty=false;if(frames&&snapshot.width===width&&snapshot.height===height)drawSnapshot();onChange(geometry);return geometry;
 }
 function drawSnapshot(){context.imageSmoothingEnabled=false;context.globalCompositeOperation='copy';context.drawImage(snapshot,0,0,width,height,0,0,target.width,target.height)}
 function fail(error){if(failed)return;failed=true;target.hidden=true;source.style.removeProperty('opacity');onFailure(error)}
 function present(baseWidth,baseHeight){
  if(failed)return;
  try{
   if(!Number.isInteger(baseWidth)||!Number.isInteger(baseHeight)||baseWidth<1||baseWidth>4096||baseHeight<1||baseHeight>2160)throw Error('Invalid engine base resolution.');
   if(width!==baseWidth||height!==baseHeight){width=baseWidth;height=baseHeight;dirty=true}
   if(dirty)layout();
   // A filtered intermediate surface cannot be made pixel-perfect by a second
   // CSS hint. Reject a source-size mismatch instead of silently resampling it.
   if(source.width!==width||source.height!==height)throw Error('Engine surface '+source.width+'×'+source.height+' differs from base '+width+'×'+height+'.');
   if(snapshot.width!==width)snapshot.width=width;if(snapshot.height!==height)snapshot.height=height;
   copyContext.imageSmoothingEnabled=false;copyContext.globalCompositeOperation='copy';copyContext.drawImage(source,0,0,width,height,0,0,width,height);drawSnapshot();
   if(!frames){source.style.setProperty('opacity','0');target.hidden=false}frames++;
  }catch(error){fail(error)}
 }
 return {present,fail,layout(){dirty=true;return layout()},setMode(value){mode=value==='standard'?'standard':'fit';dirty=true;return layout()},
  inspect:()=>({backend:'native-frame-to-physical-canvas',frames,failed,sourceWidth:source.width,sourceHeight:source.height,baseWidth:width,baseHeight:height,geometry}),
 };
}
