'use strict';
/* Number -> text / token-row formatting following the calculator's display rules. */
const Fmt = (() => {
const E = typeof Eng !== 'undefined' ? Eng : require('./engine.js'), L = typeof Lcd !== 'undefined' ? Lcd : require('./lcd.js');
let S = null; const bind = s => { S = s; };
const c = L.c;
/** round to n significant digits, half up, from the 15 digit internal value -> [digit string, exponent] */
function sig(v, n) { v = Math.abs(v); if (v === 0) return ['0'.repeat(Math.max(1, n)), 0]; const [m, e] = v.toExponential(14).split('e'); let d = m.replace('.', ''), x = +e; if (n < 0) return ['0', 0]; if (n < 15) { const up = d[n] >= '5'; d = d.slice(0, n); if (up) { d = d === '' ? '1' : (BigInt(d) + 1n).toString().padStart(n, '0'); if (d.length > n) { x++; if (n > 0) d = d.slice(0, n); } } } return [d || '0', x]; }
const strip = s => s.includes('.') ? s.replace(/\.?0+$/, '') : s;
function plain(d, e) { return e < 0 ? '0.' + '0'.repeat(-e - 1) + d : d.length > e + 1 ? d.slice(0, e + 1) + '.' + d.slice(e + 1) : d.padEnd(e + 1, '0'); }
function fixed(v, n) { if (v === 0) return n ? '0.' + '0'.repeat(n) : '0'; const e0 = +Math.abs(v).toExponential(14).split('e')[1]; const k = e0 + 1 + n; if (k < 0) return fixed(0, n); const [d, e] = sig(v, k); if (k === 0) return d === '1' ? (n ? '0.' + '0'.repeat(n - 1) + '1' : '1') : fixed(0, n); let s = plain(d, e); const p = s.indexOf('.'); const have = p < 0 ? 0 : s.length - p - 1; if (n && have < n) s = (p < 0 ? s + '.' : s) + '0'.repeat(n - have); return s; }
/** -> {neg, m, e} mantissa text and power of ten (null when plain) */
function parts(v, F = S.fmt) {
  const neg = v < 0 && v !== 0; let m, e = null;
  if (F.t === 'fix') { const [, x] = sig(v, 10); if (x >= 10) { const [d, y] = sig(v, Math.min(10, F.n + 1)); m = plain(d, 0); e = y; } else m = fixed(v, Math.min(F.n, 9 - Math.max(0, x))); }
  else if (F.t === 'sci') { const [d, x] = sig(v, F.n || 10); m = plain(d, 0); e = x; }
  else { const [d, x] = sig(v, 10); if (v !== 0 && (x >= 10 || x < (F.n === 2 ? -9 : -2))) { m = strip(plain(d, 0)); e = x; } else m = v === 0 ? '0' : strip(plain(d, x)); }
  return { neg: neg && /[1-9]/.test(m), m, e };
}
/** machine readable string of the displayed value (for Rnd) */
const rounded = v => { const F = S.fmt; if (F.t === 'norm') { const [d, x] = sig(v, 10); return (v < 0 ? '-' : '') + d + 'e' + (x - 9); } const p = parts(v); return (p.neg ? '-' : '') + p.m + (p.e !== null ? 'e' + p.e : ''); };
function mark(m) { let [i, f] = m.split('.'); if (S.sep) i = i.replace(/\B(?=(\d{3})+$)/g, ' '); const dm = S.comma ? ',' : '.'; return f === undefined ? i : i + dm + f; }
const toks = s => [...s].map(ch => c(ch === '-' ? 'neg' : ch === '−' ? '-' : ch));
const expo = (e, math) => { const r = toks(String(e)); return math ? [c('×'), c('1'), c('0'), { t: 'pow', a: [r] }] : [c('E'), { t: 'pow', a: [r] }]; };
const ENGS = { '-15': 'f', '-12': 'p', '-9': 'n', '-6': 'µ', '-3': 'm', 3: 'k', 6: 'M', 9: 'G', 12: 'T', 15: 'P', 18: 'E' };
function decRow(v, math) {
  if (S.engSym) { const [, x] = sig(v, 10); const e3 = Math.floor(x / 3) * 3; if (v !== 0 && ENGS[e3]) return engRow(v, e3, math); }
  const p = parts(v); return [...(p.neg ? [c('neg')] : []), ...toks(mark(p.m)), ...(p.e !== null ? expo(p.e, math) : [])];
}
function engRow(v, e3, math) {
  const [d, x] = sig(v, 10); let m = plain(d, 0), y = x - e3; m = y >= 0 || y > -10 ? strip(plain(d, y)) : strip(plain(d, y)); const r = [...(v < 0 ? [c('neg')] : []), ...toks(mark(m))];
  if (S.engSym) { if (e3 === 0) return r; if (ENGS[e3]) return [...r, c('en' + ENGS[e3])]; } return [...r, ...expo(e3, math)];
}
const len = b => (b < 0n ? -b : b).toString().length;
const big = b => toks(mark((b < 0n ? -b : b).toString()));
const abs = b => b < 0n ? -b : b;
/** exact (fraction / surd / pi) form, or null when the calculator would show a decimal */
function exactRow(a, o = {}) {
  const math = o.math, x = a.ex; if (!x || Math.abs(a.v) >= 1e10) return null; const sg = a.v < 0 ? [c('neg')] : [];
  if (!x.t.length) return decRow(0, math);
  if (x.t.length === 1 && x.t[0][0] === 1) {
    let [, n, d] = x.t[0];
    if (!x.p) {
      if (d === 1n) return decRow(a.v, math); if (len(n) + len(d) + 1 > 10) return null; n = abs(n);
      if (o.mixed && n > d) { const i = n / d, r = n % d; if (len(i) + len(r) + len(d) + 2 > 10) return null; return math ? [...sg, { t: 'mixed', a: [big(i), big(r), big(d)] }] : [...sg, ...big(i), c('⌟'), ...big(r), c('⌟'), ...big(d)]; }
      return math ? [...sg, { t: 'frac', a: [big(n), big(d)] }] : [...sg, ...big(n), c('⌟'), ...big(d)];
    }
    if (!math || Math.abs(a.v) >= 1e6 || len(n) + len(d) > 9) return null; n = abs(n);
    return d === 1n ? [...sg, ...(n === 1n ? [] : big(n)), c('pi')] : [...sg, { t: 'frac', a: [big(n), big(d)] }, c('pi')];
  }
  if (!math || x.p || x.t.length > 2) return null;
  let D = 1n; for (const [, , d] of x.t) D = D * d / E.N_gcd(D, d); if (D >= 100n && !(D < 1000n && x.t.length === 1)) return null;
  const terms = x.t.map(([r, n, d]) => [r, n * (D / d)]); for (const [r, n] of terms) if (abs(n) >= 1000n || r >= 1000) return null;
  const two = terms.length === 2; if (two && terms[0][0] !== 1) terms.reverse(); if (two && terms[0][0] !== 1 && terms[0][1] < 0n && terms[1][1] > 0n) terms.reverse();
  const allNeg = !two && terms[0][1] < 0n; const row = [];
  terms.forEach(([r, n], i) => { if (!allNeg) { if (i) row.push(c(n < 0n ? '-' : '+')); else if (n < 0n) row.push(c('neg')); } n = abs(n); if (r === 1) row.push(...big(n)); else { if (n !== 1n) row.push(...big(n)); row.push({ t: 'sqrt', a: [toks(String(r))] }); } });
  const body = D === 1n ? row : [{ t: 'frac', a: [row, toks(D.toString())] }]; return allNeg ? [c('neg'), ...body] : body;
}
/** sexagesimal */
function dmsRow(v) { const s = Math.round(Math.abs(v) * 360000); if (!(s < 3.6e12)) return null; const d = Math.floor(s / 360000), m = Math.floor(s / 6000) % 60, x = (s % 6000) / 100; return [...(v < 0 && s ? [c('neg')] : []), ...toks(d + ''), c('deg'), ...toks(m + ''), c('′'), ...toks(mark(String(x))), c('″')]; }
const trunc = (v, n) => { const [d, x] = sig(v, 10); return (v < 0 ? -1 : 1) * Number(d.slice(0, n) + 'e' + (x - n + 1)); };
/** text for a narrow table cell of w dots in font f */
function cell(a, w, f = 's', neg = true) {
  if (!a) return ''; const v = neg ? a.v : Math.abs(a.v); const W = s => L.width(f, s); const dm = s => S.comma ? s.replace('.', ',') : s;
  if (a.ex && E.isRat(a)) { const [n, d] = E.ratOf(a); if (d !== 1n && len(n) + len(d) < 9 && a.fr) { const s = (v < 0 ? '-' : '') + abs(n) + '⌟' + d; if (W(s) <= w) return s; } }
  const F = S.fmt; if (F.t !== 'norm') { const p = parts(v), s = dm((p.neg ? '-' : '') + p.m + (p.e !== null ? 'ᴇ' + p.e : '')); if (W(s) <= w) return s; }
  if (v === 0) return '0'; const sg = v < 0 ? '-' : '';
  const [d10, x] = sig(v, 10); // cells cut digits off, they do not round
  for (let n = 10; n > 0; n--) { const d = d10.slice(0, n); const opts = []; if (x < 10 && x >= (F.n === 2 ? -9 : -3)) opts.push(sg + strip(plain(d, x))); if (x < -2 || x >= 5) opts.push(sg + strip(plain(d, 0)) + 'ᴇ' + x); for (const s of opts) if (W(s) <= w && !(x >= 0 && !s.includes('ᴇ') && n <= x)) return dm(s); }
  return '~';
}
/** plain-text of a value (QR) */
const flat = r => r.map(n => n.t === 'c' ? ({ neg: '-', pi: 'π', E: 'E', deg: '°', sTx: 'x' }[n.s] || (/^(st|es|en|Mat|Vct)/.test(n.s) ? n.s.replace(/^(st|es|en)/, '') : /^c[tv]/.test(n.s) ? L.segs(n.s).map(x => x[0]).join('') : n.s)) : n.t === 'frac' ? '(' + flat(n.a[0]) + ')/(' + flat(n.a[1]) + ')' : n.t === 'mixed' ? n.a.map(flat).join('_') : n.t === 'pow' ? '^(' + flat(n.a[0]) + ')' : ({ sqrt: '√', cbrt: '³√', exp: 'e^', exp10: '10^', logab: 'log', abs: 'Abs', int: '∫', diff: 'd/dx', sum: 'Σ' }[n.t] || n.t) + '(' + n.a.map(flat).join(',') + ')').join('');
/** full row for a real value. form: std | dec */
function numRow(a, form, o) { return (form !== 'dec' && exactRow(a, o)) || decRow(a.v, o.math); }
function cplxRow(z, form, o) {
  if (o.polar) { const r = E.cabs(z), t = E.carg(z); const x = form !== 'dec' && exactRow(r, o), y = x && exactRow(t, o); return [...(y ? x : decRow(r.v, o.math)), c('∠'), ...(y || decRow(t.v, o.math))]; }
  z = E.toC(z); const x = form !== 'dec' && exactRow(z.re, o), ia = E.N.abs(z.im), y = x && exactRow(ia, o); const one = ia.v === 1; const im = one ? [] : y || decRow(ia.v, o.math); const re = z.re.v === 0 ? [] : y ? x : decRow(z.re.v, o.math);
  return [...re, ...(z.im.v < 0 ? [c(re.length ? '-' : 'neg')] : re.length ? [c('+')] : []), ...im, c('i')];
}
return { bind, sig, trunc, parts, rounded, decRow, engRow, exactRow, dmsRow, cell, flat, numRow, cplxRow, toks, mark };
})();
if (typeof module !== 'undefined') module.exports = Fmt;
