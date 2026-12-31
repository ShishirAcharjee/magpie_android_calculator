"""Builds www/fonts.js (the three LCD bitmap fonts) from the permissively licensed
X11 bitmap fonts (Adobe Courier/Times/Symbol 18, misc-fixed) + hand drawn symbols.
usage: mkfont.py <X11 font dir> <out.js>"""
import sys, json, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pcf import load
D, OUT = sys.argv[1:3]
def g2(g, bold=0, adv=None, dy=0, dx=0):
    rows = g['rows']; l = g['l'] + dx
    if bold: rows = [''.join('#' if (c == '#' or (i and r[i-1] == '#')) else '.' for i, c in enumerate(r + '.')) for r in rows]
    if l < 0: l = 0
    rows = ['.'*l + r for r in rows]; top = g['a'] + dy
    while rows and '#' not in rows[0]: rows = rows[1:]; top -= 1
    while rows and '#' not in rows[-1]: rows = rows[:-1]
    return [adv or g['w'], top, enc(rows)]
def enc(rows):
    return ' '.join('%x' % sum(1 << i for i, c in enumerate(r) if c == '#') for r in rows)
big = {}; med = {}; sml = {}
cr = load(D+'/75dpi/courR18-ISO8859-1.pcf.gz'); cb = load(D+'/75dpi/courB18-ISO8859-1.pcf.gz')
ti = load(D+'/75dpi/timBI18-ISO8859-1.pcf.gz'); sy = load(D+'/75dpi/symb18.pcf.gz')
for u in range(33, 127): big[chr(u)] = g2(cr[u], 1, 11)
for c in 'mnpfkMGTPE': big[chr(0xE000+ord(c))] = g2(cb[ord(c)], 0, 11)          # bold engineering symbols
def sym(c, code, bold=0, adv=11, dx=0): big[c] = g2(sy[code], bold, adv, 0, dx)
for c, code in {'θ':0x71,'σ':0x73,'μ':0x6d,'λ':0x6c,'Σ':0x53,'α':0x61,'ε':0x65,'γ':0x67,'Φ':0x46}.items(): sym(c, code, 0, 11)
def hand(c, txt, adv, top, F=big): F[c] = [adv, top, enc(txt.strip('\n').split('\n'))]
hand('+', """
....##
....##
....##
....##
##########
##########
....##
....##
....##
....##""".replace('\n\n','\n'), 11, 11)
hand('−', "##########\n##########", 11, 7)
hand('-', "..######\n..######", 9, 7)
hand('×', """
##......##
###....###
.###..###
..######
...####
...####
..######
.###..###
###....###
##......##""", 11, 11)
hand('÷', """
....##
....##
....##
.
##########
##########
.
....##
....##
....##""", 11, 11)
hand('=', "##########\n##########\n.\n.\n##########\n##########", 11, 9)
hand('<', "......##\n....###\n..###\n###\n###\n..###\n....###\n......##", 10, 10)
hand('>', "##\n.###\n...###\n.....###\n.....###\n...###\n.###\n##", 10, 10)
hand('≤', "......##\n....###\n..###\n###\n..###\n....###\n......##\n.\n########\n########", 10, 11)
hand('≥', "##\n.###\n...###\n.....###\n...###\n.###\n##\n.\n########\n########", 10, 11)
hand(':', "..###\n..###\n..###\n.\n.\n.\n..###\n..###\n..###", 9, 9)
hand('.', "...###\n...###\n...###", 11, 3)
hand(',', "...###\n...###\n...###\n....##\n...##\n..##", 11, 3)
hand('𝑥', """
..###...##
.##.##.####
##..##.#.##
....###
...###
...##
..###
##.##...#
####.###
.##...##""", 11, 10)           # variable x (cursive)
hand('𝑦', """
..##....##
.###...###
##.##..##
....##.##
....####
....###
....##
...##
#..##
#####
.##""", 11, 9)
hand('\ue104', """
...####
..##..##
.##...##
.##..##
.#####
.##
.##....#
..##.##
...###""", 10, 9)              # Euler e (italic)
hand('\ue105', """
....##
....##
.
.####
...##
..##
..##
.##
.##..#
.##.#
..##""", 9, 11)               # imaginary unit
hand('π', """
..#########
.##########
.#.##..##
...##..##
...##..##
..##...##
..##...##
.###...###
.##.....##""", 12, 9)
hand('√', """
......#####
......#
.....##
.....##
.....#
.##.##
#.#.##
..###
..###
...##
...#""", 11, 11)
hand('⌟', """
........#
........#
........#
........#
........#
........#
........#
.########""", 11, 8)
hand('▶', """
##
####
######
####
##""", 8, 8)
hand('∠', """
.......##
......##
.....##
....##
...##
..##
.##
##
##########
##########""", 11, 10)
hand('→', '''
......#
......##
##########
###########
......##
......#''', 12, 9)
hand('°', ".###\n##.##\n#...#\n##.##\n.###", 7, 13)
hand('′', ".##\n.##\n.##\n##\n#", 5, 13)
hand('″', ".##.##\n.##.##\n.##.##\n##.##\n#..#", 8, 13)
hand('•', "..##\n.####\n.####\n..##", 7, 8)
hand('·', ".##\n.##", 5, 7)
hand('▸', "##\n####\n######\n####\n##", 8, 8)
hand('$', """
....##
..######
.##.##.##
.##.##
..####
...#####
....##.##
.##.##.##
..######
....##""", 11, 11)
hand('ᴇ', """
.......#..##
#.#..###.#..#
.#.....#.#..#
#.#....#.#..#
.......#..##""", 15, 5)       # small x10
hand('ħ', """
.##
#####
.##
.##.##
.###.##
.##..##
.##..##
.##..##
.##..##
####.###""", 10, 12)
hand('▒', "\n".join(['#......#']*0+['#########']+['#.......#']*9+['#########']), 11, 11)  # empty slot
big[' '] = [11, 0, '']
m13 = load(D+'/misc/6x13.pcf.gz'); m10 = load(D+'/misc/6x10.pcf.gz')
extra = 'τθσμΣπ√∫²³⁻¹°λαεγΦħ×÷−≤≥∠·•▶◀▲▼∞′″↔→←'
for F, src in ((med, m13), (sml, m10)):
    for c in [chr(u) for u in range(33, 127)] + list(extra):
        if ord(c) in src: F[c] = g2(src[ord(c)], 0, 6)
        else: print('missing', c, 'in', 'med' if F is med else 'small')
    F[' '] = [6, 0, '']
    F['.'] = [6, 2, enc(['..##', '..##'])]; F[','] = [6, 2, enc(['..##', '..##', '..#'])]
    F[':'] = [6, 6 if F is med else 5, enc(['..##', '..##', '.', '.'] [:4 if F is med else 3] + ['..##', '..##'])]
    F['\ue104'] = F['e']; F['\ue105'] = F['i']
    F['-'] = [6, 5 if F is med else 4, enc(['.####'])]
    F['⌟'] = [6, 5, enc(['....#', '....#', '....#', '..###'])]
    bar, hat = ['#####'], ['..#', '.#.#']
    xx = ['#...#', '.#.#', '..#', '.#.#', '#...#']; yy = ['#...#', '#...#', '.#.#', '..#', '.#', '#']
    for k, (h, b, top) in {'\ue100': (bar, xx, 5), '\ue101': (bar, yy, 4), '\ue102': (hat, xx, 5), '\ue103': (hat, yy, 4)}.items():
        F[k] = [6, top + 1 + len(h), enc(h + ['.'] + b)]
    F['ᴇ'] = [11, 4, enc(['.....#.##', '#.#..#.##', '.#...#.##', '#.#..#.##'])]
    F['▶'] = [6, 6, enc(['#', '###', '####', '###', '#'])]
    F['▒'] = [6, 8, enc(['#####'] + ['#...#']*6 + ['#####'])]
med['√'] = [7, 10, enc(['...####', '...#', '...#', '...#', '...#', '..#', '#.#', '.##', '.##', '..#'])]
hx = ['..##.#', '.#..#', '....#', '...#', '..#', '.#..#', '#.##']
med['𝑥'] = [7, 7, enc(hx)]; sml['𝑥'] = [7, 5, enc(['.#...#', '#.#.#', '..#', '.#.#.#', '#...#'])]
hy = ['#...#', '.#..#', '..##', '...#', '#..#', '.##']
med['𝑦'] = [6, 6, enc(hy)]; sml['𝑦'] = [6, 5, enc(hy)]
bx = big['x'], big['y']
def cap(k, base, mark): F = base; big[k] = [11, F[1] + 2 + len(mark), enc(mark + ['.', '.']) + ' ' + F[2]]
cap('\ue100', bx[0], ['.########']); cap('\ue101', bx[1], ['.########']); cap('\ue102', bx[0], ['....##', '...####', '..##..##']); cap('\ue103', bx[1], ['....##', '...####', '..##..##'])
open(OUT, 'w').write('/* generated by tools/mkfont.py - glyph: [advance, top above baseline, hex rows (bit0 = left)] */\n'
  + 'const FONT_DATA=' + json.dumps({'b': big, 'm': med, 's': sml}, ensure_ascii=False, separators=(',', ':')) + ';\n'
  + 'if(typeof module!=="undefined")module.exports=FONT_DATA;\n')
print(len(big), len(med), len(sml), os.path.getsize(OUT))
