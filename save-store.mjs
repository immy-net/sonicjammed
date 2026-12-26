const DB='sonic-jam-pages-saves:'+new URL('./',import.meta.url).pathname;
function open(){return new Promise((resolve,reject)=>{
 const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('snapshots');
 r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result)};r.onerror=()=>reject(r.error);
})}
export async function readSave(namespace){const db=await open();try{return await new Promise((resolve,reject)=>{
 const t=db.transaction('snapshots','readonly'),r=t.objectStore('snapshots').get(namespace);
 t.oncomplete=()=>resolve(r.result||{});t.onerror=()=>reject(t.error||new Error('Save transaction failed.'));t.onabort=()=>reject(t.error||new Error('Save transaction failed.'));
})}finally{db.close()}}
export async function writeSave(namespace,files){const db=await open();try{await new Promise((resolve,reject)=>{
 const t=db.transaction('snapshots','readwrite');t.objectStore('snapshots').put(files,namespace);
 t.oncomplete=resolve;t.onerror=()=>reject(t.error||new Error('Save transaction failed.'));t.onabort=()=>reject(t.error||new Error('Save transaction failed.'));
})}finally{db.close()}}
