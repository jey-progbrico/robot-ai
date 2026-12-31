"""V8-6 : contrôle des inserts M4 × 10 et des vis M4 en position montée.
   Pour chaque insert : paroi autour du trou, trou bien vide, rien d'autre dans le volume insert + vis,
   morsure de la vis dans l'insert, pointe qui ne bute pas au fond."""
import sys; sys.path.insert(0, '.')
from assemble import *
import trimesh
A, F = build(0, 0)
W = {}
def wm(k):
    if k not in W:
        m = A[k][0].transform(A[k][1]); v, f = mesh_out(m)
        W[k] = trimesh.Trimesh(np.asarray(v), np.asarray(f), process=False)
    return W[k]
def P(mat, p): M_ = np.array(mat); return M_[:, :3] @ np.array(p, float) + M_[:, 3]
def D(mat, d): v = np.array(mat)[:, :3] @ np.array(d, float); return v / np.linalg.norm(v)
G = A['tambour'][1]; CH = A['chassis'][1]
J = []   # (nom, hôte, face de l'insert (monde), direction vers le fond, pièce serrée, épaisseur serrée, longueur de vis)
for x, y in TRAP_SCREWS:
    J.append((f'trappe {x},{y}', 'plancher', (x, y, LIP_T), (0, 0, 1), 'trappe', 2.5, 12))
for x, y in COLS:
    J.append((f'plateau->colonne {x:.0f},{y:.0f}', 'plancher', (x, y, DECK_Z - 5.5), (0, 0, -1), 'plateau', 5.5, 12))
for x, y in ((-40, 40), (40, 40), (-30, -22.5), (30, -22.5)):
    J.append((f'plaque->chassis {x},{y}', 'chassis', P(CH, (x, y, 100)), D(CH, (0, 0, -1)), 'plaque', 4.0, 12))
for s in (-1, 1):
    J.append((f'couvercle->tambour {s:+d}', 'tambour', P(G, (0, s * 51, DR_H)), D(G, (0, 0, -1)), 'couvercle', 5.4, 12))
J.append(('blocage tambour (sans tête)', 'tambour', P(G, (0, -17.5, 9.0)), D(G, (0, 1, 0)), None, -0.35, 12))   # pointe sur le méplat (12.35 sous la face)
others = [k for k in A]
ok = True
for name, host, face, d, clamp, th, L in J:
    face = np.array(face, float); d = np.array(d, float)
    a = np.cross(d, [1, 0, 0] if abs(d[0]) < .9 else [0, 1, 0]); a /= np.linalg.norm(a); b = np.cross(d, a)
    H = wm(host)
    # paroi : rayon libre de matière autour du trou (min sur la longueur de l'insert)
    walls = []
    for t in np.arange(0.5, 10.01, 0.5):
        for q in np.linspace(0, 2 * pi, 24, endpoint=False):
            u = cos(q) * a + sin(q) * b
            rs = np.arange(3.5, 9.0, 0.1)
            ins = H.contains(face + d * t + np.outer(rs, u))
            k = np.argmin(ins) if not ins.all() else len(rs)
            walls.append(rs[k - 1] - 3.4 + 0.1 if k > 0 else 0.0)
    wall = min(walls)
    empty = not H.contains([face + d * t for t in np.arange(0.3, 11.2, 0.3)]).any()
    # autres pièces dans le volume de l'insert (r 3.6, 0 -> 11.5) ou de la vis côté serré
    pts = [face + d * t + r * (cos(q) * a + sin(q) * b) for t in np.arange(0.2, 11.5, 0.5) for r in (0, 1.8, 3.6) for q in np.linspace(0, 2 * pi, 8, endpoint=False)]
    if clamp:
        pts += [face - d * t + r * (cos(q) * a + sin(q) * b) for t in np.arange(0.2, th - 0.2, 0.4) for r in (0, 1.9) for q in np.linspace(0, 2 * pi, 8, endpoint=False)]
    pts = np.array(pts)
    intr = [k for k in others if k not in (host, clamp) and (wm(k).bounds[0] - 1 < pts.max(0)).all() and (wm(k).bounds[1] + 1 > pts.min(0)).all() and wm(k).contains(pts).any()]
    # vis : tête à la face extérieure de la pièce serrée -> pointe
    tip = L - th                        # profondeur de la pointe dans l'insert (0 = face)
    bite = min(tip, 10.0) - max(0.0, -th)
    if clamp is None:                   # vis sans tête : la pointe doit toucher l'axe (méplat), pas le fond du trou
        hit = wm('axe').contains([face + d * (tip + 0.3)])[0] and not wm('axe').contains([face + d * (tip - 0.3)])[0]
        print(f'   blocage : la pointe de la vis sans tête M4 × 12 arrive sur le méplat de l axe : {hit}')
        tip = 0 if hit else 99
    res = 'OK' if wall >= 1.5 and empty and not intr and bite >= 6 and tip <= 11.2 else 'À REVOIR'
    ok &= res == 'OK'
    print(f'{name:34s} paroi {wall:4.1f} mm | trou vide {empty} | morsure {bite:4.1f} mm, pointe à {tip:4.1f} / 11.5 | gêne : {intr or "rien"} -> {res}')
print('TOUT OK' if ok else 'PROBLÈME')
