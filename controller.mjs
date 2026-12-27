import {KEY,KEYS,BUTTONS,DEFAULTS,loadMap} from './pad-map.mjs';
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
body.append(make('p','Button mapping for Sonic 1, 2 and CD. D-pad and left stick are the arrow keys.'));
const selects=Object.entries(BUTTONS).map(([i,name])=>{const label=make('label',name+' presses '),s=make('select');for(const k in KEYS)s.add(new Option(k,k));label.style.display='block';label.append(s);body.append(label);s.onchange=()=>{try{localStorage.setItem(KEY,JSON.stringify({...loadMap(),[i]:s.value}))}catch{}};return [i,s]});
const fill=map=>selects.forEach(([i,s])=>s.value=map[i]);
reset.onclick=()=>{try{localStorage.removeItem(KEY)}catch{}fill(DEFAULTS)};close.onclick=()=>dialog.close();
body.append(reset,make('p','Menus: left stick or D-pad moves, A selects, B goes back, right stick moves the pointer, click it to press.'));dialog.append(top,body);document.body.append(dialog);
const open=make('button','Controller');open.type='button';open.onclick=()=>{fill(loadMap());dialog.showModal()};document.querySelector('nav').append(open);

// Menu navigation.
const cursor=make('div');cursor.id='pad-cursor';cursor.hidden=true;let x=innerWidth/2,y=innerHeight/2,was=[],next=0;
const root=()=>[...document.querySelectorAll('dialog[open]')].pop()||document.body;
function items(){return [...root().querySelectorAll('button,a[href],input,select,summary,[tabindex="0"]')].filter(el=>!el.disabled&&el.getClientRects().length&&!el.closest('[hidden]'))}
function adjust(el,d){if(el.tagName==='SELECT')el.selectedIndex=Math.max(0,Math.min(el.options.length-1,el.selectedIndex+d));else if(el.type==='range')d>0?el.stepUp(5):el.stepDown(5);else return false;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return true}
function move(dx,dy){const list=items(),from=document.activeElement;if(dx&&list.includes(from)&&adjust(from,dx))return;
 let best=list.includes(from)?null:list[0];
 if(!best){const a=from.getBoundingClientRect();let score=Infinity;for(const el of list){const b=el.getBoundingClientRect(),ox=b.x+b.width/2-a.x-a.width/2,oy=b.y+b.height/2-a.y-a.height/2,along=ox*dx+oy*dy,off=Math.abs(ox*dy)+Math.abs(oy*dx);if(el!==from&&along>2&&along+off*3<score){score=along+off*3;best=el}}}
 best?.focus();best?.scrollIntoView({block:'nearest'});if(!best&&dy)scrollBy(0,dy*200)}
function press(el){if(!el)return;if(el.tagName==='SELECT'){el.selectedIndex=(el.selectedIndex+1)%el.options.length;el.dispatchEvent(new Event('change',{bubbles:true}))}else if(el.matches('input[type=text],input[type=search],input:not([type])'))el.focus();else el.click()}
function frame(time){requestAnimationFrame(frame);const pad=[...navigator.getGamepads()].find(Boolean);
 if(!pad||running()||document.hidden){cursor.hidden=true;was=[];return}
 const down=pad.buttons.map(b=>b.pressed),hit=i=>down[i]&&!was[i],ax=i=>pad.axes[i]||0;
 const dx=down[14]||ax(0)<-.5?-1:down[15]||ax(0)>.5?1:0,dy=down[12]||ax(1)<-.5?-1:down[13]||ax(1)>.5?1:0;
 if(!dx&&!dy)next=0;else if(time>next){move(dx,dy&&!dx?dy:0);next=time+(next?130:350)}
 if(Math.hypot(ax(2),ax(3))>.2){x=Math.max(0,Math.min(innerWidth-2,x+ax(2)*12));y=Math.max(0,Math.min(innerHeight-2,y+ax(3)*12));if(cursor.parentElement!==root())root().append(cursor);cursor.hidden=false;cursor.style.left=x+'px';cursor.style.top=y+'px';
  if(y<30||y>innerHeight-30)(document.elementFromPoint(x,y<30?60:innerHeight-60)?.closest('#game-menu,.dialog-content')||window).scrollBy(0,y<30?-12:12)}
 if(hit(0))press(document.activeElement);
 if(hit(11)&&!cursor.hidden){const el=document.elementFromPoint(x,y);press(el?.closest('button,a,input,select,summary,[role=button],label')||el)}
 if(hit(1)){const d=document.querySelector('dialog[open]');if(d)d.close();else if(pushed)history.back()}
 was=down}
requestAnimationFrame(frame);
