import {GAME_BY_ID,SYSTEMS} from './collection.mjs?v=31';
import {fetchDatabase,fingerprint,matchRom} from './rom-identify.mjs?v=31';
import {openDB,transact,readSetting,writeSetting} from './rom-store.mjs';
import {captureBackup,applyBackup,parseBackup,prepareBackup} from './save-manager.mjs?v=25';

const SAVE_LIMIT = 128 * 1024 * 1024;
const BINARY = 'application/octet-stream';
const saveType = 'saves-v1';
const romType = 'rom-v1';
const validSHA = /^[a-f0-9]{40}$/;
const gameROM = id => Object.hasOwn(GAME_BY_ID, id) && GAME_BY_ID[id].kind === 'rom' ? GAME_BY_ID[id] : null;
const eligibleROM = file => file.kind === 'rom' && validSHA.test(file.sha1) && gameROM(file.game) && file.blob instanceof Blob && file.blob.size === file.size;

export async function localROMs() {
 const db = await openDB();
 try {
  return (await transact(db, 'files', 'readonly', store => store.getAll())).filter(eligibleROM);
 } finally {
  db.close();
 }
}

export async function saveDigest(backup) {
 const native = Object.fromEntries(Object.entries(backup.native).sort().map(([id,{updated,...save}]) => [
  id, {...save,files:[...save.files].sort((a,b)=>a.name.localeCompare(b.name,'en'))},
 ]));
 const databases = [...backup.databases].sort((a,b)=>a.name.localeCompare(b.name,'en'));
 const data = new TextEncoder().encode(JSON.stringify({native,databases}));
 const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256',data));
 return Array.from(bytes, byte => byte.toString(16).padStart(2,'0')).join('');
}

export async function backupSaves(drive, capture = captureBackup) {
 const save = await capture();
 if (!Object.keys(save.native).length && !save.databases.some(db=>db.stores.some(store=>store.rows.length))) return 'empty';
 const digest = await saveDigest(save);
 // Immutable snapshots keep both devices' progress when their play sessions overlap.
 const backups = await drive.list('saves');
 if (backups[0]?.appProperties?.digest === digest) return 'unchanged';
 const blob = new Blob([JSON.stringify({...save,created:new Date().toISOString()})],{type:'application/json'});
 if (blob.size > SAVE_LIMIT) throw Error('This save backup exceeds 128 MB. You can still export it using Back Up All.');
 await drive.put('Sonic Jammed saves.json',{sonicJammed:saveType,digest},blob);
 return 'uploaded';
}

export async function restoreSaves(drive, file, {capture=captureBackup, apply=applyBackup, ensureIdle} = {}) {
 const save = parseBackup(await (await drive.download(file,SAVE_LIMIT)).text());
 prepareBackup(save);
 if (file.appProperties?.sonicJammed !== saveType || await saveDigest(save) !== file.appProperties.digest) throw Error('This cloud save failed its integrity check.');
 ensureIdle?.();
 // Keep a copy of existing local progress before replacing anything.
 await backupSaves(drive,capture);
 ensureIdle?.();
 await apply(save,{preserveSchema:true});
}

export async function backupROM(drive, file) {
 if (!eligibleROM(file)) throw Error('Choose a recognised local cartridge ROM.');
 const copies = await drive.list('rom');
 if (copies.some(item=>item.appProperties?.game===file.game && item.appProperties?.sha1===file.sha1)) return 'unchanged';
 if (await fingerprint(await file.blob.arrayBuffer())!==file.sha1) throw Error('The local ROM failed its integrity check. Re-import it first.');
 // Private app data contains the game slot and fingerprint. No local filename is uploaded.
 await drive.put(file.game+'.'+gameROM(file.game).ext[0],{sonicJammed:romType,game:file.game,sha1:file.sha1},new Blob([file.blob],{type:BINARY}));
 return 'uploaded';
}

function addROM(db, record) {
 return transact(db,'files','readwrite',store=>{
  const request=store.getAll();
  request.onsuccess=()=>{
   if(!request.result.some(file=>file.kind==='rom'&&file.game===record.game)) store.add(record);
   else store.transaction.abort();
  };
  return request;
 });
}

export async function restoreROM(drive, file) {
 const {game:id,sha1,sonicJammed} = file.appProperties ?? {};
 const game=gameROM(id);
 if (sonicJammed !== romType || !game || !validSHA.test(sha1)) throw Error('This cloud backup does not identify a supported ROM.');
 const maxBytes = SYSTEMS[game.system].maxRomBytes || 32 * 1024 * 1024;
 const onDisk = (await localROMs()).find(record=>record.game===id);
 if (onDisk) {
  if (onDisk.sha1 === sha1) return 'unchanged';
  throw Error('A different ROM is already imported for this game. Remove it in Files before restoring.');
 }
 const blob=await drive.download(file,maxBytes);
 const digest=await fingerprint(await blob.arrayBuffer());
 if (digest!==sha1) throw Error('This cloud ROM failed its integrity check.');
 const rows=await fetchDatabase(game.system,{readCache:readSetting,writeCache:writeSetting});
 const match=matchRom(rows,digest,blob.size,id);
 const record={key:id+'/'+sha1,game:id,kind:'rom',name:match.name+'.'+game.ext[0],size:blob.size,added:Date.now(),sha1,identifiedName:match.name,blob};
 const db=await openDB();
 try {
  await addROM(db,record);
 } finally {
  db.close();
 }
 return 'restored';
}
