// Compatibility conversion for explicitly authorized, clear public MP4 only.
// No key inputs, DRM processing, credential forwarding, or server proxy.
const coreBase='https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm';
const hashes={
 'ffmpeg-core.js':'67a48f11645f85439f3fde4f2119042c16b374b910206b7a7a24f342e28dcae3',
 'ffmpeg-core.wasm':'9f57947a5bd530d8f00c5b3f2cb2a3492faa7e5d823315342d6a8656d0a6b7b7'
};
const MAX_BYTES=32*1024*1024;
async function checkedCore(name,type,signal){
 const response=await fetch(coreBase+'/'+name,{credentials:'omit',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(90000)])});
 if(!response.ok)throw Error('FFmpeg core unavailable');
 const bytes=await response.arrayBuffer();
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(hash!==hashes[name])throw Error('FFmpeg core integrity mismatch');
 return URL.createObjectURL(new Blob([bytes],{type}));
}
async function readBounded(url,signal){
 const response=await fetch(url,{credentials:'omit',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(90000)])});
 if(!response.ok||!/^video\/mp4(?:\s*;|$)/i.test(response.headers.get('content-type')||''))throw Error('Clear MP4 unavailable');
 if(Number(response.headers.get('content-length'))>MAX_BYTES)throw Error('Video exceeds 32 MB compatibility limit');
 if(!response.body)throw Error('Streaming response unavailable');
 const reader=response.body.getReader();let chunks=[],total=0;
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>MAX_BYTES)throw Error('Video exceeds 32 MB compatibility limit');chunks.push(value);}
 }catch(e){await reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
 const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}return bytes;
}
export async function convertClearMedia(selection,signal){
 if(selection?.clearTranscodeAllowed!==true||selection.source!=='authorized-public-catalog')throw Error('Conversion not authorized');
 const url=new URL(selection.playbackUrl);
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw Error('Unsupported media source');
 signal.throwIfAborted();
 const bytes=await readBounded(url.href,signal);
 let engine,core,wasm,timer;
 const abort=()=>engine?.terminate();
 signal.addEventListener('abort',abort,{once:true});
 try{
  const {FFmpeg}=await import('../vendor/ffmpeg-0.12.15/index.js');
  signal.throwIfAborted();engine=new FFmpeg();
  core=await checkedCore('ffmpeg-core.js','text/javascript',signal);
  wasm=await checkedCore('ffmpeg-core.wasm','application/wasm',signal);
  signal.throwIfAborted();
  await Promise.race([engine.load({coreURL:core,wasmURL:wasm}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('FFmpeg initialization timed out')),30000);})]);
  clearTimeout(timer);
  await engine.writeFile('input.mp4',bytes);
  const code=await engine.exec(['-i','input.mp4','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart','output.mp4'],60000);
  signal.throwIfAborted();
  if(code!==0)throw Error('Conversion failed');
  const output=await engine.readFile('output.mp4');
  if(!(output instanceof Uint8Array)||!output.length||output.length>MAX_BYTES)throw Error('Invalid converted video or output exceeds limit');
  return URL.createObjectURL(new Blob([output],{type:'video/mp4'}));
 }finally{
  clearTimeout(timer);signal.removeEventListener('abort',abort);engine?.terminate();if(core)URL.revokeObjectURL(core);if(wasm)URL.revokeObjectURL(wasm);
 }
}
