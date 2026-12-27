// Runs inside the native player: mirrors the controller to key presses for Sonic 1, 2 and CD.
import {KEYS,loadMap,pressed} from './pad-map.mjs';
let held=new Set();
function send(type,name){const [key,code,keyCode]=KEYS[name];(document.getElementById('canvas')||document.body).dispatchEvent(new KeyboardEvent(type,{key,code,keyCode,which:keyCode,bubbles:true,cancelable:true}))}
function frame(){const pad=[...navigator.getGamepads()].find(Boolean),blocked=window.JamGamepads?.inspect().blocked||document.hidden,now=pad&&!blocked?pressed(pad,loadMap()):new Set();
 for(const k of held)if(!now.has(k))send('keyup',k);for(const k of now)if(!held.has(k))send('keydown',k);held=now;requestAnimationFrame(frame)}
requestAnimationFrame(frame);
