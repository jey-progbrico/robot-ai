# -*- coding: utf-8 -*-
"""Belzé V8 — arbre mort (5 pièces), feuilles de monstera, pièce test."""
from lib import *
from parts2 import PL, BAND_Y, wid
from parts3 import CDIST

TREES = {   # panneau : (tracés [(points (x,y), rayons)], nœuds, picots sur bandeaux, picots de feuilles)
    7: dict(paths=[([(-6, 2), (-4, 20), (-8, 45), (-3, 71.5), (-7, 100), (-2, 125), (-5, 141)], (7.6, 5.0)),
                   ([(-3, 71.5), (8, 73.5), (16, 72), (23, 74)], (4.6, 3.8)),
                   ([(-5, 112), (-14, 122), (-22, 132)], (3.0, 1.8)),
                   ([(-6, 2), (-18, 3), (-26, 2)], (4.2, 2.6)), ([(-6, 2), (6, 3), (14, 2)], (3.8, 2.4))],
             knots=[(-6, 32, 6.4), (-5, 58, 6.8), (-6, 90, 6.0), (-3, 113, 5.6)],
             pins=[(-6, 5.0), (-3, 71.5), (-5, PL - 5.0)], leaves=[(-22, 132)]),
    8: dict(paths=[([(-23, 74), (-12, 73), (2, 82), (12, 96), (20, 108)], (3.8, 2.4)),
                   ([(2, 82), (6, 102), (4, 120)], (2.6, 1.6))],
             knots=[(-14, 73, 4.6)], pins=[(-20, 71.5), (-6, 71.5)], leaves=[(20, 108), (4, 120)]),
    6: dict(paths=[([(23, 72), (12, 74), (-4, 90), (-16, 112)], (3.8, 2.2)),
                   ([(8, 76), (-4, 70), (-16, 58)], (2.4, 1.6))],
             knots=[(16, 73, 4.4)], pins=[(18, 71.5), (6, 71.5)], leaves=[(-16, 112), (-16, 58)]),
    2: dict(paths=[([(5, 2), (2, 30), (6, 60), (0, 85), (4, 102)], (5.2, 3.0)),
                   ([(5, 68), (15, 76), (24, 86)], (2.8, 1.8)), ([(5, 2), (-6, 3), (-14, 2)], (3.0, 2.0))],
             knots=[(3, 40, 4.8), (5, 70, 4.4)], pins=[(5, 5.0), (5, 71.5)], leaves=[(24, 86)]),
    3: dict(paths=[([(-23, 72), (-10, 74), (8, 90), (18, 108)], (3.4, 2.0))],
             knots=[], pins=[(-20, 71.5), (-6, 71.5)], leaves=[(18, 108)]),
}

def arbre(k, seed=0):
    """pièce d'arbre pour le panneau k (repère panneau ; z=0 = dos posé sur les bandeaux)"""
    rng = np.random.default_rng(500 + k)
    T = TREES[k]
    P = []
    for pts, (r0, r1) in T['paths']:
        ctrl = [(x + rng.uniform(-.6, .6), y, 0) for x, y in pts]
        pp = catmull(ctrl, 6)
        n = len(pp)
        rr = [r0 + (r1 - r0) * i / (n - 1) + 0.5 * sin(i * 1.7 + k) for i in range(n)]
        pp = [(p[0], p[1], 0.72 * r) for p, r in zip(pp, rr)]
        P.append(tube(pp, rr, seg=9))
    for x, y, r in T['knots']:
        P.append(sph(r, 10, (x + rng.uniform(-1, 1), y, 0.6 * r)).scale((1, 1, 1)))
        P.append(sph(r * .55, 8, (x + rng.uniform(-2, 2), y + rng.uniform(-2, 2), 1.35 * r)))
    body = U(P).trim_by_plane((0, 0, 1), 0.0).trim_by_plane((0, 1, 0), 1.5).trim_by_plane((0, -1, 0), -(PL - 2.5))
    body = body.trim_by_plane((1, 0, 0), -24.5).trim_by_plane((-1, 0, 0), -24.5)
    # sillons d'écorce
    cut = []
    for pts, (r0, r1) in T['paths'][:2]:
        for i in range(len(pts) - 1):
            for _ in range(3):
                f = rng.uniform(0, 1)
                x = pts[i][0] + f * (pts[i + 1][0] - pts[i][0]); y = pts[i][1] + f * (pts[i + 1][1] - pts[i][1])
                cut.append(capsule((x - 2, y - 3, r0 * 1.3), (x + 2, y + 3, r0 * 1.3), .7, .7, 6))
    body = SUB(body, cut)
    # trous des picots du panneau (Ø3.2 traversant) et picots de feuilles (Ø2.4 × 4 vers le haut)
    body = SUB(body, [cyl(40, 1.6, c=(x, y, -1), seg=16) for x, y in T['pins']])
    tops = []
    for x, y in T['leaves']:
        top = body.bounding_box()[5]
        tops.append(cyl(4.5, 1.15, c=(x, y, 2.0), seg=14))
        tops.append(cyl(2.2, 2.4, c=(x, y, 0), seg=16))
    return U([body] + tops)

def feuille(seed):
    rng = np.random.default_rng(600 + seed)
    s = rng.uniform(32, 44)
    pts = []
    for t in np.linspace(0, 2 * pi, 60, endpoint=False):
        # cœur allongé
        r = s * 0.5 * (1 - 0.35 * cos(t)) * (1 + 0.06 * sin(3 * t))
        pts.append((r * sin(t) * 0.92, s * 0.48 - r * cos(t) * 1.0))
    cs = poly(pts)
    # échancrures depuis le bord + trous (fenestrations)
    for side in (-1, 1):
        for j, yy in enumerate((0.25, 0.45, 0.65)):
            y = s * yy
            cut = CS.batch_hull([CS.circle(.9, 8).translate((side * s * 0.16, y)), CS.circle(1.4, 8).translate((side * s * 0.6, y + s * 0.06))])
            cs = cs - cut
            cs = cs - CS.circle(s * 0.035, 12).scale((1, 1.8)).translate((side * s * 0.11, y + s * 0.1))
    leaf = ext(cs, 1.3)
    veins = [(0, -s * .02, 0, s * .9)]
    for yy in (0.2, 0.38, 0.56, 0.74):
        veins += [(0, s * yy, -s * .34, s * (yy + .1)), (0, s * yy, s * .34, s * (yy + .1))]
    v = ext(strokes_cs(veins[:1], 1.8), .8, 1.3) + ext(strokes_cs(veins[1:], 1.0), .45, 1.3)
    leaf = U([leaf, v ^ ext(cs, 3, 0)]) if hasattr(Mn, '__xor__') else U([leaf, Mn.batch_boolean([v, ext(cs, 3, 0)], OpType.Intersect)])
    # pétiole avec œillet Ø2.6
    yb = 0.155 * s
    stem = U([boxz(3, yb + 11.5, 0, 1.6, 0, (yb + 2 - 9.5) / 2), cyl(1.6, 3.0, c=(0, -9.5, 0), seg=20)]) - cyl(4, 1.3, c=(0, -9.5, -1), seg=16)
    return U([leaf, stem])

def piece_test():
    """pièce test : couronne + pignon N20 à l'entraxe réel, insert M4, douille carrée de cage"""
    p = boxz(84, 40, 0, 4, 6, 0)
    p = U([p, cyl(14, 6.0, c=(-20, 0, 4), seg=48) - cyl(20, 3.6, c=(-20, 0, 0), seg=24)])   # bout d'axe Ø12
    p = p - (cyl(20, 7, c=(-20, 0, 4), seg=48) - ext(dshape_cs(6.0, 5.0), 20, 4).translate((-20, 0, 0)))
    sx = -20 + CDIST
    p = U([p, boxz(16.4, 14.4, 4, 24, sx, 0)]) - boxz(12.4, 10.4, 4.5, 25, sx, 0)          # fourreau N20 (moteur debout)
    p = U([p, cyl(12, 7.0, c=(36, 10, 4), seg=32)]) - cyl(12, 3.1, c=(36, 10, 4.5), seg=32)  # insert M4 à visser (comme le socle)
    p = U([p, boxz(12, 12, 4, 10, 36, -10)]) - boxz(6.5, 6.5, 5, 11, 36, -10)                # douille 6.4
    return p
