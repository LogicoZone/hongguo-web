// Ephemeral CI-only Workers runtime API feasibility probe.
// Do not deploy. No public route, no playback, no retries, no rate-limit evasion.
// A one-shot test of whether the ported signer is sufficient for an authenticated
// metadata search with an anonymous profile created by the SDK.
import {buildSearch,signRequest,requestJSON,parseResponse} from './app-api-client.js';
export default {
 async fetch(request,env){
  const url=new URL(request.url);
  if(request.method!=='POST'||url.pathname!=='/internal/research-once')
   return Response.json({error:'Not found'},{status:404});
  // The endpoint is only used in loopback workerd inside a temporary CI runner.
  // No profile fields or signatures are logged or returned.
  if(!env?.HG_RESEARCH_TOKEN||request.headers.get('X-Research-Token')!==env.HG_RESEARCH_TOKEN)
   return Response.json({error:'Forbidden'},{status:403});
  if(!env.HG_RESEARCH_DEVICE_ID)
   return Response.json({result:'missing_device_id'},{status:400});
  let stage='import_signer';
  try{
   const {default:signer}=await import('../vendor/thl-sign.cjs');
   stage='build_and_sign';
   const req=signRequest(signer,buildSearch('全球死考',env.HG_RESEARCH_DEVICE_ID,Date.now()));
   stage='request_upstream';
   const payload=await requestJSON(req);
   stage='parse_response';
   const parsed=parseResponse('search',payload);
   return Response.json({result:parsed.items.length?'live_search_success':'live_search_empty',
    source:'unofficial-signed-app-api',realUpstreamRequest:true,
    itemCount:parsed.items.length,sample:parsed.items.slice(0,3).map(x=>({id:x.id,title:x.title})),
    playbackTested:false},{headers:{'Cache-Control':'no-store'}});
  }catch(err){
   // Only expose broad failure category (never upstream body, headers, cookies or identity).
   let category='client_failure';
   const msg=String(err?.message||'');
   if(err?.name==='UpstreamJSONDecodeError')category='upstream_json_decode_error';
   else if(/status 4\\d\\d/.test(msg))category='upstream_http_4xx';
   else if(/status 5\d\d/.test(msg))category='upstream_http_5xx';
   else if(/rejected request code/.test(msg))category='upstream_application_rejected';
   else if(/did not return JSON/.test(msg))category='non_json_upstream';
   else if(/timed out|aborted|AbortError/.test(msg))category='timeout';
   return Response.json({result:'live_search_failed',category,stage,errorClass:err?.name||'Error',diagnostic:err?.name==='UpstreamJSONDecodeError'?err.diagnostic:undefined,realUpstreamRequest:stage==='request_upstream'||stage==='parse_response',
    playbackTested:false},{headers:{'Cache-Control':'no-store'}});
  }
 }
};
