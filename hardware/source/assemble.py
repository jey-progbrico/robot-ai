# -*- coding: utf-8 -*-
import sys, json
sys.path.insert(0, '.')
from lib import *
from parts1 import *
from parts2 import *
from parts3 import *
from parts4 import *
from parts5 import *

def M(cols, t):
    c = np.array(cols, float).T
    return np.column_stack([c, np.array(t, float)]).tolist()

def compose(A, B):
    A4 = np.vstack([np.array(A), [0, 0, 0, 1]]); B4 = np.vstack([np.array(B), [0, 0, 0, 1]])
    return (A4 @ B4)[:3].tolist()

def Rz(a, t=(0, 0, 0)):
    a = radians(a); return [[cos(a), -sin(a), 0, t[0]], [sin(a), cos(a), 0, t[1]], [0, 0, 1, t[2]]]

I = Rz(0)
def T(x, y, z): return Rz(0, (x, y, z))

def jaw_p(phone):
    L, W, t = phone
    return L / 2 + (t - 1) * tan(radians(JAW_A)) + 0.3              # V8-5 : 0.3 de jeu, le téléphone glisse par le haut

def build(pan=0.0, tilt=0.0, phone=(150.0, 75.0, 10.0)):
    A = {}   # nom -> (manifold pièce (repère d'impression ou local), matrice vers le monde, couleur)
    A['socle'] = (socle(), I, '#8f8d88')
    A['plancher'] = (plancher(), I, '#dfe9ec')
    A['trappe'] = (trappe(), I, '#dfe9ec')
    A['plateau'] = (plateau(), T(0, 0, DECK_Z - 5.5), '#dfe9ec')
    for i, k in enumerate(ZONE_FACES):
        F = talus_frame(k * 36)[0]
        PM = compose(F, M([(0, -1, 0), (0, 0, 1), (-1, 0, 0)], (STONE_FRONT_T - 1.0, 0, 0)))   # rotation (V8-3 : l'ancienne pose était un miroir)
        A[f'pierre{i}'] = (pierre_bouton(i), PM, '#8f8d88')
        A[f'rune{i}'] = (rune_insert(i, True), PM, '#dfe9ec')
        A[f'porteled{i}'] = (porte_led(True), PM, '#dfe9ec')                     # V8-6
    for i, (x, y) in enumerate(FEET):
        A[f'patin{i}'] = (patin(), T(x, y, -1.5), '#151515')
    A['chassis'] = (chassis(), T(0, 0, DECK_Z), '#2a2a2c')
    A['plaque'] = (plaque_haute(), T(0, 0, DECK_Z + 100), '#2a2a2c')
    A['coque'] = (coque(), T(0, 0, DECK_Z), '#2a2a2c')
    A['lanterne'] = (lanterne(), T(0, 0, LANT_Z0), '#dfe9ec')
    A['diffuseur'] = (diffuseur(), T(0, 0, DECK_Z + 130), '#dfe9ec')
    A['axe'] = (axe(), Rz(pan, (0, 0, DECK_Z + 87.4)), '#8f8d88')
    A['couronne'] = (couronne(), Rz(pan, (0, 0, DECK_Z + 104.2)), '#8f8d88')
    A['pignon'] = (pignon(), Rz(-pan * 40 / 13, (CDIST, 0, DECK_Z + 104.2)), '#8f8d88')
    A['disque'] = (disque(), compose(Rz(pan, (0, 0, DECK_Z + 93.05)), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, 0]]), '#8f8d88')
    A['dalle'] = (dalle(), T(0, 0, DALLE_Z0), '#8f8d88')
    for x, y, k in CRISTAUX:
        A[f'cristal{k}'] = (cristal(k), T(x, y, DALLE_Z0 + DALLE_T), '#dfe9ec')
    for k in range(10):
        cx, cy = post_xy(k, PANEL_AP1)
        A[f'rivet{k}'] = (rivet(k), T(cx, cy, DALLE_Z0 + DALLE_T - 3.4 + 2.4), '#b6b9bd')
    for k in range(10):
        pins = TREES[k]['pins'] if k in TREES else []
        paths = [p for p, _ in TREES[k]['paths']] if k in TREES else []
        A[f'panneau{k}'] = (panneau(k, pins, tree_paths=paths), panel_frame(k), '#b6b9bd')
    for k in TREES:
        A[f'arbre{k}'] = (arbre(k), compose(panel_frame(k), T(0, 0, BAND_FRONT + 0.2)), '#5e3c20')
    G = Rz(pan + 90, (0, 0, DALLE_Z0 + RING_TOP))     # repère du tambour (axe d'inclinaison selon X local)
    A['tambour'] = (tambour(), G, '#8f8d88')
    A['couvercle'] = (couvercle(), compose(G, T(0, 0, DR_H)), '#8f8d88')
    Tilt = [[1, 0, 0, 0], [0, cos(radians(tilt)), -sin(radians(tilt)), 0], [0, sin(radians(tilt)), cos(radians(tilt)), 0]]
    piv = compose(G, compose(T(0, 0, AXLE_Z), Tilt))
    S2D = M([(1, 0, 0), (0, 0, 1), (0, -1, 0)], (0, NECK_T / 2, NECK_UP))   # stèle (impression) -> pivot
    A['stele'] = (stele(), compose(piv, S2D), '#8f8d88')
    pj = jaw_p(phone)
    A['machoire_d'] = (machoire(1), compose(piv, compose(S2D, T(pj, 0, TAB_T))), '#151515')
    A['machoire_g'] = (machoire(-1), compose(piv, compose(S2D, T(-pj, 0, TAB_T))), '#151515')
    for i, sx in enumerate((-1, 1)):
        A[f'molette{i}'] = (molette(), compose(piv, compose(S2D, compose(T(sx * JAW_KNOB_X, JAW_Y, TAB_T + 10.5), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, 0]]))), '#151515')
    A['cale_magsafe'] = (cale_magsafe(), compose(piv, compose(S2D, T(MAG_C[0], MAG_C[1], TAB_T - 1 - MAG_D))), '#151515')
    A['roue'] = (roue(), compose(piv, M([(0, 0, 1), (0, 1, 0), (-1, 0, 0)], (WHEEL_X + 3.5, 0, 0))), '#8f8d88')
    A['axe_incl'] = (axe_inclinaison(), compose(piv, compose(T(-53, 0, 0), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, 0]])), '#8f8d88')
    for i, s in enumerate((-1, 1)):
        A[f'capuchon{i}'] = (capuchon(i), compose(G, M([(0, 0, -s), (0, 1, 0), (s, 0, 0)], (s * 56.4, 0, AXLE_Z))), '#8f8d88')
    # composants fantômes (contrôle des collisions)
    F = {}
    F['n20'] = (boxz(12, 10, DECK_Z + 75, DECK_Z + 100, CDIST, 0), I)
    F['c0007'] = (boxz(15, 37, WORM_Z - 10, WORM_Z + 10, WHEEL_X, 27.5), G)
    F['vis'] = (cyly(21, 3.25, c=(WHEEL_X, -1.5, WORM_Z)), G)
    L, Wp, tp = phone
    yb = PH_Y0 + (tp - 1) * tan(radians(JAW_A)) + 0.15
    F['telephone'] = (boxz(L - 0.3, Wp, TAB_T - 1 + 0.05, TAB_T - 1 + tp, 0, yb + Wp / 2), compose(piv, S2D))
    F['barrette'] = (boxz(52, 10.5, DECK_Z + 130, DECK_Z + 133.2, 0, 24), I)
    F['esp32'] = (box(28.5, 1.6, 51.5, (-18, -11.2, 52)), T(0, 0, DECK_Z))
    F['l9110'] = (box(21, 1.6, 28, (22, -14.2, 66)), T(0, 0, DECK_Z))
    for i, k in enumerate(ZONE_FACES):                                         # V8-6 : LED Ø5 des pierres-runes (pointe contre la rune)
        PM = compose(talus_frame(k * 36)[0], M([(0, -1, 0), (0, 0, 1), (-1, 0, 0)], (STONE_FRONT_T - 1.0, 0, 0)))
        F[f'led{i}'] = (U([cyl(7.6, 2.5, c=(0, 0, STONE_FRONT_T + RUNE_BACK_T + 0.05), seg=24), cyl(1.0, 2.9, c=(0, 0, STONE_FRONT_T + RUNE_BACK_T + 7.65), seg=24)]), PM)
    F['accus'] = (U([cylx(65, 9.25, c=(0, y, CELL_Z)) for y in (-10.2, 10.2)]), I)
    F['acier'] = (cyl(1.0, MAG_R - 0.4, c=(MAG_C[0], MAG_C[1], TAB_T - 1 - MAG_D + 1.0), seg=64), compose(piv, S2D))
    F['fourche'] = (U([boxz(6.3, 11.5, DECK_Z + 82.0, DECK_Z + 86.5, 0, FORK_R - 1.6 - 5.75), boxz(6.3, 11.5, DECK_Z + 91.7 + 0.0 + 1.25, DECK_Z + 99.5, 0, FORK_R - 1.6 - 5.75), boxz(6.3, 2.8, DECK_Z + 82.0, DECK_Z + 99.5, 0, FORK_R - 1.6 - 1.4)]), I)
    return A, F

def world(m, mat):
    return m.transform(mat)

if __name__ == '__main__':
    import itertools, time
    pan, tilt = float(sys.argv[1]) if len(sys.argv) > 1 else 0, float(sys.argv[2]) if len(sys.argv) > 2 else 0
    t0 = time.time()
    A, F = build(pan, tilt)
    W = {k: world(m, mat) for k, (m, mat, c) in A.items()}
    WF = {k: world(m, mat) for k, (m, mat) in F.items()}
    print('built', round(time.time() - t0, 1))
    allw = {**W, **{'*' + k: v for k, v in WF.items()}}
    names = list(allw)
    bbs = {k: allw[k].bounding_box() for k in names}
    def ov(a, b):
        A_, B_ = bbs[a], bbs[b]
        return all(A_[i] < B_[i + 3] and B_[i] < A_[i + 3] for i in range(3))
    res = []
    for a, b in itertools.combinations(names, 2):
        if not ov(a, b):
            continue
        v = Mn.batch_boolean([allw[a], allw[b]], OpType.Intersect).volume()
        if v > 0.5:
            res.append((round(v, 1), a, b))
    for r in sorted(res, reverse=True):
        print(r)
