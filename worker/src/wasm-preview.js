// Hosted preview: synthetic metadata only, no upstream network traffic.
// Existing catalog routes remain available; preview cannot serve actual SDK content.
import production from './index.js';
import {readSeriesWithEpisodes} from './wasm-detail-adapter.js';
import '../wasm/wasm_exec.js';
import wasmModule from '../wasm/openhongguo.wasm';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
let bridge;
let running=false;
async function sdk(){
  if(!bridge){
    const go=new globalThis.Go();
    const instance=await WebAssembly.instantiate(wasmModule,go.importObject);
    void go.run(instance);
    bridge=globalThis.__openhongguo;
    if(typeof bridge?.newClient!=='function')throw Error('SDK unavailable');
  }
  return bridge;
}
export default {async fetch(request,env,ctx){
  const path=new URL(request.url).pathname;
  const detail=path==='/api/wasm-detail-preview';
  if(!detail&&path!=='/api/wasm-preview')return production.fetch(request,env,ctx);
  if(request.method!=='GET')return json({error:'Method not allowed'},405);
  if(running)return json({error:'Probe busy'},429);
  running=true;
  let mockedCalls=0;
  try{
    const api=await sdk();
    const id='7100000000000101';
    const count=784;
    const video_data={series_id:id,series_id_str:id,series_title:'Fixture Lantern Court',series_intro:'Synthetic synopsis.',episode_cnt:count,series_status:1,video_list:Array.from({length:count},(_,i)=>({vid:String(7100000000000201+i),series_id:id,vid_index:i+1,title:'Episode '+(i+1),duration:90,disable_play:true}))};
    const replies={
      '/service/2/device_register/':{new_user:1,device_id_str:'7100000000000001',install_id_str:'7100000000000002'},
      '/novel/player/multi_video_detail/player/v1':{code:0,message:'SUCCESS',data:{[id]:{video_data}}},
      '/reading/bookapi/search/tab/v':{code:0,message:'SUCCESS',search_tabs:[{tab_type:11,title:'短剧',has_more:false,data:[{video_data:[{series_id:'7100000000000101',title:'Fixture Lantern Court',video_detail:{series_title:'Fixture Lantern Court',episode_cnt:2}}]}]}]}
    };
    const client=api.newClient({
      options:JSON.stringify({retryAttempts:1,deviceResets:0,apiOrigin:'https://example.invalid',registerOrigin:'https://example.invalid',distributionOrigin:'https://example.invalid'}),
      transport:async req=>{
        const u=new URL(req.url);
        if(u.origin!=='https://example.invalid'||!Object.hasOwn(replies,u.pathname)||++mockedCalls>2)throw Error('Fixture only');
        return {status:200,headers:{'content-type':'application/json'},cookies:{},body:new TextEncoder().encode(JSON.stringify(replies[u.pathname]))};
      },
      profile:{load:async()=>null,save:async()=>{},reset:async()=>{throw Error('Disabled');}}
    });
    if(detail){
      const data=await readSeriesWithEpisodes(client,id);
      const passed=mockedCalls===2&&data.id===id&&data.episodeCount===count&&data.declaredEpisodeCount===count&&data.episodes.every((ep,i)=>ep.number===i+1)&&data.playbackAvailable===false;
      return json({passed,runtime:'workers-hosted-preview',fixture:true,upstreamRequests:0,mockedCalls,metadataCalls:mockedCalls-1,episodeCount:data.episodeCount,declaredEpisodeCount:data.declaredEpisodeCount,firstEpisode:data.episodes[0]?.number,lastEpisode:data.episodes.at(-1)?.number,playbackTested:false},passed?200:500);
    }
    const data=JSON.parse(await client.call('search',JSON.stringify(['offline-fixture',{pageSize:1}])));
    const passed=mockedCalls===2&&data.items?.[0]?.title==='Fixture Lantern Court';
    return json({passed,runtime:'workers-hosted-preview',fixture:true,upstreamRequests:0,mockedCalls,itemCount:data.items?.length??0},passed?200:500);
  }catch(e){return json({passed:false,runtime:'workers-hosted-preview',fixture:true,upstreamRequests:0,mockedCalls,error:'WASM fixture failed'},500);}
  finally{running=false;}
}};
