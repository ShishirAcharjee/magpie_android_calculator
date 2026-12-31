'use strict';
/* LCD: 192 dot wide buffer (9 status rows + 63 matrix rows), bitmap text, natural-textbook layout and the expression editor. */
const Lcd = (() => {
const FD = typeof FONT_DATA !== 'undefined' ? FONT_DATA : require('./fonts.js');
const FONT = {}; for (const f in FD) { FONT[f] = {}; for (const c in FD[f]) { const [w, top, rows] = FD[f][c]; const r = rows ? rows.split(' ').map(h => parseInt(h, 16)) : []; FONT[f][c] = { w, top, r, a: Math.max(0, top), d: Math.max(0, r.length - top) }; } }
const W = 192, H = 72, TOP = 9; // TOP = first dot-matrix row
const CAP = { b: 12, m: 9, s: 7 };
let buf = new Uint8Array(W * H), inv = 0, clip = [0, 0, W, H];
const clear = () => { buf.fill(0); inv = 0; clip = [0, 0, W, H]; };
const px = (x, y, v = 1) => { if (x >= clip[0] && x < clip[2] && y >= clip[1] && y < clip[3]) buf[y * W + x] = inv ? 1 - v : v; };
const rect = (x, y, w, h, v = 1) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(i, j, v); };
const invert = (x, y, w, h) => { for (let j = Math.max(clip[1], y); j < Math.min(clip[3], y + h); j++) for (let i = Math.max(clip[0], x); i < Math.min(clip[2], x + w); i++) buf[j * W + i] ^= 1; };
const setClip = (x, y, w, h) => { clip = [Math.max(0, x), Math.max(0, y), Math.min(W, x + w), Math.min(H, y + h)]; };
const noClip = () => { clip = [0, 0, W, H]; };
const gl = (f, c) => FONT[f][c] || FONT[f]['?'];
function glyph(f, c, x, yb) { const g = gl(f, c); for (let j = 0; j < g.r.length; j++) { let b = g.r[j]; for (let i = 0; b; i++, b >>= 1) if (b & 1) px(x + i, yb - g.top + j); } return g.w; }
const width = (f, s) => { let w = 0; for (const c of s) w += gl(f, c).w; return w; };
/** draws s with its baseline on row yb (first row below the capitals) */
function text(f, s, x, yb) { for (const c of s) x += glyph(f, c, x, yb); return x; }
const textR = (f, s, xr, yb) => text(f, s, xr - width(f, s), yb);
const pic = (rows, x, y) => rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') px(x + i, y + j); });

/* ---------- tokens -> glyph segments [string, sizeShift('' | 'sub' | 'sup')] ---------- */
const X = '𝑥', Y = '𝑦', XB = '\ue100', YB = '\ue101', XH = '\ue102', YH = '\ue103', EE = '\ue104', II = '\ue105';
const SUP = { '²': '2', '³': '3', '⁻¹': '-1', rad: 'r', gra: 'g' };
const SEG = { '-': '−', neg: '-', E: 'ᴇ', pi: 'π', e: EE, i: II, x: X, y: Y, '•': '•', deg: '°', nPr: 'P', nCr: 'C', '▶t': '▸t', bd: 'd', bh: 'h', bb: 'b', bo: 'o', 'd/dx(': 'd/dx(', 'e^(': EE + '^(', 'ˣ√(': [['x', 'sup'], ['√(', '']], '³√(': [['3', 'sup'], ['√(', '']], '√(': '√(', '▶r∠θ': '▸r∠θ', '▶a+bi': '▸a+b' + II,
  'asin(': [['sin', ''], ['-1', 'sup'], ['(', '']], 'acos(': [['cos', ''], ['-1', 'sup'], ['(', '']], 'atan(': [['tan', ''], ['-1', 'sup'], ['(', '']],
  'asinh(': [['sinh', ''], ['-1', 'sup'], ['(', '']], 'acosh(': [['cosh', ''], ['-1', 'sup'], ['(', '']], 'atanh(': [['tanh', ''], ['-1', 'sup'], ['(', '']], '∫(': [['', 'int'], ['(', '']] };
for (const k in SUP) SEG[k] = [[SUP[k], 'sup']];
for (const k of ['m', 'n', 'p', 'f', 'k', 'M', 'G', 'T', 'P', 'E']) SEG['en' + k] = String.fromCharCode(0xE000 + k.charCodeAt(0)); SEG['enµ'] = 'μ';
for (const k of 'ABCDEF') SEG['h' + k] = k;
const STAT = { 'x̄': XB, 'ȳ': YB, 'Σx': 'Σx', 'Σx²': [['Σx', ''], ['2', 'sup']], 'Σy': 'Σy', 'Σy²': [['Σy', ''], ['2', 'sup']], 'Σxy': 'Σxy', 'Σx³': [['Σx', ''], ['3', 'sup']], 'Σx²y': [['Σx', ''], ['2', 'sup'], ['y', '']], 'Σx⁴': [['Σx', ''], ['4', 'sup']],
  'σ²x': [['σ', ''], ['2', 'sup'], ['x', '']], 'σx': 'σx', 's²x': [['s', ''], ['2', 'sup'], ['x', '']], sx: 'sx', 'σ²y': [['σ', ''], ['2', 'sup'], ['y', '']], 'σy': 'σy', 's²y': [['s', ''], ['2', 'sup'], ['y', '']], sy: 'sy', Q1: [['Q', ''], ['1', 'sub']], Q3: [['Q', ''], ['3', 'sub']] };
for (const k in STAT) SEG['st' + k] = STAT[k];
SEG['esx̂'] = XH; SEG['esŷ'] = YH; SEG['esx̂1'] = [[XH, ''], ['1', 'sub']]; SEG['esx̂2'] = [[XH, ''], ['2', 'sub']];
const segCache = {};
function segs(s) {
  if (segCache[s]) return segCache[s]; let r = SEG[s];
  if (r === undefined) r = s.startsWith('st') && s.length > 2 && s !== 'st(' ? s.slice(2) : s.startsWith('ct') ? Lcd.constSeg(+s.slice(2)) : s.startsWith('cv') ? Lcd.convSeg(+s.slice(2)) : s;
  return segCache[s] = typeof r === 'string' ? [[r, '']] : r;
}
const sub = f => f === 'b' ? 'm' : 's';
function segSize(sg, f) { let w = 0, a = CAP[f], d = 0; for (const [t, k] of sg) { if (k === 'int') { w += f === 'b' ? 9 : 6; a += 2; d = 3; continue; } const g = k ? sub(f) : f; for (const c of t) { const q = gl(g, c); w += q.w; const up = k === 'sup' ? CAP[f] - 6 + (f === 'b' ? 0 : 2) : k === 'sub' ? -3 : 0; a = Math.max(a, q.a + up); d = Math.max(d, q.d - up); } } return { w, a, d }; }
function segDraw(sg, f, x, yb) { for (const [t, k] of sg) { if (k === 'int') { intSign(x + 1, yb - CAP[f] - 2, yb + 3); x += f === 'b' ? 9 : 6; continue; } const g = k ? sub(f) : f; const up = k === 'sup' ? CAP[f] - 6 + (f === 'b' ? 0 : 2) : k === 'sub' ? -3 : 0; x = text(g, t, x, yb - up); } return x; }
function intSign(x, y0, y1) { rect(x + 3, y0 + 1, 1, y1 - y0 - 2); rect(x + 4, y0, 2, 1); px(x + 6, y0 + 1); rect(x + 1, y1 - 1, 2, 1); px(x, y1 - 2); }

/* ---------- layout ---------- */
const mid = f => f === 'b' ? 6 : f === 'm' ? 4 : 3; // fraction bar height above the baseline
const EMPTY = { b: { w: 11, a: 12, d: 0 }, m: { w: 6, a: 8, d: 0 }, s: { w: 6, a: 8, d: 0 } };
function measure(row, f) {
  let w = 0, a = CAP[f], d = 0; row.f = f; row.xs = [0];
  if (!row.length) { const e = row.root ? { w: 0, a: CAP[f], d: 0 } : EMPTY[f]; row.w = e.w; row.a = e.a; row.d = e.d; return row; }
  const open = []; let prevA = CAP[f];
  row.forEach((n, i) => {
    const b = n.t === 'c' ? segSize(segs(n.s), f) : tplMeasure(n, f, prevA); n.b = b; n.tall = null; n.lift = n.t === 'c' && SUP[n.s] ? prevA - CAP[f] : 0; b.a += n.lift;
    if (n.t === 'c' && n.s.endsWith('(')) open.push(i);
    else if (n.t === 'c' && n.s === ')') { const o = open.pop(); if (o !== undefined) stretch(row, o, i, f); }
    prevA = n.t === 'pow' || (n.t === 'c' && SUP[n.s]) ? prevA : n.b.a;
  });
  while (open.length) stretch(row, open.pop(), row.length, f);
  for (const n of row) { w += n.b.w; row.xs.push(w); a = Math.max(a, n.b.a); d = Math.max(d, n.b.d); }
  row.w = w; row.a = a; row.d = d; return row;
}
function stretch(row, o, c, f) { let a = 0, d = 0; for (let i = o + 1; i < c; i++) { a = Math.max(a, row[i].b.a); d = Math.max(d, row[i].b.d); } if (d > 3 || a > CAP[f] + 5) { for (const i of [o, c]) if (row[i]) { row[i].tall = [a, d]; row[i].b = { w: row[i].b.w, a: Math.max(a, row[i].b.a), d: Math.max(d, row[i].b.d) }; } } }
function tplMeasure(n, f, prevA) {
  const s = sub(f), A = n.a;
  switch (n.t) {
    case 'frac': case 'mixed': { const k = n.t === 'mixed' ? 1 : 0; if (k) measure(A[0], f); const p = measure(A[k], f), q = measure(A[k + 1], f); const w = Math.max(p.w, q.w) + 3; const m = mid(f); return { w: w + 1 + (k ? A[0].w + 1 : 0), fw: w, a: Math.max(m + 2 + p.a + p.d, k ? A[0].a : 0), d: Math.max(q.a + q.d + 2 - m, k ? A[0].d : 0) }; }
    case 'sqrt': case 'cbrt': case 'root': { const r = measure(A[A.length - 1], f); let iw = 0, ia = 0; if (n.t === 'cbrt') { iw = 5; ia = 7; } if (n.t === 'root') { const k = measure(A[0], s); iw = Math.max(0, k.w - 1); ia = k.a + k.d; } const a = r.a + 2; return { w: r.w + iw + (f === 'b' ? 9 : 7), iw, ia, a: Math.max(a, ia ? ia + 5 : 0), ra: a, d: r.d }; }
    case 'pow': { const e = measure(A[0], s); const up = prevA - (f === 'b' ? 6 : 3); return { w: e.w + 1, a: e.a + up, d: 0, up: up + e.d }; }
    case 'exp': case 'exp10': { const e = measure(A[0], s); const bw = n.t === 'exp' ? gl(f, EE).w : width(f, '10'); const up = CAP[f] - (f === 'b' ? 6 : 3); return { w: bw + e.w + 1, bw, a: e.a + e.d + up, d: 0, up: up + e.d }; }
    case 'logab': { const b = measure(A[0], s), x = measure(A[1], f), lw = width(f, 'log'); const pw = gl(f, '(').w; const dn = f === 'b' ? 5 : 4; return { w: lw + b.w + x.w + pw * 2, lw, pw, a: Math.max(CAP[f], x.a), d: Math.max(x.d, dn + b.d, 2), dn }; }
    case 'abs': { const x = measure(A[0], f); return { w: x.w + 8, a: x.a + 1, d: x.d + 1 }; }
    case 'int': { const x = measure(A[0], f), a = measure(A[1], s), b = measure(A[2], s), lw = Math.max(a.w, b.w) + 1; const up = Math.max(x.a, CAP[f]) - 2, dn = Math.max(x.d, 0) + 3; return { w: 8 + lw + x.w + width(f, 'd' + X), lw, up, dn, a: up + b.a + b.d, d: dn + a.a + a.d - 5 }; }
    case 'diff': { const x = measure(A[0], f), p = measure(A[1], s), pw = gl(f, '(').w, dw = width(f, 'd' + X) + 1; const fa = mid(f) + 2 + CAP[f], fd = CAP[f] + 2 - mid(f); return { w: dw + pw * 2 + x.w + 3 + width(s, X + '=') + p.w, dw, pw, a: Math.max(fa, x.a), d: Math.max(fd, x.d + 2, p.d + 4) }; }
    case 'sum': { const x = measure(A[0], f), a = measure(A[1], s), b = measure(A[2], s), pw = gl(f, '(').w, lo = width(s, X + '=') + a.w, sw = Math.max(lo, b.w, 11); return { w: sw + pw * 2 + x.w + 1, sw, lo, pw, a: Math.max(CAP[f] + 2 + b.a + b.d, x.a), d: Math.max(3 + a.a + a.d, x.d) }; }
  }
}
function paren(ch, x, yb, f, tall) {
  if (!tall) return glyph(f, ch, x, yb);
  const w = gl(f, '(').w, y0 = yb - tall[0], y1 = yb + tall[1], t = f === 'b' ? 2 : 1, L = ch === '('; const cx = L ? x + w - (f === 'b' ? 6 : 4) : x + (f === 'b' ? 3 : 1);
  rect(cx, y0 + 3, t, y1 - y0 - 6); for (let i = 0; i < 3; i++) { const dx = L ? 3 - i : i - 3; rect(cx + dx - (L ? 1 : 0), y0 + i, t, 1); rect(cx + dx - (L ? 1 : 0), y1 - 1 - i, t, 1); } return w;
}
function paint(row, x, yb) {
  const f = row.f; row.x = x; row.yb = yb;
  if (!row.length) { if (!row.root) glyph(f, '▒', x, yb); return; }
  row.forEach((n, i) => {
    const nx = x + row.xs[i];
    if (n.t !== 'c') return tplPaint(n, f, nx, yb);
    if (n.tall) { if (n.s === ')') return paren(')', nx, yb, f, n.tall); const sg = segs(n.s), l = sg.length - 1, t = sg[l][0]; const e = segDraw([...sg.slice(0, l), [t.slice(0, -1), sg[l][1]]], f, nx, yb); return paren('(', e, yb, f, n.tall); }
    segDraw(segs(n.s), f, nx, yb - n.lift);
  });
}
function tplPaint(n, f, x, yb) {
  const A = n.a, b = n.b, s = sub(f), m = mid(f);
  switch (n.t) {
    case 'mixed': case 'frac': { const k = n.t === 'mixed' ? 1 : 0; if (k) { paint(A[0], x, yb); x += A[0].w + 1; } const p = A[k], q = A[k + 1]; rect(x, yb - m - 1, b.fw, 1); paint(p, x + ((b.fw - p.w + 1) >> 1), yb - m - 2 - p.d); paint(q, x + ((b.fw - q.w + 1) >> 1), yb - m + 1 + q.a); break; }
    case 'sqrt': case 'cbrt': case 'root': {
      const r = A[A.length - 1]; if (n.t === 'cbrt') text(s === 'm' ? 's' : 's', '3', x, yb - 5); if (n.t === 'root') paint(A[0], x, yb - 5 - A[0].d);
      x += b.iw; const w = f === 'b' ? 8 : 6, y0 = yb - b.ra, y1 = yb + b.d, h = y1 - y0; px(x, y1 - 5); px(x + 1, y1 - 6); px(x + 1, y1 - 5); rect(x + 2, y1 - 5, 1, 3); rect(x + 3, y1 - 3, 1, 3);
      const vx = x + w - 3; if (f === 'b') { rect(vx - 1, y0 + (h >> 1), 1, h - (h >> 1) - 2); rect(vx, y0, 1, h >> 1); } else rect(vx, y0, 1, h - 2); rect(vx, y0, r.w + 4, 1); paint(r, x + w - 1, yb); break;
    }
    case 'pow': paint(A[0], x, yb - b.up); break;
    case 'exp': case 'exp10': text(f, n.t === 'exp' ? EE : '10', x, yb); paint(A[0], x + b.bw, yb - b.up); break;
    case 'logab': { text(f, 'log', x, yb); paint(A[0], x + b.lw, yb + b.dn); x += b.lw + A[0].w; const t = A[1].d > 3 || A[1].a > CAP[f] + 5 ? [A[1].a, A[1].d] : null; paren('(', x, yb, f, t); paint(A[1], x + b.pw, yb); paren(')', x + b.pw + A[1].w, yb, f, t); break; }
    case 'abs': rect(x + 2, yb - b.a, 1, b.a + b.d); rect(x + b.w - 3, yb - b.a, 1, b.a + b.d); paint(A[0], x + 4, yb); break;
    case 'int': { intSign(x + 1, yb - b.up - 6, yb + b.dn + 2); paint(A[2], x + 9, yb - b.up - A[2].d); paint(A[1], x + 7, yb + b.dn + A[1].a - 5); paint(A[0], x + 8 + b.lw, yb); text(f, 'd' + X, x + 8 + b.lw + A[0].w, yb); break; }
    case 'diff': { const w = b.dw - 1; text(f, 'd', x + (w >> 1) - (f === 'b' ? 5 : 3), yb - m - 2); rect(x, yb - m - 1, w, 1); text(f, 'd' + X, x, yb - m + 1 + CAP[f]); x += b.dw; const t = A[0].d > 3 || A[0].a > CAP[f] + 5 ? [A[0].a, A[0].d] : null; paren('(', x, yb, f, t); paint(A[0], x + b.pw, yb); x += b.pw + A[0].w; paren(')', x, yb, f, t); x += b.pw; rect(x, yb - b.a + 1, 1, b.a + b.d - 1); text(s, X + '=', x + 2, yb + 4); paint(A[1], x + 2 + width(s, X + '='), yb + 4); break; }
    case 'sum': { const c = x + (b.sw >> 1); glyph(f, 'Σ', c - 5, yb); paint(A[2], c - (A[2].w >> 1), yb - CAP[f] - 2 - A[2].d); const lx = c - (b.lo >> 1); text(s, X + '=', lx, yb + 2 + A[1].a); paint(A[1], lx + width(s, X + '='), yb + 2 + A[1].a); x += b.sw; const t = A[0].d > 3 || A[0].a > CAP[f] + 5 ? [A[0].a, A[0].d] : null; paren('(', x, yb, f, t); paint(A[0], x + b.pw, yb); paren(')', x + b.pw + A[0].w, yb, f, t); break; }
  }
}

/* ---------- expression editor ---------- */
const c = s => ({ t: 'c', s }); const mkRow = (...n) => n;
const ARITY = { frac: 2, mixed: 3, sqrt: 1, cbrt: 1, root: 2, pow: 1, exp: 1, exp10: 1, logab: 2, abs: 1, int: 3, diff: 2, sum: 3 };
const VERT = { frac: { d: [1, null], u: [null, 0] }, mixed: { d: [2, 2, null], u: [1, null, 1] }, int: { u: [2, 2, null], d: [1, null, 1] }, sum: { u: [2, 2, null], d: [1, null, 1] }, logab: { d: [null, 0], u: [1, null] }, root: { d: [1, null], u: [null, 0] }, diff: { d: [1, null], u: [null, 0] } };
const LINEAR = { frac: ['⌟'], mixed: ['⌟'], sqrt: ['√('], cbrt: ['³√('], root: ['ˣ√('], pow: ['^('], exp: ['e^('], exp10: ['10^('], logab: null, abs: ['Abs('], int: ['∫('], diff: ['d/dx('], sum: ['Σ('] };
const clone = r => { const o = r.map(n => n.t === 'c' ? { t: 'c', s: n.s } : { t: n.t, a: n.a.map(clone) }); if (r.root) o.root = true; return o; };
const count = r => r.reduce((s, n) => s + (n.t === 'c' ? 1 : 1 + n.a.reduce((q, x) => q + count(x), 0)), 0);
class Editor {
  constructor(linear, row) { this.linear = linear; this.set(row || []); this.max = 99; }
  set(row) { this.root = row; row.root = true; this.row = row; this.i = row.length; this.undo = null; this.ins = false; this.over = false; this.sx = 0; }
  get empty() { return !this.root.length; }
  snap() { const p = this.path(); this.undo = { root: clone(this.root), path: p, i: this.i }; }
  path() { const f = (r, p) => { if (r === this.row) return p; for (let i = 0; i < r.length; i++) if (r[i].t !== 'c') for (let k = 0; k < r[i].a.length; k++) { const q = f(r[i].a[k], [...p, [i, k]]); if (q) return q; } return null; }; return f(this.root, []) || []; }
  goto(path, i) { let r = this.root; for (const [n, k] of path) r = r[n].a[k]; this.row = r; this.i = Math.min(i, r.length); }
  doUndo() { if (!this.undo) return; const u = this.undo; this.snap(); const cur = this.undo; this.root = u.root; this.root.root = true; this.goto(u.path, u.i); this.undo = cur; }
  full(n = 1) { return count(this.root) + n > this.max; }
  insert(...toks) { if (this.full(toks.length)) return; this.snap(); for (const s of toks) { if (this.over && this.linear && this.i < this.row.length) this.row.splice(this.i, 1); this.row.splice(this.i++, 0, c(s)); } this.ins = false; }
  template(t) {
    if (this.linear) { const l = LINEAR[t]; if (l) this.insert(...l); return; }
    if (this.full(ARITY[t] + 1)) return; this.snap(); const n = { t, a: [...Array(ARITY[t])].map(() => []) }; const R = this.row;
    const mainSlot = { root: 1, logab: 1 }[t] || 0;
    if (this.ins && this.i < R.length) { // INS: following value becomes the argument
      let e = this.i + 1; if (R[this.i].t === 'c') { if (/[\d.]/.test(R[this.i].s)) while (e < R.length && R[e].t === 'c' && /^[\d.]$/.test(R[e].s)) e++; else if (R[this.i].s.endsWith('(')) { let dp = 1; while (e < R.length && dp) { const s = R[e].t === 'c' ? R[e].s : ''; if (s.endsWith('(')) dp++; if (s === ')') dp--; e++; } } }
      n.a[mainSlot] = R.splice(this.i, e - this.i, n); this.row = n.a[mainSlot]; this.i = 0; this.ins = false; return;
    }
    if (t === 'frac') { const st = this.operandStart(); if (st < this.i) { n.a[0] = R.splice(st, this.i - st, n); this.row = n.a[1]; this.i = 0; return; } }
    R.splice(this.i, 0, n); this.row = n.a[0]; this.i = 0; this.ins = false;
  }
  operandStart() { let j = this.i, dp = 0; const R = this.row; while (j > 0) { const n = R[j - 1]; const s = n.t === 'c' ? n.s : ''; if (s === ')') dp++; else if (s.endsWith('(')) { if (!dp) break; dp--; } else if (!dp && ['+', '-', '×', '÷', ',', '=', ':', 'neg', 'nPr', 'nCr', '∠', '•', '▶r∠θ', '▶a+bi'].includes(s)) break; j--; } return j; }
  parent() { const p = this.path(); if (!p.length) return null; const [i, k] = p[p.length - 1]; let r = this.root; for (const [n, q] of p.slice(0, -1)) r = r[n].a[q]; return { row: r, i, k, node: r[i] }; }
  left() { this.ins = false; if (this.i > 0) { const n = this.row[this.i - 1]; if (n.t !== 'c') { this.row = n.a[n.a.length - 1]; this.i = this.row.length; } else this.i--; return true; } const p = this.parent(); if (!p) return false; if (p.k > 0) { this.row = p.node.a[p.k - 1]; this.i = this.row.length; } else { this.row = p.row; this.i = p.i; } return true; }
  right() { this.ins = false; if (this.i < this.row.length) { const n = this.row[this.i]; if (n.t !== 'c') { this.row = n.a[0]; this.i = 0; } else this.i++; return true; } const p = this.parent(); if (!p) return false; if (p.k < p.node.a.length - 1) { this.row = p.node.a[p.k + 1]; this.i = 0; } else { this.row = p.row; this.i = p.i + 1; } return true; }
  jump(dir) { const p = this.parent(); if (!p) { this.i = dir > 0 ? this.row.length : 0; return; } this.row = p.row; this.i = p.i + (dir > 0 ? 1 : 0); }
  vert(dir) { // 'u' | 'd'; walks outward until some template has a slot in that direction
    let r = this.row, i = this.i; const sv = [r, i]; for (;;) { const p = this.parent(); if (!p) break; const v = VERT[p.node.t]; const k = v && v[dir][p.k]; if (k !== null && k !== undefined) { this.row = p.node.a[k]; this.i = this.row.length; return true; } this.row = p.row; this.i = p.i; } [this.row, this.i] = sv;
    if (this.linear) return false; const n = this.row[this.i - 1]; if (n && n.t === 'pow' && dir === 'u') { this.row = n.a[0]; this.i = this.row.length; return true; } return false;
  }
  home() { this.row = this.root; this.i = 0; } end() { this.row = this.root; this.i = this.root.length; }
  del() {
    if (this.over && this.linear) { if (this.i < this.row.length) { this.snap(); this.row.splice(this.i, 1); } else if (this.i > 0) { this.snap(); this.row.splice(--this.i, 1); } return; }
    if (this.i > 0) { this.snap(); const n = this.row[this.i - 1]; if (n.t === 'c') this.row.splice(--this.i, 1); else if (count([n]) === 1) this.row.splice(--this.i, 1); else { this.row = n.a[n.a.length - 1]; this.i = this.row.length; if (this.i && this.row[this.i - 1].t === 'c') this.row.splice(--this.i, 1); } return; }
    const p = this.parent(); if (!p) { if (this.row.length) { this.snap(); this.row.splice(0, 1); } return; }
    this.snap(); let at = p.i, flat = []; p.node.a.forEach((r, k) => { if (k === p.k) at = p.i + flat.length; flat = flat.concat(r); }); p.row.splice(p.i, 1, ...flat); this.row = p.row; this.i = at;
  }
  /** draws at top-left (x,y); returns height. blink = cursor visible */
  draw(x, y, w, h, blink, font = 'b', showCur = true) {
    const R = measure(this.root, font); const tot = R.a + R.d; paintOff(this, x, y, w, h);
    let oy = 0; if (tot > h && showCur) { paint(R, 0, R.a); const t = this.row.yb - this.row.a, b2 = this.row.yb + this.row.d; oy = Math.max(0, Math.min(tot - h, b2 > h ? b2 - h + 1 : 0)); if (t < oy) oy = t; }
    const cxr = () => this.row.x + (this.row.length ? this.row.xs[this.i] : 0);
    clip = [clip[0], clip[1], clip[2], clip[3]]; const sv = clip; clip = [0, 0, 0, 0]; paint(R, 0, 0); const cp = cxr(); clip = sv;
    if (showCur) { if (cp - this.sx > w - 4) this.sx = cp - w + 4; if (cp - this.sx < 0) this.sx = cp; if (R.w <= w - 3) this.sx = 0; }
    setClip(x, y, w, h); paint(R, x + 1 - this.sx, y + R.a - oy);
    if (showCur && blink) {
      const r = this.row, cxx = cxr() + (r.length || r.root ? 0 : 1), top = r.yb - Math.max(CAP[r.f], r.length ? 0 : r.a), ht = CAP[r.f] + 1;
      if (this.ins) for (let k = 0; k < 7; k++) rect(cxx, r.yb - 9 + k, 4 - Math.abs(3 - k) + 1, 1);
      else if (this.over && this.linear) rect(cxx + 1, r.yb + 1, 9, 2);
      else if (this.max - count(this.root) <= 10) rect(cxx, top, 8, ht);
      else rect(cxx, top, r.f === 'b' ? 3 : 2, ht);
    }
    noClip(); const base = y + Math.min(h, R.a) - 1;
    if (this.sx > 0 && !showCur) arrow(x, base - 8, 'l', 0); if (R.w - this.sx > w + 1) arrow(x + w - 7, base - 8, 'r', 0);
    return Math.min(tot, h);
  }
}
const paintOff = () => {};
/** small scroll arrow; solid for results, hollow for input */
function arrow(x, y, dir, solid) { rect(x - 1, y - 5, 9, 17, 0); for (let j = 0; j < 7; j++) { const n = (4 - Math.abs(3 - j)) * 2 - 1; for (let i = 0; i < n; i++) if (solid || i === 0 || i >= n - 2) px(dir === 'r' ? x + i : x + 6 - i, y + j); } }
const strRow = s => [...s].map(c);
return { W, H, TOP, CAP, get buf() { return buf; }, clear, px, rect, invert, setClip, noClip, glyph, width, text, textR, pic, measure, paint, segs, segDraw, segSize, SEG, Editor, c, clone, count, arrow, mkRow, strRow, ARITY, constSeg: () => '?', convSeg: () => '?', X, Y, XB, YB, XH, YH, EE, II, sub, get inv() { return inv; }, set inv(v) { inv = v; } };
})();
if (typeof module !== 'undefined') module.exports = Lcd;
