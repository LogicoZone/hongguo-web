const $=s=>document.querySelector(s);
const player=$('#lab-player'),nativeButton=$('#native'),convertButton=$('#convert');
const coreBase='https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm';
const fixture=name=>new URL('../fixtures/'+name+'.mp4',import.meta.url).href;
const hashes={
 'ffmpeg-core.js':'67a48f11645f85439f3fde4f2119042c16b374b910206b7a7a24f342e28dcae3',
 'ffmpeg-core.wasm':'9f57947a5bd530d8f00c5b3f2cb2a3492faa7e5d823315342d6a8656d0a6b7b7'
};
let currentBlob=null;
function reset(){
 player.pause();player.removeAttribute('src');player.load();
 if(currentBlob){URL.revokeObjectURL(currentBlob);currentBlob=null;}
}
function playback(url){
 reset();player.muted=true;player.src=url;player.load();
 return new Promise(resolve=>{
  let finished=false;
  const finish=(ok,reason)=>{
   if(finished)return;finished=true;clearTimeout(timer);
   player.removeEventListener('timeupdate',check);player.removeEventListener('error',error);
   const result={ok,reason,seconds:Math.round(player.currentTime*1000)/1000,width:player.videoWidth,height:player.videoHeight};
   player.pause();resolve(result);
  };
  const check=()=>{if(player.currentTime>=0.4&&player.videoWidth>0)finish(true,'Decoded frames and playback advanced');};
  const error=()=>finish(false,'Media error '+(player.error?.code??'unknown'));
  const timer=setTimeout(()=>finish(false,'Playback did not advance before timeout'),6000);
  player.addEventListener('timeupdate',check);player.addEventListener('error',error);
  player.play().catch(e=>finish(false,e.name));
 });
}
const describe=x=>x.ok?'PASS ('+x.width+'×'+x.height+', '+x.seconds+'s)':'NOT PLAYABLE ('+x.reason+')';
function busy(value){nativeButton.disabled=value;convertButton.disabled=value;}
nativeButton.addEventListener('click',async()=>{
 busy(true);$('#native-result').textContent='Testing…';
 try{
  const avc=await playback(fixture('avc'));
  const hevc=await playback(fixture('hevc'));
  $('#native-result').textContent='H.264/AAC: '+describe(avc)+' | HEVC/AAC: '+describe(hevc);
 }finally{busy(false);}
});
async function checkedCore(name,type){
 const response=await fetch(coreBase+'/'+name,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(90000)});
 if(!response.ok)throw Error('Core download HTTP '+response.status);
 const bytes=await response.arrayBuffer();
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(hash!==hashes[name])throw Error('Core integrity mismatch');
 return URL.createObjectURL(new Blob([bytes],{type}));
}
const secs=ms=>(ms/1000).toFixed(2);
convertButton.addEventListener('click',async()=>{
 busy(true);reset();$('#metrics').textContent='';$('#conversion').textContent='Loading verified FFmpeg software…';
 let engine,core,wasm,loadTimer;
 try{
  const start=performance.now();
  const {FFmpeg}=await import('../vendor/ffmpeg-0.12.15/index.js');
  engine=new FFmpeg();
  core=await checkedCore('ffmpeg-core.js','text/javascript');
  wasm=await checkedCore('ffmpeg-core.wasm','application/wasm');
  await Promise.race([engine.load({coreURL:core,wasmURL:wasm}),new Promise((_,reject)=>{loadTimer=setTimeout(()=>reject(Error('Engine initialization timed out')),30000);})]);
  clearTimeout(loadTimer);
  const loadTime=performance.now()-start;
  const input=await fetch(fixture('hevc'));if(!input.ok)throw Error('Fixture unavailable');
  const bytes=new Uint8Array(await input.arrayBuffer());const inputLength=bytes.length;await engine.writeFile('input.mp4',bytes);
  $('#conversion').textContent='Converting in browser…';
  const transcodeStart=performance.now();
  const code=await engine.exec(['-i','input.mp4','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p','-c:a','aac','-b:a','48k','-movflags','+faststart','output.mp4'],30000);
  if(code!==0)throw Error('FFmpeg exited with code '+code);
  const output=await engine.readFile('output.mp4');
  const time=performance.now()-transcodeStart;
  if(!(output instanceof Uint8Array)||!output.length)throw Error('Empty output');
  const blob=URL.createObjectURL(new Blob([output],{type:'video/mp4'}));
  const result=await playback(blob);currentBlob=blob;
  $('#conversion').textContent=result.ok?'PASS — converted video played in this browser':'FAIL — '+result.reason;
  $('#metrics').textContent='Engine download/init: '+secs(loadTime)+' s\nTranscode: '+secs(time)+' s\nInput: '+inputLength+' bytes\nOutput: '+output.length+' bytes\nPlayback: '+describe(result)+'\nServer transcode requests: 0';
 }catch(e){$('#conversion').textContent='FAIL — '+(e?.message||String(e));}
 finally{clearTimeout(loadTimer);engine?.terminate();if(core)URL.revokeObjectURL(core);if(wasm)URL.revokeObjectURL(wasm);busy(false);}
});
window.addEventListener('pagehide',reset);
