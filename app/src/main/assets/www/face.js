'use strict';
/* The calculator body: drawn as SVG in the coordinate system of the reference photo (316 units wide), LCD canvas on top. */
(() => {
const VB = [4, 5, 308, 658]; // x, y, w, h of the visible body
const YEL = '#d8d28c', RED = '#cf4a80', BLU = '#5b9be0', PUR = '#8f7fe0', WHT = '#f4f5f7', INK = '#17181c';
const t = (s, x, y, z, fill, o = '') => `<text x="${x}" y="${y}" font-size="${z}" fill="${fill}" text-anchor="middle" ${o}>${s}</text>`;
const tl = (s, x, y, z, fill, o = '') => `<text x="${x}" y="${y}" font-size="${z}" fill="${fill}" ${o}>${s}</text>`;
const solid = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
const open = (x, y, w, h, f, s = 1) => `<rect x="${x + s / 2}" y="${y + s / 2}" width="${w - s}" height="${h - s}" fill="none" stroke="${f}" stroke-width="${s}"/>`;
const line = (d, f, s = 1.2) => `<path d="${d}" fill="none" stroke="${f}" stroke-width="${s}" stroke-linecap="round" stroke-linejoin="round"/>`;
const ix = (x, y, k, f) => `<g transform="translate(${x} ${y}) scale(${k})">${line('M-4.6 -3.2C-3.6 -5 -2 -4.9 -1.3 -3.2L1.1 2.8C1.8 4.6 3.3 4.7 4.5 2.9', f, 2.1)}${line('M4.3 -3.5C3 -5 1.7 -4.4 .6 -2.7L-1.7 1.4C-2.6 3.3 -3.6 4.6 -4.8 3.4', f, 1.3)}</g>`; // cursive x
const iy = (x, y, k, f) => `<g transform="translate(${x} ${y}) scale(${k})">${line('M-4 -3.4C-2.8 -5.2 -1.6 -4.4 -1.5 -2.6C-1.4 .2 -1.6 2.4 .4 2.2C2 2 3.4 -1.6 3.8 -4.4', f, 1.8)}${line('M3.8 -4.4C3.2 .6 2.4 7 -1.2 7.2C-3 7.2 -3.6 6 -3 5', f, 1.5)}</g>`;
const root = (x, y, w, h, f, s = 1.2) => line(`M${x} ${y + h * .55}l1.3 -.8l1.9 ${h * .42}l2.3 ${-h * .98}h${w - 5.5}`, f, s);
const fracI = (x, y, f, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">${solid(-3.4, -8, 6.8, 5, f)}${solid(-6, -.8, 12, 1.4, f)}${open(-3.4, 2.6, 6.8, 5.2, f, 1.1)}</g>`;
const integ = (x, y, f) => line(`M${x + 4.4} ${y - 6}c-1.9 -1.2 -2.6 .2 -2.9 2.2l-1 6.8c-.3 2 -1 3.2 -2.8 2.2`, f, 1.3);

/* ---------- key table ---------- */
const K = []; const add = (id, x, y, w, h, kind, label, up, name, corner) => K.push({ id, x, y, w, h, kind, label, up, name, corner });
const RX = [23, 69.5, 116, 162.5, 209, 255.5], RW = 37.5, RH = 21.5;
const cap = (s, z = 12.4) => (cx, cy, f) => t(s, cx, cy + z * .345, z, f, 'font-weight="700"');
const Y = (s, x, y, z = 7.6, a = '') => tl(s, x, y, z, YEL, 'font-weight="600" ' + a), YC = (s, x, y, z = 7.6) => t(s, x, y, z, YEL, 'font-weight="600"');
const brk = (x, y, w, c2 = BLU) => line(`M${x} ${y + 3.6}v-2.6h2M${x + w} ${y + 3.6}v-2.6h-2`, c2, .9);
const alpha = (s, x, y) => brk(x - 5.6, y - 2.4, 11.2) + t(s, x, y, 7.4, RED, 'font-weight="600"');
const row = (i, y, id, label, up, name, corner) => add(id, RX[i], y, RW, RH, 'fn', label, up, name, corner);
row(0, 308.3, 'optn', cap('OPTN', 12), () => YC('QR', 41.5, 304), 'Option', 'tl');
row(1, 308.3, 'calc', cap('CALC', 12), () => Y('SOLVE', 69.5, 304) + tl('=', 97.5, 304, 9, RED, 'font-weight="600"'), 'Calc');
row(4, 308.3, 'integ', (x, y, f) => integ(x - 8.6, y, f) + open(x - 3.4, y - 7.4, 4.8, 5.4, f, 1.1) + open(x - 6.4, y + 1.4, 4.8, 5.4, f, 1.1) + solid(x + 2.2, y - 2, 9.4, 5, f), () => t('d', 217, 299.6, 6, YEL, 'font-weight="600"') + solid(213, 300.6, 8.4, .7, YEL) + t('dx', 217.2, 306, 6, YEL, 'font-weight="600"') + solid(222.6, 298.6, 4.8, 3.8, YEL) + t(':', 239.5, 303.4, 9, RED, 'font-weight="600"'), 'Integral');
row(5, 308.3, 'x', (x, y, f) => ix(x, y + .4, 1.15, f), () => open(270.4, 293, 4.4, 3, YEL, .8) + t('Σ', 272.6, 302.8, 7.6, YEL, 'font-weight="600"') + open(270.4, 303.6, 4.4, 3, YEL, .8) + solid(277, 298.6, 5.6, 3.6, YEL), 'x', 'tr');
row(0, 346, 'frac', (x, y, f) => fracI(x, y, f), () => solid(33.4, 336.6, 5, 3.8, YEL) + fracI(45.4, 338.4, YEL, .62), 'Fraction');
row(1, 346, 'sqrt', (x, y, f) => root(x - 7, y - 5.6, 14.4, 11.6, f, 1.5) + solid(x + .8, y - 1.8, 5.8, 6.4, f), () => tl('3', 81.4, 337.6, 5, YEL, 'font-weight="600"') + root(83.6, 333.6, 10.6, 8.2, YEL, 1) + solid(89.6, 336.6, 4, 4.4, YEL), 'Square root');
row(2, 346, 'sq', (x, y, f) => ix(x - 3, y + 1.8, 1.05, f) + t('2', x + 5, y - 1, 8.6, f, 'font-weight="600"'), () => ix(120, 339, .68, YEL) + t('3', 126, 337, 5.6, YEL, 'font-weight="600"') + tl('DEC', 137, 341.6, 7.4, BLU, 'font-weight="600"'), 'Square');
row(3, 346, 'pow', (x, y, f) => ix(x - 3, y + 1.8, 1.05, f) + solid(x + 3.6, y - 6, 5, 5, f), () => solid(163.4, 333.6, 3.2, 3.2, YEL) + root(166, 333.8, 10.6, 8.2, YEL, 1) + open(171.8, 336.6, 4.2, 4.6, YEL, .8) + tl('HEX', 182.6, 341.6, 7.4, BLU, 'font-weight="600"'), 'Power');
row(4, 346, 'log', (x, y, f) => t('log', x - 4.4, y + 4, 11.8, f, 'font-weight="700"') + solid(x + 4.8, y + .8, 3.4, 4.4, f) + open(x + 9.2, y - 4.6, 4.6, 9, f, 1), () => Y('10', 210.6, 341.6, 7.4) + solid(219.4, 334, 3.4, 3.4, YEL) + tl('BIN', 231, 341.6, 7.4, BLU, 'font-weight="600"'), 'Log base');
row(5, 346, 'ln', cap('ln', 12.4), () => t('e', 260, 341.4, 9, YEL, 'font-weight="600" font-style="italic"') + solid(263.6, 334, 3.4, 3.4, YEL) + tl('OCT', 277.6, 341.6, 7.4, BLU, 'font-weight="600"'), 'Natural log');
row(0, 383.7, 'neg', (x, y, f) => t('(', x - 7.6, y + 3.8, 13, f, 'font-weight="600"') + t(')', x + 7.6, y + 3.8, 13, f, 'font-weight="600"') + solid(x - 4.6, y - .7, 9.2, 1.6, f), () => Y('log', 26.4, 379.6) + alpha('A', 52, 379.6), 'Negative');
row(1, 383.7, 'dms', (x, y, f) => `<circle cx="${x - 9}" cy="${y - .4}" r="2" fill="none" stroke="${f}" stroke-width="1.4"/>` + [-2.4, 5, 8.8].map(d => line(`M${x + d} ${y - 1.4}q.6 1.6 -1.2 3.4`, f, 1.9)).join(''), () => Y('FACT', 69.4, 379.6, 7.4) + alpha('B', 98.6, 379.6), 'Degrees minutes seconds');
row(2, 383.7, 'inv', (x, y, f) => ix(x - 4, y + 1.8, 1.05, f) + t('-1', x + 5, y - 1.4, 7.8, f, 'font-weight="600"'), () => ix(121, 377, .7, YEL) + t('!', 127.6, 379.8, 8.4, YEL, 'font-weight="600"') + alpha('C', 144.6, 379.6), 'Reciprocal');
const trig = (i, id, s, l) => row(i, 383.7, id, cap(s, 12.4), () => { const x = RX[i] + (i === 3 ? 1.4 : .4); return Y(s, x, 379.6, 7.4) + tl('-1', x + (s === 'sin' ? 9.6 : 11), 376.6, 5, YEL, 'font-weight="600"') + alpha(l, RX[i] + 29, 379.6); }, s);
trig(3, 'sin', 'sin', 'D'); trig(4, 'cos', 'cos', 'E'); trig(5, 'tan', 'tan', 'F');
row(0, 421.6, 'sto', cap('STO', 12), () => YC('RECALL', 41.6, 417.4, 7.4), 'Store', 'bl');
row(1, 421.6, 'eng', cap('ENG', 12), () => brk(71, 414.4, 11.5, PUR) + line('M80 412.6l-4.6 4.6h5', PUR, .9) + line('M95 415h-7.4M90 412.6l-2.6 2.4l2.6 2.4', YEL, 1.1) + brk(98.4, 414.4, 8, PUR) + t('i', 102.4, 417.6, 8, PUR, 'font-weight="600" font-style="italic"'), 'Engineering');
row(2, 421.6, 'lp', cap('(', 13), () => YC('Abs', 134.8, 417.4), 'Open bracket'); row(3, 421.6, 'rp', cap(')', 13), () => line('M169.6 414.6q.6 1.6 -1.2 3', YEL, 1.6) + ix(192.6, 415, .68, RED), 'Close bracket');
row(4, 421.6, 'sd', (x, y, f) => t('S', x - 10.4, y + 4.2, 12, f, 'font-weight="700"') + t('D', x + 10.8, y + 4.2, 12, f, 'font-weight="700"') + `<path d="M${x - 6} ${y}l4 -3.4v2h4.4v-2l4 3.4l-4 3.4v-2h-4.4v2z" fill="none" stroke="${f}" stroke-width="1"/>`, () => { const a = (x, y, s) => t(s, x, y, 5, YEL, 'font-weight="600"'); return a(210.4, 416.8, 'a') + a(214.6, 414, 'b') + solid(212.4, 414.7, 4.4, .6, YEL) + a(214.6, 418.8, 'c') + line('M219 414.7h5.4M220.4 413.2l-1.6 1.5l1.6 1.5M223 413.2l1.6 1.5l-1.6 1.5', YEL, .7) + a(228.6, 414, 'd') + solid(226.4, 414.7, 4.4, .6, YEL) + a(228.6, 418.8, 'c') + iy(240.4, 414.6, .66, RED); }, 'Fraction decimal toggle');
row(5, 421.6, 'mplus', cap('M+', 12), () => Y('M−', 257, 417.4, 7.4) + t('M', 285.6, 417.4, 7.4, RED, 'font-weight="600"'), 'M plus', 'br');
const NX = [22, 78, 134, 190, 246], NW = 47, NH = 31.5; const big = s => (x, y, f) => t(s, x, y + 6.6, 19.5, f, 'font-weight="500"');
const nk = (i, y, id, label, up, name, corner, kind = 'num') => add(id, NX[i], y, NW, NH, kind, label, up, name, corner);
nk(0, 462, 7, big('7'), () => YC('CONST', 45.5, 458), '7', 'tl'); nk(1, 462, 8, big('8'), () => YC('CONV', 101.5, 458), '8'); nk(2, 462, 9, big('9'), () => YC('RESET', 157.5, 458), '9');
nk(3, 462, 'del', cap('DEL', 17), () => Y('INS', 193.4, 458) + tl('UNDO', 215, 458, 7.4, RED, 'font-weight="600"'), 'Delete', '', 'blue'); nk(4, 462, 'ac', cap('AC', 17), () => YC('OFF', 269.5, 458), 'All clear', 'tr', 'blue');
nk(0, 508, 4, big('4'), null, '4'); nk(1, 508, 5, big('5'), null, '5'); nk(2, 508, 6, big('6'), null, '6');
const cr = (x, y, f) => line(`M${x - 5.6} ${y - 5.6}l11.2 11.2M${x + 5.6} ${y - 5.6}l-11.2 11.2`, f, 1.7), pl = (x, y, f) => line(`M${x - 7.4} ${y}h14.8M${x} ${y - 7.4}v14.8`, f, 1.7), mi = (x, y, f) => line(`M${x - 7.6} ${y}h15.2`, f, 1.7);
nk(3, 508, 'mul', cr, () => t('<tspan font-style="italic">n</tspan>P<tspan font-style="italic">r</tspan>', 213.5, 504, 7.6, YEL, 'font-weight="600"'), 'Multiply'); nk(4, 508, 'div', (x, y, f) => mi(x, y, f) + `<circle cx="${x}" cy="${y - 5}" r="1.7" fill="${f}"/><circle cx="${x}" cy="${y + 5}" r="1.7" fill="${f}"/>`, () => t('<tspan font-style="italic">n</tspan>C<tspan font-style="italic">r</tspan>', 269.5, 504, 7.6, YEL, 'font-weight="600"'), 'Divide');
nk(0, 554, 1, big('1'), null, '1'); nk(1, 554, 2, big('2'), null, '2'); nk(2, 554, 3, big('3'), null, '3'); nk(3, 554, 'add', pl, () => YC('Pol', 213.5, 550), 'Plus'); nk(4, 554, 'sub', mi, () => YC('Rec', 269.5, 550), 'Minus');
nk(0, 600, 0, big('0'), () => YC('Rnd', 45.5, 596), '0', 'bl'); nk(1, 600, 'dot', (x, y, f) => `<circle cx="${x}" cy="${y}" r="2.8" fill="${f}"/>`, () => Y('Ran#', 78, 596, 7.4) + tl('RanInt', 101.6, 596, 7.4, RED, 'font-weight="600"'), 'Decimal point');
nk(2, 600, 'exp', (x, y, f) => line(`M${x - 17.4} ${y - .4}l6 6M${x - 11.4} ${y - .4}l-6 6`, f, 1.3) + t('10', x - 1.4, y + 6.2, 17, f, 'font-weight="500"') + ix(x + 13.4, y - 5.2, .82, f), () => t('π', 142, 596, 9, YEL, 'font-weight="600"') + t('e', 173, 596, 9.4, RED, 'font-weight="600" font-style="italic"'), 'Times ten to the power'); nk(3, 600, 'ans', (x, y, f) => t('Ans', x, y + 5.8, 16.4, f, 'font-weight="500"'), () => YC('%', 213.5, 596, 8.4), 'Answer'); nk(4, 600, 'eq', (x, y, f) => line(`M${x - 7.6} ${y - 3}h15.2M${x - 7.6} ${y + 3}h15.2`, f, 1.8), () => line('M265 591.4q2.4 -2.2 4.6 0t4.6 0M265 594.6q2.4 -2.2 4.6 0t4.6 0', YEL, 1.1), 'Equals', 'br');
for (const [id, x, n] of [['shift', 40.5, 'Shift'], ['alpha', 82, 'Alpha'], ['menu', 233, 'Menu'], ['on', 274.5, 'On']]) add(id, x - 13, 253.4, 26, 26, 'round', null, null, n);

/* ---------- drawing ---------- */
function rrect(x, y, w, h, r, corner) { const R = { tl: r, tr: r, br: r, bl: r }; if (corner) R[corner] = r * 3.6; return `M${x + R.tl} ${y}H${x + w - R.tr}Q${x + w} ${y} ${x + w} ${y + R.tr}V${y + h - R.br}Q${x + w} ${y + h} ${x + w - R.br} ${y + h}H${x + R.bl}Q${x} ${y + h} ${x} ${y + h - R.bl}V${y + R.tl}Q${x} ${y} ${x + R.tl} ${y}Z`; }
const G = (id, st, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${st.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const BODY = 'M5 46C6 24 20 13 42 11.4C110 5 206 5 274 11.4C296 13 310 24 311 46L311 610C310.4 636 300 651 276 653.6C200 660 116 660 40 653.6C16 651 5.6 636 5 610Z';
function defs() {
  const zz = []; // woven chevron texture: two interlocked columns per tile
  for (const [ox, dir, oy] of [[0, 1, 0], [6, -1, 2]]) for (let k = -1; k < 3; k++) { const y = oy + k * 4.6, a = dir > 0 ? [0, 0, 6, 3.2] : [0, 3.2, 6, 0]; zz.push(`<path d="M${ox + a[0]} ${y + a[1]}L${ox + a[2]} ${y + a[3]}v1.5L${ox + a[0]} ${y + a[1] + 1.5}z" fill="#5b5e69" fill-opacity=".5"/><path d="M${ox + a[0]} ${y + a[1] + 1.5}L${ox + a[2]} ${y + a[3] + 1.5}v1L${ox + a[0]} ${y + a[1] + 2.5}z" fill="#0c0d11" fill-opacity=".62"/>`); }
  const cone = [...Array(48)].map((_, i) => { const a0 = i * 7.5 - 90, m = Math.pow(Math.abs(Math.cos((a0 + 58) * Math.PI / 180)), 3) * .7 + Math.pow(Math.abs(Math.cos((a0 - 20) * Math.PI / 180)), 10) * .3; const v = Math.round(134 + 121 * Math.min(1, m * 1.35)); const p = d => `${(11.4 * Math.cos(d * Math.PI / 180)).toFixed(2)} ${(11.4 * Math.sin(d * Math.PI / 180)).toFixed(2)}`; return `<path d="M0 0L${p(a0)}A11.4 11.4 0 0 1 ${p(a0 + 8.2)}Z" fill="rgb(${v},${v},${Math.min(255, v + 3)})"/>`; }).join('');
  return `<defs><pattern id="weave" width="12" height="9.2" patternUnits="userSpaceOnUse">${zz.join('')}</pattern><g id="spun">${cone}<circle r="10.8" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width=".7"/></g>
  ${G('body', [[0, '#43464f'], [.1, '#353740'], [.55, '#30323b'], [1, '#2a2c34']])}${G('edge', [[0, '#000', ], [.02, '#16171b'], [.98, '#16171b'], [1, '#000']], 1, 0)}${G('fn', [[0, '#434951'], [.16, '#2c3238'], [.8, '#23282d'], [1, '#14171a']])}${G('num', [[0, '#ffffff'], [.75, '#f3f3f8'], [1, '#d9dae4']])}${G('blue', [[0, '#4a68b0'], [.14, '#2b4595'], [.8, '#243b86'], [1, '#182a66']])}
  ${G('p1', [[0, '#f4f4f6'], [.35, '#b9bac0'], [.7, '#6b6c74'], [1, '#8f9097']], 1, .35)}${G('p2', [[0, '#7b7d86'], [.5, '#8b8d95'], [.8, '#e6e6ea'], [1, '#ffffff']], 1, .5)}${G('p3', [[0, '#d9dade'], [.3, '#9b9da5'], [1, '#6d6f78']], .4, 1)}${G('p4', [[0, '#8b8d95'], [.6, '#9d9fa6'], [1, '#f5f5f7']], .4, 1)}
  ${G('bez', [[0, '#050506'], [.72, '#0b0c0f'], [.9, '#2c2d33'], [1, '#0a0a0c']])}${G('sol', [[0, '#2f1d1e'], [.5, '#281819'], [1, '#231415']], 1, 1)}${G('glass', [[0, '#c4d3cb'], [.06, '#d6e4dc'], [1, '#d8e5de']])}</defs>`;
}
function keySvg(k) {
  const cx = k.x + k.w / 2, cy = k.y + k.h / 2; let g;
  if (k.kind === 'round') g = `<circle cx="${cx}" cy="${cy}" r="13.6" fill="#050506"/><g class="cap"><use href="#spun" x="${cx}" y="${cy}"/></g>`;
  else {
    const r = k.kind === 'fn' ? 3 : 3.4, ink = k.kind === 'num' ? INK : WHT; const sh = `<path d="${rrect(k.x - .9, k.y - .5, k.w + 1.8, k.h + 2.6, r + .8, k.corner)}" fill="#08090b" fill-opacity=".9"/>`;
    g = sh + `<g class="cap"><path d="${rrect(k.x, k.y, k.w, k.h, r, k.corner)}" fill="url(#${k.kind})"/><path d="${rrect(k.x + .5, k.y + .5, k.w - 1, k.h - 1, r - .4, k.corner)}" fill="none" stroke="#fff" stroke-opacity="${k.kind === 'num' ? .9 : .16}" stroke-width=".7"/>${k.label(cx, cy, ink)}</g>`;
  }
  return `<g class="key" data-k="${k.id}" role="button" aria-label="${k.name}">${g}</g>`;
}
const PAD = { // four cursor segments around (157, 285.2)
  up: ['M134.6 263.8Q146 254.6 157 254.2Q168 254.6 179.4 263.8L169 278.4Q157 264.6 145 278.4Z', 'p1'], down: ['M136.4 307.4L146.2 292.4Q157 303.4 167.8 292.4L178.8 307Q168 315.4 157 316Q146.6 315.6 136.4 307.4Z', 'p2'],
  left: ['M128.4 267.8L139 282.6Q137.6 285.4 139.6 288.4L127.4 303.2Q111.6 293.4 110.6 286.6Q111.6 279 128.4 267.8Z', 'p3'], right: ['M187.4 268.6Q204.6 280.6 205 287Q204.4 293.6 188.2 302.4L175.6 288.6Q177.6 285.4 175.8 282.6Z', 'p4']
};
function svg() {
  const lab = (s, x, y, f, z = 7.8) => t(s, x, y, z, f, 'font-weight="600" letter-spacing=".25"');
  const pad = `<path d="M106 285.6C106 277 122 264 139 254C150 247.6 164 247.6 175 254C192 264 209 277 209 285.6C209 294 192 307 175 317C164 323 150 323 139 317C122 307 106 294 106 285.6Z" fill="#060608" stroke="#4d4f57" stroke-width=".9"/><path d="M108.4 285.6C108.4 278 123 266 140 256.4C151 250.4 163 250.4 174 256.4C191 266 206.6 278 206.6 285.6C206.6 293 191 305 174 314.6C163 320.4 151 320.4 140 314.6C123 305 108.4 293 108.4 285.6Z" fill="#020203"/>`
    + Object.entries(PAD).map(([id, [d, g]]) => `<g class="key" data-k="${id}" role="button" aria-label="${id}"><g class="cap"><path d="${d}" fill="url(#${g})" stroke="#e9e9ee" stroke-opacity=".5" stroke-width=".6" stroke-linejoin="round"/></g></g>`).join('');
  const brand = `<text x="75" y="45" font-family="Krona" font-size="13.6" fill="#fdfdfd" text-anchor="middle" textLength="74" lengthAdjust="spacingAndGlyphs" stroke="#fdfdfd" stroke-width=".35">MAGPIE</text>` + t('mp-991', 75, 68.6, 10.6, '#f3f3f5', 'font-weight="600" letter-spacing=".4"') + t('SCIENTIFIC', 75.8, 83, 11, '#b8386e', 'font-weight="500" letter-spacing="2.2"');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VB.join(' ')}" font-family="Saira, 'Roboto Condensed', sans-serif">${defs()}
  <path d="${BODY}" fill="url(#body)"/><path d="${BODY}" fill="url(#weave)"/><path d="${BODY}" fill="none" stroke="#050506" stroke-width="2.2"/><path d="M12 48C13 29 24 19 43 17.4C110 11 206 11 273 17.4C292 19 303 29 304 48" fill="none" stroke="#777a85" stroke-opacity=".35" stroke-width="1"/>
  ${brand}<path d="${rrect(136.6, 22, 143, 64.4, 6)}" fill="#0b0b0d"/><path d="${rrect(139, 24.2, 138.4, 60, 3.6)}" fill="url(#sol)"/>${[173.6, 208.2, 242.8].map(x => `<path d="M${x} 24.6v59.2" stroke="#1c1011" stroke-width=".5"/>`).join('')}<path d="M139 28L139 84.2L170 24.2H143Q139 24.2 139 28Z" fill="#fff" fill-opacity=".025"/>
  <path d="M24 94Q157 90.4 292 94Q297.6 94.6 298 100L298 205Q297 216.6 286 218.4Q157 224 30 218.4Q19 216.6 18 205L18 100Q18.4 94.6 24 94Z" fill="url(#bez)" stroke="#000" stroke-width="1"/><path d="M23 208Q30 214 60 215Q157 219 256 215Q286 214 293 208" fill="none" stroke="#8d8f98" stroke-opacity=".35" stroke-width="1.2"/>
  <path d="${rrect(30, 101, 256, 103, 6)}" fill="#000"/><path d="${rrect(31.4, 102.4, 253.2, 100.4, 5)}" fill="url(#glass)"/>
  ${lab('SHIFT', 40.5, 246.6, YEL)}${lab('ALPHA', 82, 246.6, RED)}${tl('MENU', 209, 246.6, 7.8, WHT, 'font-weight="600" letter-spacing=".25"')}${tl('SETUP', 233.4, 246.6, 7.8, YEL, 'font-weight="600" letter-spacing=".25"')}${lab('ON', 274.5, 246.6, WHT)}
  ${pad}${K.map(k => k.up ? k.up() : '').join('')}${K.map(keySvg).join('')}</svg>`;
}

/* ---------- LCD ---------- */
const LX = 41, LY = 108.2, LW = 234, DOT = LW / 192, LH = 72 * DOT; // LCD dot field in body units
const root0 = document.getElementById('calc'); root0.innerHTML = svg() + '<canvas id="lcd" role="img" aria-label="Display"></canvas>'; const cv = document.getElementById('lcd'), g = cv.getContext('2d'); let dpr = 1, S = 1, last = null;
function layout() {
  const w = innerWidth, h = innerHeight, k = Math.min(w / VB[2], h / VB[3]); root0.style.width = VB[2] * k + 'px'; root0.style.height = VB[3] * k + 'px'; dpr = devicePixelRatio || 1;
  cv.style.left = (LX - VB[0]) * k + 'px'; cv.style.top = (LY - VB[1]) * k + 'px'; cv.style.width = LW * k + 'px'; cv.style.height = LH * k + 'px'; cv.width = Math.round(LW * k * dpr); cv.height = Math.round(LH * k * dpr); S = cv.width / 192; if (last) paint(last);
}
function paint(buf) {
  last = buf; g.clearRect(0, 0, cv.width, cv.height); if (App.off) return; const c = App.contrast, edges = []; for (let i = 0; i <= 192; i++) edges.push(Math.round(i * S)); const gap = S >= 3.6 ? Math.max(.35, S * .1) : 0;
  const pass = (off, style) => { g.fillStyle = style; g.beginPath(); for (let y = 0; y < 72; y++) for (let x = 0; x < 192; x++) if (buf[y * 192 + x]) g.rect(edges[x] + off, edges[y] + off, edges[x + 1] - edges[x] - gap, edges[y + 1] - edges[y] - gap); g.fill(); };
  if (c > 5) { g.fillStyle = `rgba(30,42,38,${(c - 5) * .03})`; g.fillRect(0, 0, cv.width, cv.height); } pass(S * .42, `rgba(40,60,52,${.05 + c * .013})`); pass(0, `rgba(16,22,24,${Math.min(1, .42 + c * .1)})`);
}
App.hooks.paint = buf => paint(buf);

/* ---------- input ---------- */
const els = {}; root0.querySelectorAll('.key').forEach(e => { els[e.dataset.k] = e; }); const boxes = K.map(k => ({ id: String(k.id), x: k.x, y: k.y, w: k.w, h: k.h }));
function hit(e) { // forgiving hit test: nearest key within a few units
  const r = root0.getBoundingClientRect(), k = VB[2] / r.width, x = (e.clientX - r.left) * k + VB[0], y = (e.clientY - r.top) * k + VB[1];
  if (y > 246 && y < 324 && x > 103 && x < 212) { const dx = (x - 157) / 51, dy = (y - 285.5) / 36; if (Math.abs(dx) + Math.abs(dy) < 1.35) return Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up'; }
  let best = null, bd = 6.5; for (const b of boxes) { const dx = Math.max(b.x - x, 0, x - b.x - b.w), dy = Math.max(b.y - y, 0, y - b.y - b.h), d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = b.id; } } return best;
}
const held = new Map(); let rep = null;
const buzz = () => { try { if (window.MagpieHost) MagpieHost.tick(); } catch (e) { /* no host */ } };
root0.addEventListener('pointerdown', e => { const id = hit(e); if (!id) return; e.preventDefault(); held.set(e.pointerId, id); els[id].classList.add('down'); buzz(); App.press(id); clearTimeout(rep); if (['left', 'right', 'up', 'down', 'del'].includes(id)) { const go = () => { App.press(id); rep = setTimeout(go, 90); }; rep = setTimeout(go, 480); } });
const up = e => { const id = held.get(e.pointerId); if (id === undefined) return; held.delete(e.pointerId); clearTimeout(rep); setTimeout(() => els[id].classList.remove('down'), 45); }; addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('contextmenu', e => e.preventDefault());
const KB = { Enter: 'eq', '=': 'eq', Backspace: 'del', Delete: 'del', Escape: 'ac', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', '+': 'add', '-': 'sub', '*': 'mul', '/': 'div', '.': 'dot', '(': 'lp', ')': 'rp', '^': 'pow', x: 'x', s: 'sin', c: 'cos', t: 'tan', l: 'ln', m: 'menu', o: 'optn', f: 'frac', r: 'sqrt', Shift: 'shift', Alt: 'alpha' };
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey) return; const id = /^\d$/.test(e.key) ? e.key : KB[e.key]; if (!id) return; e.preventDefault(); els[id].classList.add('down'); setTimeout(() => els[id].classList.remove('down'), 90); App.press(id); });
addEventListener('resize', layout);
setInterval(() => { if (App.off || document.hidden) return; if (Date.now() - App.last > 600000) { App.off = true; App.ovl = []; App.draw(); return; } App.blink = !App.blink; App.draw(); }, 500); // cursor blink + 10 minute auto power off
// SHIFT AC (OFF) closes the app, after a moment for the key press and blank display to be seen
App.hooks.off = () => setTimeout(() => { try { if (window.MagpieHost && App.off) MagpieHost.quit(); } catch (e) { /* no host */ } }, 200);
App.last = Date.now(); App.boot(); layout();
})();
