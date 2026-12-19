import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
const call=(path,env={},method='GET')=>worker.fetch(new Request('https://worker.invalid'+path,{method}),env);
const json=async(path,env={})=>{const r=await call(path,env);assert.equal(r.status,200);return r.json();};

test('unconfigured Worker exposes only fixtures and a public sample',async()=>{
  assert.equal((await json('/health')).mode,'demo');
  assert.equal((await json('/api/source')).mode,'demo');
  const list=await json('/api/dramas');
  assert.equal(list.demo,true);
  assert.equal(list.items.length,3);
  assert.equal((await json('/api/search?q=城市')).items.length,1);
  assert.equal((await json('/api/dramas/demo-city')).episodes.length,2);
  assert.equal((await json('/api/dramas/demo-city/episodes/1')).source,'public-sample-video');
  assert.equal((await call('/api/dramas/demo-city/episodes/999')).status,404);
  assert.equal((await call('/api/dramas',{},'POST')).status,405);
  assert.equal((await call('/api/dramas',{},'OPTIONS')).status,204);
  assert.equal((await json('/api/signing-test')).passed,true);
  assert.equal((await json('/api/compat')).portableSm3.passed,true);
});

test('authorized catalog contract, no real network, no playback or token leakage',async(t)=>{
  const env={CATALOG_API_BASE_URL:'https://catalog.invalid/v1',CATALOG_API_TOKEN:'fixture-token'};
  const seen=[];
  let failure=false;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    const u=new URL(url);
    assert.equal(u.origin,'https://catalog.invalid');
    assert.equal(options.headers.Authorization,'Bearer fixture-token');
    assert.equal(options.redirect,'error');
    seen.push(u.pathname+u.search);
    if(failure)return new Response('fixture-token',{status:502});
    if(u.pathname==='/v1/dramas/123')return Response.json({id:'123',title:'Fixture',episodes:[{number:1,playbackUrl:'https://media.invalid/video'},null,{number:-1}],token:'fixture-token'});
    return Response.json({items:[{id:'123',title:'Fixture',episodeCount:1,playbackUrl:'https://media.invalid/video',token:'fixture-token'},{id:'bad/id',title:'Invalid ID'}]});
  });
  assert.equal((await json('/api/source',env)).mode,'catalog-configured');
  assert.equal((await json('/health',env)).mode,'catalog-configured');
  const result=await json('/api/dramas',env);
  assert.equal(result.demo,false);
  assert.equal(result.items.length,1);
  assert.equal(result.items[0].playbackAvailable,false);
  assert.ok(!JSON.stringify(result).includes('fixture-token'));
  assert.ok(!JSON.stringify(result).includes('media.invalid'));
  assert.equal((await json('/api/search?q='+encodeURIComponent('短劇 A'),env)).items[0].id,'123');
  const detail=await json('/api/dramas/123',env);
  assert.deepEqual(detail.episodes,[{number:1}]);
  assert.equal(detail.playbackAvailable,false);
  assert.ok(!JSON.stringify(detail).includes('fixture-token'));
  assert.equal((await call('/api/dramas/123/episodes/1',env)).status,404);
  assert.deepEqual(seen,['/v1/dramas','/v1/search?q=%E7%9F%AD%E5%8A%87+A','/v1/dramas/123']);
  failure=true;
  const error=await call('/api/dramas',env);
  assert.equal(error.status,502);
  assert.ok(!(await error.text()).includes('fixture-token'));
  assert.equal((await call('/api/dramas',{CATALOG_API_BASE_URL:'http://catalog.invalid'})).status,502);
});

test('authorized catalog detail preserves 784 episodes and reports oversized lists',async(t)=>{
  const env={CATALOG_API_BASE_URL:'https://catalog.invalid'};
  let size=784,calls=0;
  t.mock.method(globalThis,'fetch',async()=>{calls++;return Response.json({id:'long-series',title:'Synthetic long series',episodes:Array.from({length:size},(_,i)=>({number:i+1}))});});
  const full=await json('/api/dramas/long-series',env);
  assert.equal(calls,1);assert.equal(full.episodes.length,784);assert.equal(full.episodes.at(-1).number,784);assert.equal(full.episodesTruncated,false);
  size=2001;const bounded=await json('/api/dramas/long-series',env);
  assert.equal(bounded.episodeCount,2001);assert.equal(bounded.episodes.length,2000);assert.equal(bounded.episodesTruncated,true);
});

test('explicitly opted-in public playback only exposes an allowlisted, anonymous MP4',async(t)=>{
 const env={CATALOG_API_BASE_URL:'https://catalog.invalid/v1',CATALOG_API_TOKEN:'private-token',CATALOG_PUBLIC_PLAYBACK_ENABLED:'true',CATALOG_PLAYBACK_ORIGINS:'https://media.invalid'};
 const valid={id:'123',episode:1,public:true,protected:false,mediaType:'video/mp4',playbackUrl:'https://media.invalid/sample.mp4',secret:'private-token'};
 let payload=valid,status=200,requests=[];
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  const u=new URL(url);requests.push(u.pathname);
  assert.equal(u.origin,'https://catalog.invalid');assert.equal(opts.redirect,'error');
  if(u.pathname.includes('/episodes/')){
   assert.equal(opts.headers.Authorization,undefined);
   return Response.json(payload,{status});
  }
  assert.equal(opts.headers.Authorization,'Bearer private-token');
  if(u.pathname==='/v1/dramas/123')return Response.json({id:'123',title:'Fixture',episodes:[{number:1,playbackAvailable:true},{number:2,playbackAvailable:false}]});
  return Response.json({items:[{id:'123',title:'Fixture',playbackAvailable:true}]});
 });
 const source=await json('/api/source',env);assert.equal(source.playbackAvailable,true);assert.equal(source.publicPlaybackConfigured,true);
 assert.equal((await json('/api/dramas',env)).items[0].playbackAvailable,true);
 const detail=await json('/api/dramas/123',env);assert.equal(detail.playbackAvailable,true);
 assert.deepEqual(detail.episodes,[{number:1,playbackAvailable:true},{number:2,playbackAvailable:false}]);
 const play=await json('/api/dramas/123/episodes/1',env);
 assert.deepEqual(play,{demo:false,id:'123',episode:1,playbackUrl:'https://media.invalid/sample.mp4',mediaType:'video/mp4',source:'authorized-public-catalog',protected:false});
 payload={...valid,protected:false,allowTranscode:true};
 assert.equal((await json('/api/dramas/123/episodes/1',env)).clearTranscodeAllowed,true);
 payload={...valid};
 assert.equal((await json('/api/dramas/123/episodes/1',env)).clearTranscodeAllowed,undefined);
 for(const bad of [
  {protected:true},{protected:undefined},{protected:'unknown'},{public:false},{public:undefined},{id:'other'},{episode:2},{mediaType:'application/vnd.apple.mpegurl'},
  {playbackUrl:'http://media.invalid/a.mp4'},{playbackUrl:'https://other.invalid/a.mp4'},
  {playbackUrl:'https://media.invalid.evil.invalid/a.mp4'},{playbackUrl:'https://user:pass@media.invalid/a.mp4'},
  {playbackUrl:'https://media.invalid/a.mp4?token=secret'},{playbackUrl:'https://media.invalid/a.mp4#fragment'}
 ]){
  payload={...valid,...bad};const res=await call('/api/dramas/123/episodes/1',env);
  assert.equal(res.status,502);assert.deepEqual(await res.json(),{error:'Public playback unavailable'});
 }
 for(const denial of [401,403,404,410]){status=denial;const res=await call('/api/dramas/123/episodes/1',env);assert.equal(res.status,404);}
 const before=requests.length;
 for(const badEnv of [{...env,CATALOG_PUBLIC_PLAYBACK_ENABLED:'false'},{...env,CATALOG_PLAYBACK_ORIGINS:''},{...env,CATALOG_PLAYBACK_ORIGINS:'https://media.invalid/path'},{...env,CATALOG_PLAYBACK_ORIGINS:'http://media.invalid'}]){
  assert.equal((await call('/api/dramas/123/episodes/1',badEnv)).status,404);
  assert.equal((await json('/api/source',badEnv)).publicPlaybackConfigured,false);
 }
 assert.equal((await call('/api/dramas/123/episodes/0',env)).status,404);
 assert.equal(requests.length,before);
});

test('Node-style clear URL adapter rejects raw or ambiguous provider responses',async(t)=>{
 const env={CATALOG_API_BASE_URL:'https://catalog.invalid',CATALOG_PUBLIC_PLAYBACK_ENABLED:'true',CATALOG_PLAYBACK_ORIGINS:'https://media.invalid'};
 const base={id:'123',episode:1,public:true,protected:false,mediaType:'video/mp4',url:'https://media.invalid/clear.mp4',playable:true,codec:'h264',definition:'720p'};
 let payload=base;
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  assert.equal(new URL(url).pathname,'/dramas/123/episodes/1');
  assert.equal(opts.headers.Authorization,undefined);
  return Response.json(payload);
 });
 assert.deepEqual(await json('/api/dramas/123/episodes/1',env),{demo:false,id:'123',episode:1,playbackUrl:base.url,mediaType:'video/mp4',source:'authorized-public-catalog',protected:false});
 for(const invalid of [
  {vid:'999',url:base.url,playable:true,codec:'h264'},
  {...base,protected:undefined},{...base,protected:true},{...base,public:undefined},
  {...base,episode:2},{...base,playable:false},
  {...base,url:base.url+'?token=private'},{...base,url:'https://other.invalid/clear.mp4'},
  {...base,playbackUrl:'https://media.invalid/different.mp4'}
 ]){
  payload=invalid;const response=await call('/api/dramas/123/episodes/1',env);
  assert.equal(response.status,502);assert.deepEqual(await response.json(),{error:'Public playback unavailable'});
 }
});

test('official directory has fixed public links, searchable without upstream calls',async(t)=>{
 t.mock.method(globalThis,'fetch',async()=>{throw Error('Unexpected upstream call');});
 const source=await json('/api/source');assert.equal(source.officialLinksAvailable,true);
 const data=await json('/api/official');
 assert.equal(data.mode,'official-links');assert.equal(data.curated,true);assert.equal(data.items.length,7);
 for(const item of data.items){
  assert.equal(item.officialUrl,'https://hongguoduanju.com/player/'+item.id);
  assert.match(item.id,/^\d+$/);assert.ok(item.title);assert.equal(item.playbackUrl,undefined);
 }
 const verified=data.items.find(i=>i.id==='7697622096326708286');
 assert.deepEqual(verified.webAvailability.locked,[[6,60],[91,100]]);
 assert.deepEqual(verified.webAvailability.open,[[1,5]]);
 assert.deepEqual(verified.sdkCatalog,{checkedOn:'2026-12-19',episodeCount:100});
 const traditional=await json('/api/official?q='+encodeURIComponent('網戀'));
 assert.equal(traditional.items.length,1);assert.equal(traditional.items[0].id,'7707277644429020222');
 assert.equal((await json('/api/official?q='+encodeURIComponent('逐鸾'))).items.length,1);
 assert.equal((await json('/api/official?q=missing')).items.length,0);
 assert.equal((await json('/api/official',{CATALOG_API_BASE_URL:'https://catalog.invalid'})).items.length,7);
 assert.equal((await call('/api/official',{},'POST')).status,405);
});
