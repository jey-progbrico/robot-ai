"""Contrôle d'accès du tournevis : pour chaque vis, dans l'ordre du guide de montage, la tige du tournevis
(Ø 6, 150 mm) part de la tête de vis vers l'extérieur et ne doit toucher aucune pièce déjà posée."""
import sys; sys.path.insert(0, '.')
from assemble import *
import trimesh
W0 = np.load('out/montage/world.npz', allow_pickle=True)
TM = {}
for k in {n.split('__')[0] for n in W0.keys()}:
    TM[k] = trimesh.Trimesh(W0[k + '__v'], W0[k + '__f'], process=False)
A, F = build(0, 0)
for k, (m, mat) in F.items():
    if k in ('telephone',): continue
    v, f = mesh_out(m.transform(mat)); TM['*' + k] = trimesh.Trimesh(np.asarray(v), np.asarray(f), process=False)

def apply(mat, p): M_ = np.array(mat); return M_[:, :3] @ np.array(p, float) + M_[:, 3]
def dirw(mat, d): return np.array(mat)[:, :3] @ np.array(d, float)

def ray(head, d, parts, r=3.0, L=150.0, skip=1.0, tms=None):
    tms = tms or TM
    d = -np.array(d, float) / np.linalg.norm(d)          # vers l'extérieur
    a = np.cross(d, [1, 0, 0] if abs(d[0]) < .9 else [0, 1, 0]); a /= np.linalg.norm(a); b = np.cross(d, a)
    pts = []
    for t in np.arange(skip, L, 1.0):
        c = np.array(head, float) + d * t
        pts += [c] + [c + r * (cos(q) * a + sin(q) * b) for q in np.linspace(0, 2 * pi, 8, endpoint=False)]
    pts = np.array(pts)
    hits = {}
    for k in parts:
        if k not in tms: continue
        ins = tms[k].contains(pts)
        if ins.any():
            idx = np.nonzero(ins)[0][0] // 9
            hits[k] = round(skip + idx * 1.0, 1)
    return hits

def report(name, hits):
    print(f"{name:38s} " + ('libre' if not hits else 'BLOQUÉ : ' + ', '.join(f'{k} à {t} mm' for k, t in sorted(hits.items(), key=lambda x: x[1]))))
    return not hits

def parts_like(*prefixes):
    return [k for k in TM if any(k == p or (k.startswith(p) and k[len(p):].isdigit()) for p in prefixes)]

if __name__ == '__main__':
    ok = True
    st1 = parts_like('socle', 'plancher', 'patin', 'pierre', 'rune')
    for x, y in LIP_SCREWS:
        ok &= report(f'1 plancher (dessous) {x:.0f},{y:.0f}', ray((x, y, 2.2), (0, 0, 1), st1))
    st3 = st1 + ['trappe', '*accus']
    for x, y in TRAP_SCREWS:
        ok &= report(f'3 trappe M4 {x},{y}', ray((x, y, 2.5), (0, 0, 1), st3))
    st4 = st3 + ['plateau']
    for x, y in COLS:
        ok &= report(f'4 plateau->colonne {x:.0f},{y:.0f}', ray((x, y, DECK_Z - 5.5 + 3.3), (0, 0, -1), st4))
    st5 = st4 + ['chassis', '*esp32', '*l9110']
    for x, y in ((-40, -40), (40, -40)):
        ok &= report(f'5 chassis->plateau {x},{y}', ray((x, y, DECK_Z + 4.0), (0, 0, -1), st5))
    ok &= report('5 L9110S->chassis', ray((22, -13.4, DECK_Z + 69), (0, -1, 0), st5))
    st5b = st5 + ['plaque', '*n20', '*fourche']
    for x, y in ((-40, 40), (40, 40), (-30, -22.5), (30, -22.5)):
        ok &= report(f'5 plaque->chassis {x},{y}', ray((x, y, DECK_Z + 101.8), (0, 0, -1), st5b))
    st7 = st5b + parts_like('axe', 'couronne', 'pignon', 'disque', 'coque', 'diffuseur', 'lanterne', 'panneau', 'dalle') + ['*barrette']
    for k in range(10):
        cx, cy = post_xy(k, PANEL_AP1)
        ok &= report(f'7 dalle->montant {k} (dessus)', ray((cx, cy, DALLE_Z0 + DALLE_T - 3.4), (0, 0, -1), st7))
    st7b = st7 + parts_like('rivet')
    for k in range(10):
        cx, cy = post_xy(k)
        ok &= report(f'7 socle->montant {k} (dessous)', ray((cx, cy, COPE_Z - 12.2), (0, 0, 1), st7b))
    print('ok' if ok else 'PROBLÈMES')
