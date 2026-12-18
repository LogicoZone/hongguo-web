// Offline-only byte-exact query-construction port from
// beilunyang/openhongguo internal/protocol/request.go and
// internal/protocol/sign/request.go (Apache-2.0).
// This builds canonical request input; it DOES NOT implement v5 signing,
// register anonymous devices, or send network requests.
const VERSION='73932';
const VERSION_NAME='7.3.9.32';
const MODEL=Object.freeze({
 brand:'Xiaomi',model:'23127PN0CC',osVersion:'14',osApi:34,
 resolution:'1200*2670',dpi:460,channel:'xiaomi_8662_64',pad:false
});
const digits=v=>typeof v==='string'&&/^\d{10,24}$/.test(v);
function validProfile(profile){
 if(!profile||!digits(profile.deviceId)||!digits(profile.installId)||
    typeof profile.cdid!=='string'||!/^[0-9a-f-]{36}$/i.test(profile.cdid)||
    typeof profile.openudid!=='string'||!/^[a-f0-9]{16}$/i.test(profile.openudid))
  throw new TypeError('Invalid anonymous profile for v5 query');
 return profile;
}
export function orderedDevicePairs(profile){
 validProfile(profile);
 const d={...MODEL,...(profile.device||{})};
 return [
 ['iid',profile.installId],
 ['device_id',profile.deviceId],
 ['ac','wifi'],
 ['channel',d.channel],
 ['aid','8662'],
 ['app_name','novelread'],
 ['cdid',profile.cdid],
 ['version_code',VERSION],
 ['version_name',VERSION_NAME],
 ['device_platform','android'],
 ['os','android'],
 ['ssmix','a'],
 ['device_type',d.model],
 ['device_brand',d.brand],
 ['language','zh'],
 ['os_api',String(d.osApi)],
 ['os_version',d.osVersion],
 ['manifest_version_code',VERSION],
 ['resolution',d.resolution],
 ['dpi',String(d.dpi)],
 ['update_version_code',VERSION],
 ['host_abi','arm64-v8a'],
 ['dragon_device_type',d.pad?'pad':'phone'],
 ['pv_player',VERSION],
 ['compliance_status','0'],
 ['need_personal_recommend','1'],
 ['player_so_load','1'],
 ['is_android_pad_screen',d.pad?'1':'0'],
 ['openudid',profile.openudid]
 ];
}
export function orderedSearchPairs(profile,term,count=20,offset=0){
 const word=String(term||'').trim();
 if(!word||word.length>80)throw new TypeError('Invalid search term');
 if(!Number.isSafeInteger(count)||count<1||count>20||
   !Number.isSafeInteger(offset)||offset<0||offset>1000)
  throw new TypeError('Invalid search page');
 return [...orderedDevicePairs(profile),
  ['query',word],['tab_type','11'],['count',String(count)],
  ['offset',String(offset)],['use_correct','true'],
  ['bookshelf_search_plan','4'],['search_source','1'],
  ['tab_name','feed'],['bookstore_tab','16'],['user_is_login','0']];
}
// Go protocol signer uses RFC-3986-like encoding with ! ~ * ' ( left unescaped,
// rather than URLSearchParams' form encoding (spaces => +).
function encodeComponent(value){
 const bytes=new TextEncoder().encode(String(value));
 let result='';
 for(const byte of bytes){
  const ascii=(byte>=65&&byte<=90)||(byte>=97&&byte<=122)||(byte>=48&&byte<=57);
  const extra='-_.!~*\'()'.includes(String.fromCharCode(byte));
  result+=ascii||extra?String.fromCharCode(byte):'%'+byte.toString(16).toUpperCase().padStart(2,'0');
 }
 return result;
}
export function encodeOrderedQuery(pairs){
 return pairs.map(([key,value])=>encodeComponent(key)+'='+encodeComponent(value)).join('&');
}
export function buildV5UnsignedSearch(profile,term,nowMillis){
 if(!Number.isSafeInteger(nowMillis)||nowMillis<1000000000000)throw new TypeError('Invalid timestamp');
 const khronos=Math.floor(nowMillis/1000);
 const pairs=orderedSearchPairs(profile,term);
 // Exact Go signing input includes ts and _rticket appended in this order.
 const query=encodeOrderedQuery([...pairs,['ts',String(khronos)],['_rticket',String(nowMillis)]]);
 return {method:'GET',path:'/reading/bookapi/search/tab/v',
  query,requiresV5Signer:true,networkAllowed:false};
}
export const V5_APP_VERSION=VERSION_NAME;

// Ported from openhongguo internal/protocol/sign/request.go.
// These are UNSIGNED request headers only; signatures require v5 algorithms.
// Keeping this function separate prevents accidentally treating them as signed.
export function buildV5UnsignedHeaders(nowMillis,hasBody=false){
 if(!Number.isSafeInteger(nowMillis)||nowMillis<1000000000000)
  throw new TypeError('Invalid timestamp');
 const seconds=Math.floor(nowMillis/1000);
 const bigEndian=new Uint8Array(4);
 const littleEndian=new Uint8Array(4);
 for(let i=0;i<4;i++){
  bigEndian[i]=(seconds>>>((3-i)*8))&255;
  littleEndian[i]=(seconds>>>(i*8))&255;
 }
 const headers={
  'Accept':'application/json; charset=utf-8,application/x-protobuf',
  'x-xs-from-web':'0',
  'x-ss-req-ticket':String(nowMillis),
  'x-tt-request-tag':'t=0;n=0',
  'sdk-version':'2',
  'passport-sdk-version':'50561',
  'x-vc-bdturing-sdk-version':'3.7.2.cn',
  'x-khronos':String(seconds),
  'x-ladon':btoa(String.fromCharCode(...bigEndian)),
  'x-argus':btoa(String.fromCharCode(...littleEndian)),
  'x-tt-dt':''
 };
 if(hasBody)headers['Content-Type']='application/json; charset=UTF-8';
 return headers;
}
