// Offline compatibility smoke test of a pinned, separately licensed upstream signing module.
// No upstream requests, no real credentials, and no publishing of signature values.
// Usage: node scripts/offline-upstream-signing-test.cjs /tmp/upstream-thl-sign.js
'use strict';
const assert = require('node:assert/strict');
const signingPath = require('node:path').resolve(process.argv[2] || '');
if (!process.argv[2]) throw new Error('Expected path to the upstream signing file');
const upstream = require(signingPath);
assert.equal(typeof upstream.sign, 'function', 'Expected sign(url, body, epoch, device)');
const deviceId = '1234567890123456'; // synthetic offline fixture
const epoch = 1760000000;
const fixtures = [
  {label: 'GET no body',url: 'https://example.invalid/test?device_id=' + deviceId + '&aid=8662',body:null},
  {label: 'POST JSON body',url: 'https://example.invalid/test?device_id=' + deviceId + '&aid=8662',body:Buffer.from('{"offline":true}')}
];
const required = ['x-gorgon','x-khronos','x-ladon','x-argus','x-helios','x-medusa'];
for(const fixture of fixtures){
  const result = upstream.sign(fixture.url,fixture.body,epoch,{device_id:deviceId});
  assert.equal(typeof result,'object');
  for(const key of required)assert.ok(typeof result[key]==='string' && result[key].length>0,'Missing header '+key);
  console.log(JSON.stringify({fixture:fixture.label,passed:true,signatureHeaders:required,valuesRedacted:true}));
}
console.log('Offline upstream signing module smoke test passed; not a proof of valid Hongguo API access.');
