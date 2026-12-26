import {injectPlayerScripts} from './player-html.mjs?v=12';
try{
 const response=await fetch(new URL('./runner.html',import.meta.url),{cache:'no-store'});
 if(!response.ok)throw Error('The installed native player is missing. Keep runner.html and your existing engine files when applying this update.');
 const source=await response.text();if(!source.includes('runner.mjs')||!source.includes('<canvas'))throw Error('The installed native player is not the expected version.');
 const html=injectPlayerScripts(source,['./native-compat.js?v=12','./audio-unlock.js?v=12','./player-bridge.js?v=12'].map(path=>new URL(path,import.meta.url).href));
 const game=new URLSearchParams(location.search).get('game');window.jamAudioScope={kind:'native',game,autoUnlock:game!=='cd'};document.open();document.write(html);document.close();
}catch(error){document.getElementById('status').textContent=error.message||String(error)}
