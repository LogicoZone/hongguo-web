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
 async fetch(request){
  const catalog=routeCatalog(request);
  if(catalog)return catalog;
  const pathname=new URL(request.url).pathname;
  if(!['/offline-check','/request-check','/metadata-check'].includes(pathname))return Response.json({error:'Not found'},{status:404});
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
