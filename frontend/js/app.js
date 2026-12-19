import {api} from './api.js';
const $=s=>document.querySelector(s), grid=$('#grid');
const store=(key)=>JSON.parse(localStorage.getItem(`hongguo_${key}`)||'[]');
function save(key,list){localStorage.setItem(`hongguo_${key}`,JSON.stringify(list));}
let items=[],active=null,viewVersion=0,playVersion=0,playingSelection=null,mode='official';
const status=s=>{$('#status').textContent=s;};
function resetPlayer(){playVersion++;playingSelection=null;const vid=$('#player');vid.pause();vid.removeAttribute('src');vid.load();}
function render(list,title){active=null;resetPlayer();$('#detail').hidden=true;$('#heading').textContent=title;grid.hidden=false;grid.replaceChildren();if(!list.length){grid.textContent='沒有資料';return;}for(const item of list){const el=document.createElement('article');el.className='card';el.tabIndex=0;el.innerHTML='<strong></strong><p></p><span class="chip"></span>';el.querySelector('strong').textContent=item.title;el.querySelector('p').textContent=item.description;el.querySelector('span').textContent=item.genre;el.addEventListener('click',()=>open(item.id));el.addEventListener('keydown',e=>{if(e.key==='Enter')open(item.id)});grid.append(el);}}
function officialUrl(item){
 try{
  const u=new URL(item.officialUrl);
  if(!/^\d{1,30}$/.test(item.id)||u.origin!=='https://hongguoduanju.com'||u.username||u.password||u.pathname!=='/player/'+item.id||u.search||u.hash)return null;
  return u.href;
 }catch{return null;}
}
function renderOfficial(list,title){
 active=null;resetPlayer();$('#detail').hidden=true;$('#heading').textContent=title;grid.hidden=false;grid.replaceChildren();
 if(!list.length){grid.textContent='沒有資料';return;}
 for(const item of list){
  const url=officialUrl(item);if(!url)continue;
  const card=document.createElement('article');card.className='card official-card';
  const heading=document.createElement('strong');heading.textContent=item.title;card.append(heading);
  const meta=document.createElement('p');meta.textContent=item.genre+(Number.isSafeInteger(item.episodeCount)?' · '+item.episodeCount+' 集（查核時）':'');card.append(meta);
  const actions=document.createElement('div');actions.className='actions';
  const link=document.createElement('a');link.className='watch-link';link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='前往紅果觀看 ↗';
  link.addEventListener('click',()=>{const history=store('official_history').filter(x=>x!==item.id);history.unshift(item.id);save('official_history',history.slice(0,30));});
  const favorite=document.createElement('button');
  const update=()=>{favorite.textContent=store('official_favorites').includes(item.id)?'★ 已收藏':'☆ 收藏';};
  update();favorite.addEventListener('click',()=>{const list=store('official_favorites');save('official_favorites',list.includes(item.id)?list.filter(x=>x!==item.id):[...list,item.id]);update();});
  actions.append(link);actions.append(favorite);card.append(actions);grid.append(card);
 }
}
async function loadOfficial(query='',filter=''){
 mode='official';const version=++viewVersion;active=null;resetPlayer();
 try{
  status('載入中…');const data=await api('/api/official'+(query?'?q='+encodeURIComponent(query):''));
  if(version!==viewVersion)return;
  const saved=filter?store('official_'+filter):null;
  const list=saved?saved.map(id=>data.items.find(x=>x.id===id)).filter(Boolean):data.items;
  renderOfficial(list,filter==='favorites'?'官方短劇收藏':filter==='history'?'官方連結開啟紀錄':query?'官方連結搜尋結果':'官方短劇連結');
  status('精選官方連結（非即時完整目錄）。影片、登入與解鎖由紅果官方處理。');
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
  active=d;grid.hidden=true;$('#detail').hidden=false;$('#title').textContent=d.title;$('#description').textContent=d.description;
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
  if(!data.playbackUrl||data.id!==id||data.episode!==ep){status('目前沒有授權播放來源');return;}
  const media=new URL(data.playbackUrl);if(media.protocol!=='https:')throw Error('不支援的影片來源');
  const video=$('#player');playingSelection={id,ep,demo:data.demo,src:media.href};video.src=media.href;video.load();
  try{await video.play();}catch(e){if(version===playVersion)status(e.name==='NotAllowedError'?'請按影片播放鍵開始播放':'影片尚未能播放，請重試。');}
 }catch(e){if(version===playVersion)status(e.message);}
}
$('#player').addEventListener('playing',()=>{
 if(!playingSelection||active?.id!==playingSelection.id||$('#player').currentSrc!==playingSelection.src)return;
 const {id,demo}=playingSelection,history=store('history').filter(x=>x!==id);history.unshift(id);save('history',history.slice(0,30));
 status(demo?'播放的是公開測試影片，不是紅果內容':'播放中');
});
$('#player').addEventListener('error',()=>{if(playingSelection)status('影片無法播放，請確認來源或稍後再試。');});
$('#favorite').addEventListener('click',()=>{if(!active)return;const favorites=store('favorites');const next=favorites.includes(active.id)?favorites.filter(x=>x!==active.id):[...favorites,active.id];save('favorites',next);$('#favorite').textContent=next.includes(active.id)?'★ 已收藏':'☆ 收藏';});
$('#searchForm').addEventListener('submit',e=>{e.preventDefault();const q=$('#query').value.trim();if(mode==='official')loadOfficial(q);else load(q);});$('#home').addEventListener('click',()=>loadOfficial());$('#catalog').addEventListener('click',()=>load());$('#close').addEventListener('click',()=>load());
for(const key of ['favorites','history'])$('#'+key).addEventListener('click',async()=>{if(mode==='official')return loadOfficial('',key);try{const version=++viewVersion;active=null;resetPlayer();const data=await api('/api/dramas');if(version!==viewVersion)return;render(data.items.filter(i=>store(key).includes(i.id)),key==='favorites'?'我的收藏':'觀看歷史');}catch(e){status(e.message);}});
loadOfficial();
