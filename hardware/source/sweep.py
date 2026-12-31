"""Balayage : rotation 0..360° × inclinaison -25/0/+25 × 2 téléphones extrêmes.
   Les pièces qui bougent (stèle, mâchoires, téléphone, roue, tambour...) contre tout ce qui est fixe."""
import sys; sys.path.insert(0, '.')
from assemble import *
W0 = np.load('out/montage/world.npz', allow_pickle=True)
fixed_names = sorted({n.split('__')[0] for n in W0.keys()} & set(
    [k for k in {n.split('__')[0] for n in W0.keys()} if k.startswith(('cristal', 'arbre', 'feuille', 'rouille', 'rivet', 'panneau', 'dalle', 'lanterne'))]))
FX = {k: Mn(mf.Mesh(vert_properties=np.asarray(W0[k + '__v'], np.float32), tri_verts=np.asarray(W0[k + '__f'], np.uint32))) for k in fixed_names}
FXall = Mn.batch_boolean(list(FX.values()), OpType.Add) if False else None
mov = ['stele', 'machoire_d', 'machoire_g', 'roue', 'axe_incl', 'capuchon0', 'capuchon1', 'tambour', 'couvercle']
worst = {}
for ph in [(166.0, 82.0, 13.0), (170.0, 80.0, 9.0)]:
    for tilt in (-25, 0, 25):
        for pan in range(0, 360, 15):
            A, F = build(pan, tilt, ph)
            M_ = {k: A[k][0].transform(A[k][1]) for k in mov}
            M_['*tel'] = F['telephone'][0].transform(F['telephone'][1])
            for a, ma in M_.items():
                ba = ma.bounding_box()
                for b, mb in FX.items():
                    bb = mb.bounding_box()
                    if any(ba[i] > bb[i + 3] or bb[i] > ba[i + 3] for i in range(3)): continue
                    v = (ma ^ mb).volume()
                    if v > 0.05:
                        key = (a, b); worst[key] = max(worst.get(key, (0,))[0], v), (pan, tilt, ph)
print('collisions pièces mobiles / fixes :', 'aucune' if not worst else '')
for (a, b), (v, w) in sorted(worst.items(), key=lambda x: -x[1][0]):
    print(f'  {a} / {b} : {v:.1f} mm3 (pire à rotation {w[0]}°, inclinaison {w[1]}°, téléphone {w[2]})')
