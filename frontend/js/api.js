import {API_BASE_URL} from './config.js';
export async function api(path){
  if(API_BASE_URL.includes('REPLACE-ME')) throw new Error('請先設定 frontend/js/config.js 的 Workers 網址');
  const res=await fetch(`${API_BASE_URL.replace(/\/$/,'')}${path}`,{headers:{Accept:'application/json'}});
  const body=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(body.error||`HTTP ${res.status}`);
  return body;
}
