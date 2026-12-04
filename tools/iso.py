"""Tiny isometric block renderer: boxes in, inline SVG out. Used by gen_art.py for the floating sculptures."""
import math

C, S = math.cos(math.radians(30)), 0.5

def P(x, y, z, u):
    return ((x - y) * C * u, ((x + y) * S - z) * u)

def srgb_to_lin(c): c /= 255; return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
def lin_to_srgb(c): c = max(0, min(1, c)); return round(255 * (12.92 * c if c <= .0031308 else 1.055 * c ** (1 / 2.4) - .055))
def hex2rgb(h): h = h.lstrip('#'); return [int(h[i:i + 2], 16) for i in (0, 2, 4)]
def rgb2hex(c): return '#%02x%02x%02x' % tuple(int(max(0, min(255, round(v)))) for v in c)

def to_lab(rgb):
    r, g, b = [srgb_to_lin(v) for v in rgb]
    l = (.4122214708 * r + .5363325363 * g + .0514459929 * b) ** (1 / 3)
    m = (.2119034982 * r + .6806995451 * g + .1073969566 * b) ** (1 / 3)
    s = (.0883024619 * r + .2817188376 * g + .6299787005 * b) ** (1 / 3)
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]

def from_lab(lab):
    L, a, b = lab
    l = (L + .3963377774 * a + .2158037573 * b) ** 3; m = (L - .1055613458 * a - .0638541728 * b) ** 3; s = (L - .0894841775 * a - 1.291485548 * b) ** 3
    return [lin_to_srgb(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s), lin_to_srgb(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s), lin_to_srgb(-.0041960863 * l - .7034186147 * m + 1.707614701 * s)]

def lch(L, c, h):
    return rgb2hex(from_lab([L, c * math.cos(math.radians(h)), c * math.sin(math.radians(h))]))

def shade(hexc, dl):
    lab = to_lab(hex2rgb(hexc)); lab[0] = max(0, lab[0] + dl); return rgb2hex(from_lab(lab))

def mix_lab(a, b, t):
    A, B = to_lab(hex2rgb(a)), to_lab(hex2rgb(b)); return rgb2hex(from_lab([A[i] + (B[i] - A[i]) * t for i in range(3)]))

class Scene:
    def __init__(self, u=40):
        self.u, self.items = u, []

    def box(self, x, y, z, w, d, h, color=None, dot=False, cls=''):
        """color None = stone (tinted by CSS variables); otherwise a glossy colour cube."""
        self.items.append(dict(x=x, y=y, z=z, w=w, d=d, h=h, color=color, dot=dot, cls=cls))
        return self

    def door(self, x, y, z, w, h, face='l'):
        """An arched doorway painted on the front-left (face y+d) or front-right (face x+w) of whatever is there."""
        self.items.append(dict(door=True, x=x, y=y, z=z, w=w, h=h, face=face, d=0))
        return self

    def svg(self, pad=6, cls='iso', extra=''):
        u, out, pts = self.u, [], []
        def dims(b):
            if b.get('door'):
                return (b['x'], b['y'], b['z'], b['w'], .02, b['h']) if b['face'] == 'l' else (b['x'], b['y'], b['z'], .02, b['w'], b['h'])
            return (b['x'], b['y'], b['z'], b['w'], b['d'], b['h'])
        def behind(a, b):          # must a be painted before b?
            ax, ay, az, aw, ad, ah = dims(a); bx, by, bz, bw, bd, bh = dims(b); e = 1e-6
            if ax + aw <= bx + e or ay + ad <= by + e: return True
            if bx + bw <= ax + e or by + bd <= ay + e: return False
            return az + ah <= bz + e
        items, order = list(self.items), []
        while items:               # repeatedly take a block that nothing left needs to be behind
            for i, a in enumerate(items):
                if not any(behind(b, a) and not behind(a, b) for b in items if b is not a): break
            else: i = 0
            order.append(items.pop(i))
        for b in order:
            x, y, z, w, d, h = b['x'], b['y'], b['z'], b['w'], b['d'], b['h']
            if b.get('door'):
                # door: a rounded-top dark shape on a vertical face
                seg = []
                if b['face'] == 'l':
                    f = lambda t, s: P(x + t * w, y, z + s, u)
                else:
                    f = lambda t, s: P(x, y + t * w, z + s, u)
                seg.append(f(0, 0)); seg.append(f(0, h - w / 2))
                for i in range(0, 13):
                    a = math.pi - math.pi * i / 12
                    seg.append(f(0.5 + 0.5 * math.cos(a), h - w / 2 + (w / 2) * math.sin(a)))
                seg.append(f(1, 0))
                pts += seg
                out.append('<polygon class="door" points="%s"/>' % ' '.join('%.1f,%.1f' % p for p in seg))
                continue
            top = [P(x, y, z + h, u), P(x + w, y, z + h, u), P(x + w, y + d, z + h, u), P(x, y + d, z + h, u)]
            left = [P(x, y + d, z + h, u), P(x + w, y + d, z + h, u), P(x + w, y + d, z, u), P(x, y + d, z, u)]
            right = [P(x + w, y, z + h, u), P(x + w, y + d, z + h, u), P(x + w, y + d, z, u), P(x + w, y, z, u)]
            pts += top + left + right
            poly = lambda p: ' '.join('%.1f,%.1f' % q for q in p)
            if b['color']:
                c = b['color']; cl, cr = shade(c, -.07), shade(c, -.15)
                g = '<g class="cube %s">' % b['cls'] if b['cls'] else '<g class="cube">'
                out.append(g + '<polygon points="%s" fill="%s" stroke="%s"/><polygon points="%s" fill="%s" stroke="%s"/><polygon points="%s" fill="%s" stroke="%s"/>' % (poly(left), cl, cl, poly(right), cr, cr, poly(top), c, c))
                if b['dot']:
                    cx, cy = P(x + w / 2, y + d / 2, z + h, u)
                    out.append('<ellipse cx="%.1f" cy="%.1f" rx="%.1f" ry="%.1f" fill="#2b2140" fill-opacity=".55"/>' % (cx, cy, u * w * .16, u * w * .095))
                out.append('</g>')
            else:
                out.append('<g class="stone %s"><polygon class="fl" points="%s"/><polygon class="fr" points="%s"/><polygon class="ft" points="%s"/></g>' % (b['cls'], poly(left), poly(right), poly(top)))
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        x0, y0, x1, y1 = min(xs) - pad, min(ys) - pad, max(xs) + pad, max(ys) + pad
        self.bounds = (x0, y0, x1, y1)
        return '<svg class="%s" viewBox="%.0f %.0f %.0f %.0f" aria-hidden="true" focusable="false"%s>%s</svg>' % (cls, x0, y0, x1 - x0, y1 - y0, extra, ''.join(out))

    def where(self, x, y, z):
        """Screen position of a point as percentages of the SVG box (after svg())."""
        px, py = P(x, y, z, self.u); x0, y0, x1, y1 = self.bounds
        return (100 * (px - x0) / (x1 - x0), 100 * (py - y0) / (y1 - y0))
