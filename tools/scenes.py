"""The floating block sculptures of the game's wordless intro (Game/StoryStage.swift), redrawn as isometric SVG."""
from iso import Scene, lch, mix_lab

def grad(a, b, n): return [mix_lab(a, b, i / (n - 1)) for i in range(n)]

CORAL, VIOLET = lch(.74, .15, 30), lch(.6, .16, 292)

def hero():
    s = Scene(44)
    # Tona's little island
    s.box(0, 0, 0, 6.4, 6.4, .8).box(1.1, 1.1, -1.0, 4.2, 4.2, 1.0).box(2.3, 2.3, -1.9, 1.8, 1.8, .9)
    # the arch of five cubes rising over it: coral to violet, a dot where the colour begins and where it ends
    cs = grad(CORAL, VIOLET, 5)
    for i, (t, z) in enumerate([(-2.25, .8), (-1.7, 2.35), (0, 3.5), (1.7, 2.35), (2.25, .8)]):
        s.box(2.5 + t, 2.5 - t, z, 1, 1, 1, cs[i], dot=i in (0, 4), cls='a%d' % i)
    return s

def tower():
    s = Scene(40); s.box(0, 0, 0, 1.7, 1.7, .5).box(.35, .35, -.6, 1, 1, .6)
    for i, c in enumerate(reversed(grad(lch(.86, .13, 128), lch(.6, .13, 158), 4))): s.box(.35, .35, .5 + i * 1.12, 1, 1, 1, c, dot=i in (0, 3))
    return s

def spiral():
    s = Scene(40); s.box(0, 0, 0, 1.9, 1.9, .5).box(.4, .4, -.55, 1.1, 1.1, .55)
    off = [(.25, .25), (.65, .25), (.65, .65), (.25, .65), (.25, .25)]
    for i, c in enumerate(reversed(grad(lch(.86, .08, 0), lch(.64, .15, 350), 5))): s.box(off[i][0], off[i][1], .5 + i * 1.1, 1, 1, 1, c, dot=i in (0, 4))
    return s

def ring():
    import math
    s = Scene(40); cs = grad(lch(.84, .09, 215), lch(.52, .14, 258), 6)
    for i in range(6):
        a = math.radians(90 - 30 - i * 60); t = 2.1 * math.cos(a) / 1.732
        s.box(t, -t, 2.1 * math.sin(a), 1, 1, 1, cs[i], dot=i in (0, 5))
    return s

def arch():
    s = Scene(40); s.box(0, 0, 0, 3.6, 3.6, .5).box(.8, .8, -.6, 2, 2, .6)
    cs = grad(lch(.9, .12, 95), lch(.72, .15, 60), 4)
    for i, (t, z) in enumerate([(-1.2, .5), (-.62, 1.65), (.62, 1.65), (1.2, .5)]): s.box(1.3 + t, 1.3 - t, z, 1, 1, 1, cs[i], dot=i in (0, 3))
    return s

def stairs():
    """A tower with steps that wrap around its corner, and a door at the top: pure stage set."""
    s = Scene(40)
    s.box(0, 0, 0, 5, 5, .6).box(.9, .9, -.8, 3.2, 3.2, .8).box(1.8, 1.8, -1.6, 1.4, 1.4, .8)
    s.box(1, 1, .6, 2.2, 2.2, 4.4).box(.85, .85, 5, 2.5, 2.5, .3).box(1.5, 1.5, 5.3, 1.2, 1.2, .9).box(1.9, 1.9, 6.2, .4, .4, .6)
    for i in range(6): s.box(4.2 - i * .5 - .5, 3.2, .6 + i * .3, .5, .9, .3)        # along the front-left face, climbing
    s.door(1.6, 3.2, .6, .9, 1.5, 'l')
    s.door(3.2, 1.6, 2.2, .8, 1.4, 'r')
    s.box(3.2, 1.3, 1.9, .8, 1.4, .3)                                                  # a balcony under the upper door
    return s

def penrose(n=4):
    """The impossible triangle, in tiles: three bars of cubes that meet where they cannot."""
    s = Scene(34); cells = [(i, 0, 0) for i in range(n)] + [(n, j, 0) for j in range(n)] + [(n, n, k) for k in range(n)]
    cs = grad(CORAL, lch(.8, .13, 150), n) + grad(lch(.8, .13, 150), lch(.7, .12, 230), n) + grad(lch(.7, .12, 230), VIOLET, n)
    for (x, y, z), c in zip(cells, cs): s.box(x, y, z, 1, 1, 1, c)
    return s

ALL = dict(hero=hero, tower=tower, spiral=spiral, ring=ring, arch=arch, stairs=stairs, penrose=penrose)

def far():
    """A little stone further off, with a tower, and the stepping stones Tona comes along."""
    s = Scene(40)
    s.box(0, 0, 0, 2.8, 2.8, .6).box(.7, .7, -.9, 1.4, 1.4, .9)
    s.box(.4, .4, .6, 1.7, 1.7, 2.7).box(.25, .25, 3.3, 2, 2, .28).box(.75, .75, 3.58, 1, 1, .7).box(1.05, 1.05, 4.28, .4, .4, .5)
    s.door(2.1, .8, .6, .9, 1.5, 'r')
    for i in range(5): s.box(2.9 + i * .45, .75, -(i + 1) * .2, .45, 1, .2)
    for i in range(3): s.box(5.9 + i * 1.5, .8 + i * .15, -1.5 - i * .45, .9, .9, .25)
    return s

def pedestal():
    s = Scene(40); s.box(0, 0, 0, 3, 3, .7).box(.6, .6, -.8, 1.8, 1.8, .8).box(1.1, 1.1, -1.5, .8, .8, .7)
    return s

ALL.update(far=far, pedestal=pedestal)
ALL['hero'] = hero
