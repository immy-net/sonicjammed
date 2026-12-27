import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import * as core from '../music-core.mjs';
import {applyMusicOrder} from '../music-order.mjs';

async function app(saved,catalogueFixture){
 const elements=new Map(),events=new Map(),audios=[],fetches=[],urls=[],revoked=[],writes=[],timers=new Map();let sequence=0;
 class Element{
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.attributes={};this.hidden=false;this.value='';this.listeners=new Map();const classes=new Set();this.classList={add:name=>classes.add(name),remove:name=>classes.delete(name),contains:name=>classes.has(name),toggle(name,value){if(value??!classes.has(name))classes.add(name);else classes.delete(name)}}}
  append(...children){for(const child of children){child.parentElement?.removeChild(child);this.children.push(child);child.parentElement=this;if(this.tagName==='SELECT'&&!this.value)this.value=child.value}}
  removeChild(child){this.children=this.children.filter(item=>item!==child);child.parentElement=null}
  insertBefore(child,before){child.parentElement?.removeChild(child);const at=this.children.indexOf(before);this.children.splice(at<0?this.children.length:at,0,child);child.parentElement=this}
  replaceChildren(...children){for(const child of this.children)child.parentElement=null;this.children=[];this.value='';this.append(...children)}
  setAttribute(name,value){this.attributes[name]=String(value)}removeAttribute(name){delete this.attributes[name];if(name==='src')this.src=''}
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn)}emit(type){for(const fn of this.listeners.get(type)||[])fn({target:this})}
  showModal(){this.open=true}close(){this.open=false}click(){this.clicks=(this.clicks||0)+1;this.onclick?.({target:this})}focus(){}
 }
 class Audio extends Element{constructor(){super('audio');this.paused=true;this.currentTime=0;this.duration=100;this.src='';audios.push(this)}play(){this.paused=false;this.emit('play');return Promise.resolve()}pause(){if(!this.paused){this.paused=true;this.emit('pause')}}load(){this.currentTime=0}}
 const get=id=>{if(!elements.has(id))elements.set(id,new Element(id==='music-add-playlist'?'select':'div'));return elements.get(id)},body=new Element('body'),document={body,getElementById:get,createElement:tag=>tag==='audio'?new Audio():new Element(tag)};
 const tracks=[{id:'1',album:'a',title:'One',artist:'Artist',length:'1:40',mp3:'https://example.test/a b.mp3'},{id:'2',album:'a',title:'Two',artist:'Artist',length:'1:40',mp3:'https://example.test/a b.mp3'},{id:'3',album:'b',title:'Three',artist:'Artist',length:'1:40',mp3:'https://example.test/a b.mp3'},{id:'4',album:'a',title:'Missing',artist:'Artist',length:'1:40',mp3:'https://example.test/a b.mp3'}],catalogue={albums:[{id:'a',title:'Game A'},{id:'b',title:'Game B'}],tracks};
 const records=tracks.slice(0,3).map(track=>({id:track.id,metadata:track,blob:new Blob(['local fixture'])}));
 const sandbox={document,window:null,console,Blob,Map,Set,URL:{createObjectURL(blob){assert.ok(blob instanceof Blob);const id='blob:fixture-'+(++sequence);urls.push(id);return id},revokeObjectURL:id=>revoked.push(id)},crypto:{randomUUID:()=>String(++sequence)},confirm:()=>true,prompt:()=> 'Renamed mix',CustomEvent:class{constructor(type){this.type=type}},...core,
  fetch:async url=>{fetches.push(url);assert.ok(url.startsWith('./music-catalogue.json'));return {ok:true,json:async()=>catalogueFixture||catalogue}},applyMusicOrder,readMusicLibrary:async()=>records,readMusicPreferences:async()=>saved,writeMusicAudio:async record=>records.push(record),writeMusicPreferences:async value=>writes.push(JSON.parse(JSON.stringify(value))),
  setTimeout(fn){const id=++sequence;timers.set(id,fn);return id},clearTimeout:id=>timers.delete(id),
  addEventListener(type,fn){if(!events.has(type))events.set(type,[]);events.get(type).push(fn)},dispatchEvent(event){for(const fn of events.get(event.type)||[])fn(event)},
 };sandbox.window=sandbox;
 const code=(await readFile(new URL('../music-ui.mjs',import.meta.url),'utf8')).replace(/^import .*?;\s*$/gm,'');await vm.runInNewContext('(async()=>{'+code+'})()',sandbox);
 return {sandbox,get,body,audio:audios[0],records,writes,fetches,urls,revoked,flush:async()=>{for(const fn of timers.values())await fn();timers.clear()},settle:async()=>{for(let i=0;i<8;i++)await Promise.resolve()}};
}
test('the music UI streams hosted audio, repeats one/the queue, shuffles a game, and keeps playing across game launch',async()=>{
 const h=await app();assert.equal(h.audio.src,'');assert.equal(h.audio.paused,true);assert.equal(h.fetches.length,1);
 h.get('music-play-view').onclick();await h.settle();assert.ok(h.audio.src.startsWith('https://'));assert.deepEqual([...h.sandbox.jamMusic.inspect().queue],['1','2','4','3']);
 h.get('music-repeat').onclick();assert.equal(h.get('music-repeat').attributes['aria-label'],'REPEAT QUEUE');h.get('music-repeat').onclick();assert.equal(h.audio.loop,true);assert.equal(h.get('music-repeat').attributes['aria-label'],'REPEAT ONE');
 h.audio.paused=true;h.audio.currentTime=100;h.audio.emit('ended');await h.settle();assert.equal(h.sandbox.jamMusic.inspect().track,'1');assert.equal(h.audio.currentTime,0);
 h.get('music-repeat').onclick();assert.equal(h.audio.loop,false);h.audio.paused=true;h.audio.emit('ended');await h.settle();assert.equal(h.sandbox.jamMusic.inspect().track,'2');
 h.get('music-albums').children[0].onclick();h.get('music-shuffle-view').onclick();await h.settle();assert.ok([...h.sandbox.jamMusic.inspect().queue].every(id=>['1','2','4'].includes(id)));
 h.get('music-mute-game').checked=true;h.get('music-mute-game').onchange({target:h.get('music-mute-game')});assert.equal(h.sandbox.jamMusic.wantsGameMute(),true);h.get('music-toggle').onclick();assert.equal(h.sandbox.jamMusic.wantsGameMute(),false);h.get('music-toggle').onclick();await h.settle();
 const source=h.audio.src;h.body.classList.add('game-is-running');h.sandbox.dispatchEvent({type:'jam-player-state'});assert.equal(h.get('player').children.some(child=>child.id==='music-dock'),true);assert.equal(h.audio.src,source);assert.equal(h.audio.paused,false);
 h.get('music-stop').onclick();assert.equal(h.audio.src,'');await h.flush();
});
test('custom soundtracks can be created, filled, renamed, reordered and persisted',async()=>{
 const h=await app({repeat:'one',volume:.4,playlists:[]});assert.equal(h.audio.loop,true);assert.equal(h.audio.volume,.4);assert.equal(h.audio.paused,true);
 h.get('music-playlist-name').value='Speed mix';h.get('music-playlist-form').onsubmit({preventDefault(){}});h.get('music-all').onclick();
 const add=h.get('music-tracks').children[0].children.at(-1).children.find(item=>item.textContent==='+');add.onclick();h.get('music-add-confirm').onclick();
 h.get('music-playlists').children[0].onclick();assert.equal(h.get('music-tracks').children.length,1);h.get('music-rename').onclick();assert.equal(h.get('music-title').textContent,'Renamed mix');await h.flush();assert.deepEqual(h.writes.at(-1).playlists[0].tracks,['1']);
});
test('scrolling appends tracks in place and playback keeps the same row and scroll position',async()=>{
 const catalogue={albums:[{id:'a',title:'Game A'}],tracks:Array.from({length:163},(_,index)=>({id:String(index),album:'a',title:'Track '+index,artist:'Test',mp3:'https://example.test/audio.mp3'}))};
 const h=await app(null,catalogue);
 const list=h.get('music-tracks'),pane=h.get('music-track-scroll');
 assert.equal(list.children.length,80);
 const first=list.children[0];
 Object.assign(pane,{scrollTop:980,scrollHeight:1500,clientHeight:450});
 pane.emit('scroll');
 assert.equal(list.children.length,160);
 assert.equal(list.children[0],first);
 const later=list.children[158];
 later.children.at(-1).children[0].onclick();
 await h.settle();
 assert.equal(h.sandbox.jamMusic.inspect().track,'158');
 assert.equal(h.sandbox.jamMusic.inspect().queue.length,163);
 assert.equal(list.children[158],later);
 assert.equal(pane.scrollTop,980);
 h.get('music-more').onclick();
 assert.equal(list.children.length,163);
 assert.equal(h.get('music-more').hidden,true);
 h.get('music-search').oninput({target:{value:'Track 162'}});
 assert.equal(pane.scrollTop,0);
 assert.equal(list.children.length,1);
});
test('the in-game soundtrack view shares the current dock and queue across game selection and dismissal',async()=>{
 const h=await app();
 h.body.classList.add('game-is-running');
 h.sandbox.dispatchEvent({type:'jam-player-state'});
 h.get('music-albums').children[0].click();
 h.get('music-play-view').onclick();
 await h.settle();
 h.audio.currentTime=37;
 const dock=h.get('player').children.find(child=>child.id==='music-dock');
 const overlay=h.get('pad-music-dock');
 h.sandbox.dispatchEvent({type:'jam-music-overlay',detail:overlay});
 assert.equal(overlay.children[0],dock);
 assert.equal(h.audio.currentTime,37);
 h.get('music-albums').children[1].click();
 h.get('music-tracks').children[0].children.at(-1).children[0].click();
 await h.settle();
 assert.equal(h.sandbox.jamMusic.inspect().track,'3');
 assert.deepEqual([...h.sandbox.jamMusic.inspect().queue],['3']);
 h.audio.currentTime=9;
 h.sandbox.dispatchEvent({type:'jam-music-overlay',detail:null});
 assert.equal(dock.parentElement,h.get('player'));
 assert.equal(h.audio.currentTime,9);
 assert.equal(h.audio.paused,false);
});
