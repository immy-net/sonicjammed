import {applyMusicOrder} from './music-order.mjs?v=1';
import {MusicQueue,shuffled,addToPlaylist,movePlaylistTrack,formatMusicTime} from './music-core.mjs?v=18';
import {readMusicPreferences,writeMusicPreferences} from './music-store.mjs?v=18';

const root=document.getElementById('music');
const $=id=>document.getElementById(id),node=(tag,text,className)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;return el};
const button=(text,action,title)=>{const el=node('button',text,'secondary');el.type='button';el.onclick=action;if(title)el.title=title;return el};
const covers={
 'Sonic Mania':'sonic-mania-plus','Sonic The Hedgehog':'sonic-1-mega-drive','Sonic The Hedgehog 2':'sonic-2-mega-drive','Sonic The Hedgehog - 8 bit':'sonic-1-8-bit','Sonic The Hedgehog 2 - 8 Bit':'sonic-2-8-bit','Sonic The Hedgehog Chaos':'sonic-chaos','Sonic CD':'sonic-cd','Sonic 3 & Knuckles':'sonic-3-and-knuckles','Sonic Advance':'sonic-advance','Sonic Advance 2':'sonic-advance-2','Sonic Advance 3':'sonic-advance-3','Sonic Battle':'sonic-battle','Sonic Labyrinth':'sonic-labyrinth','Sonic Spinball':'sonic-spinball','Sonic 3D Blast (Genesis/MD)':'sonic-3d-blast','Sonic The Hedgehog 4 Episode 1':'sonic-4-episode-1',
};
root.innerHTML=`<div class="music-heading"><div><span class="music-eyebrow">SONIC JAMMED · MUSIC LIBRARY</span><h1>Your series. Your soundtrack.</h1><p id="music-summary">Loading the track catalogue…</p></div></div><div class="music-layout"><aside class="music-sidebar"><h2>Browse</h2><details id="music-favorites" open><summary class="music-library-button">♥ Favorites <span id="music-favorite-count"></span></summary><div id="music-favorite-albums" aria-label="Favorite soundtracks"></div></details><button id="music-all" class="music-library-button">All games</button><div id="music-albums" tabindex="0" role="region" aria-label="Soundtracks by release date"></div><h2>Custom soundtracks</h2><form id="music-playlist-form"><input id="music-playlist-name" maxlength="80" placeholder="Name a soundtrack" aria-label="New soundtrack name" required><button type="submit" class="secondary" aria-label="Create soundtrack">＋</button></form><div id="music-playlists"></div><p class="music-sidebar-note">Tracks stream from <a href="https://sonichq.net" target="_blank" rel="noopener">SonicHQ</a>. Custom soundtracks stay in this browser.</p></aside><section class="music-browser"><div class="music-hero"><div id="music-cover" class="music-cover"></div><div><span id="music-kind" class="music-eyebrow">THE COLLECTION</span><div class="music-title-line"><h2 id="music-title">All games</h2><button id="music-favorite" class="secondary" type="button" aria-label="Favorite this soundtrack" aria-pressed="false" hidden>♡</button></div><p id="music-count"></p></div></div><div class="music-toolbar"><button id="music-play-view">PLAY ALL</button><button id="music-shuffle-view" class="secondary">SHUFFLE GAME</button><button id="music-shuffle-all" class="secondary">SHUFFLE SERIES</button><button id="music-export" class="secondary" hidden>EXPORT DATA</button><button id="music-export-m3u" class="secondary" hidden>EXPORT PLAYLIST</button><button id="music-rename" class="secondary" hidden>RENAME</button><button id="music-delete-playlist" class="secondary" hidden>DELETE SOUNDTRACK</button></div><label class="music-search"><span>Find a track</span><input id="music-search" type="search" placeholder="Track, artist or game…"></label><p id="music-message" role="status" aria-live="polite"></p><div id="music-track-scroll" tabindex="0" role="region" aria-label="Tracks"><div id="music-tracks" class="music-track-list"></div><button id="music-more" class="secondary" hidden>SHOW MORE</button></div><details class="music-queue"><summary id="music-queue-title">Up next · 0 tracks</summary><div id="music-queue"></div></details><label class="music-mute-option"><input id="music-mute-game" type="checkbox"> Mute supported game audio while music plays</label><p class="music-help">Hosted games use their own audio settings. Music keeps playing while you browse or launch a game.</p></section></div><dialog id="music-add-dialog"><div class="dialog-top"><h2>Add to soundtrack</h2><button id="music-add-close" class="close" aria-label="Close soundtrack picker">×</button></div><div class="dialog-content"><p id="music-add-title"></p><select id="music-add-playlist" aria-label="Choose a soundtrack"></select><button id="music-add-confirm">ADD TRACK</button><p>Create a soundtrack in the sidebar first.</p></div></dialog>`;

const dock=node('section',undefined,'music-dock');dock.id='music-dock';dock.hidden=true;dock.setAttribute('aria-label','Music player');
dock.innerHTML=`<div class="music-dock-info"><span class="music-eyebrow">NOW PLAYING</span><strong id="music-now-title"></strong><span id="music-now-artist"></span></div><div class="music-transport"><button id="music-previous" class="secondary" aria-label="Previous track">⏮</button><button id="music-toggle" aria-label="Play music">▶</button><button id="music-next" class="secondary" aria-label="Next track">⏭</button><button id="music-stop" class="secondary" aria-label="Stop music">■</button><button id="music-repeat" class="secondary" aria-label="Repeat off" aria-pressed="false" title="Repeat off">↻</button></div><div class="music-progress"><input id="music-seek" type="range" min="0" max="100" value="0" step="0.1" aria-label="Seek in track"><span id="music-time">0:00 / 0:00</span></div><label class="music-volume">Volume<input id="music-volume" type="range" min="0" max="1" value="0.7" step="0.01" aria-label="Music volume"></label>`;
document.body.append(dock);
const audio=document.createElement('audio');audio.preload='metadata';
let catalogue={albums:[],tracks:[]},tracks=new Map(),preferences={playlists:[],favorites:[],volume:.7,muteGames:false,repeat:'off'},album='all',playlist=null,query='',limit=80,current=null,addTarget=null,saveTimer=null;
const queue=new MusicQueue();
const trackScroller=$('music-track-scroll');
const trackRows=[];
let renderedRows=[];
let overlayDock=null;
const albumName=id=>catalogue.albums.find(item=>item.id===id)?.title||'Unknown game';
const message=text=>{$('music-message').textContent=text};
const muteChanged=()=>window.dispatchEvent(new CustomEvent('jam-game-mute-request'));
window.jamMusic={wantsGameMute:()=>preferences.muteGames&&!audio.paused,setGameMutePreference(value){preferences.muteGames=!!value;$('music-mute-game').checked=preferences.muteGames;save();muteChanged()},inspect:()=>({track:current,playing:!audio.paused,queue:[...queue.ids],muteGames:preferences.muteGames})};
function save(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>void writeMusicPreferences(preferences).catch(error=>message('Could not save your soundtrack: '+error.message)),180)}
function allTracks(){return [...tracks.values()]}
function viewTracks(){const ids=playlist?preferences.playlists.find(item=>item.id===playlist)?.tracks||[]:null;let rows=ids?ids.map(id=>tracks.get(id)).filter(Boolean):allTracks().filter(track=>album==='all'||track.album===album);if(query){const text=query.toLowerCase();rows=rows.filter(track=>(track.title+' '+track.artist+' '+albumName(track.album)).toLowerCase().includes(text))}return rows}
function displayDock(){
 dock.hidden=!current;
 document.body.classList.toggle('music-docked',!!current);
 const player=$('player');
 const target=overlayDock||(document.body.classList.contains('game-is-running')?player:document.body);
 if(dock.parentElement===target)return;
 if(target===player)player.insertBefore(dock,$('player-controls'));
 else target.append(dock);
}
window.addEventListener('jam-music-overlay',event=>{
 overlayDock=event.detail||null;
 displayDock();
});
function updatePlayer(){audio.loop=preferences.repeat==='one';const repeat=preferences.repeat==='one'?'REPEAT ONE':preferences.repeat==='all'?'REPEAT QUEUE':'REPEAT OFF';$('music-repeat').textContent=preferences.repeat==='one'?'↻1':'↻';$('music-repeat').setAttribute('aria-label',repeat);$('music-repeat').setAttribute('aria-pressed',String(preferences.repeat!=='off'));$('music-repeat').title=repeat;const track=tracks.get(current);$('music-now-title').textContent=track?.title||'';dock.style?.setProperty('--now-art',track?.art?'url("'+encodeURI(track.art)+'")':'none');$('music-now-artist').textContent=track?track.artist+' · '+albumName(track.album):'';$('music-toggle').textContent=audio.paused?'▶':'Ⅱ';$('music-toggle').setAttribute('aria-label',audio.paused?'Play music':'Pause music');$('music-previous').disabled=queue.index<=0&&audio.currentTime<=3;$('music-next').disabled=queue.index+1>=queue.ids.length&&preferences.repeat!=='all';displayDock();muteChanged()}
function releaseSource(){audio.pause();audio.removeAttribute('src');audio.load()}
async function playCurrent(){if(!current)return;try{await audio.play();updatePlayer()}catch(error){message(error.name==='NotAllowedError'?'Press Play in the music bar to start audio.':'That track could not be played. Check your connection or try another.');updatePlayer()}}
function playTrack(id){const track=tracks.get(id);if(!track)return;if(current===id&&audio.src){void playCurrent();return}releaseSource();current=id;audio.src=encodeURI(track.mp3).replace(/#/g,'%23').replace(/\?/g,'%3F');updatePlayer();void playCurrent();renderQueue();updateTrackHighlight()}
function playRows(rows,shuffle=false,start){let ids=rows.map(track=>track.id);if(!ids.length)return;if(shuffle)ids=shuffled(ids);queue.load(ids,start);playTrack(queue.current)}
function chooseAlbum(id){album=id;playlist=null;query='';limit=80;trackScroller.scrollTop=0;$('music-search').value='';render()}
function choosePlaylist(id){playlist=id;query='';limit=80;trackScroller.scrollTop=0;$('music-search').value='';render()}
function albumButton(item,count){
 const el=button(item.title,()=>chooseAlbum(item.id));
 el.className='music-album-button';
 el.setAttribute('aria-pressed',String(!playlist&&album===item.id));
 el.append(node('span',String(count)));
 return el;
}
function updateFavoriteButton(){
 const button=$('music-favorite');
 const favorite=preferences.favorites.includes(album);
 button.hidden=!!playlist||album==='all';
 button.textContent=favorite?'♥':'♡';
 button.setAttribute('aria-pressed',String(favorite));
 button.setAttribute('aria-label',favorite?'Remove from favorites':'Add to favorites');
 button.title=favorite?'Remove from favorites':'Add to favorites';
}
function renderFavorites(){
 const list=$('music-favorite-albums');
 const scroll=list.scrollTop;
 const favorites=catalogue.albums.filter(item=>preferences.favorites.includes(item.id));
 list.replaceChildren();
 $('music-favorite-count').textContent=String(favorites.length);
 for(const item of favorites)list.append(albumButton(item,albumCounts.get(item.id)||0));
 if(!favorites.length)list.append(node('p','Heart a soundtrack to pin it here.','music-favorites-empty'));
 list.scrollTop=scroll;
 updateFavoriteButton();
}
const albumCounts=new Map();
function renderSidebar(){
 const list=$('music-albums');const scroll=list.scrollTop;list.replaceChildren();const albums=catalogue.albums;
 let mediaHeading=false;
 for(const item of albums){
  if(item.media&&!mediaHeading){list.append(node('p','TV & animation','music-album-group'));mediaHeading=true}
  list.append(albumButton(item,albumCounts.get(item.id)||0));
 }
 renderFavorites();
 list.scrollTop=scroll;
 $('music-all').setAttribute('aria-pressed',String(album==='all'&&!playlist));const playlists=$('music-playlists');playlists.replaceChildren();
 for(const item of preferences.playlists){const el=button(item.name,()=>choosePlaylist(item.id));el.className='music-album-button';el.setAttribute('aria-pressed',String(item.id===playlist));el.append(node('span',String(item.tracks.length)));playlists.append(el)}
}
function openAdd(track){addTarget=track.id;$('music-add-title').textContent=track.title;const select=$('music-add-playlist');select.replaceChildren();for(const item of preferences.playlists){const option=node('option',item.name);option.value=item.id;select.append(option)}$('music-add-confirm').disabled=!preferences.playlists.length;$('music-add-dialog').showModal()}
function updateTrackHighlight(){
 for(const [id,row] of trackRows)row.classList.toggle('is-playing',id===current&&!audio.paused);
}
function renderTracks(append=false){
 const list=$('music-tracks');
 if(!append){list.replaceChildren();trackRows.length=0;renderedRows=viewTracks()}
 const rows=renderedRows,first=append?trackRows.length:0;
 for(let index=first;index<Math.min(limit,rows.length);index++){
  const track=rows[index];
  const row=node('div',undefined,'music-track');row.classList.toggle('is-playing',track.id===current&&!audio.paused);row.append(node('span',String(index+1).padStart(2,'0'),'music-track-number'));
  const text=node('div',undefined,'music-track-text');if(track.art){const thumb=node('img',undefined,'music-track-art');thumb.src=track.art;thumb.alt='';thumb.loading='lazy';text.append(thumb)}const title=button(track.title,()=>playRows(rows,false,track.id));title.className='music-track-title';text.append(title,node('span',track.artist+(album==='all'&&!playlist?' · '+albumName(track.album):'')));row.append(text,node('span',track.length||'—','music-track-length'));
  const actions=node('div',undefined,'music-track-actions');actions.append(button('▶',()=>playRows(rows,false,track.id),'Play track'),button('+',()=>openAdd(track),'Add to a custom soundtrack'));
  actions.append(button('＋Q',()=>{queue.append(track.id);renderQueue();message('Added to queue.')},'Add to queue'));
  actions.append(button('⇩',()=>exportM3U(track.title,[track]),'Export this track as a playlist file'));
  if(playlist){actions.append(button('↑',()=>reorderTrack(track.id,-1),'Move up'),button('↓',()=>reorderTrack(track.id,1),'Move down'),button('×',()=>{const p=preferences.playlists.find(item=>item.id===playlist);p.tracks=p.tracks.filter(id=>id!==track.id);save();render()},'Remove from this soundtrack'))}
  row.append(actions);list.append(row);trackRows.push([track.id,row]);
 }
 if(!rows.length)list.append(node('p','No tracks match this view.','music-empty'));
 $('music-more').hidden=rows.length<=limit;$('music-more').textContent='SHOW MORE · '+Math.min(limit,rows.length)+' / '+rows.length;
}
function reorderTrack(id,direction){const index=preferences.playlists.findIndex(item=>item.id===playlist),item=preferences.playlists[index];preferences.playlists[index]=movePlaylistTrack(item,item.tracks.indexOf(id),direction);save();renderTracks()}
function renderQueue(){const list=$('music-queue');list.replaceChildren();$('music-queue-title').textContent='Queue · '+queue.ids.length+' tracks';
 for(let index=Math.max(0,queue.index);index<Math.min(queue.ids.length,Math.max(0,queue.index)+80);index++){const track=tracks.get(queue.ids[index]);if(!track)continue;const row=node('div',undefined,'music-queue-row');const choose=button((index===queue.index&&current===track.id?'NOW · ':'')+track.title,()=>{queue.index=index;playTrack(track.id)});choose.className='music-queue-track secondary';row.append(choose);const up=button('↑',()=>{queue.move(index,index-1);renderQueue()},'Move earlier'),down=button('↓',()=>{queue.move(index,index+1);renderQueue()},'Move later');up.disabled=index<=queue.index;down.disabled=index===queue.ids.length-1;row.append(up,down);list.append(row)}
}
function render(){
 renderSidebar();const selected=preferences.playlists.find(item=>item.id===playlist),title=selected?.name||(album==='all'?'All games':albumName(album));$('music-title').textContent=title;const entry=catalogue.albums.find(item=>item.id===album);$('music-kind').textContent=selected?'CUSTOM SOUNDTRACK':album==='all'?'THE COLLECTION':(entry?.media?'TV & ANIMATION':'GAME SOUNDTRACK')+(entry?.year?' · '+entry.year:'');
 const rows=viewTracks();$('music-count').textContent=rows.length+' tracks';$('music-summary').textContent=catalogue.albums.length+' soundtracks · '+catalogue.tracks.length.toLocaleString()+' tracks';
 const cover=$('music-cover');cover.replaceChildren();const file=covers[title],art=!selected&&album!=='all'&&rows.find(track=>track.art)?.art;if(art||file){const image=node('img');image.src=art||'./artwork/'+file+'.webp';image.alt=title;cover.append(image)}else{cover.append(node('span',selected?'≋':'♪'),node('small',selected?'YOUR MIX':'SONIC JAMMED'))}
 $('music-export').hidden=!selected;$('music-export-m3u').hidden=!selected;$('music-rename').hidden=!selected;$('music-delete-playlist').hidden=!selected;$('music-shuffle-view').textContent=selected?'SHUFFLE SOUNDTRACK':album==='all'?'SHUFFLE VIEW':'SHUFFLE GAME';renderTracks();renderQueue();updatePlayer();
}
$('music-all').onclick=()=>chooseAlbum('all');
$('music-favorite').onclick=()=>{
 if(playlist||album==='all'||!catalogue.albums.some(item=>item.id===album))return;
 if(preferences.favorites.includes(album)){
  preferences.favorites=preferences.favorites.filter(id=>id!==album);
 }else{
  preferences.favorites.push(album);
  $('music-favorites').open=true;
 }
 save();
 renderFavorites();
};
$('music-search').oninput=event=>{query=event.target.value;limit=80;trackScroller.scrollTop=0;renderTracks()};
function showMoreTracks(){
 if(limit>=renderedRows.length)return;
 limit+=80;
 renderTracks(true);
}
$('music-more').onclick=showMoreTracks;
trackScroller.addEventListener('scroll',()=>{
 if(trackScroller.scrollHeight-trackScroller.scrollTop-trackScroller.clientHeight<160)showMoreTracks();
});
$('music-play-view').onclick=()=>playRows(viewTracks());$('music-shuffle-view').onclick=()=>playRows(viewTracks(),true);$('music-shuffle-all').onclick=()=>playRows(allTracks(),true);
$('music-playlist-form').onsubmit=event=>{event.preventDefault();const name=$('music-playlist-name').value.trim();if(!name)return;const item={id:'playlist-'+crypto.randomUUID(),name,tracks:[]};preferences.playlists.push(item);$('music-playlist-name').value='';save();choosePlaylist(item.id)};
$('music-add-close').onclick=()=>$('music-add-dialog').close();$('music-add-confirm').onclick=()=>{const index=preferences.playlists.findIndex(item=>item.id===$('music-add-playlist').value);if(index<0)return;preferences.playlists[index]=addToPlaylist(preferences.playlists[index],[addTarget]);save();$('music-add-dialog').close();render();message('Added to your soundtrack.')};
$('music-rename').onclick=()=>{const item=preferences.playlists.find(p=>p.id===playlist);if(!item)return;const value=prompt('Soundtrack name',item.name);if(value?.trim()){item.name=value.trim().slice(0,80);save();render()}};
$('music-delete-playlist').onclick=()=>{const item=preferences.playlists.find(p=>p.id===playlist);if(!item||!confirm('Delete the soundtrack “'+item.name+'”? The tracks stay in the library.'))return;preferences.playlists=preferences.playlists.filter(p=>p.id!==playlist);save();chooseAlbum('all')};
$('music-export').onclick=()=>{const item=preferences.playlists.find(p=>p.id===playlist);if(!item)return;const blob=new Blob([JSON.stringify({format:'sonic-jammed-soundtrack-v1',name:item.name,tracks:item.tracks.map(id=>tracks.get(id)).filter(Boolean)},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download=item.name.replace(/[^a-z0-9_-]+/gi,'-')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)};
$('music-toggle').onclick=()=>{if(!current&&queue.current){playTrack(queue.current);return}if(audio.paused)void playCurrent();else audio.pause()};
$('music-previous').onclick=()=>{if(audio.currentTime>3)audio.currentTime=0;else{const id=queue.previous();if(id)playTrack(id)}};$('music-next').onclick=()=>{const id=queue.next(preferences.repeat==='all');if(id)playTrack(id)};
$('music-repeat').onclick=()=>{preferences.repeat=preferences.repeat==='off'?'all':preferences.repeat==='all'?'one':'off';save();updatePlayer();message(preferences.repeat==='one'?'Repeat one track.':preferences.repeat==='all'?'Repeat the queue.':'Repeat off.')};
$('music-stop').onclick=()=>{releaseSource();current=null;updatePlayer()};
$('music-seek').oninput=event=>{if(Number.isFinite(audio.duration))audio.currentTime=Math.max(0,Math.min(audio.duration,Number(event.target.value)))};
$('music-volume').oninput=event=>{audio.volume=Number(event.target.value);preferences.volume=audio.volume;save()};$('music-mute-game').onchange=event=>{preferences.muteGames=event.target.checked;save();muteChanged()};
audio.addEventListener('play',()=>{updatePlayer();updateTrackHighlight()});audio.addEventListener('pause',()=>{updatePlayer();updateTrackHighlight()});audio.addEventListener('ended',()=>{const id=queue.ended(preferences.repeat);if(id){if(id===current)audio.currentTime=0;playTrack(id)}else updatePlayer()});
audio.addEventListener('error',()=>message('This track could not load. Check your connection or try another.'));
audio.addEventListener('timeupdate',()=>{$('music-time').textContent=formatMusicTime(audio.currentTime)+' / '+formatMusicTime(audio.duration);$('music-seek').max=Number.isFinite(audio.duration)?String(audio.duration):'100';$('music-seek').value=String(audio.currentTime);$('music-previous').disabled=queue.index<=0&&audio.currentTime<=3});
// Game id → soundtrack title. Games without a soundtrack in the catalogue are left out.
const gameAlbums={'nds-rush':'Sonic Rush','nds-rush-adventure':'Sonic Rush Adventure','nds-colors':'Sonic Colors',cd:'Sonic CD',mania:'Sonic Mania',s4:'Sonic The Hedgehog 4 Episode 1','md-sonic1':'Sonic The Hedgehog','md-sonic2':'Sonic The Hedgehog 2','md-sonic3k':'Sonic 3 & Knuckles',s3:'Sonic 3 & Knuckles','md-sonic3':'Sonic 3 & Knuckles','md-knuckles':'Sonic 3 & Knuckles',s1:'Sonic The Hedgehog',s2:'Sonic The Hedgehog 2','md-3d':'Sonic 3D Blast (Genesis/MD)','md-spinball':'Sonic Spinball','sms-spinball':'Sonic Spinball','gg-spinball':'Sonic Spinball','sms-sonic1':'Sonic The Hedgehog - 8 bit','gg-sonic1':'Sonic The Hedgehog - 8 bit','sms-sonic2':'Sonic The Hedgehog 2 - 8 Bit','gg-sonic2':'Sonic The Hedgehog 2 - 8 Bit','sms-chaos':'Sonic The Hedgehog Chaos','gg-chaos':'Sonic The Hedgehog Chaos','gg-labyrinth':'Sonic Labyrinth','gba-advance':'Sonic Advance','gba-advance2':'Sonic Advance 2','gba-advance3':'Sonic Advance 3','gba-battle':'Sonic Battle'};
const albumFor=title=>catalogue.albums.find(item=>item.title===title);
const showPage=page=>document.querySelector?.('nav button[data-page="'+page+'"]')?.click();
const ostButton=button('♪ LISTEN TO SOUNDTRACK',()=>{const item=albumFor(gameAlbums[ostButton.dataset.game]);if(item){chooseAlbum(item.id);showPage('music')}});
ostButton.id='game-ost';ostButton.hidden=true;document.getElementById('game-subtitle')?.after?.(ostButton);
function updateOst(){const id=document.getElementById('files-game')?.value;ostButton.dataset&&(ostButton.dataset.game=id);ostButton.hidden=!albumFor(gameAlbums[id])}
window.addEventListener('jam-selection',updateOst);
function openNowPlayingGame(){const track=tracks.get(current);if(!track||document.body.classList.contains('game-is-running'))return;const title=albumName(track.album),id=Object.keys(gameAlbums).find(key=>gameAlbums[key]===title),select=document.getElementById('files-game');if(id&&select){select.value=id;select.dispatchEvent(new Event('change'));showPage('collection')}else{chooseAlbum(track.album);showPage('music')}}
const nowGame=$('music-now-artist');nowGame.tabIndex=0;nowGame.title='Go to this game';nowGame.setAttribute('role','button');nowGame.onclick=openNowPlayingGame;nowGame.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();openNowPlayingGame()}};
function saveFile(name,text,type){const url=URL.createObjectURL(new Blob([text],{type})),a=node('a');a.href=url;a.download=name.replace(/[^a-z0-9_.-]+/gi,'-');a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
// M3U playlists open in VLC and similar players, and stream from the same links.
function exportM3U(name,rows){saveFile(name+'.m3u8','#EXTM3U\n'+rows.map(t=>{const [m,sec]=String(t.length||'').split(':');return '#EXTINF:'+(sec?Number(m)*60+Number(sec):-1)+','+t.artist+' - '+t.title+'\n'+encodeURI(t.mp3).replace(/#/g,'%23').replace(/\?/g,'%3F')}).join('\n')+'\n','audio/x-mpegurl')}
$('music-export-m3u').onclick=()=>{const item=preferences.playlists.find(p=>p.id===playlist);if(item)exportM3U(item.name,item.tracks.map(id=>tracks.get(id)).filter(Boolean))};
window.addEventListener('jam-player-state',displayDock);window.addEventListener('pagehide',()=>{releaseSource();clearTimeout(saveTimer)});
try{
 const response=await fetch('./music-catalogue.json?v=20');if(!response.ok)throw Error('Music catalogue could not load. Upload music-catalogue.json.');catalogue=applyMusicOrder(await response.json());tracks=new Map(catalogue.tracks.map(track=>[track.id,track]));
 for(const track of catalogue.tracks)albumCounts.set(track.album,(albumCounts.get(track.album)||0)+1);
 try{const saved=await readMusicPreferences();if(saved){preferences={...preferences,...saved,playlists:Array.isArray(saved.playlists)?saved.playlists:[],favorites:Array.isArray(saved.favorites)?[...new Set(saved.favorites.filter(id=>typeof id==='string'))]:[]}}}catch(error){message('Saved soundtracks are unavailable: '+error.message)}
 if(!['off','all','one'].includes(preferences.repeat))preferences.repeat='off';audio.volume=Math.max(0,Math.min(1,Number(preferences.volume)||0));$('music-volume').value=String(audio.volume);$('music-mute-game').checked=!!preferences.muteGames;render();updateOst();
}catch(error){message(error.message);$('music-summary').textContent='Music library unavailable.'}
