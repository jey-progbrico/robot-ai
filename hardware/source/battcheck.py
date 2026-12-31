import sys; sys.path.insert(0, '.')
from assemble import *
import trimesh
A, F = build(0, 0)
def tm(k):
    m = A[k][0].transform(A[k][1]); v, f = mesh_out(m)
    return trimesh.Trimesh(np.asarray(v), np.asarray(f), process=False), m.transform([[1,0,0,0],[0,1,0,0],[0,0,1,0]])
P, Pm = tm('plancher'); Tt, Tm = tm('trappe')
c = CONTACT; xl = OPEN_W / 2
print('CELL_Z', CELL_Z, 'xl', xl, 'gap lamelles', 2 * xl, '-> ressort comprimé à', round(2 * xl - 65 - 1, 2), 'mm (accu 65 + dôme 1)')
for d, lab in ((18.5, 'VTC6 Ø18.5'), (18.0, 'Ø18')):
    for y in (-10.2, 10.2):
        cell = cylx(65, d / 2, c=(0, y, CELL_Z))
        i1 = (cell ^ Pm).volume(); i2 = (cell ^ Tm).volume()
        print(f'{lab} y{y:+}: inter plancher {i1:.3f} mm3, trappe {i2:.3f}; bas accu z {CELL_Z - d/2:.2f} (trappe z 5)')
# jeu radial : distance min entre la surface de l'accu et le plancher
pts = []
for y in (-10.2, 10.2):
    for xx in np.linspace(-32, 32, 17):
        for q in np.linspace(0, 2*pi, 72, endpoint=False):
            pts.append((xx, y + 9.25*cos(q), CELL_Z + 9.25*sin(q)))
pts = np.array(pts); inside = P.contains(pts)
cp, dist, _ = trimesh.proximity.closest_point(P, pts)
print('jeu radial min accu Ø18.5 -> berceau', round(dist[~inside].min(), 2), 'mm ; points dedans', inside.sum())
# lamelle (12 × 12 × 0.6, au fond de la fente) + languette 2.5 × 7.5
for sx in (-1, 1):
    for y in (-10.2, 10.2):
        x0 = sx * (xl + c['t'] - 0.3)
        lam = boxz(0.6, 12.0, LIP_T + FLOOR_T, LIP_T + FLOOR_T + 12.0, x0, y)
        tab = boxz(0.6, 2.5, LIP_T + FLOOR_T + 12.0, LIP_T + FLOOR_T + 19.5, x0, y)
        print(f'lamelle x{sx:+} y{y:+}: inter {(lam ^ Pm).volume():.3f} {(tab ^ Pm).volume():.3f} mm3 ; fond plein sous la lamelle :',
              bool(P.contains([(x0, y, LIP_T + FLOOR_T - 0.5)])[0]))
        # tenue devant la languette : matière juste devant la fente, à hauteur de la languette
        zs = np.arange(CELL_Z + 9.0, LIP_T + FLOOR_T + 19.5, 0.25)
        fr = P.contains([(sx * (xl - 0.4), y, z) for z in zs])
        print('   devant la languette, matière de z', zs[fr].min() if fr.any() else None, 'à', zs[fr].max() if fr.any() else None)
        bh = P.contains([(sx * (xl + c['t'] + 0.5), y, z) for z in np.arange(10, 26, 1.0)])
        print('   mur du fond plein sur', bh.sum(), '/ 16 mm')
# passage de l'accu par l'ouverture (vue de dessous) : rayons verticaux sous l'accu
for y in (-10.2, 10.2):
    blk = 0
    for xx in np.linspace(-32.5, 32.5, 27):
        for yy in np.linspace(y - 9.25, y + 9.25, 15):
            if abs(yy - y) > 9.2: continue
            r = P.ray.intersects_any([(xx, yy, 0)], [(0, 0, 1)])
            hit = P.ray.intersects_location([(xx, yy, 0)], [(0, 0, 1)])[0]
            if len(hit) and hit[:, 2].min() < CELL_Z: blk += 1
    print(f'ouverture sous l accu y{y:+}: points bloqués sous l axe {blk}')
print('trappe : haut z', Tt.bounds[1][2], '; plancher bas z', P.bounds[0][2])
