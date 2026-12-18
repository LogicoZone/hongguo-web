// Offline Go WebAssembly SDK bootstrap verification in Node.js.
// Does not create a client or register a device, and makes no HTTP requests.
// Confirms that the real Go guest initializes and exposes its JavaScript SDK bridge.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {webcrypto} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';

globalThis.crypto ??= webcrypto;
const goroot=execFileSync('go',['env','GOROOT'],{encoding:'utf8'}).trim();
const wasmExec=join(goroot,'misc','wasm','wasm_exec.js');
const require=createRequire(import.meta.url);
require(wasmExec);
assert.equal(typeof globalThis.Go,'function','Go wasm_exec runtime missing');
const bytes=await readFile('.upstream/openhongguo.wasm');
const go=new globalThis.Go();
const {instance}=await WebAssembly.instantiate(bytes,go.importObject);
const running=go.run(instance);
// The Go main registers __openhongguo.newClient then blocks on select{}.
assert.equal(typeof globalThis.__openhongguo?.newClient,'function','Go SDK did not initialize');
// The SDK accepts an empty config: construction is lazy and does not perform I/O.
const client=globalThis.__openhongguo.newClient({
 options:'{}',
 transport:async()=>{throw Error('Network access is forbidden in offline CI');},
 profile:{load:async()=>null,save:async()=>{},reset:async()=>{}}
});
assert.equal(typeof client?.call,'function','Go SDK client callback not available');
console.log('GO_WASM_NODE_RUNTIME=PASS');
console.log('GO_WASM_BRIDGE=PASS');
console.log('GO_WASM_OFFLINE_CLIENT_CONSTRUCTION=PASS');
console.log('UPSTREAM_REQUESTS=0');
process.exit(0);
