// Controller button → keyboard key, shared by the site settings and the native ports.
export const KEY='sonic-jammed:padmap:v1';
export const KEYS={'S':['s','KeyS',83],'A':['a','KeyA',65],'D':['d','KeyD',68],'Z':['z','KeyZ',90],'X':['x','KeyX',88],'Enter':['Enter','Enter',13],'Right Shift':['Shift','ShiftRight',16],'Q':['q','KeyQ',81],'E':['e','KeyE',69],'Escape':['Escape','Escape',27],'Space':[' ','Space',32],'Up':['ArrowUp','ArrowUp',38],'Down':['ArrowDown','ArrowDown',40],'Left':['ArrowLeft','ArrowLeft',37],'Right':['ArrowRight','ArrowRight',39]};
export const BUTTONS={0:'A',1:'B',2:'X',3:'Y',4:'LB',5:'RB',8:'Select',9:'Start'};
export const DEFAULTS={0:'A',1:'S',2:'D',3:'Z',4:'Q',5:'E',8:'Right Shift',9:'S'};
export function loadMap(){try{return {...DEFAULTS,...JSON.parse(localStorage.getItem(KEY))}}catch{return {...DEFAULTS}}}
export function pressed(pad,map){const keys=new Set(),b=i=>pad.buttons[i]?.pressed,x=pad.axes[0]||0,y=pad.axes[1]||0;
 for(const i in BUTTONS)if(b(i)&&KEYS[map[i]])keys.add(map[i]);
 if(b(12)||y<-.5)keys.add('Up');if(b(13)||y>.5)keys.add('Down');if(b(14)||x<-.5)keys.add('Left');if(b(15)||x>.5)keys.add('Right');return keys}
