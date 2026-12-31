# -*- coding: utf-8 -*-
"""Belzé V8 — noyau (châssis, plaque haute, coque), transmission (axe, couronne, pignon, disque)."""
from lib import *
from parts1 import DECK_Z

# repère monté du noyau : dessous du châssis à z = DECK_Z (60)
TOP_Z = 160.0            # dessous de la plaque haute
SHAFT_OD, SHAFT_FLAT, SHAFT_BORE = 12.0, 5.0, 3.6
GEAR_Z, PIN_Z = 40, 13   # couronne 40 dents, pignon 13 dents, module 1
CDIST = (GEAR_Z + PIN_Z) / 2.0          # 26.5
FORK_R = 25.6            # face de la patte porte-fourche (rayon, côté +Y)
DISC_R = 18.5

def chassis():
    """socle du noyau : plaque 92 × 92 + dos porte-cartes + 2 colonnes (repère : z=0 dessous)"""
    p = [boxz(92, 92, 0, 4)]
    wall = boxz(84, 3, 4, 100, 0, -22.5)
    p.append(wall)
    for x in (-40, 40):
        p.append(boxz(8, 8, 4, 100, x, 40))
        p.append(Mn.batch_hull([boxz(12, 12, 88.0, 100, x, 40), boxz(8, 8, 86.0, 86.01, x, 40)]))   # V8-6 : tête 12 × 12 (insert M4)
    # bossages des vis de la coque
    for x in (-41, 41):
        p.append(cyl(6, 3.6, c=(x, 0, 4), seg=24))
        p.append(cyl(3.0, 1.4, c=(x, 0, 10), seg=20))                           # pion de centrage de la coque
    # V8-6 : bossages Ø12 des inserts M4 de la plaque haute sur le dos (dessous en cône à 45°)
    for x in (-30, 30):
        p.append(U([cyl(12, 6.0, c=(x, -22.5, 88), seg=32), cyl(6.0, 0.01, 6.0, c=(x, -22.5, 82), seg=32)]))
    # ESP32 (51.5 × 28.5, debout, trous 47 × 23.5) : entretoises 9 mm + picots Ø2.6, avec goussets à 45°
    ex, ez = -18.0, 52.0
    for dx in (-11.75, 11.75):
        for dz in (-23.5, 23.5):
            c = (ex + dx, -21.0, ez + dz)
            st = Mn.batch_hull([cyly(9, 3.0, c=(c[0], -16.5, c[2])), box(6, .01, .01, (c[0], -21.0, c[2] - 9.5))])
            p.append(st)
            p.append(cyly(3.2, 1.25, c=(c[0], -10.4, c[2]), seg=16))
    # L9110S (21 × 28, debout, borniers en haut) : un bossage Ø7 + butée sous la carte
    lx, ltop = 22.0, 80.0
    p.append(Mn.batch_hull([cyly(6, 3.5, c=(lx, -18.0, ltop - 11)), box(7, .01, .01, (lx, -21.0, ltop - 11 - 7.5))]))
    p.append(Mn.batch_hull([box(21, 7.5, 2, (lx, -17.25, 51)), box(21, .01, 9, (lx, -21.0, 46))]))
    body = U(p)
    holes = [cyly(20, 1.25, c=(lx, -14, ltop - 11), seg=16)]                       # avant-trou M3 du L9110S
    for x, y in ((-40, 40), (40, 40), (-30, -22.5), (30, -22.5)):                  # avant-trous de la plaque haute
        holes.append(insert_hole(x, y, 100))                                      # V8-6 : insert M4 × 10
    holes.append(boxz(44, 28, -1, 5))                                             # passage des fils
    for x, y in ((-40, -40), (40, -40)):
        holes.append(cyl(6, 1.7, c=(x, y, -1), seg=16))                           # vis vers le socle
    for x, y in ((-20, 40), (20, 40)):
        holes.append(cyl(6, 1.65, c=(x, y, -1), seg=16))                          # pions du socle
    # fentes à collier : abaisseur, zone 74HC595, prises JST
    for (x, z) in ((22, 37), (22, 23), (-18, 20), (-18, 8), (30, 12), (-34, 12)):
        holes.append(box(4, 10, 2.2, (x, -22.5, z)))
    return SUB(body, holes)

def plaque_haute():
    """plaque haute (repère monté : z=0 dessous ; collier, fourreau du N20 et patte de fourche dessous)"""
    p = [boxz(92, 92, 0, 4)]
    p.append(cyl(6.0, 11.0, c=(0, 0, -6.0), seg=48))                              # collier sous la plaque
    # fourreau du moteur N20 (12 × 10, profondeur 20)
    p.append(boxz(16.4, 14.4, -20, 0, CDIST, 0))
    # patte porte-fourche C0005 (carte 34 × 20 verticale, face à r = FORK_R)
    p.append(boxz(40, 3, -29, 0, 0, FORK_R + 1.5))
    body = U(p)
    holes = [cyl(30, 6.25, c=(0, 0, -10), seg=48)]                                # palier Ø12.5
    holes.append(boxz(12.4, 10.4, -21, -0.6, CDIST, 0))                           # logement N20
    holes.append(cyl(8, 2.4, c=(CDIST, 0, -1), seg=20))                           # passage arbre + bague
    holes.append(box(2.2, 18, 4, (CDIST, 0, -12)))                                # fente à collier du moteur
    for x, y in ((-40, 40), (40, 40), (-30, -22.5), (30, -22.5)):
        holes.append(m4_fraise(x, y, 4.0, 4.0))                                   # V8-6 : M4 × 12 fraisée (tête au ras)
    # trous de la carte C0005 (Ø1.8 pour micro-vis M2) : disque à z_local -7.2
    zd = -8.5
    for y, z in ((-17, zd - 10), (-13.8, zd - 10), (9, zd - 16)):
        holes.append(cyly(8, .85, c=(y, FORK_R + 1.5, z), seg=12))
    # encoches pour les 2 pattes intérieures de la coque (z=0 à mi-bord) ; coupées à la main sur le prototype, pas encore réimprimé
    for s in (-1, 1):
        holes.append(boxz(9.2, 16, -1, 5, s * (46 - 4.4), 0))
    return SUB(body, holes)

def coque():
    """coque opaque du noyau 100 × 100 × 130 (repère monté : z=0 bas ; imprimée à l'envers)"""
    H = 130.0
    c = boxz(100, 100, 0, H) - boxz(96.8, 96.8, -1, H - 2.4)                    # paroi 1.6 (V8-2), dessus 2.4
    # pattes de vissage (dans la coque, à 10 mm du bas) + goussets
    for s in (-1, 1):
        tab = boxz(10.6, 14, 10, 13, s * 43.2, 0)
        gus = Mn.batch_hull([boxz(.01, 14, 13, 23, s * 48.4, 0), boxz(10.6, 14, 13, 13.01, s * 43.2, 0)])
        c = U([c, tab, gus]) - cyl(5, 1.75, c=(s * 41, 0, 9), seg=16)
    holes = [cyl(5, 8.0, c=(0, 0, H - 4), seg=48)]                                # passage de l'axe Ø16
    for x in (-14, 14):                                                           # pieds du diffuseur (Ø2.6) + bossages
        c = U([c, cyl(4.2, 3.0, c=(x, 24 + 2.75, H - 6.4), seg=24)])
        holes.append(cyl(8, 1.3, c=(x, 24 + 2.75, H - 7), seg=16))
    holes.append(boxz(6, 4, H - 4, H + 1, 30, 24))                                 # fils de la barrette
    for ax, (x, y) in (('x', (-50, 0)), ('x', (50, 0)), ('y', (0, 50))):           # 3 LED de décor Ø5
        holes.append((cylx if ax == 'x' else cyly)(6, 2.6, c=(x, y, 116), seg=20))
    # gorge du ruban d'ambiance (10 de haut, 0.8 de creux) sur les 4 faces
    holes.append(boxz(101.6, 101.6, 56, 66) - boxz(98.4, 98.4, 55, 67))
    return SUB(c, holes)

BAR_Y = 24.0            # axe de la barrette 8 LED sur le dessus de la coque

def diffuseur():
    """capot transparent de la barrette 8 LED (repère : z=0 = dessus de la coque). 2 pieds Ø2.6 passent
       dans les trous de la barrette et se plantent dans la coque : il tient la barrette, sans vis.
       Imprimé à l'envers (dessus sur le plateau texturé = effet dépoli)."""
    y0 = BAR_Y
    outer = Mn.batch_hull([boxz(63.4, 14.4, 0, 4.0, 3.1, y0), boxz(61.4, 12.4, 4.0, 5.0, 3.1, y0)])
    pocket = boxz(59.7, 11.0, -1, 3.6, 3.35, y0)
    legs = [cyl(10.0, 1.3, c=(x, y0 + 2.75, -6.4), seg=20) for x in (-14, 14)]
    return U([outer - pocket] + legs)

def axe():
    """axe creux Ø12 à plat (D), alésage Ø7.2 pour les fils. Longueur 84 (V8-3)"""
    cs = dshape_cs(SHAFT_OD / 2, SHAFT_FLAT) - CS.circle(SHAFT_BORE, 32)
    return ext(cs, 84.0)

def couronne():
    g = ext(gear_cs(GEAR_Z, 1.0) - dshape_cs(6.15, 5.15), 6.0)
    g = U([g, ext(CS.circle(10.5, 48) - dshape_cs(6.15, 5.15), 9.0)])            # moyeu
    return g

def pignon(r=1.75, flat=1.2, marks=0):
    """pignon 13 dents de l'arbre du N20 (Ø3 à méplat). V8-5 : r/flat réglables (essais d'alésage),
       marks = nombre d'encoches sur le moyeu pour reconnaître la variante.
       V8-7 (11/12) : trou Ø3.5 / plat 1.2 (Ø3.3 encore trop serré) + chanfrein 0.6 aux 2 entrées
       (le côté posé sur le plateau d'impression se resserre : « patte d'éléphant »)."""
    g = ext(gear_cs(PIN_Z, 1.0) - dshape_cs(r, flat), 6.0)
    g = U([g, ext(CS.circle(4.6, 32) - dshape_cs(r, flat), 9.0)])
    g = g - cyl(0.61, r + 0.6, r, c=(0, 0, -0.01), seg=32) - cyl(0.61, r, r + 0.6, c=(0, 0, 9.0 - 0.6), seg=32)
    for i in range(marks):
        a = radians(90 + i * 40)
        g = g - boxz(1.0, 1.0, 8.2, 9.5).rotate((0, 0, 0)).translate((4.4 * cos(a), 4.4 * sin(a), 0))
    return g

# V8-5 : trou dessiné Ø3.30 (plat 1.12) au lieu de 3.10 / 1.05 (trop serré sur la pièce test du 10/12)
# V8-7 (11/12) : Ø3.50 / plat 1.20 + chanfreins (Ø3.30 rentrait mal, surtout côté plateau)

def disque():
    """disque à 24 fenêtres + 1 large (zéro), Ø37, moyeu long 12 mm à plat (D)"""
    d = ext(CS.circle(DISC_R, 96), 1.6)
    d = U([d, ext(CS.circle(9, 40), 12.0)])
    d = d - ext(dshape_cs(6.15, 5.15), 14, -1)
    for i in range(24):
        a = 360 * i / 24
        w = 3.4 if i == 0 else 1.6
        d = d - box(3.6, w, 4, (15.2, 0, 0.8)).rotate((0, 0, a))
    return d
