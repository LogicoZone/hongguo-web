import {runSigningTest} from './signing-test.js';
import {sm3,hex} from './sm3.js';
import { createHash } from 'node:crypto';
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,OPTIONS','Access-Control-Allow-Headers':'Content-Type,Accept','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const drama=[
 {id:'demo-city',title:'城市微光（示範）',description:'用來測試搜尋、選集、收藏及播放流程的虛構作品。',genre:'現代',episodes:[{number:1},{number:2}]},
 {id:'demo-time',title:'時光來信（示範）',description:'本項目只包含示範資料，不包含紅果影音。',genre:'劇情',episodes:[{number:1}]},
 {id:'demo-adventure',title:'冒險日記（示範）',description:'可在手機 Safari 測試響應式介面。',genre:'冒險',episodes:[{number:1}]}
];
const SAMPLE_VIDEO='https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';

/**
 * Optional, licensed metadata adapter.
 * Set CATALOG_API_BASE_URL to an API you are authorized to use.
 * Expected upstream response: { items: [{ id, title, description?, genre?, coverUrl?, episodeCount? }] }.
 * Configure an optional CATALOG_API_TOKEN as a Worker secret.
 * Never forward playback URLs, access keys, or user credentials to the browser.
 */
const catalogEnabled=env=>Boolean(env?.CATALOG_API_BASE_URL);
function catalogOrigin(env){
 const raw=env.CATALOG_API_BASE_URL;
 const base=new URL(raw);
 if(base.protocol!=='https:'||base.username||base.password||base.search||base.hash)throw new Error('CATALOG_API_BASE_URL must be an HTTPS base URL without credentials or query');
 return base;
}
async function catalogFetch(env,path,query={}){
 const endpoint=catalogOrigin(env);
 const prefix=endpoint.pathname.replace(/\/$/,'');
 endpoint.pathname=prefix+path;
 for(const [k,v]of Object.entries(query))if(v!==undefined)endpoint.searchParams.set(k,String(v));
 const opts={headers:{Accept:'application/json'},redirect:'error'};
 if(env.CATALOG_API_TOKEN)opts.headers.Authorization='Bearer '+env.CATALOG_API_TOKEN;
 const response=await fetch(endpoint.toString(),opts);
 if(!response.ok)throw new Error('Catalog API returned HTTP '+response.status);
 if(!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')||''))throw new Error('Catalog API must return JSON');
 const body=await response.json();
 return body;
}
function normalizeList(body){
 if(!body||!Array.isArray(body.items))throw new Error('Catalog API response must include an items array');
 return {demo:false,items:body.items.slice(0,100).filter(x=>x&&typeof x.id==='string'&&/^[a-zA-Z0-9_-]{1,150}$/.test(x.id)&&typeof x.title==='string'&&x.title.trim()).map(x=>({
  id:x.id,title:x.title.slice(0,250),playbackAvailable:false,
  description:typeof x.description==='string'?x.description.slice(0,1500):'',
  genre:typeof x.genre==='string'?x.genre.slice(0,100):'',
  coverUrl:typeof x.coverUrl==='string'&&x.coverUrl.startsWith('https://')?x.coverUrl:undefined,
  episodeCount:Number.isInteger(x.episodeCount)&&x.episodeCount>=0?x.episodeCount:undefined
 }))};
}

const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
export default {async fetch(request,env){
 const url=new URL(request.url),path=url.pathname;
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='GET')return json({error:'Method not allowed'},405);
 if(path==='/api/signing-test')return json(runSigningTest());
 if(path==='/api/compat'){
  const checks={};
  for(const alg of ['sha256','md5','sm3']){
    try {
      const digest=createHash(alg).update('abc').digest('hex');
      checks[alg]={supported:true,digestLength:digest.length};
    } catch(e) {
      checks[alg]={supported:false};
    }
  }
  const vectors=[
    {message:'abc',expected:'66c7f0f462eeedd9d1f2d46bdc10e4e24167c4875cf2f7a2297da02b8f4ba8e0'},
    {message:'',expected:'1ab21d8355cfa17f8e61194831e81a8f22bec8c728fefb747ed035eb5082aa2b'}
  ];
  const sm3Tests=vectors.map(v=>({message:v.message||'(empty)',passed:hex(sm3(v.message))===v.expected}));
  return json({runtime:'cloudflare-workers',nodeCrypto:true,hashes:checks,portableSm3:{available:true,selfTests:sm3Tests,passed:sm3Tests.every(x=>x.passed)},signingIntegration:'not-configured',note:'Pure-JS SM3 compatibility only; no upstream Hongguo requests are made.'});
 }
 if(path==='/health'||path==='/api/health')return json({ok:true,runtime:'cloudflare-workers',mode:catalogEnabled(env)?'catalog-configured':'demo',timestamp:new Date().toISOString()});
 if(path==='/api/source')return json({mode:catalogEnabled(env)?'catalog-configured':'demo',catalogConfigured:catalogEnabled(env),demo:!catalogEnabled(env),playbackAvailable:!catalogEnabled(env),note:catalogEnabled(env)?'Configured metadata provider; no video playback is included.':'Synthetic catalog and public sample video only.'});

 if(catalogEnabled(env)&&(path==='/api/dramas'||path==='/api/search')){
  try{
   if(path==='/api/search'){
    const q=(url.searchParams.get('q')||'').trim().slice(0,80);
    return json(normalizeList(await catalogFetch(env,'/search',{q})));
   }
   return json(normalizeList(await catalogFetch(env,'/dramas')));
  }catch(error){return json({error:'Catalog unavailable',mode:'catalog-configured'},502);}
 }

 if(path==='/api/dramas')return json({demo:true,items:drama.map(({episodes,...x})=>({...x,episodeCount:episodes.length}))});
 if(path==='/api/search'){const q=(url.searchParams.get('q')||'').trim().toLocaleLowerCase();return json({demo:true,items:drama.filter(x=>(x.title+' '+x.description+' '+x.genre).toLocaleLowerCase().includes(q)).map(({episodes,...x})=>({...x,episodeCount:episodes.length}))});}
 if(catalogEnabled(env)&&path.startsWith('/api/dramas/')){
  const detailMatch=path.match(/^\/api\/dramas\/([a-zA-Z0-9_-]{1,150})$/);
  if(!detailMatch)return json({error:'Playback unavailable until authorized source is configured'},404);
  try{
   const detail=await catalogFetch(env,'/dramas/'+encodeURIComponent(detailMatch[1]));
   if(!detail||detail.id!==detailMatch[1]||typeof detail.title!=='string'||!detail.title.trim()||!Array.isArray(detail.episodes))throw new Error('Invalid drama detail response');
   return json({demo:false,id:detail.id,title:detail.title.slice(0,250),description:typeof detail.description==='string'?detail.description.slice(0,1500):'',genre:typeof detail.genre==='string'?detail.genre.slice(0,100):'',playbackAvailable:false,episodeCount:detail.episodes.length,episodesTruncated:detail.episodes.length>2000,episodes:detail.episodes.slice(0,2000).filter(e=>e&&Number.isSafeInteger(e.number)&&e.number>0).map(e=>({number:e.number}))});
  }catch(error){return json({error:'Catalog detail unavailable',mode:'catalog-configured'},502);}
 }
 const match=path.match(/^\/api\/dramas\/([a-z0-9-]+)(?:\/episodes\/(\d+))?$/);if(match){const item=drama.find(x=>x.id===match[1]);if(!item)return json({error:'Not found'},404);if(match[2]){const n=Number(match[2]);if(!item.episodes.some(e=>e.number===n))return json({error:'Episode not found'},404);return json({demo:true,id:item.id,episode:n,playbackUrl:SAMPLE_VIDEO,source:'public-sample-video'});}return json({...item,demo:true});}
 return json({error:'Not found',available:['/health','/api/dramas','/api/search?q=','/api/dramas/demo-city','/api/dramas/demo-city/episodes/1']},404);
}};
