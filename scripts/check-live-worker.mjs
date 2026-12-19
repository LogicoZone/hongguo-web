// Read-only smoke check of the deployed Worker; no Cloudflare credentials required.
import assert from 'node:assert/strict';

const base = 'https://hongguo-web-api.shuchen-liu.workers.dev';
async function get(path, expected=200) {
  const res = await fetch(base + path, {
    headers:{Accept:'application/json'},
    cache:'no-store', redirect:'error',signal:AbortSignal.timeout(15000)
  });
  assert.equal(res.status,expected,path);
  assert.match(res.headers.get('content-type') || '', /^application\/json\b/i,path);
  assert.equal(res.headers.get('access-control-allow-origin'),'*',path);
  return res.json();
}
const health=await get('/health');
assert.equal(health.ok,true);
const source=await get('/api/source');
assert.equal(source.mode,health.mode);
assert.equal(typeof source.catalogConfigured,'boolean');
assert.equal(typeof source.demo,'boolean');
assert.equal(typeof source.playbackAvailable,'boolean');
assert.equal(source.demo,!source.catalogConfigured);

if(source.demo){
  const list=await get('/api/dramas');
  assert.equal(list.demo,true);
  assert.equal(list.items.length,3);
  const search=await get('/api/search?q='+encodeURIComponent('城市'));
  assert.equal(search.items.length,1);
  assert.equal(search.items[0].id,'demo-city');
  const detail=await get('/api/dramas/demo-city');
  assert.equal(detail.episodes.length,2);
  const playback=await get('/api/dramas/demo-city/episodes/1');
  assert.equal(playback.source,'public-sample-video');
  assert.match(playback.playbackUrl,/^https:\/\//);
  await get('/api/dramas/demo-city/episodes/999',404);
} else {
  // Do not automatically invoke a configured provider: it may be metered.
  assert.equal(source.mode,'catalog-configured');
  assert.equal(source.playbackAvailable,source.publicPlaybackConfigured??false);
}
console.log('LIVE_WORKER_CONTRACT=PASS',source.mode);
