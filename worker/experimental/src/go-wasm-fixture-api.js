// Experimental API facade executing the actual openhongguo Go SDK inside Cloudflare workerd.
// All transport responses are synthetic and allowlisted: NO network or media access.
// CI supplies compiled .wasm and the Go runtime shim; this module is NOT deployed.
import '../wasm/wasm_exec.js';
import wasmModule from '../wasm/openhongguo.wasm';
const cors={'Access-Control-Allow-Origin':'*','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json=(value,status=200)=>Response.json(value,{status,headers:cors});
let bootstrap;
async function sdk(){
 bootstrap??=(async()=>{
  const go=new globalThis.Go();
  const instance=await WebAssembly.instantiate(wasmModule,go.importObject);
  void go.run(instance);
  if(typeof globalThis.__openhongguo?.newClient!=='function')throw Error('Go SDK bridge unavailable');
  return globalThis.__openhongguo;
 })();
 return bootstrap;
}
function mockedClient(api){
 const replies={
  '/service/2/device_register/':{new_user:1,device_id_str:'7100000000000001',install_id_str:'7100000000000002'},
  '/reading/bookapi/search/tab/v':{code:0,message:'SUCCESS',search_tabs:[{tab_type:11,title:'短剧',
   has_more:false,data:[{video_data:[{series_id:'7100000000000101',title:'Fixture Lantern Court',
    video_detail:{series_title:'Fixture Lantern Court',series_intro:'Synthetic synopsis.',episode_cnt:2}}]}]}]}
 };
 let calls=0;
 const client=api.newClient({
  options:JSON.stringify({retryAttempts:1,deviceResets:0,apiOrigin:'https://example.invalid',
   registerOrigin:'https://example.invalid',distributionOrigin:'https://example.invalid'}),
  transport:async request=>{
   calls++;
   const url=new URL(request.url);
   if(url.origin!=='https://example.invalid'||!Object.hasOwn(replies,url.pathname))
    throw Error('Unexpected transport destination');
   return {status:200,headers:{'content-type':'application/json'},cookies:{},
    body:new TextEncoder().encode(JSON.stringify(replies[url.pathname]))};
  },
  profile:{load:async()=>null,save:async()=>{},reset:async()=>{}}
 });
 if(typeof client.call!=='function')throw Error('Fixture SDK client unavailable');
 return {client,getCalls:()=>calls};
}
export default {
 async fetch(request){
  const u=new URL(request.url);
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Methods':'GET,OPTIONS'}});
  if(request.method!=='GET')return json({error:'Method not allowed'},405);
  if(u.pathname==='/api/go/source')return json({mode:'go-wasm-fixture',offline:true,live:false,
   upstreamRequests:0,playbackAvailable:false});
  if(u.pathname!=='/api/go/search')return json({error:'Not found'},404);
  const q=(u.searchParams.get('q')||'').trim().slice(0,80);
  if(!q)return json({error:'Search query required'},400);
  try{
   const bridge=await sdk();
   const {client,getCalls}=mockedClient(bridge);
   const raw=await client.call('search',JSON.stringify([q,{pageSize:10}]));
   const result=JSON.parse(raw);
   if(!Array.isArray(result.items))throw Error('Malformed Go SDK search result');
   return json({demo:true,offlineFixture:true,live:false,source:'go-wasm-fixture',
    upstreamRequests:0,mockedTransportCalls:getCalls(),
    items:result.items.slice(0,10).map(x=>({
     id:String(x.id),title:String(x.title),description:String(x.synopsis??''),
     genre:'',episodeCount:Number(x.episodeCount??x.episode_count??0),
     playbackAvailable:false
    }))});
  }catch(e){return json({error:'Go WASM offline fixture failed',detail:String(e?.message??e).slice(0,150)},500);}
 }
};
