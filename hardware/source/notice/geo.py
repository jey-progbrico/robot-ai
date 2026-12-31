# -*- coding: utf-8 -*-
"""Notice illustrée, étape 1 : toutes les pièces à leur place dans le robot + composants, vis et fils simplifiés -> pieces.npz.
   Lancer avant : python gen_all.py, build_v8.py, fidele.py (dossier du dessus)."""
import sys, os, json
ICI = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.dirname(ICI); sys.path.insert(0, SRC)
from assemble import *
import trimesh
from manifold3d import Mesh
TILT_FIXE = -13.0                                     # cou bloqué par les cales : -13°
D = {}
def add(k, m):
    v, f = mesh_out(m); D[k + '|v'] = np.asarray(v, 'float32')[:, :3]; D[k + '|f'] = np.asarray(f, 'int32')
A, F = build(0, TILT_FIXE)
for k, (m, mat, c) in A.items(): add(k, m.transform(mat))
W = np.load(SRC + '/out/montage/world.npz')           # feuilles, bagues de rouille, guides : placés par fidele.py
for k in W.files:
    n = k[:-3]
    if n.startswith(('feuille', 'rouille', 'guide')): D[n + ('|v' if k.endswith('__v') else '|f')] = np.asarray(W[k], 'float32' if k.endswith('__v') else 'int32')
for k in ('n20', 'c0007', 'vis', 'barrette', 'esp32', 'l9110', 'fourche', 'acier', 'telephone', 'led0', 'led1', 'led2', 'led3', 'led4'): add('e_' + k, F[k][0].transform(F[k][1]))
G = Rz(90, (0, 0, DALLE_Z0 + RING_TOP)); S2D = M([(1, 0, 0), (0, 0, 1), (0, -1, 0)], (0, NECK_T / 2, NECK_UP))
Tilt = lambda t: [[1, 0, 0, 0], [0, cos(radians(t)), -sin(radians(t)), 0], [0, sin(radians(t)), cos(radians(t)), 0]]
PIV = compose(G, compose(T(0, 0, AXLE_Z), Tilt(TILT_FIXE))); ST = compose(PIV, S2D); DK = T(0, 0, DECK_Z)
# ---------- composants simplifiés
esp = U([boxz(19, 3.0, 74, 93, -18, -13.5), boxz(9.5, 3.4, 24.6, 32, -18, -13.7)]      # puce et prise USB côté paroi, broches vers le centre
        + [boxz(2.5, 9.0, 56 + 0, 94, -18 + s * 11.9, -5.6 + 1.6) for s in (-1, 1)])
add('e_esp_puces', esp.transform(DK))
add('e_l9_bornes', U([boxz(20, 9, 72, 79, 22, -9.0), boxz(6, 2, 58, 63, 18, -12.6), boxz(6, 2, 58, 63, 27, -12.6)]).transform(DK))
add('e_abaisseur', U([box(22, 1.6, 17, (22, -18.8, 30)), box(8, 5, 8, (26, -15.6, 30)), box(4, 4, 4, (17, -16, 34))]).transform(DK))
add('e_595', U([box(20, 3.6, 6.4, (-18, -17, 14))] + [box(.6, 6, .6, (-18 - 8.9 + 2.54 * i, -14.6, 14 + s * 3.4)) for i in range(8) for s in (-1, 1)]).transform(DK))
add('e_accu0', cylx(65, 9.2, c=(0, -10.2, CELL_Z))); add('e_accu1', cylx(65, 9.2, c=(0, 10.2, CELL_Z)))
xl = OPEN_W / 2
lame = lambda s, y: U([boxz(.8, 12, 9.5, 21.5, s * (xl + .5), y), boxz(.8, 5, 21.4, 28.5, s * (xl + .5), y)] + ([cylx(1.2, 2.2, c=(s * (xl - .5), y, CELL_Z))] if (s > 0) == (y > 0) else [cylx(3.2, 3.6, c=(s * (xl - 1.5), y, CELL_Z)) - cylx(5, 2.7, c=(s * (xl - 1.5), y, CELL_Z))]))
for i, (s, y) in enumerate(((-1, -10.2), (-1, 10.2), (1, -10.2), (1, 10.2))): add(f'e_lame{i}', lame(s, y))
z1 = CELL_Z + 9.9 + 2.4
add('e_bms', U([cyl(1.0, 8.5, c=(0, 0, z1 - 1.1)), boxz(5, 6, z1 - .2, z1 + 1.2, -2, 0), boxz(3, 3, z1 - .2, z1 + .9, 4, 3)]))
tb = lambda pts, r=.75: tube(pts, r, seg=8)
xx = xl + .5
add('f_serie', tb([(-xx, -10.2, 28.4), (-xx - 1, -8, 28), (-xx - 1, 8, 28), (-xx, 10.2, 28.4)]))
add('f_plus', tb([(xx, 10.2, 28.4), (xx + 1, 14, 29), (20, 14, 29), (8, 6, 27.6), (4, 3, 27.4)]))
add('f_moins', tb([(xx, -10.2, 28.4), (xx + 1, -14, 29), (20, -14, 29), (8, -6, 27.6), (4, -3, 27.4)]))
add('e_charge', U([boxz(26, 17, 6.0, 7.4, -100.2, 0), boxz(7.4, 9, 7.4, 10.8, -110.8, 0), boxz(5, 5, 7.4, 9.4, -98, 0)]))
add('e_kcd', U([box(2, 15, 10.6, (-118.6, 24, 11.0)), box(14, 13, 9, (-110.6, 24, 11.0)), box(1.6, 10.6, 6.2, (-120.0, 24, 11.0))] + [box(6, .8, 3, (-101, 24 + d, 11)) for d in (-4, 4)]))
tc = compose(ST, T(20.5 + 20.75, PH_Y0 + 8.8, 1.2))   # TCRT5000 : carte 41,5 × 11,5, capteur vers le centre
add('e_tcrt', U([boxz(41.5, 11.5, 0, 1.6), boxz(10.2, 5.8, 1.6, 8.0, -11, 0), boxz(6, 6, 1.6, 6.5, 3.5, 0)] + [boxz(7, .7, 1.7, 2.4, 23.5, d) for d in (-2.54, 0, 2.54)]).transform(tc))
xm = CDIST; zt_ = DECK_Z + 100.0                                       # N20 : réducteur, moteur, arbre Ø3 à méplat
add('e_n20', U([boxz(12, 10, zt_ - 9.5, zt_ - .4, xm, 0), Mn.batch_hull([cyl(15, 5, c=(xm + d, 0, zt_ - 25), seg=32) for d in (-1, 1)]), cyl(9.4, 1.5, c=(xm, 0, zt_ - .4), seg=24), box(3, .6, 2.6, (xm - 2.6, 0, zt_ - 26)), box(3, .6, 2.6, (xm + 2.6, 0, zt_ - 26))]))
# ---------- 7 fils dans l'axe creux
COUL = ('bleu', 'violet', 'marron', 'blanc', 'noir', 'rouge', 'vert')
for i, c in enumerate(COUL):
    a = i * 2 * pi / 6; r = 0 if i == 6 else 2.3; x, y = r * cos(a), r * sin(a)
    add(f'f_axe{i}', tb([(x * 5, y * 5, DECK_Z + 62), (x * 3, y * 3, DECK_Z + 74), (x, y, DECK_Z + 88), (x, y, DECK_Z + 172), (x * 4, y * 4, DECK_Z + 184)], .8))
add('e_colson', (cyl(3.2, 7.6) - cyl(5, 6.1, c=(0, 0, -1)) + box(5, 4, 4.4, (8.6, 0, 1.6))).transform(T(0, 0, DECK_Z + 113.4)))
# ---------- vis et inserts (axe Z, tête en haut)
INS = SUB(cyl(10, 3.0, seg=24) + U([cyl(1.0, 3.5, c=(0, 0, .8 + 2.2 * i), seg=24) for i in range(4)]), [cyl(12, 2.0, c=(0, 0, -1), seg=20)])
M4 = SUB(U([cyl(2.4, 2.0, 4.2, c=(0, 0, -2.4), seg=32), cyl(10, 2.0, c=(0, 0, -12), seg=20)]), [box(5.4, 1, 1.4, (0, 0, 0)), box(1, 5.4, 1.4, (0, 0, 0))])
def V3(L): return SUB(U([cyl(1.9, 2.8, c=(0, 0, 0), seg=28), cyl(L - 1.5, 1.45, c=(0, 0, -L + 1.5), seg=16), cyl(1.5, .2, 1.45, c=(0, 0, -L), seg=16)]), [box(4, .9, 1.6, (0, 0, 1.9)), box(.9, 4, 1.6, (0, 0, 1.9))])
STH = SUB(cyl(12, 2.0, seg=24), [cyl(3, 1.15, c=(0, 0, 10), seg=6)])
UPD = [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, 0]]     # tête en bas (vis posée par dessous)
at = lambda m, L, down=False: U([(m.transform(UPD) if down else m).translate(p) for p in L])
add('v_ins_sol_bas', at(INS, [(x, y, LIP_T + .2) for x, y in TRAP_SCREWS])); add('v_ins_sol_haut', at(INS, [(x, y, DECK_Z - 5.5 - 10.2) for x, y in COLS]))
add('v_trappe', at(M4, [(x, y, LIP_T - 2.8) for x, y in TRAP_SCREWS], True))
add('v_plancher', at(V3(8), [(x, y, LIP_T - 2.6) for x, y in LIP_SCREWS], True))
add('v_plateau', at(M4, [(x, y, DECK_Z) for x, y in COLS]))
add('v_chassis', at(V3(8), [(x, -40, DECK_Z + 4) for x in (-40, 40)]))
PQ = ((-40, 40), (40, 40), (-30, -22.5), (30, -22.5))
add('v_ins_chassis', at(INS, [(x, y, DECK_Z + 89.8) for x, y in PQ])); add('v_plaque', at(M4, [(x, y, DECK_Z + 104) for x, y in PQ]))
HAUT = [post_xy(k, PANEL_AP1) for k in range(10)]; BAS = [post_xy(k) for k in range(10)]
add('v_dalle', at(V3(13), [(x, y, DALLE_Z0 + DALLE_T - 3.4) for x, y in HAUT])); add('v_cage', at(V3(13), [(x, y, COPE_Z - 12.4) for x, y in BAS], True))
add('v_ins_tambour', at(INS, [(0, s * 51, DR_H - 10.2) for s in (-1, 1)]).transform(G)); add('v_couvercle', at(M4, [(0, s * 51, DR_H + 5.4) for s in (-1, 1)]).transform(G))
for n, m in (('ins', INS), ('m4', M4), ('v13', V3(13)), ('v8', V3(8)), ('sth', STH)): add('u_' + n, m)
# ---------- cales du cou (STL seuls : pas de source paramétrique)
def stl(p):
    t = trimesh.load(SRC + '/../stl/' + p); return Mn(Mesh(vert_properties=np.asarray(t.vertices, np.float32), tri_verts=np.asarray(t.faces, np.uint32)))
LID = compose(G, T(0, 0, DR_H))
for n, f, y in (('cale_av', 'Cale_Cou_Avant_V8-7.stl', -6.0), ('cale_ar', 'Cale_Cou_Arriere_V8-7.stl', 22.3)):
    w = stl(f).rotate((180, 0, 0)); b = w.bounding_box(); add(n, w.translate((0, y - (b[1] + b[4]) / 2, 7.0 - b[2])).transform(LID))
e = stl('Enjoliveur_USBC_V8-7.stl'); add('enjoliveur', e.transform(M([(0, -1, 0), (0, 0, 1), (1, 0, 0)], (-119.6, 0, 9.5)) if False else M([(0, 1, 0), (0, 0, 1), (1, 0, 0)], (-119.3, 0, 9.5))))
# ---------- pierres-runes : l'ordre du programme (T S Z EI F, tous les 72°), la première devant
def tourne(k, deg):
    v = D[k + '|v']; c, s = cos(radians(deg)), sin(radians(deg)); return np.stack([v[:, 0] * c - v[:, 1] * s, v[:, 0] * s + v[:, 1] * c, v[:, 2]], 1).astype('float32')
ORDRE = (1, 2, 0, 4, 3); N0 = {f'{p}{g}': (tourne(f'{p}{g}', (j - g) * 72), D[f'{p}{g}|f'], f'{p}{j}') for p in ('pierre', 'rune') for j, g in enumerate(ORDRE)}
for v, f, n in N0.values(): D[n + '|v'] = v; D[n + '|f'] = f
# ---------- blocage du tambour : insert et vis sans tête couchés (axe local -y)
COUCHE = [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 9.0]]       # z -> y
add('v_ins_bloc', INS.transform(COUCHE).translate((0, -17.6, 0)).transform(G)); add('v_sth', STH.transform(COUCHE).translate((0, -5.2 - 12.0, 0)).transform(G))
# ---------- pierre-rune n° 1 à plat, éclatée : alu et agrafe
ft = STONE_FRONT_T
D2 = {'r_pierre': pierre_bouton(0), 'r_rune': rune_insert(0, True), 'r_porte': porte_led(True),
      'r_alu': U([boxz(8.0, 13, ft + .02, ft + .14, s * 11.8, 0) for s in (-1, 1)]),
      'r_agrafe': tube([(-15.4, 4.5, 1.7), (-11.5, 4.5, 1.7), (-11.5, 4.5, 4.4), (11.5, 4.5, 4.4), (11.5, 4.5, 1.7), (15.4, 4.5, 1.7)], .45, seg=8) + tube([(11.5, 4.5, 4.4), (17, 5.5, 8), (26, 7, 13)], .55, seg=8),
      'r_led': U([cyl(5.6, 2.5, c=(0, 0, ft + 3.2), seg=28), sph(2.5, 20, (0, 0, ft + 3.2)), cyl(1.0, 2.9, c=(0, 0, ft + 8.6), seg=28), cyl(12, .3, c=(1.27, 0, ft + 9), seg=8), cyl(12, .3, c=(-1.27, 0, ft + 9), seg=8)])}
for k, m in D2.items(): add(k, m)
np.savez(ICI + '/pieces.npz', **D)
json.dump({k[:-2]: [D[k].min(0).round(2).tolist(), D[k].max(0).round(2).tolist()] for k in D if k.endswith('|v')}, open(ICI + '/bbox.json', 'w'))
print(len(D) // 2, 'objets')
# contrôle : composants et accessoires contre les pièces voisines (volume commun en mm3)
mk = lambda k: Mn(Mesh(vert_properties=np.array(D[k + '|v'], 'float32', order='C'), tri_verts=np.array(D[k + '|f'], 'uint32', order='C')))
for a, L in (('cale_av', ('stele', 'couvercle')), ('cale_ar', ('stele', 'couvercle')), ('e_charge', ('socle', 'plancher')), ('e_kcd', ('socle', 'plancher')), ('e_tcrt', ('stele',)), ('enjoliveur', ('socle', 'e_charge')), ('e_595', ('chassis', 'e_esp32')), ('e_abaisseur', ('chassis',)), ('e_bms', ('plancher',)), ('stele', ('couvercle', 'tambour')), ('v_couvercle', ('couvercle', 'tambour'))):
    x = mk(a); print(a, {b: round((x ^ mk(b)).volume(), 1) for b in L})
s = stele(); q = s ^ boxz(80, 60, -5, 40, 0, -60 + 22); print('bas du cou', [round(v, 1) for v in q.bounding_box()])
# le couvercle s'enfile par le bas du cou (stèle droite), puis reste levé pendant qu'on pousse l'axe
c = couvercle().translate((0, 0, DR_H)); droit = stele().transform(compose(T(0, 0, AXLE_Z), S2D))
print('couvercle le long du cou, descente (mm) : volume commun', {d: round((c.translate((0, 0, -d)) ^ droit).volume(), 1) for d in (-10, -5, 0, 10, 20, 30, 40)})
for a, L in (('v_sth', ('axe', 'tambour')), ('v_ins_bloc', ('tambour',)), ('pierre0', ('socle', 'rune0', 'porteled0')), ('pierre3', ('socle', 'rune3', 'porteled3'))):
    x = mk(a); print(a, {b: round((x ^ mk(b)).volume(), 1) for b in L})
