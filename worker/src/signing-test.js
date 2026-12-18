// Offline signing primitives self-test. This is NOT Hongguo's proprietary signature algorithm.
// No HTTP traffic, credentials, device impersonation, or upstream calls.
// RFC 4231 HMAC-SHA256 test vectors; SHA256 and SM3 baseline tests.
import {createHmac, createHash} from 'node:crypto';
import {sm3,hex} from './sm3.js';
const encoder=new TextEncoder();
const bytes=(n,value)=>new Uint8Array(n).fill(value);
const sha256=x=>createHash('sha256').update(x).digest('hex');
const hmac=(key,message)=>createHmac('sha256',key).update(message).digest('hex');
const vectors=[
 {name:'RFC 4231 case 1',key:bytes(20,0x0b),message:'Hi There',expected:'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7'},
 {name:'RFC 4231 case 2',key:encoder.encode('Jefe'),message:'what do ya want for nothing?',expected:'5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843'}
];
const sm3Vectors=[
 {name:'SM3 abc',message:'abc',expected:'66c7f0f462eeedd9d1f2d46bdc10e4e24167c4875cf2f7a2297da02b8f4ba8e0'},
 {name:'SM3 empty',message:'',expected:'1ab21d8355cfa17f8e61194831e81a8f22bec8c728fefb747ed035eb5082aa2b'}
];
export function runSigningTest(){
 const tests=[
  ...vectors.map(v=>({name:v.name,passed:hmac(v.key,v.message)===v.expected})),
  ...sm3Vectors.map(v=>({name:v.name,passed:hex(sm3(v.message))===v.expected})),
  {name:'SHA-256 abc',passed:sha256('abc')==='ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'}
 ];
 return {
  testType:'offline-cryptographic-primitives',
  passed:tests.every(x=>x.passed),
  tests,
  proprietaryHongguoSigning:'not-implemented',
  upstreamRequestsMade:0,
  notes:'This confirms general-purpose cryptographic building blocks only. It does not generate or validate Hongguo x-gorgon/x-argus/x-ladon/x-helios/x-medusa signatures.'
 };
}
