// Optional, disabled-by-default public HTML metadata experiment.
// No private APIs, signer, video URLs, login cookies or browser impersonation.
// Enable only after checking the source site's terms and reuse permission.
const ORIGIN='https://hongguoduanju.com';
const RANK_URL=ORIGIN+'/rank/new-drama';
const MAX_HTML_BYTES=600_000;
const MAX_ITEMS=40;
const UA='LogicoZoneHongguoMetadataResearch/0.1 (public-pages, low-frequency)';
const responseHeaders={'Cache-Control':'no-store','Access-Control-Allow-Origin':'*','X-Content-Type-Options':'nosniff'};
const json=(body,status=200)=>Response.json(body,{status,headers:responseHeaders});
function clean(s){return s.replace(/\s+/g,' ').trim().slice(0,160);}
function parseHref(href){
 try{
  const u=new URL(href,ORIGIN);
  if(u.origin!==ORIGIN||u.pathname!=='/detail')return null;
  const id=u.searchParams.get('series_id');
  if(!id||!/^\d{6,30}$/.test(id))return null;
  return {id,officialUrl:ORIGIN+'/detail?series_id='+id};
 }catch{return null;}
}
export async function parsePublicRanking(html){
 const records=[],seen=new Set();
 let current=null;
 const rewriter=new HTMLRewriter().on('a[href]',{
  element(element){
   const link=parseHref(element.getAttribute('href'));
   current=link?{...link,title:''}:null;
   element.onEndTag(()=>{
    if(current){
     const title=clean(current.title);
     if(title&&!seen.has(current.id)){
      seen.add(current.id);
      records.push({id:current.id,title,description:'',genre:'',officialUrl:current.officialUrl,episodes:[],playbackAvailable:false,source:'public-page-html'});
     }
    }
    current=null;
   });
  },
  text(text){if(current)current.title+=text.text;}
 });
 // HTMLRewriter is streaming: consume transformed response to complete callbacks.
 await rewriter.transform(new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8'}})).arrayBuffer();
 return records.slice(0,MAX_ITEMS);
}
function allowedByRobots(raw,path){
 // Basic conservative parser: honor explicit User-agent: * sections, Disallow and Allow.
 // If rules cannot be interpreted safely, deny instead of bypassing.
 const lines=raw.split(/\r?\n/).map(s=>s.split('#')[0].trim());
 const groups=[];let agents=[],rules=[],inRules=false;
 const flush=()=>{if(agents.length)groups.push({agents,rules});agents=[];rules=[];inRules=false;};
 for(const line of lines){
  if(!line){flush();continue;}
  const m=line.match(/^([a-z-]+):\s*(.*)$/i);if(!m)continue;
  const key=m[1].toLowerCase(),value=m[2];
  if(key==='user-agent'){if(inRules)flush();agents.push(value.toLowerCase());}
  else if(key==='allow'||key==='disallow'){inRules=true;if(agents.includes('*'))rules.push({key,value});}
 }
 flush();
 let best=-1,allowed=true;
 for(const group of groups){
  if(!group.agents.includes('*'))continue;
  for(const {key,value} of group.rules){
   if(!value)continue;
   const prefix=value.split(/[?$*]/)[0];
   if(prefix&&path.startsWith(prefix)&&prefix.length>best){best=prefix.length;allowed=key==='allow';}
   else if(prefix&&path.startsWith(prefix)&&prefix.length===best&&key==='allow')allowed=true;
  }
 }
 return allowed;
}
async function boundedResponse(url,accept,sizeLimit){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
 try{
  const r=await fetch(url,{redirect:'manual',signal:controller.signal,headers:{Accept:accept,'User-Agent':UA}});
  if(!r.ok||r.status!==200)throw new Error('Public page returned HTTP '+r.status);
  const length=Number(r.headers.get('Content-Length')||0);
  if(length>sizeLimit)throw new Error('Public page exceeded size limit');
  const reader=r.body?.getReader();if(!reader)throw new Error('Public page has no body');
  const chunks=[];let count=0;
  while(true){
   const {done,value}=await reader.read();if(done)break;
   count+=value.byteLength;
   if(count>sizeLimit){await reader.cancel();throw new Error('Public page exceeded size limit');}
   chunks.push(value);
  }
  const all=new Uint8Array(count);let offset=0;
  for(const chunk of chunks){all.set(chunk,offset);offset+=chunk.length;}
  return {text:new TextDecoder().decode(all),contentType:r.headers.get('Content-Type')||''};
 }finally{clearTimeout(timer);}
}
const enabled=env=>env?.ENABLE_PUBLIC_HTML_CATALOG==='true';
export async function routePublicHtmlCatalog(request,env,ctx){
 const url=new URL(request.url),p=url.pathname;
 if(!['/api/live/source','/api/live/dramas','/api/live/search'].includes(p))return null;
 if(request.method!=='GET')return json({error:'Method not allowed'},405);
 if(p==='/api/live/source')return json({enabled:enabled(env),mode:'public-html',source:RANK_URL,autoUpdates:enabled(env),playbackAvailable:false});
 if(!enabled(env))return json({error:'Public HTML catalog disabled until source reuse review',enabled:false},503);
 try{
  const cacheKey=new Request('https://local-cache.invalid/public-hongguo-ranking-v1');
  const cache=caches.default;
  let result=await cache.match(cacheKey);
  if(!result){
   const robots=await boundedResponse(ORIGIN+'/robots.txt','text/plain',80_000);
   if(!allowedByRobots(robots.text,'/rank/new-drama'))return json({error:'Source robots policy disallows retrieval'},403);
   const html=await boundedResponse(RANK_URL,'text/html',MAX_HTML_BYTES);
   if(!/text\/html/i.test(html.contentType))throw new Error('Source did not return HTML');
   const items=await parsePublicRanking(html.text);
   if(!items.length)throw new Error('No drama entries recognized');
   result=json({mode:'public-html',live:true,items,fetchedAt:new Date().toISOString()});
   const cached=new Response(result.clone().body,{status:200,headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=21600'}});
   ctx?.waitUntil(cache.put(cacheKey,cached));
  }
  const data=await result.json();
  if(p==='/api/live/search'){
   const term=(url.searchParams.get('q')||'').trim().slice(0,80).toLocaleLowerCase();
   data.items=data.items.filter(x=>x.title.toLocaleLowerCase().includes(term));
  }
  return json(data);
 }catch(e){return json({error:'Public catalog temporarily unavailable',reason:String(e.message).slice(0,140)},502);}
}
