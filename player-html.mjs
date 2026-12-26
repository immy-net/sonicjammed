const escape=value=>value.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
export function injectPlayerScripts(html,urls){
 const scripts=urls.map(value=>{const url=new URL(value);if(!['http:','https:'].includes(url.protocol))throw Error('Invalid player helper URL.');return '<script src="'+escape(url.href)+'"></script>'}).join('');
 if(/<head\b[^>]*>/i.test(html))return html.replace(/<head\b[^>]*>/i,tag=>tag+scripts);
 if(/<html\b[^>]*>/i.test(html))return html.replace(/<html\b[^>]*>/i,tag=>tag+scripts);
 throw Error('The installed player HTML is invalid.');
}
