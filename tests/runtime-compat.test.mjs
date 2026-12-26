import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {prepareWebretroScript} from '../webretro-config.mjs';
import {prepareWebretroHTML} from '../webretro-host.mjs';
import {defaultBindings,controlRows} from '../player-controls.mjs';
import {GAME_BY_ID} from '../collection.mjs';
const native=await readFile(new URL('../native-compat.js',import.meta.url),'utf8'),player=await readFile(new URL('../player-bridge.js',import.meta.url),'utf8'),retro=await readFile(new URL('../webretro-compat.js',import.meta.url),'utf8');
function nativeHost({game='cd',dpr=1.75}={}){
 const calls=[],handlers=new Map(),styles=[],keys=[];let framebuffer=null;
 const gl={drawingBufferWidth:1120,drawingBufferHeight:630,FRAMEBUFFER_BINDING:1,viewport:(...args)=>calls.push(['viewport',...args]),scissor:(...args)=>calls.push(['scissor',...args]),getParameter:()=>framebuffer};
 class Canvas{getContext(){return gl}}
 class Key{constructor(type,options){Object.assign(this,{type,...options})}}
 const target={dispatchEvent:event=>keys.push(event)},document={head:{append:style=>styles.push(style)},getElementById:()=>null,createElement:()=>({}),addEventListener(){}};
 const sandbox={URLSearchParams,location:{search:'?game='+game},document,HTMLCanvasElement:Canvas,KeyboardEvent:Key,devicePixelRatio:dpr,addEventListener:(name,fn)=>handlers.set(name,fn)};sandbox.window=sandbox;vm.runInNewContext(native,sandbox);
 const event=(type,code,extra={})=>({type,code,target,preventDefault(){this.prevented=true},stopImmediatePropagation(){this.stopped=true},...extra});
 return {sandbox,gl:new Canvas().getContext('webgl'),calls,styles,keys,event,handlers,setFramebuffer:value=>framebuffer=value};
}
test('CD repairs logical-pixel viewport and scissor rectangles on high-DPI displays',()=>{
 const h=nativeHost();h.gl.viewport(0,0,640,360);h.gl.scissor(0,0,640,360);assert.deepEqual(h.calls,[['viewport',0,0,1120,630],['scissor',0,0,1120,630]]);assert.equal(h.sandbox.JamNativeCompat.inspect().viewportRepairs,2);assert.match(h.styles[0].textContent,/width:100vw/);assert.match(h.styles[0].textContent,/object-fit:contain/);assert.ok(!h.styles[0].textContent.includes('display:block!important'));
});
test('CD leaves render targets, deliberate sub-viewports and normal-DPI canvases unchanged',()=>{
 const h=nativeHost();h.setFramebuffer({});h.gl.viewport(0,0,640,360);h.setFramebuffer(null);h.gl.viewport(10,0,640,360);h.gl.viewport(0,0,100,100);assert.deepEqual(h.calls,[['viewport',0,0,640,360],['viewport',10,0,640,360],['viewport',0,0,100,100]]);
 const standard=nativeHost({dpr:1});standard.gl.viewport(0,0,640,360);assert.deepEqual(standard.calls,[['viewport',0,0,640,360]]);
});
test('native ASDZ actions avoid the old X pause collision and release after the last held key',()=>{
 const h=nativeHost({game:'s1'}),down=h.handlers.get('keydown'),up=h.handlers.get('keyup');down(h.event('keydown','KeyA'));down(h.event('keydown','KeyS'));up(h.event('keyup','KeyA'));assert.equal(h.keys.length,1);assert.equal(h.keys[0].keyCode,90);up(h.event('keyup','KeyS'));assert.deepEqual(h.keys.map(e=>e.type),['keydown','keyup']);const typing=h.event('keydown','KeyD',{target:{closest:()=>true}});down(typing);assert.equal(typing.prevented,undefined);
});
function playerHost(engine){const sent=[],calls=[];const sandbox={Module:engine,document:{hidden:false,addEventListener(){}},location:{origin:'https://jam.example'},parent:{postMessage:message=>sent.push(message)},addEventListener(){},setInterval(){return 1},clearInterval(){},JamAudio:{resume:async()=>calls.push('audio resume'),suspend:async()=>calls.push('audio suspend')}};sandbox.window=sandbox;vm.runInNewContext(player,sandbox);return {sandbox,calls,sent}}
test('pause uses only the engine main-loop API and preserves the engine instance',async()=>{
 const effects=[],engine={pauseMainLoop:()=>effects.push('pause'),resumeMainLoop:()=>effects.push('resume')},h=playerHost(engine);assert.equal(h.sandbox.JamPlayer.inspect().available,true);await h.sandbox.JamPlayer.togglePause();assert.equal(h.sandbox.jamPlayerState.paused,true);await h.sandbox.JamPlayer.togglePause();assert.equal(h.sandbox.jamPlayerState.paused,false);assert.deepEqual(effects,['pause','resume']);assert.deepEqual(h.calls,['audio suspend','audio resume']);assert.equal(h.sandbox.Module,engine);
});
test('pause remains unavailable when the runtime does not export both pause APIs',async()=>{
 const h=playerHost({pauseMainLoop(){throw Error('must not call')}});const result=await h.sandbox.JamPlayer.togglePause();assert.equal(result.available,false);assert.match(result.detail,/Enter/);
});
function retroHost(system){const alerts=[],confirms=[];const sandbox={jamWebretroData:{system},document:{addEventListener(){}},addEventListener(){},alert:message=>alerts.push(message),confirm:message=>{confirms.push(message);return false}};sandbox.window=sandbox;vm.runInNewContext(retro,sandbox);return {sandbox,alerts,confirms}}
const original={up:'up',down:'down',left:'left',right:'right',start:'enter',a:'x',b:'z',x:'s',y:'a',l:'q',r:'w'};
test('WebRetro receives per-console ASDZ defaults and Q/E shoulders without modifying custom keys',()=>{
 for(const system of ['md','sms','gg','gba','ngp']){const h=retroHost(system),text='const defaultKeybinds = '+JSON.stringify(original)+'; const savedKeys={a:"k"}; window.effective=savedKeys||defaultKeybinds;window.defaults=defaultKeybinds;',prepared=prepareWebretroScript(text);assert.equal(prepared.patched,true);vm.runInNewContext(prepared.source,h.sandbox);assert.equal(h.sandbox.defaults.l,'q');assert.equal(h.sandbox.defaults.r,'e');assert.equal(h.sandbox.effective.a,'k');assert.equal(h.sandbox.JamWebretro.inspect().defaultsApplied,true);if(system==='md')assert.deepEqual([h.sandbox.defaults.y,h.sandbox.defaults.b,h.sandbox.defaults.a],['a','s','d']);if(system==='gba')assert.deepEqual([h.sandbox.defaults.a,h.sandbox.defaults.b],['a','s'])}
});
test('numeric browser and SDL scancode binding layouts keep their own encoding',()=>{
 const h=retroHost('gba');let result=h.sandbox.JamWebretro.configureDefaults({...original,up:38,a:88,b:90,l:81,r:87});assert.equal(result.a,65);assert.equal(result.r,69);result=h.sandbox.JamWebretro.configureDefaults({...original,up:82,a:27,b:29,l:20,r:26});assert.equal(result.a,4);assert.equal(result.r,8);
});
test('the default-key initializer parser handles quoted braces and never changes an unknown script',()=>{
 const input='var keybindDefaults={up:"}",down:"down",meta:{message:"{",nested:{}}};window.ready=true;';const prepared=prepareWebretroScript(input);assert.equal(prepared.patched,true);assert.doesNotThrow(()=>new vm.Script(prepared.source));assert.deepEqual(prepareWebretroScript('let unrelated={a:1};'),{source:'let unrelated={a:1};',patched:false});
});
test('only Chrome performance advice is suppressed; real error and confirmation dialogs remain',()=>{
 const h=retroHost('gba');h.sandbox.alert('For best performance, use Google Chrome.');h.sandbox.alert('Audio failed to load in Chrome.');assert.deepEqual(h.alerts,['Audio failed to load in Chrome.']);assert.equal(h.sandbox.confirm('For best performance, Chrome is the recommended browser.'),true);assert.equal(h.sandbox.confirm('Delete this save?'),false);assert.deepEqual(h.confirms,['Delete this save?']);
});
test('prepared WebRetro HTML runs configuration and pause helpers before the patched engine script',()=>{
 const input='<html><head></head><body><input id="upload"><script src="assets/base.js?v=6.5"></script></body></html>',html=prepareWebretroHTML(input,'https://cdn.example/','https://jam.example/project/webretro-bridge.js','blob:https://jam.example/prepared');assert.ok(html.indexOf('webretro-compat.js')<html.indexOf('blob:https://jam.example/prepared'));assert.ok(html.indexOf('player-bridge.js')<html.indexOf('blob:https://jam.example/prepared'));assert.ok(!html.includes('src="assets/base.js'));
});
test('footer defaults describe the requested physical keys for each supported console',()=>{
 const gba=controlRows(GAME_BY_ID['gba-advance']);assert.equal(gba.find(row=>row[0]==='Actions')[1],'A=A · B=S · L=Q · R=E');assert.equal(controlRows(GAME_BY_ID['md-sonic1']).find(row=>row[0]==='Actions')[1],'A=A · B=S · C=D');assert.equal(defaultBindings(GAME_BY_ID['gg-sonic1']).find(row=>row.action==='Right').key,'→');
});

test('the legacy X key produces only the safe jump action instead of reaching pause',()=>{
 const h=nativeHost({game:'s2'}),event=h.event('keydown','KeyX');h.handlers.get('keydown')(event);assert.equal(event.stopped,true);assert.equal(h.keys.length,1);assert.equal(h.keys[0].code,'KeyZ');assert.equal(h.keys[0].keyCode,90);
});
test('native START unlocks a device before navigation and releases it after save acknowledgement',async()=>{
 const events=new Map(),elements=new Map(),effects=[];
 class Element{constructor(){this.children=[];this.classList={add(){},remove(){}};this.contentWindow={postMessage:message=>effects.push(message.type)}}append(child){this.children.push(child)}replaceChildren(){this.children=[]}focus(){}remove(){effects.push('frame removed')}close(){}}
 const get=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id)};
 class Audio{constructor(options){this.sampleRate=options.sampleRate;this.state='suspended';effects.push('device created')}resume(){this.state='running';effects.push('device resumed');return Promise.resolve()}close(){this.state='closed';effects.push('device closed');return Promise.resolve()}}
 const sandbox={document:{querySelector:get,createElement:()=>new Element(),body:new Element()},window:null,AudioContext:Audio,location:{origin:'https://jam.example'},HOSTED:{},launchPlan:()=>({enabled:true,kind:'native',url:'./native-player.html?v=12&game=s1'}),controlsSummary:()=>'',createControlBar:()=>({setAudio(){},setBindings(){},setMessage(){},setPause(){}}),readSetting:async()=>null,writeSetting:async()=>{},addEventListener:(type,fn)=>events.set(type,fn),dispatchEvent(){},Event:class{},setTimeout(){return 1},clearTimeout(){},confirm:()=>true};sandbox.window=sandbox;sandbox.jam={selectedGame:()=>GAME_BY_ID.s1,filesFor:()=>[{game:'s1',name:'Data.rsdk'}]};
 const code=(await readFile(new URL('../launcher.mjs',import.meta.url),'utf8')).replace(/^import .*?;\s*$/gm,'').replace(/const engines=await fetch[^;]+;/,'const engines={s1:{}};');vm.runInNewContext(code,sandbox);get('#start-game').onclick();const frame=get('#player-frame').children[0],lease=sandbox.jamAudioLease;assert.equal(lease.context.state,'running');assert.equal(lease.owner,frame.contentWindow);assert.deepEqual(effects,['device created','device resumed']);get('#return-menu').onclick();assert.equal(lease.context.state,'running');events.get('message')({origin:'https://jam.example',source:frame.contentWindow,data:{type:'jam-closed'}});assert.equal(sandbox.jamAudioLease,null);assert.equal(lease.context.state,'closed');assert.ok(effects.indexOf('jam-close')<effects.indexOf('device closed'));
});
