import {publicLinkList,publicLinkDetail} from './public-link-catalog.js';
// Contract-level catalog routes using synthetic fixtures only.
// This is not a Hongguo content feed and makes no outbound requests.
// Designed to match the existing GitHub Pages frontend API contract.
import {normalizeList,normalizeDetail,offlineMetadataFixtures} from './metadata-adapter.js';
const headers={
 'Access-Control-Allow-Origin':'*',
 'Access-Control-Allow-Methods':'GET,OPTIONS',
 'Access-Control-Allow-Headers':'Accept,Content-Type',
 'Cache-Control':'no-store',
 'X-Content-Type-Options':'nosniff'
};
const json=(value,status=200)=>Response.json(value,{status,headers});
const list=()=>normalizeList([...offlineMetadataFixtures.search,...offlineMetadataFixtures.rank]);
export function routeCatalog(request){
 const url=new URL(request.url);
 const path=url.pathname;
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='GET')return json({error:'Method not allowed'},405);
 if(path==='/api/public/source')return json({mode:'curated-public-links',live:false,paidApi:false,videoPlayback:false,lastReviewed:'2026-12-18'});
 if(path==='/api/public/dramas')return json(publicLinkList());
 if(path==='/api/public/search')return json(publicLinkList(url.searchParams.get('q')||''));
 const publicDetail=path.match(/^\/api\/public\/dramas\/([0-9]{1,30})$/);
 if(publicDetail){
  const item=publicLinkDetail(publicDetail[1]);
  return item?json(item):json({error:'Not found'},404);
 }
 if(path==='/api/source')return json({mode:'offline-fixture',catalogConfigured:false,realHongguo:false,playbackAvailable:false});
 if(path==='/api/dramas')return json(list());
 if(path==='/api/search'){
   const q=(url.searchParams.get('q')||'').trim().toLocaleLowerCase().slice(0,80);
   const data=list();
   return json({...data,items:data.items.filter(x=>(x.title+' '+x.description+' '+x.genre).toLocaleLowerCase().includes(q))});
 }
 const detail=path.match(/^\/api\/dramas\/([0-9]{1,30})$/);
 if(detail){
   if(detail[1]!==offlineMetadataFixtures.details.seriesId)return json({error:'Not found'},404);
   const d=offlineMetadataFixtures.details;
   return json({...normalizeDetail(d.seriesId,d.metadata,d.episodes),offlineFixture:true});
 }
 if(/^\/api\/dramas\/[0-9]{1,30}\/episodes\/[0-9]+$/.test(path))
   return json({error:'Video playback is unavailable for offline metadata fixtures'},404);
 return null;
}
