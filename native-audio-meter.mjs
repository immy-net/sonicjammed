// Keep DOM, postMessage, allocations and channel scans out of ordinary callbacks.
// Sampling is diagnostic only; SDL remains responsible for every output buffer.
export function observeNativeAudio(node,now=()=>performance.now()){
 if(!node||node.jamMeter)return node?.jamMeter;
 const callback=node.onaudioprocess;if(typeof callback!=='function')return null;
 const stats={callbacks:0,sampledBuffers:0,nonzeroBuffers:0,peak:0,sampledCallbackMs:0,maxSampledCallbackMs:0};
 node.onaudioprocess=function(event){
  stats.callbacks++;
  const sampled=(stats.callbacks-1)%64===0;
  if(!sampled)return callback.call(this,event);
  const start=now(),result=callback.call(this,event),elapsed=now()-start;
  stats.sampledBuffers++;stats.sampledCallbackMs+=elapsed;stats.maxSampledCallbackMs=Math.max(stats.maxSampledCallbackMs,elapsed);
  // Only confirm non-zero output until detected, then avoid all extra PCM reads.
  if(!stats.nonzeroBuffers){let peak=0;const buffer=event.outputBuffer;
   for(let channel=0;channel<buffer.numberOfChannels;channel++){const values=buffer.getChannelData(channel);for(let i=0;i<values.length;i+=16)peak=Math.max(peak,Math.abs(values[i]))}
   if(peak>1e-5)stats.nonzeroBuffers++;stats.peak=Math.max(stats.peak,peak);
  }
  return result;
 };
 node.jamMeter={inspect:()=>({...stats,averageSampledCallbackMs:stats.sampledBuffers?stats.sampledCallbackMs/stats.sampledBuffers:0})};
 return node.jamMeter;
}
