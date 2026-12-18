import {buildV5UnsignedSearch,buildV5UnsignedHeaders,orderedSearchPairs,V5_APP_VERSION} from './v5-query.js';
import {routeJsonApi} from './json-api-router.js';
import {buildSearch,buildRank,buildDetails,signRequest,requestJSON,parseResponse} from './app-api-client.js';
import {routePublicHtmlCatalog,parsePublicRanking} from './live-html-catalog.js';
import {routeCatalog} from './catalog-router.js';
import {normalizeList,normalizeDetail,offlineMetadataFixtures} from './metadata-adapter.js';
import {prepareSignedOfflineRequest,summarizePreparedRequest} from './request-builder.js';
// Isolated offline signing compatibility Worker. NEVER calls Hongguo or signs arbitrary user input.
// Not wired into the production Worker.
import {createHash} from 'node:crypto';
import {Buffer} from 'node:buffer';
const HEADER_NAMES=['x-gorgon','x-khronos','x-ladon','x-argus','x-helios','x-medusa'];
const TEST_URL='https://example.invalid/offline?device_id=1234567890123456&aid=8662';
const DEVICE={device_id:'1234567890123456'};
const TIMESTAMP=1760000000;
export default {
 async fetch(request,env,ctx){
  const jsonApi=routeJsonApi(request,env);
  if(jsonApi)return jsonApi;
  const live=await routePublicHtmlCatalog(request,env,ctx);
  if(live)return live;
  const catalog=routeCatalog(request);
  if(catalog)return catalog;
  const pathname=new URL(request.url).pathname;
  if(!['/offline-check','/request-check','/metadata-check','/html-parser-check','/api-client-check','/v5-query-check'].includes(pathname))return Response.json({error:'Not found'},{status:404});
  if(pathname==='/v5-query-check'){
   const profile={deviceId:'1234567890123456',installId:'9876543210123456',
    cdid:'12345678-1234-4123-8123-123456789012',openudid:'0011223344556677'};
   const input=buildV5UnsignedSearch(profile,'全球死考',1760000000123);
   const keys=input.query.split('&').map(x=>x.split('=')[0]);
   const expectedPrefix=['iid','device_id','ac','channel','aid','app_name','cdid','version_code','version_name'];
   const expectedTail=['query','tab_type','count','offset','use_correct','bookshelf_search_plan',
    'search_source','tab_name','bookstore_tab','user_is_login','ts','_rticket'];
   const h=buildV5UnsignedHeaders(1760000000123);
   const tests={
    v5Headers:h['x-khronos']==='1760000000' &&
      h['x-ss-req-ticket']==='1760000000123' &&
      h['x-ladon']===btoa(String.fromCharCode(0x68,0xe7,0x78,0x00)) &&
      h['sdk-version']==='2'&&h['x-vc-bdturing-sdk-version']==='3.7.2.cn'&&
      !Object.hasOwn(h,'x-medusa'),
    version:V5_APP_VERSION==='7.3.9.32'&&input.query.includes('version_code=73932'),
    prefix:expectedPrefix.every((v,i)=>keys[i]===v),
    tail:expectedTail.every((v,i)=>keys[keys.length-expectedTail.length+i]===v),
    utf8:input.query.includes('query=%E5%85%A8%E7%90%83%E6%AD%BB%E8%80%83'),
    timestamps:input.query.endsWith('ts=1760000000&_rticket=1760000000123'),
    allDeviceFields:orderedSearchPairs(profile,'全球死考').length===39,
    nonNetwork:input.networkAllowed===false&&input.requiresV5Signer===true
   };
   return Response.json({offline:true,upstreamRequests:0,passed:Object.values(tests).every(Boolean),
    tests,queryKeys:keys,signatureGenerated:false,deviceValuesRedacted:true},
    {headers:{'Cache-Control':'no-store'}});
  }
  if(pathname==='/api-client-check'){
   const {default:signer}=await import('../vendor/thl-sign.cjs');
   const deviceId='1234567890123456',now=1760000000123;
   const fixtures=[
    ['search',buildSearch('測試',deviceId,now)],
    ['rank',buildRank('new',deviceId,now,'00000000-0000-4000-8000-000000000001')],
    ['details',buildDetails('111111111',deviceId,now)]
   ];
   const requestDiagnostics=[];
   for(const [kind,unsigned] of fixtures){
    const signed=signRequest(signer,unsigned);
    const fakeResponse={search:{code:0,search_tabs:[{has_more:false,data:[{book_id:'111111111',video_detail:{series_title:'測試作品',episode_cnt:2},video_data:{cover:'https://example.invalid/cover.jpg'}}]}]},
      rank:{code:0,data:{cell_view:{has_more:false,cell_data:[{video_data:{series_id:'111111111',title:'測試作品',episode_cnt:2}}]}}},
      details:{code:0,data:{'111111111':{video_data:{series_title:'測試作品',episode_cnt:2,video_list:[{vid_index:1},{vid_index:2}]}}}}}[kind];
    let called=0;
    const mockTransport=async(url,opts)=>{
     called++;
     if(url!==signed.url||opts.method!==signed.method||!opts.headers['x-khronos'])throw Error('Request mismatch');
     return new Response(JSON.stringify(fakeResponse),{status:200,headers:{'content-type':'application/json'}});
    };
    const parsed=parseResponse(kind,await requestJSON(signed,mockTransport),'111111111');
    const items=kind==='details'?parsed.episodes:parsed.items;
    requestDiagnostics.push({kind,transportCalls:called,parsedItems:items.length,signaturesPresent:!!signed.headers['x-argus'],privateNetworkCalls:0});
   }
   const negativeCases=[
    ['error-status',new Response('failed',{status:429,headers:{'content-type':'application/json'}})],
    ['non-json',new Response('not json',{status:200,headers:{'content-type':'text/html'}})],
    ['oversize',new Response('x'.repeat(250001),{status:200,headers:{'content-type':'application/json'}})],
    ['upstream-error',new Response(JSON.stringify({code:110001}),{status:200,headers:{'content-type':'application/json'}})]
   ];
   const rejects=[];
   for(const [name,replay] of negativeCases){
    let rejected=false;
    try{await requestJSON(signRequest(signer,fixtures[0][1]),async()=>replay);}
    catch{rejected=true;}
    rejects.push({case:name,rejected});
   }
   return Response.json({offline:true,
    passed:requestDiagnostics.every(x=>x.transportCalls===1&&x.parsedItems>0&&x.signaturesPresent)&&rejects.every(x=>x.rejected),
    requests:requestDiagnostics,rejections:rejects,upstreamRequests:0});
  }
  if(pathname==='/html-parser-check'){
   const html='<html><body><a href="/detail?series_id=7717682679008742424"><span>公路求生榜一第四季</span></a><a href="/detail?series_id=7717656028162051134">觉醒伪神</a><a href="https://untrusted.invalid/detail?series_id=7717682679008742424">External</a></body></html>';
   const items=await parsePublicRanking(html);
   return Response.json({offline:true,passed:items.length===2&&items[0].title==='公路求生榜一第四季'&&items.every(x=>!x.playbackAvailable),items});
  }
  if(pathname==='/metadata-check'){
   const search=normalizeList(offlineMetadataFixtures.search);
   const rank=normalizeList(offlineMetadataFixtures.rank);
   const d=offlineMetadataFixtures.details;
   const detail=normalizeDetail(d.seriesId,d.metadata,d.episodes);
   const passed=search.items.length===2&&rank.items.length===1&&detail.episodes.length===2&&[...search.items,...rank.items,detail].every(x=>x.playbackAvailable===false);
   return Response.json({offline:true,upstreamRequests:0,metadataNormalized:passed,search,rank,detail},{headers:{'Cache-Control':'no-store'}});
  }
  // Import inside handler: upstream bundle calls crypto/randomness during initialization.
  const {default:signer}=await import('../vendor/thl-sign.cjs');
  if(pathname==='/request-check'){
   const fixtures=['GET','POST'].map(method=>summarizePreparedRequest(prepareSignedOfflineRequest(signer,method)));
   return Response.json({offline:true,upstreamRequests:0,requestConstructionPassed:fixtures.every(x=>x.stubMatches&&x.signingHeadersPresent&&x.signaturesRedacted),fixtures},{headers:{'Cache-Control':'no-store'}});
  }
  const result=[];
  for(const {name,body} of [
   {name:'GET',body:null},
   {name:'POST',body:Buffer.from('{"offline":true}')}
  ]){
   const first=signer.sign(TEST_URL,body,TIMESTAMP,DEVICE);
   const second=signer.sign(TEST_URL,body,TIMESTAMP,DEVICE);
   const headers=HEADER_NAMES.map(k=>({
    name:k,
    present:typeof first[k]==='string'&&first[k].length>0,
    length:typeof first[k]==='string'?first[k].length:0,
    repeatStable:first[k]===second[k]
   }));
   result.push({request:name,allPresent:headers.every(h=>h.present),headers});
  }
  return Response.json({
   runtime:'cloudflare-workers',offline:true,upstreamRequests:0,
   signingModuleLoaded:typeof signer.sign==='function',
   allHeadersPresent:result.every(x=>x.allPresent),
   fixtures:result,
   signatureValuesReturned:false,
   warning:'Synthetic fixture only. No upstream authorization or acceptance verified.'
  },{headers:{'Cache-Control':'no-store'}});
 }
};
