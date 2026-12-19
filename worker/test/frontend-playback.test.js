import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const source=(await readFile(new URL('../../frontend/js/app.js',import.meta.url),'utf8')).replace(/^(?:import .*?;\s*)+/,'');
class Element {
 constructor(){this.children=[];this.events={};this.hidden=false;this.disabled=false;this.currentSrc='';}
 addEventListener(name,handler){this.events[name]=handler;}
 emit(name){return this.events[name]?.({preventDefault(){}});}
 append(el){this.children.push(el);}
 replaceChildren(){this.children=[];}
 insertBefore(el,before){this.children.splice(this.children.indexOf(before),0,el);}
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
  if(path==='/api/official')return {items:[]};
  if(path==='/api/dramas')return {demo:false,items:[{id:'fixture',title:'Fixture'}]};
  if(path==='/api/dramas/fixture')return {demo:false,id:'fixture',title:'Fixture',playbackAvailable:true,episodes:[{number:1,playbackAvailable:true},{number:2,playbackAvailable:false}]};
  if(path==='/api/dramas/fixture/episodes/1')return {demo:false,id:'fixture',episode:1,playbackUrl:'https://media.invalid/flower.mp4',source:'authorized-public-catalog',protected:false};
  throw Error('unexpected '+path);
 };
 vm.runInNewContext(source,{document,localStorage,api,URL});
 await tick();await els.get('#catalog').emit('click');await tick();await els.get('#grid').children[0].emit('click');await tick();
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
 await els.get('#catalog').emit('click');await tick();
 assert.equal(video.currentSrc,'');assert.equal(video.paused,true);
 assert.equal(calls.includes('/api/dramas/fixture/episodes/2'),false);
});

test('official landing page offers only validated external links, favorites and opening history',async()=>{
 const els=new Map(),storage=new Map(),calls=[];
 const document={querySelector(s){if(!els.has(s))els.set(s,new Element());return els.get(s);},createElement(){return new Element();}};
 const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 const id='7697974623652039704';
 const good={id,title:'Official fixture',genre:'Drama',episodeCount:133,officialUrl:'https://hongguoduanju.com/player/'+id};
 const bad={id:'123',title:'Bad',officialUrl:'https://hongguoduanju.com.invalid/player/123'};
 const api=async path=>{calls.push(path);if(path.startsWith('/api/official'))return {items:[good,bad]};throw Error('Unexpected '+path);};
 vm.runInNewContext(source,{document,localStorage,api,URL});
 await tick();
 assert.equal(calls[0],'/api/official');
 assert.equal(els.get('#grid').children.length,1);
 const [,favorite,link]=els.get('#grid').children[0].children[2].children;
 assert.equal(link.href,good.officialUrl);assert.equal(link.target,'_blank');assert.equal(link.rel,'noopener noreferrer');
 favorite.emit('click');assert.equal(JSON.parse(storage.get('hongguo_official_favorites'))[0],id);
 link.emit('click');assert.equal(JSON.parse(storage.get('hongguo_official_history'))[0],id);
 await els.get('#history').emit('click');await tick();assert.equal(els.get('#heading').textContent,'官方連結開啟紀錄');
 assert.equal(els.get('#player').currentSrc,'');assert.equal(storage.has('hongguo_history'),false);
 document.querySelector('#query').value='網戀';await els.get('#searchForm').emit('submit');await tick();
 assert.ok(calls.includes('/api/official?q='+encodeURIComponent('網戀')));
});


test('official episode selection routes observed locks to app and only offers explicitly public catalog playback',async()=>{
 const els=new Map(),storage=new Map(),calls=[];
 const document={querySelector(s){if(!els.has(s))els.set(s,new Element());return els.get(s);},createElement(){return new Element();}};
 const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 const id='7697622096326708286';
 const item={id,title:'Fixture',episodeCount:100,sdkCatalog:{checkedOn:'2026-12-19',episodeCount:100},officialUrl:'https://hongguoduanju.com/player/'+id,webAvailability:{checkedOn:'2026-12-18',open:[[1,5]],locked:[[6,60],[91,100]]}};
 let configured=false;
 const api=async path=>{
  calls.push(path);
  if(path==='/api/official')return {items:[item]};
  if(path==='/api/source')return {publicPlaybackConfigured:configured};
  if(path==='/api/dramas/'+id)return {id,demo:false,playbackAvailable:true,episodes:[{number:1,playbackAvailable:true},{number:2,playbackAvailable:false},{number:51,playbackAvailable:true},{number:100,playbackAvailable:false}]};
  if(path==='/api/dramas/'+id+'/episodes/1')return {id,demo:false,episode:1,playbackUrl:'https://media.invalid/fixture.mp4',source:'authorized-public-catalog',protected:false};
  throw Error('Unexpected '+path);
 };
 vm.runInNewContext(source,{document,localStorage,api,URL});
 await tick();
 assert.match(els.get('#grid').children[0].children[2].textContent,/SDK/);
 const select=()=>els.get('#grid').children[0].children.at(-1).children[0].emit('click');
 await select();await tick();
 const rows=els.get('#episodes').children;
 assert.equal(rows[0].children[1].href,item.officialUrl);
 assert.match(rows[0].children[1].textContent,/觀看第 1 集/);
 assert.match(els.get('#playback-note').textContent,/SDK 劇集目錄查核/);
 assert.equal(rows[50].children[1].href,'https://hongguoduanju.com/download');
 assert.equal(rows[99].children[1].href,'https://hongguoduanju.com/download');
 assert.match(rows[69].children[0].textContent,/未查核/);
 assert.equal(rows[50].children.length,2);assert.ok(!calls.includes('/api/dramas/'+id));
 assert.equal(els.get('#player').hidden,true);
 await els.get('#close').emit('click');await tick();
 configured=true;await select();await tick();
 const authorized=els.get('#episodes').children;
 assert.equal(authorized[0].children.length,3);assert.equal(authorized[0].children[1].textContent,'本站播放');assert.equal(authorized[1].children.length,2);assert.equal(authorized[50].children.length,2);assert.equal(authorized[99].children.length,2);
 await authorized[0].children[1].emit('click');assert.equal(els.get('#player').hidden,false);
 assert.equal(els.get('#player').src,'https://media.invalid/fixture.mp4');
});


test('explicit clear source can use client conversion without changing protected or unknown sources',async()=>{
 const els=new Map(),storage=new Map(),calls=[];
 const document={querySelector(s){if(!els.has(s))els.set(s,new Element());return els.get(s);},createElement(){return new Element();}};
 const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 let enabled=true;
 const api=async path=>{
  if(path==='/api/official')return {items:[]};
  if(path==='/api/dramas')return {demo:false,items:[{id:'fixture',title:'Fixture'}]};
  if(path==='/api/dramas/fixture')return {demo:false,id:'fixture',title:'Fixture',playbackAvailable:true,episodes:[{number:1,playbackAvailable:true}]};
  if(path==='/api/dramas/fixture/episodes/1')return {demo:false,id:'fixture',episode:1,playbackUrl:'https://media.invalid/clear.mp4',source:'authorized-public-catalog',protected:false,clearTranscodeAllowed:enabled};
  throw Error(path);
 };
 const convertClearMedia=async(selection,signal)=>{calls.push(selection);assert.equal(signal.aborted,false);return URL.createObjectURL(new Blob(['fixture']));};
 vm.runInNewContext(source,{document,localStorage,api,URL,AbortController,convertClearMedia});
 await tick();await els.get('#catalog').emit('click');await tick();await els.get('#grid').children[0].emit('click');await tick();await els.get('#episodes').children[0].emit('click');
 assert.equal(els.get('#compatibility').hidden,false);assert.equal(calls.length,0);
 await els.get('#compatibility').emit('click');
 assert.equal(calls.length,1);assert.ok(els.get('#player').src.startsWith('blob:'));assert.equal(els.get('#compatibility').hidden,true);
 await els.get('#catalog').emit('click');await tick();enabled=false;
 await els.get('#grid').children[0].emit('click');await tick();await els.get('#episodes').children[0].emit('click');
 assert.equal(els.get('#compatibility').hidden,true);assert.equal(calls.length,1);
});
