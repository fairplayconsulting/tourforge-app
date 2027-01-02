// Opens the block of text that carries a plan and a history in one message: TOURFORGE:crc:base64:END.
// Mail and chat apps break lines, quote and add spaces, so everything outside the base64 alphabet is ignored,
// and the checksum tells a message that was copied only in part. Inflate is written out because older iPhones lack it.
// The checksum decides, not the :END: a message that lost only its last characters on the way still loads.
const BLOCK = /TOURFORGE:([0-9a-f]{8}):([\s\S]*)/i;
export function crc32(a) { let c = ~0; for (const b of a) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ((~c) >>> 0).toString(16).padStart(8, '0'); }

const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15], MAX = 4e6;
function table(len) {
  const count = Array(16).fill(0), at = [0, 0], sym = []; for (const l of len) count[l]++; count[0] = 0;
  for (let i = 1; i < 15; i++) at[i + 1] = at[i] + count[i];
  len.forEach((l, s) => { if (l) sym[at[l]++] = s; });
  return { count, sym };
}
/** Raw deflate (RFC 1951). */
export function inflate(a) {
  const out = []; let p = 0, bit = 0;
  const bits = (n) => { let v = 0; for (let i = 0; i < n; i++) { if (p >= a.length) throw new Error('part'); v |= ((a[p] >> bit) & 1) << i; if (++bit === 8) { bit = 0; p++; } } return v; };
  const next = ({ count, sym }) => { let code = 0, first = 0, i = 0; for (let l = 1; l < 16; l++) { code |= bits(1); const n = count[l]; if (code - n < first) return sym[i + code - first]; i += n; first = (first + n) << 1; code <<= 1; } throw new Error('part'); };
  for (let last = 0; !last;) {
    last = bits(1); const type = bits(2);
    if (type === 0) { if (bit) { bit = 0; p++; } const n = a[p] | (a[p + 1] << 8); p += 4; if (p + n > a.length) throw new Error('part'); for (let i = 0; i < n; i++) out.push(a[p++]); continue; }
    if (type === 3) throw new Error('part');
    let L, D;
    if (type === 1) { L = table([...Array(288)].map((_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))); D = table(Array(30).fill(5)); }
    else {
      const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, c = Array(19).fill(0), len = []; for (let i = 0; i < nc; i++) c[ORDER[i]] = bits(3); const T = table(c);
      while (len.length < nl + nd) { const s = next(T); if (s < 16) len.push(s); else { const v = s === 16 ? len.at(-1) : 0; for (let n = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); n; n--) len.push(v); } }
      L = table(len.slice(0, nl)); D = table(len.slice(nl));
    }
    for (;;) {
      const s = next(L); if (s < 256) out.push(s); else if (s === 256) break;
      else { const n = LB[s - 257] + bits(LX[s - 257]), d = next(D), back = DB[d] + bits(DX[d]); if (!(back <= out.length)) throw new Error('part'); for (let i = 0; i < n; i++) out.push(out[out.length - back]); }
      if (out.length > MAX) throw new Error('part');
    }
  }
  return Uint8Array.from(out);
}
/** The JSON text inside whatever was pasted or chosen: a whole message, the block alone, or a file's own text. */
export function unpack(text) {
  const s = String(text ?? '').replace(/^\uFEFF/, '').trim(), m = BLOCK.exec(s);
  if (!m) { if (/TOURFORGE:[0-9a-f]{2}/i.test(s)) throw new Error('part'); if (!s.startsWith('{')) throw new Error(s ? 'none' : 'blank'); return s; }
  for (const b of [m[2].split(':')[0], m[2].split(/\n\s*\n/)[0], m[2].split(/\s/)[0]]) {
    let a; try { a = Uint8Array.from(atob(b.replace(/[^A-Za-z0-9+/]/g, '')), (c) => c.charCodeAt(0)); } catch { continue; }
    if (crc32(a) === m[1].toLowerCase()) return new TextDecoder().decode(inflate(a));
  }
  throw new Error('part');
}
