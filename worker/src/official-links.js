// Curated public navigation links (not a synchronized catalog or a playback API).
// Titles and genres checked against the public official pages on 2026-12-18.
// Manually observed web availability and a separately verified SDK catalog snapshot; no media URLs or credentials are stored.
const entries=[
 {id:'7697974623652039704',title:'全球死考:刚下刑场你让我去考试无限求生2',aliases:'全球死考 剛下刑場你讓我去考試無限求生',genre:'奇幻／冒險',episodeCount:133},
 {id:'7684969612584160318',title:'初尝玫瑰，温夜潮湿',aliases:'初嘗玫瑰 溫夜潮濕',genre:'都市愛情',episodeCount:211},
 {id:'7711562242222738457',title:'我错一次，你错一生',aliases:'我錯一次 你錯一生',genre:'都市愛情',episodeCount:100},
 {id:'7707277644429020222',title:'网恋大叔是顶流',aliases:'網戀大叔是頂流',genre:'都市愛情',episodeCount:70,webAvailability:{checkedOn:'2026-12-18',open:[[1,5]],locked:[[6,30]]}},
 {id:'7697622096326708286',title:'荣耀归来，这个保镖不好惹',aliases:'榮耀歸來 退役归来 這個保鏢不好惹',genre:'都市／反轉',episodeCount:100,sdkCatalog:{checkedOn:'2026-12-19',episodeCount:100},webAvailability:{checkedOn:'2026-12-18',open:[[1,5]],locked:[[6,60],[91,100]]}},
 {id:'7706535329108347929',title:'逐鸾',aliases:'逐鸞',genre:'古裝／奇幻',episodeCount:72},
 {id:'7710150534753160216',title:'偷心攻略',aliases:'穿書 系統',genre:'奇幻愛情',episodeCount:152}
];
const normalize=s=>String(s).normalize('NFKC').toLocaleLowerCase().replace(/[\s，、,:：]/g,'');
export function listOfficialLinks(query=''){
 const q=normalize(query).slice(0,80);
 return {mode:'official-links',curated:true,checkedOn:'2026-12-18',items:entries.filter(x=>!q||normalize(x.title+x.aliases+x.genre).includes(q)).map(({aliases,...x})=>({
  ...x,officialUrl:'https://hongguoduanju.com/player/'+x.id
 }))};
}
