// Same project-path database names as the previous Pages build.
export const DATA_DB='sonic-jam-pages-data:'+new URL('./',import.meta.url).pathname;
export function openDB(){return new Promise((resolve,reject)=>{
 const r=indexedDB.open(DATA_DB,1);r.onupgradeneeded=()=>{r.result.createObjectStore('files',{keyPath:'key'});r.result.createObjectStore('settings')};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Close other Sonic Jam tabs and reload.'));
})}
export function transact(db,store,mode,operation){return new Promise((resolve,reject)=>{
 const t=db.transaction(store,mode);let request;try{request=operation(t.objectStore(store))}catch(e){reject(e);return}t.oncomplete=()=>resolve(request?.result);t.onerror=()=>reject(t.error||Error('Storage failed.'));t.onabort=()=>reject(t.error||Error('Storage operation was cancelled.'));
})}
export async function readRom(id){
 const db=await openDB();let records;try{records=await transact(db,'files','readonly',s=>s.getAll())}finally{db.close()}
 const matches=records.filter(r=>r.game===id&&r.kind==='rom'&&r.sha1);
 if(matches.length!==1)throw Error(matches.length?'Keep one recognised ROM for this slot in FILES.':'Import and identify your ROM from the collection menu first.');return matches[0];
}
export async function readSetting(key){const db=await openDB();try{return await transact(db,'settings','readonly',s=>s.get(key))}finally{db.close()}}
export async function writeSetting(key,value){const db=await openDB();try{await transact(db,'settings','readwrite',s=>s.put(value,key))}finally{db.close()}}
