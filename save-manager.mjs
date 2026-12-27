import {readNativeState,writeNativeState} from './native-state.mjs?v=16';
// Saves live in two places: native ports (S1, S2, CD) keep a file snapshot per game;
// cartridge games share WebRetro's own databases. Hosted games keep theirs on another site.
const NATIVE={s1:'Sonic 1 (2013)',s2:'Sonic 2 (2013)',cd:'Sonic CD (2011)'},FORMAT='sonic-jammed-saves-v1';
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
 if(v.$t){const u=Uint8Array.from(atob(v.v),c=>c.charCodeAt(0));if(v.$t==='ArrayBuffer')return u.buffer;if(v.$t==='Uint8Array')return u;const T=globalThis[v.$t];return new T(u.buffer)}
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
export async function restoreDatabases(list){
 const ready=list.map(d=>({...d,stores:d.stores.map(s=>({...s,rows:s.rows.map(([k,v])=>[decode(k),decode(v)])}))}));
 for(const d of ready){
  const name=prefix()+d.name;await done(indexedDB.deleteDatabase(name));
  const request=indexedDB.open(name,d.version);
  request.onupgradeneeded=()=>{for(const s of d.stores){const os=request.result.createObjectStore(s.name,{keyPath:s.keyPath,autoIncrement:s.autoIncrement});for(const i of s.indexes)os.createIndex(i.name,i.keyPath,{unique:i.unique,multiEntry:i.multiEntry})}};
  const db=await done(request);
  for(const s of d.stores){const t=db.transaction(s.name,'readwrite'),os=t.objectStore(s.name),end=finished(t);for(const [k,v] of s.rows)s.keyPath===null?os.put(v,k):os.put(v);await end}
  db.close();
 }
}
export function parseBackup(text){
 const b=JSON.parse(text);
 if(b?.format!==FORMAT||typeof b.native!=='object'||!Array.isArray(b.databases))throw Error('That is not a Sonic Jammed save backup.');
 return b;
}
if(typeof document!=='undefined'){
 const make=(tag,text,cls)=>{const el=document.createElement(tag);if(text)el.textContent=text;if(cls)el.className=cls;return el};
 const button=(text,act)=>{const el=make('button',text,'secondary');el.type='button';el.onclick=()=>Promise.resolve().then(act).catch(e=>say(e.message));return el};
 const dialog=make('dialog'),top=make('div','','dialog-top'),close=button('×',()=>dialog.close()),body=make('div','','dialog-content'),list=make('div'),status=make('p'),file=make('input');
 const say=text=>{status.textContent=text};status.setAttribute('role','status');file.type='file';file.accept='.json';file.hidden=true;close.className='close';close.setAttribute('aria-label','Close save manager');
 const download=(name,data)=>{const url=URL.createObjectURL(new Blob([JSON.stringify({format:FORMAT,created:new Date().toISOString(),native:{},databases:[],...data})],{type:'application/json'})),a=make('a');a.href=url;a.download=name+'-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)};
 const idle=()=>{if(document.body.classList.contains('game-is-running'))throw Error('Exit the running game first.')};
 async function nativeSaves(){const out={};for(const id in NATIVE){const value=await readNativeState(id);if(value)out[id]=encode(value)}return out}
 async function refresh(){
  list.replaceChildren();const native=await nativeSaves();
  for(const [id,name] of Object.entries(NATIVE)){const v=native[id],row=make('p',name+': '+(v?v.files.length+' save files, updated '+new Date(v.updated).toLocaleString()+' ':'no save yet '));if(v)row.append(button('EXPORT',()=>{idle();download('save-'+id,{native:{[id]:v}})}));list.append(row)}
  const dbs=await dumpDatabases(),count=dbs.flatMap(d=>d.stores).reduce((n,s)=>n+s.rows.length,0),row=make('p','Cartridge games (shared storage): '+(count?count+' stored entries ':'nothing stored yet '));
  if(count)row.append(button('EXPORT',()=>{idle();download('cartridge-saves',{databases:dbs})}));list.append(row);
 }
 const all=button('BACK UP ALL',async()=>{idle();download('sonic-jammed-all-saves',{native:await nativeSaves(),databases:await dumpDatabases()});say('Backup downloaded. Keep it somewhere safe.')});
 file.onchange=async()=>{try{idle();const b=parseBackup(await file.files[0].text());if(!confirm('Replace the saves in this browser with the ones in this backup?'))return;
   for(const id in NATIVE)if(b.native[id])await writeNativeState(id,decode(b.native[id]));await restoreDatabases(b.databases);await refresh();say('Saves restored. Reload the page before playing.')}catch(e){say(e.message)}finally{file.value=''}};
 top.append(make('h2','SAVE MANAGER'),close);body.append(list,all,button('RESTORE FROM FILE',()=>file.click()),file,status,make('p','Sonic 3 A.I.R., Sonic 4 and Sonic Mania run on other websites, so their saves cannot be backed up from here.'));dialog.append(top,body);document.body.append(dialog);
 const nav=make('button','Saves');nav.type='button';nav.onclick=()=>{say('');dialog.showModal();refresh().catch(e=>say(e.message))};document.querySelector('nav').append(nav);
}
