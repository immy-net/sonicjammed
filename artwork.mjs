import {createArtworkRepository,decodeImage,validateArtwork,publishedArtwork} from './artwork-store.mjs?v=31';
const COLOURS={'Ports':'#a7bce0','Mega Drive':'#7ab6d4','Master System':'#d7a499','Game Gear':'#c3a8df','Game Boy Advance':'#a6afe9','Neo Geo Pocket':'#a8cbb8'};
export function createArtworkView({stage,motion,decode=decodeImage,makeURL=blob=>URL.createObjectURL(blob),revoke=url=>URL.revokeObjectURL(url),schedule=setTimeout,cancel=clearTimeout}={}){
 let generation=0,current=null;const layers=new Set();
 function dispose(layer){if(!layer)return;cancel(layer.timer);layer.node.remove();if(layer.url)revoke(layer.url);layers.delete(layer)}
 function placeholder(game){const node=document.createElement('div');node.className='poster-placeholder';const brand=document.createElement('small'),title=document.createElement('strong'),platform=document.createElement('span');brand.textContent='SONIC JAM / PERSONAL COLLECTION';title.textContent=game?.title||'NO MATCHING GAMES';platform.textContent=game?.edition||'TRY ANOTHER SEARCH';node.append(brand,title,platform);return node}
 function commit(node,url,game){
  for(const old of [...layers])if(old!==current)dispose(old);
  const previous=current,layer={node,url,timer:null};layers.add(layer);current=layer;
  node.className='art-layer';node.setAttribute('aria-hidden','false');stage.append(node);stage.style.setProperty('--art-accent',COLOURS[game?.group]||'#a7bce0');
  motion?.animate(node,[{opacity:0,transform:'translateY(10px) scale(.98)'},{opacity:1,transform:'translateY(0) scale(1)'}],{duration:280});
  if(previous){previous.node.setAttribute('aria-hidden','true');previous.node.classList.add('art-exiting');previous.timer=schedule(()=>dispose(previous),motion?.reduced()?0:280)}
  stage.setAttribute('aria-busy','false');
 }
 return {
  async show(game,record){
   const request=++generation;stage.setAttribute('aria-busy','true');
   if(!game){const node=document.createElement('div');node.append(placeholder(null));commit(node,null,null);return}
   let owned=null;
   try{
    const node=document.createElement('div');
    if(record?.blob||record?.src){
     const src=record.blob?(owned=makeURL(record.blob)):record.src,decoded=await decode(src);
     if(request!==generation){if(owned)revoke(owned);return}
     const backdrop=document.createElement('img');backdrop.className='art-backdrop';backdrop.src=src;backdrop.alt='';backdrop.setAttribute('aria-hidden','true');
     const card=document.createElement('div');card.className='art-card'+(record.fit==='cover'?' art-fill':'');decoded.image.className='art-cover';decoded.image.alt=game.name+' artwork';card.append(decoded.image);node.append(backdrop,card);
    }else node.append(placeholder(game));
    if(request!==generation){if(owned)revoke(owned);return}commit(node,owned,game);
   }catch(error){if(owned)revoke(owned);if(request!==generation)return;const node=document.createElement('div');node.append(placeholder(game));commit(node,null,game);throw error}
  },
  invalidate(){generation++},
  dispose(){generation++;for(const layer of [...layers])dispose(layer);current=null},
 };
}
export function createArtworkUI({elements,motion,notify=()=>{},repository=createArtworkRepository(),fetcher=fetch}={}){
 const {stage,input,upload,remove,fit,status}=elements,view=createArtworkView({stage,motion});
 let selected=null,target=null,request=0,local=null,shown=null,manifest={};
 const ready=fetcher(new URL('./artwork.json',import.meta.url),{cache:'no-store'}).then(async r=>r.ok?r.json():{}).then(value=>{manifest=value&&typeof value==='object'?value:{}}).catch(()=>{});
 async function show(game){
  selected=game;view.invalidate();const version=++request;upload.disabled=!game;remove.hidden=true;fit.disabled=true;
  if(!game){status.textContent='Choose a game to add artwork.';await view.show(null,null);return}
  status.textContent='Loading artwork…';
  try{
   const [record]=await Promise.all([repository.load(game.id).catch(()=>null),ready]);if(version!==request)return;local=record;
   const published=publishedArtwork(manifest,game.id),art=record?.blob?{...record,source:'local'}:published?{...published,fit:record?.fit||published.fit}:null;shown=art;
   remove.hidden=!record?.blob;fit.disabled=!art;fit.textContent=art?.fit==='cover'?'FILL':'FIT';fit.setAttribute('aria-pressed',String(art?.fit==='cover'));
   status.textContent=art?(art.source==='local'?'Saved in this browser · '+art.name:'Collection artwork'):'Make it yours — add a cover, screenshot or poster.';
   await view.show(game,art);
  }catch(error){if(version!==request)return;status.textContent='Artwork unavailable. You can add a new image.';await view.show(game,null)}
 }
 upload.onclick=()=>{if(!selected)return;target=selected;input.value='';input.click()};
 input.onchange=async()=>{
  const file=input.files?.[0],game=target;if(!file||!game)return;upload.disabled=true;
  try{const image=await validateArtwork(file),previous=await repository.load(game.id).catch(()=>null);await repository.save(game.id,{...image,fit:previous?.fit||'contain',updated:Date.now()});notify('Artwork saved for '+game.name+'.');if(selected?.id===game.id)await show(game)}catch(error){notify(error.message)}finally{upload.disabled=!selected;input.value=''}
 };
 remove.onclick=async()=>{if(!selected)return;const game=selected;try{await repository.clear(game.id);notify('Personal artwork removed.');if(selected?.id===game.id)await show(game)}catch(error){notify(error.message)}};
 fit.onclick=async()=>{if(!selected||!shown)return;const game=selected,mode=shown.fit==='cover'?'contain':'cover';try{await repository.save(game.id,{...local,fit:mode});if(selected?.id===game.id)await show(game)}catch(error){notify(error.message)}};
 const fine=globalThis.matchMedia?.('(hover: hover) and (pointer: fine)');let frame=null,last=null;
 const reset=()=>{if(frame!==null)cancelAnimationFrame(frame);frame=null;stage.style.setProperty('--tilt-x','0deg');stage.style.setProperty('--tilt-y','0deg')};
 stage.addEventListener('pointermove',event=>{
  if(!fine?.matches||motion.reduced()||document.body.classList.contains('game-is-running')){reset();return}last=event;if(frame!==null)return;
  frame=requestAnimationFrame(()=>{frame=null;const box=stage.getBoundingClientRect();if(!box.width||!box.height)return;stage.style.setProperty('--tilt-y',((last.clientX-box.left)/box.width-.5)*5+'deg');stage.style.setProperty('--tilt-x',-((last.clientY-box.top)/box.height-.5)*4+'deg')});
 });
 stage.addEventListener('pointerleave',reset);window.addEventListener('jam-player-state',()=>{if(document.body.classList.contains('game-is-running'))reset()});window.addEventListener('pagehide',e=>{if(!e.persisted)view.dispose()});
 return {show,reset};
}
