#!/usr/bin/env python3
"""Draws assets/img/og-image.jpg (1200 x 630) from the same pieces as the page: the Dawn sky, the hero island
   with its arch of cubes, Tona, the wordmark. Needs Pillow. Run from the repo root: python3 tools/make_og.py"""
import os, re, sys, random
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import scenes
from gen_art import SKIES, ROOT
from iso import hex2rgb

S = 2; W, H = 1200 * S, 630 * S
sky = SKIES[0]
img = Image.new('RGB', (W, H)); px = ImageDraw.Draw(img)
a, b = hex2rgb(sky['a']), hex2rgb(sky['b'])
for y in range(H): px.line([(0, y), (W, y)], fill=tuple(int(a[i] + (b[i] - a[i]) * y / H) for i in range(3)))
glow = Image.new('L', (W, H), 0); ImageDraw.Draw(glow).ellipse([W * .55, -H * .9, W * 1.25, H * .55], fill=150)
img.paste(Image.new('RGB', (W, H), sky['glow']), mask=glow.filter(ImageFilter.GaussianBlur(160)))
d = ImageDraw.Draw(img)
random.seed(7)
for _ in range(46):
    x, y, s = random.random() * W, random.random() * H, random.choice([4, 6, 8, 10]); d.rectangle([x, y, x + s, y + s], fill='#ffffff')

def paint(scene, x, y, width, shadow=False):
    svg = scene.svg(); vb = [float(v) for v in re.search(r'viewBox="([^"]+)"', svg).group(1).split()]
    k = width / vb[2]; fills = {'ft': sky['st'], 'fl': sky['sl'], 'fr': sky['sr'], 'door': sky['door']}
    sh = Image.new('L', (W, H), 0)                      # a soft shadow under the island
    if shadow: ImageDraw.Draw(sh).ellipse([x + width * .12, y + vb[3] * k * .8, x + width * .88, y + vb[3] * k * 1.12], fill=70)
    img.paste(Image.new('RGB', (W, H), '#5b3a5e'), mask=sh.filter(ImageFilter.GaussianBlur(40)))
    for m in re.finditer(r'<polygon(?: class="(\w+)")? points="([^"]+)"(?: fill="(#\w+)")?|<ellipse cx="([\d.-]+)" cy="([\d.-]+)" rx="([\d.]+)" ry="([\d.]+)"', svg):
        if m.group(4):
            cx, cy, rx, ry = [float(m.group(i)) for i in (4, 5, 6, 7)]
            d.ellipse([x + (cx - rx - vb[0]) * k, y + (cy - ry - vb[1]) * k, x + (cx + rx - vb[0]) * k, y + (cy + ry - vb[1]) * k], fill='#3a2d50')
        else:
            pts = [(x + (float(p.split(',')[0]) - vb[0]) * k, y + (float(p.split(',')[1]) - vb[1]) * k) for p in m.group(2).split()]
            d.polygon(pts, fill=m.group(3) or fills[m.group(1)])
    return lambda px_, py_: (x + px_ / 100 * width, y + py_ / 100 * vb[3] * k)

paint(scenes.far(), 590 * S, 40 * S, 250 * S)
paint(scenes.tower(), 1090 * S, 60 * S, 70 * S)
h = scenes.hero(); at = paint(h, 640 * S, 150 * S, 520 * S, True)
fx, fy = at(*h.where(4.4, 4.4, .8))
t = Image.open(os.path.join(ROOT, 'assets/img/tona.webp')).convert('RGBA'); th = 190 * S; t = t.resize((int(t.width * th / t.height), th), Image.LANCZOS)
img.paste(t, (int(fx - t.width / 2), int(fy - th * .97)), t)

F = lambda name, size: ImageFont.truetype(os.path.join(ROOT, 'assets/fonts', name), size * S)
x = 70 * S
for ch, col in zip('colory', ['#ad1d41', '#963e00', '#6e5600', '#00683a', '#005e88', '#5f3fbd']):
    f = F('fraunces-latin-600-normal.woff2', 150); d.text((x, 150 * S), ch, font=f, fill=col); x += f.getlength(ch) + 4 * S
f = F('dm-sans-latin-500-normal.woff2', 27); x = 76 * S
for ch in 'a quiet game of colour': d.text((x, 322 * S), ch, font=f, fill='#2b2140'); x += f.getlength(ch) + 8 * S
d.text((72 * S, 400 * S), 'Every colour has', font=F('fraunces-latin-400-normal.woff2', 62), fill='#2b2140')
d.text((72 * S, 470 * S), 'a place.', font=F('fraunces-latin-400-italic.woff2', 62), fill='#2b2140')
img.resize((1200, 630), Image.LANCZOS).save(os.path.join(ROOT, 'assets/img/og-image.jpg'), quality=86, optimize=True)
print('og-image.jpg written')
