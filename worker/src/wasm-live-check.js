// Temporary hosted preview-only one-shot metadata test.
// Not part of the production Worker. No playback, retries, device rotation or bulk requests.

let consumed=false;
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function liveProbe(request,sdk){
  const u=new URL(request.url);
  if(request.method!=='POST'||u.hostname!=='wasm-hosted-preview-hongguo-web-api.shuchen-liu.workers.dev'||u.pathname!=='/api/wasm-live-check'||Date.now()>1797651790000)return json({error:'Not found'},404);
  const token=request.headers.get('X-Probe-Token')||'';
  if(!/^[0-9a-f]{64}$/.test(token))return json({error:'Not found'},404);
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)));
  const digest=Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
  if(digest!=='eb11039fc523788167bf4d5f7bd65b925ebb84f5220f9c8915ccfc5deb743559')return json({error:'Not found'},404);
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
        const search=target.origin==='https://api5-normal-sinfonlinea.fqnovel.com'&&target.pathname==='/reading/bookapi/search/tab/v';
        if(target.username||target.password||target.hash||calls>=2||(!register&&!search)||
           (register&&(calls!==0||req.method!=='POST'))||(search&&(calls!==1||req.method!=='GET')))
          throw Error('Probe request not allowed');
        calls++;
        const entry={operation:register?'register':'search'};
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
    const data=JSON.parse(await client.call('search',JSON.stringify(['全球死考',{}])));
    const count=Array.isArray(data?.items)?data.items.length:0;
    return json({result:count?'live_search_success':'live_search_no_results',runtime:'workers-hosted-preview',
      itemCount:count,diagnostics,transportCalls:calls,playbackTested:false});
  }catch(error){
    const code=typeof error?.code==='string'&&/^[A-Z_]{1,50}$/.test(error.code)?error.code:'PROBE_FAILED';
    return json({result:'live_search_failed',runtime:'workers-hosted-preview',errorCode:code,
      diagnostics,transportCalls:calls,playbackTested:false});
  }finally{saved=null;}
}
