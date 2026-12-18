// Portable SM3 hash implementation (GB/T 32905-2016). No Node native crypto dependencies.
const rotl = (x, n) => (x << (n & 31) | x >>> ((32 - (n & 31)) & 31)) >>> 0;
const p0 = x => (x ^ rotl(x, 9) ^ rotl(x, 17)) >>> 0;
const p1 = x => (x ^ rotl(x, 15) ^ rotl(x, 23)) >>> 0;
const iv = [0x7380166f, 0x4914b2b9, 0x172442d7, 0xda8a0600, 0xa96f30bc, 0x163138aa, 0xe38dee4d, 0xb0fb0e4e];
export function sm3(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  if (!(bytes instanceof Uint8Array)) throw new TypeError('SM3 input must be a string or Uint8Array');
  const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64;
  const msg = new Uint8Array(paddedLength);
  msg.set(bytes);
  msg[bytes.length] = 0x80;
  const bits = BigInt(bytes.length) * 8n;
  for (let i = 0; i < 8; i++) msg[paddedLength - 1 - i] = Number((bits >> BigInt(8 * i)) & 255n);
  const v = iv.slice();
  const w = new Uint32Array(68);
  const w1 = new Uint32Array(64);
  for (let off = 0; off < msg.length; off += 64) {
    for (let j = 0; j < 16; j++) {
      const i = off + j * 4;
      w[j] = ((msg[i] << 24) | (msg[i + 1] << 16) | (msg[i + 2] << 8) | msg[i + 3]) >>> 0;
    }
    for (let j = 16; j < 68; j++) w[j] = (p1(w[j - 16] ^ w[j - 9] ^ rotl(w[j - 3], 15)) ^ rotl(w[j - 13], 7) ^ w[j - 6]) >>> 0;
    for (let j = 0; j < 64; j++) w1[j] = (w[j] ^ w[j + 4]) >>> 0;
    let [a, b, c, d, e, f, g, h] = v;
    for (let j = 0; j < 64; j++) {
      const tj = j < 16 ? 0x79cc4519 : 0x7a879d8a;
      const ss1 = rotl((rotl(a, 12) + e + rotl(tj, j)) >>> 0, 7);
      const ss2 = ss1 ^ rotl(a, 12);
      const ff = j < 16 ? (a ^ b ^ c) : ((a & b) | (a & c) | (b & c));
      const gg = j < 16 ? (e ^ f ^ g) : ((e & f) | (~e & g));
      const tt1 = (ff + d + ss2 + w1[j]) >>> 0;
      const tt2 = (gg + h + ss1 + w[j]) >>> 0;
      d = c; c = rotl(b, 9); b = a; a = tt1;
      h = g; g = rotl(f, 19); f = e; e = p0(tt2);
    }
    const newV = [a, b, c, d, e, f, g, h];
    for (let j = 0; j < 8; j++) v[j] = (v[j] ^ newV[j]) >>> 0;
  }
  const out = new Uint8Array(32);
  for (let j = 0; j < 8; j++) {
    out[j * 4] = v[j] >>> 24;
    out[j * 4 + 1] = (v[j] >>> 16) & 255;
    out[j * 4 + 2] = (v[j] >>> 8) & 255;
    out[j * 4 + 3] = v[j] & 255;
  }
  return out;
}
export const hex = bytes => Array.from(bytes, x => x.toString(16).padStart(2, '0')).join('');
