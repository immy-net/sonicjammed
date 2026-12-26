export const CD_CUTSCENES=[
 {id:'opening-jp',file:'Opening.mp4',label:'Opening · JP'},
 {id:'opening-us',file:'OpeningUS.mp4',label:'Opening · US'},
 {id:'good-jp',file:'Good_Ending.mp4',label:'Good ending · JP'},
 {id:'good-us',file:'Good_EndingUS.mp4',label:'Good ending · US'},
 {id:'bad-jp',file:'Bad_Ending.mp4',label:'Bad ending · JP'},
 {id:'bad-us',file:'Bad_EndingUS.mp4',label:'Bad ending · US'},
];
export function resolveCDCutscene(name){
 const base=String(name||'').replace(/\\/g,'/').split('/').pop().replace(/\.(?:mp4|ogv|rsv)$/i,'').toLowerCase().replace(/[_\s-]/g,'');
 return CD_CUTSCENES.find(item=>item.file.replace(/\.mp4$/i,'').toLowerCase().replace(/_/g,'')===base)||null;
}
export function cdCutsceneURL(id){const slot=CD_CUTSCENES.find(item=>item.id===id);return slot?new URL('./videos/cd/'+slot.file,import.meta.url).href:null}
