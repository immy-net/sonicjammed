import {KEY,KEYS,BUTTONS,DEFAULTS,loadMap} from './pad-map.mjs';
import {padKey,padActive,mergeGamepads,selectPrimary,snapshotPad,createExitGesture,createCursorIdle} from './gamepad-state.mjs?v=1';
const $=id=>document.getElementById(id),make=(tag,text)=>{const el=document.createElement(tag);if(text)el.textContent=text;return el};
const running=()=>document.body.classList.contains('game-is-running'),tab=p=>document.querySelector('nav button[data-page="'+p+'"]');

// Browser Back returns to the Games page (or leaves a running game) before leaving the site.
let pushed=false;const push=()=>{if(!pushed){history.pushState({jam:1},'');pushed=true}};
document.addEventListener('click',e=>{const b=e.target.closest?.('nav button[data-page]');if(b&&b.dataset.page!=='collection')push()},true);
window.addEventListener('jam-player-state',()=>{if(running())push()});
window.addEventListener('popstate',()=>{pushed=false;document.querySelector('dialog[open]')?.close();if(running()){$('return-menu').click();push()}else tab('collection').click()});

// Surprise me: random game, then start it or ask for its files.
const surprise=make('button','🎲 SURPRISE ME');surprise.type='button';surprise.className='secondary';$('start-game').after(surprise);
surprise.onclick=()=>{const select=$('files-game'),ids=[...select.options].map(o=>o.value).filter(v=>v!==select.value);select.value=ids[Math.floor(Math.random()*ids.length)];select.dispatchEvent(new Event('change'));
 setTimeout(()=>{const start=$('start-game');if(!start.disabled&&start.textContent.startsWith('START'))start.click();else if(!$('import').disabled)$('import').click()},700)};

// Button settings.
const dialog=make('dialog'),top=make('div'),body=make('div'),close=make('button','×'),reset=make('button','RESET DEFAULTS');top.className='dialog-top';body.className='dialog-content';close.className='close';close.type=reset.type='button';close.setAttribute('aria-label','Close controller settings');reset.className='secondary';top.append(make('h2','CONTROLLER'),close);
const connection=make('p','Press a controller button to connect.');connection.id='pad-controller-status';connection.setAttribute('role','status');body.append(connection,make('p','Button mapping for Sonic 1, 2 and CD. D-pad and left stick are the arrow keys. WebRetro automatically receives the active controller as Player 1.'));
const selects=Object.entries(BUTTONS).map(([i,name])=>{const label=make('label',name+' presses '),s=make('select');for(const k in KEYS)s.add(new Option(k,k));label.style.display='block';label.append(s);body.append(label);s.onchange=()=>{try{localStorage.setItem(KEY,JSON.stringify({...loadMap(),[i]:s.value}))}catch{}};return [i,s]});
const fill=map=>selects.forEach(([i,s])=>s.value=map[i]);
reset.onclick=()=>{try{localStorage.removeItem(KEY)}catch{}fill(DEFAULTS)};close.onclick=()=>dialog.close();
body.append(reset,make('p','In a game, click the touchpad or hold Select / View / Create for the quick menu. Hold Select + Start (View + Menu / Create + Options) together for one second to return to the Games menu. Keyboard: Ctrl + Shift + Backspace. Save in WebRetro’s Saves / States menu before exiting.'),make('p','Menus: D-pad or left stick moves, ✕ selects, ○ goes back, L1 and R1 switch tabs, right stick moves the pointer, click it to press. The pointer hides after one second without movement.'));dialog.append(top,body);document.body.append(dialog);
const open=make('button','Controller');open.type='button';open.onclick=()=>{fill(loadMap());dialog.showModal()};document.querySelector('nav').append(open);

// Menu navigation. DualSense: 0 ✕, 1 ○, 2 □, 3 △, 4 L1, 5 R1, 6 L2, 7 R2, 8 Create, 9 Options, 11 R3.
const cursor=make('div'),hint=make('div');cursor.id='pad-cursor';hint.id='pad-hint';cursor.hidden=hint.hidden=true;document.body.append(hint);
let x=innerWidth/2,y=innerHeight/2,was=[],next=0,focus=null,zone=1,at=0;
const pointerIdle=createCursorIdle(),exitGesture=createExitGesture();
const root=()=>[...document.querySelectorAll('dialog[open]')].pop()||document.body;
const shown=el=>el&&!el.disabled&&el.getClientRects().length&&!el.closest('[hidden]');
const items=()=>[...root().querySelectorAll('button,a[href],input,select,summary,[tabindex="0"]')].filter(shown);
const page=()=>root()!==document.body?'dialog':document.querySelector('.page:not([hidden])')?.id;
function light(el,scroll=true){
 if(focus!==el){focus?.classList.remove('pad-focus');focus=el;el?.classList.add('pad-focus')}
 if(!el||!scroll)return;
 el.focus({preventScroll:true});
 const pane=el.closest('#music-track-scroll,#music-albums,#music-favorite-albums');
 if(!pane){el.scrollIntoView({block:'nearest',behavior:'smooth'});return}
 const bounds=pane.getBoundingClientRect(),row=el.getBoundingClientRect();
 if(row.top<bounds.top+6)pane.scrollTop+=row.top-bounds.top-6;
 else if(row.bottom>bounds.bottom-6)pane.scrollTop+=row.bottom-bounds.bottom+6;
 if(bounds.bottom<=0||bounds.top>=innerHeight)pane.scrollIntoView({block:'nearest'});
}
const musicList=()=>[...document.querySelectorAll(zone?'.music-track-title':'.music-library-button,.music-album-button')].filter(shown);
function adjust(el,d){if(el?.tagName==='SELECT')el.selectedIndex=Math.max(0,Math.min(el.options.length-1,el.selectedIndex+d));else if(el?.type==='range')d>0?el.stepUp(5):el.stepDown(5);else return false;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return true}
function moveMusic(dx,dy){
 if(dx){zone=dx>0?1:0;at=0}
 let list=musicList();
 if(zone&&at+dy>=list.length&&shown($('music-more'))){
  $('music-more').click();
  list=musicList();
 }
 if(!list.length)return;
 at=Math.max(0,Math.min(list.length-1,at+dy));
 light(list[at]);
}
function move(dx,dy){const where=page();
 if(where==='collection'){
  if(dx){if(!$('platform-filter').disabled)adjust($('platform-filter'),dx);dy=0}
  const games=[...document.querySelectorAll('#game-menu .game')];if(!games.length)return;const i=games.findIndex(g=>g.getAttribute('aria-pressed')==='true'),game=games[dx?Math.max(0,i):(i+dy+games.length)%games.length];game.click();light(game)
 }else if(where==='music'||browsingMusic()){
  moveMusic(dx,dy);
 }else{const list=items();if(dx&&adjust(focus,dx))return;const i=list.indexOf(focus);light(list[i<0?0:Math.max(0,Math.min(list.length-1,i+(dy||dx)))])}}
function press(el){if(!el)return;if(el.tagName==='SELECT'){el.selectedIndex=(el.selectedIndex+1)%el.options.length;el.dispatchEvent(new Event('change',{bubbles:true}))}else if(el.matches('input[type=text],input[type=search],input:not([type])'))el.focus();else el.click()}
function play(){const start=$('start-game');if(!start.disabled&&start.textContent.startsWith('START'))start.click();else if(!$('import').disabled)$('import').click()}
function switchTab(d){if(root()!==document.body)return;const tabs=[...document.querySelectorAll('nav button')];let i=tabs.indexOf(focus);if(i<0)i=tabs.findIndex(t=>t.hasAttribute('aria-current'));const tab=tabs[(i+d+tabs.length)%tabs.length];zone=1;at=0;if(tab.dataset.page)tab.click();light(tab);scrollTo({top:0,behavior:'smooth'})}
const navButton=text=>[...document.querySelectorAll('nav button')].find(b=>b.textContent===text);
const HINTS={collection:'↕ Game   ↔ Platform   ✕ Play   □ Soundtrack   L3 Favorite',music:'↕ Browse   ↔ Lists   ✕ Select   □ Play/pause   L3 Favorite',dialog:'↕ Move   ↔ Change   ✕ Select   ○ Close'};
document.addEventListener('mousemove',()=>{light(null);hint.hidden=true;pointerIdle.hide();cursor.hidden=true});
// In-game quick menu: owned native/WebRetro frames receive neutral input while open.
const quick=make('dialog'),qbody=make('div'),now=make('p');quick.id='pad-quick';qbody.className='dialog-content';
const quickTitle=make('h2','Quick menu');
quickTitle.id='pad-quick-title';
quick.setAttribute('aria-labelledby',quickTitle.id);
const quickActions=make('div');
quickActions.className='pad-quick-actions';
const musicPanel=make('div'),musicControls=make('div'),musicDock=make('div');
musicPanel.id='pad-music-panel';
musicPanel.hidden=true;
musicControls.className='pad-music-actions';
musicDock.id='pad-music-dock';
let musicHome=null;
const browsingMusic=()=>quick.open&&!musicPanel.hidden;
const setDockHost=host=>window.dispatchEvent(new CustomEvent('jam-music-overlay',{detail:host}));
let blocked=false,held=null,closing=false,primary=null,preferred=null,lastStatus='',lastFrame=null,lastPads=[];
const disconnected=new Set();
const gameFrame=()=>document.querySelector('#player-frame iframe');
const frameDoc=()=>{try{return gameFrame()?.contentDocument}catch{return null}};
const frameStart=()=>[...frameDoc()?.querySelectorAll('#native-start,#start')||[]].find(shown);
function forward(pads,pad,suppressed){const target=gameFrame();if(!target)return;const state={pads:pads.map(snapshotPad),primary:padKey(pad),blocked:suppressed};try{if(target.contentWindow.location.origin===location.origin)target.contentWindow.JamGamepads?.update(state)}catch{}}
function block(on){blocked=!!on;forward(lastPads,lastPads.find(p=>padKey(p)===primary),blocked)}
const say=()=>{now.textContent=$('music-now-title')?.textContent?'♪ '+$('music-now-title').textContent:'No music playing'};
function volume(d){const v=$('music-volume');if(!v)return;v.value=String(Math.max(0,Math.min(1,Number(v.value)+d)));v.dispatchEvent(new Event('input',{bubbles:true}))}
const resume=()=>{closing=true;restoreMusicHome();quick.close()};
quick.addEventListener('close',()=>{
 if(quick.open)return;
 closing=true;
 restoreMusicHome();
 light(null);
});
function isBackdrop(event){
 if(event.target!==quick)return false;
 const {left,right,top,bottom}=quick.getBoundingClientRect();
 return event.clientX<left||event.clientX>=right||event.clientY<top||event.clientY>=bottom;
}
let backdropPress=false;
quick.addEventListener('pointerdown',event=>{backdropPress=event.button===0&&isBackdrop(event)});
quick.addEventListener('pointercancel',()=>{backdropPress=false});
quick.addEventListener('click',event=>{
 const dismiss=backdropPress&&isBackdrop(event);
 backdropPress=false;
 if(dismiss&&quick.open)resume();
});
const entry=(text,act,container=quickActions)=>{
 const button=make('button',text);
 button.type='button';
 button.className='secondary';
 button.onclick=()=>{act();setTimeout(say,300)};
 container.append(button);
 return button;
};
quickActions.append(now);
const resumeButton=entry('Resume game',resume);
const browseButton=entry('Browse soundtracks',openMusicBrowser);
entry('Play / pause music',()=>{if($('music-now-title')?.textContent)$('music-toggle').click();else $('music-shuffle-all')?.click()});
entry('Next track',()=>$('music-next')?.click());entry('Previous track',()=>$('music-previous')?.click());entry('Shuffle all music',()=>$('music-shuffle-all')?.click());
entry('Music quieter',()=>volume(-.1));entry('Music louder',()=>volume(.1));
entry('Mute game while music plays: on / off',()=>$('music-mute-game')?.click());
entry('Exit to main menu',()=>{resume();$('return-menu').click()});
const exitHelp=make('p','Return shortcut: hold Select + Start for 1 second · Ctrl + Shift + Backspace. Save in WebRetro before exiting.');
exitHelp.id='pad-exit-help';
quickActions.append(exitHelp);
entry('Back to quick menu',()=>{
 restoreMusicHome();
 say();
 light(browseButton);
},musicControls);
const returnToGame=entry('Back to game',resume,musicControls);
musicPanel.append(musicControls,musicDock);
qbody.append(quickTitle,quickActions,musicPanel);
quick.append(qbody);document.body.append(quick);
function restoreMusicHome(){
 if(!musicHome)return;
 const {page,parent,next,hidden}=musicHome;
 parent.insertBefore(page,next?.parentElement===parent?next:null);
 page.hidden=hidden;
 musicHome=null;
 musicPanel.hidden=true;
 quickActions.hidden=false;
 quick.classList.remove('pad-quick-browsing');
 quickTitle.textContent='Quick menu';
 setDockHost(null);
}
function openMusicBrowser(){
 if(!running())return;
 if(!quick.open)openQuick();
 if(!quick.open||browsingMusic())return;
 const page=$('music');
 if(!page?.parentElement)return;
 musicHome={page,parent:page.parentElement,next:page.nextSibling,hidden:page.hidden};
 musicPanel.append(page);
 page.hidden=false;
 quickActions.hidden=true;
 musicPanel.hidden=false;
 quick.classList.add('pad-quick-browsing');
 quickTitle.textContent='Soundtracks';
 setDockHost(musicDock);
 zone=0;
 const list=musicList();
 const selected=list.findIndex(button=>button.getAttribute('aria-pressed')==='true');
 at=Math.max(0,selected);
 light(list[at]||returnToGame);
}
function openQuick(){
 if(quick.open||!running()||document.querySelector('dialog[open]'))return;
 block(true);
 say();
 quick.showModal();
 light(resumeButton);
}
$('player-music')?.addEventListener('click',openMusicBrowser);
window.addEventListener('jam-player-state',()=>{
 if(!running()&&quick.open)resume();
});
function readPads(webretro){
 let top=[],inner=[];
 try{top=navigator.getGamepads?.()||[]}catch{}
 try{const target=gameFrame()?.contentWindow;inner=target?.JamGamepads?.rawGamepads()||target?.navigator.getGamepads?.()||[]}catch{}
 const present=pad=>!disconnected.has(padKey(pad));
 // Use one browser view at a time for WebRetro. Two windows can expose the
 // same controller at different indices, and their timestamps can differ.
 if(webretro){
  const local=mergeGamepads(top).filter(present);
  const child=mergeGamepads(inner).filter(present);
  if(!local.some(pad=>padKey(pad)===primary)&&child.some(pad=>padKey(pad)===primary))return child;
  return local.length?local:child;
 }
 return mergeGamepads(top,inner).filter(present);
}
window.addEventListener('gamepadconnected',event=>{preferred=padKey(event.gamepad);disconnected.delete(preferred)});
window.addEventListener('gamepaddisconnected',event=>{disconnected.add(padKey(event.gamepad))});
document.addEventListener('keydown',event=>{if(running()&&event.ctrlKey&&event.shiftKey&&!event.altKey&&!event.metaKey&&event.code==='Backspace'&&!event.repeat){event.preventDefault();event.stopImmediatePropagation();$('return-menu').click()}},true);
window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==gameFrame()?.contentWindow)return;if(event.data?.type==='jam-open-quick-menu')openQuick()});
function frame(time){
 requestAnimationFrame(frame);
 let webretro=false;try{webretro=!!gameFrame()?.contentWindow?.jamWebretroData}catch{}
 lastPads=readPads(webretro);
 const current=webretro&&lastPads.find(pad=>padKey(pad)===primary);
 const pad=current||selectPrimary(lastPads,primary,preferred);preferred=null;
 const identity=padKey(pad),changedPad=identity!==primary;if(changedPad){was=pad?pad.buttons.map(b=>!!b.pressed):[];next=0;held=null;primary=identity;light(null)}
 const target=gameFrame(),changedFrame=target!==lastFrame;if(changedFrame){lastFrame=target;closing=false;blocked=false;held=null}
 if((changedPad||changedFrame)&&pad&&running()&&!document.querySelector('dialog[open]'))try{target?.focus?.();target?.contentWindow?.document?.getElementById('canvas')?.focus?.({preventScroll:true})}catch{}
 const status=pad?'Controller ready · Player 1 · '+pad.id:'Press a controller button to connect.';if(status!==lastStatus){connection.textContent=status;lastStatus=status}
 if(quick.open&&!running())quick.close();
 const idle=!padActive(pad),exit=exitGesture.update(pad,time,running()&&!document.hidden),modal=!!document.querySelector('dialog[open]');
 if(closing&&idle){closing=false;block(false);if(running())gameFrame()?.focus()}
 forward(lastPads,pad,blocked||closing||modal||exit.held||document.hidden);
 if(exit.fire){if(quick.open)resume();block(true);$('return-menu').click();was=pad.buttons.map(b=>b.pressed);return}
 if(!pad||document.hidden){cursor.hidden=hint.hidden=true;pointerIdle.hide();light(null);was=[];return}
 if(running()&&!modal){cursor.hidden=hint.hidden=true;pointerIdle.hide();const create=pad.buttons[8]?.pressed&&!pad.buttons[9]?.pressed;held=create?(held===null?time:held):null;
  if(!closing&&!exit.held&&(pad.buttons[17]?.pressed&&!was[17]||held!==null&&time-held>600)){held=null;openQuick()}
  else if(pad.buttons[0]?.pressed&&!was[0])frameStart()?.click();
  was=pad.buttons.map(b=>b.pressed);return}
 const down=pad.buttons.map(b=>b.pressed),hit=i=>down[i]&&!was[i],ax=i=>pad.axes[i]||0,where=page();
 const dx=down[14]||ax(0)<-.6?-1:down[15]||ax(0)>.6?1:0,dy=down[12]||ax(1)<-.6?-1:down[13]||ax(1)>.6?1:0;
 if(!dx&&!dy)next=0;else if(time>next){move(dy?0:dx,dy);next=time+(next?110:320)}
 if(down.some(Boolean)||dx||dy){hint.hidden=false;if(hint.parentElement!==root())root().append(hint);const text=(HINTS[browsingMusic()?'music':page()]||'↕ Move   ✕ Select   ○ Back')+(root()===document.body?'   L1/R1 Tabs':'');if(hint.textContent!==text)hint.textContent=text}
 if(Math.hypot(ax(2),ax(3))>.2){pointerIdle.move(time);const speed=v=>v*Math.abs(v)*30;x=Math.max(0,Math.min(innerWidth-2,x+speed(ax(2))));y=Math.max(0,Math.min(innerHeight-2,y+speed(ax(3))));if(cursor.parentElement!==root())root().append(cursor);cursor.style.left=x+'px';cursor.style.top=y+'px';
  if(y<30||y>innerHeight-30)(document.elementFromPoint(x,y<30?60:innerHeight-60)?.closest('#music-track-scroll,#music-albums,#game-menu,.dialog-content')||window).scrollBy(0,y<30?-12:12)}
 cursor.hidden=!pointerIdle.visible(time);
 if(hit(0)){if(where==='collection'&&!focus?.closest('nav'))play();else press(focus||document.activeElement)}
 if(hit(1)&&browsingMusic()){restoreMusicHome();say();light(browseButton)}
 else if(hit(1)&&quick.open)resume();
 else if(hit(1)){const d=document.querySelector('dialog[open]');if(d)d.close();else if(pushed)history.back();light(null)}
 if(hit(2)){if(where==='collection'&&shown($('game-ost')))$('game-ost').click();else if(where==='music'||browsingMusic())$('music-toggle').click()}
 if(hit(3)){if(where==='collection'&&shown($('game-info')))$('game-info').click();else if(where==='music'||browsingMusic())$('music-shuffle-view').click()}
 if(hit(4))switchTab(-1);if(hit(5))switchTab(1);
 if(hit(6))$('music-previous')?.click();if(hit(7))$('music-next')?.click();
 if(hit(10)&&(where==='music'||browsingMusic())&&shown($('music-favorite')))$('music-favorite').click();
 if(hit(10)&&where==='collection'&&shown($('game-favorite')))$('game-favorite').click();
 if(where!=='dialog'&&!running()){if(hit(8))navButton('Saves')?.click();if(hit(9))navButton('Controller')?.click()}
 if(hit(11)&&!cursor.hidden){const el=document.elementFromPoint(x,y);press(el?.closest('button,a,input,select,summary,[role=button],label')||el)}
 was=down}
requestAnimationFrame(frame);
