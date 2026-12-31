# -*- coding: utf-8 -*-
"""Belzé V8 — socle, trappe, pierres-boutons, patins, guides de lumière."""
from lib import *

# ---------- cotes maîtresses (repère monté : Z vers le haut, face 0 vers +X, face 5 = arrière vers -X) ----------
N = 10
# V8-3 : une assise de pierres en moins (socle 15 mm plus bas), plancher séparé en transparent
DROP = 11.8            # abaissement de tout ce qui est au-dessus de la plinthe
PLINTH_H = 18.2        # hauteur de l'unique assise de la plinthe
DECK_Z = 60.0 - DROP   # dessus du plateau intérieur du socle (48.2)
COPE_Z = 63.5 - DROP   # dessus de la margelle (pied des panneaux de cage) (51.7)
DALLE_Z0 = 208.0 - DROP  # dessous de la dalle (196.2)
LIP_AP, LIP_T = 99.0, 5.0     # rebord intérieur au pied du socle : le plancher transparent pose dessus
FLOOR_T = 4.0                 # épaisseur du plancher transparent (z 5 -> 9)
CAV_AP = 109.0                # cavité de la plinthe (murs de 7.5 mm)
COL_R = 70.0                  # colonnes du plancher qui portent le plateau (5 vis)
COLS = [(COL_R * cos(radians(18 + 72 * k)), COL_R * sin(radians(18 + 72 * k))) for k in range(5)]
PAD_ANG = [18 + 72 * k for k in range(5)]   # 5 pattes au pied du socle (portent plancher + patins)
LIP_SCREWS = [(80 * cos(radians(a)), 80 * sin(radians(a))) for a in PAD_ANG]
FLOOR_AP = 84.0              # plancher : passe par l'ouverture du dessus (85.8)
SOCKET = 7.5                  # douilles carrées des montants (tenons 7 × 7)
PANEL_AP0, PANEL_AP1 = 92.0, 86.0   # apothème de l'axe des montants (bas / haut)
LANT_AP = 80.0         # apothème extérieur de la lanterne
LANT_Z0, LANT_H = 57.0 - DROP, 150.0
R_POST0 = PANEL_AP0 / cos(pi / N)
R_POST1 = PANEL_AP1 / cos(pi / N)
TRAP_W, TRAP_D = 116.0, 62.0        # V8-5 : trappe = simple couvercle (X × Y)
OPEN_W, OPEN_D = 69.0, 42.0         # V8-5b : ouverture du plancher = longueur du logement (le fond des fentes de contact reste plein)
TRAP_SCREWS = [(51, 24), (-51, 24), (51, -24), (-51, -24)]   # V8-6 : 4 vis M4 × 12 fraisées dans 4 inserts M4
CELL_Z = LIP_T + 0.2 + 9.25          # V8-5b : axe des accus (14.45) : les accus reposent sur la trappe (0.2 de jeu)
FEET = [(106.5 * cos(radians(a)), 106.5 * sin(radians(a))) for a in PAD_ANG]   # V8-4 : patins Ø14 au bout des pattes (le tournevis passe à côté)
ZONE_FACES = [0, 2, 4, 6, 8]

def face_frame(a_deg, r, z):
    """matrice 3x4 : X local = normale sortante, Y local = tangente, Z = haut"""
    a = radians(a_deg)
    return [[cos(a), -sin(a), 0, r * cos(a)], [sin(a), cos(a), 0, r * sin(a)], [0, 0, 1, z]]

SLOPE = degrees(atan2(15, 28))   # inclinaison du talus

def talus_frame(a_deg):
    """repère du talus : X normale sortante inclinée, Y tangente, Z montant le long de la pente"""
    a = radians(a_deg); s = radians(SLOPE)
    # centre de la face du talus (milieu de pente), sur la ligne extérieure (r 116.5 à z30 -> r 101.5 à z58)
    rc, zc = (116.5 + 101.5) / 2, 44.0 - DROP
    n = np.array([cos(a) * cos(s), sin(a) * cos(s), sin(s)])
    t = np.array([-sin(a), cos(a), 0])
    u = np.array([-cos(a) * sin(s), -sin(a) * sin(s), cos(s)])
    o = np.array([rc * cos(a), rc * sin(a), zc])
    return np.column_stack([n, t, u, o]).tolist(), n, t, u, o

def post_xy(k, ap=None):
    """position du montant k (sommet entre les faces k-1 et k), recentrée de 1.5 vers l'intérieur"""
    R = R_POST0 if ap is None else ap / cos(pi / N)
    a = radians(k * 36 - 18); af = radians(k * 36)
    return R * cos(a) - 1.5 * cos(af), R * sin(a) - 1.5 * sin(af)

def socle(seed=11):
    """V8-3 : anneau de pierre seul (une assise de plinthe + talus + margelle). Le fond est un
       plancher transparent séparé, vissé sur le rebord intérieur du pied."""
    rng = np.random.default_rng(seed)
    parts = []
    T0 = PLINTH_H
    core = U([ext(ngon(112), T0), ext(ngon(112), 28, T0, (98 / 112, 98 / 112))])
    parts.append(core)
    # assise unique : 2 pierres décalées par pan, hauteur 17.8
    for k in range(N):
        a = k * 36
        w = 2 * 116.5 * tan(pi / N)
        off = rng.uniform(-6, 6)
        for s_, ww in ((-1, w / 2 + off), (1, w / 2 - off)):
            b2 = stone(6, ww - 2.0 + rng.uniform(-.6, .3), T0 - 0.4, rng, ch=1.3, n=4, pits=1,
                       pit_faces=(1, 0, 1, 1, 1, 0))
            yc = s_ * (w / 2 - ww / 2) if s_ < 0 else (w / 2 - ww / 2)
            yc = (-w / 2 + ww / 2) if s_ < 0 else (w / 2 - ww / 2)
            parts.append(b2.translate((0, yc, 0)).transform(face_frame(a, 113.5, T0 / 2 + 0.1)))
    # talus : pans pairs = 1 grande pierre (porte la pierre-rune), pans impairs = 2 pierres
    for k in range(N):
        a = k * 36
        F, n, t, u, o = talus_frame(a)
        wmid = 2 * 109 * tan(pi / N)
        if k % 2 == 0:
            b = stone(5, wmid - 2.4, 30.4, rng, ch=1.3, n=6, pits=1, pit_faces=(1, 0, 1, 1, 1, 0), sp=3).translate((-2.5, 0, 0))
            parts.append(b.transform(F))
        else:
            for s_, hh in ((-1, 14.6), (1, 14.8)):
                b = stone(5, wmid - 2.4 - s_ * 1.5, hh, rng, ch=1.2, n=4, pits=1, pit_faces=(1, 0, 1, 1, 1, 0), sp=2)
                parts.append(b.translate((-2.5, 0, s_ * 7.6)).transform(F))
    # margelle (anneau apothème 86 -> 102), dessous extérieur à 45°, joints aux sommets, éclats
    z0 = COPE_Z - 6.0
    cope = U([ext(ngon(98), 6.0, z0), ext(ngon(98), 4.0, z0, (102 / 98, 102 / 98)), ext(ngon(102), 2.0, z0 + 4.0)])
    cut = []
    for k in range(N):
        a = k * 36 - 18
        cut.append(box(22, 1.4, 2.2, (94, 0, COPE_Z)).rotate((0, 0, a)))
        for _ in range(3):
            rr = rng.choice([86.0, 102.0]) if rng.random() < .5 else rng.uniform(88, 100)
            aa = radians(k * 36 + rng.uniform(-14, 14))
            cut.append(sph(rng.uniform(1.2, 2.4), 7, (rr * cos(aa), rr * sin(aa), COPE_Z)))
        aa = radians(k * 36 + rng.uniform(-10, 10)); rr = rng.uniform(90, 98)
        if rng.random() < .6:
            cut.append(sph(rng.uniform(10, 14), 28, (rr * cos(aa), rr * sin(aa), COPE_Z + rng.uniform(9.4, 13.5))))
    parts.append(SUB(cope, cut))
    body = U(parts)
    # ---------- évidements ----------
    zf = DECK_Z - 5.5                       # dessous du plateau
    zt = zf - (CAV_AP - 86.0) / 1.111       # début du cône de la cavité (pente 48°)
    holes = [ext(ngon(CAV_AP), zt + 0.11, -0.1),                             # cavité de la plinthe (murs 7.5)
             ext(ngon(CAV_AP), zf - zt, zt, (86 / CAV_AP, 86 / CAV_AP)),      # cône sous la margelle
             ext(ngon(85.8), 20, zf)]                                         # ouverture du plateau
    # douilles des montants 7.5 × 7.5 × 6 + vis par dessous (lamage Ø9 plat à 6.2 mm sous la douille)
    for k in range(N):
        cx, cy = post_xy(k)
        holes.append(box(SOCKET, SOCKET, 6.2, (0, 0, COPE_Z - 3.0)).rotate((0, 0, k * 36)).translate((cx, cy, 0)))
        holes.append(cyl(14, 1.7, c=(cx, cy, COPE_Z - 18), seg=16))
        holes.append(cyl(12, 4.5, c=(cx, cy, COPE_Z - 6.0 - 6.2 - 12), seg=32))
    # fenêtres des pierres-runes (36.4 × 17.4) + logement de 1 mm autour
    for k in ZONE_FACES:
        F, n, t, u, o = talus_frame(k * 36)
        holes.append(box(30, 36.4, 17.4).translate((-10, 0, 0)).transform(F))
        holes.append(box(2, 40.4, 21.0).translate((0, 0, 0)).transform(F))
    # arrière (face 5, -X) : prise USB-C, fente de la carte de charge, interrupteur, guides de lumière
    holes.append(box(10, 13.4, 7.6, (-117.5, 0, 9.5)))
    holes.append(box(9.0, 18.4, 6.4, (-110.5, 0, 8.5)))
    holes.append(box(12, 13.4, 9.4, (-117.5, 24, 11.0)))
    holes.append(box(8.6, 20, 16, (-110.2, 24, 13.5)))
    for y in (-15, -21):
        holes.append(cylx(14, 1.65, c=(-113, y, 13.0), seg=16))
        holes.append(cylx(2.2, 2.45, c=(-117.6, y, 13.0), seg=16))
    body = SUB(body, holes)
    parts = []
    # 5 pattes au pied (portent le plancher et les patins) + patte arrière de la carte de charge
    for a in PAD_ANG:
        parts.append(boxz(38, 24, 0, LIP_T, 95.0, 0).rotate((0, 0, a)))              # V8-4 : r 76 -> 114
    parts.append(boxz(34, 24, 0, LIP_T, -93.0, 0))
    parts.append(boxz(30, 17.0, LIP_T, LIP_T + 0.8, cx=-92, cy=0))
    for s_ in (-1, 1):
        parts.append(boxz(30, 1.6, LIP_T, LIP_T + 3.0, cx=-92, cy=s_ * 9.6))
    body = U([body] + parts)
    h2 = []
    for x, y in FEET:                                                         # empreintes des patins Ø18
        h2.append(cyl(2.5, 7.4, c=(x, y, -1), seg=40))
    for k in range(1, N, 2):                                                  # V8-4 : passage du tournevis Ø7 pour les vis des montants
        cx, cy = post_xy(k)
        h2.append(cyl(LIP_T + 2, 3.5, c=(cx, cy, -1), seg=32))
    for x, y in LIP_SCREWS:                                                   # vis du plancher (par dessous)
        h2.append(cyl(LIP_T + 1, 1.7, c=(x, y, -0.5), seg=16))
        h2.append(cyl(2.3, 4.3, c=(x, y, -0.1), seg=32))
    return SUB(body, h2)

def plancher():
    """V8-3 : plancher transparent (repère monté, z 5 -> 9). Il passe par l'ouverture du dessus du socle,
       pose sur les 5 pattes du pied et s'y visse par dessous. Porte les 4 inserts M4 de la trappe et les 5 colonnes (inserts M4) du plateau et les
       5 colonnes du plateau. Les vis des montants de cage se posent par dessous, entre les pattes."""
    z0, z1 = LIP_T, LIP_T + FLOOR_T
    p = [ext(ngon(FLOOR_AP), FLOOR_T, z0)]
    for x, y in TRAP_SCREWS:
        p.append(cyl(10.0, 6.0, c=(x, y, z1), seg=32))                          # V8-6 : bossage Ø12 de l'insert de la trappe
    for x, y in COLS:
        p.append(cyl(DECK_Z - 5.5 - z1, 6.0, c=(x, y, z1), seg=32))             # V8-6 : colonnes Ø12 (insert M4 en tête)
    for x, y in LIP_SCREWS:
        p.append(cyl(4.0, 4.0, c=(x, y, z1), seg=24))
    body = U(p)
    holes = [boxz(31, 22, z0 - 1, z1 + 1, cx=-92, cy=0)]                       # encoche de la carte de charge
    for sy in (-1, 1):                                                         # V8-5 : 2 fenêtres sous les accus (barrette de 1.5 sous la cloison)
        holes.append(boxz(OPEN_W, OPEN_D / 2 - 0.75, z0 - 1, z1 + 1, 0, sy * (0.75 + (OPEN_D / 2 - 0.75) / 2)))
    for x, y in TRAP_SCREWS:
        holes.append(insert_hole(x, y, z0, down=False))                          # V8-6 : insert M4 vissé par dessous
    for x, y in COLS:
        holes.append(insert_hole(x, y, DECK_Z - 5.5))                            # V8-6 : insert M4 en tête de colonne
    for x, y in LIP_SCREWS:
        holes.append(cyl(8.5, 1.25, c=(x, y, z0 - 0.5), seg=16))
    p = SUB(body, holes)
    return U([p, berceau_accus()])                                             # V8-5 : berceau des accus d'une seule pièce avec le plancher

def plateau():
    """plateau amovible du socle (repère monté : z 54.5 -> 60) : rainure de lanterne, assise du noyau"""
    p = ext(ngon(85.3), 5.5)
    p = p - (ext(ngon(LANT_AP + .6), 4, 2.5) - ext(ngon(LANT_AP - 2.0 - .6), 4, 2.5))   # rainure 2.4 × 3
    p = p - boxz(46, 30, -1, 7)                                                           # passage des fils
    for x, y in [(-40, -40), (40, -40)]:
        p = p - cyl(8, 1.25, c=(x, y, -1), seg=16)                                       # vis du châssis
    p = U([p] + [cyl(3.0, 1.45, c=(x, y, 5.5), seg=20) for x, y in [(-20, 40), (20, 40)]])   # pions
    for x, y in COLS:                                                                     # V8-6 : 5 vis M4 fraisées dans les inserts des colonnes
        p = p - m4_fraise(x, y, 5.5, 5.5)
    return p

CELL_L = 65.0                       # accus Sony VTC6 (C0114) sans protection
CONTACT = dict(w=13.0, h=12.0, t=1.0, tab=7.5)   # lamelles C0100 : 13 de large, < 1 mm, languette 7.5. Prototype imprimé avec w=12 (fente trop étroite d'1 mm, agrandie à la lime) ; w=13 pas encore réimprimé.

def berceau_accus():
    """V8-5b : berceau FIXE des 2 accus 18650 (repère monté : sur le plancher, z 9 -> 26.75), imprimé avec le plancher.
       Les accus entrent PAR DESSOUS, par l'ouverture du plancher, et REPOSENT SUR LA TRAPPE.
       Lamelles C0100 glissées par le dessus dans une fente de 1 mm, SANS lèvre devant : le bout plat de l'accu
       ne touche que la lamelle (dôme du + / ressort du −). La lamelle est tenue en bas par le plancher, derrière par
       le mur, et devant par le haut de la languette (pincée au-dessus de la voûte).
       Entre les faces des lamelles : 69 = 65 (accu) + 1 (dôme du +) + 3 (ressort du − comprimé)."""
    z0 = LIP_T + FLOOR_T
    z1 = CELL_Z + 9.9 + 2.4                   # dessus du berceau (26.75)
    c = CONTACT
    xl = OPEN_W / 2                           # face des lamelles (± 34.5)
    xs1 = xl + c['t']                         # mur du fond de la fente
    p = boxz(2 * (xs1 + 4.0), 48.0, z0, z1)
    for y in (-10.2, 10.2):
        p = p - (tear_x(2 * xl, 9.7, c=(0, y, CELL_Z)) ^ boxz(200, 200, 0, CELL_Z + 9.9))    # voûte en goutte écrêtée (pont de 7.6 mm) : sans support
        p = p - boxz(2 * xl, 19.4, z0 - 1, CELL_Z, 0, y)                          # ouvert en bas
        for sx in (-1, 1):
            p = p - boxz(c['t'], c['w'] + 0.6, z0 - 1, z1 + 1, sx * (xl + c['t'] / 2), y)    # fente : la lamelle descend jusqu'au plancher
            p = p - boxz(2.5, 5.0, z1 - 3.5, z1 + 1, sx * (xs1 + 1.25), y)                   # place de la soudure, DERRIÈRE la languette
    xr = xs1 + 1.6
    p = p - boxz(3.0, 24.0, z1 - 1.5, z1 + 1, -xr, 0)                            # rigole du fil de liaison (série)
    p = p - boxz(3.0, 12.0, z1 - 1.5, z1 + 1, xr, -10.2 - 7)                     # sorties + et -
    p = p - boxz(3.0, 12.0, z1 - 1.5, z1 + 1, xr, 10.2 + 7)
    p = p - cyl(2.0, 8.8, c=(0, 0, z1 - 1.2), seg=40)                            # logement du BMS rond Ø17 (1.2 de creux)
    return p

def trappe():
    """V8-5b : trappe = simple couvercle sous le plancher (repère monté : z 2.5 -> 5), porte les accus,
       4 vis M4 × 12 fraisées dans 4 inserts M4 du plancher (V8-6 : on l'ouvre souvent)"""
    p = boxz(TRAP_W, TRAP_D, 2.5, LIP_T)
    for x, y in TRAP_SCREWS:
        p = p - m4_fraise(x, y, 2.5, 2.5, head_up=False)                          # V8-6 : M4 × 12 fraisée dans l'insert du plancher
    p = p - boxz(16, 3.0, 2.4, 3.6, 0, -TRAP_D / 2 + 1.2)                         # encoche pour l'ouvrir
    return p

RUNE_R = 5.9          # rayon du cercle des runes (V8-2 : runes au pochoir, traversantes)
RUNE_W = 1.3          # largeur des traits

def rune_segs(seed):
    """rune au pochoir : cercle coupé en 3 arcs (ponts de pierre) + rune ouverte (aucune boucle fermée,
       aucun trait ne touche le cercle) : la pierre reste d'un seul morceau."""
    k = seed % 5
    segs = []
    for a0 in (0.0, 2 * pi / 3, 4 * pi / 3):                 # 3 arcs, ponts de ≈ 1.7 mm
        segs += polyline_segs(arc_pts(0, 0, RUNE_R, a0 + 0.36, a0 + 2 * pi / 3 - 0.36, 9))
    if k == 0:    # ᛉ algiz
        segs += [(0, -3.6, 0, 3.4), (0, 0.6, -2.6, 3.4), (0, 0.6, 2.6, 3.4)]
    elif k == 1:  # ᛏ tiwaz
        segs += [(0, -3.8, 0, 3.6), (0, 3.6, -2.4, 1.2), (0, 3.6, 2.4, 1.2)]
    elif k == 2:  # ᛋ sowilo
        segs += polyline_segs([(-1.6, 3.6), (1.4, 1.1), (-1.4, -1.1), (1.6, -3.6)])
    elif k == 3:  # ᚠ fehu
        segs += [(-1.6, -3.8, -1.6, 3.6), (-1.6, 3.6, 2.2, 1.4), (-1.6, 1.0, 2.2, -1.2)]
    else:         # ᛇ eihwaz
        segs += [(0, -3.4, 0, 3.4), (0, 3.4, 2.2, 1.6), (0, -3.4, -2.2, -1.6)]
    return segs

def rune_cs(seed, grow=0.0):
    # X inversé : la face avant est imprimée contre le plateau, on la regarde « par derrière »
    return strokes_cs([(-a, b, -c, d) for a, b, c, d in rune_segs(seed)], RUNE_W + 2 * grow)

STONE_RIM = (35.6, 16.6, 1.2)      # rebord : extérieur X × Y, épaisseur de paroi
STONE_FRONT_T = 1.4                # V8-7b : face avant amincie (1.4 mm = 7 couches) et parfaitement plate (0°)
RUNE_BACK_W = 15.0                 # V8-7b : plaque arrière de la rune limitée au centre (Ø13.1), laisse place aux ailes d'alu
RUNE_BACK_T = 1.0                  # V8-7b : épaisseur de la plaque arrière de la rune (z 1.40 -> 2.40)

LED_PLATE = (2.50, 4.30)           # V8-7b : porte-LED dans la pierre (repère pierre : z vers l'intérieur)
ALU_PAD_Z0 = 1.50                  # V8-7b : face d'appui des épaulements presse-alu (0.10 mm derrière le dos de la pierre)
ALU_WIN = 14.0                     # fenêtre sans alu au milieu (le cercle de la rune fait Ø13.1)
STAPLE_X, STAPLE_Y = 11.5, 4.5     # trous de l'agrafe de fil qui relie les 2 ailes d'alu

def pierre_bouton(seed):
    """pierre-bouton en PETG gris (impression face visible sur le plateau, parfaitement à plat).
       Repère d'impression : Z=0 face avant, Z vers l'intérieur. Rune découpée à travers (pochoir).
       V8-7b : face avant amincie à 1.4 mm sans inclinaison ni cuvette, derrière la rune : 2 ailes d'alu
       plaquées directement contre le dos de la pierre par le porte-LED, tenu par 2 crans dans le rebord."""
    rng = np.random.default_rng(100 + seed)
    rx, ry, rw = STONE_RIM
    ft = STONE_FRONT_T
    front = cblock(40.0, 20.6, ft, ch=0.45).translate((0, 0, ft / 2))
    rim = boxz(rx, ry, ft - 0.1, ft + 4.8) - boxz(rx - 2 * rw, ry - 2 * rw, ft - 0.2, ft + 4.9)
    bumps = [box(4, .7, 1.2, (0, s * (ry / 2 + .3), ft + 3.8)) for s in (-1, 1)]
    # crans du porte-LED : 0.5 de saillie, dessous plat à z 4.35, rampe vers l'arrière (on clipse en poussant)
    yi = ry / 2 - rw
    cs = poly([(0, 0), (0.5, 0), (0, 1.0)])                       # profil (saillie, hauteur)
    clips = []
    for sgn in (-1, 1):
        pr = ext(cs, 10.0).rotate((90, 0, 0)).rotate((0, 0, 90))     # prisme le long de X
        bb = pr.bounding_box()
        pr = pr.translate((-(bb[0] + bb[3]) / 2, -bb[1], -bb[2]))  # y 0..0.5, z 0..1
        if sgn > 0:
            pr = pr.rotate((0, 0, 180)).translate((0, 0, 0))
            bb = pr.bounding_box(); pr = pr.translate((-(bb[0] + bb[3]) / 2, 0, 0))
            clips.append(pr.translate((0, yi, LED_PLATE[1] + 0.05)))
        else:
            clips.append(pr.translate((0, -yi, LED_PLATE[1] + 0.05)))
    p = U([front, rim] + bumps + clips)
    p = p - ext(rune_cs(seed, 0.05), ft + 1.0, -0.5)               # rune traversante (jeu 0.15 avec l'insert)
    return p

def rune_insert(seed, mounted=False):
    """rune transparente : plaque d'appui centrale 15.0 × 13.8 × 1.0 + traits qui remplissent le pochoir.
       Dessinée dans le repère de la pierre (traits z 0..1.45, plaque z 1.40..2.40), puis retournée
       par ROTATION de 180° autour de X pour l'impression (plaque sur le plateau)."""
    rx, ry, rw = STONE_RIM
    ft = STONE_FRONT_T
    m = U([boxz(RUNE_BACK_W, ry - 2 * rw - 0.4, ft, ft + RUNE_BACK_T), ext(rune_cs(seed, -0.1), ft + 0.05, 0.0)])
    if mounted:
        return m
    return m.rotate((180, 0, 0)).translate((0, 0, ft + RUNE_BACK_T))

def porte_led(mounted=False):
    """V8-7b : porte-LED transparent (32.8 × 13.8 × 1.8) clipsé derrière la rune, avec 2 épaulements
       latéraux (z 1.50 -> 2.50) qui plaquent les 2 ailes d'alu directement contre le dos de la pierre grise
       à 1.4 mm du doigt. Trou Ø5.3 : la LED Ø5 s'enfonce jusqu'à toucher la rune.
       2 trous Ø1.3 + rainures devant/dos : agrafe de fil dénudé qui relie les 2 ailes et appuie sur l'alu.
       Repère pierre (z 1.50 -> 4.30) si mounted, sinon face arrière (z1) sur le plateau (0 support)."""
    rx, ry, rw = STONE_RIM
    z0, z1 = LED_PLATE
    inner_w = rx - 2 * rw - 0.4
    inner_h = ry - 2 * rw - 0.4
    shoulder_w = (inner_w - RUNE_BACK_W) / 2 - 0.3
    parts = [boxz(inner_w, inner_h, z0, z1)]
    for s in (-1, 1):
        cx = s * (RUNE_BACK_W / 2 + 0.3 + shoulder_w / 2)
        parts.append(boxz(shoulder_w, inner_h, ALU_PAD_Z0, z0 + 0.05, cx, 0))
    p = U(parts)
    h = [cyl(4, 2.65, c=(0, 0, z0 - 1), seg=32)]
    for s in (-1, 1):
        h.append(cyl(4, 0.65, c=(s * STAPLE_X, STAPLE_Y, ALU_PAD_Z0 - 0.5), seg=12))
        h.append(boxz(4.0, 1.0, ALU_PAD_Z0 - 0.5, ALU_PAD_Z0 + 0.35, s * (STAPLE_X + 2.0), STAPLE_Y))   # rainure devant (bout replié sur l'alu)
    h.append(boxz(2 * STAPLE_X, 1.0, z1 - 0.5, z1 + 1, 0, STAPLE_Y))                                   # rainure au dos (pont de l'agrafe)
    p = SUB(p, h)
    return p if mounted else p.rotate((180, 0, 0)).translate((0, 0, z1))

def patin():
    return cyl(3.0, 7.0, seg=48)      # Ø14 (V8-4)

def guide_lumiere():
    return U([cyl(1.2, 2.35, seg=24), cyl(10.0, 1.55, c=(0, 0, 1.2), seg=24)])
