'use strict';
/* Every calculation mode other than Calculate. */
(() => {
const A = App, E = Eng, L = Lcd, F = Fmt, N = E.N, cx = E.cx, c = L.c, T = L.TOP, { Menu, Dialog, Msg, Calc, mkRow, MATHPAGE, colFirst, grid, chunk, tk } = A;
const push = o => A.ovl.push(o), num = E.num, zero = () => num(0), BOT = L.H - 1;
const closeTo = o => { const i = A.ovl.indexOf(o); A.ovl.length = i + 1; };
const valRow = v => mkRow(v === null || v === undefined ? [] : E.isC(v) ? F.cplxRow(v, 'dec', { math: false }) : (v.fr && F.exactRow(v, { math: false })) || F.decRow(v.v, false));
const bottom = v => { const r = valRow(v); L.measure(r, 'b'); A.drawResult(r, BOT, r.w > 190 ? 'm' : 'b'); };
const frac = v => { if (E.isN(v)) v.fr = A.S.io === 1 && !!v.ex && E.isRat(v); return v; };

/* ---------- editable cell grid ---------- */
class Cells {
  constructor() { this.r = this.c = 0; this.ed = null; }
  editable() { return true; } typed() { return isT(this.k); } newEd() { return new L.Editor(true); }
  commit() { if (!this.ed) return false; const e = this.ed; if (e.empty) { this.ed = null; return false; } const v = A.evalReal(e.root); this.ed = null; this.set(this.r, this.c, v); return true; }
  move(k) { if (k === 'U' && this.r > 0) this.r--; if (k === 'D' && this.r < this.rows() - 1) this.r++; if (k === 'L' && this.c > 0) this.c--; if (k === 'R' && this.c < this.cols() - 1) this.c++; }
  /** list editors wrap from the empty last row back to the first */
  wrap(k) { const n = this.rows() - 1; if (k === 'D' && this.r >= n) this.r = 0; else if (k === 'U' && this.r <= 0) this.r = n; else return false; return true; }
  goto() { } cancel() { this.ed = null; }
  key(k) {
    if (this.pre && this.pre(k)) return;
    if (A.isTyping(k) || (this.ed && ['DEL', 'INS', 'UNDO', 'L', 'R', 'SL', 'SR'].includes(k)) || ['CONST', 'CONV', 'RECALL'].includes(k)) { if (!this.editable()) return; if (!this.ed) this.ed = this.newEd(); A.edit(this.ed, k); return; }
    if ('UDLR'.includes(k)) { this.commit(); if (!this.wraps || !this.wrap(k)) this.move(k); return; }
    if (k === 'OPTN') { const m = this.optn && this.optn(); if (m) push(m); return; }
    if (k === 'EQ' || k === 'EQ~') { if (this.commit()) this.advance(); else this.enter(); return; }
    if (k === 'AC') { if (this.ed) { this.ed = null; return; } this.ac(); return; } if (k === 'DEL' && this.del) this.del();
  }
  enter() { this.advance(); } get value() { return this.get(this.r, this.c); }
  store(n) { this.commit(); const v = this.value; if (v && E.isN(v)) cx.vars[n] = v; }
  drawBottom() { if (this.ed) this.ed.draw(0, T + 49, L.W, 14, A.blink); else bottom(this.value); }
}
const isT = A.isTyping;
/** column table with row numbers. o: heads, top row, rows shown, text(r,c), cur, rows */
function drawTable(o) {
  const n = o.heads.length; for (let i = 0; i <= n; i++) L.rect(19 + 42 * i, T + 1, 1, 48);
  o.heads.forEach((h, i) => { const w = L.width('s', h); L.text('s', h, 22 + 42 * i + ((36 - w) >> 1), T + 8); });
  for (let i = 0; i < 4; i++) { const r = o.top + i; if (r >= o.rows) break; const y = T + 18 + i * 10; L.textR('s', String(r + 1), 18, y); for (let q = 0; q < n; q++) { const s = o.text(r, q); L.textR('s', s, 59 + 42 * q, y); if (o.cur[0] === r && o.cur[1] === q) L.invert(23 + 42 * q, y - 8, 37, 9); } }
}
const scrollTop = (t, r) => r < t ? r : r > t + 3 ? r - 3 : t;

/* ---------- complex ---------- */
class CCalc extends Calc { optn() { const e = this.wrapEd(); return new Menu([[tk('Argument', 'Arg(', e), tk('Conjugate', 'Conjg(', e), tk('Real Part', 'ReP(', e), tk('Imaginary Part', 'ImP(', e)], [tk('▸r∠θ', '▶r∠θ', e), tk([['▸a+b' + L.II, '']], '▶a+bi', e)], MATHPAGE(e)]); } }
class PCalc extends Calc { optn() { return new Menu([MATHPAGE(this.wrapEd())]); } }

/* ---------- base-n ---------- */
const BN = { 10: 'Dec', 16: 'Hex', 2: 'Bin', 8: 'Oct' };
class BCalc extends Calc {
  constructor() { super(); cx.base = 10; }
  optn() { const e = this.wrapEd(); return new Menu([colFirst([tk('Neg', 'Neg(', e), tk('Not', 'Not(', e), tk('and', 'and', e), tk('or', 'or', e), tk('xor', 'xor', e), tk('xnor', 'xnor', e)], 4, 95), [tk('d', 'bd', e), tk('h', 'bh', e), tk('b', 'bb', e), tk('o', 'bo', e)]]); }
  special(k) { if (k.startsWith('BASE')) { cx.base = +k.slice(4); if (this.st === 'res') this.cur.res.row = null; return true; } if (['SD', 'MIX', 'ENG', 'ENG<', 'FACT', 'CALC', 'SOLVE'].includes(k)) return true; return false; }
  makeRes(v) { return { v: num(E.b32(v)), form: 'dec', eng: null }; }
  lines() { const v = this.cur.res.v; let b = E.intOf(v); if (cx.base === 10) return [b.toString()]; if (b < 0n) b += 4294967296n; if (cx.base === 16) return [b.toString(16).toUpperCase().padStart(8, '0')]; if (cx.base === 8) return [b.toString(8).padStart(11, '0')]; const s = b.toString(2).padStart(32, '0'); return [s.slice(0, 16), s.slice(16)]; }
  draw() {
    L.text('b', '[' + BN[cx.base] + ']', 1, T + 11); if (this.st === 'edit') { A.drawWrap(this.ed, T + 14, 49, A.blink, 'b', true); return; }
    const h = this.cur, l = this.lines(), ed = new L.Editor(true, L.clone(h.row).concat(h.suffix || [])); A.drawWrap(ed, T + 14, l.length > 1 ? 20 : 34, false, 'b');
    l.forEach((s, i) => { const y = BOT - (l.length - 1 - i) * 14; if (cx.base === 2) { let x = 1; for (let g = 0; g < 4; g++) x = L.text('b', s.slice(g * 4, g * 4 + 4), x, y) + 5; } else L.textR('b', s.replace('-', '−'), L.W - 1, y); });
  }
}

/* ---------- matrix ---------- */
function bracket(x, y0, y1, right) { L.rect(x, y0, 2, y1 - y0); L.rect(right ? x - 2 : x, y0, 4, 1); L.rect(right ? x - 2 : x, y1 - 1, 4, 1); }
class MatEdit extends Cells {
  constructor(name, ro) { super(); this.name = name; this.ro = ro; }
  get m() { return cx.mats[this.name].m; } rows() { return this.m.length; } cols() { return this.m[0].length; } get(r, q) { return this.m[r][q]; } set(r, q, v) { this.m[r][q] = v; } editable() { return !this.ro; }
  advance() { if (++this.c >= this.cols()) { this.c = 0; if (++this.r >= this.rows()) this.r = 0; } } ac() { A.ovl.pop(); }
  pre(k) { if (this.ro && ['K:+', 'K:-', 'K:×', 'K:÷', 'K:⁻¹', 'K:²', 'K:³'].includes(k)) { A.ovl = []; A.scr.key('AC'); A.scr.ed.insert('MatAns', k.slice(2)); return true; } if (this.ro && isT(k)) { A.ovl = []; A.scr.key('AC'); A.scr.key(k); return true; } return false; }
  store(n) { this.commit(); if (!'ABCD'.includes(n)) return; cx.mats[n] = { m: this.m.map(r => r.slice()) }; A.ovl = []; push(new MatEdit(n)); } optn() { return A.scr.optn(); }
  draw() { L.text('s', 'Mat' + this.name + '=', 1, T + 8); const R = this.rows(), C = this.cols(), y = T + 10; bracket(15, y, y + R * 10 - 1); bracket(18 + C * 42 + 1, y, y + R * 10 - 1, true); this.m.forEach((row, i) => row.forEach((v, j) => { const xr = 58 + j * 42, yy = y + 9 + i * 10; L.textR('s', F.cell(v, 38), xr, yy - 1); if (i === this.r && j === this.c) L.invert(xr - 36, yy - 9, 37, 9); })); this.drawBottom(); }
}
const MATN = ['A', 'B', 'C', 'D'];
const defMat = () => new Menu([MATN.map(n => ({ l: 'Mat' + n, f: () => push(new Dialog(['Mat' + n, 'Number of Rows?', 'Select 1~4'], 1, 4, r => push(new Dialog(['Mat' + n, 'Number of', 'Columns?', 'Select 1~4'], 1, 4, q => { cx.mats[n] = { m: [...Array(r)].map(() => [...Array(q)].map(zero)) }; A.ovl = []; push(new MatEdit(n)); })))) }))]);
class MCalc extends Calc {
  optn() { const e = { insert: (...t) => { A.ovl = []; A.scr.wrapEd().insert(...t); } }; return new Menu([[{ l: 'Define Matrix', sub: defMat }, { l: 'Edit Matrix', sub: () => new Menu([MATN.map(n => ({ l: 'Mat' + n, f: () => { if (!cx.mats[n]) E.err('Dimension'); A.ovl = []; push(new MatEdit(n)); } }))]) }, { ...tk('MatA', 'MatA', e), y: 2 }, { ...tk('MatB', 'MatB', e), x: 95, y: 2 }, { ...tk('MatC', 'MatC', e), y: 3 }, { ...tk('MatD', 'MatD', e), x: 95, y: 3 }], [tk('MatAns', 'MatAns', e), tk('Determinant', 'Det(', e), tk('Transposition', 'Trn(', e), tk('Identity', 'Identity(', e)], MATHPAGE(e)]); }
}
/* ---------- vector ---------- */
class VctEdit extends Cells {
  constructor(name, ro) { super(); this.name = name; this.ro = ro; }
  get v() { return cx.vcts[this.name].vec; } rows() { return this.v.length; } cols() { return 1; } get(r) { return this.v[r]; } set(r, q, v) { this.v[r] = v; } editable() { return !this.ro; } advance() { this.r = (this.r + 1) % this.rows(); } ac() { A.ovl.pop(); }
  pre(k) { if (this.ro && isT(k)) { A.ovl = []; A.scr.key('AC'); if (['K:+', 'K:-', 'K:×', 'K:÷'].includes(k)) A.scr.ed.insert('VctAns', k.slice(2)); else A.scr.key(k); return true; } return false; }
  store(n) { this.commit(); if (!'ABCD'.includes(n)) return; cx.vcts[n] = { vec: this.v.slice() }; A.ovl = []; push(new VctEdit(n)); } optn() { return A.scr.optn(); }
  draw() { L.text('s', 'Vct' + this.name + '=', 1, T + 8); const R = this.rows(), y = T + 10; bracket(15, y, y + R * 10 - 1); bracket(61, y, y + R * 10 - 1, true); this.v.forEach((v, i) => { const yy = y + 9 + i * 10; L.textR('s', F.cell(v, 38), 58, yy - 1); if (i === this.r) L.invert(22, yy - 9, 37, 9); }); this.drawBottom(); }
}
const defVct = () => new Menu([MATN.map(n => ({ l: 'Vct' + n, f: () => push(new Dialog(['Vct' + n, 'Dimension?', 'Select 2~3'], 2, 3, d => { cx.vcts[n] = { vec: [...Array(d)].map(zero) }; A.ovl = []; push(new VctEdit(n)); })) }))]);
class VCalc extends Calc {
  optn() { const e = { insert: (...t) => { A.ovl = []; A.scr.wrapEd().insert(...t); } }; return new Menu([[{ l: 'Define Vector', sub: defVct }, { l: 'Edit Vector', sub: () => new Menu([MATN.map(n => ({ l: 'Vct' + n, f: () => { if (!cx.vcts[n]) E.err('Dimension'); A.ovl = []; push(new VctEdit(n)); } }))]) }, { ...tk('VctA', 'VctA', e), y: 2 }, { ...tk('VctB', 'VctB', e), x: 95, y: 2 }, { ...tk('VctC', 'VctC', e), y: 3 }, { ...tk('VctD', 'VctD', e), x: 95, y: 3 }], [tk('VctAns', 'VctAns', e), tk('Dot Product', '•', e), tk('Angle', 'Angle(', e), tk('Unit Vector', 'UnitV(', e)], MATHPAGE(e)]); }
}
A.modes.showAns = (calc, v) => { (E.isM(v) ? v.m.flat() : v.vec).forEach(frac); push(E.isM(v) ? new MatEdit('Ans', true) : new VctEdit('Ans', true)); };

/* ---------- value form (Table Range, distribution parameters, fill dialogs) ---------- */
class Form { // fields: [{l:label, get, set(row)}]
  constructor(title, fields, run, o = {}) { Object.assign(this, { title, fields, run, i: 0, ed: null, off: 0, bare: true }, o); }
  goto() { } cancel() { this.ed = null; }
  draw() {
    A.line(0, this.title); if (this.i < this.off) this.off = this.i; if (this.i > this.off + 2) this.off = this.i - 2;
    for (let k = 0; k < 3; k++) { const f = this.fields[this.off + k]; if (!f) break; const y = T + 29 + k * 16, sel = this.off + k === this.i, lx = this.wide ? 1 : 12; L.text('b', f.l, lx, y); const cxx = this.wide ? 67 : 67; let x = L.text('b', ':', cxx, y); if (f.pre) x = L.text('b', f.pre, x, y); const r = f.row(); if (sel && this.ed) this.ed.draw(x, y - 13, L.W - x, 15, A.blink); else { L.measure(r, 'b'); L.setClip(x, 0, L.W - x, L.H); L.paint(r, x, y); L.noClip(); } if (sel) L.invert(0, y - 13, L.W, 15); }
  }
  commit() { if (!this.ed || this.ed.empty) { this.ed = null; return false; } const r = this.ed.root; this.fields[this.i].set(r); this.ed = null; return true; }
  key(k) {
    if (isT(k) || ['CONST', 'CONV', 'RECALL'].includes(k) || (this.ed && ['L', 'R', 'DEL', 'INS', 'UNDO'].includes(k))) { if (!this.ed) this.ed = new L.Editor(true); A.edit(this.ed, k); return; }
    if ((k === 'L' || k === 'R') && this.fields[this.i].raw) { this.ed = new L.Editor(true, L.clone(this.fields[this.i].row())); this.ed.home(); if (k === 'L') this.ed.end(); return; }
    if (k === 'EQ') { if (this.commit()) { if (this.i < this.fields.length - 1) this.i++; } else if (this.i < this.fields.length - 1) this.i++; else this.run(); return; }
    if (k === 'U') { this.commit(); if (this.i > 0) this.i--; } if (k === 'D') { this.commit(); if (this.i < this.fields.length - 1) this.i++; } if (k === 'AC') { if (this.ed) this.ed = null; else if (this.back) this.back(); } if (k === 'OPTN' && this.optn) push(this.optn());
  }
}
const valField = (l, o, k) => ({ l, row: () => valRow(o[k]), set: r => { o[k] = A.evalReal(r); } });

/* ---------- statistics ---------- */
const XB = 'x̄', YB = 'ȳ';
const REG = [['1-Variable'], ['y=a+bx'], [[['y=a+bx+cx', ''], ['2', 'sup']]], ['y=a+b·ln(x)'], ['y=a·e^(bx)'], ['y=a·b^x'], ['y=a·x^b'], ['y=a+b/x']];
class SCalc extends Calc {
  constructor() { super(); this.rt = 0; this.d = []; cx.stat = (n, a) => this.stat(n, a); }
  makeRes(v, row, dec) { return super.makeRes(v, row, dec || row.some(n => /^(st|es|▶t)/.test(n.s || ''))); }
  get two() { return this.rt > 1; } freqChanged() { this.d = []; this.cache = null; }
  setType(t) { if ((t > 1) !== this.two || !this.rt) this.d = []; this.rt = t; this.cache = null; A.ovl = []; push(new StatEdit(this)); }
  typeMenu(first) { return new Menu(chunk(REG.map(([l], i) => ({ l, f: () => this.setType(i + 1) })), 4), first ? {} : {}); }
  sums() {
    if (this.cache) return this.cache; const d = this.d.filter(r => r.f.v !== 0); if (!d.length) E.err('Math'); const S = (f) => d.reduce((s, r) => N.add(s, N.mul(f(r), r.f)), zero()); const m = N.mul, o = {}; const one = num(1);
    for (const r of d) if (r.f.v < 0) E.err('Math'); o.n = S(() => one); o['Σx'] = S(r => r.x); o['Σx²'] = S(r => m(r.x, r.x)); if (this.two) { o['Σy'] = S(r => r.y); o['Σy²'] = S(r => m(r.y, r.y)); o['Σxy'] = S(r => m(r.x, r.y)); o['Σx³'] = S(r => m(r.x, m(r.x, r.x))); o['Σx²y'] = S(r => m(m(r.x, r.x), r.y)); o['Σx⁴'] = S(r => m(m(r.x, r.x), m(r.x, r.x))); }
    return this.cache = o;
  }
  stat(n, a) {
    const s = this.sums(), v = n.endsWith('y') ? 'y' : 'x'; if (s[n]) return s[n]; const d = this.d.filter(r => r.f.v !== 0); const need2 = () => { if (!this.two) E.err('Syntax'); };
    if (n === YB || /y/.test(n) || 'abcr'.includes(n) || /^(x̂|ŷ)/.test(n)) need2();
    const varc = (q, samp) => { const k = N.sub(N.mul(s.n, s['Σ' + q + '²']), N.mul(s['Σ' + q], s['Σ' + q])); if (samp && s.n.v <= 1) E.err('Math'); return N.div(k.v < 0 ? zero() : k, N.mul(s.n, samp ? N.sub(s.n, num(1)) : s.n)); };
    switch (n) { case XB: return N.div(s['Σx'], s.n); case YB: return N.div(s['Σy'], s.n); case 'σ²x': case 'σ²y': return varc(v); case 's²x': case 's²y': return varc(v, 1); case 'σx': case 'σy': return N.sqrt(varc(v)); case 'sx': case 'sy': return N.sqrt(varc(v, 1));
      case 'min(x)': case 'min(y)': case 'max(x)': case 'max(y)': { const q = n[4]; return d.map(r => r[q]).reduce((p, w) => (n[1] === 'i' ? w.v < p.v : w.v > p.v) ? w : p); } case 'Q1': case 'Med': case 'Q3': return this.quart(d, n); }
    if (/^[abcr]$/.test(n)) { const g = this.reg(); if (!g[n]) E.err('Syntax'); return g[n]; }
    const g = this.reg(), t = this.rt, m = N.mul, one = num(1); const X = x => t === 4 ? E.flt(ln(x)) : t === 7 ? E.flt(ln(x)) : t === 8 ? N.div(one, x) : x;
    if (n === 'ŷ') { if (t === 3) return N.add(g.a, N.add(m(g.b, a), m(g.c, m(a, a)))); if (t === 5) return m(g.a, E.flt(Math.exp(g.b.v * a.v))); if (t === 6) return m(g.a, E.flt(Math.pow(g.b.v, a.v))); if (t === 7) return m(g.a, N.pow(a, g.b)); return N.add(g.a, m(g.b, X(a))); }
    if (n === 'x̂1' || n === 'x̂2') { if (t !== 3) E.err('Syntax'); const r = E.quadRoots(g.c, g.b, N.sub(g.a, a)); if (!E.isN(r[0])) E.err('Math'); return r[n === 'x̂1' ? 0 : 1]; }
    if (n === 'x̂') { switch (t) { case 2: return N.div(N.sub(a, g.a), g.b); case 4: return E.flt(Math.exp((a.v - g.a.v) / g.b.v)); case 5: return E.flt(ln(N.div(a, g.a)) / g.b.v); case 6: return E.flt(ln(N.div(a, g.a)) / Math.log(g.b.v)); case 7: return E.flt(Math.pow(a.v / g.a.v, 1 / g.b.v)); case 8: return N.div(g.b, N.sub(a, g.a)); } }
    E.err('Syntax');
  }
  quart(d, w) {
    const s = d.slice().sort((p, q) => p.x.v - q.x.v), tot = s.reduce((k, r) => k + r.f.v, 0); if (!Number.isInteger(tot)) E.err('Math'); const at = k => { let a = 0; for (const r of s) { a += r.f.v; if (k < a) return r.x; } return s[s.length - 1].x; };
    const med = (lo, n) => n % 2 ? at(lo + (n - 1) / 2) : N.div(N.add(at(lo + n / 2 - 1), at(lo + n / 2)), num(2)); if (w === 'Med' || tot === 1) return med(0, tot); const h = Math.floor(tot / 2); return w === 'Q1' ? med(0, h) : med(tot - h, h);
  }
  reg() {
    if (this.sums().reg) return this.cache.reg; const t = this.rt, d = this.d.filter(r => r.f.v !== 0), m = N.mul; let g;
    if (t === 3) { const s = this.cache; const r = E.solveLinear([[s.n, s['Σx'], s['Σx²'], s['Σy']], [s['Σx'], s['Σx²'], s['Σx³'], s['Σxy']], [s['Σx²'], s['Σx³'], s['Σx⁴'], s['Σx²y']]]); if (!Array.isArray(r)) E.err('Math'); g = { a: r[0], b: r[1], c: r[2] }; }
    else {
      const fx = x => t === 4 || t === 7 ? E.flt(ln(x)) : t === 8 ? N.div(num(1), x) : x, fy = y => t >= 5 && t <= 7 ? E.flt(ln(y)) : y; let n = zero(), sx = n, sy = n, sxx = n, syy = n, sxy = n;
      for (const r of d) { const x = fx(r.x), y = fy(r.y), f = r.f; n = N.add(n, f); sx = N.add(sx, m(x, f)); sy = N.add(sy, m(y, f)); sxx = N.add(sxx, m(m(x, x), f)); syy = N.add(syy, m(m(y, y), f)); sxy = N.add(sxy, m(m(x, y), f)); }
      if (t !== 2 && t !== 8 || !sxx.ex || !syy.ex) { // inexact data: centre first, which avoids cancellation
        const w = d.map(r => [fx(r.x).v, fy(r.y).v, r.f.v]), k = w.reduce((q, r) => q + r[2], 0), mx = w.reduce((q, r) => q + r[0] * r[2], 0) / k, my = w.reduce((q, r) => q + r[1] * r[2], 0) / k; let xx = 0, yy = 0, xy = 0;
        for (const [x, y, f] of w) { xx += (x - mx) ** 2 * f; yy += (y - my) ** 2 * f; xy += (x - mx) * (y - my) * f; } if (!(xx > 0)) E.err('Math');
        const b = xy / xx, a = my - b * mx; return this.cache.reg = { a: E.flt(t >= 5 && t <= 7 ? Math.exp(a) : a), b: E.flt(t === 6 ? Math.exp(b) : b), r: yy > 0 ? E.flt(xy / Math.sqrt(xx * yy)) : null };
      }
      const Sxx = N.sub(m(n, sxx), m(sx, sx)), Syy = N.sub(m(n, syy), m(sy, sy)), Sxy = N.sub(m(n, sxy), m(sx, sy)); if (Sxx.v <= 0) E.err('Math'); const b = N.div(Sxy, Sxx), a = N.div(N.sub(sy, m(b, sx)), n); g = { a, b }; if (Syy.v > 0) g.r = N.div(Sxy, N.sqrt(m(Sxx, Syy))); else g.r = null;
    }
    return this.cache.reg = g;
  }
  list1() { return this.two ? [XB, 'Σx', 'Σx²', 'σ²x', 'σx', 's²x', 'sx', 'n', YB, 'Σy', 'Σy²', 'σ²y', 'σy', 's²y', 'sy', 'Σxy', 'Σx³', 'Σx²y', 'Σx⁴', 'min(x)', 'max(x)', 'min(y)', 'max(y)'] : [XB, 'Σx', 'Σx²', 'σ²x', 'σx', 's²x', 'sx', 'n', 'min(x)', 'Q1', 'Med', 'Q3', 'max(x)']; }
  showVars() { this.sums(); push(new StatList(this.list1().map(n => { let v = null; try { v = this.stat(n); } catch (e) { v = null; } return ['st' + n, v]; }))); }
  showReg() { const g = this.reg(); push(new StatList(['a', 'b', ...(this.rt === 3 ? ['c'] : ['r'])].map(n => ['st' + n, g[n]]), REG[this.rt - 1][0])); }
  optn() {
    const e = this.wrapEd(), t = n => tk(L.segs('st' + n), 'st' + n, e), two = this.two; const g2 = (l, r = 4) => new Menu(chunk(l, 8).map(p => colFirst(p, r, 95)));
    const p1 = [{ l: 'Select Type', sub: () => this.typeMenu() }, { l: two ? '2-Variable Calc' : '1-Variable Calc', f: () => this.showVars() }, ...(two ? [{ l: 'Regression Calc', f: () => this.showReg() }] : []), { l: 'Data', f: () => push(new StatEdit(this)) }];
    const p2 = [{ l: 'Summation', sub: () => g2((two ? ['Σx', 'Σx²', 'Σy', 'Σy²', 'Σxy', 'Σx³', 'Σx²y', 'Σx⁴'] : ['Σx', 'Σx²']).map(t)) }, { l: 'Variable', sub: () => g2((two ? [XB, 'σ²x', 'σx', 's²x', 'sx', 'n', YB, 'σ²y', 'σy', 's²y', 'sy'] : [XB, 'σ²x', 'σx', 's²x', 'sx', 'n']).map(t)) }, { l: 'Min/Max', sub: () => g2((two ? ['min(x)', 'max(x)', 'min(y)', 'max(y)'] : ['min(x)', 'Q1', 'Med', 'Q3', 'max(x)']).map(t)) },
      two ? { l: 'Regression', sub: () => g2([...(this.rt === 3 ? ['a', 'b', 'c'] : ['a', 'b', 'r']).map(t), ...(this.rt === 3 ? ['x̂1', 'x̂2', 'ŷ'] : ['x̂', 'ŷ']).map(n => tk(L.segs('es' + n), 'es' + n, e))]) } : { l: 'Norm Dist', sub: () => new Menu([[tk('P(', 'P(', e), tk('Q(', 'Q(', e), tk('R(', 'R(', e), tk('▸t', '▶t', e)]]) }];
    return new Menu([p1, p2, MATHPAGE(e)]);
  }
}
const ln = a => { if (a.v <= 0) E.err('Math'); return Math.log(a.v); };
class StatList {
  constructor(items, title) { Object.assign(this, { items, title, p: 0, bare: true }); }
  draw() { const n = this.title ? 5 : 6; let y = T + 9; if (this.title) { typeof this.title === 'string' ? L.text('m', this.title, 36, y) : L.segDraw(this.title, 'm', 36, y); y += 10; } this.items.slice(this.p, this.p + n).forEach(([l, v], i) => { const yy = y + i * 10; if (this.title) L.segDraw(L.segs(l), 'm', 66, yy); else L.segDraw(L.segs(l), 'm', 36, yy); let x = L.text('m', '=', this.title ? 72 : 78, yy); if (v) { const r = mkRow(F.decRow(v.v, false)); L.measure(r, 'm'); L.paint(r, x, yy); } else L.text('m', 'ERROR', x, yy); }); if (this.items.length > n) { const h = 14, m = this.items.length - n; L.rect(187, T + 1 + Math.round((60 - h) * this.p / m), 4, h); } }
  key(k) { const n = this.title ? 5 : 6; if (k === 'D') this.p = Math.min(Math.max(0, this.items.length - n), this.p + 1); if (k === 'U') this.p = Math.max(0, this.p - 1); if (k === 'AC' || k === 'EQ') { A.ovl.pop(); if (k === 'AC') A.ovl = []; } }
}
class StatEdit extends Cells {
  constructor(s) { super(); this.wraps = true; this.s = s; this.t = 0; }
  heads() { return [['x', 'x'], ...(this.s.two ? [['y', 'y']] : []), ...(A.S.freq ? [['f', 'Freq']] : [])]; } max() { return [160, 80, 53][this.heads().length - 1]; } refresh() { this.c = 0; }
  rows() { return Math.min(this.max(), this.s.d.length + 1); } cols() { return this.heads().length; } col() { return (this.heads()[this.c] || ['x'])[0]; } get(r, q) { const d = this.s.d[r]; return d ? d[this.heads()[q][0]] : null; }
  set(r, q, v) { this.s.cache = null; const k = this.heads()[q][0]; if (!this.s.d[r]) this.s.d[r] = { x: zero(), y: zero(), f: num(1) }; this.s.d[r][k] = v; } advance() { if (this.r < this.rows() - 1) this.r++; } enter() { this.advance(); } ac() { A.ovl = []; } del() { if (this.s.d[this.r]) { this.s.d.splice(this.r, 1); this.s.cache = null; } }
  draw() { const h = this.heads(); this.r = Math.min(this.r, this.rows() - 1); this.t = scrollTop(this.t, this.r); drawTable({ heads: h.map(x => x[1]), top: this.t, rows: this.rows(), cur: [this.r, this.c], text: (r, q) => { const v = this.get(r, q); return v ? F.cell(v, 37) : ''; } }); this.drawBottom(); }
  optn() { const s = this.s, ed = [{ l: 'Insert Row', f: () => { if (s.d.length < this.max()) { s.d.splice(this.r, 0, { x: zero(), y: zero(), f: num(1) }); s.cache = null; } } }, { l: 'Delete All', f: () => { s.d = []; s.cache = null; this.r = 0; } }]; return new Menu([[{ l: 'Select Type', sub: () => s.typeMenu() }, { l: 'Editor', sub: () => new Menu([ed]) }, { l: s.two ? '2-Variable Calc' : '1-Variable Calc', f: () => s.showVars() }, ...(s.two ? [{ l: 'Regression Calc', f: () => s.showReg() }] : [])]]); }
}

/* ---------- table ---------- */
class Table {
  constructor() { this.f = this.mk(); this.g = this.mk(); this.cur = 0; this.R = { s: num(1), e: num(5), d: num(1) }; }
  mk() { return new L.Editor(!A.math()); } ioChanged() { this.f = this.mk(); this.g = this.mk(); this.cur = 0; A.ovl = A.ovl.filter(o => o instanceof Menu); } get ed() { return this.cur ? this.g : this.f; } goto(p) { this.ed.end(); if (p) { this.ed.row = p.row; this.ed.i = Math.min(p.i, p.row.length); } } cancel() { }
  draw() { const e = this.ed; L.measure(e.root, 'b'); const a = e.linear ? 12 : Math.min(e.root.a, 50); const x = L.text('b', (this.cur ? 'g(' : 'f(') + L.X + ')=', 1, T + 1 + a); if (e.linear) e.draw(x, T + 1, L.W - x, 20, A.blink); else e.draw(x, T + 1, L.W - x, 62, A.blink); }
  key(k) {
    if (k === 'OPTN') return push(new Menu([MATHPAGE(this.ed)])); if (k === 'AC') { if (this.ed.empty && this.cur) this.cur = 0; else this.cur ? this.g = this.mk() : this.f = this.mk(); return; }
    if (k === 'EQ') { if (!this.cur) { this.check(this.f); if (A.S.tableG) { this.cur = 1; return; } } else if (!this.g.empty) this.check(this.g); this.ed.end(); push(this.form = new Form('Table Range', [valField('Start', this.R, 's'), valField('End', this.R, 'e'), valField('Step', this.R, 'd')], () => this.gen(), { back: () => { A.ovl.pop(); this.cur = 0; } })); return; }
    if (k === 'U' && !this.ed.vert('u')) { this.cur = 0; return; } A.edit(this.ed, k);
  }
  check(e) { const P = new E.Parser(e.root); if (e.empty) P.bad(); P.expr(); if (P.i < e.root.length) P.bad(); }
  at(e, x) { if (e.empty) return null; const o = cx.vars.x; cx.vars.x = x; try { const v = A.evalRow(e.root); if (!E.isN(v)) E.err('Math'); return frac(E.recognise(v)); } catch (q) { if (q instanceof E.CErr && q.type !== 'Syntax ERROR') return 'ERROR'; throw q; } finally { cx.vars.x = o; } }
  row(x) { return { x, f: this.at(this.f, x), g: A.S.tableG ? this.at(this.g, x) : null }; }
  gen() { const { s, e, d } = this.R, n = d.v === 0 ? NaN : Math.floor((e.v - s.v) / d.v + 1e-9) + 1, max = A.S.tableG ? 30 : 45; if (!(n >= 1 && n <= max)) E.err('Range'); const rows = []; let x = s; for (let i = 0; i < n; i++) { rows.push(this.row(x)); if (i < n - 1) x = N.add(x, d); } cx.vars.x = x; push(new TableView(this, rows, max)); }
}
class TableView extends Cells {
  constructor(t, d, max) { super(); this.wraps = true; this.tb = t; this.d = d; this.max = max; this.t = 0; } cols() { return this.tb.g.empty || !A.S.tableG ? 2 : 3; } rows() { return Math.min(this.max, this.d.length + (this.c === 0 ? 1 : 0)); } get(r, q) { const o = this.d[r]; return o ? o['xfg'[q]] : null; } editable() { return this.c === 0; }
  set(r, q, v) { this.d[r] = this.tb.row(v); } advance() { if (this.r < this.rows() - 1) this.r++; } ac() { A.ovl = []; this.tb.cur = 0; } del() { if (this.c === 0 && this.d[this.r]) this.d.splice(this.r, 1); }
  auto(sg) { if (this.c || !this.r || !this.d[this.r - 1]) return false; this.set(this.r, 0, sg > 0 ? N.add(this.d[this.r - 1].x, this.tb.R.d) : N.sub(this.d[this.r - 1].x, this.tb.R.d)); this.advance(); return true; } pre(k) { if (!this.ed && (k === 'K:+' || k === 'K:-')) return this.auto(k === 'K:+' ? 1 : -1); return false; } enter() { if (!this.auto(1)) this.advance(); }
  draw() { this.r = Math.min(this.r, this.rows() - 1); this.t = scrollTop(this.t, this.r); const X = L.X; drawTable({ heads: [X, 'f(' + X + ')', 'g(' + X + ')'].slice(0, this.cols()), top: this.t, rows: this.rows(), cur: [this.r, this.c], text: (r, q) => { const v = this.get(r, q); return v === 'ERROR' ? v : v ? F.cell(v, 37) : ''; } }); if (!this.ed && this.value === 'ERROR') L.textR('b', 'ERROR', 191, BOT); else this.drawBottom(); }
}

/* ---------- solutions ---------- */
class Solutions { // items: [{t:title rows (small font), l: label segs, v}]
  constructor(items) { this.items = items; this.i = 0; this.dec = A.S.io !== 1; this.sx = 0; } get ind() { return { u: this.i > 0, d: this.i < this.items.length - 1 }; }
  row(it) { const o = { math: A.math(), mixed: A.S.mixed, polar: A.S.polar }; let v = it.v; if (!this.dec && E.isN(v)) v = E.recognise(v); return mkRow(E.isC(v) ? F.cplxRow(v, this.dec ? 'dec' : 'std', o) : F.numRow(v, this.dec ? 'dec' : 'std', o)); }
  draw() { const it = this.items[this.i]; (it.t || []).forEach((s, i) => typeof s === 'string' ? L.text('s', s, 1, T + 8 + i * 9) : L.segDraw(s, 's', 1, T + (i ? 19 : 11))); L.segDraw(it.l, 'b', 1, T + (it.t && it.t.length > 1 ? 34 : 30)); A.drawResult(this.row(it), BOT, 'b', this.sx); }
  key(k) { if (k === 'AC') { A.ovl.pop(); return; } if (k === 'EQ' || k === 'D') { this.sx = 0; if (this.i < this.items.length - 1) this.i++; else if (k === 'EQ') A.ovl.pop(); return; } if (k === 'U' && this.i > 0) { this.i--; this.sx = 0; } if (k === 'SD') { this.dec = !this.dec; this.sx = 0; } const w = L.measure(this.row(this.items[this.i]), 'b').w; if (w > 191 && (k === 'L' || k === 'R')) this.sx = Math.max(0, Math.min(w - 184, this.sx + (k === 'R' ? 22 : -22))); if (k === 'OPTN') { A.ovl.pop(); A.scr.key(k); } }
  store(n) { cx.vars[n] = this.items[this.i].v; } qr() { const it = this.items[this.i]; return it.l.map(x => x[0]).join('') + F.flat(this.row(it)); }
}
const sbar = (l, i) => i === null ? [[l + '=', '']] : [[l, ''], [String(i), 'sub'], ['=', '']];
const POLY = { 2: [['ax', ''], ['2', 'sup'], ['+bx+c', '']], 3: [['ax', ''], ['3', 'sup'], ['+bx', ''], ['2', 'sup'], ['+cx+d', '']], 4: [['ax', ''], ['4', 'sup'], ['+bx', ''], ['3', 'sup'], ['+cx', ''], ['2', 'sup'], ['+dx+e', '']] };
/** coefficients of a polynomial laid out three per line */
function drawPoly(o, n, tail) {
  L.segDraw([...POLY[n], [tail, '']], 's', 1, T + 11); for (let i = 0; i <= n; i++) { const x = 8 + (i % 3) * 61, y = T + 24 + Math.floor(i / 3) * 12, e = n - i, v = o.k[i], sel = i === o.c; const nx = o.k[i + 1]; if (i && i % 3 === 0) L.text('s', v.v < 0 ? '-' : '+', x - 7, y); L.textR('s', F.cell(v, 38, 's', i === 0), x + 38, y); if (sel) L.invert(x + 1, y - 8, 38, 9); let q = x + 39; if (e) q = L.segDraw([['x', ''], ...(e > 1 ? [[String(e), 'sup']] : [])], 's', q, y); if (nx && (i + 1) % 3) L.text('s', nx.v < 0 ? '-' : '+', q, y); if (!e) L.text('s', tail, q + 3, y); } }
class Coef extends Cells { // one row of coefficients
  constructor(n) { super(); this.k = [...Array(n)].map(zero); } rows() { return 1; } cols() { return this.k.length; } get(r, q) { return this.k[q]; } set(r, q, v) { this.k[q] = v; } move(k) { if (k === 'L' && this.c > 0) this.c--; if (k === 'R' && this.c < this.k.length - 1) this.c++; if (k === 'D' && this.c + 3 < this.k.length) this.c += 3; if (k === 'U' && this.c > 2) this.c -= 3; }
  advance() { if (this.c < this.k.length - 1) this.c++; } enter() { if (this.c < this.k.length - 1) this.c++; else this.solve(); } ac() { this.k = this.k.map(zero); this.c = 0; } goto() { }
}
class Blank { constructor(m) { this.m = m; } draw() { this.m().draw(); } get bare() { return true; } key(k) { const m = this.m(); if (k === 'AC') return; A.ovl.push(m); m.key(k); } }
class PolyEq extends Coef {
  constructor(n) { super(n + 1); this.n = n; } optn() { return eqnMenu(); } draw() { drawPoly(this, this.n, '=0'); this.drawBottom(); }
  solve() {
    if (this.k[0].v === 0) E.err('Math'); const n = this.n, all = E.polyRoots(this.k); const t = [[...POLY[n], ['=0', '']]]; let rs = all; if (!A.S.eqCplx) rs = all.filter(E.isN); if (!rs.length) return push(new Msg(['No Real Roots']));
    const it = rs.map((v, i) => ({ t, l: sbar('x', rs.length > 1 ? i + 1 : null), v })); if (n === 2) { const [a, b, d] = this.k, x = N.div(N.neg(b), N.mul(num(2), a)), y = E.polyEval([a, b, d], x); const tt = [a.v > 0 ? 'Local Minimum of' : 'Local Maximum of', [['y=', ''], ...POLY[2]]]; it.push({ t: tt, l: sbar('x', null), v: x }, { t: tt, l: sbar('y', null), v: y }); }
    push(new Solutions(it));
  }
}
class SimulEq extends Cells {
  constructor(n) { super(); this.n = n; this.m = [...Array(n)].map(() => [...Array(n + 1)].map(zero)); } rows() { return this.n; } cols() { return this.n + 1; } get(r, q) { return this.m[r][q]; } set(r, q, v) { this.m[r][q] = v; } optn() { return eqnMenu(); }
  advance() { if (this.c < this.n) this.c++; else if (this.r < this.n - 1) { this.r++; this.c = 0; } } enter() { if (this.c === this.n && this.r === this.n - 1) this.solve(); else this.advance(); } ac() { this.m = this.m.map(r => r.map(zero)); this.r = this.c = 0; }
  solve() { const s = E.solveLinear(this.m); if (s === 'none') return push(new Msg(['No Solution'])); if (s === 'inf') return push(new Msg(['Infinite Sol'])); push(new Solutions(s.map((v, i) => ({ l: sbar('xyzt'[i], null), v: frac(v) })))); }
  draw() {
    const n = this.n, ph = n === 4 ? 11 : 12, lw = 12, x0 = 7, cw = Math.floor((191 - x0 - n * lw) / (n + 1)), h = n * ph; const f = n === 2 ? 'm' : 's'; const y0 = T + 2, ym = y0 + (h >> 1); L.rect(3, y0 + 2, 1, h - 4); L.rect(4, y0 + 1, 2, 1); L.rect(4, y0 + h - 2, 2, 1); L.rect(1, ym, 2, 1); L.px(3, ym, 1);
    this.m.forEach((row, i) => row.forEach((v, j) => { const x = x0 + j * (cw + lw), y = y0 + ph * (i + 1) - 2; const nx = row[j + 1]; L.textR(f, F.cell(v, cw, f, j === 0 || j === n), x + cw, y); if (i === this.r && j === this.c) L.invert(x, y - (f === 'm' ? 10 : 8), cw + 1, f === 'm' ? 11 : 9); if (j < n) { L.text(f, 'xyzt'[j], x + cw + 1, y); L.text(f, j === n - 1 ? '=' : nx.v < 0 ? '-' : '+', x + cw + 6, y); } })); this.drawBottom();
  }
}
const pickN = (title, f) => new Dialog([title, 'Select 2~4'], 2, 4, f, {});
const setEq = o => { A.ovl = []; A.scr = o; };
const eqnMenu = () => new Menu([[{ l: 'Simul Equation', f: () => push(new Dialog(['Simul Equation', 'Number of', 'Unknowns?', 'Select 2~4'], 2, 4, n => setEq(new SimulEq(n)))) }, { l: 'Polynomial', f: () => push(new Dialog(['Polynomial', 'Degree?', 'Select 2~4'], 2, 4, n => setEq(new PolyEq(n)))) }]]);

/* ---------- inequality ---------- */
const OPS = ['>', '<', '≥', '≤'];
class Ineq extends Coef {
  constructor(n, op) { super(n + 1); this.n = n; this.op = op; } optn() { return new Menu([[{ l: 'Polynomial', f: ineqStart }]]); } draw() { drawPoly(this, this.n, OPS[this.op] + '0'); this.drawBottom(); }
  solve() {
    if (this.k[0].v === 0) E.err('Math'); const op = this.op, strict = op < 2, gt = op % 2 === 0, rs = E.polyRoots(this.k).filter(E.isN).sort((a, b) => a.v - b.v); const f = x => this.k.reduce((s, q) => s * x + q.v, 0), ok = v => gt ? v > 0 : v < 0;
    const pts = rs.map(r => r.v), mids = []; for (let i = 0; i <= pts.length; i++) mids.push(pts.length ? i === 0 ? pts[0] - Math.max(1, Math.abs(pts[0])) : i === pts.length ? pts[i - 1] + Math.max(1, Math.abs(pts[i - 1])) : (pts[i - 1] + pts[i]) / 2 : 0); const S = mids.map(x => ok(f(x)));
    const iv = []; let st = null, open = false; for (let i = 0; i < S.length; i++) { if (S[i] && !open) { open = true; st = i ? rs[i - 1] : null; } if (open && (!S[i + 1] || i === S.length - 1 || strict)) { if (!(S[i + 1] && !strict)) { iv.push([st, i < rs.length ? rs[i] : null]); open = false; } } if (!strict && !S[i] && i < rs.length && !S[i + 1]) iv.push([rs[i], rs[i]]); }
    if (!iv.length) return push(new Msg(['No Solution'])); if (iv.length === 1 && !iv[0][0] && !iv[0][1]) return push(new Msg(['All Real Numbers'])); push(new IneqRes(iv, strict ? '<' : '≤'));
  }
}
class IneqRes {
  constructor(iv, s) { this.iv = iv; this.s = s; this.sx = 0; this.dec = A.S.io !== 1; }
  row() { const o = { math: true, mixed: A.S.mixed }, r = []; const vr = v => F.numRow(E.recognise(v), 'std', o); this.iv.forEach(([a, b], i) => { if (i) r.push(c(A.S.comma ? ';' : ',')); if (a && a === b) { r.push(c('sTx'), c('='), ...vr(a)); return; } if (a && b) r.push(...vr(a), c(this.s), c('sTx'), c(this.s), ...vr(b)); else if (a) r.push(...vr(a), c(this.s), c('sTx')); else r.push(c('sTx'), c(this.s), ...vr(b)); }); return mkRow(r); }
  draw() {
    if (!this.dec) { const r = this.row(); L.measure(r, 'b'); this.w = r.w; if (r.w <= 190) L.paint(r, 1, T + 2 + r.a); else { L.paint(r, 1 - this.sx, T + 2 + r.a); const y = T + 2 + r.a - 9; if (this.sx > 0) L.arrow(1, y, 'l', 1); if (r.w - this.sx > 191) L.arrow(L.W - 7, y, 'r', 1); } return; }
    let k = 0; const V = [], nm = v => { V.push(v); return 'abcdef'[k++]; }; const t = this.iv.map(([a, b]) => a && a === b ? 'x=' + nm(a) : a && b ? nm(a) + this.s + 'x' + this.s + nm(b) : a ? nm(a) + this.s + 'x' : 'x' + this.s + nm(b)).join(','); L.text('m', t, 1, T + 10); V.forEach((v, i) => { L.text('m', 'abcdef'[i] + '=', 1, T + 22 + i * 11); const r = mkRow(F.decRow(v.v, false)); L.measure(r, 'm'); L.paint(r, 190 - r.w, T + 22 + i * 11); });
  }
  key(k) { if (k === 'AC' || k === 'EQ') { A.ovl.pop(); return; } if (k === 'SD') this.dec = !this.dec; if (!this.dec && this.w > 190) { if (k === 'R') this.sx = Math.min(this.w - 180, this.sx + 22); if (k === 'L') this.sx = Math.max(0, this.sx - 22); } }
}
L.SEG.sTx = 'x';
const ineqStart = () => push(new Dialog(['Polynomial', 'Degree?', 'Select 2~4'], 2, 4, n => push(new Menu([OPS.map((o, i) => ({ l: [...POLY[n], [o + '0', '']], f: () => setEq(new Ineq(n, i)) }))], { font: n > 3 ? 'm' : 'b' }))));

/* ---------- ratio ---------- */
class Ratio extends Coef {
  constructor(t) { super(3); this.t = t; this.k = this.k.map(() => num(1)); } ac() { this.k = this.k.map(() => num(1)); this.c = 0; } optn() { return ratioMenu(); } move(k) { if (k === 'L' && this.c > 0) this.c--; if (k === 'R' && this.c < 2) this.c++; }
  solve() { const [a, b, d] = this.k; if (this.k.some(v => v.v === 0)) E.err('Math'); const x = this.t ? N.div(N.mul(b, d), a) : N.div(N.mul(a, d), b); push(new Solutions([{ l: sbar('X', null), v: x }])); }
  draw() { const y = T + 20, f = 'm'; const cell = (i, x) => { L.textR(f, F.cell(this.k[i], 38, f), x + 36, y); if (this.c === i) L.invert(x, y - 10, 37, 12); else L.rect(x, y + 1, 37, 1); }; cell(0, 2); L.text(f, ':', 40, y); cell(1, 46); L.text(f, '=', 88, y); if (this.t) { cell(2, 100); L.text(f, ':', 138, y); L.text(f, 'X', 146, y); } else { L.text(f, 'X:', 126, y); cell(2, 140); } this.drawBottom(); }
}
const ratioMenu = () => new Menu([[{ l: 'A:B=X:D', f: () => setEq(new Ratio(0)) }, { l: 'A:B=C:X', f: () => setEq(new Ratio(1)) }]]);

/* ---------- distribution ---------- */
const DN = ['Normal PD', 'Normal CD', 'Inverse Normal', 'Binomial PD', 'Binomial CD', 'Poisson PD', 'Poisson CD'];
const DP = [['x', 'σ', 'μ'], ['Lower', 'Upper', 'σ', 'μ'], ['Area', 'σ', 'μ'], ['x', 'N', 'p'], ['x', 'N', 'p'], ['x', 'λ'], ['x', 'λ']];
const s6 = v => { if (!isFinite(v)) E.err('Math'); return E.flt(v); };
function lnFact(n) { if (n < 171) { let r = 1; for (let i = 2; i <= n; i++) r *= i; return Math.log(r); } const x = n + 1; return (x - 0.5) * Math.log(x) - x + 0.5 * Math.log(2 * Math.PI) + 1 / (12 * x) - 1 / (360 * x ** 3) + 1 / (1260 * x ** 5); }
const binP = (k, n, p) => { if (p === 0) return k === 0 ? 1 : 0; if (p === 1) return k === n ? 1 : 0; if (n <= 1000) { let r = 1; const j = Math.min(k, n - k); for (let i = 1; i <= j; i++) r = r * (n - j + i) / i; const q = r * Math.pow(p, k) * Math.pow(1 - p, n - k); if (isFinite(q) && q > 1e-290) return q; } return Math.exp(lnFact(n) - lnFact(k) - lnFact(n - k) + k * Math.log(p) + (n - k) * Math.log1p(-p)); }, poiP = (k, l) => l === 0 ? (k ? 0 : 1) : Math.exp(k * Math.log(l) - l - lnFact(k));
function distVal(t, P, x) {
  const v = k => P[k].v, need = q => { if (!q) E.err('Math'); };
  if (t < 3) { need(v('σ') > 0); if (t === 0) { const z = (v('x') - v('μ')) / v('σ'); return s6(Math.exp(-z * z / 2) / (v('σ') * Math.sqrt(2 * Math.PI))); } if (t === 1) { const a = (v('Lower') - v('μ')) / v('σ'), b = (v('Upper') - v('μ')) / v('σ'); return s6(a > 0 ? E.normCdf(-a) - E.normCdf(-b) : E.normCdf(b) - E.normCdf(a)); } need(v('Area') > 0 && v('Area') < 1); return s6(E.normInv(v('Area')) * v('σ') + v('μ')); }
  const k = x.v; need(Number.isInteger(k) && k >= 0); if (t < 5) { const n = v('N'), p = v('p'); need(Number.isInteger(n) && n >= 0 && k <= n && n < 1e5 && p >= 0 && p <= 1); if (t === 3) return s6(binP(k, n, p)); if (k === n) return num(1); let s = 0; for (let i = 0; i <= k; i++) s += binP(i, n, p); return s6(Math.min(1, s)); }
  const l = v('λ'); need(l >= 0 && k < 1e5); if (t === 5) return s6(poiP(k, l)); let s = 0; for (let i = 0; i <= k; i++) s += poiP(i, l); return s6(Math.min(1, s));
}
const distMenu = () => new Menu(chunk(DN.map((l, i) => ({ l, f: () => startDist(i) })), 4)); const distOptn = () => new Menu([[{ l: 'Select Type', sub: distMenu }]]);
function startDist(t) { const go = list => { A.ovl = []; A.scr = list ? new DistList(t) : distForm(t); }; if (t < 3) go(false); else { A.ovl = []; push(new Menu([[{ l: 'List', f: () => go(true) }, { l: 'Variable', f: () => go(false) }]])); } }
function distForm(t, list) {
  const P = list ? list.P : {}; DP[t].forEach(n => { if (!P[n]) P[n] = num(['σ', 'N', 'λ'].includes(n) ? 1 : 0); }); const f = DP[t].filter(n => !list || n !== 'x');
  return new Form(DN[t], f.map(n => valField(n, P, n)), () => { if (list) { list.calc(); A.ovl.pop(); return; } const v = distVal(t, P, P.x); cx.preans = cx.ans; cx.ans = v; const s = new Solutions([{ l: t === 2 ? sbar('xInv', null) : sbar(t < 1 || t > 2 ? 'p' : 'p', null), v }]); s.dec = true; push(s); }, { optn: distOptn, back: list ? () => A.ovl.pop() : () => { } });
}
class DistList extends Cells {
  constructor(t) { super(); this.wraps = true; this.t2 = t; this.d = []; this.P = {}; this.res = false; this.t = 0; } rows() { return Math.min(45, this.d.length + 1); } cols() { return 2; } editable() { return this.c === 0; } get(r, q) { const o = this.d[r]; return o ? q ? o.p : o.x : null; }
  set(r, q, v) { this.d.forEach(o => { o.p = null; }); this.res = false; if (this.d[r]) this.d[r].x = v; else this.d.push({ x: v, p: null }); } advance() { if (this.r < this.rows() - 1) this.r++; } enter() { if (this.d.length) push(distForm(this.t2, this)); } ac() { if (this.res) { this.d.forEach(o => { o.p = null; }); this.res = false; } } del() { this.d.splice(this.r, 1); }
  calc() { for (const o of this.d) { try { o.p = distVal(this.t2, this.P, o.x); } catch (e) { o.p = 'ERROR'; } } this.res = true; this.r = 0; } optn() { return new Menu([[{ l: 'Select Type', sub: distMenu }, { l: 'Editor', sub: () => new Menu([[{ l: 'Insert Row', f: () => { this.d.splice(this.r, 0, { x: zero(), p: null }); } }, { l: 'Delete All', f: () => { this.d = []; this.r = 0; } }]]) }]]); }
  draw() { this.r = Math.min(this.r, this.rows() - 1); this.t = scrollTop(this.t, this.r); drawTable({ heads: ['x', 'P'], top: this.t, rows: this.rows(), cur: [this.r, this.c], text: (r, q) => { const v = this.get(r, q); return v === 'ERROR' ? v : v ? F.cell(v, 37) : ''; } }); DN[this.t2].split(' ').forEach((s, i) => L.text('b', s, 105, T + 13 + i * 14)); if (!this.ed && this.value === 'ERROR') L.textR('b', 'ERROR', 191, BOT); else this.drawBottom(); }
}

/* ---------- spreadsheet ---------- */
const COLS = 'ABCDE', CAPACITY = 1700;
function shiftRefs(row, dc, dr) { // relative reference adjustment
  const o = []; for (let i = 0; i < row.length;) { let j = i, ac = false, ar = false; const s = k => row[k] && row[k].t === 'c' ? row[k].s : ''; if (s(j) === '$') { ac = true; j++; } if (/^[A-E]$/.test(s(j))) { const col = COLS.indexOf(s(j)); j++; if (s(j) === '$') { ar = true; j++; } let n = ''; while (E.isDig(s(j)) && n.length < 2) n += s(j++); if (n) { const nc = ac ? col : col + dc, nr = ar ? +n : +n + dr; if (ac) o.push(c('$')); o.push(c(nc >= 0 && nc < 5 ? COLS[nc] : '?')); if (ar) o.push(c('$')); if (nr >= 1 && nr <= 45) o.push(...L.strRow(String(nr))); else o.push(c('?')); i = j; continue; } } o.push(row[i++]); } return o;
}
class Sheet extends Cells {
  constructor() { super(); this.d = {}; this.tr = 0; this.tc = 0; cx.cell = q => this.val(q.c, q.r); cx.range = n => this.range(n); }
  rows() { return 45; } cols() { return 5; } key2(r, q) { return q + ',' + r; } at(r, q) { return this.d[this.key2(r, q)]; } get(r, q) { const o = this.at(r, q); return o ? o.v : null; }
  used() { return Object.values(this.d).reduce((s, o) => s + (o.row ? 11 + L.count(o.row) : 10), 0); }
  put(r, q, o) { const k = this.key2(r, q), old = this.d[k]; if (o) this.d[k] = o; else delete this.d[k]; if (this.used() > CAPACITY) { if (old) this.d[k] = old; else delete this.d[k]; E.err('Memory'); } }
  val(q, r) { const o = this.at(r, q); if (!o) return zero(); if (!o.row) return o.v; if (o.busy) { o.circ = true; E.err('Circular'); } if (this.memo) { if (o.done) { if (!E.isN(o.v)) E.err('Math'); return o.v; } this.compute(o); if (!E.isN(o.v)) E.err(o.circ ? 'Circular' : 'Math'); } else if (!E.isN(o.v)) E.err('Math'); return o.v; }
  compute(o) { o.busy = true; o.circ = false; try { const v = A.evalRow(o.row); if (!E.isN(v)) E.err('Math'); o.v = v; } catch (e) { if (!(e instanceof E.CErr)) throw e; o.v = 'ERROR'; if (e.type === 'Circular ERROR') o.circ = true; } finally { o.busy = false; o.done = true; } }
  recalc() { this.memo = true; try { for (const o of Object.values(this.d)) o.done = false; for (const o of Object.values(this.d)) if (o.row && !o.done) this.compute(o); } finally { this.memo = false; } }
  range(n) { const v = []; for (let q = Math.min(n.a.c, n.b.c); q <= Math.max(n.a.c, n.b.c); q++) for (let r = Math.min(n.a.r, n.b.r); r <= Math.max(n.a.r, n.b.r); r++) if (this.at(r, q)) v.push(this.val(q, r)); if (n.f === 'Sum(') return v.reduce(N.add, zero()); if (!v.length) E.err('Math'); if (n.f === 'Mean(') return N.div(v.reduce(N.add, zero()), num(v.length)); return v.reduce((a, b) => (n.f === 'Min(' ? b.v < a.v : b.v > a.v) ? b : a); }
  enterCell(r, q, row) { // text typed into a cell
    if (row[0] && row[0].s === '=') { const f = row.slice(1); const P = new E.Parser(f); if (!f.length) P.bad(); P.expr(); if (P.i < f.length) P.bad(); if (L.count(f) > 49) E.err('Memory'); const o = { row: f, v: zero() }, old = this.at(r, q); this.put(r, q, o); this.memo = true; try { for (const x of Object.values(this.d)) x.done = false; this.compute(o); } finally { this.memo = false; } if (o.circ) { this.put(r, q, old); this.recalc(); E.err('Circular'); } } else { this.memo = false; this.put(r, q, { v: A.evalReal(row) }); }
    if (A.S.autoCalc) this.recalc();
  }
  commit() { if (!this.ed) return false; if (this.ed.empty) { this.ed = null; return false; } this.enterCell(this.r, this.c, L.clone(this.ed.root)); this.ed = null; return true; }
  store(n) { const v = this.value; if (E.isN(v)) cx.vars[n] = v; }
  advance() { if (this.r < 44) this.r++; } enter() { if (this.paste) { this.doPaste(); return; } this.advance(); } del() { if (this.at(this.r, this.c)) { this.put(this.r, this.c, null); if (A.S.autoCalc) this.recalc(); } } ac() { this.paste = null; }
  pre(k) { if (this.grab) { if ('UDLR'.includes(k)) { this.move(k); return true; } if (k === 'EQ' || k === 'AC') { const g = this.grab, s = COLS[this.c] + (this.r + 1);[this.r, this.c] = g; this.grab = null; if (k === 'EQ') this.ed.insert(...s); return true; } return true; } return false; }
  doPaste() { const p = this.paste, o = this.at(p.r, p.c); if (o) { const row = o.row && (p.cut ? L.clone(o.row) : shiftRefs(L.clone(o.row), this.c - p.c, this.r - p.r)); if (p.cut) this.put(p.r, p.c, null); this.put(this.r, this.c, row ? { row, v: zero() } : { v: o.v }); this.recalc(); } if (p.cut) this.paste = null; }
  fill(formula) {
    const st = { a: mkRow([]), g: mkRow(L.strRow(COLS[this.c] + (this.r + 1) + ':' + COLS[this.c] + (this.r + 1))) }; const back = () => A.ovl.pop();
    const run = () => { const m = /^([A-E])(\d+):([A-E])(\d+)$/.exec(st.g.map(n => n.s).join('')); if (!m || +m[2] < 1 || +m[4] < 1 || +m[2] > 45 || +m[4] > 45) E.err('Range'); if (!st.a.length) E.err('Syntax'); const c0 = Math.min(COLS.indexOf(m[1]), COLS.indexOf(m[3])), c1 = Math.max(COLS.indexOf(m[1]), COLS.indexOf(m[3])), r0 = Math.min(+m[2], +m[4]) - 1, r1 = Math.max(+m[2], +m[4]) - 1; const base = st.a[0].s === '=' ? st.a.slice(1) : st.a; A.ovl.pop(); for (let q = c0; q <= c1; q++) for (let r = r0; r <= r1; r++) { const row = shiftRefs(L.clone(base), q - c0, r - r0); this.enterCell(r, q, formula ? [c('='), ...row] : row); } };
    push(new Form(formula ? 'Fill Formula' : 'Fill Value', [{ l: formula ? 'Form' : 'Value', pre: formula ? '=' : '', raw: 1, row: () => st.a, set: r => { st.a = mkRow(L.clone(r)); } }, { l: 'Range', raw: 1, row: () => st.g, set: r => { st.g = mkRow(L.clone(r)); } }], run, { back, wide: true }));
  }
  optn() {
    if (this.ed) { const e = this.ed; return new Menu([[tk('$', '$', e), { l: 'Grab', f: () => { this.grab = [this.r, this.c]; } }], ['Min', 'Max', 'Mean', 'Sum'].map(s => tk(s, s + '(', e)), MATHPAGE(e)]); }
    const h = this; return new Menu([[{ l: 'Fill Formula', f: () => this.fill(true) }, { l: 'Fill Value', f: () => this.fill(false) }, { l: 'Edit Cell', f: () => { const o = h.at(h.r, h.c); const row = !o ? [] : o.row ? [c('='), ...L.clone(o.row)] : E.isN(o.v) ? A.linForm(o.v) || F.decRow(o.v.v, false).flatMap(n => n.t === 'pow' ? n.a[0] : [n]) : []; h.ed = new L.Editor(true, row); } }, { l: 'Free Space', f: () => push(new Msg(['Free Space', (CAPACITY - this.used()) + ' Bytes'])) }],
      [{ l: 'Cut & Paste', f: () => { if (h.at(h.r, h.c)) h.paste = { cut: true, r: h.r, c: h.c }; } }, { l: 'Copy & Paste', f: () => { if (h.at(h.r, h.c)) h.paste = { cut: false, r: h.r, c: h.c }; } }, { l: 'Delete All', f: () => { h.d = {}; h.r = h.c = 0; } }, { l: 'Recalculate', f: () => h.recalc() }], ['Min', 'Max', 'Mean', 'Sum'].map(s => ({ l: s, f: () => { h.ed = new L.Editor(true); h.ed.insert('=', s + '('); } })), MATHPAGE({ insert: (...t) => { if (!h.ed) h.ed = new L.Editor(true); h.ed.insert(...t); } })]);
  }
  draw() {
    this.tr = scrollTop(this.tr, this.r); if (this.c < this.tc) this.tc = this.c; if (this.c > this.tc + 3) this.tc = this.c - 3; const X0 = 17, CW = 43, y0 = T; L.rect(0, y0, L.W - 2, 9); L.rect(0, y0, X0, 49);
    for (let j = 0; j < 4; j++) { L.inv = 1; L.text('s', COLS[this.tc + j], X0 + j * CW + 19, y0 + 8); L.inv = 0; L.rect(X0 + (j + 1) * CW - 1, y0 + 9, 1, 40); }
    for (let i = 0; i < 4; i++) { const r = this.tr + i, y = y0 + 9 + i * 10; L.rect(X0, y + 9, L.W - 2 - X0, 1); L.inv = 1; L.textR('s', String(r + 1), X0 - 1, y + 8); L.inv = 0; for (let j = 0; j < 4; j++) { const v = this.get(r, this.tc + j), s = v === 'ERROR' ? v : v ? F.cell(v, 38) : ''; L.textR('s', s, X0 + (j + 1) * CW - 3, y + 8); if (r === this.r && this.tc + j === this.c) L.invert(X0 + j * CW, y, CW - 1, 9); } }
    if (this.grab) { L.text('b', 'Set:[=]', 1, BOT); return; } if (this.paste) { L.text('b', 'Paste:[=]', 1, BOT); return; } if (this.ed) { this.ed.draw(0, T + 49, L.W, 14, A.blink); return; } const o = this.at(this.r, this.c); if (!o) return; if (o.row && A.S.showFormula) { const r = mkRow([c('='), ...L.clone(o.row)]); A.drawResult(r, BOT); } else if (o.v === 'ERROR') L.textR('b', 'ERROR', 191, BOT); else bottom(o.v);
  }
}

Object.assign(A.modes, {
  1: () => new PCalc(), 2: () => new CCalc(), 3: () => new BCalc(),
  4: () => { const s = new MCalc(); push(defMat()); return s; }, 5: () => { const s = new VCalc(); push(defVct()); return s; },
  6: () => { const s = new SCalc(); push(Object.assign(s.typeMenu(), { cancel: () => s.setType(1) })); return s; },
  7: () => new Blank(distMenu), 8: () => new Sheet(), 9: () => new Table(), 10: () => new Blank(eqnMenu), 11: () => { ineqStart(); return new Blank(() => new Menu([[{ l: 'Polynomial', f: ineqStart }]])); }, 12: () => new Blank(ratioMenu)
});
A.classes = { Sheet, StatEdit, SCalc, Form, Solutions, Table };
})();
