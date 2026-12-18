// Offline schema adapter for the output structures used by sunnysky123/hongguo-web.
// This module does NOT fetch or sign any upstream request.
// Real upstream schema and permissions remain unverified.
const text=(v,max=300)=>typeof v==='string'?v.slice(0,max):'';
const count=v=>Number.isInteger(v)&&v>=0?v:typeof v==='string'&&/^\d+$/.test(v)?Number(v):0;
const secureImage=u=>{if(typeof u!=='string')return undefined;try{const x=new URL(u);return x.protocol==='https:'?x.toString():undefined;}catch{return undefined;}};
export function normalizeDrama(row){
 if(!row||typeof row!=='object'||Array.isArray(row))return null;
 const id=String(row.series_id??row.book_id??'').trim();
 const title=text(row.title??row.series_title,250);
 if(!/^\d{1,30}$/.test(id)||!title)return null;
 return {id,title,description:text(row.abstract??row.series_intro,1500),genre:Array.isArray(row.tags)?row.tags.filter(x=>typeof x==='string').join('、').slice(0,100):'',coverUrl:secureImage(row.cover??row.series_cover),episodeCount:Math.min(count(row.episode_cnt??row.episode_count),5000),playbackAvailable:false};
}
export function normalizeList(rows){
 if(!Array.isArray(rows))throw new TypeError('Expected normalized upstream item list');
 const seen=new Set();
 return {demo:false,offlineFixture:true,items:rows.map(normalizeDrama).filter(x=>{if(!x||seen.has(x.id))return false;seen.add(x.id);return true;}).slice(0,100)};
}
export function normalizeDetail(seriesId,meta,episodes){
 const row=normalizeDrama({...meta,series_id:seriesId});
 if(!row)throw new TypeError('Invalid series detail');
 if(!Array.isArray(episodes))throw new TypeError('Invalid episodes list');
 const out=episodes.map((e,i)=>{
  const raw=e?.index??e?.vid_index??(i+1);
  const number=count(raw);
  return number>0&&number<=10000?{number,title:text(e?.title,120)}:null;
 }).filter(Boolean);
 const unique=[...new Map(out.map(x=>[x.number,x])).values()].sort((a,b)=>a.number-b.number).slice(0,500);
 return {...row,episodes:unique};
}
export const offlineMetadataFixtures=Object.freeze({
 search:[{series_id:'111111111',title:'測試短劇甲',episode_cnt:12,abstract:'僅供離線測試',cover:'https://example.invalid/cover.jpg',tags:['都市']},
         {series_id:'222222222',title:'測試短劇乙',episode_cnt:8,abstract:'不是紅果真實資料'}],
 rank:[{series_id:'333333333',title:'測試榜單甲',episode_cnt:24,play_cnt:100}],
 details:{seriesId:'111111111',metadata:{series_title:'測試短劇甲',episode_cnt:2,series_intro:'測試細節'},episodes:[{index:1,title:'第一集'},{index:2,title:'第二集'}]}
});
