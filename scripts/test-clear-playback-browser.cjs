// Test the actual deployed frontend code, with locally hosted synthetic media
// and a mocked explicitly authorized public-catalog response. No real provider.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const fixture=readFileSync(path.join(root,'frontend/fixtures/hevc.mp4'));
const mediaURL='https://fixture.invalid/clear.mp4';
const headers={'access-control-allow-origin':'*','cache-control':'no-store'};
(async()=>{
 const {default:worker}=await import('../worker/src/index.js');
 const env={CATALOG_API_BASE_URL:'https://catalog.invalid',CATALOG_PUBLIC_PLAYBACK_ENABLED:'true',CATALOG_PLAYBACK_ORIGINS:'https://fixture.invalid'};
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 try{
  const page=await browser.newPage();
  page.on('pageerror',e=>console.error('browser error:',e.message));
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log('browser:',m.text());});
  let conversionFetches=0;
  await page.route('https://hongguo-web-api.shuchen-liu.workers.dev/**',async route=>{
   const p=new URL(route.request().url()).pathname;
   let body;
   if(p==='/api/official')body={items:[{id:'123',title:'Synthetic HEVC (test)',episodeCount:3,officialUrl:'https://hongguoduanju.com/player/123',webAvailability:{open:[[1,2]],locked:[[3,3]]}}]};
   else if(p==='/api/source')body={publicPlaybackConfigured:true};
   else if(p==='/api/dramas')body={demo:false,items:[{id:'123',title:'Synthetic HEVC',genre:'Fixture'}]};
   else if(p==='/api/dramas/123')body={demo:false,id:'123',title:'Synthetic HEVC',playbackAvailable:true,episodes:[{number:1,playbackAvailable:true},{number:2,playbackAvailable:true},{number:3,playbackAvailable:true}]};
   else if(p==='/api/dramas/123/episodes/1'||p==='/api/dramas/123/episodes/2'){
    // Actual Worker normalization, using a synthetic Node-style authorized provider.
    const realFetch=globalThis.fetch;
    try{
     globalThis.fetch=async(url,opts)=>{
      assert.equal(new URL(url).origin,'https://catalog.invalid');
      assert.equal(opts.headers.Authorization,undefined);
      return Response.json({id:'123',episode:Number(p.at(-1)),public:true,protected:false,mediaType:'video/mp4',url:mediaURL,playable:true,allowTranscode:p.endsWith('/1')});
     };
     const response=await worker.fetch(new Request('https://worker.invalid'+p),env);
     assert.equal(response.status,200);
     body=await response.json();
    }finally{globalThis.fetch=realFetch;}
   }
   else return route.fulfill({status:404,headers,contentType:'application/json',body:JSON.stringify({error:'Not found'})});
   await route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(body)});
  });
  await page.route(mediaURL,async route=>{
   const req=route.request(),range=req.headers().range;
   if(req.resourceType()==='fetch')conversionFetches++;
   const h={...headers,'accept-ranges':'bytes'};
   const match=range?.match(/^bytes=(\d+)-(\d*)$/);
   if(match){
    const start=Number(match[1]),end=Math.min(match[2]?Number(match[2]):fixture.length-1,fixture.length-1);
    if(start>end)return route.fulfill({status:416,headers:{...h,'content-range':'bytes */'+fixture.length}});
    return route.fulfill({status:206,headers:{...h,'content-range':'bytes '+start+'-'+end+'/'+fixture.length},contentType:'video/mp4',body:fixture.subarray(start,end+1)});
   }
   return route.fulfill({status:200,headers:h,contentType:'video/mp4',body:fixture});
  });
  await page.route('https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm/**',async route=>{
   const name=new URL(route.request().url()).pathname.split('/').pop();
   if(!['ffmpeg-core.js','ffmpeg-core.wasm'].includes(name))return route.abort();
   return route.fulfill({status:200,headers,contentType:name.endsWith('.js')?'text/javascript':'application/wasm',path:'/tmp/hg-clear-core/'+name});
  });
  await page.goto('http://127.0.0.1:8765/',{waitUntil:'load'});
  await page.locator('#grid .card button').first().click();
  await page.locator('#episodes button').first().waitFor({state:'visible'});
  assert.equal(await page.locator('#episodes button').count(),2);
  assert.equal(await page.locator('#episodes button').first().textContent(),'本站播放');
  await page.locator('#episodes button').first().click();
  const compat=page.locator('#compatibility');
  await compat.waitFor({state:'visible'});
  await compat.click();
  try{
   await page.waitForFunction(()=>{const v=document.querySelector('#player');return v.currentSrc.startsWith('blob:')&&v.currentTime>=0.4&&v.videoWidth>0;},{},{timeout:120000});
  }catch(e){console.log('Playback status:',await page.locator('#status').textContent());throw e;}
  const result=await page.locator('#player').evaluate(v=>({width:v.videoWidth,height:v.videoHeight,time:v.currentTime}));
  assert.equal(result.width,160);assert.equal(result.height,90);assert.ok(conversionFetches>=1);
  console.log('CLEAR_BROWSER_CONVERSION=PASS',JSON.stringify(result));
  assert.equal(new URL(page.url()).hostname,'127.0.0.1');
  console.log('INLINE_EPISODE_PLAYBACK=PASS');
  console.log('NODE_STYLE_CLEAR_ADAPTER=PASS');
  await page.locator('#episodes button').nth(1).click();
  await page.waitForFunction(()=>document.querySelector('#compatibility').hidden&&document.querySelector('#player').src.startsWith('https://fixture.invalid/'));
  const before=conversionFetches;
  await page.waitForTimeout(200);
  assert.equal(conversionFetches,before);
  console.log('UNOPTED_SOURCE_NATIVE_ONLY=PASS');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
