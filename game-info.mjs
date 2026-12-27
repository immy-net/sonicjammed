// [released, developer, trivia[], source]. Publisher is Sega unless noted. Researched December 2026.
const W='https://en.wikipedia.org/wiki/',DE='https://de.wikipedia.org/wiki/Liste_der_Sonic-the-Hedgehog-Spiele',HC='https://www.hardcoregaming101.net/';
const remaster=['2013 (mobile)','Christian Whitehead and Simon “Stealth” Thomley',['A remake of the Mega Drive game built in Whitehead’s Retro Engine.'],'https://wikipedia.com/wiki/Star_Engine'];
export const INFO={
 s1:remaster,s2:remaster,
 cd:['2011 (remaster of the 1993 original)','Christian Whitehead (Retro Engine)',['Whitehead’s proof-of-concept video of Sonic CD running on an iPhone led to this release.','The 1993 Sega CD original had a different soundtrack in the US, composed by Spencer Nilsen and David Young.'],'https://vgmdb.net/product/1101'],
 s3:['Fan remaster of the 1994 games','Sonic 3 A.I.R. fan project',['Sonic 3 and Sonic & Knuckles were planned as one game but released separately.'],W+'Sonic_the_Hedgehog_3'],
 s4:['October 2010','Sega',['It was called Project Needlemouse during development.'],W+'List_of_Sonic_the_Hedgehog_video_games'],
 mania:['15 August 2017 (Japan 16 August)','Christian Whitehead, Headcannon, PagodaWest Games',['The expanded Sonic Mania Plus followed in July 2018.'],W+'List_of_Sonic_the_Hedgehog_video_games'],
 'md-sonic1':['23 June 1991 (North America); July 1991 (Europe, Japan)','Sonic Team',['It was re-released on Game Boy Advance in 2006 as Sonic the Hedgehog Genesis.'],W+'List_of_Sonic_the_Hedgehog_video_games'],
 'md-sonic2':['21 November 1992 (Japan); 24 November (elsewhere)','Sonic Team / Sega Technical Institute',['Its Western launch was marketed as “Sonic 2sday”.','Locked on to Sonic & Knuckles, it lets you play as Knuckles.'],'https://sonic.fandom.com/wiki/Sonic_the_Hedgehog_2'],
 'md-sonic3':['February 1994 (North America, Europe); May 1994 (Japan)','Sonic Team / Sega Technical Institute',['Michael Jackson composed portions of the music but left the project and went uncredited. Sources differ on how much remains.'],W+'Sonic_the_Hedgehog_3'],
 'md-knuckles':['18 October 1994 (North America)','Sega Technical Institute',['The cartridge’s lock-on slot accepts Sonic 2 or Sonic 3.'],'https://wikipedia.com/wiki/Blue_Sphere'],
 'md-sonic3k':['1994 (two cartridges combined)','Sonic Team / Sega Technical Institute',['The two halves were planned as one game, split because of time and cartridge size limits.'],W+'Sonic_the_Hedgehog_3'],
 'md-3d':['November 1996','Traveller’s Tales / Sonic Team',['Most programming went to the British studio Traveller’s Tales while Sonic Team worked on Nights into Dreams.'],'https://es.wikipedia.org/wiki/Sonic_3D_Blast'],
 'md-spinball':['November 1993 (West); December 1993 (Japan)','Sega Technical Institute',['Sega commissioned it to have a Sonic game out for the 1993 holiday season.'],DE],
 spinball8:['1994 to 1995, depending on system and region','Sega',['An 8-bit version of the Mega Drive spin-off.'],DE],
 meanbean:['Late 1993 to 1994, depending on system and region','Compile (8-bit and Mega Drive)',['It is a Western reworking of the puzzle game Puyo Puyo, with characters based on a Sonic cartoon.'],HC+'segasonic-bros/'],
 sonic8:['October 1991 (West); December 1991 (Japan, Game Gear)','Ancient',['Ancient was founded by composer Yuzo Koshiro for this project. He also wrote its music.'],W+'Sonic_the_Hedgehog_(8-bit_video_game)'],
 sonic28:['October to November 1992','Aspect',['Unlike the first 8-bit game, made by Ancient, this one was developed by Aspect.'],W+'Sonic_the_Hedgehog_2_(8-bit_video_game)'],
 chaos:['October to November 1993','Aspect',['It is titled Sonic & Tails in Japan.','It is largely based on the Master System version of Sonic 2.'],W+'Sonic_Chaos'],
 trouble:['November 1994','Aspect',['It introduced Fang the Sniper and was Knuckles’ first 8-bit appearance.'],HC+'sonic-the-hedgehog-triple-trouble/'],
 blast:['November to December 1996','Aspect',['In Japan it was released as G Sonic.'],W+'Sonic_Blast'],
 drift:['1994','Sega',['A Game Gear racing spin-off.'],DE],drift2:['1995','Sega',['The sequel to Sonic Drift.'],DE],
 labyrinth:['1995','Minato Giken',['It is played from an isometric viewpoint.'],'https://de.wikipedia.org/wiki/Sonic_PC_Collection'],
 tails:['September 1995','Aspect',['One of two Game Gear games starring Tails in 1995.'],DE],
 skypatrol:['April 1995 (Japan only)','SIMS / JSH',['It had no Western release at the time.'],DE],
 adv:['20 December 2001 (Japan); February 2002 (North America)','Dimps / Sonic Team',['Several Dimps staff had worked on Sonic Pocket Adventure.'],W+'Sonic_Advance'],
 adv2:['19 December 2002 (Japan); March 2003 (West)','Dimps / Sonic Team',['Dimps returned to develop this sequel.'],DE],
 adv3:['June 2004','Dimps / Sonic Team',['The third and last of the Advance platformers.'],'https://en.wikipedia.org/wiki/List_of_Sonic_Team_games'],
 battle:['4 December 2003 (Japan); 2004 (West)','Sonic Team',['A fighting spin-off.'],DE],
 pinball:['2003','Sonic Team / Jupiter',['Some later bundles of Sonic Advance included it.'],HC+'sonic-advance/'],
 genesis:['2006','Sega',['A Game Boy Advance version of the 1991 original.'],W+'List_of_Sonic_the_Hedgehog_video_games'],
 pocket:['Late 1999 to 2000, depending on region','Sonic Team / SNK',['Its reception helped Dimps staff win the job of making Sonic Advance.'],'https://giantbomb.com/wiki/Games/Sonic_Advance/Releases']
};
const alias={'sms-sonic1':'sonic8','gg-sonic1':'sonic8','sms-sonic2':'sonic28','gg-sonic2':'sonic28','sms-chaos':'chaos','gg-chaos':'chaos','gg-trouble':'trouble','sms-blast':'blast','gg-blast':'blast','sms-spinball':'spinball8','gg-spinball':'spinball8','md-meanbean':'meanbean','sms-meanbean':'meanbean','gg-meanbean':'meanbean','gg-drift':'drift','gg-drift2':'drift2','gg-labyrinth':'labyrinth','gg-tails':'tails','gg-skypatrol':'skypatrol','gba-advance':'adv','gba-advance2':'adv2','gba-advance3':'adv3','gba-battle':'battle','gba-pinball':'pinball','gba-genesis':'genesis','ngp-pocket':'pocket'};
export const infoFor=id=>INFO[alias[id]||id]||null;
if(typeof document!=='undefined'){
 const make=(tag,text,cls)=>{const el=document.createElement(tag);if(text)el.textContent=text;if(cls)el.className=cls;return el};
 const open=make('button','ⓘ HISTORY & TRIVIA','secondary'),dialog=make('dialog'),top=make('div','','dialog-top'),title=make('h2'),close=make('button','×','close'),body=make('div','','dialog-content'),select=document.getElementById('files-game');
 open.id='game-info';open.type=close.type='button';close.setAttribute('aria-label','Close game history');top.append(title,close);dialog.append(top,body);document.body.append(dialog);
 document.getElementById('game-subtitle').after(open);close.onclick=()=>dialog.close();
 open.onclick=()=>{const info=infoFor(select.value);if(!info)return;const [released,developer,trivia,source]=info;title.textContent=document.getElementById('game-title').textContent;const link=make('a','Source');link.href=source;link.target='_blank';link.rel='noopener';body.replaceChildren(make('p','Released: '+released),make('p','Developer: '+developer),...trivia.map(text=>make('p',text)),link);dialog.showModal()};
 const update=()=>{open.hidden=!infoFor(select.value)};window.addEventListener('jam-selection',update);update();
}
