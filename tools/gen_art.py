#!/usr/bin/env python3
"""Regenerates everything on the page that is drawn from data, in place, between <!--gen:x--> markers:
   the isometric block sculptures (scenes.py), the real boards of each chapter (tools/levels/*.txt, dumped from
   the game with `-dumpcolors N`), the chapter list, and the sky table in assets/js/main.js.
   Run from the repo root: python3 tools/gen_art.py"""
import os, re, sys, glob
sys.path.insert(0, os.path.dirname(__file__))
import scenes
from iso import hex2rgb, rgb2hex, mix_lab, srgb_to_lin

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INK = '#2b2140'
NAMES = ["Dawn", "Meadow", "Lagoon", "Ember", "Orchid", "Glacier", "Dusk", "Aurora", "Saffron", "Tide", "Moss", "Velvet", "Coral", "Nebula", "Prism", "Halo"]
LINES = ["The first light, still deciding what to be.", "Green learns its many names.", "Shallow water, deep water, and everything between.",
         "A warmth that stays after the fire has gone.", "Petals unfold, one shade at a time.", "Old ice, keeping the blue it was given.",
         "The day lets go, slowly.", "The night sky tries on its colours.", "A pinch of gold goes a long way.", "What the sea takes, it brings back softer.",
         "Quiet things grow in quiet places.", "Deep colour, soft enough to lean into.", "A small reef of warm, patient colour.",
         "Far away, new colours are being made.", "One light, opened like a hand.", "Every colour, home again."]
# The game's skies (Colory/UI/Components.swift): top, bottom, glow, shadow, slab
GAME = [("FBD3BF", "E59BB4", "FFF0DE", "6B3355", "F6E8E0"), ("DDF2C9", "8FCB9E", "F6FFE6", "2C5E45", "EEF4E4"), ("C7F0EE", "6FB6D3", "EEFDFB", "1F4A6E", "E7F3F3"),
        ("FDD7B4", "E8857A", "FFF0DA", "72302E", "F7E8DE"), ("F4D6F3", "B78AD6", "FDF0FC", "4E2F7A", "F3E8F3"), ("E0F1FA", "93B7E3", "F7FCFF", "2B4675", "ECF2F7"),
        ("FBCDB8", "8E7FC0", "FFEDDF", "382E6A", "F2E6E3"), ("CFF5E4", "7F8BD0", "F1FFF8", "323A7A", "E9F2EF"), ("FFEDB8", "EDB560", "FFF8E0", "6E4A1A", "F8F0DE"),
        ("C9E7F5", "4F93B8", "EEF9FF", "173E5E", "E6F0F4"), ("E5EDC4", "9DAE6C", "F8FBE6", "3C4A20", "F0F2E2"), ("EED2E2", "9E6C9E", "FBEEF6", "4A2448", "F2E6EE"),
        ("FFD9CC", "F08E8E", "FFF1EA", "7A3038", "F9E9E4"), ("DCD3F7", "7B5FC0", "F4F0FF", "2E2066", "EDE9F7"), ("F5E1F7", "9FC6E8", "FFF6E8", "3E4475", "F2EEF5"),
        ("FFF4D6", "F2C98C", "FFFCEE", "6A5226", "FAF4E6")]
PALE = ("F1EEF3", "D9D3DF", "FFFFFF", "4A4460", "F3F0F2")
TARGET = 6.0          # every sky stop keeps at least this contrast with the ink (AA needs 4.5)

def lum(h): r, g, b = [srgb_to_lin(v) for v in hex2rgb(h)]; return .2126 * r + .7152 * g + .0722 * b
def contrast(a, b): la, lb = sorted([lum(a), lum(b)], reverse=True); return (la + .05) / (lb + .05)

def web_sky(g):
    top, bottom, glow, shadow, slab = ['#' + x.lower() for x in g]
    t = 0.0
    while contrast(INK, mix_lab(bottom, top, t)) < TARGET: t += .02      # lift the horizon only as far as legibility needs
    b = mix_lab(bottom, top, t)
    return dict(a=top, b=b, glow=glow, st=slab, sl=mix_lab(slab, shadow, .17), sr=mix_lab(slab, shadow, .34), door=mix_lab(slab, shadow, .78))

SKIES = [web_sky(g) for g in GAME]; PALE_SKY = web_sky(PALE)

def board(n, cls='mini'):
    rows = [l.split() for l in open(os.path.join(ROOT, 'tools', 'levels', '%d.txt' % n)) if l.startswith('COL')]
    cols, rws = max(int(r[1]) for r in rows) + 1, max(int(r[2]) for r in rows) + 1
    out = ['<div class="%s assemble" style="--cols:%d;--rows:%d">' % (cls, cols, rws)]
    for r in rows:
        c, rw = int(r[1]), int(r[2]); col = rgb2hex([float(v) * 255 for v in r[3:6]])
        out.append('<i class="tile%s" style="--c:%s;grid-area:%d/%d;--i:%d"></i>' % (' anchor' if r[6].strip() == '1' else '', col, rw + 1, c + 1, c + rw))
    return ''.join(out) + '</div>'

def pick(c):
    """Of the boards dumped for chapter c, the one whose colours sit closest to that chapter's sky."""
    from iso import to_lab
    sky = to_lab(hex2rgb(GAME[c][1])); best, bd = None, 1e9
    for k in (0, 2, 5, 9):
        n = c * 15 + k; p = os.path.join(ROOT, 'tools', 'levels', '%d.txt' % n)
        if not os.path.exists(p): continue
        rows = [l.split() for l in open(p) if l.startswith('COL')]
        if len(rows) < 16: continue
        labs = [to_lab([float(v) * 255 for v in r[3:6]]) for r in rows]
        d = sum(((l[1] - sky[1]) ** 2 + (l[2] - sky[2]) ** 2) ** .5 for l in labs) / len(labs)
        if d < bd: best, bd = n, d
    return best

PICK = {c: pick(c) for c in range(16)}

def journey():
    out = []
    for c in range(5, 16):
        out.append('    <li class="chap" data-sky="%d">%s<div class="chap-text"><p class="eyebrow">Chapter %d</p><h3>%s</h3><p class="line">%s</p></div></li>' % (c, board(PICK[c]), c + 1, NAMES[c], LINES[c]))
    return '\n' + '\n'.join(out) + '\n'

def board5():
    """The playable board, solved, for readers without JavaScript (main.js replaces it with buttons)."""
    tl, tr, bl, br = '#ec788c', '#fabe5a', '#5a78d2', '#78cdaa'
    return ''.join('<i class="tile%s" style="--c:%s"></i>' % (' anchor' if i in (0, 4, 12, 20, 24) else '', mix_lab(mix_lab(tl, tr, (i % 5) / 4), mix_lab(bl, br, (i % 5) / 4), (i // 5) / 4)) for i in range(25))

def fill(text, name, content, o='<!--', c='-->'):
    a, b = '%sgen:%s%s' % (o, name, c), '%s/gen:%s%s' % (o, name, c)
    if a not in text: return text
    return re.sub(re.escape(a) + r'.*?' + re.escape(b), lambda m: a + content + b, text, flags=re.S)

def main():
    for page in ('index.html', '404.html', 'privacy.html'):
        p = os.path.join(ROOT, page)
        if not os.path.exists(p): continue
        t = open(p).read()
        for k, f in scenes.ALL.items(): t = fill(t, k, f().svg())
        for c in range(16): t = fill(t, 'board:%d' % c, board(PICK[c]))
        t = fill(t, 'journey', journey())
        t = fill(t, 'board5', board5())
        t = fill(t, 'row', ''.join('<i class="tile%s" style="--c:%s"></i>' % (' anchor' if i in (0, 4) else '', c) for i, c in enumerate(scenes.grad(scenes.CORAL, scenes.VIOLET, 5))))
        open(p, 'w').write(t)
    p = os.path.join(ROOT, 'assets/js/main.js'); t = open(p).read()
    js = 'const SKIES = [' + ','.join('["%s","%s","%s","%s","%s","%s","%s","%s"]' % (NAMES[i], s['a'], s['b'], s['glow'], s['st'], s['sl'], s['sr'], s['door']) for i, s in enumerate(SKIES)) + '];\n  '
    js += 'const PALE = ["","%s","%s","%s","%s","%s","%s","%s"];' % tuple(PALE_SKY[k] for k in ('a', 'b', 'glow', 'st', 'sl', 'sr', 'door'))
    t = fill(t, 'skies', '\n  ' + js + '\n  ', '/*', '*/'); open(p, 'w').write(t)
    h = scenes.hero(); h.svg(); print('tona spot in hero svg: %.1f%% %.1f%%' % h.where(4.4, 4.4, .8))
    print('boards:', PICK)
    for i, s in enumerate(SKIES): print('%-8s a %s %.2f   b %s %.2f' % (NAMES[i], s['a'], contrast(INK, s['a']), s['b'], contrast(INK, s['b'])))

if __name__ == '__main__': main()
