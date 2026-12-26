export const normaliseMusicName=value=>String(value||'').normalize('NFKD').toLowerCase().replace(/\.[a-z0-9]{2,5}$/,'').replace(/^\s*\d+[\s._-]+/,'').replace(/[^a-z0-9]+/g,'');
export function matchLocalMusic(file,tracks,album){
 const name=normaliseMusicName(file.name),candidates=tracks.filter(track=>!album||track.album===album);
 const ids=candidates.filter(track=>new RegExp('(?:^|\\D)'+String(track.id).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:\\D|$)').test(file.name));if(ids.length===1)return ids[0];
 const exact=candidates.filter(track=>normaliseMusicName(track.title)===name);return exact.length===1?exact[0]:null;
}
export function shuffled(values,random=Math.random){const result=[...values];for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]]}return result}
export class MusicQueue{
 constructor(){this.ids=[];this.index=-1}
 load(ids,start){this.ids=[...ids];this.index=this.ids.length?Math.max(0,this.ids.indexOf(start)):-1;return this.current}
 get current(){return this.ids[this.index]||null}
 next(wrap=false){if(this.index+1>=this.ids.length){if(wrap&&this.ids.length){this.index=0;return this.current}return null}return this.ids[++this.index]}
 ended(repeat='off'){if(!this.current)return null;if(repeat==='one')return this.current;return this.next(repeat==='all')}
 previous(){if(this.index<=0)return this.current;return this.ids[--this.index]}
 append(id){this.ids.push(id);if(this.index<0)this.index=0}
 move(from,to){if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=this.ids.length||to>=this.ids.length)return;const current=this.index;const [id]=this.ids.splice(from,1);this.ids.splice(to,0,id);if(current===from)this.index=to;else if(from<current&&to>=current)this.index--;else if(from>current&&to<=current)this.index++}
}
export function addToPlaylist(playlist,ids){return {...playlist,tracks:[...new Set([...playlist.tracks,...ids])]}}
export function movePlaylistTrack(playlist,index,direction){const tracks=[...playlist.tracks],to=index+direction;if(to>=0&&to<tracks.length)[tracks[index],tracks[to]]=[tracks[to],tracks[index]];return {...playlist,tracks}}
export function formatMusicTime(seconds){if(!Number.isFinite(seconds)||seconds<0)return '0:00';return Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')}
