import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const source=(await readFile(new URL('../../frontend/js/app.js',import.meta.url),'utf8')).replace(/^import .*?;\s*/,'');
class Element {
 constructor(){this.children=[];this.events={};this.hidden=false;this.disabled=false;this.currentSrc='';}
 addEventListener(name,handler){this.events[name]=handler;}
 emit(name){return this.events[name]?.({preventDefault(){}});}
 append(el){this.children.push(el);}
 replaceChildren(){this.children=[];}
 querySelector(){return new Element();}
 pause(){this.paused=true;}
 removeAttribute(name){if(name==='src'){this.src='';this.currentSrc='';}}
 load(){this.currentSrc=this.src||'';}
 async play(){this.paused=false;this.emit('playing');}
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('catalog frontend distinguishes public and unavailable episodes and records actual starts',async()=>{
 const els=new Map(),storage=new Map(),calls=[];
 const document={querySelector(s){if(!els.has(s))els.set(s,new Element());return els.get(s);},createElement(){return new Element();}};
 const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 const api=async path=>{
  calls.push(path);
  if(path==='/api/dramas')return {demo:false,items:[{id:'fixture',title:'Fixture'}]};
  if(path==='/api/dramas/fixture')return {demo:false,id:'fixture',title:'Fixture',playbackAvailable:true,episodes:[{number:1,playbackAvailable:true},{number:2,playbackAvailable:false}]};
  if(path==='/api/dramas/fixture/episodes/1')return {demo:false,id:'fixture',episode:1,playbackUrl:'https://media.invalid/flower.mp4'};
  throw Error('unexpected '+path);
 };
 vm.runInNewContext(source,{document,localStorage,api,URL});
 await tick();await els.get('#grid').children[0].emit('click');await tick();
 const [one,two]=els.get('#episodes').children;
 assert.equal(one.disabled,false);assert.equal(two.disabled,true);
 assert.equal(storage.has('hongguo_history'),false);
 const video=els.get('#player');video.play=async()=>{const e=new Error('autoplay');e.name='NotAllowedError';throw e;};
 await one.emit('click');
 assert.equal(storage.has('hongguo_history'),false);
 assert.match(els.get('#status').textContent,/播放鍵/);
 video.emit('playing');
 assert.equal(JSON.parse(storage.get('hongguo_history'))[0],'fixture');
 assert.equal(els.get('#status').textContent,'播放中');
 await els.get('#home').emit('click');await tick();
 assert.equal(video.currentSrc,'');assert.equal(video.paused,true);
 assert.equal(calls.includes('/api/dramas/fixture/episodes/2'),false);
});
