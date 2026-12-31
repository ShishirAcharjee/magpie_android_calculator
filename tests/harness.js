// Loads the app sources in one shared scope, presses keys, and reads the screen state.
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '../app/src/main/assets/www');
module.exports = () => {
  const src = ['fonts', 'engine', 'lcd', 'data', 'qr', 'format', 'app', 'modes'].map(f => fs.readFileSync(path.join(dir, f + '.js'), 'utf8').replace("'use strict';", '')).join('\n;\n');
  const ctx = vm.createContext({ console, setTimeout, unescape, encodeURIComponent });
  vm.runInContext(src + '\n;globalThis.R={App,Eng,Lcd,Fmt,Qr};', ctx, { filename: 'magpie.js' }); const { App, Eng, Lcd, Fmt, Qr } = ctx.R; App.boot();
  const press = keys => { for (const k of keys.trim().split(/\s+/)) { if (/^\d{2,}$/.test(k)) [...k].forEach(d => App.press(d)); else if (k[0] === '^') { App.press('shift'); App.press(k.slice(1)); } else if (k[0] === '@') { App.press('alpha'); App.press(k.slice(1)); } else App.press(k); } };
  const lcd = () => { const o = []; for (let y = 0; y < Lcd.H; y++) { let s = ''; for (let x = 0; x < Lcd.W; x++) s += Lcd.buf[y * Lcd.W + x] ? '#' : ' '; o.push(s); } return o; };
  const result = () => { const t = App.top(); if (t.e) return t.e.type; if (t.lines && Array.isArray(t.lines)) return t.lines[0]; if (t.items && t.row) return Fmt.flat(t.row(t.items[t.i])); if (t.iv) return Fmt.flat(t.row()); if (t.s && t.n) return Fmt.flat(Fmt.decRow(t.s.x, true)); if (t.st === 'res') return typeof t.lines === 'function' ? t.lines().join('') : Fmt.flat(t.rowOf(t.cur.res)); return '<' + (t.ed ? Fmt.flat(t.ed.root) : t.constructor.name) + '>'; };
  return { App, Eng, Lcd, Fmt, Qr, press, lcd, result, reset() { App.off = false; press('on ^9 3 eq ac'); App.ovl.length = 0; App.enter(1); } };
};
