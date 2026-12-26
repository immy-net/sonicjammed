// Audio and playlists have their own project-scoped DB. ROMs, saves and their
// existing database version are not modified by the music library.
export const MUSIC_DB='sonic-jammed-music:'+new URL('./',import.meta.url).pathname;
function open(){return new Promise((resolve,reject)=>{const request=indexedDB.open(MUSIC_DB,1);request.onupgradeneeded=()=>{request.result.createObjectStore('audio',{keyPath:'id'});request.result.createObjectStore('state')};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);request.onblocked=()=>reject(Error('Close other Sonic Jammed tabs and retry.'))})}
async function operation(store,mode,fn){const db=await open();try{return await new Promise((resolve,reject)=>{const transaction=db.transaction(store,mode);let request;try{request=fn(transaction.objectStore(store))}catch(error){transaction.abort();reject(error);return}transaction.oncomplete=()=>resolve(request?.result);transaction.onerror=()=>reject(transaction.error||Error('Music storage failed.'));transaction.onabort=()=>reject(transaction.error||Error('Music storage was cancelled.'))})}finally{db.close()}}
export const readMusicLibrary=()=>operation('audio','readonly',store=>store.getAll());
export const readMusicAudio=id=>operation('audio','readonly',store=>store.get(id));
export const writeMusicAudio=record=>operation('audio','readwrite',store=>store.put(record));
export const removeMusicAudio=id=>operation('audio','readwrite',store=>store.delete(id));
export const readMusicPreferences=()=>operation('state','readonly',store=>store.get('preferences'));
export const writeMusicPreferences=value=>operation('state','readwrite',store=>store.put(value,'preferences'));
