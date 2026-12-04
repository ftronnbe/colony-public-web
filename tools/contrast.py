#!/usr/bin/env python3
"""Contrast audit (WCAG 2.2). Checks every text/background pair the pages can produce. The colours are read from
   the pages' own CSS (the <style> block of index.html, assets/css/style.css), so the audit cannot drift from them.
   Run from the repo root: python3 tools/contrast.py  (exit 1 on failure)"""
import os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
index = open(os.path.join(ROOT, 'index.html')).read()
plain = open(os.path.join(ROOT, 'assets/css/style.css')).read()
def var(css, name):
    m = re.search(r'--%s:\s*(#[0-9a-fA-F]{6})' % name, css)
    if not m: sys.exit('missing --%s' % name)
    return m.group(1).lower()
WHITE = '#ffffff'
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

# ---- the start page: everything is ink on the sky ----
INK, A, B, GLOW = (var(index, n) for n in ('ink', 'sky-a', 'sky-b', 'sky-glow'))
stops = [mix(A, B, k / 20) for k in range(21)]                                  # every stop of the sky, top to horizon
sky = stops + [mix(s, GLOW, .85 * k / 10) for s in stops for k in range(11)]    # and the glow over any of them
pill = re.search(r'\.motion\{[^}]*background:rgba\((\d+),(\d+),(\d+),([.\d]+)\)', index)
if not pill: sys.exit('missing the Pause motion pill colour')
pr, pg, pb, pa = pill.groups(); PILL = hexs([int(pr), int(pg), int(pb)])
check('wordmark "Tona\'s Stones" (ink, large) on every sky stop', [(INK, c) for c in sky], 4.5)
check('tagline, story, refrain, footer, "coming soon" (ink) on every sky stop', [(INK, c) for c in sky], 4.5)
check('"Pause motion" (ink) on its pill over every sky stop', [(INK, mix(c, PILL, float(pa))) for c in sky], 4.5)
check('focus ring and dashed border (ink) on every sky stop', [(INK, c) for c in sky], 3)
check('white on ink (download button, skip link)', [(WHITE, INK)], 4.5)
check('white focus halo against the ink outline', [(WHITE, INK)], 3)

# ---- privacy.html and 404.html ----
P_INK, LINK, PAPER, STONE, PA, PB = (var(plain, n) for n in ('ink', 'link', 'paper', 'stone-t', 'sky-a', 'sky-b'))
psky = [mix(PA, PB, k / 20) for k in range(21)]
check('plain pages: ink on the sky (name, nav, heading, footer, 404)', [(P_INK, c) for c in psky], 4.5)
check('privacy: ink on paper', [(P_INK, PAPER)], 4.5)
check('privacy: links on paper', [(LINK, PAPER)], 4.5)
check('privacy: ink on stone (summary, contents)', [(P_INK, STONE)], 4.5)
check('privacy: links on stone (contents)', [(LINK, STONE)], 4.5)
check('plain pages: white on ink (button, skip link)', [(WHITE, P_INK)], 4.5)

print('%-70s %7s %5s  worst pair' % ('pair', 'ratio', 'need'))
for label, r, need, worst in rows: print('%-70s %6.2f:1 %4.1f  %s on %s%s' % (label, r, need, worst[0], worst[1], '' if r >= need else '   <-- FAIL'))
sys.exit(1 if fails else 0)
