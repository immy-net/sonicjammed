import {injectPlayerScripts} from './player-html.mjs';
export const WEBRETRO_BASE='https://cdn.jsdelivr.net/gh/BinBashBanana/webretro@master/';
export function prepareWebretroHTML(html,base,bridge){
 if(!html.includes('id="upload"')||!html.includes('assets/base.js'))throw Error('The upstream WebRetro page changed. Update the integration before launching.');
 const baseURL=new URL(base),bridgeURL=new URL(bridge);if(baseURL.protocol!=='https:'||!['https:','http:'].includes(bridgeURL.protocol))throw Error('Invalid emulator asset URL.');
 const escape=value=>value.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
 // Keep our origin and query parameters while scripts/assets resolve upstream.
 html=html.replace(/<base\b[^>]*>/gi,'').replace(/<script\b[^>]*src=["'][^"']*pwa\.js["'][^>]*>\s*<\/script>/gi,'');
 html=html.replace(/<head\b[^>]*>/i,tag=>tag+'<base href="'+escape(baseURL.href)+'">');
 return injectPlayerScripts(html,[new URL('./audio-unlock.js',bridgeURL).href,bridgeURL.href]);
}
export function stableRomName(game,record){if(!/^[a-f0-9]{40}$/.test(record.sha1))throw Error('The stored ROM has not been identified. Re-import it.');return game.id+'-'+record.sha1+'.'+game.ext[0]}
