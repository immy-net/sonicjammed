import {readNativeState,writeNativeState,safeNativePath} from './native-state.mjs?v=16';
// Saves live in two places: native ports (S1, S2, CD) keep a file snapshot per game;
// cartridge games share WebRetro's own databases. Hosted games keep theirs on another site.
const NATIVE={s1:'Sonic 1 (2013)',s2:'Sonic 2 (2013)',cd:'Sonic CD (2011)'},FORMAT='sonic-jammed-saves-v1';
const binaryTypes=new Map([ArrayBuffer,DataView,Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array,BigInt64Array,BigUint64Array].map(type=>[type.name,type]));
const prefix=()=>'sonic-jam-webretro:'+new URL('./',import.meta.url).pathname+':';
export function encode(v){
 if(v instanceof Date)return {$t:'Date',v:v.getTime()};
 if(v instanceof ArrayBuffer||ArrayBuffer.isView(v)){const u=v instanceof ArrayBuffer?new Uint8Array(v):new Uint8Array(v.buffer,v.byteOffset,v.byteLength);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return {$t:v.constructor.name,v:btoa(s)}}
 if(Array.isArray(v))return v.map(encode);
 if(v&&typeof v==='object'){if(Object.prototype.toString.call(v)!=='[object Object]')throw Error('A save holds data this backup cannot copy.');return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,encode(x)]))}
 return v;
}
export function decode(v){
 if(Array.isArray(v))return v.map(decode);
 if(!v||typeof v!=='object')return v;
 if(v.$t==='Date')return new Date(v.v);
 if(v.$t){
  const Type=binaryTypes.get(v.$t);
  if(!Type||typeof v.v!=='string')throw Error('This save backup contains an unsupported binary value.');
  const bytes=Uint8Array.from(atob(v.v),letter=>letter.charCodeAt(0));
  return Type===ArrayBuffer?bytes.buffer:new Type(bytes.buffer);
 }
 return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,decode(x)]));
}
const done=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('Close other tabs of this site and try again.'))});
const finished=t=>new Promise((ok,no)=>{t.oncomplete=()=>ok();t.onerror=t.onabort=()=>no(t.error||Error('Storage failed.'))});
export async function dumpDatabases(){
 if(!indexedDB.databases)throw Error('This browser cannot list cartridge saves. Use a current browser.');
 const out=[];
 for(const {name} of await indexedDB.databases()){
  if(!name?.startsWith(prefix()))continue;
  const db=await done(indexedDB.open(name)),stores=[];
  for(const store of db.objectStoreNames){
   const os=db.transaction(store).objectStore(store),[keys,values]=await Promise.all([done(os.getAllKeys()),done(os.getAll())]);
   const meta=db.transaction(store).objectStore(store);
   stores.push({name:store,keyPath:meta.keyPath,autoIncrement:meta.autoIncrement,indexes:[...meta.indexNames].map(n=>{const i=meta.index(n);return {name:n,keyPath:i.keyPath,unique:i.unique,multiEntry:i.multiEntry}}),rows:keys.map((k,i)=>[encode(k),encode(values[i])])});
  }
  out.push({name:name.slice(prefix().length),version:db.version,stores});db.close();
 }
 return out;
}
function initStores(event,stores){
 const db=event.target.result;
 for(const spec of stores){
  const store=db.createObjectStore(spec.name,{keyPath:spec.keyPath,autoIncrement:spec.autoIncrement});
  for(const i of spec.indexes)store.createIndex(i.name,i.keyPath,{unique:i.unique,multiEntry:i.multiEntry});
 }
}
function checkStores(db,specs){
 const names=specs.map(store=>store.name).sort();
 if(JSON.stringify([...db.objectStoreNames])!==JSON.stringify(names))throw Error('This browser has a different version of the cartridge save database.');
 if(!names.length)return;
 const tx=db.transaction(names,'readonly');
 for(const spec of specs){
  const store=tx.objectStore(spec.name);
  const indexes=[...store.indexNames].map(name=>{
   const i=store.index(name);
   return {name,keyPath:i.keyPath,unique:i.unique,multiEntry:i.multiEntry};
  });
  if(JSON.stringify(store.keyPath)!==JSON.stringify(spec.keyPath)||store.autoIncrement!==spec.autoIncrement||
     JSON.stringify(indexes)!==JSON.stringify(spec.indexes))throw Error('This browser has a different version of the cartridge save database.');
 }
}
function replaceRows(db,specs){
 if(!specs.length)return Promise.resolve();
 const tx=db.transaction(specs.map(store=>store.name),'readwrite'),end=finished(tx);
 try{
  for(const spec of specs){
   const store=tx.objectStore(spec.name);store.clear();
   for(const [key,value] of spec.rows)store.keyPath===null?store.put(value,key):store.put(value);
  }
 }catch(error){
  tx.abort();
  return end.catch(()=>{throw error});
 }
 return end;
}
export async function restoreDatabases(list,{preserveSchema=false}={}){
 const ready=list.map(d=>({...d,stores:d.stores.map(s=>({...s,rows:s.rows.map(([k,v])=>[decode(k),decode(v)])}))}));
 const opened=[];
 try{
  const known=preserveSchema?await indexedDB.databases():[];
  for(const d of ready){
   const name=prefix()+d.name,existing=known.some(item=>item.name===name);
   if(!preserveSchema)await done(indexedDB.deleteDatabase(name));
   const request=existing?indexedDB.open(name):indexedDB.open(name,d.version);
   request.onupgradeneeded=event=>{if(event.oldVersion===0)initStores(event,d.stores);else if(preserveSchema)event.target.transaction.abort()};
   const db=await done(request);
   opened.push({db,stores:d.stores});
   if(preserveSchema)checkStores(db,d.stores);
  }
  for(const {db,stores} of opened)await replaceRows(db,stores);
 }finally{
  for(const {db} of opened)db.close();
 }
}
export function parseBackup(text){
 const b=JSON.parse(text);
 if(b?.format!==FORMAT||!b.native||typeof b.native!=='object'||Array.isArray(b.native)||!Array.isArray(b.databases))throw Error('That is not a Sonic Jammed save backup.');
 return b;
}
export async function nativeSaves(){
 const saves={};
 for(const id in NATIVE){
  const value=await readNativeState(id);
  if(value)saves[id]=encode(value);
 }
 return saves;
}
export async function captureBackup(){
 return {format:FORMAT,native:await nativeSaves(),databases:await dumpDatabases()};
}
export function prepareBackup(backup){
 const native=[];
 for(const id in NATIVE){
  if(!Object.hasOwn(backup.native,id))continue;
  const save=decode(backup.native[id]);
  if(save?.game!==id||!Array.isArray(save.files)||save.files.some(file=>!(file?.data instanceof Uint8Array)||!safeNativePath(file.name)))throw Error('This backup has an invalid native save.');
  native.push([id,save]);
 }
 for(const database of backup.databases){
  if(typeof database?.name!=='string'||!database.name||!Number.isSafeInteger(database.version)||database.version<1||!Array.isArray(database.stores))throw Error('This backup has an invalid cartridge database.');
  for(const store of database.stores){
   if(typeof store?.name!=='string'||!Array.isArray(store.indexes)||!Array.isArray(store.rows))throw Error('This backup has an invalid cartridge store.');
   for(const row of store.rows){
    if(!Array.isArray(row)||row.length!==2)throw Error('This backup has an invalid cartridge record.');
    decode(row[0]);decode(row[1]);
   }
  }
 }
 return native;
}
export async function applyBackup(backup,options){
 const native=prepareBackup(backup);
 await restoreDatabases(backup.databases,options);
 for(const [id,save] of native)await writeNativeState(id,save);
}
if(typeof document!=='undefined'){
 const make=(tag,text,cls)=>{const el=document.createElement(tag);if(text)el.textContent=text;if(cls)el.className=cls;return el};
 const button=(text,act)=>{const el=make('button',text,'secondary');el.type='button';el.onclick=()=>Promise.resolve().then(act).catch(e=>say(e.message));return el};
 const dialog=make('dialog'),top=make('div','','dialog-top'),close=button('×',()=>dialog.close()),body=make('div','','dialog-content'),list=make('div'),status=make('p'),file=make('input');
 const say=text=>{status.textContent=text};status.setAttribute('role','status');file.type='file';file.accept='.json';file.hidden=true;close.className='close';close.setAttribute('aria-label','Close save manager');
 const download=(name,data)=>{const url=URL.createObjectURL(new Blob([JSON.stringify({format:FORMAT,created:new Date().toISOString(),native:{},databases:[],...data})],{type:'application/json'})),a=make('a');a.href=url;a.download=name+'-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)};
 const idle=()=>{if(document.body.classList.contains('game-is-running'))throw Error('Exit the running game first.')};
 async function refresh(){
  list.replaceChildren();const native=await nativeSaves();
  for(const [id,name] of Object.entries(NATIVE)){const v=native[id],row=make('p',name+': '+(v?v.files.length+' save files, updated '+new Date(v.updated).toLocaleString()+' ':'no save yet '));if(v)row.append(button('EXPORT',()=>{idle();download('save-'+id,{native:{[id]:v}})}));list.append(row)}
  const dbs=await dumpDatabases(),count=dbs.flatMap(d=>d.stores).reduce((n,s)=>n+s.rows.length,0),row=make('p','Cartridge games (shared storage): '+(count?count+' stored entries ':'nothing stored yet '));
  if(count)row.append(button('EXPORT',()=>{idle();download('cartridge-saves',{databases:dbs})}));list.append(row);
 }
 const all=button('BACK UP ALL',async()=>{idle();download('sonic-jammed-all-saves',await captureBackup());say('Backup downloaded. Keep it somewhere safe.')});
 file.onchange=async()=>{try{idle();const b=parseBackup(await file.files[0].text());if(!confirm('Replace the saves in this browser with the ones in this backup?'))return;
   await applyBackup(b);await refresh();say('Saves restored. Reload the page before playing.')}catch(e){say(e.message)}finally{file.value=''}};
 const cloud=button('CLOUD SYNC',()=>{dialog.close();document.getElementById('cloud-sync').showModal()});
 top.append(make('h2','SAVE MANAGER'),close);body.append(list,all,button('RESTORE FROM FILE',()=>file.click()),cloud,file,status,make('p','Sonic 3 A.I.R., Sonic 4 and Sonic Mania run on other websites, so their saves cannot be backed up from here.'));dialog.append(top,body);document.body.append(dialog);
 const nav=make('button','Saves');nav.type='button';nav.onclick=()=>{say('');dialog.showModal();refresh().catch(e=>say(e.message))};document.querySelector('nav').append(nav);
}
