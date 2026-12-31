"""Contrôle des vis en position montée : serrage, morsure, fond de l'avant-trou, dépassement."""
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
def apply(mat, p):
    M_ = np.array(mat); return M_[:, :3] @ np.array(p, float) + M_[:, 3]
def dirw(mat, d):
    return np.array(mat)[:, :3] @ np.array(d, float)
def check(name, head, d, L, parts, rr=1.4, core=0.5):
    d = np.array(d, float) / np.linalg.norm(d)
    a = np.cross(d, [1, 0, 0] if abs(d[0]) < .9 else [0, 1, 0]); a /= np.linalg.norm(a); b = np.cross(d, a)
    ts = np.arange(0.25, L + 1e-6, 0.25)
    rows = []
    for t in ts:
        c = np.array(head) + d * t
        ring = [c + rr * (cos(q) * a + sin(q) * b) for q in np.linspace(0, 2 * pi, 8, endpoint=False)]
        who = None
        for k in parts:
            m = wm(k)
            inside = m.contains(np.array(ring)).mean()
            if inside > 0.5: who = k; break
        cen = None
        for k in parts:
            if wm(k).contains([c])[0]: cen = k
        rows.append((t, who, cen))
    # segments
    seg = []
    for t, who, cen in rows:
        lab = who or 'air'
        if seg and seg[-1][0] == lab: seg[-1][2] = t
        else: seg.append([lab, t, t])
    tip_solid = rows[-1][2]
    print(f"{name:34s} L={L:4.1f} : " + ' | '.join(f"{s[0]} {s[1]-0.25:.1f}-{s[2]:.1f}" for s in seg) + (f"   ! pointe dans du plein ({tip_solid}) : bute" if tip_solid else ''))
for x, y in ((-40, -40), (40, -40)):
    check(f'chassis->plateau {x},{y}', (x, y, DECK_Z + 4.0), (0, 0, -1), 8, ['chassis', 'plateau', 'plancher'])
G = A['tambour'][1]
check('L9110S->chassis', (22, -13.4, DECK_Z + 69), (0, -1, 0), 8, ['chassis'])
for k in range(10):
    cx, cy = post_xy(k)
    check(f'socle->montant {k} (dessous)', (cx, cy, COPE_Z - 12.2), (0, 0, 1), 13, ['socle', f'panneau{k}'])
    cx, cy = post_xy(k, PANEL_AP1)
    check(f'dalle->montant {k} (dessus)', (cx, cy, DALLE_Z0 + DALLE_T - 3.4), (0, 0, -1), 13, ['dalle', f'panneau{k}'])
for x, y in LIP_SCREWS[:3]:
    check(f'rebord->plancher {x:.0f},{y:.0f}', (x, y, 2.2), (0, 0, 1), 8, ['socle', 'plancher'])

piv_ = compose(G, compose(T(0, 0, AXLE_Z), [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]]))
S2D_ = M([(1, 0, 0), (0, 0, 1), (0, -1, 0)], (0, NECK_T / 2, NECK_UP))
SF = compose(piv_, S2D_)
# V8-5 : molettes M6 (tige 10 mm sous la collerette) : mâchoire 5 mm + filet de la stèle
for sx, k in ((1, 'machoire_d'), (-1, 'machoire_g')):
    check(f'molette {k}->stele', apply(SF, (sx * JAW_KNOB_X, JAW_Y, TAB_T + 5.0)), dirw(SF, (0, 0, -1)), 10, [k, 'stele'], rr=2.0)


# V8-6 : trappe, plateau, plaque haute, couvercle et blocage du tambour = inserts M4 -> voir insertcheck.py
