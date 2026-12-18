// Offline attempt to bootstrap the real openhongguo Go SDK in workerd.
// Go's BSD-licensed wasm_exec.js is copied from the installed Go toolchain in CI.
// No client is created, no device is registered, and no requests leave workerd.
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
   const client=globalThis.__openhongguo.newClient({
    options:JSON.stringify({retryAttempts:1,deviceResets:0}),
    transport:async()=>{transportCalls++;throw Error('Unexpected network request');},
    profile:{load:async()=>null,save:async()=>{},reset:async()=>{}}
   });
   const clientCreated=typeof client?.call==='function';
   let invalidOperationRejected=false;
   if(clientCreated){
    try{await client.call('__nonexistent_offline_ci_method__','[]');}
    catch{invalidOperationRejected=true;}
   }
   let rejectedSearch=false;
   if(clientCreated){
    try{await client.call('search',JSON.stringify(['offline-ci',{}]));}
    catch{rejectedSearch=true;}
   }
   return Response.json({started,upstreamRequests:0,mockedTransportCalls:transportCalls,
     goShimLoaded:true,wasmInstantiated:true,clientCreated,
     invalidOperationRejected,rejectedSearch,
     passed:started&&clientCreated&&invalidOperationRejected&&rejectedSearch&&transportCalls>0});
  }catch(e){
   return Response.json({passed:false,error:String(e?.message??e).slice(0,220),
    upstreamRequests:0},{status:500});
  }
 }
};
