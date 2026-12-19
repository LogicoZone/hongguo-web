import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readSeriesWithEpisodes} from '../src/wasm-detail-adapter.js';
const id='7100000000000101';
const series={id,title:'Synthetic series',description:'Fixture',episode_count:784,token:'not-exposed'};
const episodes=Array.from({length:784},(_,i)=>({series_id:id,number:i+1,title:'Episode '+(i+1),playbackUrl:'https://media.invalid/private'})).reverse();
test('one SDK call returns all 784 episode records, sorted and metadata only',async()=>{
  let calls=0;
  const client={call:async(method,args)=>{calls++;assert.equal(method,'getSeriesBatch');assert.deepEqual(JSON.parse(args),[[id]]);return JSON.stringify([{series,episodes}]);}};
  const result=await readSeriesWithEpisodes(client,id);
  assert.equal(calls,1);assert.equal(result.episodeCount,784);assert.equal(result.declaredEpisodeCount,784);
  assert.deepEqual(result.episodes.map(e=>e.number),Array.from({length:784},(_,i)=>i+1));
  assert.equal(result.playbackAvailable,false);assert.ok(!JSON.stringify(result).includes('media.invalid'));assert.ok(!JSON.stringify(result).includes('not-exposed'));
});
test('reject invalid IDs, missing series, wrong episode owners, and duplicate numbers',async()=>{
  const client=items=>({call:async()=>JSON.stringify(items)});
  await assert.rejects(readSeriesWithEpisodes(client([]),'invalid'),/Invalid series ID/);
  await assert.rejects(readSeriesWithEpisodes(client([]),id),/Series not found/);
  await assert.rejects(readSeriesWithEpisodes(client([{series,episodes:[{series_id:'99',number:1}]}]),id),/Invalid episode sequence/);
  await assert.rejects(readSeriesWithEpisodes(client([{series,episodes:[episodes[0],episodes[0]]}]),id),/Invalid episode sequence/);
});
