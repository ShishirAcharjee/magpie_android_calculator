'use strict';
/* Minimal QR encoder: byte mode, ECC level L, versions 3 and 11 (the two the calculator offers). */
const Qr = (() => {
const V = { 3: { size: 29, data: 55, ec: 15, blocks: [55], align: [6, 22] }, 11: { size: 61, data: 324, ec: 20, blocks: [81, 81, 81, 81], align: [6, 30, 54] } };
const EXP = new Uint8Array(512), LOG = new Uint8Array(256); { let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; }
const gm = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0;
function rs(data, n) { let g = [1]; for (let i = 0; i < n; i++) { const h = new Array(g.length + 1).fill(0); g.forEach((c, j) => { h[j] ^= c; h[j + 1] ^= gm(c, EXP[i]); }); g = h; } const r = data.concat(new Array(n).fill(0)); for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) for (let j = 0; j < g.length; j++) r[i + j] ^= gm(g[j], f); } return r.slice(data.length); }
const capacity = v => V[v].data - (v < 10 ? 2 : 3);
function encode(bytes, ver) {
  const c = V[ver], bits = []; const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push(v >> i & 1); };
  if (bytes.length > capacity(ver)) bytes = bytes.slice(0, capacity(ver));
  put(4, 4); put(bytes.length, ver < 10 ? 8 : 16); bytes.forEach(b => put(b, 8)); put(0, Math.min(4, c.data * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const d = []; for (let i = 0; i < bits.length; i += 8) d.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let p = 0xEC; d.length < c.data; p ^= 0xFD) d.push(p);
  const bl = []; let o = 0; for (const n of c.blocks) { bl.push(d.slice(o, o + n)); o += n; } const ec = bl.map(b => rs(b, c.ec)); const out = [];
  for (let i = 0; i < c.blocks[0]; i++) bl.forEach(b => out.push(b[i])); for (let i = 0; i < c.ec; i++) ec.forEach(b => out.push(b[i]));
  const S = c.size, M = [...Array(S)].map(() => new Int8Array(S).fill(-1)), F = [...Array(S)].map(() => new Uint8Array(S)); const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < S && y < S) { M[y][x] = v ? 1 : 0; F[y][x] = 1; } };
  for (const [fx, fy] of [[3, 3], [S - 4, 3], [3, S - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const m = Math.max(Math.abs(x), Math.abs(y)); set(fx + x, fy + y, m !== 2 && m !== 4); }
  for (const ay of c.align) for (const ax of c.align) { if ((ax === 6 && ay === 6) || (ax === 6 && ay === S - 7) || (ax === S - 7 && ay === 6)) continue; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(ax + x, ay + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); }
  for (let i = 8; i < S - 8; i++) { if (!F[6][i]) set(i, 6, i % 2 === 0); if (!F[i][6]) set(6, i, i % 2 === 0); }
  if (ver >= 7) { let r = ver; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >> 11) * 0x1F25); const b = ver << 12 | r; for (let i = 0; i < 18; i++) { const a = S - 11 + i % 3, q = Math.floor(i / 3); set(a, q, b >> i & 1); set(q, a, b >> i & 1); } }
  const fmt = mask => { const da = 1 << 3 | mask; let r = da; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537); const b = (da << 10 | r) ^ 0x5412, g = i => b >> i & 1; for (let i = 0; i < 6; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, g(i)); for (let i = 0; i < 8; i++) set(S - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) set(8, S - 15 + i, g(i)); set(8, S - 8, 1); };
  fmt(0); let k = 0; for (let r = S - 1; r >= 1; r -= 2) { if (r === 6) r = 5; for (let v = 0; v < S; v++) for (let j = 0; j < 2; j++) { const x = r - j, y = ((r + 1) & 2) === 0 ? S - 1 - v : v; if (!F[y][x]) { M[y][x] = k < out.length * 8 ? out[k >> 3] >> (7 - (k & 7)) & 1 : 0; k++; } } }
  const mf = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  const app = m => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (!F[y][x] && mf[m](x, y) === 0) M[y][x] ^= 1; };
  const score = () => { let s = 0, dk = 0; for (let t = 0; t < 2; t++) for (let y = 0; y < S; y++) { let run = 1; for (let x = 0; x < S; x++) { const g = (i) => t ? M[i][y] : M[y][i]; if (!t) dk += M[y][x]; if (x && g(x) === g(x - 1)) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else run = 1; } } for (let y = 1; y < S; y++) for (let x = 1; x < S; x++) if (M[y][x] === M[y - 1][x] && M[y][x] === M[y][x - 1] && M[y][x] === M[y - 1][x - 1]) s += 3; return s + Math.floor(Math.abs(dk * 20 - S * S * 10) / (S * S)) * 10; };
  let best = 0, bs = Infinity; for (let m = 0; m < 8; m++) { app(m); fmt(m); const s = score(); if (s < bs) { bs = s; best = m; } app(m); } app(best); fmt(best); return M;
}
return { encode, capacity };
})();
if (typeof module !== 'undefined') module.exports = Qr;
