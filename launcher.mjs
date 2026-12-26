import { PLAYABLE } from './catalogue.mjs';
const $ = s => document.querySelector(s);
const manifest = await fetch('./engines.json', {cache:'no-store'}).then(r => r.ok ? r.json() : {}).catch(() => ({}));
let frame = null;
let closing = false;
const start = $('#start-game');
const state = $('#engine-state');
function update() {
  const g = window.jam?.selectedGame();
  const game = PLAYABLE[g?.id];
  const runtime = game && manifest[g.id];
  start.disabled = !runtime || !!frame;
  const files=window.jam?.filesFor(g?.id)||[];
  const ready=files.some(f=>/\.rsdk(?:\.xmf)?$/i.test(f.name));
  start.textContent = !game ? 'LATER' : !runtime ? 'ENGINE NEEDED' : ready ? 'START ▷' : 'SET UP GAME';
  state.textContent = !game ? 'PLAYBACK: PLANNED FOR LATER' : runtime ? 'BROWSER ENGINE INCLUDED' : 'ENGINE NOT INCLUDED';
}
window.addEventListener('jam-selection', update);
start.onclick = () => {
  const id = window.jam.selectedGame().id;
  if (!PLAYABLE[id] || frame) return;
  if(!window.jam.filesFor(id).some(f=>/\.rsdk(?:\.xmf)?$/i.test(f.name))){window.jam.openImport();return;}
  $('#player-title').textContent = PLAYABLE[id].title;
  frame = document.createElement('iframe');
  frame.title = PLAYABLE[id].title;
  frame.allow = 'autoplay; fullscreen; gamepad';
  frame.src = './runner.html?game=' + encodeURIComponent(id);
  $('#player-frame').append(frame);
  $('#player').hidden = false;
  $('#return-menu').focus();
  update();
};
function removeFrame() {
  frame?.remove(); frame = null; closing = false;
  $('#player').hidden = true;
  $('#return-menu').disabled = false;
  $('#force-exit').hidden = true;
  $('#return-menu').textContent = 'RETURN TO MENU';
  update(); start.focus();
}
$('#return-menu').onclick = () => {
  if (!frame || closing) return;
  closing = true;
  $('#return-menu').disabled = true;
  $('#return-menu').textContent = 'SAVING…';
  frame.contentWindow.postMessage({type:'jam-close'}, location.origin);
  // Deliberately do not destroy a frame on timeout: a save flush may be in flight.
  setTimeout(() => {
    if (!closing) return;
    $('#return-menu').disabled = false;
    $('#return-menu').textContent = 'SAVE TAKING TOO LONG — RETRY';
    closing = false;
    $('#force-exit').hidden = false;
  }, 15000);
};
window.addEventListener('message', e => {
  if (e.origin !== location.origin || e.source !== frame?.contentWindow) return;
  if (e.data?.type === 'jam-closed') removeFrame();
  if (e.data?.type === 'jam-close-error') {
    closing = false; $('#return-menu').disabled = false;
    $('#return-menu').textContent = 'RETRY RETURN TO MENU';
  }
});
update();
window.jamPlay=()=>start.click();

$('#force-exit').onclick = () => { if(confirm('Force exit? Recent progress may be lost because the engine has not confirmed its save flush.')) removeFrame(); };
