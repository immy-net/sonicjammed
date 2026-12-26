import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {controlRows,parseBindingRows,createControlBar} from '../player-controls.mjs';
import {injectPlayerScripts} from '../player-html.mjs';
import {GAMES,GAME_BY_ID} from '../collection.mjs';
import {prepareWebretroHTML} from '../webretro-host.mjs';
const source=await readFile(new URL('../audio-unlock.js',import.meta.url),'utf8');
async function host({scope,paused=false,hidden=false,active=false,reject=false,existing=false,game,lease=false,wrongOwner=false}={}){
 const events=new Map(),elements=new Map(),sent=[];let calls=0;
 const listen=(type,fn)=>{if(!events.has(type))events.set(type,[]);events.get(type).push(fn)};
 class Audio{constructor(options={}){this.sampleRate=options.sampleRate||48000;this.state='suspended';this.listeners=[];this.destination={}}addEventListener(type,fn){this.listeners.push(fn)}resume(){calls++;if(reject)return Promise.reject(Error('NotAllowedError'));this.state='running';for(const fn of this.listeners)fn();return Promise.resolve()}}
 const document={hidden,body:{append:node=>elements.set(node.id,node)},getElementById:id=>elements.get(id)||null,addEventListener:listen,createElement:()=>({style:{},hidden:false,setAttribute(){}})};
 if(scope==='native')elements.set('pause-label',{hidden:!paused});
 if(scope==='webretro')elements.set('resume',{hidden:!paused,getClientRects:()=>[{}]});
 const parent={postMessage:message=>sent.push(message)},sandbox={document,location:{origin:'https://jam.example'},navigator:{userActivation:{isActive:active}},AudioContext:Audio,webkitAudioContext:Audio,Proxy,Reflect,Promise,Set,WeakMap,console,parent};
 sandbox.window=sandbox;sandbox.addEventListener=listen;sandbox.getComputedStyle=()=>({display:'block',visibility:'visible'});if(scope)sandbox.jamAudioScope={kind:scope,game};
 const leased=lease?new Audio({sampleRate:44100}):null;if(leased){leased.state='running';parent.jamAudioLease={game,context:leased,owner:wrongOwner?{}:sandbox}}
 const original=existing?new Audio():null;if(original)sandbox.SDL2={audioContext:original};
 const context=vm.createContext(sandbox);if(leased&&!wrongOwner)vm.runInContext('parent.jamAudioLease.owner=window',context);vm.runInContext(source,context);
 return {sandbox,Audio,elements,sent,document,parent,original,leased,get calls(){return calls},emit(type,event={}){for(const fn of events.get(type)||[])fn(event)},async settle(){await Promise.resolve();await Promise.resolve()}};
}
test('audio contexts are tracked in their own iframe and resume on trusted gestures',async()=>{
 const h=await host(),context=new h.sandbox.AudioContext();assert.ok(context instanceof h.Audio);assert.equal(h.sandbox.AudioContext,h.sandbox.webkitAudioContext);
 assert.equal(h.sandbox.JamAudio.inspect().state,'blocked');h.emit('pointerdown',{isTrusted:false});await h.settle();assert.equal(h.calls,0);
 h.emit('pointerdown',{isTrusted:true});await h.settle();assert.equal(h.calls,1);assert.equal(context.state,'running');assert.equal(h.sent.at(-1).status.state,'running');assert.equal(h.elements.get('jam-enable-sound').hidden,true);
});
test('explicit audio activation resumes sound without resuming the game loop',async()=>{
 const h=await host();let gameResumes=0;h.sandbox.Module={jam:{resume(){gameResumes++}}};new h.sandbox.AudioContext();
 const status=await h.sandbox.JamAudio.resume();assert.equal(status.state,'running');assert.equal(gameResumes,0);
});
test('a context created while user activation is live is resumed immediately',async()=>{
 const h=await host({active:true}),context=new h.sandbox.AudioContext();await h.settle();assert.equal(context.state,'running');assert.equal(h.calls,1);
});
test('native pause and hidden tabs stay paused during audio requests',async()=>{
 for(const options of [{scope:'native',paused:true},{hidden:true}]){const h=await host(options);new h.sandbox.AudioContext();assert.equal((await h.sandbox.JamAudio.resume()).state,'paused');assert.equal(h.calls,0);h.emit('keydown',{isTrusted:true});await h.settle();assert.equal(h.calls,0)}
});
test('WebRetro pause overlay is respected until the player is resumed',async()=>{
 const h=await host({scope:'webretro',paused:true});new h.sandbox.AudioContext();assert.equal((await h.sandbox.JamAudio.resume()).state,'paused');assert.equal(h.calls,0);
 h.elements.get('resume').hidden=true;assert.equal((await h.sandbox.JamAudio.resume()).state,'running');assert.equal(h.calls,1);
});
test('blocked audio reports a retry action rather than a false success',async()=>{
 const h=await host({reject:true});new h.sandbox.AudioContext();const result=await h.sandbox.JamAudio.resume();assert.equal(result.state,'blocked');assert.equal(h.elements.get('jam-enable-sound').hidden,false);assert.equal(h.elements.get('jam-enable-sound').textContent,'ENABLE AUDIO');
});
test('closed contexts are not restarted and audio registration is idempotent',async()=>{
 const h=await host(),api=h.sandbox.JamAudio,ctor=h.sandbox.AudioContext;vm.runInNewContext(source,h.sandbox);assert.equal(h.sandbox.JamAudio,api);assert.equal(h.sandbox.AudioContext,ctor);
 const context=new ctor();context.state='closed';assert.equal((await api.resume()).state,'closed');assert.equal(h.calls,0);
});
test('an existing SDL audio context can be recovered and forged messages are ignored',async()=>{
 const h=await host({existing:true});assert.equal(h.sandbox.JamAudio.inspect().contexts,1);
 h.emit('message',{source:h.parent,origin:'https://wrong.example',data:{type:'jam-enable-audio'}});await h.settle();assert.equal(h.calls,0);
 h.emit('message',{source:{},origin:'https://jam.example',data:{type:'jam-enable-audio'}});await h.settle();assert.equal(h.calls,0);
 h.emit('message',{source:h.parent,origin:'https://jam.example',data:{type:'jam-enable-audio'}});await h.settle();assert.equal(h.original.state,'running');
});
test('the native and WebRetro wrappers install the audio hook before engine code',()=>{
 const native='<html><meta charset="utf-8"><script type="module" src="./runner.mjs"></script><canvas></canvas></html>';
 const patched=injectPlayerScripts(native,['https://jam.example/project/audio-unlock.js']);assert.ok(patched.indexOf('audio-unlock.js')<patched.indexOf('runner.mjs'));
 const retro='<html><head></head><body><input id="upload"><script src="assets/base.js"></script></body></html>';
 const html=prepareWebretroHTML(retro,'https://cdn.example/','https://jam.example/project/webretro-bridge.js');assert.ok(html.indexOf('audio-unlock.js')<html.indexOf('webretro-bridge.js'));assert.ok(html.indexOf('audio-unlock.js')<html.indexOf('assets/base.js'));
});
test('all launchable entries have the same control-row structure and correct native/AIR defaults',()=>{
 for(const game of GAMES.filter(g=>g.kind!=='pending')){const rows=controlRows(game);assert.ok(rows.some(([label])=>label==='Move'));assert.ok(rows.some(([label])=>label.startsWith('Save')));assert.ok(rows.every(r=>r.length===2&&r.every(Boolean)))}
 assert.ok(controlRows(GAME_BY_ID.s1).some(([label,value])=>label==='Jump / action'&&value==='A / S / D / Z'));
 assert.ok(controlRows(GAME_BY_ID.s3).some(([label,value])=>label==='Jump / ability'&&value==='Q / A / S / D'));
});
test('live keyboard rows reflect player-one bindings without inventing unknown keys',()=>{
 const bindings=parseBindingRows([['Up','W'],['input_player1_a','K'],['Button B','J'],['Start','Enter'],['Player 2 A','Q'],['Keyboard','Change']]);
 assert.deepEqual(bindings,[{action:'Up',key:'W'},{action:'A',key:'K'},{action:'B',key:'J'},{action:'Start',key:'Enter'}]);
 const rows=controlRows(GAME_BY_ID['gba-advance'],bindings);assert.equal(rows.find(r=>r[0]==='Actions')[1],'A=K · B=J');assert.equal(rows.find(r=>r[0]==='Start / pause')[1],'Enter');
});
test('the shared footer is present for every engine and reports actual audio state',()=>{
 const before=globalThis.document;
 class Node{constructor(){this.children=[];this.classList={add(){}}}append(...nodes){this.children.push(...nodes)}replaceChildren(){this.children=[]}setAttribute(){}}
 globalThis.document={createElement:()=>new Node()};
 try{for(const game of [GAME_BY_ID.s1,GAME_BY_ID.s3,GAME_BY_ID.s4,GAME_BY_ID.mania,GAME_BY_ID['gba-advance']]){const container=new Node(),bar=createControlBar(container,game,{});assert.equal(container.children.length,3);bar.setAudio({state:'running'});assert.match(container.children[2].textContent,/Audio engine running/);bar.setAudio({state:'blocked'});assert.match(container.children[2].textContent,/blocked/);bar.setAudio({state:'waiting',detail:'Audio device running; awaiting game output.'});assert.equal(container.children[2].textContent,'Audio device running; awaiting game output.')}}finally{globalThis.document=before}
});
test('CD can keep its existing automatic audio behaviour while explicit recovery remains available',async()=>{
 const h=await host({scope:'native',active:true});h.sandbox.jamAudioScope.autoUnlock=false;const context=new h.sandbox.AudioContext();h.emit('keydown',{isTrusted:true});await h.settle();assert.equal(h.calls,0);assert.equal(context.state,'suspended');
 assert.equal((await h.sandbox.JamAudio.resume()).state,'running');
});
test('unchanged audio state is not broadcast on every game input',async()=>{
 const h=await host();new h.sandbox.AudioContext();await h.sandbox.JamAudio.resume();const count=h.sent.length;
 for(let i=0;i<30;i++)h.emit('keydown',{isTrusted:true});await h.settle();assert.equal(h.sent.length,count);
});

test('Sonic 1/2 receive the audio device unlocked by the startup gesture',async()=>{
 for(const game of ['s1','s2']){const h=await host({scope:'native',game,active:true});h.emit('pointerdown',{isTrusted:true});await h.settle();assert.equal(h.calls,1);assert.equal(h.sandbox.JamAudio.report().primed,true);assert.equal(h.sandbox.JamAudio.inspect().state,'waiting');const context=new h.sandbox.AudioContext({sampleRate:44100});assert.equal(context.state,'running');assert.equal(context.sampleRate,44100);assert.equal(h.calls,1);assert.equal(h.sandbox.JamAudio.report().primeClaimed,true)}
 const cd=await host({scope:'native',game:'cd',active:true});cd.emit('pointerdown',{isTrusted:true});assert.equal(cd.sandbox.JamAudio.report().primed,false);
});
test('a different requested sample rate does not reuse the primed native context',async()=>{
 const h=await host({scope:'native',game:'s1',active:true});h.emit('pointerdown',{isTrusted:true});await h.settle();const context=new h.sandbox.AudioContext({sampleRate:48000});await h.settle();assert.equal(context.sampleRate,48000);assert.equal(h.sandbox.JamAudio.report().primeClaimed,false);assert.equal(context.state,'running');
});
test('the safe pause bridge prevents automatic audio recovery from undoing pause',async()=>{
 const h=await host();new h.sandbox.AudioContext();h.sandbox.jamPlayerState={paused:true};h.emit('keydown',{isTrusted:true});assert.equal((await h.sandbox.JamAudio.resume()).state,'paused');assert.equal(h.calls,0);
});
test('blocked game media is retried and manually paused media stays paused',async()=>{
 const events=new Map(),elements=new Map();let plays=0;
 class Media{constructor(){this.paused=true}play(){plays++;if(plays===1){const error=Error('autoplay');error.name='NotAllowedError';return Promise.reject(error)}this.paused=false;return Promise.resolve()}pause(){this.paused=true}}
 const sandbox={HTMLMediaElement:Media,location:{origin:'https://jam.example'},navigator:{userActivation:{isActive:true}},document:{hidden:false,body:{append:node=>elements.set(node.id,node)},getElementById:id=>elements.get(id),addEventListener(){},createElement:()=>({style:{},setAttribute(){}})},parent:{postMessage(){}},console};sandbox.window=sandbox;sandbox.addEventListener=(type,fn)=>events.set(type,fn);vm.runInNewContext(source,sandbox);
 const media=new sandbox.HTMLMediaElement();await assert.rejects(media.play());await Promise.resolve();assert.equal(sandbox.JamAudio.inspect().state,'blocked');await sandbox.JamAudio.resume();assert.equal(plays,2);assert.equal(media.paused,false);media.pause();await sandbox.JamAudio.resume();assert.equal(plays,2);
});

test('the native child claims only the audio device assigned by its parent START click',async()=>{
 const h=await host({scope:'native',game:'s1',lease:true});const context=new h.sandbox.AudioContext({sampleRate:44100});assert.equal(context,h.leased);assert.equal(context.state,'running');assert.equal(h.sandbox.JamAudio.report().primeClaimed,true);assert.equal(h.calls,0);
});
test('an audio device assigned to a different frame is not claimed',async()=>{
 const h=await host({scope:'native',game:'s1',lease:true,wrongOwner:true});const context=new h.sandbox.AudioContext({sampleRate:44100});assert.notEqual(context,h.leased);assert.equal(h.sandbox.JamAudio.report().primeClaimed,false);
});
