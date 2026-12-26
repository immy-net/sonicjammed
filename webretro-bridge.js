(()=>{'use strict';
 const config=window.jamWebretroData;if(!config?.rom)throw Error('Missing local ROM handoff.');
 let pending=config.rom,provided=false,failed=false,attempts=0;
 const originalClick=HTMLInputElement.prototype.click,prefix='sonic-jam-webretro:'+config.scope+':';
 const open=indexedDB.open.bind(indexedDB),remove=indexedDB.deleteDatabase.bind(indexedDB);indexedDB.open=(name,...args)=>open(prefix+name,...args);indexedDB.deleteDatabase=(name,...args)=>remove(prefix+name,...args);
 function report(text){let bar=document.getElementById('jam-runtime-status');if(!bar){bar=document.createElement('div');bar.id='jam-runtime-status';Object.assign(bar.style,{position:'fixed',bottom:'0',left:'0',right:'0',zIndex:'10000',padding:'8px 14px',background:'#050919',color:'#e8d55b',font:'11px/1.6 monospace'});document.body.append(bar)}bar.textContent=text}
 HTMLInputElement.prototype.click=function(){
  if(this.type==='file'&&pending){
   try{const transfer=new DataTransfer();transfer.items.add(pending);this.files=transfer.files;pending=null;provided=true;HTMLInputElement.prototype.click=originalClick;this.dispatchEvent(new Event('input',{bubbles:true}));this.dispatchEvent(new Event('change',{bubbles:true}));document.getElementById('jam-runtime-status')?.remove?.();return}
   catch(error){pending=null;failed=true;HTMLInputElement.prototype.click=originalClick;report('Automatic file handoff is unavailable in this browser. Use Choose ROM File to select your file. Your imported copy remains stored.');return}
  }
  return originalClick.call(this);
 };
 window.addEventListener('load',()=>{
  report('Preparing your local ROM…');const timer=setInterval(()=>{
   if(provided||failed){clearInterval(timer);return}
   if(++attempts>300){clearInterval(timer);pending=null;HTMLInputElement.prototype.click=originalClick;report('Automatic ROM handoff did not complete. Return and retry, or use Choose ROM File. Your imported ROM is still stored.');return}
   document.getElementById('upload')?.click();
  },200);
 });
})();
// Read the actual keyboard table when WebRetro displays or edits it. The outer
// footer reflects these values rather than inventing a second set of bindings.
(()=>{
 function send(){const table=document.getElementById('keybindtable');if(!table)return;const rows=[...table.querySelectorAll('tr')].map(tr=>[...tr.querySelectorAll('td,th')].map((cell,i)=>{const text=cell.textContent.trim();return text||(i?cell.querySelector('input,select')?.value||'':'')})).filter(c=>c.length>=2);if(rows.length&&window.parent!==window)window.parent.postMessage({type:'jam-control-bindings',rows},location.origin)}
 window.addEventListener('load',()=>{const table=document.getElementById('keybindtable');if(table&&typeof MutationObserver==='function')new MutationObserver(send).observe(table,{childList:true,subtree:true,characterData:true});send()});
})();
