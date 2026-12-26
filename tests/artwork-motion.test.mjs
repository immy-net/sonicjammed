import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {sniffImage,validateArtwork,createArtworkRepository,publishedArtwork,ARTWORK_KEY} from '../artwork-store.mjs';
import {createArtworkView} from '../artwork.mjs';
import {createMotion} from '../motion.mjs';
import {GAME_BY_ID} from '../collection.mjs';
const png=new Uint8Array([137,80,78,71,13,10,26,10]);
test('artwork accepts the declared raster formats by bytes and rejects renamed non-images',()=>{
 assert.equal(sniffImage(png),'image/png');assert.equal(sniffImage(new Uint8Array([255,216,255])),'image/jpeg');
 assert.equal(sniffImage(new TextEncoder().encode('RIFF0000WEBP')),'image/webp');assert.equal(sniffImage(new TextEncoder().encode('0000ftypavif')),'image/avif');
 assert.throws(()=>sniffImage(new TextEncoder().encode('<svg>not a raster</svg>')),/PNG/);
});
test('image validation preserves the upload and releases temporary URLs on success and decode error',async()=>{
 const file=new Blob([png]),released=[];file.name='cover.png';
 const result=await validateArtwork(file,{makeURL:()=> 'blob:test',revoke:url=>released.push(url),decode:async()=>({width:800,height:1200})});
 assert.equal(result.name,'cover.png');assert.equal(result.blob.type,'image/png');assert.deepEqual(new Uint8Array(await result.blob.arrayBuffer()),png);assert.deepEqual(released,['blob:test']);
 await assert.rejects(validateArtwork(file,{makeURL:()=> 'blob:bad',revoke:url=>released.push(url),decode:async()=>{throw Error('decode failed')}}),/decode failed/);assert.equal(released.at(-1),'blob:bad');
 await assert.rejects(validateArtwork({size:11*1024*1024}),/10 MB/);
});
test('artwork records use a separate settings key and stay available after repository reload',async()=>{
 const store=new Map([['reduceMotion',true],['rom-dat-v1:gba',['metadata']]]),read=async key=>store.get(key),write=async(key,value)=>store.set(key,value);
 const first=createArtworkRepository({read,write}),record={blob:new Blob([png]),name:'one.png',fit:'contain'};
 await first.save('s1',record);assert.equal(store.get(ARTWORK_KEY+'s1'),record);assert.equal(store.get('reduceMotion'),true);
 const second=createArtworkRepository({read,write});assert.equal(await second.load('s1'),record);await second.clear('s1');assert.equal(await second.load('s1'),null);assert.deepEqual(store.get('rom-dat-v1:gba'),['metadata']);
});
test('published artwork respects project paths and fit settings',()=>{
 const base='https://jam.example/project/';assert.equal(publishedArtwork({s1:'./artwork/sonic-1.png'},'s1',base).src,'https://jam.example/project/artwork/sonic-1.png');
 assert.equal(publishedArtwork({s1:{src:'./artwork/one.webp',fit:'cover'}},'s1',base).fit,'cover');
 for(const value of ['https://other.example/one.png','./artwork/../one.png','./data/one.png','./artwork/music.ogg'])assert.equal(publishedArtwork({s1:value},'s1',base),null);
});
class Node{
 constructor(){this.children=[];this.style={values:{},setProperty(k,v){this.values[k]=v}};this.attributes={};this.className='';this.classList={add:name=>this.className+=' '+name}}
 append(...items){this.children.push(...items)}setAttribute(k,v){this.attributes[k]=v}remove(){this.removed=true}
}
test('late image decodes cannot replace newer game artwork; owned URLs are released',async()=>{
 const before=globalThis.document;globalThis.document={createElement:()=>new Node()};
 try{
  const stage=new Node(),pending=new Map(),released=[];let serial=0;
  const view=createArtworkView({stage,motion:{animate(){},reduced:()=>true},makeURL:()=> 'blob:'+ ++serial,revoke:url=>released.push(url),decode:url=>new Promise(resolve=>pending.set(url,resolve)),schedule:()=>1,cancel(){}});
  const first=view.show(GAME_BY_ID.s1,{blob:new Blob([png])}),second=view.show(GAME_BY_ID.s2,{blob:new Blob([png])});
  pending.get('blob:2')({image:new Node(),width:300,height:400});await second;
  pending.get('blob:1')({image:new Node(),width:300,height:400});await first;
  assert.deepEqual(released,['blob:1']);assert.equal(stage.children.length,1);const card=stage.children[0].children[1];assert.equal(card.children[0].alt,'Sonic 2 (2013) artwork');view.dispose();assert.deepEqual(released,['blob:1','blob:2']);
 }finally{globalThis.document=before}
});
test('artwork transitions retain at most the current and outgoing layers',async()=>{
 const before=globalThis.document;globalThis.document={createElement:()=>new Node()};
 try{
  const stage=new Node(),released=[];let count=0;
  const view=createArtworkView({stage,motion:{animate(){},reduced:()=>false},makeURL:()=> 'blob:'+ ++count,revoke:url=>released.push(url),decode:async()=>({image:new Node()}),schedule:()=>1,cancel(){}});
  await view.show(GAME_BY_ID.s1,{blob:new Blob([png])});await view.show(GAME_BY_ID.s2,{blob:new Blob([png])});await view.show(GAME_BY_ID.cd,{blob:new Blob([png])});
  assert.equal(stage.children.filter(node=>!node.removed).length,2);assert.deepEqual(released,['blob:1']);view.dispose();assert.equal(released.length,3);
 }finally{globalThis.document=before}
});
test('system reduced motion, user preference and an active game cancel menu animation',()=>{
 const handlers=new Map(),classes=new Set(),animations=[],body={classList:{toggle:(key,value)=>value?classes.add(key):classes.delete(key),contains:key=>classes.has(key)}};
 const system={matches:false,addEventListener:(name,fn)=>handlers.set(name,fn)},events={addEventListener:(name,fn)=>handlers.set(name,fn)};
 const element={animate(){const listeners=new Map(),animation={cancel(){this.cancelled=true;listeners.get('cancel')?.()},addEventListener:(type,fn)=>listeners.set(type,fn)};animations.push(animation);return animation}};
 const motion=createMotion({body,system,events,clock:()=>1000});motion.enter(element);assert.equal(animations.length,1);motion.setPreference(true);assert.equal(animations[0].cancelled,true);motion.enter(element);assert.equal(animations.length,1);
 motion.setPreference(false);system.matches=true;handlers.get('change')();assert.equal(classes.has('calm'),true);motion.enter(element);assert.equal(animations.length,1);
 system.matches=false;handlers.get('change')();motion.enter(element);assert.equal(animations.length,2);classes.add('game-is-running');handlers.get('jam-player-state')();assert.equal(animations[1].cancelled,true);motion.enter(element);assert.equal(animations.length,2);
});
test('the page exposes per-game artwork controls without removing the existing player help',async()=>{
 const html=await readFile(new URL('../index.html',import.meta.url),'utf8');for(const id of ['art-stage','art-input','art-upload','art-fit','art-remove','art-status','feature-details','player-controls','player-help'])assert.ok(html.includes('id="'+id+'"'));
 assert.ok(html.includes('image/png,image/jpeg,image/webp,image/avif'));assert.ok(html.includes('artwork.css'));
});

test('the complete cover set maps all 39 slots to 31 intact images',async()=>{
 const {GAMES}=await import('../collection.mjs'),{createHash}=await import('node:crypto');
 const root=new URL('../',import.meta.url),manifest=JSON.parse(await readFile(new URL('artwork.json',root),'utf8')),mapping=JSON.parse(await readFile(new URL('ARTWORK-MAPPING.json',root),'utf8'));
 assert.equal(mapping.images.length,31);assert.equal(Object.keys(manifest).length,39);assert.deepEqual(mapping.remaining_game_ids,[]);
 const allIds=new Set([...Object.keys(manifest),...mapping.remaining_game_ids]);assert.deepEqual([...allIds].sort(),GAMES.map(g=>g.id).sort());
 const mapped=[];
 for(const image of mapping.images){const bytes=await readFile(new URL(image.asset,root));assert.equal(sniffImage(bytes),'image/webp');assert.equal(createHash('sha256').update(bytes).digest('hex'),image.sha256);
  for(const id of image.games){mapped.push(id);assert.equal(manifest[id].src,'./'+image.asset);assert.equal(manifest[id].fit,'contain');assert.ok(publishedArtwork(manifest,id,'https://jam.example/project/'))}
 }
 assert.equal(new Set(mapped).size,39);assert.equal(mapped.length,39);
 assert.notEqual(manifest['gg-drift'].src,manifest['gg-drift2'].src);
 for(const title of ['sonic1','sonic2','chaos','blast','spinball','meanbean'])assert.equal(manifest['sms-'+title].src,manifest['gg-'+title].src);
 for(const id of mapping.remaining_game_ids)assert.equal(manifest[id],undefined);
});
