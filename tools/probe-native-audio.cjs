// Controlled engine-audio probe. Graphics are mocked, no speaker/browser is used.
// Usage: node tools/probe-native-audio.cjs s1 /path/to/local/index.data
// Optional S1/S2 timing-only probe: append --frame-delay [--baseline].
// It disables gameplay/rendering and temporarily exports Run in memory; no
// modified engine or decoded audio is written to disk.
const fs=require('fs'),vm=require('vm'),path=require('path');
const game=process.argv[2]||'s1',root=path.resolve(__dirname,'..','vendor','native-v15',game),frames=[],nodes=[],logs=[],glCalls=[];let objects=0,clock=0;const started=performance.now();
const gl=new Proxy({getSupportedExtensions:()=>[],getExtension:()=>null,getError:()=>0,getParameter:p=>({7936:'WebKit',7937:'WebGL',7938:'WebGL 1.0',35724:'WebGL GLSL ES 1.0',3379:4096,3386:[4096,4096],34921:16,34467:[]}[p]??16),getShaderParameter:()=>true,getProgramParameter:(p,q)=>q===35718||q===35721?0:true,getShaderInfoLog:()=>'',getProgramInfoLog:()=>'',getUniformLocation:()=>({id:++objects}),getAttribLocation:()=>0,viewport:(...args)=>glCalls.push(args),getContextAttributes:()=>({alpha:false,depth:true,stencil:false,antialias:false})},{get(target,key){if(key in target)return target[key];if(typeof key==='string'&&key.startsWith('create'))return ()=>({id:++objects});if(typeof key==='string'&&key.toUpperCase()===key)return 0;return ()=>{}}});
class WebGLRenderingContext{};class WebGL2RenderingContext extends WebGLRenderingContext{};Object.setPrototypeOf(gl,WebGLRenderingContext.prototype);const handlers={};const canvas={id:'canvas',width:424,height:240,style:{},getContext:type=>gl,addEventListener:(name,fn)=>{handlers[name]=fn},removeEventListener(){},getBoundingClientRect:()=>({left:0,top:0,width:1280,height:720}),setAttribute(){},focus(){}};
const doc={hidden:false,title:'',documentElement:{style:{}},body:{style:{},appendChild(){},append(){},requestFullscreen(){}},getElementById:id=>id==='canvas'?canvas:null,querySelector:s=>s==='#canvas'?canvas:null,querySelectorAll:()=>[],addEventListener:(name,fn)=>{handlers[name]=fn},removeEventListener(){},createElement:tag=>tag==='canvas'?canvas:{style:{},addEventListener(){},getContext:()=>gl},createEvent:()=>({initEvent(){}})};
class Audio{constructor(){this.state='running';this.sampleRate=44100;this.destination={};this.listener={}}addEventListener(){}resume(){this.state='running';return Promise.resolve()}suspend(){this.state='suspended';return Promise.resolve()}close(){this.state='closed';return Promise.resolve()}createScriptProcessor(size,a,channels){const node={size,channels,connect(){},disconnect(){}};nodes.push(node);return node}createBuffer(channels,size,rate){const data=Array.from({length:channels},()=>new Float32Array(size));return {numberOfChannels:channels,length:size,sampleRate:rate,getChannelData:i=>data[i]}}}
let resolveRuntime;const ready=new Promise(r=>resolveRuntime=r);const data=fs.readFileSync(process.argv[3]||'index.data'),array=data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
const release=root,measureDelay=process.argv.includes('--frame-delay'),baseline=process.argv.includes('--baseline');
let wasmBytes=new Uint8Array(fs.readFileSync(release+'/engine.wasm'));
if(measureDelay){
 const item=JSON.parse(fs.readFileSync(path.resolve(__dirname,'..','native-engines.json'),'utf8'))[game],patch=item?.frameDelayPatch;
 if(!patch)throw Error('Frame-delay comparison is supported for the supplied S1/S2 builds only.');
 if(require('crypto').createHash('sha256').update(wasmBytes).digest('hex')!==patch.outputSha256)throw Error('Unexpected WASM build.');
 if(baseline)wasmBytes.set(Buffer.from(patch.before,'hex'),patch.fileOffset);
 const read=(bytes,p)=>{let value=0,shift=0,byte;do{byte=bytes[p++];value|=(byte&127)<<shift;shift+=7}while(byte&128);return [value,p]},encode=value=>{const out=[];do{const byte=value&127;value>>>=7;out.push(byte|(value?128:0))}while(value);return out};
 const out=[...wasmBytes.slice(0,8)];let p=8;
 while(p<wasmBytes.length){const tag=wasmBytes[p],[length,start]=read(wasmBytes,p+1),end=start+length;
  if(tag===7){const [count,q]=read(wasmBytes,start),name=Buffer.from('jamRunBenchmark'),payload=[...encode(count+1),...wasmBytes.slice(q,end),...encode(name.length),...name,0,...encode(patch.functionIndex)];out.push(tag,...encode(payload.length),...payload)}
  else for(let q=p;q<end;q++)out.push(wasmBytes[q]);p=end;
 }
 wasmBytes=new Uint8Array(out);
}
const Module={noInitialRun:true,jamDataSize:array.byteLength,SDL2:{audioContext:new Audio()},wasmBinary:wasmBytes,getPreloadedPackage:()=>array,preRun:[()=>{Module.JamRuntime.ENV.SDL_AUDIODRIVER='emscripten'}],postRun:[],canvas,print:message=>logs.push(String(message)),printErr:message=>logs.push(String(message)),onRuntimeInitialized:()=>resolveRuntime(),locateFile:name=>path.join(root,name)};
const sandbox={Module,window:null,document:doc,navigator:{userAgent:'Firefox',platform:'Linux',hardwareConcurrency:4,getGamepads:()=>[]},screen:{width:1280,height:720},location:{href:'http://localhost/index.html',pathname:'/index.html',search:''},AudioContext:Audio,WebGLRenderingContext,WebGL2RenderingContext,ArrayBuffer,Uint8Array,Int8Array,Uint16Array,Int16Array,Uint32Array,Int32Array,Float32Array,Float64Array,WebAssembly,TextDecoder,TextEncoder,URL,console,performance:{now:()=>clock+performance.now()-started},Date:class extends Date{static now(){return 1700000000000+clock+performance.now()-started}},Buffer,require,process:undefined,__dirname:root,__filename:root+'/index.js',setTimeout,clearTimeout,setInterval,clearInterval,addEventListener:(name,fn)=>{handlers[name]=fn},removeEventListener(){},requestAnimationFrame:fn=>{frames.push(fn);return frames.length},cancelAnimationFrame(){},devicePixelRatio:1,innerWidth:1280,innerHeight:720,alert:message=>logs.push('ALERT '+message),getComputedStyle:()=>({getPropertyValue:()=>0})};sandbox.window=sandbox;
const source=fs.readFileSync(root+'/engine.js','utf8');
vm.runInNewContext(source,sandbox,{filename:game+'-engine.js'});
(async()=>{await ready;Module.Jam=Module.JamRuntime;console.log('READY',game,'FS',Module.Jam.FS.readdir('/'));Module.JamRuntime.ENV.SDL_AUDIODRIVER='emscripten';try{Module.Jam.callMain([])}catch(e){if(e!=='unwind')console.log('MAIN ERROR',e.stack||e)}if(measureDelay){
 // Exact supplied S1/S2 layout: global Engine, gameSpeed=0, refreshRate=60.
 // The Run header and processEvents execute; gameplay and FlipScreen do not.
 const pointer=5266728;Module.HEAP32[(pointer+524336)>>2]=0;Module.HEAP32[(pointer+524740)>>2]=60;
 const times=[];for(let i=0;i<20;i++){const begin=performance.now();Module.asm.jamRunBenchmark(pointer);times.push(performance.now()-begin)}
 console.log('FRAME_DELAY_BENCHMARK',JSON.stringify({game,mode:baseline?'baseline':'patched',iterations:times.length,meanMs:times.reduce((a,b)=>a+b,0)/times.length,minMs:Math.min(...times),maxMs:Math.max(...times),scope:'Frame timing and event polling only; gameplay/rendering disabled; temporary Run export added for this measurement'}));process.exit(0);
 }
 console.log('INITIAL SDL ERROR' ,Module.Jam.UTF8ToString(Module.asm.jamSDLError()));if(!nodes.length){console.log('AUDIO RECOVERY',Module.asm.jamSDLInit(16),Module.asm.jamInitAudio())}try{Module.asm.jamPlaySfx(0,0)}catch(e){console.log('SFX ERROR',String(e))}console.log('MAIN LOG',logs.slice(-20),'AUDIO NODES',nodes.length,'CANVAS',canvas.width,canvas.height,'VIEWPORT',glCalls.slice(-3));
 let peak=0,nonzero=0,callbacks=0,errors=[];
 for(let frame=0;frame<360;frame++){
  clock=frame*1000/60;const fn=frames.shift();if(fn)try{fn(frame*1000/60)}catch(e){errors.push(String(e));break}
  for(const node of nodes){if(!node.onaudioprocess)continue;const buffer=new Audio().createBuffer(node.channels,node.size,44100);try{node.onaudioprocess({outputBuffer:buffer});callbacks++;for(let c=0;c<node.channels;c++)for(const value of buffer.getChannelData(c)){if(value!==0)nonzero++;peak=Math.max(peak,Math.abs(value))}}catch(e){errors.push(String(e));break}}
 }
 console.log('RESULT',JSON.stringify({game,peak,nonzero,callbacks,errors,logs:logs.slice(-25),audio:Module.SDL2?Object.keys(Module.SDL2):[],files:Module.Jam.FS.readdir('/')}));process.exit(0);
})().catch(e=>{console.error(e.stack||e);process.exit(1)});setTimeout(()=>{console.log('TIMEOUT',logs.slice(-15));process.exit(2)},15000);
