// CI-only replay of a single public HTML document through Cloudflare HTMLRewriter.
// This script is NOT a deployed Worker and never contacts any upstream service.
import {parsePublicRanking} from './live-html-catalog.js';
export default {
 async fetch(request){
  if(new URL(request.url).pathname!=='/ci/html-replay'||request.method!=='POST')
    return new Response('Not found',{status:404});
  const contentLength=Number(request.headers.get('Content-Length')||0);
  if(contentLength>600000)return Response.json({error:'Input too large'},{status:413});
  const html=await request.text();
  if(new TextEncoder().encode(html).byteLength>600000)return Response.json({error:'Input too large'},{status:413});
  const records=await parsePublicRanking(html);
  return Response.json({offlineReplay:true,upstreamRequests:0,recordsFound:records.length,
    samples:records.slice(0,5).map(x=>({id:x.id,title:x.title,officialUrl:x.officialUrl})),
    valid:records.length>0&&records.every(x=>/^\d{6,30}$/.test(x.id)&&x.officialUrl.startsWith('https://hongguoduanju.com/detail?'))});
 }
};
