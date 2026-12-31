import sys, json, time, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from multiprocessing import Pool
from parts_print import catalogue, make
from lib import mesh_out
import numpy as np

OUT = os.path.join(HERE, 'out', 'raw')
os.makedirs(OUT, exist_ok=True)

def job(i):
    key, name, fil, fn, flip = catalogue()[i]
    t = time.time()
    m = make(fn, flip)
    v, f = mesh_out(m)
    v = np.asarray(v, float); f = np.asarray(f, int)
    np.savez_compressed(f'{OUT}/{key}.npz', v=v, f=f)
    # surplombs : faces orientées vers le bas (>50° de la verticale), hors premier lit
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    n = np.cross(b - a, c - a); area = np.linalg.norm(n, axis=1) / 2
    nz = n[:, 2] / np.maximum(np.linalg.norm(n, axis=1), 1e-9)
    zc = (a[:, 2] + b[:, 2] + c[:, 2]) / 3
    over = area[(nz < -0.766) & (zc > 0.3)].sum()
    bb = v.min(0), v.max(0)
    return dict(key=key, name=name, fil=fil, dx=bb[1][0]-bb[0][0], dy=bb[1][1]-bb[0][1], dz=bb[1][2],
                vol=m.volume(), tris=len(f), over=over, genus=m.genus(), t=time.time()-t)

if __name__ == '__main__':
    n = len(catalogue())
    with Pool(4) as p:
        R = p.map(job, range(n), chunksize=1)
    json.dump(R, open(f'{OUT}/info.json', 'w'), indent=1)
    for r in R:
        print(f"{r['key']:12s} f{r['fil']} {r['dx']:6.1f} x {r['dy']:6.1f} x {r['dz']:6.1f}  vol {r['vol']/1000:7.1f} cm3  over {r['over']:7.0f} mm2  tris {r['tris']:6d}  g{r['genus']} {r['t']:.0f}s")
