import {GOOGLE_CLIENT_ID} from './cloud-config.mjs?v=25';
import {connectGoogleDrive,createCloudDrive,loadGoogleIdentity} from './cloud-drive.mjs?v=25';
import {backupSaves,restoreSaves,localROMs,backupROM,restoreROM} from './cloud-backups.mjs?v=25';
import {GAME_BY_ID} from './collection.mjs?v=31';

const dialog=document.getElementById('cloud-sync');
const field=name=>dialog.querySelector('[data-cloud="'+name+'"]');
const status=field('status'), connected=field('connected'), connect=field('connect');
const auto=field('auto'), saves=field('saves'), roms=field('roms'), local=field('local');
const configured=/^[a-zA-Z0-9._-]+\.apps\.googleusercontent\.com$/.test(GOOGLE_CLIENT_ID);
let oauth, drive, expiryTimer, busy=false, pending=false, expired=false;
const gameRunning=()=>document.body.classList.contains('game-is-running');
const say=message=>{status.textContent=message};
function ensureIdle(){
 if(gameRunning())throw Error('Return to the menu before changing local saves or ROMs.');
}
function sessionEnded(){
 clearTimeout(expiryTimer);
 drive=null;pending=false;expired=false;auto.checked=false;
 connected.hidden=true;connect.hidden=false;
 saves.replaceChildren();roms.replaceChildren();local.replaceChildren();
}
function setBusy(value){
 busy=value;
 for(const node of dialog.querySelectorAll('[data-cloud-action]'))node.disabled=value;
}
async function perform(action,{skipFlush=false}={}){
 if(busy)return;
 setBusy(true);
 try {
  await action();
 } catch(error) {
  if(error.status===401)sessionEnded();
  say(error.message);
 } finally {
  setBusy(false);
  if(expired){sessionEnded();say('Drive access expired. Reconnect to continue.');}
  if(!skipFlush)void flush();
 }
}
function action(label,onClick){
 const button=document.createElement('button');
 button.type='button';button.className='secondary';button.textContent=label;
 button.dataset.cloudAction='';button.disabled=busy;
 button.addEventListener('click',()=>void perform(onClick));
 return button;
}
const cloudDate=file=>new Date(file.createdTime).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
function backupRow(list,text,file,onRestore){
 const row=document.createElement('li'), label=document.createElement('span');
 label.textContent=text;const restore=action('Restore',onRestore);
 restore.setAttribute('aria-label','Restore '+text);
 const remove=action('Delete',async()=>{
  if(!confirm('Delete this backup from your private Drive storage? Your local copy will stay.'))return;
  await drive.remove(file);await refresh();say('Cloud backup deleted.');
 });
 remove.setAttribute('aria-label','Delete '+text);
 row.append(label,restore,remove);
 list.append(row);
}
function empty(list,message){
 const row=document.createElement('li');row.textContent=message;list.append(row);
}
async function refresh(){
 const [snapshots,backedUp,imported]=await Promise.all([drive.list('saves'),drive.list('rom'),localROMs()]);
 saves.replaceChildren();roms.replaceChildren();local.replaceChildren();
 for(const file of snapshots)backupRow(saves,cloudDate(file),file,async()=>{
  ensureIdle();
  if(!confirm('Restore these saves in this browser? A private cloud copy of your current saves will be kept before replacement.'))return;
  say('Checking and restoring saves…');await restoreSaves(drive,file,{ensureIdle});
  await refresh();say('Saves restored. You can return to Games.');
 });
 for(const file of backedUp){
  const game=GAME_BY_ID[file.appProperties?.game];
  if(game?.kind!=='rom')continue;
  backupRow(roms,game.name+' · '+cloudDate(file),file,async()=>{
   ensureIdle();say('Downloading and checking '+game.name+'…');
   const result=await restoreROM(drive,file);
   if(result==='restored')await window.jam?.refreshFiles?.();
   await refresh();say(result==='restored'?game.name+' is ready in Games.':'This ROM is already stored in this browser.');
  });
 }
 for(const file of imported){
  const option=document.createElement('option');
  option.value=file.key;option.textContent=GAME_BY_ID[file.game].name;
  local.append(option);
 }
 if(!saves.childElementCount)empty(saves,'No cloud saves yet.');
 if(!roms.childElementCount)empty(roms,'No cloud ROM backups yet.');
 local.hidden=field('rom-upload').hidden=!local.childElementCount;
 field('rom-empty').hidden=!!local.childElementCount;
}
const saveStatus={uploaded:'Saves backed up to Drive.',unchanged:'Your cloud saves are up to date.',empty:'There are no local saves to back up yet.'};
async function saveNow(){
 ensureIdle();
 say('Backing up saves…');
 const result=await backupSaves(drive);
 say(saveStatus[result]);
 if(dialog.open)await refresh();
}
async function flush(){
 if(!pending||!drive||!auto.checked||busy||gameRunning()||navigator.onLine===false)return;
 pending=false;
 await perform(async()=>{
  try{await saveNow()}catch(error){pending=!!drive;throw error}
 },{skipFlush:true});
}
function prepareIdentity(){
 if(!configured){say('Cloud Sync is awaiting setup by the site owner. Local backups are available in Saves.');return}
 connect.disabled=true;say('Loading Google sign-in…');
 void loadGoogleIdentity().then(value=>{oauth=value;connect.disabled=false;say('Connect your Google account to use private Drive storage.')},error=>{connect.disabled=false;say(error.message)});
}
connect.addEventListener('click',()=>{
 if(!oauth){prepareIdentity();return}
 void perform(async()=>{
  const session=await connectGoogleDrive(oauth,GOOGLE_CLIENT_ID);
  if(!Number.isFinite(session.expiresAt)||session.expiresAt<=Date.now())throw Error('Google returned an expired Drive session.');
  const service=createCloudDrive(session.accessToken);
  const account=await service.account();
  drive=service;
  expiryTimer=setTimeout(()=>{
   if(busy){expired=true;return}
   sessionEnded();say('Drive access expired. Reconnect to continue.');
  },session.expiresAt-Date.now());
  field('account').textContent='Connected as '+(account.displayName||'your Google account');
  connected.hidden=false;connect.hidden=true;
  await refresh();say('Connected to your private Drive storage.');
 });
});
field('disconnect').addEventListener('click',()=>{
 sessionEnded();say('Disconnected. Your local saves and private Drive backups are still available.');
});
field('refresh').addEventListener('click',()=>void perform(async()=>{await refresh();say('Cloud backups refreshed.')}));
field('backup').addEventListener('click',()=>void perform(saveNow));
field('rom-upload').addEventListener('click',()=>void perform(async()=>{
 const file=(await localROMs()).find(record=>record.key===local.value);
 if(!file)throw Error('Choose a ROM imported in this browser.');
 say('Uploading '+GAME_BY_ID[file.game].name+' to your private Drive…');
 const result=await backupROM(drive,file);
 await refresh();say(result==='uploaded'?'ROM backed up.':'This ROM already has a cloud backup.');
}));
auto.addEventListener('change',()=>{
 pending=auto.checked;
 if(!auto.checked)say('Automatic save backups are off.');
 void flush();
});
window.addEventListener('jam-game-returned',()=>{if(auto.checked){pending=true;void flush()}});
window.addEventListener('online',()=>void flush());
const observer=new MutationObserver(()=>{
 if(!dialog.open)return;
 if(drive)void perform(refresh);
 else if(!oauth)prepareIdentity();
});
observer.observe(dialog,{attributes:true,attributeFilter:['open']});
