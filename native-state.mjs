import {readSetting,writeSetting,openDB,transact} from './rom-store.mjs';
export const NATIVE_PROFILE=14;
export const NATIVE_AUDIO_PROFILE=16;
export const nativeStateKey=game=>'native-state-v14:'+game;
export function selectNativeArchive(files,game){return files.filter(record=>record.game===game&&/\.(?:rsdk(?:\.xmf)?|data)$/i.test(record.name)).sort((a,b)=>(b.added||0)-(a.added||0))[0]||null}
export async function readNativeData(game){const db=await openDB();try{const files=await transact(db,'files','readonly',store=>store.getAll()),file=selectNativeArchive(files,game);return file?.blob?{name:file.name,bytes:await file.blob.arrayBuffer()}:null}finally{db.close()}}
export const readNativeState=game=>readSetting(nativeStateKey(game));
export const writeNativeState=(game,value)=>writeSetting(nativeStateKey(game),value);
export function updateINI(text,section,key,value){
 const rows=String(text||'').replace(/\r\n/g,'\n').split('\n');let start=-1,end=rows.length;
 for(let i=0;i<rows.length;i++){const match=rows[i].match(/^\s*\[([^\]]+)\]\s*$/);if(match){if(start>=0){end=i;break}if(match[1].toLowerCase()===section.toLowerCase())start=i}}
 if(start<0)return String(text||'').trimEnd()+'\n\n['+section+']\n'+key+'='+value+'\n';
 for(let i=start+1;i<end;i++)if(rows[i].split('=')[0].trim().toLowerCase()===key.toLowerCase()){rows[i]=key+'='+value;return rows.join('\n')}
 rows.splice(end,0,key+'='+value);return rows.join('\n');
}
export function nativeSettings(game,text='',initialControls=true,initialAudio=true,cdRenderer='software'){
 const options={Dev:{DataFile:'Data.rsdk',DevMenu:'false'},Window:{FullScreen:'false',Borderless:'false',VSync:'false',WindowScale:1,ScreenWidth:424,RefreshRate:60,ScalingMode:0}};
 if(game==='cd')options.Window.HardwareRenderer=cdRenderer==='hardware'?'true':'false';
 if(initialControls)options['Keyboard 1']={Up:82,Down:81,Left:80,Right:79,A:4,B:22,C:7,X:29,Y:22,Z:7,L:20,R:8,Start:40,Select:229};
 for(const [section,values] of Object.entries(options))for(const [key,value] of Object.entries(values))text=updateINI(text,section,key,value);
 for(const [key,value] of [['BGMVolume','1.0'],['SFXVolume','0.7']])if(!new RegExp('^'+key+'\\s*=','mi').test(text))text=updateINI(text,'Audio',key,value);
 // Apply a gentler effects ceiling once. Preserve quieter settings, music and
 // subsequent in-game volume edits; the snapshot carries a separate marker.
 if(initialAudio){const value=Number(text.match(/^\s*SFXVolume\s*=\s*([^;#\r\n]*)/mi)?.[1]);if(!Number.isFinite(value)||value<0||value>0.7)text=updateINI(text,'Audio','SFXVolume','0.7')}
 return text;
}
export function safeNativePath(name){return typeof name==='string'&&/^\/[a-zA-Z0-9_ ./-]+\.(?:bin|sav|ini|dat)$/i.test(name)&&!name.includes('..')&&!/^\/(?:dev|proc|tmp|home)\//.test(name)&&name.length<180}
export function snapshotNativeFS(FS){const files=[];function visit(directory){for(const name of FS.readdir(directory)){if(name==='.'||name==='..')continue;const path=directory==='/'?'/'+name:directory+'/'+name;if(['/dev','/proc','/tmp','/home'].includes(path))continue;const info=FS.stat(path);if(FS.isDir(info.mode)){visit(path);continue}if(safeNativePath(path)&&info.size<=1024*1024)files.push({name:path,data:FS.readFile(path).slice()})}}visit('/');return files}
export function restoreNativeFS(FS,files=[]){for(const file of files){if(!safeNativePath(file.name))continue;const data=file.data instanceof Uint8Array?file.data:new Uint8Array(file.data||[]);if(data.byteLength>1024*1024)continue;const folder=file.name.slice(0,file.name.lastIndexOf('/'));if(folder)FS.mkdirTree(folder);FS.writeFile(file.name,data)}}
