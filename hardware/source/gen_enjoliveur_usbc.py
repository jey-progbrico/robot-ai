# -*- coding: utf-8 -*-
"""Génère l'enjoliveur USB-C asymétrique sur-mesure pour le socle Belzé V8 (face avant à Z=0)."""
from pathlib import Path
import numpy as np
import trimesh
from manifold3d import Manifold as Mn, CrossSection as CS

ROOT = Path(__file__).resolve().parent / 'out' / 'livraison'
OUT_STL = ROOT / 'STL'


def rounded_rect_cs(w, h, r, seg=24):
    """Rectangle centré en (0, 0) avec coins arrondis de rayon r."""
    r = min(r, w / 2 - 0.01, h / 2 - 0.01)
    dx, dy = w / 2 - r, h / 2 - r
    pts = []
    for cx, cy, a0 in [(dx, dy, 0), (-dx, dy, np.pi / 2), (-dx, -dy, np.pi), (dx, -dy, 3 * np.pi / 2)]:
        for i in range(seg // 4 + 1):
            a = a0 + (np.pi / 2) * i / (seg // 4)
            pts.append((cx + r * np.cos(a), cy + r * np.sin(a)))
    return CS([pts])


def make_bezel():
    """Enjoliveur unique (Z=0 = face avant) : +Y haut, -Y bas (dégagé pour le PCB), +X gauche, -X droite."""
    # Collerette extérieure : 17,4 × 11,6 mm, Z=0 -> 1,2 mm avec chanfrein 0,4 mm en face avant
    c_chamfer = Mn.extrude(rounded_rect_cs(16.6, 10.8, 1.2), 0.05)
    c_mid = Mn.extrude(rounded_rect_cs(17.4, 11.6, 1.5), 0.05).translate((0.0, 0.0, 0.4))
    collerette = Mn.batch_hull([c_chamfer, c_mid]) + Mn.extrude(rounded_rect_cs(17.4, 11.6, 1.5), 0.8).translate((0.0, 0.0, 0.4))

    # Lèvre d'emboîtement (Z=1,2 -> 3,4 mm) : 13,1 × 7,3 mm, dégagée en bas (Y < -2,8 mm coupé) pour la carte PCB
    levre = Mn.extrude(rounded_rect_cs(13.1, 7.3, 0.6), 2.3).translate((0.0, 0.0, 1.1))
    coupe_pcb = Mn.cube((16.0, 4.0, 3.0), True).translate((0.0, -4.8, 2.7))
    levre = levre - coupe_pcb

    # Ouverture traversante décalée : 11,2 × 6,0 mm centrée en (-0,4 ; -0,55)
    trou = Mn.extrude(rounded_rect_cs(11.2, 6.0, 1.5, seg=32), 4.5).translate((-0.4, -0.55, -0.5))

    return (collerette + levre) - trou


def to_trimesh(m):
    mesh = m.to_mesh()
    v = np.array(mesh.vert_properties[:, :3], dtype=np.float64)
    f = np.array(mesh.tri_verts, dtype=np.int64)
    tm = trimesh.Trimesh(vertices=v, faces=f, process=True)
    tm.fix_normals()
    return tm


def main():
    OUT_STL.mkdir(parents=True, exist_ok=True)
    tm = to_trimesh(make_bezel())
    assert tm.is_watertight, 'Enjoliveur_USBC_V8-7 non étanche'
    dims = tm.bounds[1] - tm.bounds[0]
    stl_path = OUT_STL / 'Enjoliveur_USBC_V8-7.stl'
    tm.export(stl_path)
    print(f'Enjoliveur STL: watertight={tm.is_watertight}, dims={np.round(dims, 2).tolist()} mm, vol={tm.volume/1000:.2f} cm3')


if __name__ == '__main__':
    main()
