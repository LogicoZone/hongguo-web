// Workerd-only check: is the Go-generated binary recognized as a WebAssembly.Module?
// This does not initialize the Go runtime, sign requests, or contact upstream APIs.
// Binary is created locally by CI and is NOT checked into Git.
import wasmModule from '../wasm/openhongguo.wasm';
export default {
 async fetch(request){
  if(new URL(request.url).pathname!=='/wasm-runtime-check')return Response.json({error:'Not found'},{status:404});
  try{
   const imports=WebAssembly.Module.imports(wasmModule);
   const exports=WebAssembly.Module.exports(wasmModule);
   const hasGoRuntime=imports.some(x=>x.module==='gojs'||x.module==='go');
   const hasEntrypoint=exports.some(x=>x.kind==='function'&&x.name==='run');
   return Response.json({runtime:'workerd',moduleLoaded:wasmModule instanceof WebAssembly.Module,
    goRuntimeImports:hasGoRuntime,goEntrypointExport:hasEntrypoint,
    importCount:imports.length,exportCount:exports.length,
    initialized:false,upstreamRequests:0,
    passed:wasmModule instanceof WebAssembly.Module&&hasGoRuntime&&hasEntrypoint});
  }catch(e){return Response.json({passed:false,error:String(e.message),upstreamRequests:0},{status:500});}
 }
};
