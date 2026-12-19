// Hosted preview: synthetic runtime check, plus temporary authenticated live test.
// Existing catalog routes remain available; preview cannot serve actual SDK content.
import production from './index.js';
import {liveProbe} from './wasm-live-check.js';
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
  if(path==='/api/wasm-live-check')return liveProbe(request,sdk);
  if(path!=='/api/wasm-preview')return production.fetch(request,env,ctx);
  if(request.method!=='GET')return json({error:'Method not allowed'},405);
  if(running)return json({error:'Probe busy'},429);
  running=true;
  let mockedCalls=0;
  try{
    const api=await sdk();
    const replies={
      '/service/2/device_register/':{new_user:1,device_id_str:'7100000000000001',install_id_str:'7100000000000002'},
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
    const data=JSON.parse(await client.call('search',JSON.stringify(['offline-fixture',{pageSize:1}])));
    const passed=mockedCalls===2&&data.items?.[0]?.title==='Fixture Lantern Court';
    return json({passed,runtime:'workers-hosted-preview',fixture:true,upstreamRequests:0,mockedCalls,itemCount:data.items?.length??0},passed?200:500);
  }catch(e){return json({passed:false,runtime:'workers-hosted-preview',fixture:true,upstreamRequests:0,mockedCalls,error:'WASM fixture failed'},500);}
  finally{running=false;}
}};
