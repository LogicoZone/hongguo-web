// Read-only metadata response parsing ported from the shape observed in
// sunnysky123/hongguo-web/server/src/service/client.js (source MIT; signer separately GPL).
// No outbound networking, device spoofing, media extraction, or credentials.
import {normalizeDrama,normalizeDetail,normalizeList} from './metadata-adapter.js';
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const text=v=>v==null?'':String(v);
const num=v=>Number.isFinite(Number(v))?Math.max(0,Math.trunc(Number(v))):0;
function parseSearchCell(value){
 const cell=obj(value);
 const id=cell.book_id??cell.search_result_id;
 if(id==null)return null;
 const detail=obj(cell.video_detail);
 let vd=cell.video_data;
 if(Array.isArray(vd))vd=vd[0];
 vd=obj(vd);
 const nested=obj(vd.video_detail);
 const ep=num(detail.episode_cnt)||num(vd.episode_cnt)||num(nested.episode_cnt);
 if(!ep)return null;
 const highlight=text(obj(obj(cell.search_high_light).title).text);
 const title=highlight||text(detail.series_title)||text(vd.title)||text(nested.series_title);
 const source={series_id:text(id),title,episode_cnt:ep,cover:text(vd.cover)||text(nested.series_cover),
  abstract:text(nested.series_intro)||text(detail.series_intro),tags:arr(vd.tags)};
 return normalizeDrama(source);
}
export function parseSearchResponse(json){
 const tabs=arr(obj(json).search_tabs);
 const tab=obj(tabs[0]);
 const records=arr(tab.data).map(parseSearchCell).filter(Boolean);
 const seen=new Set();
 return {demo:false,mode:'signed-json',items:records.filter(x=>!seen.has(x.id)&&seen.add(x.id)),hasMore:tab.has_more===true,nextOffset:num(tab.next_offset),searchId:text(tab.search_id),passback:text(tab.passback)};
}
export function parseRankingResponse(json){
 const cell=obj(obj(obj(json).data).cell_view);
 const rows=arr(cell.cell_data).map(item=>{
  let v=obj(item).video_data;
  if(Array.isArray(v))v=v[0];
  v=obj(v);
  return {series_id:v.series_id??v.book_id,title:v.title,episode_cnt:v.episode_cnt,cover:v.cover,abstract:v.video_desc,tags:v.tags};
 });
 return {...normalizeList(rows),mode:'signed-json',hasMore:cell.has_more===true};
}
export function parseDetailsResponse(json,seriesId){
 if(!/^\d{1,30}$/.test(seriesId))throw new TypeError('Invalid series id');
 const entry=obj(obj(obj(json).data)[seriesId]);
 const vd=obj(entry.video_data);
 const episodes=arr(vd.video_list).map(e=>({index:num(obj(e).vid_index),title:text(obj(e).title)}));
 return {...normalizeDetail(seriesId,{series_title:vd.series_title,series_intro:vd.series_intro,series_cover:vd.series_cover,
  episode_cnt:vd.episode_cnt},episodes),mode:'signed-json',playbackAvailable:false};
}
