export function defaultBindings(game){
 const map={Up:'↑',Down:'↓',Left:'←',Right:'→',Start:'Enter',Select:'Right Shift',A:'A',B:'S',X:'D',Y:'Z',L:'Q',R:'E'};
 if(game.system==='md')Object.assign(map,{Y:'A',B:'S',A:'D',X:'Z'});
 if(['sms','gg','ngp'].includes(game.system))Object.assign(map,{B:'A',A:'S',Y:'D',X:'Z'});
 return Object.entries(map).map(([action,key])=>({action,key}));
}
export function controlRows(game,bindings=defaultBindings(game)){
 if(game.kind==='native')return [['Move','↑ ↓ ← →'],['Jump / action','A / S / D / Z'],['Start / pause','Enter'],['Save / exit','Return to menu']];
 if(game.id==='s3')return [['Move','↑ ↓ ← →'],['Jump / ability','Q / A / S / D'],['Start / pause','Enter'],['Special','W'],['Save','In game']];
 if(game.id==='mania')return [['Move','In-game controls'],['Jump / action','In-game controls'],['Start / pause','In-game controls'],['Save','In game']];
 if(game.id==='s4')return [['Move','Help & Options'],['Jump / homing','Help & Options'],['Menus','Mouse / game controls'],['Save','In game']];
 const map=Object.fromEntries(bindings.map(r=>[r.action,r.key]));
 const directions=['Up','Down','Left','Right'].filter(k=>map[k]).map(k=>map[k]).join(' / ');
 const buttonNames=game.system==='md'?[['A','Y'],['B','B'],['C','A']]:game.system==='nds'?[['A','A'],['B','B'],['X','X'],['Y','Y'],['L','L'],['R','R']]:game.system==='gba'?[['A','A'],['B','B'],['L','L'],['R','R']]:[['1','B'],['2','A']];
 const buttons=buttonNames.filter(([,key])=>map[key]).map(([label,key])=>label+'='+map[key]).join(' · ');
 const rows=[['Move',directions||'View controls'],['Actions',buttons||'View controls'],['Start / pause',map.Start||'View controls']];
 if(game.system==='nds')rows.push(['Touch screen','Click or tap the lower DS screen']);
 return [...rows,['Save','Saves / States menu']];
}
export function controlsSummary(game){return controlRows(game).map(([label,key])=>label+': '+key).join(' · ')}
export function parseBindingRows(rows){
 const aliases={'up':'Up','down':'Down','left':'Left','right':'Right','a':'A','b':'B','x':'X','y':'Y','l':'L','r':'R','start':'Start','select':'Select','pause':'Pause','menu':'Menu','startpause':'Start','menutoggle':'Menu','pausetoggle':'Pause','lshoulder':'L','rshoulder':'R'};
 const result=[];
 for(const row of rows){
  if(!Array.isArray(row)||row.length<2)continue;
  const raw=String(row[0]);if(/player[ _-]*2|\bp2\b/i.test(raw))continue;
  const name=raw.toLowerCase().replace(/\([^)]*\)/g,'').replace(/^input[_\s-]*/,'').replace(/player[_\s-]*1[_\s-]*|\bp1\b/,'').replace(/button|d-pad|dpad/g,'').replace(/[^a-z0-9]+/g,'').trim();
  const action=aliases[name],key=String(row[1]).replace(/\s+/g,' ').trim();if(action&&key&&key.length<60)result.push({action,key});
 }
 return result;
}
export function createControlBar(container,game,{onAudio,onControls,onPause,onMute,openURL}={}){
 container.replaceChildren();container.classList.add('unified-controls');
 const legend=document.createElement('div');legend.className='control-legend';const fields=[];
 for(const [label,value] of controlRows(game)){const item=document.createElement('span'),name=document.createElement('b'),key=document.createElement('span');item.className='control-item';name.textContent=label;key.className='control-value';key.textContent=value;item.append(name,key);legend.append(item);fields.push({name,key})}
 const actions=document.createElement('div');actions.className='control-actions';
 const button=(label,action)=>{const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=label;b.onclick=action;actions.append(b);return b};
 button('CONTROLS',onControls);button(game.kind==='hosted'?'AUDIO HELP':'ENABLE AUDIO',onAudio);
 const muteButton=onMute?button(game.kind==='hosted'?'GAME AUDIO':'MUTE GAME',onMute):null;
 const pauseButton=game.kind==='native'||game.kind==='rom'?button('PAUSE / RESUME',onPause):null;
 if(pauseButton){pauseButton.disabled=true;pauseButton.title='Available when the engine exposes a safe pause API. Enter pauses in-game.'}
 if(openURL){const link=document.createElement('a');link.href=openURL;link.target='_blank';link.rel='noopener noreferrer';link.textContent='OPEN SEPARATELY ↗';actions.append(link)}
 const status=document.createElement('p');status.className='player-audio-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 status.textContent=game.kind==='hosted'?'Sound: click inside the game after it loads.':'Sound: start the game, then click its screen or Enable audio.';
 container.append(legend,actions,status);
 return {
  setAudio(value){const labels={waiting:'Sound: start the game first.',running:'Audio engine running · If silent, check game volume and browser tab mute.',blocked:'Sound blocked · Use Enable audio; if needed, click the in-screen audio button.',paused:'Sound paused with the player.',closed:'Audio device closed · Restart this player.',error:'Sound could not resume · Click inside the game and retry.'};status.textContent=(typeof value?.detail==='string'&&value.detail.length<=300?value.detail:labels[value?.state])||'Sound: click inside the game to enable audio.'},
  setMessage(text){status.textContent=text},
  setMuted(value){if(muteButton&&game.kind!=='hosted'){muteButton.disabled=!value?.available;muteButton.textContent=value?.muted?'UNMUTE GAME':'MUTE GAME';muteButton.setAttribute('aria-pressed',String(!!value?.muted))}},
  setPause(value){if(pauseButton){pauseButton.disabled=!value?.available;pauseButton.textContent=value?.paused?'RESUME':'PAUSE';pauseButton.setAttribute('aria-pressed',String(!!value?.paused))}},
  setBindings(bindings){const rows=controlRows(game,bindings);rows.forEach(([label,value],i)=>{if(fields[i]){fields[i].name.textContent=label;fields[i].key.textContent=value}})},
 };
}
