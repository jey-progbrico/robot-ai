# -*- coding: utf-8 -*-
"""Belzé V8 — cage (10 panneaux), rouille, lanterne, dalle."""
from lib import *
from parts1 import N, COPE_Z, DALLE_Z0, PANEL_AP0, PANEL_AP1, LANT_AP, LANT_Z0, LANT_H, R_POST0, R_POST1, post_xy, SOCKET, DECK_Z

PH = DALLE_Z0 - COPE_Z                 # hauteur verticale d'un panneau (144.5)
PL = sqrt(PH ** 2 + (PANEL_AP0 - PANEL_AP1) ** 2)   # longueur dans le plan
W0 = 2 * PANEL_AP0 * tan(pi / N)
W1 = 2 * PANEL_AP1 * tan(pi / N)
ZB = -4.5                              # dos plat du panneau (repère local)
BAND_Y = [(0.0, 10.0), (68.0, 75.0), (PL - 10.0, PL)]   # bandeaux bas / milieu / haut (y0, y1)
BAND_FRONT = 5.0

def wid(y):
    return W0 + (W1 - W0) * y / PL

def panel_frame(k):
    a = radians(k * 36)
    n0 = np.array([cos(a), sin(a), 0.0]); ez = np.array([0, 0, 1.0])
    t = np.array([-sin(a), cos(a), 0.0])
    d = PANEL_AP0 - PANEL_AP1
    u = (-d / PL) * n0 + (PH / PL) * ez
    n = (PH / PL) * n0 + (d / PL) * ez
    o = PANEL_AP0 * n0 + COPE_Z * ez
    return np.column_stack([t, u, n, o]).tolist()

def _dseg(x, y, path):
    """distance du point (x, y) à une ligne brisée"""
    d = 1e9
    for (x0, y0), (x1, y1) in zip(path[:-1], path[1:]):
        vx, vy = x1 - x0, y1 - y0; L2 = vx * vx + vy * vy
        t = 0 if L2 == 0 else max(0, min(1, ((x - x0) * vx + (y - y0) * vy) / L2))
        d = min(d, ((x - x0 - t * vx) ** 2 + (y - y0 - t * vy) ** 2) ** .5)
    return d

def panneau(k, tree_pins=(), rust=True, tree_paths=()):
    """panneau de cage k (repère local : X travers, Y montant, Z sortant ; dos plat à z=-4.5)"""
    rng = np.random.default_rng(200 + k)
    P = []
    # montant d'angle (bord gauche), irrégulier
    ctrl = []
    for i in range(7):
        y = -1.5 + (PL + 3.0) * i / 6
        ctrl.append((-wid(y) / 2 + rng.uniform(-.8, .8), y, rng.uniform(-.3, .3)))
    pts = catmull(ctrl, 6)
    radii = [5.9 + 0.45 * sin(i * 0.33 + k) for i in range(len(pts))]
    P.append(tube(pts, radii, seg=8))
    # deux barreaux tordus
    for f in (1 / 3, 2 / 3):
        ctrl = []
        for i in range(7):
            y = 2 + (PL - 4) * i / 6
            x = -wid(y) / 2 + f * wid(y) + rng.uniform(-2.4, 2.4) * (0.3 if i in (0, 6) else 1)
            ctrl.append((x, y, -0.2 + rng.uniform(-.3, .3)))
        pts = catmull(ctrl, 6)
        ph_ = rng.uniform(0, 6)
        P.append(tube(pts, [4.3 + 0.22 * sin(i * 0.4 + ph_) for i in range(len(pts))], seg=10))
    # bandeaux rivetés (raccourcis de 6 mm côté droit pour laisser passer le montant voisin)
    for (y0, y1) in BAND_Y:
        yc = (y0 + y1) / 2
        xl, xr = -wid(yc) / 2, wid(yc) / 2 - 7.5
        bw = xr - xl
        b = stone(bw, y1 - y0, BAND_FRONT - ZB, rng, ch=.9, n=3, rmin=.8, rmax=1.6, pits=2, pit_faces=(0, 0, 0, 0, 1, 0), sp=0)
        P.append(b.translate(((xl + xr) / 2, yc, (BAND_FRONT + ZB) / 2)))
        for x in np.linspace(xl + 5, xr - 4, 3):
            if any(abs(x - px) < 11 and abs(yc - py) < 6 for px, py in tree_pins):
                continue
            if any(_dseg(x, yc, path) < 7.0 for path in tree_paths):
                continue
            P.append(sph(1.9, 10, (x + rng.uniform(-.6, .6), yc, BAND_FRONT - .3)))
    body = U(P)
    dd = PANEL_AP0 - PANEL_AP1
    body = body.trim_by_plane((0, PH / PL, dd / PL), 0.0).trim_by_plane((0, -PH / PL, -dd / PL), -PH)
    # tenons carrés 6 × 6 × 5 en bas et en haut du montant (dos sur le plateau)
    body = U([body, box(7.0, 5.0, 6.5, (-W0 / 2, -2.5, ZB + 3.25)), box(7.0, 3.0, 6.5, (-W1 / 2, PL + 1.5, ZB + 3.25))])
    # (V8-3) avant-trous Ø2.5 des vis de la cage : 9 mm en bas (vis par dessous), 12 mm en haut (vis de la dalle)
    body = body - cyly(18, 1.25, c=(-W0 / 2, -5.0, ZB + 3.25), seg=16) - cyly(24, 1.25, c=(-W1 / 2, PL + 3.0, ZB + 3.25), seg=16)
    # usure : petits éclats sur bandeaux et montant
    cut = [sph(rng.uniform(.8, 1.5), 7, (rng.uniform(-wid(50) / 2, wid(50) / 2), rng.uniform(5, PL - 5), BAND_FRONT)) for _ in range(5)]
    body = SUB(body, cut)
    # dos parfaitement plat pour l'impression
    body = body.trim_by_plane((0, 0, 1), ZB)
    # picots pour l'arbre (Ø3 × 3.5 sur le devant des bandeaux)
    pins = [cyl(3.6, 1.45, c=(x, y, BAND_FRONT - .2), seg=16) for x, y in tree_pins]
    return U([body] + pins)

def rouille(seed):
    """bague de rouille clipsée sur un barreau Ø8.6 (ouverture 6.4 vers l'arrière)"""
    rng = np.random.default_rng(300 + seed)
    h = rng.uniform(7, 11)
    n = 14
    outer = poly([((6.1 + rng.uniform(-.4, .7)) * cos(2 * pi * i / n), (6.1 + rng.uniform(-.4, .7)) * sin(2 * pi * i / n)) for i in range(n)])
    cs = outer - CS.circle(4.45, 40) - CS.square((8, 6.2)).translate((0, -3.1))
    r = ext(cs, h)
    r = SUB(r, [sph(rng.uniform(.8, 1.4), 7, (rng.uniform(-6, 6), rng.uniform(-6, 6), rng.choice([0, h]))) for _ in range(3)])
    return r

def lanterne():
    """lanterne translucide à 10 pans, dessus fermé avec trou Ø22 (impression à l'envers : dessus sur le plateau)"""
    outer = ext(ngon(LANT_AP), LANT_H)
    inner = ext(ngon(LANT_AP - 1.2), LANT_H - 1.2, -0.01)    # paroi 1.2 (V8-2)
    l = outer - inner - cyl(5, 11.0, c=(0, 0, LANT_H - 3), seg=48)
    # (V8-3) 3 pions sous le dessus : la coque du noyau ne peut plus se soulever (jeu 1 mm)
    zc = (DECK_Z + 130.0 + 1.0) - LANT_Z0
    for x, y in ((35, 5), (-35, 5), (0, -35)):
        l = U([l, cyl(LANT_H - 1.1 - zc, 3.0, c=(x, y, zc), seg=24)])
    return l   # repère monté : base à z=0 (sera posée à z 57)

def _crystal_list():
    rng = np.random.default_rng(77)
    out = []
    for k in (0, 1, 3, 4, 6, 7, 9):
        a = radians(k * 36 + rng.uniform(-8, 8)); r = rng.uniform(67, 74)
        out.append((r * cos(a), r * sin(a), k))
    return out
CRISTAUX = _crystal_list()       # (x, y, n°) dans le repère de la dalle

def cristal(seed):
    """grappe de cristaux transparents qui perce la dalle (z=0 = dessus de la pierre, tige Ø5.8 vers le bas).
       Imprimé debout sur le bout de la tige (bordure)."""
    rng = np.random.default_rng(900 + seed)
    def prism(r, h, tilt, az, base):
        p = U([cyl(h, r, seg=6), cyl(r * 1.1, r, 0.01, seg=6, c=(0, 0, h))]).rotate((0, 0, rng.uniform(0, 60)))
        return p.rotate((0, tilt, 0)).rotate((0, 0, az)).translate(base)
    parts = [cyl(7.5, 2.9, c=(0, 0, -7.0), seg=24)]
    parts.append(Mn.batch_hull([sph(1.0, 8, (rng.uniform(-3, 3), rng.uniform(-3, 3), rng.uniform(0, 1.2))) for _ in range(8)] + [cyl(1, 3.4, c=(0, 0, -0.5), seg=12)]))
    parts.append(prism(3.4, rng.uniform(7, 11), rng.uniform(-8, 8), 0, (0, 0, 0)))
    for i in range(rng.integers(1, 3)):
        az = rng.uniform(0, 360); off = 2.0
        parts.append(prism(rng.uniform(1.8, 2.5), rng.uniform(3.5, 6.5), rng.uniform(18, 26), az,
                           (off * cos(radians(az)), off * sin(radians(az)), 0)))
    return U(parts).trim_by_plane((0, 0, 1), -7.0)

DALLE_T = 8.0     # V8-3 : dalle plus fine (assise 3.6 + pierres 5)
RING_TOP = 9.2    # dessus du chemin de roulement du tambour
TENON_TOP = 3.0   # longueur du tenon du haut des montants (douille de la dalle)

def rivet(seed):
    """tête de rivet en fer (PLA silver) qui cache la vis de la dalle : bouchon Ø8.8 × 1 + dôme martelé"""
    rng = np.random.default_rng(700 + seed)
    plug = cyl(1.2, 4.4, seg=40)
    dome = sph(5.2, 28).scale((1, 1, 0.42)).translate((0, 0, 1.2)) ^ cyl(4, 5.2, c=(0, 0, 1.2), seg=40)
    r = U([plug, dome])
    return SUB(r, [sph(rng.uniform(.5, .9), 8, (rng.uniform(-3, 3), rng.uniform(-3, 3), 3.4)) for _ in range(3)])

def dalle(seed=21):
    """dalle de 10 pierres taillées (repère monté : dessous à z=0). Vissée sur les 10 montants :
       vis Ø3 × 13 par le dessus, tête cachée par un rivet."""
    rng = np.random.default_rng(seed)
    base = ext(ngon(100.0), 4.0)
    P = [base]
    ri, ro = 56.0, 101.0
    top = DALLE_T
    for k in range(N):
        a = k * 36
        cs = poly([(ri, -ri * tan(pi / N) + .8), (ro, -ro * tan(pi / N) + .8), (ro, ro * tan(pi / N) - .8), (ri, ri * tan(pi / N) - .8)])
        s = ext(cs, top - 3.0, 3.0)
        s = s - Mn.batch_hull([box(6, 90, .01, (ro + 1.3, 0, top)), box(.01, 90, 6, (ro + 3.4, 0, top))])
        cut = [sph(rng.uniform(1.4, 3.2), 8, (rng.choice([ri, ro]) if rng.random() < .6 else rng.uniform(ri, ro), rng.uniform(-28, 28), top)) for _ in range(5)]
        cut += [sph(rng.uniform(10, 15), 28, (rng.uniform(ri + 10, ro - 12), rng.uniform(-10, 10), top + rng.uniform(9.4, 14.4))) for _ in range(rng.integers(0, 3))]
        s = SUB(s, cut)
        s = s.translate((0, 0, rng.uniform(-.5, .5))).rotate((rng.uniform(-.4, .4), rng.uniform(-.4, .4), 0))
        P.append(s.rotate((0, 0, a)))
    P.append(cyl(RING_TOP, 57.0, seg=80) - cyl(RING_TOP + 3, 26.0, c=(0, 0, -1), seg=64))   # chemin de roulement
    for k in range(N):                                                            # pierres de clé sous les rivets
        cx, cy = post_xy(k, PANEL_AP1)
        P.append(cyl(top, 8.0, c=(cx, cy, 0), seg=40))
    d = U(P)
    d = d - cyl(40, 7.2, c=(0, 0, -5), seg=40)
    for k in range(N):
        cx, cy = post_xy(k, PANEL_AP1)
        d = d - box(SOCKET, SOCKET, 2 * TENON_TOP + 0.4, (0, 0, 0)).rotate((0, 0, k * 36)).translate((cx, cy, 0))
        d = d - cyl(20, 1.7, c=(cx, cy, -5), seg=16)                              # passage de la vis
        d = d - cyl(10, 4.5, c=(cx, cy, top - 3.4), seg=40)                       # lamage : tête + rivet
    for x, y, *_ in CRISTAUX:                                                    # (V8-2) trous des cristaux Ø6.1
        d = d - cyl(30, 3.05, c=(x, y, -5), seg=24)
    return d
