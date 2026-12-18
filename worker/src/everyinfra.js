// Optional third-party metadata provider. Not affiliated with Hongguo.
// IMPORTANT: this provider is metered; do not enable on public endpoints without access controls.
// API docs: https://everyinfra.com/hongguo-api
const URL='https://api.everyinfra.com/api/v1/social';
const norm=x=>({id:String(x.id??''),title:String(x.title??''),description:String(x.description??''),genre:Array.isArray(x.tags)?x.tags.join('、'):'',coverUrl:typeof x.cover_url==='string'?x.cover_url:'',episodeCount:Number.isInteger(x.episode_count)?x.episode_count:0});
export async function everyinfra(env,action,params={}){
 if(!env.EVERYINFRA_API_KEY)throw Error('EveryInfra API secret not configured');
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),25000);
 try{
  const response=await fetch(URL,{method:'POST',headers:{'Authorization':'Bearer '+env.EVERYINFRA_API_KEY,'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({platform:'hongguo',action,params}),signal:controller.signal});
  if(!response.ok)throw Error('EveryInfra returned HTTP '+response.status);
  const data=await response.json();
  if(!('results'in data))throw Error('EveryInfra response missing results');
  return data.results;
 }finally{clearTimeout(timer);}
}
export function listResult(raw){
 if(!Array.isArray(raw))throw Error('Expected results array');
 return {demo:false,provider:'everyinfra',items:raw.slice(0,100).map(norm).filter(x=>x.id&&x.title)};
}
export function detailResult(raw,id){
 if(!raw||Array.isArray(raw)||typeof raw!=='object')throw Error('Expected detail object');
 const d=norm(raw);
 if(!d.id)d.id=id;
 if(!d.title)throw Error('Missing title');
 const count=Math.max(0,Math.min(d.episodeCount,500));
 return {demo:false,provider:'everyinfra',...d,episodes:Array.from({length:count},(_,i)=>({number:i+1})),playbackAvailable:false};
}
