const output=document.querySelector('#result');
try{
 const go=new Go();
 const response=await fetch('./metadata.wasm');
 if(!response.ok)throw Error('Could not load module: '+response.status);
 const {instance}=await WebAssembly.instantiate(await response.arrayBuffer(),go.importObject);
 const runtime=go.run(instance);
 runtime.catch(e=>{output.textContent='FAIL: '+e.message;});
 if(typeof globalThis.hongguoNormalizeCatalog!=='function')throw Error('Bridge was not registered');
 const fixture={items:[
  {id:'123456',title:'Synthetic series',episode_count:4,category:'Drama',playbackUrl:'https://invalid.example/ignored'},
  {id:'invalid/id',title:'Invalid',episode_count:2}
 ]};
 const result=JSON.parse(globalThis.hongguoNormalizeCatalog(JSON.stringify(fixture)));
 if(result.items.length!==1||result.items[0].id!=='123456'||result.items[0].episodeCount!==4||result.items[0].genre!=='Drama'||result.items[0].playbackAvailable!==false||'playbackUrl' in result.items[0])throw Error('Unexpected contract: '+JSON.stringify(result));
 if(!JSON.parse(globalThis.hongguoNormalizeCatalog('invalid')).error)throw Error('Invalid input was not rejected');
 output.textContent='WASM_METADATA_BROWSER=PASS\n'+JSON.stringify(result,null,2);
}catch(e){output.textContent='WASM_METADATA_BROWSER=FAIL\n'+e.message;}
