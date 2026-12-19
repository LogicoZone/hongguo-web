import {api} from './api.js';
import {convertClearMedia} from './clear-media.js';
const $=s=>document.querySelector(s), grid=$('#grid');
const store=(key)=>JSON.parse(localStorage.getItem(`hongguo_${key}`)||'[]');
function save(key,list){localStorage.setItem(`hongguo_${key}`,JSON.stringify(list));}
let items=[],active=null,viewVersion=0,playVersion=0,playingSelection=null,mode='official',conversion=null,convertedURL=null;
const status=s=>{$('#status').textContent=s;};
function resetPlayer(){playVersion++;playingSelection=null;conversion?.abort();conversion=null;const vid=$('#player');vid.pause();vid.removeAttribute('src');vid.load();if(convertedURL){URL.revokeObjectURL(convertedURL);convertedURL=null;}const button=$('#compatibility');button.hidden=true;button.disabled=false;}
function render(list,title){active=null;resetPlayer();$('#detail').hidden=true;$('#heading').textContent=title;grid.hidden=false;grid.replaceChildren();if(!list.length){grid.textContent='沒有資料';return;}for(const item of list){const el=document.createElement('article');el.className='card';el.tabIndex=0;el.innerHTML='<strong></strong><p></p><span class="chip"></span>';el.querySelector('strong').textContent=item.title;el.querySelector('p').textContent=item.description;el.querySelector('span').textContent=item.genre;el.addEventListener('click',()=>open(item.id));el.addEventListener('keydown',e=>{if(e.key==='Enter')open(item.id)});grid.append(el);}}
function officialUrl(item){
 try{
  const u=new URL(item.officialUrl);
  if(!/^\d{1,30}$/.test(item.id)||u.origin!=='https://hongguoduanju.com'||u.username||u.password||u.pathname!=='/player/'+item.id||u.search||u.hash)return null;
  return u.href;
 }catch{return null;}
}
function webEpisodeState(item,number){
 const snapshot=item.webAvailability;
 const contains=ranges=>Array.isArray(ranges)&&ranges.some(r=>Array.isArray(r)&&r.length===2&&Number.isInteger(r[0])&&Number.isInteger(r[1])&&number>=r[0]&&number<=r[1]);
 return contains(snapshot?.locked)?'locked':contains(snapshot?.open)?'open':'unknown';
}
function renderOfficial(list,title){
 active=null;resetPlayer();$('#detail').hidden=true;$('#heading').textContent=title;grid.hidden=false;grid.replaceChildren();
 if(!list.length){grid.textContent='沒有資料';return;}
 for(const item of list){
  const url=officialUrl(item);if(!url)continue;
  const card=document.createElement('article');card.className='card official-card';
  const heading=document.createElement('strong');heading.textContent=item.title;card.append(heading);
  const meta=document.createElement('p');meta.textContent=item.genre+(Number.isSafeInteger(item.episodeCount)?' · '+item.episodeCount+' 集（查核時）':'');card.append(meta);
  if(item.sdkCatalog?.episodeCount===item.episodeCount){const hint=document.createElement('span');hint.className='chip';hint.textContent='SDK 已查核 '+item.sdkCatalog.episodeCount+' 集';card.append(hint);}
  const actions=document.createElement('div');actions.className='actions';
  const link=document.createElement('a');link.className='watch-link';link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='官方播放器 ↗';
  link.addEventListener('click',()=>{const history=store('official_history').filter(x=>x!==item.id);history.unshift(item.id);save('official_history',history.slice(0,30));});
  const favorite=document.createElement('button');
  const update=()=>{favorite.textContent=store('official_favorites').includes(item.id)?'★ 已收藏':'☆ 收藏';};
  update();favorite.addEventListener('click',()=>{const list=store('official_favorites');save('official_favorites',list.includes(item.id)?list.filter(x=>x!==item.id):[...list,item.id]);update();});
  const episodes=document.createElement('button');episodes.textContent='選集／播放';episodes.addEventListener('click',()=>openOfficial(item));
  actions.append(episodes);actions.append(favorite);actions.append(link);card.append(actions);grid.append(card);
 }
}
async function openOfficial(item){
 const url=officialUrl(item);if(!url)return;
 const version=++viewVersion;resetPlayer();active=null;grid.hidden=true;$('#detail').hidden=false;
 $('#title').textContent=item.title;$('#description').textContent=item.genre||'';
 const fav=$('#favorite');fav.hidden=true;
 const list=$('#episodes');list.replaceChildren();const video=$('#player');video.hidden=true;
 const note=$('#playback-note');note.textContent='有授權無加密影片來源時可在本站播放；否則請使用官方播放器。鎖定集數請使用官方 App。';
 const total=Number.isSafeInteger(item.episodeCount)?Math.min(2000,item.episodeCount):0;
 const providerButtons=new Map();
 for(let n=1;n<=total;n++){
  const state=webEpisodeState(item,n);
  const row=document.createElement('div');row.className='actions';
  const label=document.createElement('span');label.textContent='第 '+n+' 集 · '+(state==='locked'?'網頁鎖定':state==='open'?'網頁開放':'未查核');
  const link=document.createElement('a');link.className='watch-link';link.target='_blank';link.rel='noopener noreferrer';
  link.href=state==='locked'?'https://hongguoduanju.com/download':url;
  link.textContent=state==='locked'?'官方 App ↗':n===1&&state==='open'?'觀看第 1 集 ↗':'至官方播放器選集 ↗';
  if(state!=='locked')link.addEventListener('click',()=>{const history=store('official_history').filter(x=>x!==item.id);save('official_history',[item.id,...history].slice(0,30));});
  row.append(label);row.append(link);list.append(row);
  if(state!=='locked')providerButtons.set(n,row);
 }
 if(item.webAvailability?.checkedOn)note.textContent+=' 網頁查核：'+item.webAvailability.checkedOn+'。';
 if(item.sdkCatalog?.episodeCount===item.episodeCount)note.textContent+=' SDK 劇集目錄查核：'+item.sdkCatalog.checkedOn+'（'+item.sdkCatalog.episodeCount+' 集；非播放授權）。';
 status('');if(!providerButtons.size)return;
 // Only an explicitly configured, independently authorized public catalog can provide an alternate source.
 try{
  const source=await api('/api/source');if(version!==viewVersion)return;if(source.publicPlaybackConfigured!==true){status('目前尚無本站可用的授權無加密影片來源。');return;}
  const d=await api('/api/dramas/'+encodeURIComponent(item.id));if(version!==viewVersion||d.demo!==false||d.id!==item.id||d.playbackAvailable!==true||!Array.isArray(d.episodes))return;
  active=d;
  for(const ep of d.episodes){
   const row=providerButtons.get(ep.number);if(!row||ep.playbackAvailable!==true)continue;
   const b=document.createElement('button');b.textContent='本站播放';b.addEventListener('click',()=>{video.hidden=false;video.scrollIntoView?.({block:'nearest'});return play(item.id,ep.number);});row.insertBefore(b,row.children[1]);
  }
 }catch{if(version===viewVersion)status('本站影片來源暫時無法使用。');}
}
async function loadOfficial(query='',filter=''){
 mode='official';const version=++viewVersion;active=null;resetPlayer();
 try{
  status('載入中…');const data=await api('/api/official'+(query?'?q='+encodeURIComponent(query):''));
  if(version!==viewVersion)return;
  const saved=filter?store('official_'+filter):null;
  const list=saved?saved.map(id=>data.items.find(x=>x.id===id)).filter(Boolean):data.items;
  renderOfficial(list,filter==='favorites'?'官方短劇收藏':filter==='history'?'官方連結開啟紀錄':query?'官方連結搜尋結果':'官方短劇連結');
  status('精選短劇連結（非即時完整目錄）。可選集並檢查本站播放來源。');
 }catch(e){if(version===viewVersion)status(e.message);}
}
async function load(query=''){
 mode='catalog';
 const version=++viewVersion;active=null;resetPlayer();
 try{status('載入中…');const data=await api(query?`/api/search?q=${encodeURIComponent(query)}`:'/api/dramas');
  if(version!==viewVersion)return;items=data.items;render(items,query?'搜尋結果':data.demo?'示範劇集':'劇集目錄');
  status(data.demo?'示範模式：尚未整合紅果 API':'已設定的資料目錄');
 }catch(e){if(version===viewVersion)status(e.message);}
}
async function open(id){
 const version=++viewVersion;active=null;resetPlayer();
 try{const d=await api(`/api/dramas/${encodeURIComponent(id)}`);if(version!==viewVersion)return;
  active=d;grid.hidden=true;$('#detail').hidden=false;$('#favorite').hidden=false;$('#title').textContent=d.title;$('#description').textContent=d.description;
  $('#favorite').textContent=store('favorites').includes(id)?'★ 已收藏':'☆ 收藏';
  $('#episodes').replaceChildren();
  for(const ep of d.episodes){
   const b=document.createElement('button');b.textContent=`第 ${ep.number} 集`;
   b.disabled=d.demo?false:d.playbackAvailable!==true||ep.playbackAvailable!==true;
   if(b.disabled)b.title='本集沒有授權公開播放來源';else b.addEventListener('click',()=>play(id,ep.number));
   $('#episodes').append(b);
  }
  const vid=$('#player');vid.hidden=!d.demo&&d.playbackAvailable!==true;
  const note=d.demo?'影片素材為公開測試影片，不代表紅果短劇已可播放。':vid.hidden?'尚未設定授權播放來源。':'僅播放來源明確授權的公開影片。';
  $('#playback-note').textContent=(d.episodesTruncated?'集數過多，僅顯示前 2000 集。':'')+note;
  status('');
 }catch(e){if(version===viewVersion)status(e.message);}
}
async function play(id,ep){
 if(active?.id!==id)return;
 resetPlayer();const version=playVersion;
 try{
  status('載入影片…');const data=await api(`/api/dramas/${encodeURIComponent(id)}/episodes/${ep}`);
  if(version!==playVersion||active?.id!==id)return;
  if(!data.playbackUrl||data.id!==id||data.episode!==ep||(data.demo!==true&&(data.source!=='authorized-public-catalog'||data.protected!==false))){status('目前沒有授權播放來源');return;}
  const media=new URL(data.playbackUrl);if(media.protocol!=='https:')throw Error('不支援的影片來源');
  const video=$('#player');playingSelection={id,ep,demo:data.demo,src:media.href,source:data.source,playbackUrl:media.href,clearTranscodeAllowed:data.clearTranscodeAllowed===true&&data.source==='authorized-public-catalog'};$('#compatibility').hidden=!playingSelection.clearTranscodeAllowed;video.src=media.href;video.load();
  try{await video.play();}catch(e){if(version===playVersion)status(e.name==='NotAllowedError'?'請按影片播放鍵開始播放':'影片尚未能播放，請重試。');}
 }catch(e){if(version===playVersion)status(e.message);}
}
$('#compatibility').addEventListener('click',async()=>{
 const selected=playingSelection;if(!selected?.clearTranscodeAllowed||conversion)return;
 const version=playVersion,controller=new AbortController();conversion=controller;
 const button=$('#compatibility');button.disabled=true;const video=$('#player');video.pause();status('正在裝置上轉換影片…');
 try{
  const blob=await convertClearMedia(selected,controller.signal);
  if(version!==playVersion||controller.signal.aborted){URL.revokeObjectURL(blob);return;}
  convertedURL=blob;playingSelection={...selected,src:blob,clearTranscodeAllowed:false};
  video.src=blob;video.load();button.hidden=true;
  try{await video.play();}catch(e){if(version===playVersion)status(e.name==='NotAllowedError'?'請按影片播放鍵開始播放':'轉換後影片無法播放');}
 }catch(e){if(version===playVersion)status('相容模式失敗：'+(e.message||'無法轉換'));}
 finally{if(conversion===controller){conversion=null;button.disabled=false;}}
});
$('#player').addEventListener('playing',()=>{
 if(!playingSelection||active?.id!==playingSelection.id||$('#player').currentSrc!==playingSelection.src)return;
 const {id,demo}=playingSelection,history=store('history').filter(x=>x!==id);history.unshift(id);save('history',history.slice(0,30));
 status(demo?'播放的是公開測試影片，不是紅果內容':'播放中');
});
$('#player').addEventListener('error',()=>{if(playingSelection)status('影片無法播放，請確認來源或稍後再試。');});
$('#favorite').addEventListener('click',()=>{if(!active)return;const favorites=store('favorites');const next=favorites.includes(active.id)?favorites.filter(x=>x!==active.id):[...favorites,active.id];save('favorites',next);$('#favorite').textContent=next.includes(active.id)?'★ 已收藏':'☆ 收藏';});
$('#searchForm').addEventListener('submit',e=>{e.preventDefault();const q=$('#query').value.trim();if(mode==='official')loadOfficial(q);else load(q);});$('#home').addEventListener('click',()=>loadOfficial());$('#catalog').addEventListener('click',()=>load());$('#close').addEventListener('click',()=>mode==='official'?loadOfficial():load());
for(const key of ['favorites','history'])$('#'+key).addEventListener('click',async()=>{if(mode==='official')return loadOfficial('',key);try{const version=++viewVersion;active=null;resetPlayer();const data=await api('/api/dramas');if(version!==viewVersion)return;render(data.items.filter(i=>store(key).includes(i.id)),key==='favorites'?'我的收藏':'觀看歷史');}catch(e){status(e.message);}});
loadOfficial();
