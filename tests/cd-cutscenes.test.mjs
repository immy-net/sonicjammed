import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {CD_CUTSCENES,resolveCDCutscene,cdCutsceneURL} from '../cd-cutscene-catalogue.mjs';
import {createCDCutscenePlayer} from '../cd-cutscene-player.mjs';

const settle=async()=>{for(let i=0;i<8;i++)await Promise.resolve()};
function harness({reject=false,source,readError}={}){
 class Element{constructor(){this.hidden=true;this.textContent=''}focus(){}}
 class Video extends Element{
  constructor(){super();this.handlers=new Map();this.paused=true;this.ended=false;this.src='';this.loads=0;this.calls=0;this.reject=reject}
  addEventListener(name,fn){this.handlers.set(name,fn)}removeEventListener(name){this.handlers.delete(name)}
  emit(name){this.handlers.get(name)?.()}
  play(){this.calls++;if(this.reject){const error=Error('autoplay');error.name='NotAllowedError';return Promise.reject(error)}this.paused=false;this.emit('play');return Promise.resolve()}
  pause(){this.paused=true;this.emit('pause')}load(){this.loads++;this.ended=false;this.error=null}removeAttribute(name){if(name==='src')this.src=''}
 }
 const video=new Video(),overlay=new Element(),title=new Element(),status=new Element(),playButton=new Element(),skipButton=new Element(),reads=[],notices=[],resumed=[];
 let suspended=0,time=0;
 const player=createCDCutscenePlayer({video,overlay,title,status,playButton,skipButton,clock:()=>time,
  readClip:id=>{reads.push(id);if(readError)throw readError;return source===undefined?'https://jam.example/videos/cd/'+CD_CUTSCENES.find(slot=>slot.id===id).file:source},
  onSuspend:()=>({lease:++suspended}),onResume:lease=>resumed.push(lease),onNotice:value=>notices.push(value),
 });
 return {player,video,overlay,title,status,playButton,skipButton,reads,notices,resumed,get suspended(){return suspended},advance:()=>{time=500}};
}
test('the six native movie names resolve to distinct JP/US bundled clips without accepting arbitrary URLs',()=>{
 assert.equal(CD_CUTSCENES.length,6);
 for(const slot of CD_CUTSCENES){assert.equal(resolveCDCutscene(slot.file),slot);assert.equal(resolveCDCutscene('videos/'+slot.file.replace('.mp4','.ogv').toLowerCase()),slot);assert.ok(cdCutsceneURL(slot.id).endsWith('/videos/cd/'+slot.file))}
 assert.equal(resolveCDCutscene('Good_EndingUS').id,'good-us');assert.equal(resolveCDCutscene('opening').id,'opening-jp');assert.equal(resolveCDCutscene('unknown'),null);assert.equal(cdCutsceneURL('https://elsewhere/movie'),null);
});
test('no cutscene loads before a request; the selected movie alone acquires the game pause lease',async()=>{
 const h=harness();assert.deepEqual(h.reads,[]);assert.equal(h.video.src,'');assert.equal(h.suspended,0);
 assert.equal(h.player.request('openingus'),true);assert.equal(h.suspended,1);assert.equal(h.overlay.hidden,false);await settle();
 assert.deepEqual(h.reads,['opening-us']);assert.ok(h.video.src.endsWith('OpeningUS.mp4'));assert.equal(h.player.inspect().phase,'playing');assert.equal(h.video.volume,.8);
 assert.equal(h.player.request('OpeningUS'),true);assert.equal(h.player.request('Bad_Ending'),false);assert.equal(h.suspended,1);assert.equal(h.reads.length,1);
 await h.player.skip();assert.equal(h.video.src,'');assert.equal(h.overlay.hidden,true);assert.deepEqual(h.resumed,[{lease:1}]);
});
test('autoplay blocking leaves a working play/skip screen and never resumes gameplay behind the movie',async()=>{
 const h=harness({reject:true});h.player.request('Good_Ending');await settle();assert.equal(h.player.inspect().phase,'ready');assert.equal(h.playButton.hidden,false);assert.equal(h.resumed.length,0);
 h.video.reject=false;await h.player.play();assert.equal(h.player.inspect().phase,'playing');assert.equal(h.resumed.length,0);
 h.video.ended=true;h.video.emit('ended');await settle();assert.equal(h.player.inspect().active,false);assert.equal(h.player.inspect().lastResult.reason,'ended');assert.equal(h.resumed.length,1);
});
test('pause/resume affects the movie while the game stays held; an intentional skip releases it once',async()=>{
 const h=harness();h.player.request('Bad_EndingUS');await settle();assert.equal((await h.player.togglePause()).paused,true);assert.equal(h.resumed.length,0);assert.equal((await h.player.togglePause()).paused,false);assert.equal(h.resumed.length,0);
 const event={key:'Enter',repeat:true,target:{closest:()=>null},preventDefault(){},stopImmediatePropagation(){}};
 h.player.keydown(event);assert.equal(h.player.inspect().active,true);h.advance();h.player.keydown({...event,repeat:false});await settle();assert.equal(h.resumed.length,1);assert.equal(h.player.inspect().lastResult.reason,'skipped');
 await h.player.skip();assert.equal(h.resumed.length,1);
});
test('a missing clip can continue safely and a decode error retains explicit retry/skip controls',async()=>{
 const missing=harness({source:null});missing.player.request('Opening');await settle();assert.equal(missing.player.inspect().active,false);assert.equal(missing.notices.length,1);assert.equal(missing.resumed.length,1);
 const failed=harness();failed.player.request('Bad_Ending');await settle();failed.video.error={code:4};failed.video.emit('error');assert.equal(failed.player.inspect().phase,'error');assert.equal(failed.playButton.hidden,false);assert.equal(failed.resumed.length,0);
 await failed.player.stopForClose();assert.equal(failed.video.src,'');assert.equal(failed.resumed.length,0);
});
test('closing cancels a pending movie lookup and cannot start media or resume the game afterward',async()=>{
 let resolve;const source=new Promise(done=>resolve=done),h=harness({source});h.player.request('Good_EndingUS');await h.player.dispose();resolve('https://jam.example/later.mp4');await settle();
 assert.equal(h.video.src,'');assert.equal(h.video.calls,0);assert.equal(h.resumed.length,0);assert.equal(h.player.request('Opening'),false);
});
test('hiding or pausing while a movie is loading prevents playback until an explicit resume',async()=>{
 let resolve;const h=harness({source:new Promise(done=>resolve=done)});h.player.request('Opening');h.player.pause();resolve('https://jam.example/videos/cd/Opening.mp4');await settle();
 assert.equal(h.video.calls,0);assert.equal(h.player.inspect().phase,'paused');assert.equal(h.resumed.length,0);await h.player.play();assert.equal(h.player.inspect().phase,'playing');await h.player.skip();assert.equal(h.resumed.length,1);
});

function uleb(bytes,start){let value=0,shift=0,byte;do{byte=bytes[start++];value|=(byte&127)<<shift;shift+=7}while(byte&128);return [value,start]}
function encode(value){const out=[];do{const byte=value&127;value>>>=7;out.push(byte|(value?128:0))}while(value);return out}
function addVideoProbeExport(bytes){
 const out=[...bytes.subarray(0,8)];let p=8;
 while(p<bytes.length){const tag=bytes[p],[length,start]=uleb(bytes,p+1),end=start+length;
  if(tag===7){const [count,q]=uleb(bytes,start),name=Buffer.from('jamVideoProbe'),payload=[...encode(count+1),...bytes.subarray(q,end),...encode(name.length),...name,0,...encode(1689)];out.push(tag,...encode(payload.length),...payload)}else for(let q=p;q<end;q++)out.push(bytes[q]);p=end;
 }
 return new Uint8Array(out);
}
test('the actual patched CD WASM forwards all six original requests to JavaScript without entering the unavailable decoder',async()=>{
 const root=new URL('../',import.meta.url),config=JSON.parse(await readFile(new URL('native-engines.json',root),'utf8')).cd;
 const bytes=addVideoProbeExport(await readFile(new URL(config.wasm,root)));assert.ok(WebAssembly.validate(bytes));
 let ready,fail;const done=new Promise((resolve,reject)=>{ready=resolve;fail=reject}),requests=[],errors=[];
 const canvas={style:{},addEventListener(){},getContext:()=>null};
 const Module={noInitialRun:true,noExitRuntime:true,jamDataSize:1,wasmBinary:bytes,canvas,getPreloadedPackage:()=>new ArrayBuffer(1),onRuntimeInitialized:ready,onAbort:fail,print(){},printErr:message=>errors.push(message),JamVideo:{request:name=>{requests.push(name);return true}}};
 const sandbox={Module,window:null,document:{currentScript:null,getElementById:()=>canvas,addEventListener(){},documentElement:{style:{}},body:{style:{}}},navigator:{userAgent:'test',platform:'Linux'},location:{href:'https://jam.example/native-player.html',pathname:'/native-player.html',origin:'https://jam.example'},console,WebAssembly,ArrayBuffer,Uint8Array,Int8Array,Uint16Array,Int16Array,Uint32Array,Int32Array,Float32Array,Float64Array,TextDecoder,TextEncoder,URL,performance,setTimeout,clearTimeout,setInterval,clearInterval,addEventListener(){},removeEventListener(){},requestAnimationFrame(){},cancelAnimationFrame(){}};
 sandbox.window=sandbox;vm.runInNewContext(await readFile(new URL(config.script,root),'utf8'),sandbox,{filename:'cd-engine.js'});await done;
 const pointer=Module.asm.malloc(256);assert.ok(pointer);Module.HEAP32[8177360>>2]=12345;
 for(const slot of CD_CUTSCENES){Module.HEAPU8.set(Buffer.from(slot.file.replace('.mp4','')+'\0'),pointer);Module.asm.jamVideoProbe(pointer)}
 assert.deepEqual(requests,CD_CUTSCENES.map(slot=>slot.file.replace('.mp4','')));assert.equal(Module.HEAP32[8177360>>2],12345,'native video-wait state is untouched');assert.deepEqual(errors,[]);
 Module.JamVideo.request=()=>{throw Error('callback failure')};Module.asm.jamVideoProbe(pointer);assert.ok(errors.some(message=>message.includes('callback failure')));
 Module.JamVideo.request=name=>{requests.push(name);return true};Module.asm.jamVideoProbe(pointer);assert.equal(requests.length,7,'the stack and bridge still work after a handled callback failure');Module.asm.free(pointer);
});
test('the CD movie bridge changes only the verified function body in the original engine',async()=>{
 const root=new URL('../',import.meta.url),item=JSON.parse(await readFile(new URL('native-engines.json',root),'utf8')).cd,patch=item.videoPatch,bytes=await readFile(new URL(item.wasm,root)),sha=value=>createHash('sha256').update(value).digest('hex');
 assert.equal(sha(bytes.subarray(0,patch.fileOffset)),patch.prefixSha256);assert.equal(sha(bytes.subarray(patch.fileOffset+patch.byteLength)),patch.suffixSha256);assert.equal(sha(bytes.subarray(patch.fileOffset,patch.fileOffset+patch.byteLength)),patch.bodyOutputSha256);assert.equal(sha(bytes),patch.outputSha256);
});
test('all six compressed movies are bundled intact with fast-start metadata before their media data',async()=>{
 const root=new URL('../videos/cd/',import.meta.url),report=JSON.parse(await readFile(new URL('COMPRESSION-REPORT.json',root),'utf8'));
 assert.equal(report.files.length,6);assert.ok(report.bytes<report.sourceBytes*.3);
 for(const slot of CD_CUTSCENES){const record=report.files.find(row=>row.file===slot.file);assert.ok(record);const bytes=await readFile(new URL(slot.file,root));assert.equal(bytes.length,record.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),record.sha256);
  let p=0,moov=-1,mdat=-1;while(p+8<=bytes.length){let size=bytes.readUInt32BE(p);const type=bytes.toString('ascii',p+4,p+8);if(size===1)size=Number(bytes.readBigUInt64BE(p+8));if(type==='moov')moov=p;if(type==='mdat')mdat=p;if(size<8)break;p+=size}assert.ok(moov>=0&&mdat>moov,slot.file+' supports progressive startup');
 }
 const html=await readFile(new URL('../native-player.html',import.meta.url),'utf8');assert.match(html,/<video[^>]+preload="none"/);assert.doesNotMatch(html,/<video[^>]+src=/);
});
