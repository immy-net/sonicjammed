import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {MusicQueue,shuffled,matchLocalMusic,addToPlaylist,movePlaylistTrack,formatMusicTime} from '../music-core.mjs';
import {applyMusicOrder} from '../music-order.mjs';

test('the soundtrack timeline separates distinct games and keeps track identity and disc sequence',async()=>{
 const original=JSON.parse(await readFile(new URL('../music-catalogue.json',import.meta.url),'utf8'));
 const ordered=applyMusicOrder(original);
 assert.equal(ordered.albums.length,original.albums.length+1);
 const games=ordered.albums.filter(album=>!album.media);
 assert.deepEqual(games.map(album=>album.year),games.map(album=>album.year).sort((a,b)=>a-b));
 assert.equal(games[0].title,'Sonic The Hedgehog');
 assert.equal(games.at(-1).title,'Team Sonic Racing');
 assert.equal(ordered.albums[games.length].media,true);
 const ids=title=>ordered.tracks.filter(track=>track.album===ordered.albums.find(album=>album.title===title).id).map(track=>track.id);
 assert.deepEqual(ids('Sonic The Hedgehog').slice(0,3),['28679','28676','28680']);
 assert.equal(ids('Sonic The Hedgehog').length,24);
 assert.equal(ids('Sonic The Hedgehog (2006)').length,82);
 assert.deepEqual(ids('Sonic Unleashed').slice(0,3),['28335','28394','28340']);
 assert.equal(ids('Sonic Unleashed')[31],'28355');
 assert.deepEqual(ids('Sonic Rush Adventure').slice(0,2),['29371','29382']);
 const originalById=new Map(original.tracks.map(track=>[track.id,track]));
 assert.equal(ordered.tracks.length,original.tracks.length);
 assert.equal(new Set(ordered.tracks.map(track=>track.id)).size,original.tracks.length);
 for(const track of ordered.tracks){
  const source=originalById.get(track.id);
  assert.deepEqual(track,{...source,album:track.album});
 }
});

test('the supplied catalogue is grouped into 46 soundtracks and contains metadata with a hosted audio source each',async()=>{
 const data=JSON.parse(await readFile(new URL('../music-catalogue.json',import.meta.url),'utf8'));assert.equal(data.albums.length,46);assert.equal(data.tracks.length,2071);assert.equal(new Set(data.tracks.map(row=>row.id)).size,2071);
 const albums=new Set(data.albums.map(row=>row.id));for(const row of data.tracks){assert.ok(albums.has(row.album));assert.ok(row.title);assert.deepEqual(Object.keys(row).sort(),['album','art','artist','id','length','mp3','title']);assert.ok(row.mp3.startsWith('https://'));assert.ok(!row.title.includes('&amp;'))}
 assert.ok(data.albums.some(row=>row.title==='Sonic 3 & Knuckles'));
});
test('local audio matching respects the selected game and refuses ambiguous track titles',()=>{
 const tracks=[{id:'100',album:'s1',title:'01 - Green Hill Zone'},{id:'200',album:'s2',title:'Green Hill Zone'},{id:'300',album:'s1',title:'Ending'}];
 assert.equal(matchLocalMusic({name:'Green Hill Zone.mp3'},tracks,'s1'),tracks[0]);assert.equal(matchLocalMusic({name:'Green Hill Zone.mp3'},tracks),null);assert.equal(matchLocalMusic({name:'100 - Whatever.mp3'},tracks),tracks[0]);assert.equal(matchLocalMusic({name:'Unknown.mp3'},tracks),null);
});
test('shuffle preserves every item once and does not change the supplied track order',()=>{
 const source=['a','b','c','d'],result=shuffled(source,()=>0);assert.deepEqual(source,['a','b','c','d']);assert.deepEqual([...result].sort(),source);assert.notDeepEqual(result,source);
});
test('queue repeat modes stop, wrap or replay the current track with no accidental queue advance',()=>{
 const queue=new MusicQueue();assert.equal(queue.ended('all'),null);queue.load(['a','b'],'a');assert.equal(queue.ended('one'),'a');assert.equal(queue.index,0);assert.equal(queue.ended('off'),'b');assert.equal(queue.ended('off'),null);assert.equal(queue.ended('all'),'a');assert.equal(queue.next(),'b');assert.equal(queue.next(true),'a');
});
test('queue and playlist reordering preserve the playing track and avoid duplicate playlist entries',()=>{
 const queue=new MusicQueue();queue.load(['a','b','c','d'],'b');queue.move(0,3);assert.equal(queue.current,'b');queue.move(queue.index,2);assert.equal(queue.current,'b');assert.equal(queue.index,2);
 const original={id:'one',name:'Mix',tracks:['a','b']},added=addToPlaylist(original,['b','c']);assert.deepEqual(original.tracks,['a','b']);assert.deepEqual(added.tracks,['a','b','c']);assert.deepEqual(movePlaylistTrack(added,2,-1).tracks,['a','c','b']);assert.equal(formatMusicTime(125.9),'2:05');assert.equal(formatMusicTime(NaN),'0:00');
});
test('game mute routes owned realtime output through a gain without pausing its clock, and restores media mute state',async()=>{
 const source=await readFile(new URL('../game-audio-mute.js',import.meta.url),'utf8'),connections=[],messages=[],handlers=new Map(),elements=[];
 class AudioNode{constructor(context){this.context=context}connect(destination){connections.push([this,destination]);return destination}disconnect(...args){connections.push(['disconnect',this,...args])}}
 class Media{constructor(){this.muted=false;this.paused=true}play(){this.paused=false;return Promise.resolve()}}
 const parent={postMessage:message=>messages.push(message)},sandbox={window:null,AudioNode,HTMLMediaElement:Media,parent,location:{origin:'https://jam.example'},document:{querySelectorAll:()=>elements,documentElement:{}},addEventListener:(type,fn)=>handlers.set(type,fn)};sandbox.window=sandbox;vm.runInNewContext(source,sandbox);
 let suspends=0;const context={destination:{},suspend(){suspends++},createGain(){const gain=new AudioNode(this);gain.gain={value:1};return gain}},node=new AudioNode(context);node.connect(context.destination);const gain=connections[0][0];assert.equal(connections[1][1],gain);assert.equal(gain.gain.value,1);
 const initiallyMuted=new Media();initiallyMuted.muted=true;const normal=new Media();elements.push(initiallyMuted,normal);sandbox.JamGameMute.set(true);assert.equal(gain.gain.value,0);assert.equal(normal.muted,true);assert.equal(suspends,0);
 const detached=new Media();await detached.play();assert.equal(detached.muted,true);sandbox.JamGameMute.set(false);assert.equal(gain.gain.value,1);assert.equal(normal.muted,false);assert.equal(initiallyMuted.muted,true);assert.equal(detached.muted,false);
 handlers.get('message')({source:{},origin:'https://jam.example',data:{type:'jam-game-mute',muted:true}});assert.equal(gain.gain.value,1);handlers.get('message')({source:parent,origin:'https://wrong.example',data:{type:'jam-game-mute',muted:true}});assert.equal(gain.gain.value,1);
 const offline={destination:{},startRendering(){},createGain:context.createGain},offlineNode=new AudioNode(offline);const count=connections.length;offlineNode.connect(offline.destination);assert.equal(connections.length,count+1);assert.equal(connections.at(-1)[1],offline.destination,'offline rendering is not baked silent');
});
