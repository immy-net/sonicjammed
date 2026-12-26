import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {nativeDisplaySize,fitNativeCanvas} from '../native-display.mjs';
import {observeNativeAudio} from '../native-audio-meter.mjs';

test('standard display fits the full picture at the reported desktop size, including doubled SDL buffers',()=>{
 for(const [width,height] of [[424,240],[848,480],[1696,960]]){
  const size=nativeDisplaySize(width,height,2048,888);
  assert.equal(size.width,1272);assert.equal(size.height,720);
  assert.equal(size.width/size.height,width/height);
 }
});
test('display downscales on small screens and keeps both dimensions inside the stage',()=>{
 for(const [w,h] of [[320,200],[768,1024],[1365,650],[1,1]]){
  for(const mode of ['standard','fit']){const size=nativeDisplaySize(424,240,w,h,mode);
   assert.ok(size.width<=Math.max(0,w-32));assert.ok(size.height<=Math.max(0,h-32));
   if(size.height)assert.ok(Math.abs(size.width/size.height-424/240)<1e-10);
  }
 }
 const fit=nativeDisplaySize(424,240,2048,888,'fit');assert.equal(fit.height,720);assert.equal(fit.pixelScale,3);
 const tallFit=nativeDisplaySize(424,240,2048,1080,'fit');assert.equal(tallFit.height,960);assert.equal(tallFit.width,1696);
});
test('SDL inline important sizes are replaced without changing the engine drawing buffer or repeatedly writing styles',()=>{
 const values=new Map([['width','2048px'],['height','1200px']]),priorities=new Map();let writes=0;
 const canvas={get width(){return 848},set width(v){throw Error('Drawing buffer changed')},get height(){return 480},set height(v){throw Error('Drawing buffer changed')},style:{getPropertyValue:n=>values.get(n),getPropertyPriority:n=>priorities.get(n),setProperty(n,v,p){writes++;values.set(n,v);priorities.set(n,p)}}};
 let box={width:2048,height:888};const stage={getBoundingClientRect:()=>box};
 fitNativeCanvas(canvas,stage);assert.equal(values.get('width'),'1272px');assert.equal(values.get('height'),'720px');assert.equal(priorities.get('width'),'important');
 assert.equal(values.get('left'),'388px');assert.equal(values.get('top'),'84px');
 fitNativeCanvas(canvas,stage);assert.equal(writes,4);
 box={width:800,height:450};fitNativeCanvas(canvas,stage);assert.equal(writes,8);assert.ok(parseFloat(values.get('height'))<=418);
});
test('the audio observer delegates every buffer with its original receiver and samples infrequently',()=>{
 let calls=0,reads=0,ticks=0;const node={onaudioprocess(){assert.equal(this,node);return ++calls}},values=new Float32Array(2048).fill(.25);
 const event={outputBuffer:{numberOfChannels:2,getChannelData(){reads++;return values}}};
 const meter=observeNativeAudio(node,()=>++ticks);for(let i=0;i<256;i++)assert.equal(node.onaudioprocess(event),i+1);
 const stats=meter.inspect();assert.equal(stats.callbacks,256);assert.equal(stats.sampledBuffers,4);assert.equal(stats.nonzeroBuffers,1);assert.equal(stats.peak,.25);
 assert.equal(reads,2,'once non-zero output is confirmed, extra PCM scans stop');assert.equal(ticks,8);assert.equal(stats.averageSampledCallbackMs,1);
 const callback=node.onaudioprocess;assert.equal(observeNativeAudio(node),meter);assert.equal(node.onaudioprocess,callback);
});
test('audio output can be detected after initial silence and engine callback failures remain visible',()=>{
 let active=false;const node={onaudioprocess(){}};const meter=observeNativeAudio(node,()=>0),event={outputBuffer:{numberOfChannels:1,getChannelData:()=>new Float32Array(32).fill(active?.5:0)}};
 node.onaudioprocess(event);assert.equal(meter.inspect().nonzeroBuffers,0);active=true;
 for(let i=0;i<64;i++)node.onaudioprocess(event);assert.equal(meter.inspect().nonzeroBuffers,1);
 const error=Error('SDL failed'),broken={onaudioprocess(){throw error}};observeNativeAudio(broken);assert.throws(()=>broken.onaudioprocess(event),error);
});
test('Sonic 1/2 retain the verified frame-delay removal alongside the isolated pixel presenter hook',async()=>{
 const root=new URL('../',import.meta.url),manifest=JSON.parse(await readFile(new URL('native-engines.json',root),'utf8'));
 for(const game of ['s1','s2']){
  const item=manifest[game],bytes=await readFile(new URL(item.wasm,root)),patch=item.frameDelayPatch;
  assert.ok(WebAssembly.validate(bytes));assert.equal(patch.function,'RetroEngine::Run()');
  assert.equal(patch.after,'1a0101'); // drop (delay argument), nop, nop
  assert.equal(bytes.subarray(patch.fileOffset,patch.fileOffset+3).toString('hex'),patch.after);
  const original=Buffer.from(bytes);Buffer.from(patch.before,'hex').copy(original,patch.fileOffset);
  if(item.pixelPatch){const pixel=item.pixelPatch;assert.equal(pixel.inputSha256,patch.outputSha256);assert.equal(createHash('sha256').update(bytes.subarray(0,pixel.fileOffset)).digest('hex'),pixel.prefixSha256);assert.equal(createHash('sha256').update(bytes.subarray(pixel.fileOffset+pixel.byteLength)).digest('hex'),pixel.suffixSha256)}else assert.equal(createHash('sha256').update(original).digest('hex'),patch.inputSha256,'all other bytes match the previous release');
  assert.ok(WebAssembly.validate(original));
 }
 assert.equal(manifest.cd.videoPatch.inputSha256,'1a2877dfb038c782b1d12badddc04f094f888f57ca2eb5b191793b7af6038eb2','CD movie hook derives from the validated engine');
});
