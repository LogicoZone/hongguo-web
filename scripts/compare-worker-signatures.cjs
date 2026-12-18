// Diagnostic: compare isolated Node.js and workerd signing output without printing signatures.
// Header-by-header stability is tested first: upstream signing may use per-call randomness.
// A matching signature digest is meaningful only for headers deterministic in both runtimes.
'use strict';
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const upstream=require(path.resolve(process.argv[2]));
const remote=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
const epoch=1760000000;
const device={device_id:'1234567890123456'};
const names=['x-gorgon','x-khronos','x-ladon','x-argus','x-helios','x-medusa'];
const fixture=[
 {name:'GET',url:'https://example.invalid/test?device_id=1234567890123456&aid=8662',body:null},
 {name:'POST',url:'https://example.invalid/test?device_id=1234567890123456&aid=8662',body:Buffer.from('{"offline":true}')}
];
const hash=v=>crypto.createHash('sha256').update(v).digest('hex');
const digestMap=signature=>Object.fromEntries(names.map(k=>[k,hash(String(signature[k]??''))]));
assert.equal(remote.runtime,'workerd');
assert.equal(remote.offline,true);
assert.equal(remote.results?.length,fixture.length);
let deterministicCount=0,matchedCount=0,variableCount=0,mismatchCount=0;
for(let i=0;i<fixture.length;i++){
 const x=fixture[i],y=remote.results[i];
 assert.equal(y.name,x.name);
 const nodeA=digestMap(upstream.sign(x.url,x.body,epoch,device));
 const nodeB=digestMap(upstream.sign(x.url,x.body,epoch,device));
 assert.equal(y.calls?.length,2,'workerd must provide two calls per fixture');
 for(const name of names){
   assert.equal(typeof y.calls[0][name],'string');
   assert.equal(y.calls[0][name].length,64);
   assert.equal(typeof y.calls[1][name],'string');
   const nodeStable=nodeA[name]===nodeB[name];
   const workerStable=y.calls[0][name]===y.calls[1][name];
   const equal=nodeA[name]===y.calls[0][name];
   if(nodeStable && workerStable){
     deterministicCount++;
     if(equal)matchedCount++;else mismatchCount++;
     console.log(x.name+' '+name+': stable '+(equal?'MATCH':'MISMATCH'));
   }else{
     variableCount++;
     console.log(x.name+' '+name+': NONDETERMINISTIC (Node stable='+nodeStable+', workerd stable='+workerStable+'); byte parity cannot be established');
   }
 }
}
assert.ok(deterministicCount>0,'No stable headers available for parity verification');
assert.ok(matchedCount>0,'No stable headers matched across runtimes');
if(mismatchCount)console.warn('Some deterministic headers differ across runtimes; see diagnostics');
console.log(JSON.stringify({runtimeExecution:true,stableHeadersTested:deterministicCount,stableHeadersMatched:matchedCount,stableHeadersMismatched:mismatchCount,nondeterministicHeaders:variableCount,fullSignatureParityEstablished:mismatchCount===0&&variableCount===0,upstreamRequestsMade:0}));
if(mismatchCount)process.exitCode=1;
