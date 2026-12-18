// Offline-only request construction for signer compatibility.
// Deliberately restricts the target to example.invalid: NO upstream API traffic.
// The upstream signer remains isolated and imported by the request handler.
import {createHash} from 'node:crypto';
import {Buffer} from 'node:buffer';
export const SIGNATURE_HEADERS=Object.freeze(['x-gorgon','x-khronos','x-ladon','x-argus','x-helios','x-medusa']);
const FIXTURE_ORIGIN='https://example.invalid';
const FIXTURE_DEVICE_ID='1234567890123456';
const FIXTURE_EPOCH=1760000000;
function encodeQuery(fields){
 return Object.entries(fields).map(([k,v])=>encodeURIComponent(k)+'='+encodeURIComponent(String(v))).join('&');
}
export function buildOfflineFixture(method){
 if(method!=='GET'&&method!=='POST')throw new TypeError('Only GET and POST offline fixtures are supported');
 const fields={aid:'8662',device_id:FIXTURE_DEVICE_ID,_rticket:'1760000000123'};
 const url=FIXTURE_ORIGIN+'/offline?'+encodeQuery(fields);
 const body=method==='POST'?Buffer.from('{"offline":true}'):null;
 return {method,url,body,epoch:FIXTURE_EPOCH,device:{device_id:FIXTURE_DEVICE_ID}};
}
export function prepareSignedOfflineRequest(signer,method){
 if(typeof signer?.sign!=='function')throw new TypeError('Missing signer');
 const fixture=buildOfflineFixture(method);
 const signature=signer.sign(fixture.url,fixture.body,fixture.epoch,fixture.device);
 const signatureHeaders={};
 for(const name of SIGNATURE_HEADERS){
   if(typeof signature?.[name]!=='string'||!signature[name])throw new Error('Signer missing '+name);
   signatureHeaders[name]=signature[name];
 }
 const headers={'accept':'application/json',...signatureHeaders};
 if(fixture.body){
  headers['content-type']='application/json; charset=utf-8';
  headers['x-ss-stub']=createHash('md5').update(fixture.body).digest('hex').toUpperCase();
 }
 // Return only in-memory data. Callers must never fetch this URL or expose signatures.
 return {method:fixture.method,url:fixture.url,body:fixture.body,headers};
}
export function summarizePreparedRequest(prepared){
 const requestURL=new URL(prepared.url);
 if(requestURL.origin!==FIXTURE_ORIGIN||requestURL.pathname!=='/offline')throw new Error('Unexpected fixture URL');
 return {
  method:prepared.method,
  target:'synthetic-fixture-only',
  queryKeys:[...requestURL.searchParams.keys()],
  contentType:prepared.headers['content-type']||null,
  bodyBytes:prepared.body?.length||0,
  stubMatches:prepared.body
   ? prepared.headers['x-ss-stub']===createHash('md5').update(prepared.body).digest('hex').toUpperCase()
   : !('x-ss-stub' in prepared.headers),
  signingHeadersPresent:SIGNATURE_HEADERS.every(name=>typeof prepared.headers[name]==='string'&&prepared.headers[name].length>0),
  signaturesRedacted:true,
  upstreamRequests:0
 };
}
