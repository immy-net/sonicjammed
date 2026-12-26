import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat,readdir} from 'node:fs/promises';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {nativeSettings,updateINI,safeNativePath,snapshotNativeFS,restoreNativeFS,selectNativeArchive} from '../native-state.mjs';
import {prepareWebretroScript} from '../webretro-config.mjs';
import {GAMES} from '../collection.mjs';
const compat=await readFile(new URL('../webretro-compat.js',import.meta.url),'utf8');
const defaults={up:'up',down:'down',left:'left',right:'right',start:'enter',a:'x',b:'z',x:'s',y:'a',l:'q',r:'w'};
function webretro(backing,system='gba',scope='/sonicjammed/'){
 class Store{getItem(key){return backing.has(String(key))?backing.get(String(key)):null}setItem(key,value){backing.set(String(key),String(value))}removeItem(key){backing.delete(String(key))}}
 const messages=[],store=new Store(),sandbox={Storage:Store,localStorage:store,document:{addEventListener(){}},jamWebretroData:{system,scope},location:{origin:'https://jam.example'},parent:{postMessage:message=>messages.push(message)},addEventListener(){},console};sandbox.window=sandbox;vm.createContext(sandbox);vm.runInContext(compat,sandbox);const prepared=prepareWebretroScript('var defaultKeybinds='+JSON.stringify(defaults)+';window.readKeys=()=>JSON.parse(localStorage.getItem("keybinds"))||defaultKeybinds;');vm.runInContext(prepared.source,sandbox);return {sandbox,store,messages,get keys(){return sandbox.readKeys()}};
}
test('old WebRetro keys are replaced once, then custom keys survive a fresh realm/reload',()=>{
 const backing=new Map([['keybinds',JSON.stringify(defaults)],['theme','dark']]),first=webretro(backing);assert.equal(first.keys.a,'a');assert.equal(first.keys.b,'s');assert.equal(first.keys.l,'q');assert.equal(first.keys.r,'e');assert.equal(JSON.parse(backing.get('keybinds')).a,'x');assert.equal(backing.get('theme'),'dark');assert.equal(first.sandbox.JamWebretro.inspect().persisted,true);
 first.sandbox.localStorage.setItem('keybinds',JSON.stringify({...first.keys,a:'k',r:'p'}));const second=webretro(backing);assert.equal(second.keys.a,'k');assert.equal(second.keys.r,'p');
});
test('WebRetro keyboard preferences are independent between consoles and Pages paths',()=>{
 const backing=new Map([['keybinds',JSON.stringify(defaults)]]),gba=webretro(backing);gba.sandbox.localStorage.setItem('keybinds',JSON.stringify({...gba.keys,a:'k'}));const md=webretro(backing,'md');assert.equal(md.keys.y,'a');assert.equal(md.keys.b,'s');assert.equal(md.keys.a,'d');assert.equal(webretro(backing).keys.a,'k');assert.equal(webretro(backing,'gba','/other-project/').keys.a,'a');
});
test('named-property storage uses the same seeded profile and preserves later edits',()=>{
 const backing=new Map([['keybinds',JSON.stringify(defaults)]]),first=webretro(backing);vm.runInContext('window.named=JSON.parse(localStorage.keybinds);window.named.a="j";localStorage.keybinds=JSON.stringify(window.named);',first.sandbox);assert.equal(first.sandbox.named.r,'e');assert.equal(webretro(backing).keys.a,'j');
});
test('resetting a migrated keyboard profile does not fall back to the old global bindings',()=>{
 const backing=new Map([['keybinds',JSON.stringify(defaults)]]),first=webretro(backing);assert.equal(first.keys.r,'e');first.sandbox.localStorage.removeItem('keybinds');const next=webretro(backing);assert.equal(next.keys.r,'e');assert.equal(next.keys.a,'a');assert.equal(backing.has('keybinds'),true);
});
test('fresh WebRetro settings seed default keys into storage on the first read',()=>{
 const backing=new Map(),first=webretro(backing);assert.equal(first.keys.r,'e');assert.equal(first.sandbox.JamWebretro.inspect().persisted,true);assert.ok([...backing.keys()].some(key=>key.endsWith(':installed')));
});
test('native settings use low-resolution buffers, Q/E shoulders and one-time key defaults',()=>{
 const ini=nativeSettings('cd');assert.match(ini,/WindowScale=1/);assert.match(ini,/ScreenWidth=424/);assert.match(ini,/HardwareRenderer=false/);assert.match(ini,/BGMVolume=1.0/);assert.match(ini,/A=4\n/);assert.match(ini,/L=20\n/);assert.match(ini,/R=8\n/);assert.match(ini,/Start=40\n/);
 const custom=updateINI(ini,'Keyboard 1','A',14);assert.match(nativeSettings('cd',custom,false),/A=14\n/);assert.equal((nativeSettings('cd',custom,false).match(/\[Keyboard 1\]/g)||[]).length,1);
});
test('native save snapshots exclude imported game data and restore only safe save paths',()=>{
 const files=new Map([['/Data.rsdk',new Uint8Array([1,2])],['/SData.bin',new Uint8Array([3,4])],['/settings.ini',new Uint8Array([5])],['/tmp/cache.dat',new Uint8Array([6])]]),written=new Map();
 const FS={readdir:()=>['.','..','Data.rsdk','SData.bin','settings.ini','tmp'],stat:path=>({mode:path==='/tmp'?1:0,size:files.get(path)?.length||0}),isDir:mode=>mode===1,readFile:path=>files.get(path),mkdirTree(){},writeFile:(path,data)=>written.set(path,data)};
 const snapshot=snapshotNativeFS(FS);assert.deepEqual(snapshot.map(file=>file.name),['/SData.bin','/settings.ini']);restoreNativeFS(FS,[...snapshot,{name:'/../unsafe.bin',data:[9]},{name:'/Data.rsdk',data:[9]}]);assert.equal(written.size,2);assert.deepEqual([...written.get('/SData.bin')],[3,4]);assert.equal(safeNativePath('/../file.bin'),false);
});
test('supplied native engines are valid WASM with explicit runtime/save/audio exports and no bundled RSDK files',async()=>{
 const root=new URL('../',import.meta.url),manifest=JSON.parse(await readFile(new URL('native-engines.json',root),'utf8'));
 for(const game of ['s1','s2','cd']){const item=manifest[game],bytes=await readFile(new URL(item.wasm,root));assert.equal(createHash('sha256').update(bytes).digest('hex'),item.wasmSha256);assert.ok(WebAssembly.validate(bytes));const names=WebAssembly.Module.exports(new WebAssembly.Module(bytes)).map(value=>value.name);for(const symbol of ['jamSDLInit','jamInitAudio','jamWriteSave','jamSDLError'])assert.ok(names.includes(symbol),game+' '+symbol);const source=await readFile(new URL(item.script,root),'utf8');assert.ok(source.includes('Module["jamDataSize"]'));assert.ok(source.includes('Module["JamRuntime"]'));assert.ok(source.includes("Import your local Data.rsdk before starting."));assert.ok(!(await readdir(new URL('./vendor/native-v14/'+game+'/',root))).some(name=>name.endsWith('.data')));if(game==='cd')assert.match(source,/function _emscripten_get_device_pixel_ratio\(\) \{ return 1; \}/)}
 assert.equal(GAMES.filter(game=>game.kind==='native'&&game.experimental).length,3);
});
test('the new native boot keeps the canvas hidden and does not inject the old fixed-canvas helper',async()=>{
 const html=await readFile(new URL('../native-player.html',import.meta.url),'utf8'),script=await readFile(new URL('../native-player.mjs',import.meta.url),'utf8');assert.match(html,/<canvas[^>]+hidden/);assert.ok(html.includes('id="native-start"'));assert.ok(!script.includes("injectPlayerScripts"));assert.ok(!script.includes("native-compat.js"));assert.ok(script.includes('SDL2:{audioContext:audio}'));assert.ok(script.includes('jamSDLInit(0x10)'));assert.ok(script.includes('setTiming(0,1000/60)'));assert.ok(script.indexOf('canvas.hidden=false')<script.indexOf('module.JamRuntime.callMain'));
});

test('the newest imported native archive is selected, including the supplied index.data format',()=>{
 const old={game:'s1',name:'Data.rsdk',added:1},latest={game:'s1',name:'index.data',added:3},other={game:'s2',name:'index.data',added:4};assert.equal(selectNativeArchive([old,latest,other],'s1'),latest);assert.equal(selectNativeArchive([old,latest,other],'s2'),other);assert.equal(selectNativeArchive([old],'cd'),null);
});

test('an obsolete or malformed first-use keyboard record is replaced by the recognised default profile',()=>{
 for(const value of ['old-format',JSON.stringify({obsolete:true})]){const backing=new Map([['keybinds',value]]),first=webretro(backing);assert.equal(first.keys.a,'a');assert.equal(first.keys.r,'e');assert.equal(first.sandbox.JamWebretro.inspect().persisted,true)}
});
