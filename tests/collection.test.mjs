import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir,stat} from 'node:fs/promises';
import vm from 'node:vm';
import {GAMES,GAME_BY_ID,GROUPS,SYSTEMS,HOSTED} from '../collection.mjs';
import {parseDat,matchRom,identifyRom,normaliseRom,fingerprint,fetchDatabase,resetDatabaseCache} from '../rom-identify.mjs';
import {launchPlan} from '../launch-plan.mjs';
import {prepareWebretroHTML,stableRomName} from '../webretro-host.mjs';
import {createControlBar,controlsSummary,parseBindingRows,controlRows} from '../player-controls.mjs';
const rows=entries=>entries.map(([name,sha1,size])=>`game (\n name "${name}"\n description "${name}"\n rom ( name "${name}.gba" size ${size} crc 00000000 sha1 ${sha1} )\n)`).join('\n');
const a='a'.repeat(40),b='b'.repeat(40),c='c'.repeat(40);
const motionStub=()=>({setPreference(){},details(){},enter(){},animate(){},reduced:()=>true});
const artworkStub=()=>({async show(){},reset(){}});
test('all requested cartridge families and hosted ports have distinct stable slots',()=>{
 assert.equal(GAMES.length,new Set(GAMES.map(g=>g.id)).size);assert.equal(GAMES.length,39);
 assert.equal(GAMES.filter(g=>g.kind==='rom'&&g.system==='gba').length,6);assert.equal(GAMES.filter(g=>g.kind==='rom'&&g.system==='gg').length,12);
 for(const id of ['s3','s4','mania']){const plan=launchPlan(id);assert.equal(plan.kind,'hosted');assert.equal(plan.import,undefined);assert.equal(plan.url,HOSTED[id].url)}
 assert.equal(launchPlan('mania').enabled,true);assert.equal(HOSTED.mania.url,'https://ugbontop.github.io/Sonic-Mania-InYourBrowser/');assert.equal(launchPlan('bogus').enabled,false);
});
test('regional revisions share the same slot; Japanese alternate titles are accepted',()=>{
 const regional=parseDat(rows([['Sonic Advance (USA) (En,Ja,Fr,De,Es)',a,4],['Sonic Advance (Europe) (Rev 1)',b,4],['Sonic Advance (Japan)',c,4],['Sonic Advance 2 (USA)',a,8]]),'gba');assert.equal(regional.length,4);
 for(const hash of [a,b,c])assert.equal(matchRom(regional,hash,4,'gba-advance').game,'gba-advance');
 const japanese=parseDat(rows([['Sonic & Tails (Japan)',a,4],['Sonic & Tails 2 (Japan)',b,4],['G Sonic (Japan)',c,4]]),'gg');assert.deepEqual(japanese.map(r=>r.game),['gg-chaos','gg-trouble','gg-blast']);
});
test('unrelated games, changed bytes, wrong lengths and wrong slots are rejected',()=>{
 const parsed=parseDat(rows([['Sonic Advance (USA)',a,4],['Unrelated Game (World)',b,4]]),'gba');assert.equal(parsed.length,1);
 assert.throws(()=>matchRom(parsed,a,4,'gba-battle'),/not Sonic Battle/);assert.throws(()=>matchRom(parsed,b,4,'gba-advance'),/not recognised/);assert.throws(()=>matchRom(parsed,a,8,'gba-advance'),/not recognised/);
});
test('identification checks actual bytes regardless of filename and keeps regional records',async()=>{
 resetDatabaseCache();const data=new Uint8Array([0,1,2,3]),hash=await fingerprint(data),source=rows([['Sonic Pinball Party (Japan)',hash,4],['Sonic Pinball Party (USA) (Rev 1)',a,4]]);let requested='';
 const options={fetcher:async url=>{requested=url;return {ok:true,text:async()=>source}}},file={size:4,name:'misleading-name.bin',arrayBuffer:async()=>data.buffer};
 const match=await identifyRom(file,GAME_BY_ID['gba-pinball'],options);assert.equal(match.name,'Sonic Pinball Party (Japan)');assert.deepEqual(match.data,data);
 assert.ok(requested.endsWith(encodeURIComponent(SYSTEMS.gba.dat)));assert.ok(!requested.includes(hash));assert.equal((await fetchDatabase('gba',options)).length,2);
});
test('database fetch failures do not unlock an unidentified ROM and can be retried',async()=>{
 resetDatabaseCache();await assert.rejects(fetchDatabase('sms',{fetcher:async()=>({ok:false})}),/Could not load/);
 const result=await fetchDatabase('sms',{fetcher:async()=>({ok:true,text:async()=>rows([['Sonic Chaos (Europe)',a,4]])})});assert.equal(result[0].game,'sms-chaos');resetDatabaseCache();
});
test('known stored records unlock WebRetro while the native launch route is retained',()=>{
 assert.equal(launchPlan('md-3d',[{game:'md-3d',name:'Sonic 3D.bin'}]).import,true);
 assert.equal(launchPlan('md-3d',[{game:'md-3d',kind:'rom',sha1:a}]).kind,'webretro');assert.equal(launchPlan('md-3d',[{game:'md-3d',kind:'rom',sha1:a}]).import,false);
 assert.equal(launchPlan('s1',[],{s1:{}}).import,true);assert.equal(launchPlan('s1',[{game:'s1',name:'Data.rsdk.xmf'}],{s1:{}}).url,'./native-player.html?v=27&game=s1');
});
test('SMS/GG copier headers are normalised; save names survive filename changes',()=>{
 const bytes=new Uint8Array(16384+512);bytes[512]=9;assert.equal(normaliseRom(bytes,'sms').length,16384);assert.equal(normaliseRom(bytes,'sms')[0],9);assert.equal(normaliseRom(bytes,'md'),bytes);
 const g=GAME_BY_ID['gba-advance'];assert.equal(stableRomName(g,{sha1:a,name:'one.gba'}),stableRomName(g,{sha1:a,name:'renamed.gba'}));assert.notEqual(stableRomName(g,{sha1:a}),stableRomName(g,{sha1:b}));
});
test('WebRetro HTML uses CDN assets with a local bridge and omits PWA registration',()=>{
 const html='<html><head></head><body><input id="upload"><script src="pwa.js"></script><script src="assets/base.js?v=6.5"></script></body></html>';
 const result=prepareWebretroHTML(html,'https://cdn.example/webretro/','https://jam.example/project/webretro-bridge.js');assert.match(result,/<base href="https:\/\/cdn.example\/webretro\/">/);assert.match(result,/project\/webretro-bridge.js/);assert.ok(!result.includes('src="pwa.js"'));
 assert.throws(()=>prepareWebretroHTML('<html></html>','https://cdn.example/','https://jam.example/bridge.js'),/changed/);
});
test('local File handoff reaches the picker once and scopes emulator databases',async()=>{
 const listeners=new Map(),intervals=[],files=[],db=[];let uploadClicks=0;
 class Input{constructor(type){this.type=type}click(){uploadClicks++}dispatchEvent(e){files.push([e.type,...this.files])}}
 class Transfer{constructor(){const list=[];this.items={add:item=>list.push(item)};this.files=list}}
 const rom={name:'local.gba'},status={style:{}},input=new Input('file'),upload={click(){input.click()}};
 const sandbox={HTMLInputElement:Input,DataTransfer:Transfer,Event:class{constructor(type,props){Object.assign(this,{type,...props})}},indexedDB:{open:name=>db.push(name),deleteDatabase:name=>db.push(name)},document:{getElementById:id=>id==='upload'?upload:id==='jam-runtime-status'?status:null,createElement:()=>status,body:{append(){}}},setInterval:fn=>{intervals.push(fn);return 1},clearInterval(){},Object};
 sandbox.window=sandbox;sandbox.jamWebretroData={rom,scope:'/project/'};sandbox.addEventListener=(type,fn)=>{const previous=listeners.get(type);listeners.set(type,()=>{previous?.();fn()})};
 vm.runInNewContext(await readFile(new URL('../webretro-bridge.js',import.meta.url),'utf8'),sandbox);listeners.get('load')();intervals[0]();intervals[0]();assert.deepEqual(files.map(e=>e[0]),['input','change']);assert.equal(files[1][1],rom);assert.equal(uploadClicks,0);
 sandbox.indexedDB.open('saves');assert.equal(db[0],'sonic-jam-webretro:/project/:saves');input.click();assert.equal(uploadClicks,1);
});
class Element{
 constructor(){this.children=[];this.attributes={};this.dataset={};this.style={setProperty(){}};this.classList={toggle(){},add(){},remove(){}};this.hidden=false;this.value='';this.scrollTop=0;this.parts=new Map();this.contentWindow={postMessage:(...args)=>{this.sent=args}}}
 append(...items){this.children.push(...items)}replaceChildren(...items){this.children=items}setAttribute(k,v){this.attributes[k]=v}removeAttribute(k){delete this.attributes[k]}
 querySelector(key){if(!this.parts.has(key))this.parts.set(key,new Element());return this.parts.get(key)}addEventListener(){}scrollIntoView(){}focus(){}matches(){return false}remove(){this.removed=true}showModal(){this.open=true}close(){this.open=false}
}
function dom(){const elements=new Map(),get=key=>{if(!elements.has(key))elements.set(key,new Element());return elements.get(key)};get('#files').hidden=true;get('#options').hidden=true;get('#player').hidden=true;return {get,document:{querySelector:get,querySelectorAll:()=>[],createElement:()=>new Element(),addEventListener(){},documentElement:new Element(),body:new Element()}}}
test('the actual menu filters by platform, searches, selects and distinguishes hosted imports',async()=>{
 const {get,document}=dom(),sandbox={document,createMotion:motionStub,createArtworkUI:artworkStub,location:{href:'https://jam.example/project/'},navigator:{},GAMES,GAME_BY_ID,GROUPS,SYSTEMS,identifyRom,resetDatabaseCache,openDB:()=>new Promise(()=>{}),transact(){},URL,Event:class{},setTimeout(){},clearTimeout(){},console};sandbox.window=sandbox;sandbox.dispatchEvent=()=>{};sandbox.addEventListener=()=>{};
 let script=await readFile(new URL('../app.mjs',import.meta.url),'utf8');script=script.replace(/^import .*?;\s*$/gm,'').replace('export function','function').replace("await import('./launcher.mjs?v=28');",'');vm.runInNewContext(script,sandbox);
 const buttons=()=>get('#game-menu').children.filter(e=>e.className==='game');assert.equal(buttons().length,39);assert.equal(get('#game-menu').children.filter(e=>e.className==='menu-group').length,6);assert.equal(sandbox.jam.selectedGame().id,'s1');const initialButton=buttons()[0];buttons()[1].onclick();assert.equal(buttons()[0],initialButton);
 get('#platform-filter').value='Game Gear';get('#platform-filter').onchange();assert.equal(buttons().length,12);assert.equal(get('#game-menu').children[0].textContent,'Game Gear · 12');
 get('#game-search').value='drift';get('#game-search').oninput();assert.equal(buttons().length,2);buttons()[1].onclick();assert.equal(sandbox.jam.selectedGame().id,'gg-drift2');
 get('#game-search').value='no such game';get('#game-search').oninput();assert.equal(sandbox.jam.selectedGame(),null);
 get('#platform-filter').value='Ports';get('#game-search').value='';get('#platform-filter').onchange();get('#game-menu').children.find(e=>e.dataset.game==='s3').onclick();assert.equal(get('#import').disabled,true);assert.match(get('#data-status').textContent,/INSIDE THE GAME/);
});
test('hosted returns close directly; native returns wait for the correct save acknowledgement',async()=>{
 const {get,document}=dom(),listeners=new Map();let selected=GAME_BY_ID.s3;
 const sandbox={document,HOSTED,launchPlan,createPlayerViewport:()=>({dispose(){},inspect:()=>null}),createControlBar,controlsSummary,parseBindingRows,controlRows,readSetting:async()=>null,writeSetting:async()=>{},location:{origin:'https://jam.example'},setTimeout:()=>1,clearTimeout(){},confirm:()=>true};sandbox.createControlBar=()=>({setAudio(){},setBindings(){},setMessage(){}});sandbox.window=sandbox;sandbox.jam={selectedGame:()=>selected,filesFor:()=>[{game:'s1',name:'Data.rsdk'}],openImport(){}};sandbox.addEventListener=(type,fn)=>listeners.set(type,fn);
 let code=await readFile(new URL('../launcher.mjs',import.meta.url),'utf8');code=code.replace(/^import .*?;\s*$/gm,'').replace(/const engines=await fetch[^;]+;/,"const engines={s1:{kind:'emscripten-legacy'}};");vm.runInNewContext(code,sandbox);
 get('#start-game').onclick();let frame=get('#player-frame').children.at(-1);assert.equal(frame.src,HOSTED.s3.url);get('#return-menu').onclick();assert.equal(frame.removed,true);
 selected=GAME_BY_ID.mania;listeners.get('jam-selection')();get('#start-game').onclick();frame=get('#player-frame').children.at(-1);assert.equal(frame.src,HOSTED.mania.url);assert.equal(frame.title,'Sonic Mania');assert.match(frame.allow,/fullscreen/);assert.match(frame.attributes.sandbox,/allow-scripts/);get('#return-menu').onclick();assert.equal(frame.removed,true);assert.equal(frame.sent,undefined);
 selected=GAME_BY_ID.s1;listeners.get('jam-selection')();get('#start-game').onclick();frame=get('#player-frame').children.at(-1);get('#return-menu').onclick();assert.equal(frame.sent[0].type,'jam-close');assert.equal(frame.removed,undefined);
 listeners.get('message')({origin:'https://wrong.example',source:frame.contentWindow,data:{type:'jam-closed'}});assert.equal(frame.removed,undefined);
 listeners.get('message')({origin:'https://jam.example',source:frame.contentWindow,data:{type:'jam-closed'}});assert.equal(frame.removed,true);
});
test('the update includes all new first-party module dependencies and no game assets',async()=>{
 const root=new URL('../',import.meta.url),baseFiles=new Set(['catalogue.mjs']);
 for(const name of (await readdir(root)).filter(n=>n.endsWith('.mjs'))){const source=await readFile(new URL(name,root),'utf8');for(const m of source.matchAll(/(?:from\s+|import\()['"](\.\/[^'"]+)['"]/g)){const target=m[1].slice(2).split(/[?#]/)[0];if(!baseFiles.has(target))assert.ok((await stat(new URL(target,root))).isFile(),name+' -> '+target)}}
 for(const name of await readdir(root))assert.ok(!/\.(rsdk|bin|xmf|apk|apkm|data|part|ogg|mp3|wav|gba|gg|sms|gen|ngc)$/i.test(name),name);
 const runner=await readFile(new URL('webretro-runner.mjs',root),'utf8');assert.ok(runner.includes("set('nobundle','1')"));assert.ok(!runner.includes("set('rom',"));
});
test('identified imports are committed to the existing store and restored on reload',async()=>{
 const {transact}=await import('../rom-store.mjs');
 const native={key:'s1/Data.rsdk',game:'s1',name:'Data.rsdk',size:10,added:0,blob:new Blob(['native'])};
 const stores={files:new Map([[native.key,native]]),settings:new Map()};
 const database={close(){},transaction(name){const tx={objectStore(){const map=stores[name],request=result=>{queueMicrotask(()=>tx.oncomplete?.());return {result}};return {get:key=>request(map.get(key)),getAll:()=>request([...map.values()]),add:value=>{map.set(value.key,value);return request(value.key)},put:(value,key)=>{map.set(key,value);return request(key)},delete:key=>{map.delete(key);return request(undefined)}}}};return tx}};
 const source=(await readFile(new URL('../app.mjs',import.meta.url),'utf8')).replace(/^import .*?;\s*$/gm,'').replace('export function','function').replace("await import('./launcher.mjs?v=28');",'');
 const start=()=>{const {get,document}=dom(),sandbox={document,createMotion:motionStub,createArtworkUI:artworkStub,location:{href:'https://jam.example/project/'},navigator:{},GAMES,GAME_BY_ID,GROUPS,SYSTEMS,identifyRom:async()=>({sha1:a,name:'Sonic Advance (Japan)',data:new Uint8Array([0,1,2,3])}),resetDatabaseCache,openDB:async()=>database,transact,URL,Blob,Event:class{},setTimeout(){},clearTimeout(){},console};sandbox.window=sandbox;sandbox.dispatchEvent=()=>{};sandbox.addEventListener=()=>{};vm.runInNewContext(source,sandbox);return {get,sandbox}};
 const first=start();await new Promise(resolve=>setImmediate(resolve));first.get('#files-game').value='gba-advance';first.get('#files-game').onchange();
 await first.get('#file-input').onchange({target:{files:[{name:'Japanese edition.gba',size:4}]}});
 assert.equal(stores.files.size,2);assert.equal(stores.files.get(native.key),native);
 const saved=first.sandbox.jam.filesFor('gba-advance')[0];assert.equal(saved.identifiedName,'Sonic Advance (Japan)');assert.equal(saved.sha1,a);assert.equal(saved.blob.size,4);
 const reloaded=start();await new Promise(resolve=>setImmediate(resolve));assert.equal(reloaded.sandbox.jam.filesFor('gba-advance').length,1);assert.equal(reloaded.sandbox.jam.filesFor('s1').length,1);
});
