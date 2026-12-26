import {injectPlayerScripts} from './player-html.mjs';
try{
 const response=await fetch(new URL('./runner.html',import.meta.url),{cache:'no-store'});
 if(!response.ok)throw Error('The installed native player is missing. Keep runner.html and your existing engine files when applying this update.');
 const source=await response.text();if(!source.includes('runner.mjs')||!source.includes('<canvas'))throw Error('The installed native player is not the expected version.');
 const html=injectPlayerScripts(source,[new URL('./audio-unlock.js',import.meta.url).href]);
 window.jamAudioScope={kind:'native',autoUnlock:new URLSearchParams(location.search).get('game')!=='cd'};document.open();document.write(html);document.close();
}catch(error){document.getElementById('status').textContent=error.message||String(error)}
