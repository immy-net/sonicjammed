import {GAME_BY_ID,HOSTED} from './collection.mjs?v=31';
export function launchPlan(id,records=[],engines={}){
 const game=GAME_BY_ID[id];if(!game||game.kind==='pending')return {enabled:false,label:'ENGINE NEEDED'};
 if(game.kind==='hosted')return {enabled:true,label:'START ▷',kind:'hosted',url:HOSTED[id].url,controls:'Keyboard / gamepad · View or change bindings in the game’s controls settings. Files and saves are handled inside this hosted port.'};
 if(game.kind==='rom'){const ready=records.filter(r=>r.game===id&&r.kind==='rom'&&r.sha1).length===1;return {enabled:true,label:ready?'START ▷':'IMPORT ROM',import:!ready,kind:'webretro',url:'./webretro-runner.html?v=31&game='+encodeURIComponent(id),controls:'Controls → Keybinds shows keys · Click the game for audio · Save using WebRetro’s Saves / States menu before returning.'}}
 const ready=records.some(r=>r.game===id&&/\.(?:rsdk(?:\.xmf)?|data)$/i.test(r.name));return {enabled:!!engines[id],label:!engines[id]?'ENGINE NEEDED':ready?'START ▷':'SET UP GAME',import:!ready,kind:'native',url:'./native-player.html?v=32&game='+encodeURIComponent(id)};
}
