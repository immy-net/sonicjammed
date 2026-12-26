import {resolveCDCutscene} from './cd-cutscene-catalogue.mjs?v=17';

// The owned engine requests a named movie. The media element streams only that
// file from the site's bundled clips; it does not preload the other five files.
export function createCDCutscenePlayer({video,overlay,title,status,playButton,skipButton,readClip,onSuspend,onResume,onChange=()=>{},onNotice=()=>{},clock=()=>Date.now()}){
 let current=null,serial=0,disposed=false,resuming=false,lastRequest=null,lastResult=null,resumeTask=Promise.resolve();
 const inspect=()=>({active:!!current,resuming,id:current?.slot.id||null,label:current?.slot.label||null,phase:current?.phase||(resuming?'resuming':'idle'),paused:!!current&&video.paused,canToggle:!!current?.url,lastRequest,lastResult});
 const changed=()=>onChange(inspect());
 function release(){video.pause();video.removeAttribute('src');video.load();if(current?.url?.startsWith('blob:'))URL.revokeObjectURL(current.url);if(current)current.url=null}
 async function finish(reason='skipped',{resume=true}={}){
  if(!current)return resumeTask;
  const previous=current;serial++;release();current=null;overlay.hidden=true;lastResult={id:previous.slot.id,reason};resuming=resume;changed();
  if(resume){resumeTask=Promise.resolve(resumeTask).catch(()=>{}).then(()=>{if(!disposed)return onResume(previous.lease)}).catch(error=>onNotice('The game could not resume: '+error.message)).finally(()=>{resuming=false;changed()});await resumeTask}
 }
 async function play(){
  const item=current;if(!item||disposed)return;
  if(!item.url){void load(item);return}
  item.hold=false;
  try{await video.play();if(current!==item||disposed)return;item.phase='playing';playButton.hidden=true;status.textContent='';changed()}
  catch(error){if(current!==item||disposed)return;if(item.hold){item.phase='paused';playButton.textContent='RESUME CUTSCENE';playButton.hidden=false;changed();return}const blocked=error.name==='NotAllowedError';item.phase=blocked?'ready':'error';status.textContent=blocked?'Press Play cutscene to enable its sound, or skip to continue.':'Playback could not start. Retry or skip to continue.';playButton.textContent=blocked?'PLAY CUTSCENE':'RETRY';playButton.hidden=false;playButton.focus?.();changed()}
 }
 async function load(item){
  const token=++serial;item.phase='loading';status.textContent='Loading cutscene…';playButton.hidden=true;changed();
  try{
   await item.lease?.ready;
   if(disposed||current!==item||serial!==token)return;
   const source=await readClip(item.slot.id);
   if(disposed||current!==item||serial!==token)return;
   if(!source){onNotice(item.slot.file+' is unavailable.');await finish('not-available');return}
   item.url=source;video.src=source;video.load();if(item.hold){item.phase='paused';playButton.textContent='RESUME CUTSCENE';playButton.hidden=false;status.textContent='Cutscene paused.';changed();return}await play();
  }catch(error){if(disposed||current!==item||serial!==token)return;item.phase='error';status.textContent='Cutscene could not load: '+error.message+'. Retry or skip to continue.';playButton.textContent='RETRY';playButton.hidden=false;changed()}
 }
 function request(name){
  const slot=resolveCDCutscene(name);if(!slot||disposed||resuming)return false;
  // A game is paused as soon as its first request arrives. Duplicate script
  // requests during the same frame must not restart the movie or acquire twice.
  if(current)return current.slot.id===slot.id;
  const lease=onSuspend();current={slot,lease,url:null,phase:'loading',hold:false,started:clock()};lastRequest=String(name);overlay.hidden=false;title.textContent=slot.label;video.focus?.();void load(current);return true;
 }
 async function togglePause(){
  if(!current)return {available:false,paused:false};
  if(!current.url)return {available:false,paused:true};
  if(video.paused)await play();else{current.hold=true;video.pause();current.phase='paused';playButton.textContent='RESUME CUTSCENE';playButton.hidden=false;changed()}
  return {available:!!current?.url,paused:!!current&&video.paused};
 }
 function onMediaChange(){if(!current)return;if(!video.paused){current.phase='playing';playButton.hidden=true}else if(current.phase==='playing'){current.phase='paused';playButton.textContent='RESUME CUTSCENE';playButton.hidden=false}changed()}
 function ended(){if(current&&video.ended)void finish('ended')}
 // Some hosts serve MP4s with the wrong type, or serve an error page instead.
 // Fetch the clip once: replay real MP4 bytes as video/mp4, else say why not.
 async function recover(item){
  item.recovered=true;const url=item.url,stale=()=>disposed||current!==item||item.url!==url;
  item.phase='error';status.textContent='Checking the video file…';playButton.textContent='RETRY';playButton.hidden=false;changed();
  try{
   const response=await fetch(url,{cache:'reload'});
   if(!response.ok)throw Error('the server returned '+response.status+' for '+url);
   const bytes=await response.arrayBuffer();if(stale())return;
   if(String.fromCharCode(...new Uint8Array(bytes.slice(4,8)))!=='ftyp')throw Error(url+' is not an MP4 (got '+bytes.byteLength+' bytes). Re-upload the videos/cd folder');
   item.url=URL.createObjectURL(new Blob([bytes],{type:'video/mp4'}));video.src=item.url;video.load();if(!item.hold)await play();
  }catch(error){if(stale())return;item.phase='error';status.textContent='Cutscene could not load: '+error.message+'.';playButton.textContent='RETRY';playButton.hidden=false;changed()}
 }
 function failed(){if(!current?.url||!video.error)return;if(!current.recovered&&!current.url.startsWith('blob:')){void recover(current);return}current.phase='error';status.textContent='This cutscene could not be loaded or played. Retry or skip to continue.';playButton.textContent='RETRY';playButton.hidden=false;changed()}
 video.addEventListener('play',onMediaChange);video.addEventListener('pause',onMediaChange);video.addEventListener('ended',ended);video.addEventListener('error',failed);
 video.volume=0.8;video.muted=false;
 playButton.onclick=()=>{if(current?.phase==='error'&&current.url)video.load();void play()};skipButton.onclick=()=>void finish('skipped');
 return {request,inspect,play,togglePause,skip:()=>finish('skipped'),stopForClose:()=>finish('closed',{resume:false}),pause(){if(current){current.hold=true;video.pause();if(current.url){current.phase='paused';playButton.textContent='RESUME CUTSCENE';playButton.hidden=false}changed()}},
  keydown(event){if(!current||event.ctrlKey||event.altKey||event.metaKey)return false;if(event.key==='Tab')return false;
   if(event.target?.closest?.('button,input,select')){event.stopImmediatePropagation();return false}
   event.preventDefault();event.stopImmediatePropagation();
   if(['Escape','Enter',' '].includes(event.key)&&!event.repeat&&clock()-current.started>=400)void finish('skipped');return true;
  },
  async dispose(){disposed=true;await finish('closed',{resume:false});video.removeEventListener('play',onMediaChange);video.removeEventListener('pause',onMediaChange);video.removeEventListener('ended',ended);video.removeEventListener('error',failed)},
 };
}
