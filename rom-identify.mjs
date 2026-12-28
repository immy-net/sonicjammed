import {GAMES,SYSTEMS,GAME_BY_ID} from './collection.mjs?v=31';
const BASE='https://cdn.jsdelivr.net/gh/libretro/libretro-database@master/metadat/no-intro/';
export const normaliseTitle=value=>value.toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]/g,'');
export function parseDat(text,system){
 const slots=GAMES.filter(g=>g.kind==='rom'&&g.system===system),records=[];
 for(const match of text.matchAll(/\bgame\s*\(\s*([\s\S]*?)^\s*\)\s*$/gm)){
  const block=match[1],name=block.match(/^\s*name\s+"([^"\r\n]+)"/m)?.[1],sha1=block.match(/\bsha1\s+([a-f0-9]{40})\b/i)?.[1]?.toLowerCase(),size=Number(block.match(/\bsize\s+(\d+)/)?.[1]);
  if(!name||!sha1||!size)continue;
  const title=normaliseTitle(name.split(' (')[0]),game=slots.find(g=>g.titles.some(t=>normaliseTitle(t)===title));
  if(game)records.push({game:game.id,name,sha1,size,system});
 }
 return records;
}
const pending=new Map();
export async function fetchDatabase(system,{fetcher=fetch,readCache=async()=>null,writeCache=async()=>{}}={}){
 if(!SYSTEMS[system])throw Error('Unsupported system.');
 if(!pending.has(system))pending.set(system,(async()=>{
  const cache=await readCache('rom-dat-v1:'+system).catch(()=>null);if(cache?.length)return cache;
  const response=await fetcher(BASE+encodeURIComponent(SYSTEMS[system].dat));
  if(!response.ok)throw Error('Could not load the ROM identification database. Check your connection and retry.');
  const rows=parseDat(await response.text(),system);if(!rows.length)throw Error('The ROM identification database could not be read. No ROM was stored.');
  await writeCache('rom-dat-v1:'+system,rows).catch(()=>{});return rows;
 })().catch(error=>{pending.delete(system);throw error}));return pending.get(system);
}
export async function fingerprint(data){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1',data)),b=>b.toString(16).padStart(2,'0')).join('')}
export function matchRom(rows,sha1,size,expectedId){
 const matches=rows.filter(r=>r.sha1===sha1&&r.size===size),found=matches.find(r=>!expectedId||r.game===expectedId);if(found)return found;
 if(matches.length)throw Error(`That is ${matches[0].name}, not ${GAME_BY_ID[expectedId]?.name||'the selected game'}. Select its game slot and import it there.`);
 throw Error('This dump is not recognised for the selected game. All database regions and revisions are allowed; use a clean, uncompressed ROM. Patched ROMs and interleaved SMD files are outside the catalogue.');
}
export function normaliseRom(data,system){return ['gg','sms'].includes(system)&&data.length%16384===512?data.subarray(512):data}
export async function identifyRom(file,game,options){
 if(game.kind!=='rom')throw Error('Not a ROM game.');
 const maxBytes=SYSTEMS[game.system]?.maxRomBytes||32*1024*1024;
 if(!file.size||file.size>maxBytes)throw Error(`Expected an uncompressed cartridge ROM up to ${maxBytes/(1024*1024)} MB.`);
 if(game.system==='nds'&&!/\.nds$/i.test(file.name))throw Error('Choose an uncompressed Nintendo DS cartridge file ending in .nds.');
 const data=normaliseRom(new Uint8Array(await file.arrayBuffer()),game.system),sha1=await fingerprint(data),rows=await fetchDatabase(game.system,options),match=matchRom(rows,sha1,data.length,game.id);return {...match,data};
}
export function resetDatabaseCache(){pending.clear()}
