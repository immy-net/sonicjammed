// Runs before WebRetro. No user-agent spoofing or blanket error suppression.
(()=>{'use strict';
 if(window.JamWebretro)return;
 const config=window.jamWebretroData||{};let defaultsApplied=false;
 function advisory(value){const text=String(value);return /\bchrome\b/i.test(text)&&/best|better|optimal|recommend/i.test(text)&&/performance|experience|results|browser/i.test(text)&&!/not supported|unsupported|failed|error|security|permission|SharedArrayBuffer/i.test(text)}
 const alert=window.alert?.bind(window),confirm=window.confirm?.bind(window);
 if(alert)window.alert=value=>{if(!advisory(value))return alert(value)};
 if(confirm)window.confirm=value=>advisory(value)?true:confirm(value);
 function configureDefaults(original){
  if(!original||typeof original!=='object'||Array.isArray(original))return original;
  const result={...original},desired={up:'up',down:'down',left:'left',right:'right',start:'enter',select:'rshift',a:'a',b:'s',x:'d',y:'z',l:'q',r:'e'};
  if(config.system==='md')Object.assign(desired,{y:'a',b:'s',a:'d',x:'z'});
  if(['sms','gg','ngp'].includes(config.system))Object.assign(desired,{b:'a',a:'s',y:'d',x:'z'});
  const action=key=>key.toLowerCase().replace(/^input_player1_|^player1_|^key_/,'');
  const up=Object.entries(original).find(([key])=>action(key)==='up')?.[1];
  const numberMap=up===38?{up:38,down:40,left:37,right:39,enter:13,rshift:16,a:65,s:83,d:68,z:90,q:81,e:69}:up===273?{up:273,down:274,left:276,right:275,enter:13,rshift:303,a:97,s:115,d:100,z:122,q:113,e:101}:up===82?{up:82,down:81,left:80,right:79,enter:40,rshift:229,a:4,s:22,d:7,z:29,q:20,e:8}:null;
  let count=0;
  for(const [key,value] of Object.entries(original)){
   const name=action(key),next=desired[name];if(!next)continue;
   if(typeof value==='string'){
    if(/^Arrow|^Key|^ShiftRight$|^Enter$/.test(value))result[key]=({up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight',enter:'Enter',rshift:'ShiftRight'})[next]||'Key'+next.toUpperCase();
    else result[key]=value.length===1&&value===value.toUpperCase()?next.toUpperCase():next;count++;
   }else if(typeof value==='number'&&numberMap){result[key]=numberMap[next];count++}
  }
  defaultsApplied=count>=6;return result;
 }
 function inspect(){return {defaultsApplied,system:config.system}}
 window.JamWebretro={configureDefaults,inspect,isPerformanceAdvisory:advisory};
 window.addEventListener('load',()=>{if(window.parent!==window)window.parent.postMessage({type:'jam-keyboard-status',configured:defaultsApplied},location.origin)});
 // Close only a Chrome-performance advice modal; retain actual engine errors.
 function removeAdvisories(){for(const node of document.querySelectorAll?.('[role="dialog"],.jswindow,.jswindowcontainer')||[])if(advisory(node.textContent))node.remove()}
 document.addEventListener('DOMContentLoaded',()=>{removeAdvisories();if(typeof MutationObserver==='function')new MutationObserver(removeAdvisories).observe(document.body,{childList:true,subtree:true})});
})();
