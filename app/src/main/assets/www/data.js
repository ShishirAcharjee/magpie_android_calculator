'use strict';
/* Scientific constants (CODATA 2010) and metric conversions (NIST SP 811), per the user's guide reference sheet. */
const Data = (() => {
const C = (sym, v) => ({ s: Array.isArray(sym) ? sym : [[sym, '']], v });
const s = (a, b) => [[a, ''], [b, 'sub']];
const CONST_CATS = [
  ['Universal', [C('h', '6.62606957e-34'), C('ħ', '1.054571726e-34'), C(s('c', '0'), '299792458'), C(s('ε', '0'), '8.854187817e-12'), C(s('μ', '0'), '1.2566370614e-6'), C(s('Z', '0'), '376.730313461'), C('G', '6.67384e-11'), C(s('l', 'P'), '1.616199e-35'), C(s('t', 'P'), '5.39106e-44')]],
  ['Electromagnetic', [C(s('μ', 'N'), '5.05078353e-27'), C(s('μ', 'B'), '9.27400968e-24'), C('e', '1.602176565e-19'), C(s('Φ', '0'), '2.067833758e-15'), C(s('G', '0'), '7.7480917346e-5'), C(s('K', 'J'), '4.8359787e14'), C(s('R', 'K'), '25812.8074434')]],
  ['Atomic&Nuclear', [C(s('m', 'p'), '1.672621777e-27'), C(s('m', 'n'), '1.674927351e-27'), C(s('m', 'e'), '9.10938291e-31'), C(s('m', 'μ'), '1.883531475e-28'), C(s('a', '0'), '5.2917721092e-11'), C('α', '7.2973525698e-3'), C(s('r', 'e'), '2.8179403267e-15'), C(s('λ', 'C'), '2.4263102389e-12'), C(s('γ', 'p'), '267522200.5'), C(s('λ', 'Cp'), '1.32140985623e-15'), C(s('λ', 'Cn'), '1.3195909068e-15'), C(s('R', '∞'), '10973731.568539'), C(s('μ', 'p'), '1.410606743e-26'), C(s('μ', 'e'), '-9.28476430e-24'), C(s('μ', 'n'), '-9.6623647e-27'), C(s('μ', 'μ'), '-4.49044807e-26'), C(s('m', 'τ'), '3.16747e-27')]],
  ['Physico-Chem', [C('u', '1.660538921e-27'), C('F', '96485.3365'), C(s('N', 'A'), '6.02214129e23'), C('k', '1.3806488e-23'), C(s('V', 'm'), '0.022710953'), C('R', '8.3144621'), C(s('c', '1'), '3.74177153e-16'), C(s('c', '2'), '0.014387770'), C('σ', '5.670373e-8')]],
  ['Adopted Values', [C('g', '9.80665'), C('atm', '101325'), C(s('R', 'K-90'), '25812.807'), C(s('K', 'J-90'), '4.835979e14')]],
  ['Other', [C('t', '273.15')]]
];
const pair = (a, b, k) => [{ a, b, k, d: 0 }, { a: b, b: a, k, d: 1 }];
const CONV_CATS = [
  ['Length', [...pair('in', 'cm', '2.54'), ...pair('ft', 'm', '0.3048'), ...pair('yd', 'm', '0.9144'), ...pair('mile', 'km', '1.609344'), ...pair('n mile', 'm', '1852'), ...pair('pc', 'km', '3.085678e13')]],
  ['Area', pair('acre', 'm²', '4046.873')],
  ['Volume', [...pair('gal(US)', 'L', '3.785412'), ...pair('gal(UK)', 'L', '4.54609')]],
  ['Mass', [...pair('oz', 'g', '28.34952'), ...pair('lb', 'kg', '0.4535924')]],
  ['Velocity', pair('km/h', 'm/s', [5, 18])],
  ['Pressure', [...pair('atm', 'Pa', '101325'), ...pair('mmHg', 'Pa', '133.3224'), ...pair('kgf/cm²', 'Pa', '98066.5'), ...pair('lbf/in²', 'kPa', '6.894757')]],
  ['Energy', [...pair('kgf·m', 'J', '9.80665'), { a: 'J', b: 'cal', k: '4.1858', d: 1 }, { a: 'cal', b: 'J', k: '4.1858', d: 0 }]],
  ['Power', pair('hp', 'kW', '0.7456999')],
  ['Temperature', [{ a: '°F', b: '°C', t: 'FC' }, { a: '°C', b: '°F', t: 'CF' }]]
];
function install(E, L) {
  const N = E.N; const cs = [], cv = [];
  CONST_CATS.forEach(([, l]) => l.forEach(c => { c.id = 'ct' + cs.length; cs.push(c); }));
  CONV_CATS.forEach(([, l]) => l.forEach(c => { c.id = 'cv' + cv.length; cv.push(c); if (c.t) { const n = E.num; c.f = c.t === 'FC' ? a => N.div(N.mul(N.sub(a, n(32)), n(5)), n(9)) : a => N.add(N.div(N.mul(a, n(9)), n(5)), n(32)); } else { const k = Array.isArray(c.k) ? E.num(...c.k) : E.lit(c.k); c.k = c.d ? N.inv(k) : k; } }));
  E.cx.consts = cs; E.cx.convs = cv; L.constSeg = i => cs[i].s; L.convSeg = i => cv[i].a.replace('²', '²') + '▸' + cv[i].b;
}
return { CONST_CATS, CONV_CATS, install };
})();
if (typeof module !== 'undefined') module.exports = Data;
