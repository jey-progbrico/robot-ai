# -*- coding: utf-8 -*-
"""Assemblage fidèle : on relit les maillages EXACTS du 3MF général (ceux qui seront imprimés),
   on les remet en position montée, on vérifie qu'ils coïncident avec la maquette de travail,
   puis on cherche les collisions entre les vraies pièces. Sortie : maillages monde + métadonnées."""
import sys, json, zipfile, re, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np
import xml.etree.ElementTree as ET
from manifold3d import Mesh
from assemble import *
from parts_print import catalogue, FIL, FLIPX, leaf_seeds
from build_v8 import INFO

GEN = HERE + '/out/livraison/Belze_V8-7_Prison_General.3mf'
RAW = HERE + '/out/raw/'
OUT = HERE + '/out/montage'
os.makedirs(OUT, exist_ok=True)

# ---------- 1. lecture du 3MF
z = zipfile.ZipFile(GEN)
ms = ET.fromstring(z.read('Metadata/model_settings.config'))
names = {}
for o in ms.findall('object'):
    for m in o.findall('metadata'):
        if m.get('key') == 'name':
            names[o.get('id')] = m.get('value'); break
main = z.read('3D/3dmodel.model').decode()
comp = dict(re.findall(r'<object id="(\d+)"[^>]*>\s*<components>\s*<component p:path="([^"]+)"', main))
ns = {'m': 'http://schemas.microsoft.com/3dmanufacturing/core/2015/02'}
def read_obj(path):
    r = ET.fromstring(z.read(path.lstrip('/')))
    vs = np.array([[float(v.get(a)) for a in 'xyz'] for v in r.iter('{%s}vertex' % ns['m'])])
    ts = np.array([[int(t.get(a)) for a in ('v1', 'v2', 'v3')] for t in r.iter('{%s}triangle' % ns['m'])])
    return vs, ts
name2key = {INFO[k]['name']: k for k in INFO}
M3 = {}
for oid, path in comp.items():
    M3[name2key[names[oid]]] = read_obj(path)
print('objets lus dans le 3MF :', len(M3))

# ---------- 2. correspondance 3MF -> pièce d'impression (Kabsch, même ordre des sommets)
def kabsch(P, Q):
    cp, cq = P.mean(0), Q.mean(0)
    H = (P - cp).T @ (Q - cq)
    U_, S, Vt = np.linalg.svd(H)
    d = np.sign(np.linalg.det(Vt.T @ U_.T))
    R = Vt.T @ np.diag([1, 1, d]) @ U_.T
    t = cq - R @ cp
    return R, t, np.abs((P @ R.T + t) - Q).max()

A, Fg = build(0, 0)
cat = {c[0]: c for c in catalogue()}

def model_for(key):
    """(fonction du modèle dans le repère de la maquette, matrice F utilisée à l'impression, matrice monde)"""
    if key.startswith('porteled'):
        return (lambda: porte_led(True)), np.array(FLIPX)[:, :3], A[key][1]
    if key.startswith('rune'):
        i = int(key[4:]); return (lambda: rune_insert(i, True)), np.array(FLIPX)[:, :3], A[key][1]
    k, name, fil, fn, flip = cat[key]
    F = np.array(FLIPX)[:, :3] if flip else np.eye(3)
    return fn, F, (A[key][1] if key in A else None)

# ---------- 3. poses des pièces qui n'étaient pas dans la maquette (feuilles, bagues de rouille, guides)
extra = {}
# obstacles pour orienter les feuilles (elles tournent librement sur leur picot : on choisit un angle qui passe)
OBST = [A['dalle'][0].transform(A['dalle'][1])] + [A[f'panneau{k}'][0].transform(A[f'panneau{k}'][1]) for k in range(10)] + \
       [A[f'arbre{k}'][0].transform(A[f'arbre{k}'][1]) for k in TREES] + [A['socle'][0]]
placed = []
for k in TREES:
    T = TREES[k]
    tree = arbre(k)
    tv = np.asarray(mesh_out(tree)[0])
    PF = compose(panel_frame(k), Rz(0, (0, 0, BAND_FRONT + 0.2)))
    for j, (x, y) in enumerate(T['leaves']):
        path = [p for p, _ in T['paths'] if any(abs(px - x) < .01 and abs(py - y) < .01 for px, py in p)][0]
        (x0, y0), (x1, y1) = path[-2], path[-1]
        base = atan2(y1 - y0, x1 - x0) - pi / 2
        rr = np.hypot(tv[:, 0] - x, tv[:, 1] - y)
        near = tv[(rr > 1.4) & (rr < 3.0)]
        zs = near[:, 2].max() if len(near) else 2.2
        leaf = feuille(k * 10 + j)
        best = None
        for dd in [0, 20, -20, 40, -40, 60, -60, 80, -80, 100, -100, 120, -120, 140, -140, 160, -160, 180]:
            ang = base + radians(dd)
            c, s_ = cos(ang), sin(ang)
            Lm = [[c, -s_, 0, x - 9.5 * s_], [s_, c, 0, y + 9.5 * c], [0, 0, 1, zs]]
            W = compose(PF, Lm); lw = leaf.transform(W)
            v = sum((lw ^ o).volume() for o in OBST + placed)
            if best is None or v < best[0]:
                best = (v, W, dd)
            if v < 1.5:
                break
        placed.append(leaf.transform(best[1]))
        extra[f'feuille{k * 10 + j}'] = (leaf, best[1])
        print('feuille', k * 10 + j, 'angle', best[2], 'contact', round(best[0], 1))

def bars(k):
    """lignes moyennes des 2 barreaux du panneau k (mêmes tirages aléatoires que panneau())"""
    rng = np.random.default_rng(200 + k)
    for i in range(7):
        rng.uniform(-.8, .8); rng.uniform(-.3, .3)
    out = []
    for f in (1 / 3, 2 / 3):
        ctrl = []
        for i in range(7):
            y = 2 + (PL - 4) * i / 6
            x = -wid(y) / 2 + f * wid(y) + rng.uniform(-2.4, 2.4) * (0.3 if i in (0, 6) else 1)
            ctrl.append((x, y, -0.2 + rng.uniform(-.3, .3)))
        out.append(np.array(catmull(ctrl, 6)))
        rng.uniform(0, 6)
    return out

RINGS = [(0, 0, .30), (0, 1, .62), (1, 1, .40), (4, 0, .30), (4, 1, .78), (5, 0, .60), (9, 1, .30), (3, 0, .80)]
for i, (k, b, t) in enumerate(RINGS):
    pts = bars(k)[b]
    n = len(pts); j = int(t * (n - 1))
    p = pts[j]; tg = pts[min(j + 1, n - 1)] - pts[max(j - 1, 0)]; tg /= np.linalg.norm(tg)
    yv = np.array([0, 0, 1.0]) - tg * tg[2]; yv /= np.linalg.norm(yv)
    xv = np.cross(yv, tg)
    r = rouille(i); h = r.bounding_box()[5]
    o = p - tg * h / 2
    Lm = np.column_stack([xv, yv, tg, o]).tolist()
    extra[f'rouille{i}'] = (r, compose(panel_frame(k), Lm))
for i, y in enumerate((-15, -21)):
    Lm = M([(0, 1, 0), (0, 0, 1), (1, 0, 0)], (-117.8, y, 13.0))
    extra[f'guide{i}'] = (guide_lumiere(), Lm)

# ---------- 4. remise en place + contrôle de coïncidence avec la maquette
world, report = {}, []
for key, (v3, f3) in sorted(M3.items()):
    if key in ('piece_test', 'test_filet', 'pignon_n20'):
        continue
    d = np.load(RAW + key + '.npz'); vn = d['v']
    R1, t1, e1 = kabsch(v3, vn)                      # 3MF -> pièce d'impression
    if key in extra:
        mm, Wm = extra[key]; F = np.eye(3)
    else:
        fn, F, Wm = model_for(key)
        mm = fn()
    mv = np.asarray(mesh_out(mm)[0]) @ F.T
    lo, hi = mv.min(0), mv.max(0)
    t0 = np.array([-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]])
    P = v3 @ R1.T + t1                               # coord. d'impression
    model = (P - t0) @ F                             # F orthogonale : F^-1 = F^T
    W = np.array(Wm)
    wv = model @ W[:, :3].T + W[:, 3]
    world[key] = (wv, f3)
    # écart avec la maquette
    ref = mm.transform(Wm)
    mine = Mn(Mesh(vert_properties=np.asarray(wv, np.float32), tri_verts=np.asarray(f3, np.uint32)))
    inter = (ref ^ mine).volume()
    xor = ref.volume() + mine.volume() - 2 * inter
    report.append((key, e1, xor, mine.volume()))
bad = [r for r in report if r[1] > 0.01 or r[2] > 0.02 * r[3] + 1]
print('pièces remises en place :', len(world), ' écart max 3MF/impression %.4f mm' % max(r[1] for r in report),
      ' écart max avec la maquette %.2f mm3' % max(r[2] for r in report))
print('pièces qui ne coïncident pas :', bad)

# ---------- 5. collisions entre les vraies pièces
keys = sorted(world)
man = {k: Mn(Mesh(vert_properties=np.asarray(world[k][0], np.float32), tri_verts=np.asarray(world[k][1], np.uint32))) for k in keys}
bb = {k: (world[k][0].min(0), world[k][0].max(0)) for k in keys}
coll = []
for i, a in enumerate(keys):
    for b in keys[i + 1:]:
        if np.any(bb[a][1] < bb[b][0]) or np.any(bb[b][1] < bb[a][0]):
            continue
        v = (man[a] ^ man[b]).volume()
        if v > 0.3:
            coll.append((round(v, 1), a, b))
coll.sort(reverse=True)
print('contacts / chevauchements entre pièces imprimées :')
for c in coll:
    print('  ', c)
json.dump({'coll': coll, 'report': [(r[0], r[1], r[2]) for r in report]}, open(OUT + '/controle.json', 'w'))
np.savez_compressed(OUT + '/world.npz', **{k + '__v': world[k][0] for k in keys}, **{k + '__f': world[k][1] for k in keys})
