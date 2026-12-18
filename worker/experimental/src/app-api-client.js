// Experimental, disabled-by-default, read-only JSON metadata client.
// Adapts the Node implementation to Cloudflare Workers fetch(), request-scoped signing,
// and bounded parsing. This is NOT an official Hongguo API or a promise of access.
// Do not enable without independent permission to use the upstream service.
import {createHash} from 'node:crypto';
import {Buffer} from 'node:buffer';
import {parseSearchResponse,parseRankingResponse,parseDetailsResponse} from './app-api-parser.js';
const API_HOST='api5-normal-sinfonlinea.fqnovel.com';
const BASE='https://'+API_HOST;
const PATHS=Object.freeze({
 search:'/reading/bookapi/search/tab/v',
 rank:'/reading/bookapi/bookmall/cell/change/v',
 details:'/novel/player/multi_video_detail/v1'
});
const defaults=Object.freeze({aid:'8662',app_name:'novelread',version_code:'72232',
 version_name:'7.2.2.32',channel:'audit',device_platform:'android',device_type:'audit-windows'});
const RANK_BOARD=Object.freeze({recommend:'comic_series_hot_rank',hot:'comic_series_hot_play',new:'comic_series_new_rank'});
const IMAGE_SHRINK='W3siaW1hZ2VfdHlwZSI6MywiaW1hZ2Vfd2lkdGgiOjkwMCwic2hyaW5rX3R5cGUiOjN9LHsiaW1hZ2VfdHlwZSI6NCwiaW1hZ2Vfd2lkdGgiOjU0LCJzaHJpbmtfdHlwZSI6NH1d';
const fail=msg=>{throw new Error(msg);};
const validId=id=>typeof id==='string'&&/^[1-9][0-9]{9,23}$/.test(id);
export function buildRequest(method,pathname,params={},body=null,identity,epochMs=Date.now()){
 if(!Object.values(PATHS).includes(pathname))fail('Unsupported metadata path');
 if(!validId(identity?.deviceId))fail('Configured device ID required');
 if(!['GET','POST'].includes(method))fail('Unsupported method');
 const query={...defaults,device_id:identity.deviceId,...params,_rticket:String(epochMs)};
 const url=new URL(BASE+pathname);
 for(const [k,v] of Object.entries(query))url.searchParams.append(k,String(v));
 const payload=body===null?null:Buffer.from(JSON.stringify(body),'utf8');
 const headers={Accept:'application/json','User-Agent':'hongguo-web-workers-metadata-experiment/0.1'};
 if(payload){headers['content-type']='application/json; charset=utf-8';
  headers['x-ss-stub']=createHash('md5').update(payload).digest('hex').toUpperCase();}
 return {url:url.toString(),method,headers,body:payload,epoch:Math.floor(epochMs/1000),
  identity:{device_id:identity.deviceId}};
}
export function signRequest(signer,req){
 if(typeof signer?.sign!=='function')fail('Signer unavailable');
 const signature=signer.sign(req.url,req.body,req.epoch,req.identity);
 const headers={...req.headers};
 for(const name of ['x-gorgon','x-khronos','x-ladon','x-argus','x-helios','x-medusa']){
  if(typeof signature?.[name]!=='string'||!signature[name])fail('Missing '+name);
  headers[name]=signature[name];
 }
 return {...req,headers};
}
export function buildSearch(query,deviceId,now){
 const q=String(query||'').trim().slice(0,80);
 if(!q)fail('Search term required');
 return buildRequest('GET',PATHS.search,{query:q,tab_name:'feed',search_source:1,
  offset:0,count:10,use_correct:true},null,{deviceId},now);
}
export function buildRank(board,deviceId,now,sessionUUID){
 if(!Object.hasOwn(RANK_BOARD,board))fail('Unknown ranking board');
 return buildRequest('GET',PATHS.rank,{cell_id:'7470092475068071998',tab_type:26,
  client_req_type:2,client_template:2,screen_width_px:1350,selected_items:'comic_series_rank',
  sub_selected_items:RANK_BOARD[board],session_uuid:sessionUUID},null,{deviceId},now);
}
export function buildDetails(seriesId,deviceId,now){
 if(!/^\d{1,30}$/.test(seriesId))fail('Invalid series ID');
 const body={biz_param:{detail_page_version:0,disable_digg_stat:false,image_shrink_datas_str:IMAGE_SHRINK,
   need_all_video_definition:false,need_mp4_align:false,screen_width_px:'900',source:7,
   use_os_player:false,use_server_dns:false},dr_scene:'preload',series_id:seriesId};
 return buildRequest('POST',PATHS.details,{},body,{deviceId},now);
}
export async function requestJSON(req,transport=fetch){
 const host=new URL(req.url);
 if(host.protocol!=='https:'||host.hostname!==API_HOST||!Object.values(PATHS).includes(host.pathname))
  fail('Unapproved destination');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
 try{
  const response=await transport(req.url,{method:req.method,headers:req.headers,
   body:req.body??undefined,redirect:'manual',signal:controller.signal});
  if(!response.ok)fail('Upstream status '+response.status);
  if(Number(response.headers.get('content-length')||0)>250_000)fail('Metadata response too large');
  if(!/json/i.test(response.headers.get('content-type')||''))fail('Upstream did not return JSON');
  // Cap bytes while streaming, not after buffering an arbitrarily large response.
  const reader=response.body?.getReader();
  if(!reader)fail('Empty metadata response');
  const chunks=[];
  let size=0;
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>250_000){
    await reader.cancel();
    fail('Metadata response too large');
   }
   chunks.push(value);
  }
  const payload=new Uint8Array(size);
  let pos=0;
  for(const part of chunks){payload.set(part,pos);pos+=part.byteLength;}
  let result;
  try {
   result=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(payload));
  }catch(error){
   const diagnostic=new Error('Upstream JSON decode failed');
   diagnostic.name='UpstreamJSONDecodeError';
   diagnostic.diagnostic={byteCount:payload.byteLength,contentType:response.headers.get('content-type')||'',
    firstByte:payload.byteLength?payload[0]:null,
    isEmpty:payload.byteLength===0,
    utf8Decoding: error instanceof TypeError?'invalid-utf8':'decoded',
    looksLikeHTML:payload[0]===60,
    looksLikeJSON:[123,91].includes(payload[0])};
   throw diagnostic;
  }
  if(result.code!=null&&Number(result.code)!==0)fail('Upstream rejected request code '+String(result.code).slice(0,20));
  return result;
 }finally{clearTimeout(timer);}
}
export function parseResponse(kind,json,id){
 if(kind==='search')return parseSearchResponse(json);
 if(kind==='rank')return parseRankingResponse(json);
 if(kind==='details')return parseDetailsResponse(json,id);
 fail('Unknown parser kind');
}
// This opt-in is intentionally *not* referenced by public routes.
// Any future live route must require owner authentication, quota control and explicit upstream permission.
