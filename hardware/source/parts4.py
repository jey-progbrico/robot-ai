# -*- coding: utf-8 -*-
"""Belzé V8 — tambour, couvercle, stèle, mâchoires + molettes du téléphone (V8-5), roue, axe d'inclinaison, capuchons."""
from lib import *

DR_AP = 58.0             # apothème extérieur du tambour
DR_H = 46.0              # hauteur du corps
AXLE_Z = 30.0            # axe d'inclinaison (repère tambour)
WHEEL_X = -19.5          # roue de la vis sans fin
# V8-6 : vis sans fin du C0007 mesurée à la règle : 1.5 mm entre 2 filets + filet de 0.5 -> pas 2.0 mm (module 2/π ≈ 0.637)
WORM_M = 2.0 / pi        # module de la roue (pas axial de la vis = π·m = 2.0)
WHEEL_N = 24             # 24 dents (au lieu de 30 × 0.5 : les dents étaient trop serrées pour la vis)
WORM_R = 3.25            # rayon extérieur de la vis sans fin (Ø6.5)
WORM_MESH = 0.95         # enfoncement des dents de la roue dans la vis (cale sous le moteur pour approcher)
WORM_CD = WHEEL_N * WORM_M / 2 + WORM_M + WORM_R - WORM_MESH   # entraxe roue / vis (10.58)
WORM_Z = AXLE_Z - WORM_CD
NECK_W, NECK_T = 30.0, 11.5
NECK_UP = 40.0           # de l axe au bas de la stele
TAB_W, TAB_H, TAB_T = 184.0, 110.0, 11.5     # V8-3 : 11.5 d'ép. ; V8-4 : 184 de large ; V8-5 : 110 de haut
PH_Y0 = 14.5            # V8-5 : bas du téléphone (dessus du rebord des mâchoires), laisse la place aux molettes
JAW_KEY = (46.0, 55.0)  # V8-5 : clavette de guidage sur la stèle (x, de chaque côté), 8.2 de large
JAW_KNOB_X, JAW_Y = 62.5, 6.0   # molette (filet M6 imprimé dans la stèle)
JAW_P = (72.0, 88.0)    # réglage des mâchoires (face intérieure au ras de la stèle) : longueur + 0.73 × (épaisseur - 1) de 144 à 176
JAW_A = 20.0            # pente des faces qui tiennent le téléphone (°) : marche de 7 à 13 mm d'épaisseur
TILT = (-35.0, 4.0)     # V8-5 : inclinaison permise (− = le téléphone regarde vers le haut)
MAG_C, MAG_R, MAG_D = (0.0, 55.0), 28.5, 2.1   # V8-5 : logement du disque acier MagSafe (Ø57, 2.1 de creux)
COLLAR_H = 6.0          # V8-5 : collerette de pierre autour du cou, sur le couvercle
import os as _os
FONT = _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), 'fonts', 'GrenzeGotisch-800.ttf')   # police de Belzé (OFL)
FONT2 = _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), 'fonts', 'GrenzeGotisch-600.ttf')
ARCH = 15.0

def tambour(seed=31):
    """corps du tambour (repère : z=0 dessous). Deux assises de 10 pierres, plancher + moyeu à plat."""
    rng = np.random.default_rng(seed)
    P = [ext(ngon(DR_AP - 1.4), DR_H)]
    w = 2 * DR_AP * tan(pi / 10)
    for row, (z0, z1) in enumerate(((0.3, 22.8), (23.2, 45.7))):
        for k in range(10):
            a = k * 36
            m = [[cos(radians(a)), -sin(radians(a)), 0, (DR_AP - 1.5) * cos(radians(a))],
                 [sin(radians(a)), cos(radians(a)), 0, (DR_AP - 1.5) * sin(radians(a))], [0, 0, 1, (z0 + z1) / 2]]
            if row == 0:
                b = stone(3.0, w - 2.0 + rng.uniform(-1, .5), z1 - z0, rng, ch=1.0, n=4, rmin=1.2, rmax=2.4, pit_faces=(1, 0, 1, 1, 1, 0), sp=1)
                P.append(b.transform(m))
            else:
                for s in (-1, 1):
                    b = stone(3.0, w / 2 - 1.6 + rng.uniform(-.6, .3), z1 - z0, rng, ch=1.0, n=3, rmin=1.1, rmax=2.0, pit_faces=(1, 0, 1, 1, 1, 0), sp=1)
                    P.append(b.translate((0, s * w / 4, 0)).transform(m))
    body = U(P)
    body = body - ext(ngon(DR_AP - 4.4), DR_H, 4.0)                                # cavité (paroi 3)
    # moyeu Ø18 à plat (D) sur l'axe creux
    body = U([body, cyl(10.0, 8.0, c=(0, 0, 4.0), seg=40)])
    body = U([body, boxz(13, 12.5, 4.0, 15.6, 0, -11.25)])                               # V8-6 : bossage de l'insert de la vis de blocage
    body = body - ext(dshape_cs(6.15, 5.15).rotate(-90), 20, -1)
    body = body - cyly(INS_L - 0.9, INS_R, c=(0, -17.6 + (INS_L - 0.9) / 2, 9.0), seg=32)   # V8-6 : insert M4 couché (vis sans tête M4 qui pince le méplat)
    body = body - cyly(8, M4_R, c=(0, -7.0, 9.0), seg=24)
    body = body - tear_y(20, 3.5, c=(0, -DR_AP + 2.0, 9.0))                             # accès tournevis dans la paroi
    # paliers de l'axe d'inclinaison (tours à x = ±40)
    for s in (-1, 1):
        body = U([body, boxz(8, 12, 4.0, AXLE_Z + 6, s * 40, 0)])
    holes = [tear_x(120, 3.2, c=(0, 0, AXLE_Z))]                                    # axe Ø6 : tours + paroi
    # berceau du moteur C0007 (15 × 20, axe selon Y)
    adds = []
    for y in (14.0, 28.0):
        adds.append(boxz(19, 6, 4.0, WORM_Z - 10.0, WHEEL_X, y))
        adds.append(boxz(3, 6, 4.0, WORM_Z, WHEEL_X - 9.3, y))
        adds.append(boxz(3, 6, 4.0, WORM_Z, WHEEL_X + 9.3, y))
    body = U([body] + adds)
    for y in (21.0,):
        holes.append(box(4, 2.4, 12, (WHEEL_X - 12.5, y, 2)))                     # collier du moteur
        holes.append(box(4, 2.4, 12, (WHEEL_X + 12.5, y, 2)))
    # logement de la fourche zéro C0012 (17.9 × 6.7 × 2) + 4 trous de pattes
    holes.append(boxz(17.9, 6.7, 2.0, 5.0, 18.0, 0))
    for dx in (-5.4, 5.4):
        for dy in (-2.0, 2.0):
            holes.append(cyl(8, .7, c=(18.0 + dx, dy, -1), seg=10))
    # bossages des vis du couvercle
    for s in (-1, 1):
        body = U([body, Mn.batch_hull([cyl(12.5, 6.0, c=(0, s * 51, DR_H - 12.5), seg=32), boxz(12, .01, DR_H - 24, DR_H - 23.9, 0, s * 57)])])   # V8-6 : bossage Ø12
        holes.append(insert_hole(0, s * 51, DR_H))                                     # V8-6 : insert M4
    return SUB(body, holes)

def neck_sweep(z_lo, z_hi, clr=1.5):
    """volume balayé par le cou dans le repère du couvercle (z=0 dessous du couvercle) pour TILT"""
    vols = []
    for th in np.arange(TILT[0], TILT[1] + 0.01, 1.0):
        slab = boxz(NECK_W + 2 * clr, NECK_T + 2 * clr, -12, 44)                    # repère pivot : y épaisseur, z hauteur
        R = [[1, 0, 0, 0], [0, cos(radians(th)), -sin(radians(th)), 0], [0, sin(radians(th)), cos(radians(th)), AXLE_Z - DR_H]]
        vols.append(slab.transform(R))
    v = U(vols)
    return v ^ boxz(200, 200, z_lo, z_hi)

def couvercle(seed=32):
    """couvercle du tambour (z=0 dessous). V8-5 : dalles rayonnantes alignées sur les pierres du tambour,
       collerette de pierre autour du cou, ouverture juste pour l'inclinaison TILT."""
    rng = np.random.default_rng(seed)
    P = [ext(ngon(DR_AP), 3.0)]
    for k in range(10):
        a = k * 36                                                                     # V8-5 : centrées sur les faces (joints sur les arêtes)
        cs = poly([(20, -20 * tan(pi / 10) + .6), (DR_AP, -DR_AP * tan(pi / 10) + .6), (DR_AP, DR_AP * tan(pi / 10) - .6), (20, 20 * tan(pi / 10) - .6)])
        s_ = ext(cs, 2.4, 3.0)
        s_ = SUB(s_, [sph(rng.uniform(1.2, 2.2), 7, (rng.uniform(25, DR_AP), rng.uniform(-8, 8), 5.4)) for _ in range(3)])
        P.append(s_.rotate((0, 0, a)))
    lid = U(P)
    # collerette : bloc de pierre irrégulier autour de l'ouverture
    op = neck_sweep(-1, 5.4 + COLLAR_H + 1)
    b = op.bounding_box()
    pts = []
    for _ in range(26):
        x = rng.choice([-1, 1]) * rng.uniform(0, b[3] + 5.5); y = rng.uniform(b[1] - 5.5, b[4] + 5.5)
        if abs(x) < b[3] + 2 and b[1] - 2 < y < b[4] + 2:
            x = np.sign(x if x != 0 else 1) * (b[3] + rng.uniform(4, 6.5))
        pts.append(sph(rng.uniform(1.5, 3.0), 8, (x, y, 5.4 + COLLAR_H - rng.uniform(1.0, 3.0))))
    collar = Mn.batch_hull(pts + [boxz(2 * b[3] + 11, b[4] - b[1] + 11, 2.0, 3.0, 0, (b[1] + b[4]) / 2)])
    collar = collar ^ boxz(200, 200, 2.0, 5.4 + COLLAR_H)
    for _ in range(5):                                                                 # éclats
        collar = collar - sph(rng.uniform(1.4, 2.4), 7, (rng.uniform(-b[3] - 6, b[3] + 6), rng.uniform(b[1] - 6, b[4] + 6), 5.4 + COLLAR_H + 0.6))
    lid = U([lid, collar])
    lid = lid - op
    for s in (-1, 1):
        lid = lid - m4_fraise(0, s * 51, 5.4, 5.4)                                     # V8-6 : M4 × 12 fraisée
    return lid

def glyph_segs(rng, x0, y0, w=7.0, h=9.0):
    segs = []
    for _ in range(rng.integers(2, 4)):
        t = rng.random()
        if t < .4:
            segs.append((x0 + rng.uniform(0, w), y0 + rng.uniform(0, h), x0 + rng.uniform(0, w), y0 + rng.uniform(0, h)))
        elif t < .7:
            pts = arc_pts(x0 + w / 2, y0 + h / 2, rng.uniform(2, 3.6), rng.uniform(0, 3), rng.uniform(3.5, 6), 7)
            segs += polyline_segs(pts)
        else:
            a = (x0 + rng.uniform(0, 2), y0 + rng.uniform(0, h)); b = (x0 + w / 2, y0 + rng.uniform(0, h)); c = (x0 + w - rng.uniform(0, 2), y0 + rng.uniform(0, h))
            segs += [(a[0], a[1], b[0], b[1]), (b[0], b[1], c[0], c[1])]
    return segs

def text_cs(txt, size, font, anchor=(0.0, 0.0), mirror=False):
    """texte -> CrossSection (mm). size = hauteur du corps de police ; anchor = centre du texte"""
    from matplotlib.textpath import TextPath
    from matplotlib.font_manager import FontProperties
    tp = TextPath((0, 0), txt, size=size, prop=FontProperties(fname=font))
    polys = [pp for pp in tp.to_polygons() if len(pp) >= 3]
    cs = None
    for pp in polys:                                                         # remplissage pair-impair : XOR des contours
        pp = [(float(x), float(y)) for x, y in pp]
        area = sum(pp[i][0] * pp[(i + 1) % len(pp)][1] - pp[(i + 1) % len(pp)][0] * pp[i][1] for i in range(len(pp)))
        c = CS([pp if area > 0 else pp[::-1]])
        cs = c if cs is None else (cs - c) + (c - cs)
    b = cs.bounds()
    cs = cs.translate((-(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2))
    if mirror:
        cs = cs.mirror((1, 0))
    return cs.translate(anchor)

def thread_cs(r_maj, r_min, n=72):
    """section d'un filet simple (V) : le rayon suit une dent triangulaire sur un tour"""
    pts = []
    for k in range(n):
        t = k / n
        r = r_min + (r_maj - r_min) * (1 - abs(2 * t - 1))
        a = 2 * pi * t
        pts.append((r * cos(a), r * sin(a)))
    return poly(pts)

M6 = dict(pitch=1.0, r_maj=2.9, r_min=2.2)      # filet M6 imprimé (vis = molette) ; trou = +0.2 de jeu radial
def thread(h, clr=0.0):
    """filet M6 à droite, de z=0 à z=h (clr = jeu radial pour le trou)"""
    cs = thread_cs(M6['r_maj'] + clr, M6['r_min'] + clr)
    turns = h / M6['pitch']
    return Mn.extrude(cs, h, int(turns * 24), 360.0 * turns)

def neck_cs(w=NECK_W, t=NECK_T, ch=3.0):
    """section octogonale du cou (x = travers, y = épaisseur 0 -> t)"""
    hw = w / 2
    return poly([(-hw + ch, 0), (hw - ch, 0), (hw, ch), (hw, t - ch), (hw - ch, t), (-hw + ch, t), (-hw, t - ch), (-hw, ch)])

def stele(seed=41):
    """stèle gravée (impression couchée sur le dos : z=0 dos plat, z=TAB_T face avant).
       Repère : x travers, y vers le haut ; y=0 = bas de la tablette ; le cou descend jusqu'à l'axe (y=-NECK_UP).
       V8-5 : coins du bas cassés, nom gravé au dos, logement MagSafe, capteur déplacé sous le téléphone,
       cou octogonal, molettes M6 pour les mâchoires."""
    rng = np.random.default_rng(seed)
    rngc = np.random.default_rng(seed + 100)                 # coins cassés (n'influence pas les gravures)
    hw = TAB_W / 2
    # contour : coins du bas cassés irrégulièrement, sommet en arc
    def broken(sx):
        xc, yc = rngc.uniform(19, 25), rngc.uniform(24, 31)
        n = 8
        pts = []
        for i in range(n + 1):
            t = i / n
            x = sx * (hw - xc * t); y = yc * (1 - t)
            if 0 < i < n:                                       # dents irrégulières (vers l'intérieur et l'extérieur)
                x -= sx * rngc.uniform(-1.5, 4.0); y -= rngc.uniform(-1.5, 3.5)
            pts.append((x, y))
        return pts
    left = broken(-1)                                                   # de (-hw, yc) à (-(hw-xc), 0)
    right = broken(1)[::-1]                                             # de (hw-xc, 0) à (hw, yc)
    outline = left + right + [(hw, TAB_H)] + [(hw * cos(t), TAB_H + ARCH * sin(t)) for t in np.linspace(0, pi, 30)][1:-1] + [(-hw, TAB_H)]
    cs = poly(outline)
    for _ in range(9):
        t = rng.uniform(0, 1)
        if t < .5:
            p = (rng.choice([-hw, hw]), rng.uniform(46, TAB_H))
        else:
            a = rng.uniform(.15, pi - .15); p = (hw * cos(a), TAB_H + ARCH * sin(a))
        r_ = rng.uniform(1.6, 3.4)
        if t >= .5:
            cs = cs - CS.circle(r_, 7).translate(p)
    body = ext(cs, TAB_T - 1.6)
    body = U([body, ext(cs.offset(-1.4), 1.6, TAB_T - 1.6)])            # chanfrein avant
    field = cs.offset(-7.5)
    # V8-5 : près des coins cassés, le champ va jusqu'à 2.5 mm du bord (le téléphone pose à plat)
    field = field + (CS.square((TAB_W, 40.0 - PH_Y0)).translate((-hw, PH_Y0)) ^ cs.offset(-1.6))
    body = body - ext(field, 1.2, TAB_T - 1.0)                          # cadre en relief + champ abaissé de 1
    ph_y0 = PH_Y0
    segs = []
    for row in range(4):
        y = ph_y0 + 71 + 4 + row * 11.0
        for col in range(14):
            x = -hw + 12 + col * 10.6
            if (x / (hw - 8)) ** 2 + ((y + 9) - TAB_H) ** 2 / (ARCH + 4) ** 2 > 1 and y + 9 > TAB_H:
                continue
            if y + 9 > TAB_H + ARCH - 9:
                continue
            segs += glyph_segs(rng, x, y)
    for side in (-1, 1):
        for row in range(6):
            y = ph_y0 + 8 + row * 11.0
            segs += glyph_segs(rng, side * (hw - 10) - 3.5 * (1 if side > 0 else -1) - (7 if side > 0 else 0), y, 6, 9)
    segs += polyline_segs(arc_pts(0, TAB_H + 4, 9, 0, 2 * pi, 30)) + polyline_segs(arc_pts(0, TAB_H + 4, 5.5, 0, 2 * pi, 24))
    for i in range(5):
        a = pi / 2 + i * 2 * pi / 5; b = pi / 2 + (i + 2) * 2 * pi / 5
        segs.append((5.5 * cos(a), TAB_H + 4 + 5.5 * sin(a), 5.5 * cos(b), TAB_H + 4 + 5.5 * sin(b)))
    eng = ext(strokes_cs(segs, 1.25) ^ field, 1.6, TAB_T - 1.9)
    body = body - eng
    # cassure en 3D : éclats arrachés au dos des coins du bas (plus profonds que le contour de face)
    for sx in (-1, 1):
        # facettes de cassure planes, pentes ≥ 45° (imprimables sans support : le dos est sur le plateau)
        for k in range(4):
            reg = boxz(26, 30, -1, 7.5, sx * (hw - 11 + rngc.uniform(-4, 4)), 10 + rngc.uniform(-6, 8))
            n = np.array([sx * rngc.uniform(0.35, 0.8), -rngc.uniform(0.15, 0.55), -rngc.uniform(0.45, 0.68)])
            n /= np.linalg.norm(n)
            P0 = np.array([sx * (hw - rngc.uniform(5, 11)), rngc.uniform(3, 18), rngc.uniform(1.5, 4.5)])
            body = body - reg.trim_by_plane(tuple(float(v) for v in n), float(n @ P0))
    # cornes de pierre
    for s in (-1, 1):
        ctrl = [(s * (hw - 12), TAB_H - 1, TAB_T / 2), (s * (hw + 6), TAB_H + 7, TAB_T / 2), (s * (hw + 14), TAB_H + 20, TAB_T / 2), (s * (hw + 9), TAB_H + 38, TAB_T / 2 - 1)]
        pts = catmull(ctrl, 8)
        rr = list(np.linspace(9.5, 2.2, len(pts)))
        body = U([body, tube(pts, rr, seg=10)])
    # cou octogonal (pierre taillée) + une gorge de décor ; passage de l'axe à plat (D)
    ny0, ny1 = -(NECK_UP + 8), 4.0
    neck = Mn.extrude(neck_cs(), ny1 - ny0).rotate((-90, 0, 0)).translate((0, ny0, NECK_T))
    neck = neck - (Mn.extrude(neck_cs(NECK_W + 2, NECK_T + 2, 3.5), 1.6).rotate((-90, 0, 0)).translate((0, -7.5, NECK_T + 1))
                   - Mn.extrude(neck_cs(NECK_W - 1.6, NECK_T - 1.6, 2.4), 1.6).rotate((-90, 0, 0)).translate((0, -7.5, NECK_T - 0.8)))
    body = U([body, neck])
    hole = Mn.extrude(dshape_cs(3.1, 2.55).rotate(90), NECK_W + 4).rotate((0, 90, 0)).translate((-(NECK_W + 4) / 2, -NECK_UP, NECK_T / 2))
    body = body - hole
    # V8-5 : logement du disque acier MagSafe (dans le champ, sous le téléphone)
    body = body - cyl(MAG_D + 1, MAG_R, c=(MAG_C[0], MAG_C[1], TAB_T - 1.0 - MAG_D), seg=96)
    # V8-5 : TCRT5000 couché sous le bas du téléphone, capteur vers le centre, broches vers l'extérieur.
    # Fond 0.4 mm : le dessus du capteur reste sous le champ. Les fils repassent sous la carte jusqu'au canal.
    tx0, ty = 20.0, PH_Y0 + 8.8
    tx1 = tx0 + 49.5
    body = body - boxz(tx1 - tx0, 12.6, 0.4, TAB_T + 1, (tx0 + tx1) / 2, ty)
    body = U([body] + [cyl(4.6, 1.5, c=(tx0 + 0.5 + d, ty, 0.4), seg=20) for d in (3.0, 16.5)])
    zc = TAB_T - 7
    body = body - Mn.batch_hull([boxz(4, 4, zc - 2, zc + 2, tx0 + 1, ty), boxz(4, 4, zc - 2, zc + 2, 9, ty)])
    body = body - Mn.batch_hull([cyly(1, 2.0, c=(9, ty, zc)), cyly(1, 2.0, c=(9, -22, zc))])
    body = body - Mn.batch_hull([cyly(1, 2.0, c=(9, -22, zc)), cyl(1, 2.2, c=(9, -31, -1), seg=16)])
    # V8-5 : mâchoires : clavette de guidage + trou fileté M6 pour la molette
    for sx in (-1, 1):
        k0, k1 = JAW_KEY
        body = U([body, boxz(k1 - k0, 8.2, TAB_T - 0.2, TAB_T + 2.0, sx * (k0 + k1) / 2, JAW_Y)])
        body = body - thread(7.6, clr=0.2).translate((sx * JAW_KNOB_X, JAW_Y, TAB_T - 7.5))
        body = body - cyl(1.0, 3.6, 2.9, c=(sx * JAW_KNOB_X, JAW_Y, TAB_T - 0.7), seg=32)      # chanfrein d'entrée
    # V8-5 : nom gravé au dos (lisible de derrière), police Grenze Gotisch
    t1 = text_cs('Belzébuth', 37.0, FONT, (0, 73.0), mirror=True)
    t2 = text_cs('Belzé pour les intimes', 10.0, FONT2, (0, 44.0), mirror=True)
    body = body - ext(t1 + t2, 1.8, -1.0)                                # 0.8 de creux
    return body.trim_by_plane((0, 0, 1), 0.0)

def machoire(side=1, p=None):
    """V8-5 : mâchoire réglable (PLA ou TPU), repère stèle : z=0 = face de la stèle, x vers le bord.
       Rebord bas (le téléphone pose dessus) + bras latéral ; faces penchées de JAW_A : le téléphone se glisse
       par le haut entre les deux bras. Fente : la clavette de la stèle la guide, la molette M6 la serre."""
    t = tan(radians(JAW_A))
    H, ROOF = 14.0, 2.0
    yw = PH_Y0 - 2.0                                                          # mur porteur y yw -> PH_Y0
    x0 = -46.0
    low = boxz(4.5 - x0, yw + 1.5, 0, 5.0, (x0 + 4.5) / 2, (yw - 1.5) / 2)    # partie basse (molette)
    prof = poly([(yw, 0), (PH_Y0, 0), (PH_Y0 + H * t, H), (PH_Y0 + H * t, H + ROOF), (yw, H + ROOF)])
    lip = Mn.extrude(prof, 4.5 - x0).rotate((90, 0, 90)).translate((x0, 0, 0))
    armp = poly([(0, 0), (4.5, 0), (4.5, H + ROOF), (-H * t, H + ROOF), (-H * t, H)])
    arm = Mn.extrude(armp, 45.0 - yw).rotate((90, 0, 0)).translate((0, 45.0, 0))
    j = U([low, lip, arm])
    lo, hi = JAW_P
    k0, k1 = JAW_KEY
    a0 = k0 - hi - 0.4; a1 = JAW_KNOB_X - lo + 3.4
    slot = Mn.batch_hull([cyl(20, 4.3, c=(a0 + 4.3, JAW_Y, -1), seg=32), cyl(20, 4.3, c=(a1 - 4.3, JAW_Y, -1), seg=32)])
    slot = U([slot, boxz(a1 - a0 - 8.6 + 8.6, 8.6, -1, 19, (a0 + a1) / 2, JAW_Y)])
    j = j - slot
    for i in range(4):                                                       # repères tous les 5 mm
        j = j - boxz(0.8, 1.6, 4.4, 6, -12 - i * 5.0, -0.7)
    if side < 0:
        j = j.mirror((1, 0, 0))
    if p is not None:
        j = j.translate((side * p, 0, 0))
    return j

def molette():
    """V8-5 : molette de réglage (PLA noir), impression : collerette à plat (z 0 -> 5.5), tige filetée M6 vers le haut.
       Montée : la tige va dans la stèle, la face z=5.5 serre la mâchoire."""
    knob = cyl(5.5, 6.0, seg=48)
    for k in range(12):                                                      # moletage
        a = radians(k * 30)
        knob = knob - cyl(7, 0.9, c=(6.2 * cos(a), 6.2 * sin(a), -1), seg=12)
    knob = knob - (cyl(1.2, 7, c=(0, 0, -0.01)) - cyl(1.2, 6.0, 4.8, c=(0, 0, -0.01)))   # chanfrein du dessus
    stud = thread(10.0).translate((0, 0, 5.5))
    tip = cyl(0.8, 2.3, 1.6, c=(0, 0, 15.5), seg=24)
    return U([knob, stud, tip])

def test_filet():
    """V8-5 : petit bloc de PETG gris avec le même trou fileté M6 + clavette que la stèle (essai de la molette)"""
    b = boxz(34, 18, 0, TAB_T)
    b = U([b, boxz(JAW_KEY[1] - JAW_KEY[0], 8.2, TAB_T - 0.2, TAB_T + 2.0, -8.0, 0)])
    b = b - thread(7.6, clr=0.2).translate((9.0, 0, TAB_T - 7.5))
    b = b - cyl(1.0, 3.6, 2.9, c=(9.0, 0, TAB_T - 0.7), seg=32)
    return b

def cale_magsafe():
    """V8-5 : cale de 1 mm à mettre sous le disque acier s'il ne fait que 1 mm d'épaisseur"""
    return cyl(1.0, MAG_R - 0.4, seg=96)

def roue():
    """roue de la vis sans fin du C0007 : V8-6 24 dents au pas de la vis (2.0 mm, module 2/π), alésage à plat Ø6"""
    g = ext(gear_cs(WHEEL_N, WORM_M) - dshape_cs(3.15, 2.6), 5.0)
    return U([g, ext(CS.circle(5.5, 32) - dshape_cs(3.15, 2.6), 7.0)])

def axe_inclinaison():
    """axe Ø6 à plat, imprimé couché sur le plat, longueur 106"""
    return Mn.extrude(dshape_cs(3.0, 2.5), 106.0).rotate((0, 90, 0))      # plat vers -Z (posé sur le plateau)

def capuchon(seed):
    rng = np.random.default_rng(400 + seed)
    d = sph(5.2, 18).trim_by_plane((0, 0, 1), 0).scale((1, 1, .65))
    d = U([d, cyl(4.0, 3.05, c=(0, 0, -4.0), seg=24)])
    d = SUB(d, [sph(.9, 6, (rng.uniform(-3, 3), rng.uniform(-3, 3), 3.0)) for _ in range(3)])
    return d.translate((0, 0, 4.0))
