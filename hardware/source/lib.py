# -*- coding: utf-8 -*-
"""Belzé V8 « La prison » — fonctions de base (manifold3d). Unités : mm, Z vers le haut."""
import numpy as np
from math import pi, sin, cos, tan, acos, radians, sqrt, atan2, degrees
import manifold3d as mf
from manifold3d import Manifold as Mn, CrossSection as CS, OpType

def U(lst):
    lst = [x for x in lst if x is not None and not x.is_empty()]
    return Mn.batch_boolean(lst, OpType.Add) if lst else Mn()

def SUB(a, lst):
    lst = [x for x in lst if x is not None and not x.is_empty()]
    return a - U(lst) if lst else a

def box(sx, sy, sz, c=(0, 0, 0)):
    return Mn.cube((sx, sy, sz), True).translate(c)

def boxz(sx, sy, z0, z1, cx=0, cy=0):
    return Mn.cube((sx, sy, z1 - z0), True).translate((cx, cy, (z0 + z1) / 2))

def cyl(h, r, r2=-1.0, seg=48, c=(0, 0, 0), center=False):
    return Mn.cylinder(h, r, r2, seg, center).translate(c)

def sph(r, seg=12, c=(0, 0, 0)):
    return Mn.sphere(r, seg).translate(c)

def cylx(L, r, seg=40, c=(0, 0, 0)):
    return Mn.cylinder(L, r, -1, seg, True).rotate((0, 90, 0)).translate(c)

def cyly(L, r, seg=40, c=(0, 0, 0)):
    return Mn.cylinder(L, r, -1, seg, True).rotate((90, 0, 0)).translate(c)

def tear_x(L, r, c=(0, 0, 0)):
    """trou horizontal selon X, toit en pointe à 45° vers +Z (imprimable sans support)"""
    return Mn.batch_hull([cylx(L, r), box(L, 0.01, 0.01, (0, 0, r * 1.414))]).translate(c)

def tear_y(L, r, c=(0, 0, 0)):
    return Mn.batch_hull([cyly(L, r), box(0.01, L, 0.01, (0, 0, r * 1.414))]).translate(c)

def capsule(p, q, r1, r2=None, seg=12):
    r2 = r1 if r2 is None else r2
    return Mn.batch_hull([sph(r1, seg, p), sph(r2, seg, q)])

def tube(pts, radii, seg=12):
    pts = [np.asarray(p, float) for p in pts]
    if np.isscalar(radii):
        radii = [radii] * len(pts)
    return U([capsule(tuple(pts[i]), tuple(pts[i + 1]), radii[i], radii[i + 1], seg) for i in range(len(pts) - 1)])

def catmull(ctrl, n=24):
    P = [np.asarray(p, float) for p in ctrl]
    P = [P[0]] + P + [P[-1]]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for t in np.linspace(0, 1, n, endpoint=(i == len(P) - 3)):
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    return out

def cblock(w, d, h, ch=1.2):
    """bloc chanfreiné : w selon X, d selon Y, h selon Z (centré)"""
    ch = min(ch, w / 3, d / 3, h / 3)
    return Mn.batch_hull([box(w - 2 * ch, d - 2 * ch, h), box(w - 2 * ch, d, h - 2 * ch), box(w, d - 2 * ch, h - 2 * ch)])

def chips(w, d, h, rng, n=4, rmin=1.4, rmax=2.8, pits=3, pit_faces=(1, 1, 1, 1, 1, 1)):
    """sphères à soustraire d'un bloc centré w×d×h : éclats sur les arêtes + petites piqûres"""
    S = []
    half = np.array([w, d, h]) / 2
    for _ in range(n):
        ax = rng.integers(3)
        p = np.empty(3)
        for k in range(3):
            p[k] = rng.uniform(-half[k] * 0.85, half[k] * 0.85) if k == ax else half[k] * rng.choice([-1, 1])
        r = rng.uniform(rmin, rmax)
        S.append(sph(r, 7, tuple(p)).scale((rng.uniform(.8, 1.3), rng.uniform(.8, 1.3), rng.uniform(.7, 1.1))) if False else sph(r, 7, tuple(p)))
    faces = [(0, 1), (0, -1), (1, 1), (1, -1), (2, 1), (2, -1)]
    for _ in range(pits):
        fi = rng.integers(6)
        if not pit_faces[fi]:
            continue
        ax, sg = faces[fi]
        p = np.array([rng.uniform(-half[k] * .8, half[k] * .8) for k in range(3)])
        r = rng.uniform(0.7, 1.3)
        p[ax] = sg * (half[ax] + r * 0.35)
        S.append(sph(r, 6, tuple(p)))
    return S

def spalls(w, d, h, rng, n=2, face=(0, 1), depth=(0.4, 0.8)):
    """écailles : grandes sphères qui creusent une cuvette peu profonde dans une face"""
    ax, sg = face
    half = np.array([w, d, h]) / 2
    S = []
    for _ in range(n):
        r = rng.uniform(9, 15)
        dp = rng.uniform(*depth)
        p = np.array([rng.uniform(-half[k] * .9, half[k] * .9) for k in range(3)])
        p[ax] = sg * (half[ax] + r - dp)
        S.append(sph(r, 28, tuple(p)))
    return S

def stone(w, d, h, rng, ch=1.2, n=4, pits=1, rmin=1.4, rmax=2.8, pit_faces=(1, 1, 1, 1, 1, 1), sp=2, sp_face=(0, 1), tilt=True):
    S = chips(w, d, h, rng, n, rmin, rmax, pits, pit_faces)
    if sp:
        S += spalls(w, d, h, rng, sp, sp_face)
    b = SUB(cblock(w, d, h, ch), S)
    return b.rotate((rng.uniform(-.6, .6), rng.uniform(-.6, .6), rng.uniform(-.6, .6))) if tilt else b

def poly(pts):
    return CS([np.asarray(pts, float)])

def ngon(apothem, n=10, rot=0.0):
    """polygone régulier, faces centrées sur les angles rot + k*360/n (degrés)"""
    R = apothem / cos(pi / n)
    return poly([(R * cos(radians(rot + 180 / n + k * 360 / n)), R * sin(radians(rot + 180 / n + k * 360 / n))) for k in range(n)])

def ext(cs, h, z0=0.0, scale_top=(1, 1)):
    return Mn.extrude(cs, h, 0, 0.0, scale_top).translate((0, 0, z0))

def strokes_cs(segs, w):
    """segments [(x0,y0,x1,y1),...] -> CrossSection (traits arrondis de largeur w)"""
    caps = [CS.batch_hull([CS.circle(w / 2, 10).translate((a, b)), CS.circle(w / 2, 10).translate((c, d))]) for a, b, c, d in segs]
    return CS.batch_boolean(caps, OpType.Add)

def polyline_segs(pts):
    return [(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) for i in range(len(pts) - 1)]

def arc_pts(cx, cy, r, a0, a1, n=10):
    return [(cx + r * cos(a), cy + r * sin(a)) for a in np.linspace(a0, a1, n)]

def gear_cs(z, m, pa=20.0, clr=0.12, bore=None):
    rp = z * m / 2
    rb = rp * cos(radians(pa))
    ra = rp + m
    rf = rp - 1.25 * m
    inv = lambda r: tan(acos(min(1.0, rb / r))) - acos(min(1.0, rb / r))
    half = pi / (2 * z) - clr / (2 * rp) + inv(rp)
    rs = np.linspace(rb, ra, 9)
    P = []
    for i in range(z):
        c = 2 * pi * i / z
        P.append((rf, c - pi / z))
        P.append((max(rf, 0.1), c - half))
        for r in rs:
            P.append((r, c - (half - inv(r))))
        for r in rs[::-1]:
            P.append((r, c + (half - inv(r))))
        P.append((max(rf, 0.1), c + half))
    pts = [(r * cos(a), r * sin(a)) for r, a in P]
    cs = poly(pts)
    return cs

def dshape_cs(r, flat):
    """cercle de rayon r coupé par un plat à x = flat"""
    return CS.circle(r, 48) - CS.square((2 * r, 4 * r)).translate((flat, -2 * r))

def rotz(m, a):
    return m.rotate((0, 0, a))

def mesh_out(m):
    me = m.to_mesh()
    v = np.asarray(me.vert_properties)[:, :3]
    f = np.asarray(me.tri_verts)
    return v, f

def write_stl(m, path):
    import trimesh
    v, f = mesh_out(m)
    t = trimesh.Trimesh(v, f, process=False)
    t.export(path)
    return t

# ---------- V8-6 : inserts filetés M4 × 10 (C0120, boîte R5) + vis M4 tête fraisée ----------
INS_R, INS_L = 3.4, 11.5        # trou d'insert Ø6.8 (essai P00 : 6.2 trop serré, 7.2 tient à la main), 11.5 de profondeur
M4_R = 2.25                     # passage de vis M4 (Ø4.5)
M4_HEAD_R, M4_HEAD_H = 4.4, 2.15   # fraisure 90° : Ø8.8 en surface (tête DIN 965 Ø8)

def insert_hole(x, y, z_face, down=True, seg=32):
    """trou d'insert vertical qui part de la face z_face (vers le bas si down, sinon vers le haut)"""
    z0 = z_face - INS_L if down else z_face - 0.05
    return cyl(INS_L + 0.05, INS_R, c=(x, y, z0), seg=seg)

def m4_fraise(x, y, z_face, thick, head_up=True, seg=32):
    """passage M4 + fraisure dans une plaque : la tête affleure la face z_face (dessus si head_up, dessous sinon)"""
    if head_up:
        return U([cyl(thick + 2, M4_R, c=(x, y, z_face - thick - 1), seg=seg),
                  cyl(M4_HEAD_H + 0.01, M4_R, M4_HEAD_R, c=(x, y, z_face - M4_HEAD_H), seg=seg),
                  cyl(1, M4_HEAD_R, c=(x, y, z_face - 0.005), seg=seg)])
    return U([cyl(thick + 2, M4_R, c=(x, y, z_face - 1), seg=seg),
              cyl(M4_HEAD_H + 0.01, M4_HEAD_R, M4_R, c=(x, y, z_face - 0.005), seg=seg),
              cyl(1, M4_HEAD_R, c=(x, y, z_face - 0.995), seg=seg)])
