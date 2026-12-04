#!/usr/bin/env python3
"""Contrast audit (WCAG 2.2). Checks every text/background pair the design can produce, including every sky,
   every cross-fade between two skies and every tint of stone. The skies are read from assets/js/main.js.
   Run from the repo root: python3 tools/contrast.py  (exit 1 on failure)"""
import itertools, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
js = open(os.path.join(ROOT, 'assets/js/main.js')).read()
SKIES = json.loads(re.search(r'const SKIES = (\[\[.*?\]\]);', js, re.S).group(1))
PALE = json.loads(re.search(r'const PALE = (\[.*?\]);', js, re.S).group(1))
ALL = [dict(name=s[0] or '(pale)', a=s[1], b=s[2], st=s[4], sl=s[5]) for s in SKIES + [PALE]]
INK, LINK, WHITE, PAPER, FOOT, FOOT_TXT, CHIP = '#2b2140', '#4b2f8f', '#ffffff', '#fffaf6', '#211932', '#f6eef4', '#1b102d'
LOGO = ['#ad1d41', '#963e00', '#6e5600', '#00683a', '#005e88', '#5f3fbd']
LOGO_LIGHT = ['#ff9eb0', '#ffb56b', '#f0d060', '#8fe0ad', '#8fd0f0', '#c3b0ff']
rgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]
hexs = lambda c: '#%02x%02x%02x' % tuple(round(v) for v in c)
mix = lambda a, b, t: hexs([x + (y - x) * t for x, y in zip(rgb(a), rgb(b))])
lin = lambda v: v / 3294.6 if v <= 10.31475 else ((v / 255 + .055) / 1.055) ** 2.4
lum = lambda h: sum(k * lin(v) for k, v in zip((.2126, .7152, .0722), rgb(h)))
def contrast(a, b):
    la, lb = sorted([lum(a), lum(b)], reverse=True); return (la + .05) / (lb + .05)
rows, fails = [], []
def check(label, pairs, need):
    worst = min(pairs, key=lambda p: contrast(*p)); r = contrast(*worst); rows.append((label, r, need, worst))
    if r < need: fails.append(label)
sky = []
for s, t in itertools.product(ALL, ALL):
    for k in range(11):
        sky += [mix(s['a'], t['a'], k / 10), mix(s['b'], t['b'], k / 10), mix(s['a'], t['b'], k / 10), mix(s['a'], s['b'], k / 10)]
stones = [mix(s['st'], t['st'], k / 10) for s, t in itertools.product(ALL, ALL) for k in range(11)]
stone_l = [mix(s['sl'], t['sl'], k / 10) for s, t in itertools.product(ALL, ALL) for k in range(11)]
check('text (ink) on any sky, incl. cross-fades (verse, body, messages)', [(INK, c) for c in sky], 4.5)
check('focus ring and button borders (ink) on any sky', [(INK, c) for c in sky], 3)
check('ink on any stone (nav, quote)', [(INK, c) for c in stones], 4.5)
check('ink on stone shade (nav hover)', [(INK, c) for c in stone_l], 4.5)
check('ink on paper (privacy page, ghost buttons)', [(INK, PAPER)], 4.5)
check('links on paper (privacy page)', [(LINK, PAPER)], 4.5)
check('white on ink (primary and pressed buttons)', [(WHITE, INK)], 4.5)
check('footer text on footer', [(FOOT_TXT, FOOT)], 4.5)
check('tile label chips: white on dark, dark on white', [(WHITE, CHIP)], 4.5)
check('wordmark letters on Dawn sky (large text)', [(l, mix(ALL[0]['a'], ALL[0]['b'], k / 10)) for l in LOGO for k in range(11)], 3)
check('wordmark letters on any stone (nav, large bold text)', [(l, c) for l in LOGO for c in stones], 3)
check('wordmark letters on footer', [(l, FOOT) for l in LOGO_LIGHT], 4.5)
check('white focus halo against the ink outline', [(WHITE, INK)], 3)
print('%-66s %7s %5s  worst pair' % ('pair', 'ratio', 'need'))
for label, r, need, worst in rows: print('%-66s %6.2f:1 %4.1f  %s on %s%s' % (label, r, need, worst[0], worst[1], '' if r >= need else '   <-- FAIL'))
sys.exit(1 if fails else 0)
