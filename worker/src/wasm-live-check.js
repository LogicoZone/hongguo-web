// Temporary hosted preview-only one-shot metadata test.
// Not part of the production Worker. No playback, retries, device rotation or bulk requests.

let consumed=false;
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function liveProbe(request,sdk){
  const u=new URL(request.url);
  if(request.method!=='POST'||u.hostname!=='wasm-hosted-preview-hongguo-web-api.shuchen-liu.workers.dev'||u.pathname!=='/api/wasm-live-check'||Date.now()>1797652018000)return json({error:'Not found'},404);
  const token=request.headers.get('X-Probe-Token')||'';
  if(!/^[0-9a-f]{64}$/.test(token))return json({error:'Not found'},404);
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)));
  const digest=Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
  if(digest!=='d4f46cb30c2bff42ed366006d71f2c9963b3d7eb28297147df855c82c09474f3')return json({error:'Not found'},404);
  if(consumed)return json({error:'Probe already consumed'},409);
  consumed=true;
  let saved=null, calls=0;
  const diagnostics=[];
  try {
    const api=await sdk();
    const client=api.newClient({
      options:JSON.stringify({retryAttempts:1,deviceResets:0}),
      profile:{load:async()=>saved,save:async value=>{saved=value;},reset:async()=>{throw Error('Device rotation disabled');}},
      transport:async req=>{
        const target=new URL(req.url);
        const register=target.origin==='https://log5-applog-lq.fqnovel.com'&&target.pathname==='/service/2/device_register/';
        const detail=target.origin==='https://api5-normal-sinfonlinea.fqnovel.com'&&target.pathname==='/novel/player/video_detail/v1/';
        if(target.username||target.password||target.hash||calls>=3||(!register&&!detail)||
           (register&&(calls!==0||req.method!=='POST'))||(detail&&(calls<1||req.method!=='POST')))
          throw Error('Probe request not allowed');
        calls++;
        const entry={operation:register?'register':'detail'};
        diagnostics.push(entry);
        const response=await fetch(target.href,{method:req.method,headers:req.headers,
          ...(req.body?.length?{body:req.body}:{}),redirect:'manual',signal:AbortSignal.timeout(12000)});
        entry.status=response.status;
        // Do not follow redirects or retry HTTP/SDK denials.
        if(response.status<200||response.status>=300){await response.body?.cancel();throw Error('Upstream non-success response');}
        const reader=response.body?.getReader();
        const chunks=[];let size=0;
        if(reader)try{
          for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;
            if(size>8*1024*1024){await reader.cancel();throw Error('Response too large');}chunks.push(value);}
        }finally{reader.releaseLock();}
        const body=new Uint8Array(size);let offset=0;
        for(const chunk of chunks){body.set(chunk,offset);offset+=chunk.length;}
        entry.bytes=size;
        if(!size)throw Error('Upstream empty response');
        const headers={};
        for(const [name,value] of response.headers)if(name!=='set-cookie'&&name!=='cookie')headers[name]=value;
        // Fetch may already decode gzip; the SDK expects raw bytes and their matching encoding.
        if(headers['content-encoding']==='gzip'&&!(body[0]===0x1f&&body[1]===0x8b))delete headers['content-encoding'];
        const cookies={};
        const lines=typeof response.headers.getSetCookie==='function'?response.headers.getSetCookie():
          typeof response.headers.getAll==='function'?response.headers.getAll('Set-Cookie'):[];
        for(const line of lines){const pair=line.split(';',1)[0];const index=pair.indexOf('=');
          if(index>0)cookies[pair.slice(0,index).trim()]=pair.slice(index+1).trim();}
        return {status:response.status,headers,cookies,body};
      }
    });
    if(typeof client?.call!=='function')throw Error('SDK client unavailable');
    const id='7697459724635098174';
    const series=JSON.parse(await client.call('getSeries',JSON.stringify([id])));
    if(series?.id!==id||typeof series.title!=='string'||!series.title)throw Error('Unexpected series metadata');
    const page=JSON.parse(await client.call('listEpisodes',JSON.stringify([id,{}])));
    const episodes=Array.isArray(page?.items)?page.items:[];
    const numbers=episodes.map(e=>e.number);
    const valid=episodes.length>0&&episodes.every(e=>e.series_id===id&&Number.isInteger(e.number)&&e.number>=1)&&new Set(numbers).size===numbers.length;
    return json({result:valid?'live_detail_success':'live_detail_no_episodes',runtime:'workers-hosted-preview',
      seriesId:series.id,title:series.title,declaredEpisodeCount:series.episode_count??null,episodeCount:episodes.length,
      episodeNumbersValid:valid,firstEpisode:valid?Math.min(...numbers):null,lastEpisode:valid?Math.max(...numbers):null,
      diagnostics,transportCalls:calls,playbackTested:false});
  }catch(error){
    const code=typeof error?.code==='string'&&/^[A-Z_]{1,50}$/.test(error.code)?error.code:'PROBE_FAILED';
    return json({result:'live_detail_failed',runtime:'workers-hosted-preview',errorCode:code,
      diagnostics,transportCalls:calls,playbackTested:false});
  }finally{saved=null;}
}
