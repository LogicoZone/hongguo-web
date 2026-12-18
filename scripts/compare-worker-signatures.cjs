// Compare Worker runtime signature hashes with the pinned upstream Node signer.
// Offline tests only; no real user identities, secrets, or API calls.
'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const upstream = require(path.resolve(process.argv[2]));
const remote = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const epoch = 1760000000;
const device = {device_id:'1234567890123456'};
const cases = [
  {name:'GET',url:'https://example.invalid/test?device_id=1234567890123456&aid=8662',body:null},
  {name:'POST',url:'https://example.invalid/test?device_id=1234567890123456&aid=8662',body:Buffer.from('{"offline":true}')}
];
const names=['x-gorgon','x-khronos','x-ladon','x-argus','x-helios','x-medusa'];
const fingerprint = signature => crypto.createHash('sha256').update(JSON.stringify(names.map(x=>signature[x]))).digest('hex');
assert.equal(remote.runtime,'workerd');
assert.equal(remote.offline,true);
assert.equal(remote.results?.length,cases.length);
for(let i=0;i<cases.length;i++){
 const sample=cases[i];
 const signature=upstream.sign(sample.url,sample.body,epoch,device);
 assert.equal(remote.results[i].name,sample.name);
 assert.equal(remote.results[i].digest,fingerprint(signature),sample.name+' hash mismatch between Node and Worker');
 console.log(sample.name+' Node vs Worker signature hash: MATCH');
}
console.log('Worker offline signer parity: PASS. No upstream Hongguo API calls.');
