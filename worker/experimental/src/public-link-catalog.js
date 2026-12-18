// Explicitly curated public website references, NOT content from private Hongguo APIs.
// No scraping, API signing, video proxying, or automated syncing.
// Metadata is a small, dated sample of publicly visible page information.
// The linked site is a public third-party destination; users should verify its authenticity.
const records=Object.freeze([
 {id:'7716027118269778969',title:'闪婚老公动了心',genre:'愛情',episodeCount:84,
  description:'外科醫生唐君瑤與季翰誠因家庭原因結婚，逐漸學會彼此理解。',
  officialUrl:'https://hongguoduanju.com/detail?series_id=7716027118269778969',
  source:'public-website-reference'},
 {id:'7717682679008742424',title:'公路求生榜一第四季',genre:'奇幻',episodeCount:191,
  description:'獨孤求敗闖入充滿未知危機的副本世界，展開冒險。',
  officialUrl:'https://hongguoduanju.com/detail?series_id=7717682679008742424',
  source:'public-website-reference'},
 {id:'7707574881889553432',title:'红果短剧漫游追剧夜',genre:'綜藝',episodeCount:55,
  description:'短劇角色與表演嘉賓同台的漫劇主題活動。',
  officialUrl:'https://hongguoduanju.com/detail?series_id=7707574881889553432',
  source:'public-website-reference'}
]);
const safe=id=>/^\d{1,30}$/.test(id);
export function publicLinkList(query=''){
 const q=query.trim().toLocaleLowerCase().slice(0,80);
 return {demo:false,mode:'curated-public-links',live:false,lastReviewed:'2026-12-18',
   items:records.filter(x=>(x.title+' '+x.genre+' '+x.description).toLocaleLowerCase().includes(q))
     .map(x=>({...x,playbackAvailable:false}))};
}
export function publicLinkDetail(id){
 if(!safe(id))return null;
 const item=records.find(x=>x.id===id);
 if(!item)return null;
 return {...item,demo:false,mode:'curated-public-links',live:false,playbackAvailable:false,
  episodes:[],note:'Open the linked source website to browse or play using its authorized service.'};
}
