import {createMotion} from './motion.mjs';
import {createArtworkUI} from './artwork.mjs?v=31';
import {GAMES,GAME_BY_ID,GROUPS,SYSTEMS} from './collection.mjs?v=31';
import {identifyRom,resetDatabaseCache} from './rom-identify.mjs?v=31';
import {openDB,transact} from './rom-store.mjs';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
let selected=GAMES[0].id,group='All games',search='',records=[],db=null,busy=false,timer,menuKey=null,lastFeature=null;
let menuButtons=new Map();
const favoriteKey='sonic-jammed:game-favorites:'+new URL('./',location.href).pathname;
let favoritesOnly=false;
let favoriteGames=readGameFavorites();
function readGameFavorites(){
 try{
  const saved=JSON.parse(localStorage.getItem(favoriteKey));
  if(Array.isArray(saved))return new Set(saved.filter(id=>typeof id==='string'&&Object.hasOwn(GAME_BY_ID,id)));
 }catch{}
 return new Set();
}
const motion=createMotion({body:document.body});
const artwork=createArtworkUI({elements:{stage:$('#art-stage'),input:$('#art-input'),upload:$('#art-upload'),remove:$('#art-remove'),fit:$('#art-fit'),status:$('#art-status')},motion,notify:text=>toast(text)});
const game=()=>GAME_BY_ID[selected],filesFor=id=>records.filter(r=>r.game===id),size=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':(n/1024).toFixed(1)+' KB';
function toast(text){$('#toast').textContent=text;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',7000)}
const tx=(store,mode,operation)=>db?transact(db,store,mode,operation):Promise.reject(Error('Local browser storage is unavailable.'));
export function filterGames(games,group,search){return games.filter(g=>(group==='All games'||g.group===group)&&(!search||(g.name+' '+g.edition+' '+g.group).toLowerCase().includes(search)))}
const visible=()=>filterGames(GAMES,favoritesOnly?'All games':group,search)
 .filter(game=>!favoritesOnly||favoriteGames.has(game.id));
function navigate(id){$$('.page').forEach(p=>p.hidden=p.id!==id);$$('nav button').forEach(b=>b.dataset.page===id?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));if(id==='files')renderFiles();motion.enter($('#'+id))}
function renderMenu(){
 const menu=$('#game-menu'),list=visible(),key=list.length?list.map(g=>g.id).join('|'):favoritesOnly&&!favoriteGames.size?'empty-favorites':'empty';$('#collection-count').textContent=list.length+' / '+GAMES.length+' GAMES';
 if(menuKey===key){for(const [id,button] of menuButtons)button.setAttribute('aria-pressed',String(id===selected));return}
 const scroll=menu.scrollTop;menuKey=key;menuButtons=new Map();menu.replaceChildren();
 if(!list.length){const empty=document.createElement('p');empty.className='empty';empty.textContent=favoritesOnly&&!favoriteGames.size?'Heart a game to add it to Favorites.':'NO MATCHING GAMES';menu.append(empty)}
 let previousGroup=null,headingId='';
 list.forEach((g,order)=>{if(g.group!==previousGroup){previousGroup=g.group;const heading=document.createElement('h2');heading.className='menu-group';headingId='menu-platform-'+GROUPS.indexOf(g.group);heading.id=headingId;heading.textContent=g.group+' · '+list.filter(item=>item.group===g.group).length;menu.append(heading)}const b=document.createElement('button');b.className='game';b.dataset.game=g.id;b.style.setProperty('--order',Math.min(order,8));b.setAttribute('aria-pressed',String(g.id===selected));b.setAttribute('aria-label',g.name+' / '+g.edition);b.setAttribute('aria-describedby',headingId);b.innerHTML='<span class="index"></span><span class="label"><strong></strong><small></small></span><span class="indicator" aria-hidden="true">›</span>';b.querySelector('.index').textContent=String(GAMES.indexOf(g)+1).padStart(2,'0');b.querySelector('strong').textContent=g.name;b.querySelector('small').textContent=g.edition;b.onclick=()=>choose(g.id);menuButtons.set(g.id,b);menu.append(b)});
 menu.scrollTop=scroll;
}
function choose(id){
 if(!GAME_BY_ID[id])return;selected=id;const g=game(),n=filesFor(id).length,hasSelection=visible().length>0;
 $('#disc-edition').textContent=g.edition;$('#catalogue').textContent='SJ–'+String(GAMES.indexOf(g)+1).padStart(2,'0')+' / '+g.group.toUpperCase();$('#game-title').textContent=hasSelection?g.name:'NO MATCHING GAMES';$('#game-subtitle').textContent=g.sub;
 const feature=hasSelection?g.id:null;if(feature!==lastFeature){lastFeature=feature;void artwork.show(feature?g:null);motion.details($('#feature-details'))}
 const favorite=$('#game-favorite'),saved=favoriteGames.has(id);
 favorite.hidden=!hasSelection;
 favorite.textContent=saved?'♥':'♡';
 favorite.setAttribute('aria-pressed',String(saved));
 favorite.setAttribute('aria-label',(saved?'Remove from favorites: ':'Add to favorites: ')+g.name);
 favorite.title=saved?'Remove from favorites':'Add to favorites';
 $('#game-favorites-filter').setAttribute('aria-pressed',String(favoritesOnly));
 $('#platform-filter').disabled=favoritesOnly;
 $('#data-status').textContent=g.kind==='hosted'?'SELECT FILES INSIDE THE GAME':g.kind==='pending'?'BROWSER ENGINE NEEDED':n?n+' LOCAL FILE'+(n===1?'':'S')+' / STORED IN THIS BROWSER':g.kind==='rom'?'IMPORT YOUR ROM · ALL REGIONS':'IMPORT YOUR GAME DATA ONCE';
 $('#import').disabled=!hasSelection||['hosted','pending'].includes(g.kind);$('#files-import').disabled=['hosted','pending'].includes(g.kind);$('#import').textContent=g.kind==='hosted'?'FILES IN GAME':g.kind==='rom'?'IMPORT ROM ↗':'IMPORT FILES ↗';$('#files-game').value=id;renderMenu();if(!$('#files').hidden)renderFiles();window.dispatchEvent(new Event('jam-selection'));
}
function moveSelection(direction){const list=visible();if(!list.length)return;const at=list.findIndex(g=>g.id===selected);choose(list[(at+direction+list.length)%list.length].id);$('#game-menu [aria-pressed=true]')?.scrollIntoView({block:'nearest'})}
for(const name of GROUPS){const option=document.createElement('option');option.value=name;option.textContent=name;$('#platform-filter').append(option)}
for(const g of GAMES){const option=document.createElement('option');option.value=g.id;option.textContent=g.group+' / '+g.name;$('#files-game').append(option)}
function updateSelection(){
 const list=visible();
 if(list.length&&!list.some(g=>g.id===selected))selected=list[0].id;
 choose(selected);
}
function applyFilter(){group=$('#platform-filter').value;search=$('#game-search').value.trim().toLowerCase();$('#game-menu').scrollTop=0;updateSelection()}
$('#platform-filter').onchange=applyFilter;$('#game-search').oninput=applyFilter;
$('#game-favorites-filter').onclick=()=>{
 favoritesOnly=!favoritesOnly;
 $('#game-menu').scrollTop=0;
 updateSelection();
};
$('#game-favorite').onclick=()=>{
 if(!visible().some(item=>item.id===selected))return;
 if(favoriteGames.has(selected))favoriteGames.delete(selected);
 else favoriteGames.add(selected);
 try{localStorage.setItem(favoriteKey,JSON.stringify([...favoriteGames]))}
 catch{toast('Favorites are available for this session.')}
 updateSelection();
};
window.addEventListener('storage',event=>{
 if(event.key!==favoriteKey)return;
 favoriteGames=readGameFavorites();
 updateSelection();
});
$('#files-game').onchange=()=>{group='All games';search='';favoritesOnly=false;$('#platform-filter').value=group;$('#game-search').value='';choose($('#files-game').value)};
function openImport(){const g=game();if(['hosted','pending'].includes(g.kind)){toast(g.need);return}$('#import-title').textContent=g.name.toUpperCase();$('#requirements').textContent=g.need;$('#file-input').accept=g.ext.map(x=>'.'+x).join(',');$('#file-input').value='';$('#import-result').textContent='';$('#import-result').className='';$('#import-dialog').showModal()}
async function refresh(){records=await tx('files','readonly',s=>s.getAll());$('#storage-total').textContent=records.length+' FILES / '+size(records.reduce((n,r)=>n+r.size,0));choose(selected)}
function renderFiles(){
 const g=game(),list=$('#file-list'),files=filesFor(g.id);$('#files-title').textContent=g.name;$('#files-help').textContent=g.need;list.replaceChildren();
 if(!files.length){const empty=document.createElement('p');empty.className='empty';empty.textContent=g.kind==='hosted'?'SELECT FILES INSIDE THE HOSTED GAME':g.kind==='pending'?'BROWSER ENGINE NEEDED':g.kind==='rom'?'IMPORT A ROM FOR THIS GAME · ALL REGIONS ACCEPTED':'IMPORT DATA.RSDK / DATA.RSDK.XMF / INDEX.DATA';list.append(empty)}
 for(const f of files){
  const row=document.createElement('div'),info=document.createElement('div'),name=document.createElement('b'),meta=document.createElement('small');row.className='file-row';info.className='file-name';name.textContent=f.name;meta.textContent=(f.identifiedName?f.identifiedName+' / ':'')+size(f.size)+' / '+new Date(f.added).toLocaleDateString();info.append(name,meta);
  const download=document.createElement('button');download.textContent='DOWNLOAD';download.setAttribute('aria-label','Download '+f.name);download.onclick=()=>{const url=URL.createObjectURL(f.blob),a=document.createElement('a');a.href=url;a.download=f.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)};
  const remove=document.createElement('button');remove.textContent='REMOVE';remove.className='delete';remove.setAttribute('aria-label','Remove '+f.name);remove.onclick=async()=>{if(!confirm('Remove the browser copy of '+f.name+'? Your original file is unchanged.'))return;try{await tx('files','readwrite',s=>s.delete(f.key));await refresh();toast('Local copy removed.')}catch(e){toast(e.message)}};row.append(info,download,remove);list.append(row);
 }
}
async function importFiles(input){
 if(busy)return;const incoming=Array.from(input);if(!incoming.length)return;const g=game(),out=$('#import-result');
 if(!db){out.className='error';out.textContent='Local storage is unavailable. Allow storage in a regular browser tab.';return}if(['hosted','pending'].includes(g.kind))return;
 busy=true;$('#file-input').disabled=true;$('#drop').setAttribute('aria-busy','true');let ok=0,errors=[];out.className='';
 try{
  for(const f of incoming){
   out.textContent=(g.kind==='rom'?'IDENTIFYING ':'SAVING ')+f.name+'…';const ext=f.name.split('.').pop().toLowerCase();
   if(!f.size||f.size>512*1024*1024){errors.push(f.name+': empty or larger than 512 MB');continue}if(g.kind!=='rom'&&!g.ext.includes(ext)){errors.push(f.name+': unsupported file type');continue}
   try{
    let record;
    if(g.kind==='rom'){
     if(['zip','7z'].includes(ext))throw Error('Extract the cartridge ROM before importing it.');
     const match=await identifyRom(f,g,{readCache:key=>tx('settings','readonly',s=>s.get(key)),writeCache:(key,value)=>tx('settings','readwrite',s=>s.put(value,key))});
     if(filesFor(g.id).some(r=>r.kind==='rom'))throw Error('A ROM is already imported here. Remove its local copy in FILES before changing version.');
     record={key:g.id+'/'+match.sha1,game:g.id,kind:'rom',name:f.name,size:match.data.length,added:Date.now(),sha1:match.sha1,identifiedName:match.name,blob:new Blob([match.data])};
    }else{
     const {validateData}=await import('./catalogue.mjs');validateData(g.id,new Uint8Array(await f.arrayBuffer()));record={key:g.id+'/'+f.name,game:g.id,name:f.name,size:f.size,added:Date.now(),blob:f};
    }
    if(await tx('files','readonly',s=>s.get(record.key)))throw Error('Already stored. Remove the old local copy before replacing.');await tx('files','readwrite',s=>s.add(record));ok++;await refresh();
   }catch(e){errors.push(f.name+': '+(e.name==='QuotaExceededError'?'browser storage is full':e.message))}
  }
  out.className=errors.length?'error':'';out.textContent=(ok?ok+' file'+(ok===1?'':'s')+' saved locally. ':'')+errors.join('; ');if(ok)toast('Saved locally for '+g.name+'.');
 }catch(e){out.className='error';out.textContent=e.message}
 finally{busy=false;$('#file-input').disabled=false;$('#file-input').value='';$('#drop').removeAttribute('aria-busy')}
}
$$('nav button').forEach(b=>b.onclick=()=>navigate(b.dataset.page));$('#manage').onclick=()=>navigate('files');$('#options-files').onclick=()=>navigate('files');$('#import').onclick=openImport;$('#files-import').onclick=openImport;$('#open-notes').onclick=()=>$('#notes-dialog').showModal();$$('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());$('#view-files').onclick=()=>{$('#import-dialog').close();navigate('files')};$('#file-input').onchange=e=>importFiles(e.target.files);
const drop=$('#drop');['dragenter','dragover'].forEach(type=>drop.addEventListener(type,e=>{e.preventDefault();drop.classList.add('drag')}));['dragleave','drop'].forEach(type=>drop.addEventListener(type,e=>{e.preventDefault();drop.classList.remove('drag')}));drop.addEventListener('drop',e=>importFiles(e.dataTransfer.files));window.addEventListener('dragover',e=>e.preventDefault());window.addEventListener('drop',e=>e.preventDefault());
$('#motion').onchange=async e=>{motion.setPreference(e.target.checked);artwork.reset();try{await tx('settings','readwrite',s=>s.put(e.target.checked,'reduceMotion'))}catch{toast('Motion setting applies to this session only.')}};
$('#fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('Full screen is unavailable here.')}};
$('#persist').onclick=async()=>{try{if(!navigator.storage?.persist){toast('Persistent storage is unavailable.');return}const yes=await navigator.storage.persist();$('#storage-state').textContent=yes?'LOCAL STORAGE / PERSISTENT':'LOCAL STORAGE / BEST EFFORT';toast(yes?'Persistent storage granted. Keep your originals too.':'Persistent storage was not granted. Keep your originals.')}catch{toast('Browser storage request failed.')}};
$('#refresh-databases').onclick=async()=>{try{for(const system of Object.keys(SYSTEMS))await tx('settings','readwrite',s=>s.delete('rom-dat-v1:'+system));resetDatabaseCache();toast('ROM databases will refresh on the next import.')}catch(e){toast(e.message)}};
document.addEventListener('keydown',e=>{if($('dialog[open]')||$('#collection').hidden||!$('#player').hidden||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,textarea,select'))return;const focused=e.target.closest('.game');if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){if(e.target.closest('button,a')&&!focused)return;e.preventDefault();moveSelection(['ArrowDown','ArrowRight'].includes(e.key)?1:-1);if(focused)$('#game-menu [aria-pressed=true]')?.focus()}if(e.key==='Enter'&&(focused||e.target===document.body)){e.preventDefault();window.jamPlay?.()}});
window.jam={selectedGame:()=>visible().length?game():null,filesFor,openImport,refreshFiles:refresh};choose(selected);
openDB().then(async value=>{db=value;db.onversionchange=()=>{db.close();db=null;toast('Storage changed in another tab. Reload this page.')};$('#storage-state').textContent='LOCAL STORAGE / BEST EFFORT';try{const calm=await tx('settings','readonly',s=>s.get('reduceMotion'));$('#motion').checked=!!calm;motion.setPreference(!!calm);await refresh()}catch(e){toast(e.message)}}).catch(()=>{$('#storage-message').textContent='Browser storage is unavailable. Allow site storage to import games. Hosted ports can still be opened.';$('#storage-state').textContent='LOCAL STORAGE / UNAVAILABLE'});
await import('./launcher.mjs?v=32');
