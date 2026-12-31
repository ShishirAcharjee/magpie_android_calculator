'use strict';
/* Calculator state machine. App.press(keyId) in, App.draw() renders to the Lcd buffer. */
const App = (() => {
const E = Eng, L = Lcd, F = Fmt, N = E.N, cx = E.cx, c = L.c, T = L.TOP;
const DEFAULTS = () => ({ io: 1, angle: 'D', fmt: { t: 'norm', n: 1 }, engSym: false, mixed: false, polar: false, freq: false, autoCalc: true, showFormula: true, eqCplx: true, tableG: true, comma: false, sep: false, small: false, qr: 11 });
const A = { S: DEFAULTS(), contrast: 5, mode: 1, scr: null, ovl: [], shift: false, alpha: false, sto: false, off: false, blink: true, hooks: {}, modes: {} };
const math = () => A.S.io <= 2;
const bind = () => { F.bind(A.S); cx.angle = A.S.angle; cx.numFmt = F.rounded; };
Data.install(E, L); bind();

/* ---------- keys ---------- */
const KEYS = { // id: [plain, shift, alpha]
  up: ['U'], down: ['D'], left: ['L', 'SL'], right: ['R', 'SR'], menu: ['MENU', 'SETUP'], on: ['ON', 'ON', 'ON'], optn: ['OPTN', 'QR'], calc: ['CALC', 'SOLVE', 'K:='], integ: ['T:int', 'T:diff', 'K::'], x: ['K:x', 'T:sum'],
  frac: ['T:frac', 'T:mixed'], sqrt: ['T:sqrt', 'T:cbrt'], sq: ['K:²', 'K:³'], pow: ['T:pow', 'T:root'], log: ['T:logab', 'T:exp10'], ln: ['K:ln(', 'T:exp'],
  neg: ['K:neg', 'K:log(', 'K:A'], dms: ['K:°', 'FACT', 'K:B'], inv: ['K:⁻¹', 'K:!', 'K:C'], sin: ['K:sin(', 'K:asin(', 'K:D'], cos: ['K:cos(', 'K:acos(', 'K:E'], tan: ['K:tan(', 'K:atan(', 'K:F'],
  sto: ['STO', 'RECALL'], eng: ['ENG', 'ENG<'], lp: ['K:(', 'T:abs'], rp: ['K:)', 'K:,', 'K:x'], sd: ['SD', 'MIX', 'K:y'], mplus: ['M+', 'M-', 'K:M'],
  7: ['K:7', 'CONST'], 8: ['K:8', 'CONV'], 9: ['K:9', 'RESET'], del: ['DEL', 'INS', 'UNDO'], ac: ['AC', 'OFF'], 4: ['K:4'], 5: ['K:5'], 6: ['K:6'], mul: ['K:×', 'K:nPr'], div: ['K:÷', 'K:nCr'],
  1: ['K:1'], 2: ['K:2'], 3: ['K:3'], add: ['K:+', 'K:Pol('], sub: ['K:-', 'K:Rec('], 0: ['K:0', 'K:Rnd('], dot: ['K:.', 'K:Ran#', 'K:RanInt#('], exp: ['K:E', 'K:pi', 'K:e'], ans: ['K:Ans', 'K:%', 'K:PreAns'], eq: ['EQ', 'EQ~']
};
const IDCH = { neg: 'A', dms: 'B', inv: 'C', sin: 'D', cos: 'E', tan: 'F', mplus: 'M', x: 'x', rp: 'x', sd: 'y' };
function resolve(id) {
  const sh = A.shift, al = A.alpha; A.shift = A.alpha = false; const m = cx.mode;
  if (m === 'cplx' && id === 'eng' && !al) return sh ? 'K:∠' : 'K:i';
  if ((m === 'mat' || m === 'vct') && id === 'lp' && sh) return 'K:Abs(';
  if (m === 'base') {
    if (!sh && !al) { const b = { sq: 10, pow: 16, log: 2, ln: 8 }[id]; if (b) return 'BASE' + b; if (cx.base === 16 && 'neg dms inv sin cos tan'.split(' ').includes(id)) return 'K:h' + IDCH[id]; }
    if (al && id === 'x') return 'NONE'; if (['T:', 'K:sin', 'K:cos', 'K:tan'].some(p => (KEYS[id][sh ? 1 : 0] || '').startsWith(p)) || ['inv', 'sq', 'ln', 'exp', 'dot', 'dms'].includes(id) && !al) return 'NONE';
    if (sh && ['mul', 'div', 'add', 'sub', '0', 'ans', 'neg', 'lp', 'rp'].includes(String(id))) return 'NONE';
  }
  return KEYS[id][sh ? 1 : al ? 2 : 0] || (sh || al ? 'NONE' : KEYS[id][0]);
}
const top = () => A.ovl[A.ovl.length - 1] || A.scr;
function press(id) {
  if (!KEYS[id] && id !== 'shift' && id !== 'alpha') return; A.blink = true; A.last = Date.now();
  if (A.off) { if (id === 'on') { A.off = false; powerOn(); draw(); } return; }
  if (id === 'shift') { A.shift = !A.shift; A.alpha = A.sto = false; return draw(); }
  if (id === 'alpha') { A.alpha = !A.alpha; A.shift = A.sto = false; return draw(); }
  if (A.sto) { A.sto = false; A.shift = A.alpha = false; const t = top(); if (IDCH[id] && t.store) { guard(() => t.store(IDCH[id])); save(); return draw(); } if (id === 'ac') return draw(); }
  A.id = String(id); const k = resolve(id);
  guard(() => {
    if (k === 'NONE') return; if (k === 'ON') { powerOn(); return; } if (k === 'OFF') { A.off = true; A.ovl = []; return; }
    if (k === 'MENU') { A.ovl = []; A.ovl.push(new MainMenu()); return; } if (k === 'SETUP') { A.ovl = A.ovl.filter(o => !(o instanceof Menu || o instanceof MainMenu)); A.ovl.push(setupMenu()); return; }
    if (k === 'RESET' && !(top() instanceof Menu)) { A.ovl.push(resetMenu()); return; }
    if (k === 'STO') { if (top().store) A.sto = true; return; }
    if (k === 'QR') { if (top() instanceof QrScreen) A.ovl.pop(); else A.ovl.push(new QrScreen(qrText())); return; }
    top().key(k);
  });
  save(); draw(); if (A.off && A.hooks.off) A.hooks.off();
}
/** run f; calculation errors become an error screen */
function guard(f, back) { try { return f(); } catch (e) { if (!(e instanceof E.CErr)) { if (e instanceof RangeError || e instanceof TypeError) { console.error(e); e = new E.CErr('Math ERROR'); } else throw e; } A.ovl.push(new ErrScreen(e, back || top())); } }
function powerOn() { A.ovl = []; A.shift = A.alpha = A.sto = false; enter(A.mode); }
const isTyping = k => k[0] === 'K' || k[0] === 'T' && k[1] === ':';
/** common editing keys; returns true when handled */
function edit(ed, k) {
  if (k.startsWith('K:')) { ed.insert(k.slice(2)); return true; } if (k.startsWith('T:')) { ed.template(k.slice(2)); return true; }
  switch (k) { case 'L': if (!ed.left()) ed.end(); return true; case 'R': if (!ed.right()) ed.home(); return true; case 'U': return ed.vert('u'); case 'D': return ed.vert('d'); case 'SL': ed.jump(-1); return true; case 'SR': ed.jump(1); return true;
    case 'DEL': ed.del(); return true; case 'UNDO': ed.doUndo(); return true; case 'INS': if (ed.linear) ed.over = !ed.over; else if (ed.i < ed.row.length) ed.ins = !ed.ins; return true;
    case 'CONST': A.ovl.push(constMenu(t => ed.insert(t))); return true; case 'CONV': A.ovl.push(convMenu(t => ed.insert(t))); return true;
    case 'RECALL': A.ovl.push(new Recall(ch => ed.insert(ch))); return true; }
  return false;
}
const evalRow = row => { const P = new E.Parser(row); if (!row.length) P.bad(); const e = P.expr(); if (P.i < row.length) P.bad(); return E.ev(e); };
const evalReal = row => { const v = evalRow(row); if (!E.isN(v)) E.err('Math'); v.fr = JSON.stringify(row).includes('⌟'); return v; };

/* ---------- drawing helpers ---------- */
const icoMath = ['....####..', '....#..#.#', '....#.#.##', '#.#.#...#.', '.##.##.#..', '..#.####..'];
const boxed = (x, ch) => { L.rect(x, 0, 7, 9); L.inv = 1; L.text('s', ch, x + 1, 8); L.inv = 0; };
function status() {
  const S = A.S, t = top();
  if (A.shift) boxed(0, 'S'); if (A.alpha) boxed(8, 'A'); const m = cx.vars.M; if (m && (m.v !== 0 || m.re)) L.text('s', 'M', 17, 7);
  if (A.sto) { L.text('s', '→', 24, 7); L.rect(30, 0, 8, 8); L.inv = 1; L.text('s', L.X, 31, 7); L.inv = 0; }
  if (t.bare) { if (t.sub) L.pic(['....#', '..###', '#####', '..###', '....#'], 126, 2); return; }
  if (math() && cx.mode !== 'base') L.pic(icoMath, 41, 1);
  if (cx.mode !== 'base') boxed(54, S.angle); if (S.fmt.t === 'fix') L.text('s', 'FIX', 64, 7); if (S.fmt.t === 'sci') L.text('s', 'SCI', 64, 7); if (S.engSym) L.text('s', 'E', 84, 7);
  if (cx.mode === 'cplx') { if (S.polar) L.text('m', '∠', 92, 8); else L.text('s', 'i', 92, 7); }
  const i = t.ind || {}; if (i.d) L.pic(['#######', '.#####.', '..###..', '...#...'], 136, 2); if (i.u) L.pic(['...#...', '..###..', '.#####.', '#######'], 146, 2);
  if (i.pause) { L.rect(158, 0, 8, 8); L.rect(160, 2, 1, 4, 0); L.rect(161, 2, 1, 4, 0); L.rect(163, 2, 1, 4, 0); L.rect(164, 2, 1, 4, 0); }
  L.pic(['...#...', '.#...#.', '..###..', '#.###.#', '..###..', '.#...#.', '...#...'], 182, 0);
}
function draw() { L.clear(); if (!A.off) { top().draw(); status(); } if (A.hooks.paint) A.hooks.paint(L.buf, A); }
const line = (i, s, f = 'b') => L.text(f, s, 1, T + 11 + i * 16);
function scrollbar(p, n) { if (n > 1) { const h = Math.max(8, Math.floor(56 / n)); L.rect(187, T + 1 + Math.round((60 - h) * p / (n - 1)), 4, h); } }
/** paint a finished row right-aligned at the bottom; returns true when it overflows */
function drawResult(row, yBottom, font = 'b', sx = 0, left = 0) {
  L.measure(row, font); const w = L.W - 1 - left; const yb = yBottom - row.d;
  if (row.w <= w) { L.rect(L.W - row.w - 2, yb - row.a, row.w + 2, row.a + row.d, 0); L.paint(row, L.W - 1 - row.w, yb); return false; }
  L.setClip(left, 0, w, L.H); L.paint(row, left - sx, yb); L.noClip(); if (sx > 0) L.arrow(left + 1, yb - 9, 'l', 1); if (row.w - sx > w) L.arrow(L.W - 7, yb - 9, 'r', 1); return true;
}
const mkRow = r => { r.root = true; return r; };

/* ---------- menus ---------- */
class Menu { // pages: [[{l,f|sub,k?,x?,y?}]]
  constructor(pages, o = {}) { this.pages = pages; this.p = 0; Object.assign(this, { font: 'b', bare: true }, o); }
  draw() {
    const f = this.font, pg = this.pages[this.p], ph = f === 'b' ? 16 : 10;
    if (this.title) this.title.forEach((t, i) => line(i, t));
    pg.forEach((it, i) => { if (!it) return; const x = it.x || 0, y = T + (f === 'b' ? 11 : 9) + (it.y ?? i) * ph; const e = L.text(f, (it.k || String(i + 1)) + ':', 1 + x, y); if (typeof it.l === 'string') L.text(f, it.l, e, y); else L.segDraw(it.l, f, e, y); });
    if (this.pages.length > 1) scrollbar(this.p, this.pages.length);
  }
  key(k) {
    if (k === 'AC') { A.ovl = A.ovl.filter(o => !(o instanceof Menu)); if (this.cancel) this.cancel(); return; } if (k === 'L' && this.sub) { A.ovl.pop(); return; }
    const n = this.pages.length; if (k === 'D') { this.p = (this.p + 1) % n; return; } if (k === 'U') { this.p = (this.p + n - 1) % n; return; }
    const ch = IDCH[A.id] || A.id, it = this.pages[this.p].find((q, i) => q && (q.k || String(i + 1)) === ch); if (it) pick(it);
  }
}
function pick(it) { if (it.sub) { const m = it.sub(); m.sub = true; A.ovl.push(m); } else { A.ovl = A.ovl.filter(o => !(o instanceof Menu)); it.f(); } }
const grid = (items, cols, w, rows) => items.map((it, i) => ({ ...it, k: it.k || KCH[i], x: (i % cols) * w, y: Math.floor(i / cols) })); const KCH = [...'123456789ABCDEFMx'];
const colFirst = (items, rows, w) => items.map((it, i) => ({ ...it, k: KCH[i], x: Math.floor(i / rows) * w, y: i % rows }));
const chunk = (a, n) => { const r = []; for (let i = 0; i < a.length; i += n) r.push(a.slice(i, i + n)); return r; };
const constMenu = ins => new Menu(chunk(Data.CONST_CATS.map(([l, items]) => ({ l, sub: () => new Menu([grid(items.map(q => ({ l: q.s, f: () => ins(q.id) })), 3, 63)], { font: 's' }) })), 4));
const convMenu = ins => new Menu(chunk(Data.CONV_CATS.map(([l, items]) => ({ l, sub: () => new Menu([grid(items.map(q => ({ l: q.a + '▶' + q.b, f: () => ins(q.id) })), 2, 95)], { font: 'm' }) })), 4));
const tk = (l, t, ed) => ({ l, f: () => typeof t === 'string' ? ins(ed, t) : t() }); const ins = (ed, t) => ed.insert(t);
const inv1 = s => [[s, ''], ['-1', 'sup']];
const MATHPAGE = ed => [
  { l: 'Hyperbolic Func', sub: () => new Menu([colFirst([tk('sinh', 'sinh(', ed), tk('cosh', 'cosh(', ed), tk('tanh', 'tanh(', ed), tk(inv1('sinh'), 'asinh(', ed), tk(inv1('cosh'), 'acosh(', ed), tk(inv1('tanh'), 'atanh(', ed)], 3, 88)]) },
  { l: 'Angle Unit', sub: () => new Menu([[tk('°', 'deg', ed), tk([['r', 'sup']], 'rad', ed), tk([['g', 'sup']], 'gra', ed)]]) },
  { l: 'Engineer Symbol', sub: () => new Menu([grid(['m', 'µ', 'n', 'p', 'f', 'k', 'M', 'G', 'T', 'P', 'E'].map(s => ({ l: L.SEG['en' + s], f: () => ins(ed, 'en' + s) })), 3, 66)]) }];
class Dialog { constructor(lines, lo, hi, f, o = {}) { Object.assign(this, { lines, lo, hi, f, bare: true }, o); } draw() { this.lines.forEach((s, i) => line(i, s)); } key(k) { if (k === 'AC' || k === 'L') { A.ovl.pop(); if (this.cancel) this.cancel(); return; } const d = +A.id; if (/^\d$/.test(A.id) && d >= this.lo && d <= this.hi) { A.ovl.pop(); this.f(d); } } }
class Msg { constructor(lines, o = {}) { Object.assign(this, { lines, bare: true }, o); } draw() { this.lines.forEach((s, i) => line(i, s)); } key(k) { if (this.yes && k === 'EQ') { A.ovl.pop(); this.yes(); } else if (k === 'AC' || (!this.yes && k === 'EQ')) { A.ovl.pop(); if (this.done) this.done(); } } }
class ErrScreen {
  constructor(e, back) { this.e = e; this.back = back; this.bare = true; }
  draw() { line(0, this.e.type); line(1, '[AC]  :Cancel'); if (this.back.goto) { line(2, '[ ][ ]:Goto'); L.pic(['....##', '..####', '######', '..####', '....##'], 14, T + 34); L.pic(['##', '####', '######', '####', '##'], 48, T + 34); } }
  key(k) { if (k === 'AC') { A.ovl.pop(); if (this.back.cancel) this.back.cancel(); } else if ((k === 'L' || k === 'R') && this.back.goto) { A.ovl.pop(); this.back.goto(this.e.pos); } }
}
class Recall {
  constructor(f) { this.f = f; this.bare = true; }
  draw() { ['A', 'B', 'C', 'D', 'E', 'F', 'M', 'x', 'y'].forEach((v, i) => { const x = i % 2 ? 97 : 1, y = T + 10 + (i >> 1) * 12; L.text('m', (v === 'x' ? L.X : v === 'y' ? L.Y : v) + '=', x, y); const a = cx.vars[v] || E.num(0), s = A.S; F.bind({ ...s, fmt: { t: 'norm', n: 1 }, engSym: false }); let r = a.dms ? F.dmsRow(a.v) : E.isC(a) ? F.cplxRow(a, 'dec', { math: false }) : linForm(a) || F.decRow(F.trunc(a.v, 9), false); F.bind(s); mkRow(r); L.measure(r, 'm'); if (r.w > 83) L.setClip(x + 12, 0, 83, L.H); L.paint(r, x + 12, y); L.noClip(); }); }
  key(k) { if (k === 'AC') { A.ovl.pop(); return; } const ch = IDCH[A.id]; if (ch) { A.ovl.pop(); this.f(ch); } }
}
/** exact forms in one-line notation, e.g. root 2 -> √(2) */
function linForm(a) { const r = F.exactRow(a, { math: true }); if (!r) return null; if (a.ex && a.ex.t.length === 1) { const [q, n, d] = a.ex.t[0]; if (q === 1 && !a.ex.p) return F.exactRow(a, { math: false }); const o = []; if (a.v < 0) o.push(c('neg')); const an = n < 0n ? -n : n; if (d !== 1n) o.push(...F.toks(an + ''), c('⌟'), ...F.toks(d + '')); else if (an !== 1n) o.push(...F.toks(an + '')); if (q !== 1) o.push(c('√('), ...F.toks(q + ''), c(')')); if (a.ex.p) o.push(c('pi')); return o.length <= 14 ? o : null; } return a.ex && !a.ex.t.length ? F.toks('0') : null; }
class Contrast { constructor() { this.bare = true; } draw() { L.text('b', 'Contrast', 52, T + 13); line(1, 'LIGHT'); L.textR('b', 'DARK', 191, T + 27); for (let i = 0; i < 11; i++) { L.rect(20 + i * 14, T + 36, 10, 6); if (i > A.contrast) L.rect(21 + i * 14, T + 37, 8, 4, 0); } L.text('b', '[ ]', 1, T + 59); L.pic(['....##', '..####', '######', '..####', '....##'], 14, T + 51); L.textR('b', '[ ]', 191, T + 59); L.pic(['##', '####', '######', '####', '##'], 171, T + 51); } key(k) { if (k === 'L') A.contrast = Math.max(0, A.contrast - 1); if (k === 'R') A.contrast = Math.min(10, A.contrast + 1); if (k === 'AC') A.ovl.pop(); } }
function setOpt(o) { const io = A.S.io, fr = A.S.freq, tg = A.S.tableG; Object.assign(A.S, o); bind(); if (A.S.io !== io) A.scr.ioChanged ? A.scr.ioChanged() : enter(A.mode); if (A.S.freq !== fr && A.scr.freqChanged) A.scr.freqChanged(); if (A.S.tableG !== tg && A.scr.ioChanged) A.scr.ioChanged(); if (A.scr.refresh) A.scr.refresh(); }
function setupMenu() {
  const m = (l, ...opts) => ({ l, sub: () => new Menu(chunk(opts.map(([t, o]) => ({ l: t, f: typeof o === 'function' ? o : () => setOpt(o) })), 4)) }); const onoff = (l, k) => m(l, ['On', { [k]: true }], ['Off', { [k]: false }]);
  const dg = (l, t) => [l, () => A.ovl.push(new Dialog([l, 'Select 0~9'], 0, 9, d => setOpt({ fmt: { t, n: d } })))];
  return new Menu([[m('Input/Output', ['MathI/MathO', { io: 1 }], ['MathI/DecimalO', { io: 2 }], ['LineI/LineO', { io: 3 }], ['LineI/DecimalO', { io: 4 }]), m('Angle Unit', ['Degree', { angle: 'D' }], ['Radian', { angle: 'R' }], ['Gradian', { angle: 'G' }]), m('Number Format', dg('Fix', 'fix'), dg('Sci', 'sci'), ['Norm', () => { A.ovl.push(new Dialog(['Norm', 'Select 1~2'], 1, 2, d => setOpt({ fmt: { t: 'norm', n: d } }))); }]), onoff('Engineer Symbol', 'engSym')],
    [m('Fraction Result', ['ab/c', { mixed: true }], ['d/c', { mixed: false }]), m('Complex', [[['a+b' + L.II, '']], { polar: false }], ['r∠θ', { polar: true }]), onoff('Statistics', 'freq'), { l: 'Spreadsheet', sub: () => new Menu([[onoff('Auto Calc', 'autoCalc'), m('Show Cell', ['Formula', { showFormula: true }], ['Value', { showFormula: false }])]]) }],
    [onoff('Equation/Func', 'eqCplx'), m('Table', ['f(' + L.X + ')', { tableG: false }], ['f(' + L.X + '),g(' + L.X + ')', { tableG: true }]), m('Decimal Mark', ['Dot', { comma: false }], ['Comma', { comma: true }]), onoff('Digit Separator', 'sep')],
    [m('MultiLine Font', ['Normal Font', { small: false }], ['Small Font', { small: true }]), m('QR Code', ['Version 3', { qr: 3 }], ['Version 11', { qr: 11 }]), { l: 'Contrast', f: () => A.ovl.push(new Contrast()) }]]);
}
function clearMem() { cx.vars = {}; cx.ans = cx.preans = null; }
function resetMenu() {
  const ask = (l, f) => ({ l, f: () => A.ovl.push(new Msg(['Reset?', l, '[=] :Yes', '[AC]:Cancel'], { yes: () => { f(); A.ovl.push(new Msg(['Reset!', l, '', 'Press [AC] key'], { done: () => {} })); } })) });
  return new Menu([[ask('Setup Data', () => { A.S = DEFAULTS(); bind(); enter(1); }), ask('Memory', clearMem), ask('Initialize All', () => { A.S = DEFAULTS(); bind(); clearMem(); cx.mats = {}; cx.vcts = {}; enter(1); })]]);
}

/* ---------- main menu ---------- */
const ICONS = [ // pictograms drawn in the first 40 columns
  () => { L.pic(['##....##', '###..###', '.######.', '..####..', '..####..', '.######.', '###..###', '##....##'], 10, T + 2); L.pic(['...##...', '...##...', '........', '########', '########', '........', '...##...', '...##...'], 21, T + 2); L.pic(['...##...', '...##...', '...##...', '########', '########', '...##...', '...##...', '...##...'], 10, T + 12); L.rect(21, T + 15, 8, 2); },
  () => { L.rect(6, T + 3, 25, 15); L.rect(8, T + 5, 10, 11, 0); L.pic(['...##', '...##', '.....', '.###.', '..##.', '.##..', '.##.#', '..##.'], 10, T + 7); L.inv = 1; for (let i = 0; i < 8; i++) L.rect(27 - i, T + 5 + i, 2, 1); L.rect(20, T + 13, 9, 2); L.inv = 0; },
  () => { L.pic(['.###.......###.', '##.##.....##.##', '...##.....##.##', '..##.......###.', '.##.......##.##', '##........##.##', '#####......###.'], 10, T + 3); L.pic(['.##..###...##...###', '###.##.##.###..##..', '.##.##.##..##..##..', '.##.##.##..##..####', '.##.##.##..##..#..#', '.##.##.##..##..#..#', '.##..###...##...##.'], 8, T + 12); },
  () => { for (const [x, y] of [[13, 5], [21, 5], [13, 13], [21, 13]]) { L.rect(x, T + y - 1, 6, 6); L.rect(x + 2, T + y + 1, 2, 2, 0); } for (const [x, d] of [[7, 0], [30, 1]]) { L.rect(x + (d ? 2 : 0), T + 3, 2, 16); L.rect(x, T + 3, 4, 2); L.rect(x, T + 17, 4, 2); } },
  () => { L.rect(14, T + 4, 2, 13); L.pic(['..##..', '.####.', '##..##'], 12, T + 2); L.rect(14, T + 15, 13, 2); L.pic(['#..', '##.', '.##', '.##', '##.', '#..'], 26, T + 13); for (let i = 0; i < 10; i++) L.rect(16 + i, T + 13 - i, 2, 2); L.pic(['######', '....##', '....##', '....##', '.....#'], 22, T + 3); },
  () => { L.rect(9, T + 2, 2, 17); L.rect(9, T + 17, 23, 2); for (const [x, h] of [[13, 6], [17, 14], [21, 10], [25, 6]]) { L.rect(x, T + 18 - h, 5, h); L.rect(x + 2, T + 20 - h, 1, h - 3, 0); L.rect(x + 1, T + 20 - h, 3, h - 3, 0); } L.rect(28, T + 13, 4, 1); L.rect(31, T + 13, 1, 5); },
  () => { L.rect(5, T + 18, 32, 2); L.rect(20, T + 1, 2, 18); L.pic(['.........#####.........', '.......###...###.......', '......##.......##......', '.....##.........##.....', '.....#...........#.....', '....##...........##....', '....#.............#....', '...##.............##...', '..##...............##..', '.##.................##.', '###.................###'], 9, T + 3); L.rect(6, T + 14, 4, 2); L.rect(32, T + 14, 4, 2); },
  () => { L.rect(9, T + 2, 24, 17); L.rect(9, T + 2, 24, 1); for (let q = 0; q < 3; q++) L.rect(16 + q * 6, T + 4, 3, 2, 0); for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) L.rect(15 + q * 6, T + 7 + r * 4, 5, 3, 0); for (let r = 0; r < 3; r++) L.rect(11, T + 8 + r * 4, 2, 1, 0); },
  () => { L.rect(8, T + 3, 25, 16); L.rect(10, T + 8, 10, 9, 0); L.rect(22, T + 8, 9, 9, 0); for (const x of [12, 24]) { L.rect(x, T + 9, 5, 2); L.rect(x, T + 13, 5, 2); } L.rect(13, T + 5, 4, 1, 0); L.rect(25, T + 5, 4, 1, 0); },
  () => { XY(); L.rect(11, T + 12, 7, 2); L.rect(11, T + 16, 7, 2); }, () => { XY(); L.pic(['##...', '.##..', '..##.', '...##', '..##.', '.##..', '##...'], 12, T + 12); },
  () => { for (const x of [6, 25]) { L.rect(x, T + 6, 10, 9); L.rect(x + 2, T + 8, 6, 5, 0); } L.rect(19, T + 7, 3, 3); L.rect(19, T + 12, 3, 3); }
];
function XY() { L.pic(['##..##', '.####.', '..##..', '..##..', '.####.', '##..##'], 11, T + 3); L.pic(['##..##', '##..##', '.####.', '..##..', '.##...', '##....'], 22, T + 3); L.pic(['.###.', '##.##', '##.##', '##.##', '##.##', '##.##', '.###.'], 23, T + 12); }
const MODE_NAMES = ['Calculate', 'Complex', 'Base-N', 'Matrix', 'Vector', 'Statistics', 'Distribution', 'Spreadsheet', 'Table', 'Equation/Func', 'Inequality', 'Ratio'];
class MainMenu {
  constructor() { this.i = A.mode - 1; this.r = 0; this.fix(); this.bare = true; } fix() { const r = this.i >> 2; if (r < this.r) this.r = r; if (r > this.r + 1) this.r = r - 1; }
  draw() {
    for (let k = 0; k < 8; k++) {
      const n = this.r * 4 + k, x = 1 + (k % 4) * 48, y = (k >> 2) * 24, sel = n === this.i; const buf = L.buf; // icons are drawn at column 0, row T then moved
      const tmp = buf.slice(); buf.fill(0); ICONS[n](); const ic = buf.slice(); buf.set(tmp); for (let j = T; j < T + 21; j++) for (let q = 0; q < 40; q++) if (ic[j * L.W + q]) L.px(x + q, y + j);
      const ch = '123456789ABC'[n]; if (!sel) { L.rect(x, y + T + 21, 46, 1); L.rect(x + 45, y + T, 1, 22); } if (sel) { L.invert(x, y + T, 46, 22); L.px(x, y + T, 0); L.px(x + 45, y + T, 0); L.px(x, y + T + 21, 0); }
      if (sel) { L.rect(x + 38, y + T + 11, 8, 11, 0); L.text('s', ch, x + 39, y + T + 20); } else { L.rect(x + 37, y + T + 11, 9, 11); L.px(x + 37, y + T + 11, 0); L.inv = 1; L.text('s', ch, x + 39, y + T + 20); L.inv = 0; }
    }
    L.text('b', '123456789ABC'[this.i] + ':' + MODE_NAMES[this.i], 1, T + 61); if (this.r < 1) L.pic(['#####', '#####', '.###.', '.###.', '..#..'], 142, 2); else L.pic(['..#..', '.###.', '.###.', '#####', '#####'], 142, 2);
  }
  key(k) { const g = i => { A.ovl.pop(); enter(i + 1); }; if (k === 'L') this.i = (this.i + 11) % 12; else if (k === 'R') this.i = (this.i + 1) % 12; else if (k === 'U') this.i = (this.i + 8) % 12; else if (k === 'D') this.i = (this.i + 4) % 12; else if (k === 'EQ') return g(this.i); else if (k === 'AC') { A.ovl.pop(); return; } else { const n = '123456789ABC'.indexOf(IDCH[A.id] || A.id); if (n >= 0 && (IDCH[A.id] || A.id).length === 1) return g(n); } this.fix(); }
}
const MODE_CX = ['calc', 'cplx', 'base', 'mat', 'vct', 'stat', 'dist', 'sheet', 'table', 'eqn', 'ineq', 'ratio'];
function enter(m) {
  if (cx.mode === 'cplx' && MODE_CX[m - 1] !== 'cplx') { const re = v => E.isC(v) ? v.re : v; cx.ans = re(cx.ans); cx.preans = re(cx.preans); for (const k in cx.vars) cx.vars[k] = re(cx.vars[k]); }
  A.mode = m; cx.mode = MODE_CX[m - 1]; cx.stat = () => E.err('Syntax'); A.scr = A.modes[m] ? A.modes[m]() : new Calc();
}

/* ---------- calculation screen ---------- */
class Calc {
  constructor() { this.ed = this.newEd(); this.st = 'edit'; this.hist = []; this.hi = -1; this.last = null; }
  newEd(row) { return new L.Editor(!math() || cx.mode === 'base', row); }
  get ind() { if (this.st === 'res') return { u: this.hi > 0, d: this.hi < this.hist.length - 1, pause: !!this.ms }; return { u: this.ed.empty && this.hist.length > 0 }; }
  /* results */
  rowOf(r) {
    if (r.row) return r.row; const S = A.S, o = { math: math(), mixed: r.mixed, polar: r.polar }; let row; const v = r.v;
    if (v.pair) { const f = x => (S.io === 1 && r.form !== 'dec' && F.exactRow(E.recognise(x), o)) || F.decRow(x.v, o.math); row = [...F.toks(v.pair[0]), c('='), ...f(v.a), c(S.comma ? ';' : ','), c(v.pair[1]), c('='), ...f(v.b)]; row[0] = c(v.pair[0]); }
    else if (r.fact) { row = []; r.fact.forEach(([p, e], i) => { if (i) row.push(c('×')); row.push(...F.toks(String(p))); if (e > 1) row.push({ t: 'pow', a: [F.toks(String(e))] }); }); }
    else if (r.dms) row = F.dmsRow(v.v) || F.decRow(v.v, o.math); else if (r.eng !== null && r.eng !== undefined) row = F.engRow(v.v, r.eng, o.math);
    else row = E.isC(v) ? F.cplxRow(v, r.form, o) : F.numRow(v, r.form, o); return r.row = mkRow(row);
  }
  hasTok(row, s) { return row.some(n => n.t === 'c' ? n.s === s : n.a.some(a => this.hasTok(a, s))); }
  makeRes(v, row, dec) {
    const S = A.S, r = { v, mixed: S.mixed, polar: S.polar, eng: null }; let form = S.io === 1 ? 'std' : 'dec'; if (S.io === 3 && this.hasTok(row, '⌟') && !this.hasTok(row, '.')) form = 'std'; if (dec) form = 'dec'; r.form = form;
    if (S.io === 1 && !dec) { if (E.isN(v)) r.v = E.recognise(v); else if (E.isC(v)) r.v = { re: E.recognise(v.re), im: E.recognise(v.im) }; }
    if (E.isN(v) && this.hasTok(row, '°')) r.dms = true; return r;
  }
  /* execution */
  exec(dec, suffix) {
    if (this.ed.empty) return false; const root = this.ed.root; const prog = new E.Parser(root).program();
    if (prog.some(p => p.k === 'eq') && !this.calcing) { const e = root.findIndex(n => n.s === '='); throw new E.CErr('Syntax ERROR', { row: root, i: Math.max(0, e) }); }
    this.ms = prog.length > 1 ? { prog, i: 0, dec } : null; this.hist = this.hist.slice(-30); this.runStmt(prog[0], root, dec, suffix); this.last = L.clone(root); return true;
  }
  runStmt(p, root, dec, suffix) {
    let v; if (p.k === 'eq') { if (p.a.k !== 'var' || !E.VARS.has(p.a.n)) E.err('Syntax', { row: root, i: p.st }); v = E.ev(p.b); this.checkVal(v); cx.vars[p.a.n] = v; } else v = E.ev(p.a);
    this.checkVal(v); const row = this.ms ? mkRow(L.clone(root.slice(p.st, p.end))) : mkRow(L.clone(root));
    if (E.isM(v) || E.isV(v)) { if (E.isM(v)) cx.mats.Ans = v; else cx.vcts.Ans = v; this.last = L.clone(root); this.ed = this.newEd(); this.st = 'edit'; A.modes.showAns(this, v); return; }
    const res = this.makeRes(v, row, dec); if (p.out) res.polar = p.out === 'polar';
    cx.preans = cx.ans; if (v.pair) { cx.vars.x = v.a; cx.vars.y = v.b; cx.ans = v.a; } else cx.ans = res.v;
    this.hist.push({ row, res, suffix, calc: this.calcing }); this.hi = this.hist.length - 1; this.st = 'res'; this.sx = 0;
  }
  checkVal(v) { if (!E.isN(v) && !E.isC(v) && !v.pair && !E.isM(v) && !E.isV(v)) E.err('Math'); }
  get cur() { return this.hist[this.hi]; }
  goto(pos) { this.st = 'edit'; if (pos && pos.row) { const find = r => { if (r === pos.row) return true; return r.some(n => n.t !== 'c' && n.a.some(find)); }; if (find(this.ed.root)) { this.ed.row = pos.row; this.ed.i = Math.min(pos.i, pos.row.length); return; } } this.ed.end(); }
  cancel() { this.ed = this.newEd(); this.st = 'edit'; }
  store(n) { if (this.st === 'edit') { if (!this.exec(false, [c('→'), c(n)])) return; if (this.st !== 'res') E.err('Syntax'); } else this.cur.suffix = [c('→'), c(n)]; const v = this.cur.res.v; cx.vars[n] = v.pair ? v.a : this.cur.res.dms ? { ...v, dms: true } : v; }
  memory(sg) { if (this.st === 'edit') { if (!this.exec(false)) return; } if (this.st !== 'res') return; this.cur.suffix = [c('M'), c(sg > 0 ? '+' : '-')]; const v = this.cur.res.v; cx.vars.M = E.add(cx.vars.M || E.num(0), v.pair ? v.a : v, sg); }
  startEdit(end) { const r = this.cur.row; this.ed = this.newEd(L.clone(this.ms ? this.last || r : r)); this.ms = null; if (end) this.ed.end(); else this.ed.home(); this.st = 'edit'; }
  optn() { return new Menu([MATHPAGE(this.ed).map(x => x)]); }
  openOptn() { if (this.st === 'res') { this.pre = true; } const ed = this.wrapEd(); A.ovl.push(this.optn(ed)); }
  /** editor proxy: when a result is showing, the first inserted token starts a new expression */
  wrapEd() { return { insert: (...t) => t.forEach(s => this.type('K:' + s)), template: t => this.type('T:' + t) }; }
  type(k) {
    if (this.st === 'res') { const op = k.slice(2); this.ms = null; this.ed = this.newEd(); this.st = 'edit'; if (['+', '-', '×', '÷', '²', '³', '⁻¹', '!', '%', 'nPr', 'nCr', '∠', '•', 'pow', 'deg', 'rad', 'gra', '▶t', '▶r∠θ', '▶a+bi', 'and', 'or', 'xor', 'xnor', 'frac'].includes(op) || /^(cv|en|es)/.test(op)) this.ed.insert('Ans'); }
    edit(this.ed, k);
  }
  key(k) {
    if (isTyping(k)) { if (this.st === 'res' && k === 'K:°') return this.dms(); return this.type(k); }
    if (k === 'OPTN') return this.openOptn(); if (k === 'AC') { this.ed = this.newEd(); this.st = 'edit'; this.ms = null; this.calcing = false; return; }
    if (k === 'M+' || k === 'M-') return this.memory(k === 'M+' ? 1 : -1);
    if (['CONST', 'CONV', 'RECALL'].includes(k)) { return edit(this.wrapEd(), k); }
    if (this.special && this.special(k)) return;
    if (this.st === 'res') {
      const h = this.cur, r = h.res; switch (k) {
        case 'EQ': case 'EQ~': if (this.ms && this.ms.i < this.ms.prog.length - 1) { const m = this.ms, p = m.prog[++m.i], root = this.last; const ast = p; this.runStmt(ast, root, m.dec); if (m.i === m.prog.length - 1) this.ms = null; return; } if (h.calc) return this.calcKey(); if (r.fact) { r.fact = null; r.row = null; return; } this.ed = this.newEd(L.clone(this.last || h.row)); this.exec(k === 'EQ~'); return;
        case 'SD': return this.toggle(); case 'MIX': { if (r.fact) return; const v = r.v; if (E.isRat(v) || E.isC(v)) { r.mixed = r.form === 'dec' ? r.mixed : !r.mixed; r.form = 'std'; r.dms = false; r.eng = null; r.row = null; } return; }
        case 'ENG': case 'ENG<': return this.engKey(k === 'ENG' ? -3 : 3); case 'FACT': return this.fact();
        case 'U': if (this.hi > 0) { this.hi--; this.ms = null; this.sx = 0; } return; case 'D': if (this.hi < this.hist.length - 1) { this.hi++; this.sx = 0; } return;
        case 'L': case 'R': { const row = this.rowOf(r); if (row.w > L.W - 1) { this.sx = Math.max(0, Math.min(row.w - L.W + 8, (this.sx || 0) + (k === 'R' ? 22 : -22))); return; } return this.startEdit(k === 'L'); }
        case 'CALC': this.startEdit(true); return this.calcKey(); case 'SOLVE': this.startEdit(true); return this.solveKey(); case 'DEL': return;
      } return;
    }
    switch (k) {
      case 'EQ': this.calcing = false; this.exec(false); return; case 'EQ~': this.calcing = false; this.exec(true); return; case 'CALC': return this.calcKey(); case 'SOLVE': return this.solveKey();
      case 'U': if (!edit(this.ed, 'U') && this.ed.empty && this.hist.length) { this.hi = this.hist.length - 1; this.st = 'res'; this.sx = 0; this.ms = null; } return;
      case 'L': case 'R': if (this.ed.empty && this.last) { this.ed = this.newEd(L.clone(this.last)); if (k === 'R') this.ed.home(); return; }
    }
    edit(this.ed, k);
  }
  toggle() { const r = this.cur.res; r.row = null; if (r.v.pair) { r.form = r.form === 'dec' ? 'std' : 'dec'; return; } if (r.fact) { r.fact = null; return; } if (r.dms) { r.dms = false; r.form = 'dec'; return; } if (r.eng !== null) { r.eng = null; return; } if (r.form === 'dec') { r.form = 'std'; if (E.isN(r.v)) r.v = E.recognise(r.v); else r.v = { re: E.recognise(r.v.re), im: E.recognise(r.v.im) }; } else r.form = 'dec'; }
  dms() { const r = this.cur.res; if (!E.isN(r.v)) return; r.row = null; r.eng = null; r.fact = null; if (r.dms) { r.dms = false; r.form = 'dec'; } else r.dms = true; }
  engKey(d) { const r = this.cur.res; if (!E.isN(r.v) || r.v.v === 0) return; const x = F.sig(r.v.v, 10)[1], b = Math.floor(x / 3) * 3; r.fact = null; r.dms = false; const shown = r.eng !== null ? r.eng : A.S.engSym ? b : null; const e = shown === null ? (d < 0 ? b : b + 3) : shown + d; if (x - e > 9 || x - e < -9 || Math.abs(e) > 99) return; r.eng = e; r.row = null; }
  fact() { const r = this.cur.res; if (r.fact) { r.fact = null; r.row = null; return; } const n = E.isN(r.v) && E.intOf(r.v); if (cx.mode !== 'calc' || !n || n < 1n || n > 9999999999n) return; r.fact = E.factorise(Number(n)); r.row = null; }
  /* CALC / SOLVE */
  calcKey() { if (this.st === 'res') this.ed = this.newEd(L.clone(this.last)); if (!['calc', 'cplx'].includes(cx.mode) || this.ed.empty) return; const root = this.ed.root; const pr = new E.Parser(root).program(); let r = root; const eq = pr.length === 1 && pr[0].k === 'eq'; if (eq) { if (pr[0].a.k !== 'var') E.err('Syntax', { row: root, i: 0 }); r = root.slice(2); } const names = E.varsIn(r); this.st = 'edit'; const run = () => { this.calcing = true; try { this.exec(false); } finally { this.calcing = false; } if (this.st === 'res') this.cur.calc = true; }; if (!names.length) return run(); A.ovl.push(new VarPrompt(this, names, false, () => { A.ovl.pop(); run(); })); }
  solveKey() { if (cx.mode !== 'calc' || this.ed.empty) return; const root = this.ed.root; const pr = new E.Parser(root).program(); if (pr.length > 1) E.err('Syntax'); const names = E.varsIn(root); if (!names.length) E.err('Variable'); const p = pr[0]; A.ovl.push(new VarPrompt(this, names, true, n => { const ast = p.k === 'eq' ? p : p.a; const v0 = cx.vars[n]; const s = E.solveNewton(ast, n, v0 ? v0.v : 0); if (!s) throw new E.CErr("Can't Solve"); cx.vars[n] = E.flt(s.x); cx.preans = cx.ans; cx.ans = cx.vars[n]; this.last = L.clone(root); A.ovl.push(new SolveRes(this, n, s)); })); }
  /* drawing */
  base() { return this.ed.linear; }
  drawInput(row, suffix, h) { // finished expression at the top; returns rows used
    const ed = new L.Editor(this.ed.linear, L.clone(row).concat(suffix || [])); let f = 'b'; if (ed.linear) return drawWrap(ed, T, h, false, A.S.small ? 'm' : 'b'); L.measure(ed.root, 'b'); if (ed.root.a + ed.root.d > h) f = 'm'; ed.home(); return ed.draw(0, T, L.W, h, false, f, false);
  }
  draw() {
    if (this.st === 'edit') { if (this.ed.linear) drawWrap(this.ed, T, 63, A.blink, A.S.small ? 'm' : 'b', true); else { L.measure(this.ed.root, 'b'); const f = this.ed.root.a + this.ed.root.d > 63 ? 'm' : 'b'; this.ed.draw(0, T + 1, L.W, 62, A.blink, f); } return; }
    const h = this.cur; let r = this.rowOf(h.res), f = 'b'; L.measure(r, 'b'); let rh = r.a + r.d; const inRow = L.clone(h.row); L.measure(mkRow(inRow), 'b'); const ih = inRow.a + inRow.d;
    if (rh > 44 || rh + ih > 62) { if (rh > 30) { f = 'm'; L.measure(r, 'm'); rh = r.a + r.d; } }
    this.drawInput(h.row, h.suffix, 62 - rh); drawResult(r, L.H - 1, f, this.sx || 0);
  }
}
/** one-line (LineI) input wrapped over several lines */
function drawWrap(ed, y0, h, blink, f, cur) {
  const ph = f === 'b' ? 14 : 10, cap = L.CAP[f]; let x = 1, ln = 0; const P = []; let cp = null;
  ed.root.forEach((n, i) => { const sg = L.segs(n.s), w = n.t === 'c' ? L.segSize(sg, f).w : 0; if (x + w > L.W) { x = 1; ln++; } if (i === ed.i) cp = [x, ln]; P.push([sg, x, ln]); x += w; if (n.s === ':') { x = 1; ln++; } }); if (!cp) { if (x + 3 > L.W) { x = 1; ln++; } cp = [x, ln]; }
  const vis = Math.max(1, Math.floor((h + 2) / ph)); const off = cur ? Math.max(0, cp[1] - vis + 1) : 0; L.setClip(0, y0, L.W, h);
  for (const [sg, px, l] of P) if (l >= off && l < off + vis) L.segDraw(sg, f, px, y0 + cap + 1 + (l - off) * ph);
  if (cur && blink) { const by = y0 + cap + 1 + (cp[1] - off) * ph; if (ed.over) L.rect(cp[0], by, f === 'b' ? 9 : 5, 1); else if (ed.max - L.count(ed.root) <= 10) L.rect(cp[0], by - cap, 8, cap); else L.rect(cp[0] - 1, by - cap, 2, cap); } L.noClip(); return Math.min(h, (ln + 1) * ph);
}
class VarPrompt {
  constructor(calc, names, solve, run) { Object.assign(this, { calc, names, solve, run, i: 0 }); this.ed = null; }
  goto() { if (!this.ed) this.ed = null; } cancel() { this.ed = null; } get ind() { return { u: this.i > 0, d: this.i < this.names.length - 1 }; }
  draw() { this.calc.drawInput(this.calc.ed.root, null, 46); const n = this.names[this.i], y = L.H - 15; L.rect(0, y, L.W, 14); L.inv = 1; let x = L.text('b', n === 'x' ? L.X : n === 'y' ? L.Y : n, 1, y + 13); x = L.text('b', ' =', x, y + 13) - 1; if (this.ed) { L.inv = 0; L.rect(x, y, L.W - x, 14, 0); this.ed.draw(x, y, L.W - x, 14, A.blink); L.invert(x, y, L.W - x, 14); } else { const v = cx.vars[n] || E.num(0); const r = mkRow(E.isC(v) ? F.cplxRow(v, 'dec', { math: false }) : linForm(v) || F.decRow(v.v, false)); L.measure(r, 'b'); L.paint(r, x, y + 13); L.inv = 0; } L.inv = 0; }
  key(k) {
    if (isTyping(k) || (this.ed && ['L', 'R', 'DEL', 'INS', 'UNDO'].includes(k)) || ['CONST', 'CONV', 'RECALL'].includes(k)) { if (!this.ed) this.ed = new L.Editor(true); edit(this.ed, k); return; }
    if (k === 'OPTN') { if (!this.ed) this.ed = new L.Editor(true); A.ovl.push(new Menu([MATHPAGE(this.ed)])); return; }
    if (k === 'AC') { A.ovl.pop(); this.calc.ed.end(); return; } const n = this.names; const commit = () => { if (this.ed && !this.ed.empty) { const v = evalRow(this.ed.root); if (!E.isN(v) && !E.isC(v)) E.err('Math'); cx.vars[n[this.i]] = v; this.ed = null; return true; } this.ed = null; return false; };
    if (k === 'EQ' || k === 'EQ~') { const did = commit(); if (did) { if (this.i < n.length - 1) this.i++; } else if (this.solve) this.run(n[this.i]); else if (this.i < n.length - 1) this.i++; else this.run(); return; }
    if (k === 'U') { commit(); if (this.i > 0) this.i--; } if (k === 'D') { commit(); if (this.i < n.length - 1) this.i++; }
  }
}
class SolveRes { constructor(calc, n, s) { Object.assign(this, { calc, n, s }); } draw() { this.calc.drawInput(this.calc.ed.root, null, 34); const V = this.n === 'x' ? L.X : this.n === 'y' ? L.Y : this.n; L.text('b', V + '=', 1, T + 47); drawResult(mkRow(F.decRow(this.s.x, true)), T + 47); L.text('b', 'L−R=', 1, T + 61); { const r = mkRow(F.decRow(this.s.d, true)); drawResult(r, T + 61, L.measure(r, 'b').w > 140 ? 'm' : 'b'); }; }
  store(n) { cx.vars[n] = E.flt(this.s.x); }
  key(k) { if (k === 'EQ') A.ovl.pop(); else if (k === 'AC') { A.ovl.pop(); A.ovl.pop(); this.calc.ed.end(); } else if (k === 'L' || k === 'R') { A.ovl.pop(); A.ovl.pop(); } else if (isTyping(k)) { A.ovl.pop(); A.ovl.pop(); this.calc.ed = this.calc.newEd(); this.calc.key(k); } } }

/* ---------- QR ---------- */
function qrText() { const t = A.ovl.filter(o => !(o instanceof Menu)).pop() || A.scr; let s = ''; try { if (t.qr) s = t.qr(); else if (t instanceof Calc && t.st === 'res' && cx.mode !== 'base') s = F.flat(t.cur.row) + ' = ' + F.flat(t.rowOf(t.cur.res)); else if (t instanceof ErrScreen) s = t.e.type; } catch (e) { s = ''; } return 'MAGPIE ' + MODE_NAMES[A.mode - 1] + (s ? '\n' + s : ''); }
class QrScreen {
  constructor(txt) { this.v = A.S.qr; this.pages = []; const b = [...unescape(encodeURIComponent(txt))].map(x => x.charCodeAt(0)), cap = Qr.capacity(this.v); for (let i = 0; i < b.length; i += cap) this.pages.push(b.slice(i, i + cap)); this.p = 0; this.m = this.pages.map(p => Qr.encode(p, this.v)); this.bare = true; }
  draw() { const M = this.m[this.p], n = M.length, z = n < 31 ? 2 : 1, x0 = (L.W - n * z) >> 1, y0 = T + ((63 - n * z) >> 1); M.forEach((r, y) => r.forEach((v, x) => { if (v) L.rect(x0 + x * z, y0 + y * z, z, z); })); L.textR('m', this.p + 1 + '/' + this.pages.length, 191, T + 60); }
  key(k) { if (k === 'AC') A.ovl.pop(); if (k === 'EQ' || k === 'D') this.p = (this.p + 1) % this.pages.length; if (k === 'U') this.p = (this.p + this.pages.length - 1) % this.pages.length; }
}

/* ---------- persistence ---------- */
const enc = (k, v) => typeof v === 'bigint' ? { $b: v.toString() } : v, dec = (k, v) => v && v.$b !== undefined ? BigInt(v.$b) : v;
let store = null; try { store = typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { store = null; }
function save() { if (!store) return; try { store.setItem('magpie', JSON.stringify({ S: A.S, contrast: A.contrast, mode: A.mode, vars: cx.vars, ans: cx.ans, preans: cx.preans, mats: cx.mats, vcts: cx.vcts }, enc)); } catch (e) { /* storage full or blocked: keep running */ } }
function boot() { let d = null; try { d = store && JSON.parse(store.getItem('magpie'), dec); } catch (e) { d = null; } if (d) { Object.assign(A.S, d.S); A.contrast = d.contrast; A.mode = d.mode; Object.assign(cx, { vars: d.vars || {}, ans: d.ans, preans: d.preans, mats: d.mats || {}, vcts: d.vcts || {} }); } bind(); enter(A.mode); draw(); }
Object.assign(A, { press, draw, boot, top, guard, edit, evalRow, evalReal, isTyping, Menu, Dialog, Msg, Calc, ErrScreen, line, drawResult, mkRow, MATHPAGE, colFirst, grid, chunk, tk, math, linForm, scrollbar, IDCH, enter, drawWrap, KEYS, pick });
return A;
})();
if (typeof module !== 'undefined') module.exports = App;
