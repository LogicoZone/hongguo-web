// Offline attempt to bootstrap the real openhongguo Go SDK in workerd.
// Go's BSD-licensed wasm_exec.js is copied from the installed Go toolchain in CI.
// Only local fixture responses are used; no requests leave workerd.
import '../wasm/wasm_exec.js';
import wasmModule from '../wasm/openhongguo.wasm';

export default {
 async fetch(request){
  if(new URL(request.url).pathname!=='/wasm-sdk-start-check')
   return Response.json({error:'Not found'},{status:404});
  try{
   if(typeof globalThis.Go!=='function')throw Error('Go shim missing');
   const go=new globalThis.Go();
   const instance=await WebAssembly.instantiate(wasmModule,go.importObject);
   // Do not await: this program intentionally runs indefinitely after exporting the bridge.
   void go.run(instance);
   const started=typeof globalThis.__openhongguo?.newClient==='function';
   if(!started)throw Error('SDK bridge not initialized');
   let transportCalls=0;
   const mockedRoutes=[];
   const responses={
    '/service/2/device_register/':{new_user:1,device_id_str:'7100000000000001',install_id_str:'7100000000000002'},
    '/reading/bookapi/search/tab/v':{code:0,message:'SUCCESS',search_tabs:[{tab_type:11,title:'短剧',
      has_more:false,data:[{video_data:[{series_id:'7100000000000101',title:'Fixture Lantern Court',
      video_detail:{series_title:'Fixture Lantern Court',series_intro:'A public synopsis.',episode_cnt:2}}]}]}]}
   };
   const client=globalThis.__openhongguo.newClient({
    options:JSON.stringify({retryAttempts:1,deviceResets:0,apiOrigin:'https://example.invalid',
      registerOrigin:'https://example.invalid',distributionOrigin:'https://example.invalid'}),
    transport:async req=>{
      transportCalls++;
      const u=new URL(req.url);
      if(u.origin!=='https://example.invalid'||!Object.hasOwn(responses,u.pathname))
       throw Error('Unknown fixture route');
      mockedRoutes.push(u.pathname);
      return {status:200,headers:{'content-type':'application/json'},cookies:{},
        body:new TextEncoder().encode(JSON.stringify(responses[u.pathname]))};
    },
    profile:{load:async()=>null,save:async()=>{},reset:async()=>{}}
   });
   const clientCreated=typeof client?.call==='function';
   let invalidOperationRejected=false;
   if(clientCreated){
    try{await client.call('__nonexistent_offline_ci_method__','[]');}
    catch{invalidOperationRejected=true;}
   }
   let fixtureSearchPassed=false;
   let searchError='';
   if(clientCreated){
    try{
      const raw=await client.call('search',JSON.stringify(['短剧',{pageSize:20}]));
      const result=JSON.parse(raw);
      fixtureSearchPassed=result.items?.length===1&&
        result.items[0]?.id==='7100000000000101'&&
        result.items[0]?.title==='Fixture Lantern Court';
    }catch(e){searchError=String(e?.message??e).slice(0,160);}
   }
   return Response.json({started,upstreamRequests:0,mockedTransportCalls:transportCalls,
     mockedRoutes,goShimLoaded:true,wasmInstantiated:true,clientCreated,
     invalidOperationRejected,fixtureSearchPassed,searchError,
     passed:started&&clientCreated&&invalidOperationRejected&&fixtureSearchPassed&&transportCalls===2});
  }catch(e){
   return Response.json({passed:false,error:String(e?.message??e).slice(0,220),
    upstreamRequests:0},{status:500});
  }
 }
};
