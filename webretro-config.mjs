// Wrap the upstream default-binding initializer; leave persisted custom keys alone.
export function prepareWebretroScript(source){
 const declarations=/\b(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=\s*\{/g;let match;
 while((match=declarations.exec(source))&&match.index<20000){
  if(!/keybind|keymap|default.*bind/i.test(match[1]))continue;
  const start=declarations.lastIndex-1;let depth=0,quote='',escaped=false,line=false,block=false;
  for(let i=start;i<source.length;i++){
   const c=source[i],next=source[i+1];
   if(line){if(c==='\n')line=false;continue}if(block){if(c==='*'&&next==='/'){block=false;i++}continue}
   if(quote){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c===quote)quote='';continue}
   if(c==='/'&&next==='/'){line=true;i++;continue}if(c==='/'&&next==='*'){block=true;i++;continue}if(c==='"'||c==="'"||c==='`'){quote=c;continue}
   if(c==='{')depth++;if(c==='}'&&--depth===0){const end=i+1;return {source:source.slice(0,start)+'window.JamWebretro.configureDefaults('+source.slice(start,end)+')'+source.slice(end),patched:true}}
  }
 }
 return {source,patched:false};
}
