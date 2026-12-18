// API-first integration boundary. Disabled for real upstream traffic until documented
// authorization is available. Fixture mode exercises the actual JSON parsers, not HTML.
import {parseSearchResponse,parseRankingResponse,parseDetailsResponse} from './app-api-parser.js';
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,OPTIONS','Access-Control-Allow-Headers':'Accept,Content-Type','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json=(x,status=200)=>Response.json(x,{status,headers});
const DRAMA_ID='111111111';
const SEARCH={code:0,search_tabs:[{has_more:false,data:[
 {book_id:DRAMA_ID,video_detail:{series_title:'離線 API 測試短劇',episode_cnt:2,series_intro:'僅供 API 合約測試'},video_data:{cover:'https://example.invalid/test-cover.jpg'}}
]}]};
const RANK={code:0,data:{cell_view:{has_more:false,cell_data:[
 {video_data:{series_id:DRAMA_ID,title:'離線 API 測試短劇',episode_cnt:2,video_desc:'僅供 API 合約測試',cover:'https://example.invalid/test-cover.jpg'}}
]}}};
const DETAIL={code:0,data:{[DRAMA_ID]:{video_data:{series_title:'離線 API 測試短劇',series_intro:'僅供 API 合約測試',episode_cnt:2,video_list:[{vid_index:1,title:'第1集'},{vid_index:2,title:'第2集'}]}}}};
const mode=env=>env?.HG_JSON_PROVIDER==='fixture'?'fixture':'disabled';
function deny(){return json({error:'Live JSON API access is not configured; authorization is required',source:'signed-app-api',live:false},503);}
export function routeJsonApi(request,env){
 const u=new URL(request.url),path=u.pathname;
 if(!path.startsWith('/api/json/'))return null;
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='GET')return json({error:'Method not allowed'},405);
 const configured=mode(env);
 if(path==='/api/json/source')return json({mode:configured,source:'signed-app-json',live:false,
  upstreamRequests:0,playbackAvailable:false,authorizedLiveAccess:false});
 if(configured!=='fixture')return deny();
 if(path==='/api/json/dramas'){
  const list=parseRankingResponse(RANK);
  return json({...list,demo:true,offlineFixture:true,source:'signed-json-fixture'});
 }
 if(path==='/api/json/search'){
  const q=(u.searchParams.get('q')||'').trim().slice(0,80);
  const list=parseSearchResponse(SEARCH);
  return json({...list,demo:true,offlineFixture:true,source:'signed-json-fixture',
   items:list.items.filter(x=>(x.title+' '+x.description).toLocaleLowerCase().includes(q.toLocaleLowerCase()))});
 }
 const detail=path.match(/^\/api\/json\/dramas\/([0-9]{1,30})$/);
 if(detail){
  if(detail[1]!==DRAMA_ID)return json({error:'Not found'},404);
  return json({...parseDetailsResponse(DETAIL,DRAMA_ID),demo:true,offlineFixture:true,source:'signed-json-fixture'});
 }
 if(/^\/api\/json\/dramas\/[0-9]{1,30}\/episodes\/[0-9]+$/.test(path))
  return json({error:'No licensed playback source is configured',playbackAvailable:false},404);
 return json({error:'Not found'},404);
}
