import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import * as state from '../gamepad-state.mjs';
import * as mapping from '../pad-map.mjs';

const pad=(buttons=[],axes=[0,0,0,0])=>({index:3,id:'DualSense',mapping:'standard',connected:true,timestamp:10,axes,buttons:Array.from({length:18},(_,i)=>({pressed:buttons.includes(i),value:buttons.includes(i)?1:0}))});
async function site(inGame=false){
 const elements=new Map(),all=[],frames=[],updates=[],events=new EventTarget();let pads=[];
 class Element extends EventTarget{
  constructor(tag='div'){super();this.tagName=tag.toUpperCase();this.children=[];this.style={};this.hidden=false;this.options=[];this.selectedIndex=0;this.value='';this.attributes=new Map();const classes=new Set();this.classList={add:c=>classes.add(c),remove:c=>classes.delete(c),contains:c=>classes.has(c)};all.push(this)}
  set id(value){this._id=value;elements.set(value,this)}get id(){return this._id}
  set className(value){for(const name of value.split(' '))this.classList.add(name)}
  append(...children){for(const child of children){child.parentElement?.removeChild(child);this.children.push(child);child.parentElement=this}}
  insertBefore(child,before){child.parentElement?.removeChild(child);const index=this.children.indexOf(before);this.children.splice(index<0?this.children.length:index,0,child);child.parentElement=this}
  removeChild(child){this.children=this.children.filter(c=>c!==child);child.parentElement=null}
  get nextSibling(){return this.parentElement?.children[this.parentElement.children.indexOf(this)+1]||null}
  after(){}add(option){this.options.push(option)}
  setAttribute(key,value){this.attributes.set(key,value)}getAttribute(key){return this.attributes.get(key)||null}hasAttribute(key){return this.attributes.has(key)}
  getClientRects(){return this.hidden?[]:[{}]}closest(selector){if(selector==='[hidden]')return this.hidden?this:this.parentElement?.closest(selector);if(selector==='nav')return this.tagName==='NAV'?this:this.parentElement?.closest(selector);return null}
  focus(){document.activeElement=this}scrollIntoView(){}matches(){return false}
  click(){this.clicks=(this.clicks||0)+1;this.onclick?.({target:this});this.dispatchEvent(new Event('click'))}
  showModal(){this.open=true}close(){this.open=false;this.dispatchEvent(new Event('close'))}
  querySelectorAll(){return this.children.flatMap(child=>[child,...child.querySelectorAll()]).filter(child=>['BUTTON','INPUT','SELECT','SUMMARY','A'].includes(child.tagName))}
  querySelector(selector){return this.querySelectorAll().find(child=>selector==='button'&&child.tagName==='BUTTON')||null}
 }
 const make=(id,tag='div')=>{const el=new Element(tag);el.id=id;return el},body=new Element('body'),nav=new Element('nav'),collection=make('collection');body.append(nav,collection);
 for(const name of ['Games','Files','Music','Options']){const button=new Element('button');button.textContent=name;button.dataset={page:name==='Games'?'collection':name.toLowerCase()};nav.append(button)}
 nav.children[0].setAttribute('aria-current','page');
 const start=make('start-game','button'),select=make('files-game','select'),back=make('return-menu','button');start.textContent='START ▷';select.options=[{value:'s1'},{value:'s2'}];select.value='s1';body.append(start,select,back);
 const main=make('main','main'),music=make('music','section'),musicButton=make('player-music','button');
 music.hidden=true;main.append(music,make('options'));body.append(main,musicButton);
 const game=new Element('iframe');game.contentWindow={location:{origin:'https://jam.example'},JamGamepads:{update:state=>updates.push(state),rawGamepads:()=>[]},focus(){}};game.contentDocument={querySelectorAll:()=>[]};
 if(inGame)body.classList.add('game-is-running');
 const document={body,activeElement:body,hidden:false,createElement:tag=>new Element(tag),getElementById:id=>elements.get(id)||null,
  querySelectorAll(selector){if(selector==='dialog[open]')return all.filter(el=>el.tagName==='DIALOG'&&el.open);if(selector==='nav button')return nav.children;return []},
  querySelector(selector){if(selector==='nav')return nav;if(selector==='dialog[open]')return this.querySelectorAll(selector)[0]||null;if(selector==='#player-frame iframe')return inGame?game:null;if(selector==='.page:not([hidden])')return collection;if(selector.startsWith('nav button[data-page='))return nav.children[0];return null},
  addEventListener:events.addEventListener.bind(events),elementFromPoint:()=>start};
 const sandbox={...state,...mapping,document,window:null,Event,CustomEvent:class extends Event{constructor(type,{detail}={}){super(type);this.detail=detail}},Option:class{constructor(text,value){this.text=text;this.value=value}},navigator:{getGamepads:()=>pads},history:{pushState(){},back(){}},localStorage:{getItem:()=>null,removeItem(){},setItem(){}},location:{origin:'https://jam.example'},innerWidth:1024,innerHeight:768,scrollTo(){},scrollBy(){},setTimeout:()=>1,requestAnimationFrame:fn=>frames.push(fn),addEventListener:events.addEventListener.bind(events),dispatchEvent:events.dispatchEvent.bind(events)};sandbox.window=sandbox;
 const source=(await readFile(new URL('../controller.mjs',import.meta.url),'utf8')).replace(/^import .*?;\s*$/gm,'');vm.runInNewContext(source,sandbox);
 return {get:id=>elements.get(id),back,updates,game,on:(type,fn)=>events.addEventListener(type,fn),setPads(value){pads=value},step(time){frames.shift()(time)},setGame(value){inGame=value;value?body.classList.add('game-is-running'):body.classList.remove('game-is-running');events.dispatchEvent(new Event('jam-player-state'))},mouse(){events.dispatchEvent(new Event('mousemove'))},padEvent(type,pad){const event=new Event(type);Object.defineProperty(event,'gamepad',{value:pad});events.dispatchEvent(event)}};
}
test('the site forwards the chosen pad and sends one return action after the hold; input is blocked while held',async()=>{
 const h=await site(true);h.setPads([null,null,null,pad()]);h.step(0);assert.equal(h.updates.at(-1).primary,'3:DualSense');assert.equal(h.updates.at(-1).blocked,false);assert.match(h.get('pad-controller-status').textContent,/Player 1/);
 h.setPads([pad([8,9])]);h.step(10);assert.equal(h.updates.at(-1).blocked,true);h.step(1009);assert.equal(h.back.clicks,undefined);h.step(1010);assert.equal(h.back.clicks,1);h.step(2010);assert.equal(h.back.clicks,1);
});
test('quick menu resumes without replacing navigator.getGamepads and waits for button release',async()=>{
 const h=await site(true),original=h.game.contentWindow.JamGamepads;h.setPads([pad()]);h.step(0);h.setPads([pad([17])]);h.step(10);const quick=h.get('pad-quick');assert.equal(quick.open,true);assert.equal(h.updates.at(-1).blocked,true);quick.children[0].querySelector('button').click();assert.equal(quick.open,false);h.step(20);assert.equal(h.updates.at(-1).blocked,true);h.setPads([pad()]);h.step(30);assert.equal(h.updates.at(-1).blocked,false);assert.equal(h.game.contentWindow.JamGamepads,original);
});
test('right-stick cursor hides after idle time even when other controller buttons are used',async()=>{
 const h=await site();h.setPads([pad([], [0,0,.5,0])]);h.step(0);assert.equal(h.get('pad-cursor').hidden,false);h.setPads([pad()]);h.step(999);assert.equal(h.get('pad-cursor').hidden,false);h.setPads([pad([2])]);h.step(1000);assert.equal(h.get('pad-cursor').hidden,true);h.setPads([pad([], [0,0,.5,0])]);h.step(1100);assert.equal(h.get('pad-cursor').hidden,false);h.mouse();assert.equal(h.get('pad-cursor').hidden,true);
});
test('a disconnect event clears stale frame input, and a subsequent connection is adopted immediately',async()=>{
 const h=await site(true),device=pad([0]);h.setPads([device]);h.step(0);assert.equal(h.updates.at(-1).pads.length,1);h.padEvent('gamepaddisconnected',device);h.step(10);assert.equal(h.updates.at(-1).pads.length,0);h.padEvent('gamepadconnected',device);h.step(20);assert.equal(h.updates.at(-1).pads.length,1);assert.equal(h.updates.at(-1).primary,'3:DualSense');
});
test('the WebRetro handoff uses just one browser view and keeps the chosen controller',async()=>{
 const h=await site(true),primary=pad(),duplicate={...pad([0]),index:6},other={...pad([0]),id:'Xbox',index:7};
 h.game.contentWindow.jamWebretroData={};
 h.game.contentWindow.JamGamepads.rawGamepads=()=>[duplicate];
 h.setPads([primary]);h.step(0);assert.deepEqual(Array.from(h.updates.at(-1).pads,p=>p.index),[3]);
 h.setPads([primary,other]);h.padEvent('gamepadconnected',other);h.step(10);assert.equal(h.updates.at(-1).primary,'3:DualSense');
 h.setPads([]);h.step(20);assert.deepEqual(Array.from(h.updates.at(-1).pads,p=>p.index),[6]);
});
test('the player Music button and the controller quick menu reuse the library and restore it on close',async()=>{
 const h=await site(true),page=h.get('music'),main=h.get('main'),quick=h.get('pad-quick'),panel=h.get('pad-music-panel');
 const dockHosts=[];
 h.on('jam-music-overlay',event=>dockHosts.push(event.detail));
 h.get('player-music').click();
 assert.equal(quick.open,true);
 assert.equal(page.parentElement,panel);
 assert.equal(page.hidden,false);
 assert.equal(dockHosts[0],h.get('pad-music-dock'));
 assert.equal(h.back.clicks,undefined);
 quick.close();
 assert.equal(main.children[0],page);
 assert.equal(page.hidden,true);
 assert.equal(dockHosts.at(-1),null);
 h.setPads([pad()]);h.step(0);
 h.setPads([pad([17])]);h.step(20);
 const browse=quick.querySelectorAll('button').find(button=>button.textContent==='Browse soundtracks');
 browse.click();
 assert.equal(page.parentElement,panel);
 h.setPads([pad([1])]);h.step(40);
 assert.equal(page.parentElement,main);
 assert.equal(quick.open,true,'controller Back returns to the quick menu');
 browse.click();
 h.setGame(false);
 assert.equal(quick.open,false);
 assert.equal(page.parentElement,main);
 assert.equal(h.back.clicks,undefined);
});
