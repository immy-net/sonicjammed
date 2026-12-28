// The addresses come from the debug symbols of the engine builds in this collection.
// Install only after checking the exact bytes given to Emscripten.
const V4 = Object.freeze({
 player: 3523488, entity: 3523488, names: 5087408, playerIndex: 5103800,
 stageMode: 5989232, stageList: 5989348, act: 5989352, clock: 5989332,
 cameraTarget: 153200,
 x: 0, y: 4, vx: 8, vy: 12, speed: 16, angle: 216, cameraLag: 64,
 gravity: 267, control: 261, tileCollisions: 265, left: 268, right: 269, press: 272, hold: 273,
 type: 250, state: 212, direction: 254, animation: 256, previousAnimation: 257,
 animationFrame: 258, animationTimer: 232, animationSpeed: 236,
 ground: 10, rollPose: 10, rollSink: 5, sfx: 432784, sfxCount: 431604,
});
const PROFILES = Object.freeze({
 s1: {...V4,jump: 11, rollJump: 14, roll: 13, hash: 'f7a64cdc277e28deec2385ee76d1df9f3efed0bed2bdf219c4808994076847d3'},
 s2: {...V4,jump: 12, rollJump: 15, roll: 14, rollSink: 4, hash: '0d45affeb187d9bfa968e83d5d8cb52ae9ce2967a6feb37ddfdf012f4cd1845a'},
 cd: {
  player: 8167392, entity: 7797808, names: 7878320, playerIndex: 8167688,
  stageMode: 8375616, stageList: 8375740, act: 8375744, clock: 8375724,
  cameraTarget: 297136, gameMode: 8177360,
  x: 4, y: 8, vx: 12, vy: 16, speed: 20, angle: 32, cameraLag: 44,
  gravity: 135, control: 80, tileCollisions: 125, left: 127, right: 128, press: 131, hold: 132,
  boundEntity: 144, type: 56, state: 58, direction: 61, animation: 64, previousAnimation: 65,
  animationFrame: 66, animationTimer: 48, animationSpeed: 52,
  ground: 12, jump: 13, roll: 14, rollPose: 10, rollSink: 5,
  sfx: 580144, sfxCount: 578964,
  hash: '85272110646c547c24627e5e3889558e4b70fc5cf836f75d170df02986542e22',
 },
});
const PIXEL = 65536;
export const CHARGE_FRAMES = 20;

export async function loadDropDashWasm(game,url){
 const profile=PROFILES[game];
 if(!profile||!globalThis.crypto?.subtle)throw Error('Drop Dash needs a verified native engine.');
 const response=await fetch(url);
 if(!response.ok)throw Error('Could not load the Drop Dash engine.');
 const bytes=new Uint8Array(await response.arrayBuffer());
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 const hex=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
 if(hex!==profile.hash)throw Error('This native engine version has no Drop Dash profile.');
 return bytes;
}

// Mania adds a fraction of the new ground speed to a directional boost.
// Reversing on level ground discards that momentum. Slopes retain half of it.
export function dropDashSpeed({speed,vx,angle,facing}){
 const sign=facing<0?-1:1, base=8*PIXEL, cap=12*PIXEL;
 const opposite=Math.sign(vx)!==0&&Math.sign(vx)!==sign;
 const momentum=opposite?(angle===0?0:speed>>1):speed>>2;
 return Math.max(-cap,Math.min(cap,sign*base+momentum));
}

export function createDropDashCharge(){
 let previous=null, jumping=false, released=false, frames=0;
 function reset(){
  previous=null; jumping=false; released=false; frames=0;
 }
 return {
  reset,
  update(next){
   if(!next){reset();return null;}
   if(previous&&previous.act===next.act){
    // The level clock can be stopped during valid player movement. A paused
    // engine leaves both the timer and the player's flight unchanged.
    if(previous.clock===next.clock&&previous.x===next.x&&previous.y===next.y&&
       previous.vx===next.vx&&previous.vy===next.vy&&previous.air===next.air&&
       previous.held===next.held&&previous.pressed===next.pressed)return null;
    const clockContinues=previous.clock===next.clock||(previous.clock+1)%60===next.clock;
    if(!clockContinues||Math.abs(previous.x-next.x)>64*PIXEL||Math.abs(previous.y-next.y)>64*PIXEL)reset();
   }else reset();
   let action=null;
   if(next.air){
    if(previous?.ground&&next.pressed&&next.vy<0)jumping=true;
    if(jumping){
     if(!next.held){released=true;frames=0;}
     else if(frames>0||(released&&next.pressed)){
      if(frames===CHARGE_FRAMES)action='holding';
      else if(++frames===CHARGE_FRAMES)action='charged';
     }
    }
   }else{
    if(next.ground&&previous?.air&&frames===CHARGE_FRAMES&&next.held)action='launch';
    jumping=false;released=false;frames=0;
   }
   previous=next;
   return action;
  },
 };
}

function labelAt(engine,offset,limit){
 const view=engine.HEAPU8, max=Math.min(view.length,offset+limit);
 let label='';
 for(let i=offset;i<max&&view[i];i++)label+=String.fromCharCode(view[i]);
 return label;
}

export function createNativeDropDash(game,engine){
 const p=PROFILES[game], charge=createDropDashCharge();
 if(!p)throw Error('No Drop Dash profile for this game.');
 const cd=game==='cd';
 // RSDKv3 stores movement in the player and animations in its bound entity.
 // RSDKv4 stores both in the same entity.
 const word=address=>engine.HEAP32[address>>2];
 const byte=address=>engine.HEAPU8[address];
 const putWord=(address,value)=>{engine.HEAP32[address>>2]=value;};
 const putByte=(address,value)=>{engine.HEAPU8[address]=value;};
 let launches=0,sfxCount=-1,chargeSlot=-1,releaseSlot=-1;
 function playDashSound(cue){
  const count=Math.min(word(p.sfxCount),256);
  if(count!==sfxCount){
   sfxCount=count;
   chargeSlot=-1;releaseSlot=-1;
   for(let i=0;i<count;i++){
    const name=labelAt(engine,p.sfx+i*76,64).toLowerCase().replace(/[^a-z]/g,'');
    if(chargeSlot<0&&/^(?:global)?(?:charge|spindashcharge)(?:wav|ogg)?$/.test(name))chargeSlot=i;
    if(releaseSlot<0&&/^(?:global)?(?:release|spindashrelease|spindashlaunch)(?:wav|ogg)?$/.test(name))releaseSlot=i;
   }
  }
  const slot=cue==='charge'?chargeSlot:releaseSlot;
  if(slot>=0)engine.asm.jamPlaySfx?.(slot,0);
 }
 function sample(){
  if(word(p.stageMode)!==1||word(p.stageList)!==1||
     word(p.cameraTarget)!==0||(cd&&word(p.gameMode)!==1))return null;
  const selected=word(p.playerIndex);
  if(selected!==0&&(cd||selected!==3))return null;
  if(cd&&word(p.player+p.boundEntity)!==p.entity)return null;
  const type=byte(p.entity+p.type);
  if(!type||labelAt(engine,p.names+type*64,64)!=='PlayerObject')return null;
  if(byte(p.player+p.control)!==0||byte(p.player+p.tileCollisions)!==1)return null;
  const state=cd?byte(p.entity+p.state):word(p.entity+p.state);
  const gravity=byte(p.player+p.gravity), ball=byte(p.entity+p.animation)===p.rollPose;
  const rollJump=p.rollJump===state;
  const jumping=state===p.jump||rollJump;
  const air=gravity===1&&jumping&&ball;
  // A landing can clear gravity a frame before the script leaves its jump
  // state. Some stages already switch to the grounded animation on that tick.
  const ground=gravity===0&&(state===p.ground||state===p.roll||jumping);
  if(!air&&!ground)return null;
  const left=byte(p.player+p.left)===1, right=byte(p.player+p.right)===1;
  const facing=(byte(p.entity+p.direction)&1)?-1:1;
  return {
   act:word(p.act),clock:word(p.clock),air,ground,rolling:state===p.roll||ball,
   rollJump,
   x:word(p.player+p.x),y:word(p.player+p.y),
   pressed:byte(p.player+p.press)===1,held:byte(p.player+p.hold)===1,
   vx:word(p.player+p.vx),vy:word(p.player+p.vy),
   speed:word(p.player+p.speed),angle:word(p.player+p.angle)&255,
   facing:left===right?facing:left?-1:1,
  };
 }
 return {
  reset:charge.reset,
  inspect:()=>({enabled:true,launches}),
  step(){
   const next=sample(), action=charge.update(next);
   if(next?.air&&next.rollJump){
    // The takeoff already ran with the smaller ball hitbox. Use the normal
    // airborne update for the remaining flight so Left/Right can steer.
    putWord(p.entity+p.state,p.jump);
   }
   if(action==='charged'||action==='holding'){
    // Use the remaster's own spin frames to signal readiness.
    putWord(p.entity+p.animationSpeed,240);
    if(action==='charged')playDashSound('charge');
   }
   if(action!=='launch')return;
   const speed=dropDashSpeed(next), angle=next.angle*Math.PI/128;
   const cosine=Math.cos(angle), sine=Math.sin(angle);
   if(!next.rolling){
    // Match the shorter roll hitbox along the native floor normal.
    putWord(p.player+p.x,word(p.player+p.x)-Math.round(sine*p.rollSink*PIXEL));
    putWord(p.player+p.y,word(p.player+p.y)+Math.round(cosine*p.rollSink*PIXEL));
   }
   if(cd)putByte(p.entity+p.state,p.roll);
   else putWord(p.entity+p.state,p.roll);
   putByte(p.entity+p.direction,(byte(p.entity+p.direction)&~1)|Number(next.facing<0));
   putByte(p.entity+p.animation,p.rollPose);
   putByte(p.entity+p.previousAnimation,p.rollPose);
   putByte(p.entity+p.animationFrame,0);
   putWord(p.entity+p.animationTimer,0);
   putWord(p.player+p.cameraLag,15);
   putWord(p.player+p.speed,speed);
   putWord(p.player+p.vx,Math.trunc(speed*cosine));
   putWord(p.player+p.vy,Math.trunc(speed*sine));
   launches++;
   playDashSound('release');
  },
 };
}
