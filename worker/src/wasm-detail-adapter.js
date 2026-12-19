// Metadata-only adapter. The caller supplies the SDK and controls transport authorization.
// No media URLs, credentials, or playback resolution are exposed here.
export async function readSeriesWithEpisodes(client, id) {
  if(typeof id!=='string'||!/^\d{1,30}$/.test(id))throw Error('Invalid series ID');
  const result=JSON.parse(await client.call('getSeriesBatch',JSON.stringify([[id]])));
  if(!Array.isArray(result)||result.length!==1)throw Error('Series not found');
  const {series,episodes}=result[0];
  if(series?.id!==id||typeof series.title!=='string'||!series.title.trim()||!Array.isArray(episodes))
    throw Error('Invalid series response');
  const seen=new Set();
  const normalized=episodes.map(e=>{
    if(e?.series_id!==id||!Number.isSafeInteger(e.number)||e.number<1||seen.has(e.number))
      throw Error('Invalid episode sequence');
    seen.add(e.number);
    return {number:e.number,title:typeof e.title==='string'?e.title.slice(0,250):''};
  }).sort((a,b)=>a.number-b.number);
  return {id,title:series.title.slice(0,250),description:typeof series.description==='string'?series.description.slice(0,1500):'',
    episodeCount:normalized.length,declaredEpisodeCount:series.episode_count??null,episodes:normalized,playbackAvailable:false};
}
