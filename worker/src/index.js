const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,OPTIONS','Access-Control-Allow-Headers':'Content-Type,Accept','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const drama=[
 {id:'demo-city',title:'城市微光（示範）',description:'用來測試搜尋、選集、收藏及播放流程的虛構作品。',genre:'現代',episodes:[{number:1},{number:2}]},
 {id:'demo-time',title:'時光來信（示範）',description:'本項目只包含示範資料，不包含紅果影音。',genre:'劇情',episodes:[{number:1}]},
 {id:'demo-adventure',title:'冒險日記（示範）',description:'可在手機 Safari 測試響應式介面。',genre:'冒險',episodes:[{number:1}]}
];
const SAMPLE_VIDEO='https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4';
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
export default {async fetch(request){
 const url=new URL(request.url),path=url.pathname;
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='GET')return json({error:'Method not allowed'},405);
 if(path==='/health'||path==='/api/health')return json({ok:true,runtime:'cloudflare-workers',mode:'demo',timestamp:new Date().toISOString()});
 if(path==='/api/dramas')return json({demo:true,items:drama.map(({episodes,...x})=>({...x,episodeCount:episodes.length}))});
 if(path==='/api/search'){const q=(url.searchParams.get('q')||'').trim().toLocaleLowerCase();return json({demo:true,items:drama.filter(x=>(x.title+' '+x.description+' '+x.genre).toLocaleLowerCase().includes(q)).map(({episodes,...x})=>({...x,episodeCount:episodes.length}))});}
 const match=path.match(/^\/api\/dramas\/([a-z0-9-]+)(?:\/episodes\/(\d+))?$/);if(match){const item=drama.find(x=>x.id===match[1]);if(!item)return json({error:'Not found'},404);if(match[2]){const n=Number(match[2]);if(!item.episodes.some(e=>e.number===n))return json({error:'Episode not found'},404);return json({demo:true,id:item.id,episode:n,playbackUrl:SAMPLE_VIDEO,source:'public-sample-video'});}return json({...item,demo:true});}
 return json({error:'Not found',available:['/health','/api/dramas','/api/search?q=','/api/dramas/demo-city','/api/dramas/demo-city/episodes/1']},404);
}};
