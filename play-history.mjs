// Last played and total time per game, counted while a game is open and the tab is visible.
const KEY='sonic-jammed:play:'+new URL('./',import.meta.url).pathname;
export function addTime(data,id,ms,now){const old=data[id]||{total:0};return {...data,[id]:{total:old.total+Math.max(0,Math.min(ms,30000)),last:now}}}
export const formatTime=ms=>{const m=Math.floor(ms/60000);return m<1?'under 1 min':m<60?m+' min':Math.floor(m/60)+' h '+m%60+' min'};
if(typeof document!=='undefined'){
 const load=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch{return {}}},save=d=>{try{localStorage.setItem(KEY,JSON.stringify(d))}catch{}};
 const select=document.getElementById('files-game'),row=document.createElement('div'),stat=document.createElement('p');let active=null,mark=0,visible=true;
 row.id='recent-games';stat.id='play-stats';document.getElementById('game-menu').before(row);document.getElementById('game-subtitle').after(stat);
 const name=id=>[...select.options].find(o=>o.value===id)?.textContent.split(' / ').pop();
 function render(){
  const data=load(),ids=Object.keys(data).filter(name).sort((a,b)=>data[b].last-data[a].last).slice(0,4),mine=data[select.value];
  stat.textContent=mine?'Played '+formatTime(mine.total)+' · last '+new Date(mine.last).toLocaleDateString():'Not played yet';
  row.hidden=!ids.length;row.replaceChildren(Object.assign(document.createElement('small'),{textContent:'RECENTLY PLAYED'}),...ids.map(id=>{const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=name(id);b.onclick=()=>{select.value=id;select.dispatchEvent(new Event('change'))};return b}));
 }
 function tick(){const now=Date.now();if(active){save(addTime(load(),active,visible?now-mark:0,now))}mark=now}
 window.addEventListener('jam-player-state',()=>{const running=document.body.classList.contains('game-is-running');if(running&&!active){active=select.value;mark=Date.now();tick()}else if(!running&&active){tick();active=null;render()}});
 document.addEventListener('visibilitychange',()=>{tick();visible=!document.hidden});window.addEventListener('pagehide',tick);setInterval(tick,10000);
 window.addEventListener('jam-selection',render);render();
}
