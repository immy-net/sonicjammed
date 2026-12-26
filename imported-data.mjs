import {validateData} from './catalogue.mjs';
export const DATA_DB='sonic-jam-pages-data:'+new URL('./',import.meta.url).pathname;
export function selectArchive(records,id){
 const files=records.filter(f=>f.game===id&&/\.rsdk(?:\.xmf)?$/i.test(f.name));
 if(files.length===0)throw new Error('Import your Data.rsdk for this game from the collection menu first.');
 if(files.length>1)throw new Error('Multiple RSDK archives are stored for this game. Keep only the one you want to run in FILES.');
 return files[0];
}
function open(){return new Promise((resolve,reject)=>{
 const r=indexedDB.open(DATA_DB,1);
 r.onupgradeneeded=()=>{r.result.createObjectStore('files',{keyPath:'key'});r.result.createObjectStore('settings')};
 r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
})}
export async function readImportedData(id){
 let db;
 try{db=await open()}catch{throw new Error('Local browser storage is unavailable. Allow storage for this site and import your game data again.')}
 let files;
 try{files=await new Promise((resolve,reject)=>{
  const t=db.transaction('files','readonly'),r=t.objectStore('files').getAll();
  t.oncomplete=()=>resolve(r.result);t.onerror=()=>reject(t.error||new Error('Could not read game data.'));t.onabort=()=>reject(t.error||new Error('Game-data read aborted.'));
 })}finally{db.close()}
 const record=selectArchive(files,id),data=new Uint8Array(await record.blob.arrayBuffer());
 validateData(id,data);return data;
}
