'use strict';
/* Magpie maths engine: exact numbers (rational / surd / pi), complex, matrix, vector,
   token-row parser and evaluator. No DOM access, so it also runs under node for tests. */
const Eng = (() => {
class CErr extends Error { constructor(type, pos) { super(type); this.type = type; this.pos = pos || null; } }
const err = (t, p) => { throw new CErr(t + ' ERROR', p); };

/* ---------- context (set by the UI) ---------- */
const cx = { angle: 'D', mode: 'calc', base: 10, vars: {}, ans: null, preans: null, mats: {}, vcts: {}, stat: null, cell: null, numFmt: null, rand: Math.random, consts: [], convs: [] };
let FAST = false;

/* ---------- exact numbers: {p:0|1 (times pi), t:[[radicand, n, d], ...]} ---------- */
const babs = a => a < 0n ? -a : a;
const gcd = (a, b) => { a = babs(a); b = babs(b); while (b) { [a, b] = [b, a % b]; } return a; };
const BIG = 10n ** 110n;
const q = (n, d) => { if (d < 0n) { n = -n; d = -d; } const g = gcd(n, d) || 1n; return [n / g, d / g]; };
function rat2num(n, d) {
  const a = babs(n); if (a < 9007199254740992n && d < 9007199254740992n) return Number(n) / Number(d);
  // scale so that the quotient keeps 17+ digits
  const shift = Math.max(0, d.toString().length - a.toString().length + 20);
  const s = (a * 10n ** BigInt(shift) / d).toString();
  const v = Number(s + 'e-' + shift); return n < 0n ? -v : v;
}
const exNum = e => { let s = 0; for (const [r, n, d] of e.t) s += rat2num(n, d) * (r === 1 ? 1 : Math.sqrt(r)); return e.p ? s * Math.PI : s; };
function exMake(p, terms) {
  const m = new Map();
  for (const [r, n, d] of terms) { const o = m.get(r); const [a, b] = o ? q(o[0] * d + n * o[1], o[1] * d) : q(n, d); m.set(r, [a, b]); }
  const t = []; for (const [r, [n, d]] of m) if (n !== 0n) { if (babs(n) > BIG || d > BIG) return null; t.push([r, n, d]); }
  if (t.length > 4) return null;
  if (p && t.length && (t.length > 1 || t[0][0] !== 1)) return null;
  t.sort((a, b) => a[0] - b[0]); return { p: t.length ? p : 0, t };
}
const fix15 = v => v === 0 ? 0 : Number(v.toPrecision(15));
function mk(v, ex) {
  if (ex) v = exNum(ex); else if (!FAST) v = fix15(v);
  if (!(Math.abs(v) < 1e100)) err('Math');
  if (Math.abs(v) < 1e-99) { v = 0; if (ex && ex.t.length) ex = null; }
  return { v, ex: ex || (v === 0 && !FAST ? ZX : null) };
}
const ZX = { p: 0, t: [] };
const num = (n, d = 1n) => { const [a, b] = q(BigInt(n), BigInt(d)); return mk(0, { p: 0, t: a === 0n ? [] : [[1, a, b]] }); };
const flt = v => mk(v, null);
/** decimal literal -> exact rational */
function lit(s) {
  const m = /^(-?)(\d*)\.?(\d*)(?:e([+-]?\d+))?$/i.exec(s); let e = parseInt(m[4] || '0', 10) - m[3].length;
  let n = BigInt((m[2] + m[3]) || '0'); if (m[1]) n = -n;
  return e >= 0 ? num(n * 10n ** BigInt(e)) : num(n, 10n ** BigInt(-e));
}
const PI = mk(0, { p: 1, t: [[1, 1n, 1n]] });
const isC = a => a && a.re !== undefined, isM = a => a && a.m !== undefined, isV = a => a && a.vec !== undefined, isN = a => a && a.v !== undefined;
const isRat = a => a.ex && !a.ex.p && (a.ex.t.length === 0 || (a.ex.t.length === 1 && a.ex.t[0][0] === 1));
const ratOf = a => isRat(a) ? (a.ex.t.length ? [a.ex.t[0][1], a.ex.t[0][2]] : [0n, 1n]) : null;
const intOf = a => { const r = ratOf(a); if (r) return r[1] === 1n ? r[0] : null; return Number.isInteger(a.v) && Math.abs(a.v) < 1e15 ? BigInt(a.v) : null; };

/* ---------- real arithmetic ---------- */
const N = {
  neg: a => a.ex ? { v: -a.v || 0, ex: { p: a.ex.p, t: a.ex.t.map(([r, n, d]) => [r, -n, d]) } } : { v: -a.v || 0, ex: null },
  add(a, b) {
    if (!FAST && a.ex && b.ex && (a.ex.p === b.ex.p || !a.ex.t.length || !b.ex.t.length)) {
      const e = exMake(a.ex.t.length ? a.ex.p : b.ex.p, a.ex.t.concat(b.ex.t)); if (e) return mk(0, e);
    }
    let r = a.v + b.v; if (!FAST && Math.abs(r) < 4e-15 * Math.max(Math.abs(a.v), Math.abs(b.v))) r = 0;
    return mk(r);
  },
  sub: (a, b) => N.add(a, N.neg(b)),
  mul(a, b) {
    if (!FAST && a.ex && b.ex && a.ex.p + b.ex.p < 2) {
      const t = []; let ok = true;
      for (const [r1, n1, d1] of a.ex.t) for (const [r2, n2, d2] of b.ex.t) {
        const g = Number(gcd(BigInt(r1), BigInt(r2))); const r = (r1 / g) * (r2 / g); if (r > 1e12) { ok = false; break; }
        t.push([r, n1 * n2 * BigInt(g), d1 * d2]);
      }
      const e = ok && exMake(a.ex.p + b.ex.p, t); if (e) return mk(0, e);
    }
    return mk(a.v * b.v);
  },
  inv(a) {
    if (a.v === 0) err('Math');
    if (!FAST && a.ex && !a.ex.p) {
      const t = a.ex.t;
      if (t.length === 1) { const [r, n, d] = t[0]; const e = exMake(0, [[r, d, n * BigInt(r)]]); if (e) return mk(0, e); }
      if (t.length === 2) {
        const c = { p: 0, t: [t[0], [t[1][0], -t[1][1], t[1][2]]] }; const cn = { v: exNum(c), ex: c }; const den = N.mul(a, cn);
        if (isRat(den) && den.v !== 0) return N.mul(cn, N.inv(den));
      }
    }
    return mk(1 / a.v);
  },
  div(a, b) {
    if (b.v === 0) err('Math');
    if (!FAST && a.ex && b.ex && b.ex.p) {
      const [, n, d] = b.ex.t[0];
      if (a.ex.p) { const e = exMake(0, a.ex.t.map(([r, x, y]) => [r, x * d, y * n])); if (e) return mk(0, e); }
      return mk(a.v / b.v);
    }
    if (!FAST && a.ex && b.ex) { const i = N.inv(b); if (i.ex) { const r = N.mul(a, i); if (r.ex) return r; } }
    return mk(a.v / b.v);
  },
  sqrt(a) {
    if (a.v < 0) err('Math');
    const r = !FAST && ratOf(a);
    if (r) {
      const nd = r[0] * r[1]; const s = bsqrt(nd); if (s * s === nd) return num(s, r[1]);
      if (nd < 1000000000000000n) {
        let m = Number(nd), o = 1; for (let i = 2; i * i <= m && i < 100000; i++) while (m % (i * i) === 0) { m /= i * i; o *= i; }
        if (m < 1e9) return mk(0, exMake(0, [[m, BigInt(o), r[1]]]));
      }
    }
    return mk(Math.sqrt(a.v));
  },
  abs: a => a.v < 0 ? N.neg(a) : a,
  powi(a, n) { // integer power, n is JS integer
    if (n < 0) return N.inv(N.powi(a, -n));
    if (!FAST && a.ex && n <= 400) {
      if (a.ex.p && n > 1) return mk(Math.pow(a.v, n));
      let r = num(1), b = a; let k = n;
      while (k) { if (k & 1) r = N.mul(r, b); k >>= 1; if (k) { if (Math.abs(b.v) >= 1e100) err('Math'); b = powSq(b); } }
      return r;
    }
    return mk(Math.pow(a.v, n));
  },
  pow(a, b) {
    if (a.v === 0) { if (b.v > 0) return num(0); err('Math'); }
    const bi = intOf(b);
    if (bi !== null && babs(bi) < 10000000000n) return N.powi(a, Number(bi));
    const r = smallRat(b);
    if (r) {
      const [p, k] = [Number(r[0]), Number(r[1])];
      if (a.v < 0 && k % 2 === 0) err('Math');
      if (!FAST && a.ex && Math.abs(p) <= 100) { const e = nthRoot(N.powi(N.abs(a), Math.abs(p)), k); if (e) { const s = a.v < 0 && p % 2 ? N.neg(e) : e; return p < 0 ? N.inv(s) : s; } }
      const m = Math.pow(Math.abs(a.v), b.v); return mk(a.v < 0 && p % 2 ? -m : m);
    }
    if (a.v < 0) err('Math');
    return mk(Math.pow(a.v, b.v));
  },
  root(k, a) { // k-th root of a
    if (k.v === 0) err('Math');
    if (intOf(k) === 2n) return N.sqrt(a);
    if (intOf(k) === 3n) { const e = !FAST && a.ex && nthRoot(N.abs(a), 3); return e ? (a.v < 0 ? N.neg(e) : e) : mk(Math.cbrt(a.v)); }
    if (a.v === 0) { if (k.v > 0) return num(0); err('Math'); }
    return N.pow(a, N.inv(k));
  }
};
const powSq = b => { const r = N.mul(b, b); return r; };
function bsqrt(n) { if (n < 2n) return n; let x = BigInt(Math.floor(Math.sqrt(Number(n)))); for (;;) { const y = (x + n / x) >> 1n; if (babs(y - x) <= 1n) { x = y; break; } x = y; } while (x * x > n) x--; while ((x + 1n) * (x + 1n) <= n) x++; return x; }
function smallRat(b) { // rational with a small denominator, exact or recognised
  const r = ratOf(b); if (r) return r[1] < 10000n && babs(r[0]) < 1000000n ? r : null;
  const c = cfrac(b.v, 99, 1e-14); return c ? [BigInt(c[0]), BigInt(c[1])] : null;
}
function nthRoot(a, k) { // exact k-th root of non-negative exact rational, or null
  const r = ratOf(a); if (!r) return null; if (k === 2) { const s = N.sqrt(a); return s.ex ? s : null; }
  const f = n => { const g = BigInt(Math.round(Math.pow(Number(n), 1 / k))); return g ** BigInt(k) === n ? g : null; };
  if (r[0] > 10n ** 60n || r[1] > 10n ** 60n) return null;
  const n = f(r[0]), d = f(r[1]); return n !== null && d !== null ? num(n, d) : null;
}
function cfrac(v, maxD, tol) { // continued fraction [p,q] with |v-p/q| <= tol*|v|
  const neg = v < 0; v = Math.abs(v); let x = v, a = Math.floor(x), p0 = 1, q0 = 0, p1 = a, q1 = 1;
  for (let i = 0; i < 30; i++) {
    if (q1 > maxD) return null;
    if (Math.abs(v - p1 / q1) <= tol * Math.max(v, 1e-30)) return [neg ? -p1 : p1, q1];
    const f = x - a; if (f < 1e-15) return null; x = 1 / f; a = Math.floor(x);
    [p0, p1] = [p1, a * p1 + p0];[q0, q1] = [q1, a * q1 + q0];
  }
  return null;
}
/** try to give an inexact value a fraction, surd or pi form */
function recognise(a) {
  if (a.ex) return a; const v = a.v, T = 4e-14, dl = (p, q2) => String(Math.abs(p)).length + String(q2).length;
  if (v === 0) return num(0); if (Math.abs(v) < 1e-6 || Math.abs(v) > 1e9) return Number.isInteger(v) ? num(BigInt(v)) : a;
  let c = cfrac(v, 99999, T); if (c && dl(...c) <= 8) return num(BigInt(c[0]), BigInt(c[1]));
  c = cfrac(v / Math.PI, 999, T); if (c && dl(...c) <= 5) return mk(0, { p: 1, t: [[1, ...q(BigInt(c[0]), BigInt(c[1]))]] });
  c = cfrac(v * v, 9999, T); if (c && dl(...c) <= 6) { const s = N.sqrt(num(BigInt(c[0]), BigInt(c[1]))); return v < 0 ? N.neg(s) : s; }
  return a;
}

/* ---------- trigonometry ---------- */
const S15 = (() => { const f = (...t) => ({ p: 0, t }); return [ // sin(15k deg), k=0..6
  f(), f([2, -1n, 4n], [6, 1n, 4n]), f([1, 1n, 2n]), f([2, 1n, 2n]), f([3, 1n, 2n]), f([2, 1n, 4n], [6, 1n, 4n]), f([1, 1n, 1n])]; })();
function sin15(k) { k = ((k % 24) + 24) % 24; let s = 1; if (k >= 12) { k -= 12; s = -1; } if (k > 6) k = 12 - k; const e = mk(0, S15[k]); return s < 0 ? N.neg(e) : e; }
const HALF_TURN = { D: 180, R: Math.PI, G: 200 };
function angCheck(a, u) { if (Math.abs(a.v) >= { D: 9e9, R: 157079632.7, G: 1e10 }[u]) err('Math'); }
function mult15(a, u) { // exact angle as multiple of 15deg, or null
  const e = a.ex; if (!e) return null; if (!e.t.length) return 0; if (u === 'R' ? !e.p : e.p) return null; if (e.t.length > 1 || e.t[0][0] !== 1) return null;
  let [, n, d] = e.t[0]; if (u === 'D') d *= 15n; else if (u === 'R') n *= 12n; else { n *= 3n; d *= 50n; }
  return n % d === 0n ? Number((n / d) % 24n) : null;
}
function rad(a, u) { if (u === 'R') return a.v; const h = HALF_TURN[u]; return (a.v % (2 * h)) * Math.PI / h; }
const sin = (a, u = cx.angle) => { angCheck(a, u); const k = mult15(a, u); return k !== null ? sin15(k) : mk(Math.sin(rad(a, u))); };
const cos = (a, u = cx.angle) => { angCheck(a, u); const k = mult15(a, u); return k !== null ? sin15(k + 6) : mk(Math.cos(rad(a, u))); };
const tan = (a, u = cx.angle) => { angCheck(a, u); const k = mult15(a, u); if (k !== null) return N.div(sin15(k), sin15(k + 6)); const r = Math.tan(rad(a, u)); if (!FAST && Math.abs(r) > 1e14) err('Math'); return mk(r); };
function ang15(k, u = cx.angle) { return u === 'D' ? num(15 * k) : u === 'G' ? num(50 * k, 3) : mk(0, exMake(1, [[1, BigInt(k), 12n]])); }
function fromRad(r, tst, u = cx.angle) { // radians -> current unit; snaps when tst(k) says the table matches
  if (!FAST) { const k = Math.round(r * 12 / Math.PI); if (Math.abs(r * 12 / Math.PI - k) < 1e-7 && tst(k)) return ang15(k, u); }
  return mk(u === 'R' ? r : r * HALF_TURN[u] / Math.PI);
}
const near = (a, b) => Math.abs(a - b) <= 2e-15 * Math.max(1, Math.abs(a));
const asin = a => { if (Math.abs(a.v) > 1) err('Math'); return fromRad(Math.asin(a.v), k => near(sin15(k).v, a.v)); };
const acos = a => { if (Math.abs(a.v) > 1) err('Math'); return fromRad(Math.acos(a.v), k => near(sin15(k + 6).v, a.v)); };
const atan = a => fromRad(Math.atan(a.v), k => Math.abs(k) !== 6 && Math.abs(Math.tan(k * Math.PI / 12) - a.v) <= 2e-15 * Math.max(1, Math.abs(a.v)));
function atan2(y, x) { if (x.v === 0 && y.v === 0) return num(0); return fromRad(Math.atan2(y.v, x.v), k => { const m = Math.hypot(x.v, y.v); return near(sin15(k).v, y.v / m) && near(sin15(k + 6).v, x.v / m); }); }
function convAngle(a, from) { // value given in unit `from` -> current unit
  const to = cx.angle; if (from === to) return a;
  const P = { D: num(180), R: PI, G: num(200) }; return N.div(N.mul(a, P[to]), P[from]);
}

/* ---------- complex ---------- */
const cplx = (re, im) => im.v === 0 && (im.ex || Math.abs(im.v) === 0) ? re : { re, im };
const toC = a => isC(a) ? a : { re: a, im: num(0) };
const cabs = a => isC(a) ? N.sqrt(N.add(N.mul(a.re, a.re), N.mul(a.im, a.im))) : N.abs(a);
const carg = a => { a = toC(a); if (a.re.v === 0 && a.im.v === 0) err('Math'); return atan2(a.im, a.re); };
const polar = (r, t) => { if (!isN(r) || !isN(t)) err('Math'); return cplx(N.mul(r, cos(t)), N.mul(r, sin(t))); };

/* ---------- matrix / vector ---------- */
const matMap = (a, f) => ({ m: a.m.map(r => r.map(f)) });
const dim = () => err('Dimension');
function matMul(a, b) { if (a.m[0].length !== b.m.length) dim(); return { m: a.m.map(r => b.m[0].map((_, j) => r.reduce((s, x, k) => N.add(s, N.mul(x, b.m[k][j])), num(0)))) }; }
function rref(M, cols) { // in place; returns [rank, det-factor]
  const R = M.length; let r = 0, det = num(1);
  for (let c = 0; c < cols && r < R; c++) {
    let p = r; for (let i = r; i < R; i++) if (Math.abs(M[i][c].v) > Math.abs(M[p][c].v)) p = i;
    if (Math.abs(M[p][c].v) < 1e-13) continue; // treat rounding residue as zero
    if (p !== r) { [M[p], M[r]] = [M[r], M[p]]; det = N.neg(det); }
    det = N.mul(det, M[r][c]); const iv = M[r][c]; M[r] = M[r].map(x => N.div(x, iv));
    for (let i = 0; i < R; i++) if (i !== r && M[i][c].v !== 0) { const f = M[i][c]; M[i] = M[i].map((x, j) => j < c ? x : N.sub(x, N.mul(f, M[r][j]))); }
    r++;
  }
  return [r, det];
}
function matDet(a) { const n = a.m.length; if (n !== a.m[0].length) dim(); const M = a.m.map(r => r.slice()); const [r, d] = rref(M, n); return r < n ? num(0) : d; }
function matInv(a) { const n = a.m.length; if (n !== a.m[0].length) dim(); const M = a.m.map((r, i) => r.concat(r.map((_, j) => num(i === j ? 1 : 0)))); const [r] = rref(M, n); if (r < n) err('Math'); return { m: M.map(x => x.slice(n)) }; }
const vdot = (a, b) => { if (a.vec.length !== b.vec.length) dim(); return a.vec.reduce((s, x, i) => N.add(s, N.mul(x, b.vec[i])), num(0)); };
const vabs = a => N.sqrt(vdot(a, a));

/* ---------- generic operators ---------- */
function add(a, b, sg = 1) {
  const f = sg > 0 ? N.add : N.sub;
  if (isN(a) && isN(b)) return f(a, b);
  if (isM(a) && isM(b)) { if (a.m.length !== b.m.length || a.m[0].length !== b.m[0].length) dim(); return { m: a.m.map((r, i) => r.map((x, j) => f(x, b.m[i][j]))) }; }
  if (isV(a) && isV(b)) { if (a.vec.length !== b.vec.length) dim(); return { vec: a.vec.map((x, i) => f(x, b.vec[i])) }; }
  if (isM(a) || isM(b) || isV(a) || isV(b)) err('Syntax');
  a = toC(a); b = toC(b); return cplx(f(a.re, b.re), f(a.im, b.im));
}
function mul(a, b) {
  if (isN(a) && isN(b)) return N.mul(a, b);
  if (isM(a) && isM(b)) return matMul(a, b);
  if (isV(a) && isV(b)) { // cross product
    if (a.vec.length !== b.vec.length) dim(); const z = num(0), [p, r, s = z] = a.vec, [u, v, w = z] = b.vec;
    return { vec: [N.sub(N.mul(r, w), N.mul(s, v)), N.sub(N.mul(s, u), N.mul(p, w)), N.sub(N.mul(p, v), N.mul(r, u))] };
  }
  if (isN(b) && !isN(a)) [a, b] = [b, a];
  if (isN(a) && isM(b)) return matMap(b, x => N.mul(a, x));
  if (isN(a) && isV(b)) return { vec: b.vec.map(x => N.mul(a, x)) };
  if (isM(a) || isM(b) || isV(a) || isV(b)) err('Syntax');
  a = toC(a); b = toC(b);
  return cplx(N.sub(N.mul(a.re, b.re), N.mul(a.im, b.im)), N.add(N.mul(a.re, b.im), N.mul(a.im, b.re)));
}
function div(a, b) {
  if (isN(a) && isN(b)) return N.div(a, b);
  if (isN(b)) return mul(a, N.inv(b));
  if (isM(b) || isV(b)) err('Syntax');
  if (isC(b)) { const m = N.add(N.mul(b.re, b.re), N.mul(b.im, b.im)); return mul(mul(a, { re: b.re, im: N.neg(b.im) }), N.inv(m)); }
  err('Syntax');
}
const neg = a => isN(a) ? N.neg(a) : mul(num(-1), a);
function ipow(a, n) {
  if (isM(a)) { if (n === -1) return matInv(a); if (n < 1 || n > 3) err('Syntax'); if (a.m.length !== a.m[0].length) dim(); let r = a; while (--n) r = matMul(r, a); return r; }
  if (isV(a)) err('Syntax');
  if (isC(a)) {
    if (n < 0) return div(num(1), ipow(a, -n)); if (n > 400) { const r = N.powi(cabs(a), n); return polar(r, N.mul(carg(a), num(n))); }
    let r = num(1), b = a; while (n) { if (n & 1) r = mul(r, b); n >>= 1; if (n) b = mul(b, b); } return r;
  }
  return N.powi(a, n);
}
function pow(a, b) {
  if (isC(a)) { const n = isN(b) && intOf(b); if (n === null || n === false || babs(n) >= 10000000000n) err('Math'); return ipow(a, Number(n)); }
  if (!isN(a)) err('Syntax'); if (!isN(b)) err('Math'); return N.pow(a, b);
}
const real = (a, p) => { if (!isN(a)) err(isC(a) ? 'Math' : 'Syntax', p); return a; };

function fact(a) { const n = intOf(a); if (n === null || n < 0n || n > 69n) err('Math'); let r = 1n; for (let i = 2n; i <= n; i++) r *= i; return num(r); }
function nPr(a, b) { const n = intOf(a), r = intOf(b); if (n === null || r === null || r < 0n || r > n || n >= 10000000000n) err('Math'); let x = 1n; for (let i = 0n; i < r; i++) { x *= n - i; if (x > 10n ** 100n) err('Math'); } return num(x); }
function nCr(a, b) { const n = intOf(a); let r = intOf(b); if (n === null || r === null || r < 0n || r > n || n >= 10000000000n) err('Math'); if (r > n - r) r = n - r; let x = 1n; for (let i = 0n; i < r; i++) { x = x * (n - i) / (i + 1n); if (x > 10n ** 100n) err('Math'); } return num(x); }
const ln = a => { if (a.v <= 0) err('Math'); return a.v === 1 ? num(0) : snapInt(Math.log(a.v)); };
const snapInt = v => { if (FAST) return mk(v); const r = Math.round(v); return r !== 0 && Math.abs(v - r) < 3e-15 * Math.max(1, Math.abs(v)) ? num(BigInt(r)) : mk(v); };
const log10 = a => { if (a.v <= 0) err('Math'); return snapInt(Math.log10(a.v)); };
function logb(b, a) { if (b.v <= 0 || b.v === 1 || a.v <= 0) err('Math'); if (a.v === 1) return num(0); return b.v === 10 ? log10(a) : recogniseQ(Math.log(a.v) / Math.log(b.v)); }
function recogniseQ(v) { if (FAST) return mk(v); const c = cfrac(v, 99, 2e-15); return c ? num(BigInt(c[0]), BigInt(c[1])) : mk(v); }
const hyp = {
  'sinh(': x => Math.sinh(x), 'cosh(': x => Math.cosh(x), 'tanh(': x => Math.tanh(x), 'asinh(': x => Math.asinh(x),
  'acosh(': x => x < 1 ? NaN : Math.acosh(x), 'atanh(': x => Math.abs(x) >= 1 ? NaN : Math.atanh(x)
};

/* ---------- normal distribution ---------- */
function erfc(x) { // complementary error function, ~1e-15 relative (series / continued fraction)
  const z = Math.abs(x); let r;
  if (z < 2.5) { let s = z, t = z; for (let n = 1; n < 200; n++) { t *= -z * z / n; const d = t / (2 * n + 1); s += d; if (Math.abs(d) < 1e-17 * Math.abs(s)) break; } r = 1 - 2 / Math.sqrt(Math.PI) * s; }
  else if (z > 27) r = 0; else { let f = 0; for (let k = 120; k > 0; k--) f = k / 2 / (z + f); r = Math.exp(-z * z) / Math.sqrt(Math.PI) / (z + f); }
  return x >= 0 ? r : 2 - r;
}
const normCdf = z => 0.5 * erfc(-z / Math.SQRT2);
function normInv(p) { // Acklam start + Halley refinement
  const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239], b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01],
    c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996, 3.754408661907416];
  let x, t; const T = t2 => (((((c[0] * t2 + c[1]) * t2 + c[2]) * t2 + c[3]) * t2 + c[4]) * t2 + c[5]) / ((((d[0] * t2 + d[1]) * t2 + d[2]) * t2 + d[3]) * t2 + 1);
  if (p < 0.02425) x = T(Math.sqrt(-2 * Math.log(p))); else if (p > 1 - 0.02425) x = -T(Math.sqrt(-2 * Math.log(1 - p)));
  else { t = p - 0.5; const r = t * t; x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * t / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
  for (let i = 0; i < 3; i++) { const e = normCdf(x) - p, u = e * Math.sqrt(2 * Math.PI) * Math.exp(x * x / 2); x -= u / (1 + x * u / 2); }
  return x;
}

/* ---------- numerical calculus ---------- */
function fastly(f) { const o = FAST; FAST = true; try { return f(); } finally { FAST = o; } }
function withX(f) { const o = cx.vars.x; try { return f(v => { cx.vars.x = typeof v === 'number' ? { v, ex: null } : v; }); } finally { cx.vars.x = o; } }
const GX = [0.991455371120812639206854697526329, 0.949107912342758524526189684047851, 0.864864423359769072789712788640926, 0.741531185599394439863864773280788, 0.586087235467691130294144691258730, 0.405845151377397166906606412076961, 0.207784955007898467600689403773245, 0];
const GK = [0.022935322010529224963732008058970, 0.063092092629978553290700663189204, 0.104790010322250183839876322541518, 0.140653259715525918745189590510238, 0.169004726639267902826583426598550, 0.190350578064785409913256402421014, 0.204432940075298892414161999234649, 0.209482141084727828012999174891714];
const GG = [0.129484966168869693270611432679082, 0.279705391489276667901467771423780, 0.381830050505118944950369775488975, 0.417959183673469387755102040816327];
function integrate(f, a, b, tol) {
  if (a === b) return 0; let evals = 0;
  const gk = (l, r) => { const c = (l + r) / 2, h = (r - l) / 2; let k = 0, g = 0; for (let i = 0; i < 8; i++) { const s = i === 7 ? f(c) : f(c - h * GX[i]) + f(c + h * GX[i]); k += GK[i] * s; if (i & 1) g += GG[i >> 1] * s; } evals += 15; return { l, r, v: k * h, e: Math.abs((k - g) * h) }; };
  // x = a + (b-a)(3t^2-2t^3) flattens end-point singularities such as 1/sqrt(x)
  const f0 = f, w0 = b - a; f = t => { const u = 1 - t, x = t < 0.5 ? a + w0 * t * t * (3 - 2 * t) : b - w0 * u * u * (3 - 2 * u); return f0(x) * 6 * t * u * w0; };
  const L = [gk(0, 0.5), gk(0.5, 1)];
  for (;;) {
    let e = 0, v = 0, w = 0; L.forEach((s, i) => { e += s.e; v += s.v; if (s.e > L[w].e) w = i; });
    if (!isFinite(v)) err('Math');
    const good = e <= 1e-13 * Math.abs(v) || e < 1e-15; const s = L[w];
    if (good || evals > 24000 || Math.abs(s.r - s.l) < 1e-14) { if (!good && e > Math.max(tol, tol * Math.abs(v))) throw new CErr('Time Out'); return L.map(x => x.v).sort((x, y) => Math.abs(x) - Math.abs(y)).reduce((x, y) => x + y, 0); }
    const m = (s.l + s.r) / 2; L.splice(w, 1, gk(s.l, m), gk(m, s.r));
  }
}
function derivative(f, x) { // Ridders' extrapolated central difference
  let best = NaN, be = Infinity;
  for (const h0 of [0.1, 0.01, 1e-3]) {
    let h = h0 * Math.max(1, Math.abs(x) * 0.5); const A = []; let ok = true, dead = 0;
    for (let i = 0; i < 12 && ok; i++, h /= 1.6) {
      let d; try { d = (f(x + h) - f(x - h)) / (2 * h); } catch (e) { if (!(e instanceof CErr)) throw e; A.length = 0; if (++dead > 11) ok = false; continue; }
      const row = [d]; const p = A[A.length - 1]; let fac = 2.56;
      if (p) for (let j = 1; j <= p.length; j++, fac *= 2.56) { row[j] = (row[j - 1] * fac - p[j - 1]) / (fac - 1); const e = Math.max(Math.abs(row[j] - row[j - 1]), Math.abs(row[j] - p[j - 1])); if (e < be) { be = e; best = row[j]; } }
      A.push(row);
    }
  }
  if (!isFinite(best)) err('Math');
  if (Math.abs(best) <= 20 * be || Math.abs(best) < 1e-12) return 0;
  for (let d = 8; d < 13; d++) { const r = Number(best.toPrecision(d)); if (Math.abs(r - best) <= Math.max(4 * be, 3e-13 * Math.abs(best))) return r; } // drop noise digits
  return best;
}

/* ---------- parser ----------
   row = array of nodes. {t:'c',s:token} or a template {t:'frac'|'mixed'|'sqrt'|'cbrt'|'root'|'pow'|'logab'|'abs'|'int'|'diff'|'sum', a:[row,...]} */
const FN1 = new Set(['sin(', 'cos(', 'tan(', 'asin(', 'acos(', 'atan(', 'sinh(', 'cosh(', 'tanh(', 'asinh(', 'acosh(', 'atanh(', 'ln(', '√(', '³√(', 'Abs(', 'Rnd(', '10^(', 'e^(', 'Arg(', 'Conjg(', 'ReP(', 'ImP(', 'Det(', 'Trn(', 'Identity(', 'UnitV(', 'Not(', 'Neg(', 'P(', 'Q(', 'R(']);
const FNS = new Set([...FN1, 'log(', 'Pol(', 'Rec(', 'RanInt#(', '∫(', 'd/dx(', 'Σ(', 'Angle(', 'Min(', 'Max(', 'Mean(', 'Sum(', 'GCD(', 'LCM(']);
const VARS = new Set(['A', 'B', 'C', 'D', 'E', 'F', 'M', 'x', 'y']);
const ENG = { m: -3, 'µ': -6, n: -9, p: -12, f: -15, k: 3, M: 6, G: 9, T: 12, P: 15, E: 18 };
const isDig = s => s && s.length === 1 && s >= '0' && s <= '9';
const POST = new Set(['²', '³', '⁻¹', '!', '%', 'deg', 'rad', 'gra', '▶t']);
const BASEP = { bd: 10, bh: 16, bb: 2, bo: 8 };
class Parser {
  constructor(row) { this.r = row; this.i = 0; }
  peek(k = 0) { const n = this.r[this.i + k]; return n ? (n.t === 'c' ? n.s : n.t) : null; }
  pos(i = this.i) { return { row: this.r, i }; }
  bad() { throw new CErr('Syntax ERROR', this.pos(Math.min(this.i, this.r.length))); }
  binL(ops, sub) { let a = sub.call(this); while (ops[this.peek()]) { const p = this.pos(), s = this.peek(); this.i++; const b = sub.call(this); a = { k: 'bin', op: ops[s], a, b, p }; } return a; }
  expr() { return this.binL({ or: 'or', xor: 'xor', xnor: 'xnor' }, this.andE); }
  andE() { return this.binL({ and: 'and' }, this.sum); }
  sum() { return this.binL({ '+': '+', '-': '-' }, this.prod); }
  prod() { return this.binL({ '×': '*', '÷': '/' }, this.dotE); }
  dotE() { return this.binL({ '•': 'dot' }, this.perm); }
  perm() { return this.binL({ nPr: 'P', nCr: 'C', '∠': 'polar' }, this.impl); }
  impl() { let a = this.conv(); while (this.startsPrimary()) { const p = this.pos(); const b = this.conv(true); a = { k: 'bin', op: '*', a, b, p }; } return a; }
  startsPrimary() { const s = this.peek(); if (s === null) return false; return this.r[this.i].t !== 'c' ? this.r[this.i].t !== 'pow' : isDig(s) || s === '.' || s === '(' || FNS.has(s) || VARS.has(s) || ['pi', 'e', 'i', 'Ans', 'PreAns', 'Ran#', '$'].includes(s) || /^(ct|st|Mat|Vct|bx)/.test(s); }
  conv(noNeg) { let a = noNeg ? this.fracL() : this.negE(); for (;;) { const s = this.peek(); if (s && (/^cv/.test(s) || /^es/.test(s))) { a = { k: 'post', op: s, a, p: this.pos() }; this.i++; } else return a; } }
  negE() { const s = this.peek(); if (s === 'neg' || s === '-') { this.i++; return { k: 'neg', a: this.negE() }; } if (s === '+') { this.i++; return this.negE(); } return this.fracL(); }
  fracL() { let a = this.postfix(); if (this.peek() === '⌟') { const p = this.pos(); this.i++; const b = this.postfix(); if (this.peek() === '⌟') { this.i++; const c = this.postfix(); return { k: 'mixed', a: [a, b, c], p }; } return { k: 'bin', op: '/', a, b, p, frac: 1 }; } return a; }
  postfix() {
    let a = this.primary();
    for (;;) {
      const s = this.peek(), p = this.pos();
      if (s === null) return a;
      if (POST.has(s)) { this.i++; a = { k: 'post', op: s, a, p }; }
      else if (s === '°') { this.i++; const parts = [a]; while (parts.length < 3 && (isDig(this.peek()) || this.peek() === '.')) { const sv = this.i; const b = this.number(); if (this.peek() !== '°') { this.i = sv; break; } this.i++; parts.push(b); } a = { k: 'dms', a: parts, p }; }
      else if (/^en/.test(s)) { this.i++; a = { k: 'post', op: s, a, p }; }
      else if (s === 'pow') { const b = this.slot(this.r[this.i], 0); this.i++; a = { k: 'bin', op: '^', a, b, p }; }
      else if (s === '^(') { this.i++; const b = this.args(1)[0]; a = { k: 'bin', op: '^', a, b, p }; }
      else if (s === 'ˣ√(') { this.i++; const b = this.args(1)[0]; a = { k: 'fn', f: 'root', a: [a, b], p }; }
      else return a;
    }
  }
  slot(node, k) { const P = new Parser(node.a[k]); if (!node.a[k].length) throw new CErr('Syntax ERROR', { row: node.a[k], i: 0 }); const e = P.expr(); if (P.i < P.r.length) P.bad(); return e; }
  close() { if (this.peek() === ')') { this.i++; return; } const s = this.peek(); if (s === null || s === '=' || s === ':' || /^▶[ra]/.test(s)) return; this.bad(); }
  args(max) { const a = [this.expr()]; while (a.length < max && this.peek() === ',') { this.i++; a.push(this.expr()); } this.close(); return a; }
  number() {
    const st = this.i; let s = '', dot = 0; const radix = cx.mode === 'base' ? cx.base : 0;
    if (radix) return this.baseNumber(radix);
    for (;;) { const c = this.peek(); if (isDig(c)) s += c; else if (c === '.') { if (dot++) this.bad(); s += '.'; } else break; this.i++; }
    if (this.peek() === 'E') { // the x10^ key
      this.i++; let e = ''; if (this.peek() === 'neg' || this.peek() === '-') { e = '-'; this.i++; } else if (this.peek() === '+') this.i++;
      let n = 0; while (isDig(this.peek())) { e += this.peek(); this.i++; n++; } if (!n || n > 2) this.bad(); return { k: 'num', v: this.lit(s + 'e' + e, st), dec: dot };
    }
    return { k: 'num', v: this.lit(s, st), dec: dot };
  }
  lit(s, st) { try { return lit(s); } catch (e) { throw new CErr('Math ERROR', this.pos(st)); } }
  baseNumber(radix) {
    let s = ''; const st = this.i; for (;;) { const c = this.peek(); const d = c && /^h[A-F]$/.test(c) ? c[1] : isDig(c) ? c : null; if (d === null) break; if (parseInt(d, 16) >= radix) this.bad(); s += d; this.i++; }
    if (!s) this.bad(); let v = 0n; for (const c of s) v = v * BigInt(radix) + BigInt(parseInt(c, 16));
    if (v > (radix === 10 ? 2147483648n : 4294967295n)) throw new CErr('Math ERROR', this.pos(st));
    if (radix !== 10 && v >= 2147483648n) v -= 4294967296n; return { k: 'num', v: num(v) };
  }
  cellRef() { // [$]A[$]12
    const st = this.i; let ac = 0, ar = 0; if (this.peek() === '$') { ac = 1; this.i++; } const c = this.peek(); if (!/^[A-E]$/.test(c || '')) { this.i = st; return null; } this.i++;
    if (this.peek() === '$') { ar = 1; this.i++; } let s = ''; while (isDig(this.peek()) && s.length < 2) { s += this.peek(); this.i++; } if (!s) { this.i = st; return null; }
    const row = +s; if (row < 1 || row > 45) this.bad(); return { c: 'ABCDE'.indexOf(c), r: row - 1, ac, ar };
  }
  primary() {
    const n = this.r[this.i], p = this.pos(); if (!n) this.bad();
    if (n.t !== 'c') {
      if (n.t === 'pow') this.bad();
      const a = n.a.map((_, k) => this.slot(n, k)); this.i++;
      if (n.t === 'frac') return { k: 'bin', op: '/', a: a[0], b: a[1], p, frac: 1 };
      if (n.t === 'mixed') return { k: 'mixed', a, p };
      return { k: 'fn', f: n.t, a, p };
    }
    const s = n.s;
    if (cx.mode === 'base') { if (BASEP[s]) { this.i++; return this.baseNumber(BASEP[s]); } if (isDig(s) || /^h[A-F]$/.test(s)) return this.baseNumber(cx.base); if (s === '.') this.bad(); }
    if (isDig(s) || (s === '.' && isDig(this.peek(1)))) return this.number();
    if (cx.mode === 'sheet' && (s === '$' || /^[A-E]$/.test(s))) { const c = this.cellRef(); if (c) return { k: 'cell', c, p }; if (s === '$') this.bad(); }
    if (s === '(') { this.i++; const e = this.expr(); this.close(); return { k: 'par', a: e }; }
    if (['Min(', 'Max(', 'Mean(', 'Sum('].includes(s)) { this.i++; const a = this.cellRef(); if (!a || this.peek() !== ':') this.bad(); this.i++; const b = this.cellRef(); if (!b) this.bad(); this.close(); return { k: 'range', f: s, a, b, p }; }
    if (FNS.has(s)) {
      this.i++; const mx = { 'log(': 2, 'Pol(': 2, 'Rec(': 2, 'RanInt#(': 2, '∫(': 4, 'd/dx(': 3, 'Σ(': 3, 'Angle(': 2, 'GCD(': 2, 'LCM(': 2 }[s] || 1, mn = { 'log(': 1, 'd/dx(': 2, '∫(': 3 }[s] || mx;
      const a = this.args(mx); if (a.length < mn) this.bad(); return { k: 'fn', f: s, a, p };
    }
    if (VARS.has(s) || ['Ans', 'PreAns', 'pi', 'e', 'i', 'Ran#'].includes(s) || /^(ct|st|Mat|Vct)/.test(s)) { this.i++; return { k: 'var', n: s, p }; }
    this.bad();
  }
  statement() { const st = this.i; const a = this.expr(); if (this.peek() === '=') { this.i++; const b = this.expr(); return { k: 'eq', a, b, st, end: this.i }; } let out = null; const s = this.peek(); if (s === '▶r∠θ' || s === '▶a+bi') { this.i++; out = s === '▶r∠θ' ? 'polar' : 'rect'; } return { k: 'st', a, out, st, end: this.i }; }
  program() { const r = []; if (!this.r.length) this.bad(); for (;;) { r.push(this.statement()); if (this.peek() === ':') { this.i++; continue; } if (this.i < this.r.length) this.bad(); return r; } }
}

/* ---------- evaluator ---------- */
function at(p, f) { try { return f(); } catch (e) { if (e instanceof RangeError) e = new CErr('Math ERROR'); if (e instanceof CErr && !e.pos) e.pos = p; throw e; } }
const b32 = a => { const v = isRat(a) ? (r => r[0] / r[1])(ratOf(a)) : BigInt(Math.trunc(a.v)); if (v < -2147483648n || v > 2147483647n) err('Math'); return v; };
function binop(op, a, b) {
  if (cx.mode === 'base') {
    a = b32(a); b = b32(b); let r;
    switch (op) {
      case '+': r = a + b; break; case '-': r = a - b; break; case '*': r = a * b; break;
      case '/': if (b === 0n) err('Math'); r = a / b; break;
      default: { const x = Number(a) | 0, y = Number(b) | 0; r = BigInt(op === 'and' ? x & y : op === 'or' ? x | y : op === 'xor' ? x ^ y : ~(x ^ y)); }
    }
    const z = num(r); b32(z); return z;
  }
  switch (op) {
    case '+': return add(a, b); case '-': return add(a, b, -1); case '*': return mul(a, b); case '/': return div(a, b); case '^': return pow(a, b);
    case 'P': return nPr(real(a), real(b)); case 'C': return nCr(real(a), real(b)); case 'polar': return polar(a, b);
    case 'dot': if (!isV(a) || !isV(b)) err('Syntax'); return vdot(a, b);
  }
  err('Syntax');
}
function getVar(n) {
  if (VARS.has(n)) return cx.vars[n] || num(0);
  if (n === 'Ans') { return cx.ans || num(0); } if (n === 'PreAns') return cx.preans || num(0);
  if (n === 'pi') return PI; if (n === 'e') return flt(Math.E); if (n === 'i') return { re: num(0), im: num(1) };
  if (n === 'Ran#') return num(Math.floor(cx.rand() * 1000), 1000);
  if (n.startsWith('ct')) return lit(cx.consts[+n.slice(2)].v);
  if (n.startsWith('st')) return cx.stat(n.slice(2));
  if (n.startsWith('Mat')) return cx.mats[n.slice(3)] || dim(); if (n.startsWith('Vct')) return cx.vcts[n.slice(3)] || dim();
  err('Syntax');
}
function ev(n) {
  switch (n.k) {
    case 'num': return n.v; case 'par': return ev(n.a); case 'var': return at(n.p, () => getVar(n.n)); case 'neg': { const a = ev(n.a); if (cx.mode === 'base') return binop('-', num(0), a); return neg(a); }
    case 'bin': { const a = ev(n.a), b = ev(n.b); return at(n.p, () => binop(n.op, a, b)); }
    case 'mixed': { const [a, b, c] = n.a.map(ev); return at(n.p, () => { [a, b, c].forEach(x => real(x)); const f = N.div(b, c); return a.v < 0 ? N.sub(a, f) : N.add(a, f); }); }
    case 'dms': { const v = n.a.map(ev); return at(n.p, () => { let r = real(v[0]); const s = r.v < 0 ? -1 : 1; for (let i = 1; i < v.length; i++) r = N.add(r, N.div(real(v[i]), num(s * (i === 1 ? 60 : 3600)))); return r; }); }
    case 'cell': return at(n.p, () => cx.cell(n.c)); case 'range': return at(n.p, () => cx.range(n));
    case 'post': { const a = ev(n.a); return at(n.p, () => post(n.op, a)); }
    case 'fn': return fn(n);
  }
  err('Syntax');
}
function post(op, a) {
  switch (op) {
    case '²': return ipow(a, 2); case '³': return ipow(a, 3); case '⁻¹': if (isN(a)) return N.inv(a); return ipow(a, -1);
    case '!': return fact(real(a)); case '%': return div(a, num(100));
    case 'deg': return convAngle(real(a), 'D'); case 'rad': return convAngle(real(a), 'R'); case 'gra': return convAngle(real(a), 'G');
    case '▶t': return N.div(N.sub(real(a), cx.stat('x̄')), cx.stat('σx'));
  }
  if (op.startsWith('en')) { const e = ENG[op.slice(2)]; return mul(a, e > 0 ? num(10n ** BigInt(e)) : num(1, 10n ** BigInt(-e))); }
  if (op.startsWith('cv')) { const c = cx.convs[+op.slice(2)]; real(a); return c.f ? c.f(a) : N.mul(a, c.k); }
  if (op.startsWith('es')) return cx.stat(op.slice(2), real(a));
  err('Syntax');
}
const cmap = (a, f, p) => { if (isM(a)) return matMap(a, f); return f(real(a, p)); };
function fn(n) {
  const f = n.f, A = n.a;
  if (f === 'int' || f === '∫(') {
    const a = ev(A[1]), b = ev(A[2]), t = A[3] ? ev(A[3]).v : 1e-5;
    return at(n.p, () => { real(a); real(b); const r = fastly(() => withX(set => integrate(v => { set(v); return real(ev(A[0])).v; }, a.v, b.v, t))); return FAST ? mk(r) : recognise(mk(Math.abs(r) < 1e-14 ? 0 : r)); });
  }
  if (f === 'diff' || f === 'd/dx(') { const a = ev(A[1]); return at(n.p, () => { real(a); const r = fastly(() => withX(set => { set(a); real(ev(A[0])); return derivative(v => { set(v); return real(ev(A[0])).v; }, a.v); })); return FAST ? mk(r) : recognise(mk(r)); }); }
  if (f === 'sum' || f === 'Σ(') {
    const a = ev(A[1]), b = ev(A[2]); return at(n.p, () => {
      const lo = intOf(real(a)), hi = intOf(real(b)); if (lo === null || hi === null || lo > hi) err('Argument'); const cnt = hi - lo + 1n; if (cnt > 3000000n) throw new CErr('Time Out');
      if (cnt <= 1000n) return withX(set => { let s = num(0); for (let i = lo; i <= hi; i++) { set(num(i)); s = add(s, ev(A[0])); } return s; });
      return mk(fastly(() => withX(set => { let s = 0, c = 0; for (let i = Number(lo), e = Number(hi); i <= e; i++) { set(i); const y = real(ev(A[0])).v - c, t = s + y; c = t - s - y; s = t; } return s; })));
    });
  }
  const a = A.map(ev), x = a[0], y = a[1];
  return at(n.p, () => {
    if (hyp[f]) return snapInt(chk(hyp[f](real(x).v)));
    switch (f) {
      case 'sin(': return sin(real(x)); case 'cos(': return cos(real(x)); case 'tan(': return tan(real(x));
      case 'asin(': return asin(real(x)); case 'acos(': return acos(real(x)); case 'atan(': return atan(real(x));
      case 'ln(': return ln(real(x)); case 'log(': return y ? logb(real(x), real(y)) : log10(real(x)); case 'logab': return logb(real(x), real(y));
      case 'e^(': return x.v === 0 ? num(1) : mk(Math.exp(real(x).v)); case '10^(': return N.pow(num(10), real(x));
      case 'exp': return x.v === 0 ? num(1) : mk(Math.exp(real(x).v)); case 'exp10': return N.pow(num(10), real(x));
      case 'sqrt': case '√(': if (cx.mode === 'cplx' && isN(x) && x.v < 0) return { re: num(0), im: N.sqrt(N.neg(x)) }; return N.sqrt(real(x));
      case 'cbrt': case '³√(': return N.root(num(3), real(x)); case 'root': return N.root(real(x), real(y));
      case 'abs': case 'Abs(': if (isM(x)) return matMap(x, N.abs); if (isV(x)) return vabs(x); return cabs(x);
      case 'Arg(': return carg(x); case 'Conjg(': return isC(x) ? { re: x.re, im: N.neg(x.im) } : real(x); case 'ReP(': return toC(x).re; case 'ImP(': return toC(x).im;
      case 'Rnd(': return lit(cx.numFmt(real(x).v));
      case 'Pol(': { real(x); real(y); const r = N.sqrt(N.add(N.mul(x, x), N.mul(y, y))), t = atan2(y, x); return { pair: ['r', 'θ'], a: r, b: t }; }
      case 'Rec(': { if (real(x).v < 0) err('Math'); return { pair: ['x', 'y'], a: N.mul(x, cos(real(y))), b: N.mul(x, sin(y)) }; }
      case 'RanInt#(': { const l = intOf(real(x)), h = intOf(real(y)); if (l === null || h === null || l >= h || h - l >= 10000000000n) err('Argument'); return num(l + BigInt(Math.floor(cx.rand() * (Number(h - l) + 1)))); }
      case 'Det(': if (!isM(x)) err('Syntax'); return matDet(x); case 'Trn(': if (!isM(x)) err('Syntax'); return { m: x.m[0].map((_, j) => x.m.map(r => r[j])) };
      case 'Identity(': { const k = Number(intOf(real(x)) ?? 0n); if (k < 1 || k > 4) err('Dimension'); return { m: [...Array(k)].map((_, i) => [...Array(k)].map((__, j) => num(i === j ? 1 : 0))) }; }
      case 'UnitV(': { if (!isV(x)) err('Syntax'); const l = vabs(x); return { vec: x.vec.map(v => N.div(v, l)) }; }
      case 'Angle(': { if (!isV(x) || !isV(y)) err('Syntax'); const d = N.div(vdot(x, y), N.mul(vabs(x), vabs(y))); return acos(Math.abs(d.v) > 1 ? num(Math.sign(d.v)) : d); }
      case 'Not(': return num(BigInt(~Number(b32(x)))); case 'Neg(': return binop('-', num(0), x);
      case 'P(': return mk(sig5(normCdf(real(x).v))); case 'Q(': return mk(sig5(Math.abs(normCdf(real(x).v) - 0.5))); case 'R(': return mk(sig5(normCdf(-real(x).v)));
      case 'GCD(': case 'LCM(': { const l = intOf(real(x)), h = intOf(real(y)); if (l === null || h === null) err('Math'); const g = gcd(l, h); return num(f === 'GCD(' ? g : g ? babs(l * h) / g : 0n); }
    }
    err('Syntax');
  });
}
const sig5 = v => Math.round(v * 1e5) / 1e5;
const chk = v => { if (Number.isNaN(v)) err('Math'); return v; };

/* ---------- equation solving ---------- */
function solveLinear(M) { // augmented rows; returns array | 'none' | 'inf'
  const n = M.length, R = M.map(r => r.slice()); const [rk] = rref(R, n);
  if (rk < n) return R.slice(rk).some(r => Math.abs(r[n].v) > 1e-13) ? 'none' : 'inf'; return R.map(r => r[n]);
}
function polyEval(c, z) { let r = num(0); for (const k of c) r = add(mul(r, z), k); return r; }
function quadRoots(a, b, c) { // [x1 (larger), x2]
  const d = N.sub(N.mul(b, b), N.mul(num(4), N.mul(a, c))), a2 = N.mul(num(2), a), nb = N.neg(b);
  if (d.v === 0) return [N.div(nb, a2), N.div(nb, a2)];
  if (d.v > 0) {
    const s = N.sqrt(d); if (!s.ex || !nb.ex) { const t = b.v >= 0 ? -b.v - s.v : -b.v + s.v, r = [t / (2 * a.v), 2 * c.v / t].sort((p, q2) => q2 - p); return r.map(flt); }
    const r = [N.div(N.add(nb, s), a2), N.div(N.sub(nb, s), a2)]; return a.v > 0 ? r : r.reverse();
  }
  const s = N.sqrt(N.neg(d)), re = N.div(nb, a2), im = N.abs(N.div(s, a2)); return [{ re, im }, { re, im: N.neg(im) }];
}
function numRoots(c) { // Durand-Kerner + Newton polish on doubles; c = real coeffs, high order first
  const n = c.length - 1, a = c.map(x => x / c[0]); const ev2 = z => a.reduce(([r, i], k) => [r * z[0] - i * z[1] + k, r * z[1] + i * z[0]], [0, 0]);
  const R = 1 + Math.max(...a.slice(1).map(Math.abs)); let z = a.slice(1).map((_, k) => { const t = 2 * Math.PI * k / n + 0.4; return [R * 0.5 * Math.cos(t), R * 0.5 * Math.sin(t)]; });
  const cd = (p, q2) => { const m = q2[0] * q2[0] + q2[1] * q2[1]; return [(p[0] * q2[0] + p[1] * q2[1]) / m, (p[1] * q2[0] - p[0] * q2[1]) / m]; };
  for (let it = 0; it < 500; it++) { let ch = 0; z = z.map((zi, i) => { let d = [1, 0]; z.forEach((zj, j) => { if (i !== j) { const e = [zi[0] - zj[0], zi[1] - zj[1]]; d = [d[0] * e[0] - d[1] * e[1], d[0] * e[1] + d[1] * e[0]]; } }); if (d[0] === 0 && d[1] === 0) d = [1e-30, 0]; const s = cd(ev2(zi), d); ch = Math.max(ch, Math.hypot(...s) / Math.max(1e-300, Math.hypot(...zi))); return [zi[0] - s[0], zi[1] - s[1]]; }); if (ch < 1e-16) break; }
  return z;
}
function polyRoots(c) { // c: N[] high->low, c[0]!=0; exact when possible. Returns real roots first (descending), then complex pairs
  c = c.slice(); const out = [];
  while (c.length > 3) { // peel off rational roots
    if (!c.every(isRat)) break; let L = 1n; c.forEach(x => { const d = ratOf(x)[1]; L = L / gcd(L, d) * d; }); const I = c.map(x => ratOf(x)[0] * (L / ratOf(x)[1]));
    let hit = null; const lead = babs(I[0]);
    if (I[I.length - 1] === 0n) hit = num(0);
    else for (const [r, i] of numRoots(I.map(Number))) { if (Math.abs(i) > 1e-3 * Math.max(1, Math.abs(r))) continue; for (let d = 1n; d <= lead && d <= 2000n && !hit; d++) if (lead % d === 0n) { const p = BigInt(Math.round(r * Number(d))); if (Math.abs(Number(p) / Number(d) - r) > 1e-2 * Math.max(1, Math.abs(r))) continue; let s = 0n, m = 1n; for (const k of I) { s = s * p + k * m; m *= d; } if (s === 0n) hit = num(p, d); } if (hit) break; }
    if (!hit) break; out.push(hit); const nx = [c[0]]; for (let i = 1; i < c.length - 1; i++) nx.push(N.add(c[i], N.mul(hit, nx[i - 1]))); c = nx;
  }
  if (c.length === 2) out.push(N.div(N.neg(c[1]), c[0]));
  else if (c.length === 3) out.push(...quadRoots(...c));
  else if (c.length === 5 && c[1].v === 0 && c[3].v === 0) { // biquadratic
    for (const w of quadRoots(c[0], c[2], c[4])) { if (isN(w)) { if (w.v >= 0) { const s = N.sqrt(w); out.push(s, N.neg(s)); } else { const s = N.sqrt(N.neg(w)); out.push({ re: num(0), im: s }, { re: num(0), im: N.neg(s) }); } } else { const m = Math.hypot(w.re.v, w.im.v), r = Math.sqrt((m + w.re.v) / 2), i = Math.sign(w.im.v) * Math.sqrt((m - w.re.v) / 2); out.push({ re: flt(r), im: flt(i) }, { re: flt(-r), im: flt(-i) }); } }
  } else if (c.length > 3) {
    const f = c.map(x => x.v), z = numRoots(f), scale = Math.max(...z.map(w => Math.hypot(...w)), 1e-300);
    for (const [r, i] of z) {
      if (Math.abs(i) < 1e-6 * scale) { let x = r; for (let k = 0; k < 6; k++) { let p = 0, dp = 0; for (const a of f) { dp = dp * x + p; p = p * x + a; } if (!dp) break; const s = p / dp; if (Math.abs(s) > 1e-3 * scale) break; x -= s; } out.push(Math.abs(x) < 1e-14 * scale ? num(0) : flt(x)); }
      else out.push({ re: Math.abs(r) < 1e-14 * scale ? num(0) : flt(r), im: flt(i) });
    }
  }
  const re = out.filter(isN).sort((a, b) => b.v - a.v), im = out.filter(isC).sort((a, b) => Math.abs(b.re.v - a.re.v) > 1e-9 ? b.re.v - a.re.v : Math.abs(Math.abs(b.im.v) - Math.abs(a.im.v)) > 1e-9 ? Math.abs(b.im.v) - Math.abs(a.im.v) : b.im.v - a.im.v);
  const un = []; for (const r of re) if (!un.length || Math.abs(un[un.length - 1].v - r.v) > 1e-9 * Math.max(1, Math.abs(r.v))) un.push(r); return un.concat(im);
}
function solveNewton(ast, name, x0) { // returns {x, d} or null
  const old = cx.vars[name]; const f = x => { cx.vars[name] = { v: x, ex: null }; const a = real(ev(ast.a)).v; return ast.k === 'eq' ? a - real(ev(ast.b)).v : a; };
  const F = x => { try { const r = fastly(() => f(x)); return isFinite(r) ? r : NaN; } catch (e) { if (e instanceof CErr) { if (e.type === 'Syntax ERROR') throw e; return NaN; } throw e; } };
  const newton = s => {
    let x = s, fx = F(x); if (Number.isNaN(fx)) return null;
    for (let i = 0; i < 100; i++) {
      if (fx === 0) return x; const h = 1e-6 * Math.max(1e-3, Math.abs(x)); let d = (F(x + h) - F(x - h)) / (2 * h); if (Number.isNaN(d)) d = (F(x + h) - fx) / h; if (!d || Number.isNaN(d)) return null;
      let s2 = fx / d, nx, nf, k = 0; do { nx = x - s2; nf = F(nx); s2 /= 2; } while ((Number.isNaN(nf) || Math.abs(nf) > Math.abs(fx) * 1.0000001) && ++k < 40);
      if (k >= 40) return Math.abs(fx) < 1e-11 * Math.max(1, Math.abs(d * x)) ? x : null;
      const done = Math.abs(nx - x) <= 1e-15 * Math.max(Math.abs(nx), 1e-3); x = nx; fx = nf; if (done) return Math.abs(fx) <= 1e-10 * Math.max(1, Math.abs(d * x)) ? x : null;
    }
    return Math.abs(fx) < 1e-9 ? x : null;
  };
  try {
    for (const s of [x0, x0 + 0.1, x0 - 0.1, x0 + 1, x0 - 1, x0 + 5, x0 - 5, -x0, x0 * 10, x0 / 10, 1, -1, 10, -10, 100, -100, 0.01, 1000]) { let r = newton(s); if (r !== null) { for (const d of [12, 13, 14]) { const c = Number(r.toPrecision(d)); if (Math.abs(F(c)) <= Math.abs(F(r))) { r = c; break; } } if (Math.abs(r) < 1e-13 && F(0) === 0) r = 0; const d = F(r); return { x: r, d: Math.abs(d) < 1e-12 ? 0 : d }; } }
    return null;
  } finally { cx.vars[name] = old; }
}
function varsIn(row, out = []) { for (const n of row) { if (n.t === 'c') { if (VARS.has(n.s) && !out.includes(n.s)) out.push(n.s); } else if (['int', 'diff', 'sum'].includes(n.t)) { varsIn(n.a[0].filter(k => k.t !== 'c' || k.s !== 'x'), out); n.a.slice(1).forEach(r => varsIn(r, out)); } else n.a.forEach(r => varsIn(r, out)); } return out; }
function factorise(n) { // [[prime,exp],...,['(rest)',1]] as on the calculator
  let m = n; const f = []; const push = (p, e) => f.push([p, e]);
  for (let p = 2; p < 1000 && p * p <= m; p += p === 2 ? 1 : 2) { let e = 0; while (m % p === 0) { m /= p; e++; } if (e) push(p, e); }
  if (m > 1) { const prime = m < 1018081; push(prime ? m : '(' + m + ')', 1); } return f.length ? f : [[n, 1]];
}
return { CErr, err, cx, N, N_gcd: gcd, num, flt, lit, PI, mk, isN, isC, isM, isV, isRat, ratOf, intOf, exMake, exNum, recognise, cfrac, add, mul, div, neg, pow, cabs, carg, cplx, toC, sin, cos, matDet, matInv, Parser, ev, VARS, ENG, normCdf, normInv, solveLinear, polyRoots, quadRoots, polyEval, solveNewton, varsIn, factorise, nCr, isDig, fix15, b32 };
})();
if (typeof module !== 'undefined') module.exports = Eng;
