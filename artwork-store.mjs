import {GAME_BY_ID} from './collection.mjs?v=31';
import {readSetting,writeSetting} from './rom-store.mjs';
export const ARTWORK_LIMIT=10*1024*1024;
export const ARTWORK_KEY='artwork:v1:';
export function sniffImage(bytes){
 if(bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71&&bytes[4]===13&&bytes[5]===10&&bytes[6]===26&&bytes[7]===10)return 'image/png';
 if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';
 const text=new TextDecoder('ascii').decode(bytes);
 if(text.startsWith('RIFF')&&text.slice(8,12)==='WEBP')return 'image/webp';
 if(text.slice(4,8)==='ftyp'&&/avif|avis/.test(text.slice(8,64)))return 'image/avif';
 throw Error('Choose a PNG, JPG, WebP or AVIF image.');
}
export function decodeImage(url){return new Promise((resolve,reject)=>{
 const image=new Image();image.decoding='async';image.onload=()=>resolve({image,width:image.naturalWidth,height:image.naturalHeight});image.onerror=()=>reject(Error('That image could not be opened.'));image.src=url;
})}
export async function validateArtwork(file,{decode=decodeImage,makeURL=blob=>URL.createObjectURL(blob),revoke=url=>URL.revokeObjectURL(url)}={}){
 if(!file?.size||file.size>ARTWORK_LIMIT)throw Error('Choose an image up to 10 MB.');
 const type=sniffImage(new Uint8Array(await file.slice(0,64).arrayBuffer())),blob=new Blob([file],{type}),url=makeURL(blob);
 try{const size=await decode(url);if(!size.width||!size.height||size.width*size.height>40000000)throw Error('Choose artwork smaller than 40 megapixels.');return {blob,name:file.name||'Artwork',width:size.width,height:size.height}}finally{revoke(url)}
}
export function publishedArtwork(value,id,base=new URL('./',import.meta.url)){
 const entry=value?.[id],src=typeof entry==='string'?entry:entry?.src;
 if(!src||!GAME_BY_ID[id]||!/^\.\/artwork\/[a-zA-Z0-9_./ -]+\.(?:png|jpe?g|webp|avif)$/i.test(src)||src.includes('..'))return null;
 const url=new URL(src,base);if(url.origin!==new URL(base).origin)return null;
 return {src:url.href,fit:entry?.fit==='cover'?'cover':'contain',name:'Collection artwork',source:'published'};
}
export function createArtworkRepository({read=readSetting,write=writeSetting}={}){
 const cache=new Map();const key=id=>{if(!GAME_BY_ID[id])throw Error('Unknown artwork game.');return ARTWORK_KEY+id};
 return {
  load(id){if(!cache.has(id))cache.set(id,Promise.resolve().then(()=>read(key(id))));return cache.get(id)},
  async save(id,record){await write(key(id),record);cache.set(id,Promise.resolve(record));return record},
  async clear(id){await write(key(id),null);cache.set(id,Promise.resolve(null))},
 };
}
