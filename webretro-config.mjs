// Balanced initializer scanner: comments, strings and nested callbacks are kept.
function objectEnd(source,start){
 let depth=0,quote='',escaped=false,line=false,block=false;
 for(let i=start;i<source.length;i++){
  const c=source[i],next=source[i+1];
  if(line){if(c==='\n')line=false;continue}if(block){if(c==='*'&&next==='/'){block=false;i++}continue}
  if(quote){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c===quote)quote='';continue}
  if(c==='/'&&next==='/'){line=true;i++;continue}if(c==='/'&&next==='*'){block=true;i++;continue}if(c==='"'||c==="'"||c==='`'){quote=c;continue}
  if(c==='{')depth++;if(c==='}'&&--depth===0)return i+1;
 }return null;
}
export function prepareWebretroController(source){
 const declaration=/\b(?:(?:var|let|const)\s+Module|window\.Module)\s*=\s*\{/g,match=declaration.exec(source);
 if(!match)return {source,patched:false};
 const start=declaration.lastIndex-1,end=objectEnd(source,start);if(!end)return {source,patched:false};
 const prepared=source.slice(0,start)+'(window.JamWebretroController?.configureModule||((module)=>module))('+source.slice(start,end)+')'+source.slice(end);
 try{new Function(prepared)}catch{return {source,patched:false}}
 return {source:prepared,patched:true};
}
// Adapt the upstream default initializer and identify its persisted key field.
export function prepareWebretroScript(source){
 source=prepareWebretroController(source).source;
 const keys=[...source.matchAll(/localStorage\.getItem\(\s*['"]([^'"]+)['"]/g)].map(match=>match[1]).filter(key=>/keybind|keyboard|keymap/i.test(key));
 const prefix=keys.length?'window.JamWebretro.registerStorageKeys('+JSON.stringify([...new Set(keys)])+');\n':'';
 const declarations=/\b(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=\s*\{/g;let match;
 while((match=declarations.exec(source))&&match.index<20000){
  if(!/keybind|keymap|default.*bind/i.test(match[1]))continue;
  const start=declarations.lastIndex-1,end=objectEnd(source,start);
  if(end)return {source:prefix+source.slice(0,start)+'window.JamWebretro.configureDefaults('+source.slice(start,end)+')'+source.slice(end),patched:true};
 }
 return {source:prefix+source,patched:false};
}
