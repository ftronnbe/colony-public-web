#!/usr/bin/env python3
"""Contrast audit (WCAG 2.2). Checks every text/background pair the design can produce, including every sky,
   every cross-fade between two skies, and every tint of stone. Run: python3 tools/contrast.py  (exit 1 on failure)"""
import os, sys, itertools
sys.path.insert(0, os.path.dirname(__file__))
from gen_art import SKIES, PALE_SKY, NAMES, contrast
from iso import hex2rgb, rgb2hex

INK, INK2, LINK, WHITE, PAPER, FOOT, FOOT_TXT = '#2b2140', '#473a60', '#4b2f8f', '#ffffff', '#fffaf6', '#211932', '#f6eef4'
LOGO = ['#ad1d41', '#963e00', '#6e5600', '#00683a', '#005e88', '#5f3fbd']
LOGO_LIGHT = ['#ff9eb0', '#ffb56b', '#f0d060', '#8fe0ad', '#8fd0f0', '#c3b0ff']
mix = lambda a, b, t: rgb2hex([x + (y - x) * t for x, y in zip(hex2rgb(a), hex2rgb(b))])
ALL = SKIES + [PALE_SKY]; fails = []; rows = []

def check(label, pairs, need):
    worst = min(pairs, key=lambda p: contrast(*p)); r = contrast(*worst)
    rows.append((label, r, need, worst)); 
    if r < need: fails.append(label)

# the sky: every stop of every sky, and every moment of a cross-fade between any two skies (the fade is linear in sRGB)
sky_cols = []
for s, t in itertools.product(ALL, ALL):
    for k in range(11):
        sky_cols += [mix(s['a'], t['a'], k / 10), mix(s['b'], t['b'], k / 10), mix(s['a'], t['b'], k / 10)]
    # and the gradient between top and bottom of a single sky
    for k in range(11): sky_cols.append(mix(s['a'], s['b'], k / 10))
stones = [mix(s['st'], t['st'], k / 10) for s, t in itertools.product(ALL, ALL) for k in range(11)]
stone_l = [mix(s['sl'], t['sl'], k / 10) for s, t in itertools.product(ALL, ALL) for k in range(11)]

check('body text (ink) on any sky, incl. cross-fades', [(INK, c) for c in sky_cols], 4.5)
check('focus ring / borders (ink) on any sky', [(INK, c) for c in sky_cols], 3)
check('ink on any stone / card', [(INK, c) for c in stones], 4.5)
check('links on any stone / card', [(LINK, c) for c in stones], 4.5)
check('ink on stone shade (nav hover, step demo)', [(INK, c) for c in stone_l], 4.5)
check('ink on paper (privacy page)', [(INK, PAPER)], 4.5)
check('links on paper (privacy page)', [(LINK, PAPER)], 4.5)
check('white on ink (primary buttons, pressed toggles)', [(WHITE, INK)], 4.5)
check('ink on white (ghost buttons)', [(INK, PAPER)], 4.5)
check('footer text on footer', [(FOOT_TXT, FOOT)], 4.5)
check('tile label: white on #1b102d / #1b102d on white', [(WHITE, '#1b102d')], 4.5)
check('wordmark letters on Dawn sky (large text)', [(l, mix(SKIES[0]['a'], SKIES[0]['b'], k / 10)) for l in LOGO for k in range(11)], 3)
check('wordmark letters on any stone (nav, large bold text)', [(l, c) for l in LOGO for c in stones], 3)
check('wordmark letters on footer', [(l, FOOT) for l in LOGO_LIGHT], 4.5)
check('white focus halo vs ink outline', [(WHITE, INK)], 3)

print('%-58s %7s %5s  worst pair' % ('pair', 'ratio', 'need'))
for label, r, need, worst in rows: print('%-58s %6.2f:1 %4.1f  %s on %s %s' % (label, r, need, worst[0], worst[1], '' if r >= need else '  <-- FAIL'))
print('\nper sky (ink on top / horizon):'); 
for n, s in zip(NAMES + ['(pale)'], ALL): print('  %-8s %5.2f / %5.2f' % (n, contrast(INK, s['a']), contrast(INK, s['b'])))
sys.exit(1 if fails else 0)
