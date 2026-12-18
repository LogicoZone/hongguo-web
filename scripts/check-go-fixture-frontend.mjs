// Run while the real local workerd fixture facade is listening on port 8794.
import assert from 'node:assert/strict';
import {createFixtureClient} from '../frontend/js/go-fixture-client.js';

let requests = 0;
const client = createFixtureClient(undefined, async (url, options) => {
  assert.equal(new URL(url).origin, 'http://127.0.0.1:8794');
  assert.equal(options.credentials, 'omit');
  assert.equal(options.redirect, 'error');
  requests++;
  const response = await fetch(url, {...options, headers: {
    ...options.headers, Origin: 'http://127.0.0.1:8000'
  }});
  assert.equal(response.headers.get('access-control-allow-origin'), '*');
  return response;
});
assert.deepEqual(await client.source(), {
  mode: 'go-wasm-fixture', offline: true, live: false, playbackAvailable: false
});
for (const q of ['offline-ci', '測試 & lantern']) {
  const items = await client.search(q);
  assert.equal(items.length, 1);
  assert.equal(items[0].title, 'Fixture Lantern Court');
  assert.equal(items[0].playbackAvailable, false);
  assert.deepEqual(Object.keys(items[0]).sort(),
    ['description','episodeCount','id','playbackAvailable','title'].sort());
}
const detail=await client.detail('7100000000000101');
assert.equal(detail.title,'Fixture Lantern Court');
assert.equal(detail.playbackAvailable,false);
assert.deepEqual(detail.episodes.map(e=>e.number),[1,2]);
assert.deepEqual(detail.episodes.map(e=>e.title),['Episode One','Episode Two']);
assert.equal(requests,4);
await assert.rejects(client.detail('bad-id'),/Invalid fixture series ID/);

await assert.rejects(client.search('  '), /Search query/);
await assert.rejects(client.search('x'.repeat(81)), /Search query/);
assert.equal(requests, 4);
assert.throws(() => createFixtureClient('https://example.invalid'), /local fixture/);
const mock = data => createFixtureClient(undefined, async () => Response.json(data));
await assert.rejects(mock({live:true,upstreamRequests:0}).source(), /offline fixture/);
await assert.rejects(mock({live:false,upstreamRequests:0,offlineFixture:true,
  source:'go-wasm-fixture',items:[{id:'1',title:'Test',description:'Test',episodeCount:1,
  playbackAvailable:true}]}).search('test'), /Invalid fixture metadata/);
const base = 'http://127.0.0.1:8794';
for (const [path, method, status] of [
  ['/api/go/search','GET',400], ['/api/go/unknown','GET',404],
  ['/api/go/dramas/9999999999999999','GET',404],
  ['/api/go/dramas/7100000000000101/episodes/1','GET',404],
  ['/api/go/search?q=x','POST',405], ['/api/go/search','OPTIONS',204]
]) {
  const result = await fetch(base+path,{method,headers:{Origin:'http://127.0.0.1:8000'}});
  assert.equal(result.status,status);
  assert.equal(result.headers.get('access-control-allow-origin'),'*');
}
console.log('GO_WASM_STATIC_FRONTEND_CONTRACT=PASS');
