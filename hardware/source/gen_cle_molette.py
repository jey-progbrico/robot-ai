# -*- coding: utf-8 -*-
"""Génère la clé plate ouverte (demi-douille 7 dents) et le plateau combiné clé + enjoliveur USB-C (Belzé V8)."""
from pathlib import Path
from math import cos, sin, radians
import numpy as np
import trimesh
from manifold3d import Manifold as Mn, OpType
from gen_enjoliveur_usbc import make_bezel, to_trimesh

ROOT = Path(__file__).resolve().parent / 'out' / 'livraison'
OUT_STL = ROOT / 'STL'
OUT_3MF = ROOT / '3MF_Plateaux'


def make_wrench():
    H = 5.5
    head = Mn.cylinder(H, 10.0, 10.0, 64)
    tip = Mn.cylinder(H, 6.5, 6.5, 48).translate((32.0, 0.0, 0.0))
    neck = Mn.cylinder(H, 7.2, 7.2, 48).translate((10.0, 0.0, 0.0))
    handle = Mn.batch_hull([neck, tip])
    body = Mn.batch_boolean([head, handle], OpType.Add)

    hang = Mn.cylinder(H + 2.0, 2.5, 2.5, 32).translate((32.0, 0.0, -1.0))
    hole = Mn.cylinder(H + 2.0, 6.25, 6.25, 64).translate((0.0, 0.0, -1.0))
    jaw_open = Mn.cube((20.0, 12.4, H + 2.0), True).translate((-10.0, 0.0, H / 2.0))
    body = body - hang - hole - jaw_open

    teeth = []
    for deg in (-90, -60, -30, 0, 30, 60, 90):
        a = radians(deg)
        teeth.append(Mn.cylinder(H, 0.70, 0.70, 20).translate((6.25 * cos(a), 6.25 * sin(a), 0.0)))
    body = Mn.batch_boolean([body] + teeth, OpType.Add)
    # Coupe nette des pointes devant la gueule du U (X < -3,5 mm)
    coupe_pointes = Mn.cube((20.0, 30.0, H + 2.0), True).translate((-13.5, 0.0, H / 2.0))
    return body - coupe_pointes


def main():
    OUT_STL.mkdir(parents=True, exist_ok=True)
    OUT_3MF.mkdir(parents=True, exist_ok=True)

    tm_w = to_trimesh(make_wrench())
    assert tm_w.is_watertight, 'Cle_Molette_M6_V8-7 non étanche'
    (OUT_STL / 'Cle_Molette_M6_V8-7.stl').write_bytes(tm_w.export(file_type='stl'))
    print(f'Cle STL: watertight={tm_w.is_watertight}, dims={np.round(tm_w.bounds[1] - tm_w.bounds[0], 2).tolist()} mm')

    tm_b = to_trimesh(make_bezel())
    assert tm_b.is_watertight, 'Enjoliveur_USBC_V8-7 non étanche'
    (OUT_STL / 'Enjoliveur_USBC_V8-7.stl').write_bytes(tm_b.export(file_type='stl'))
    print(f'Enjoliveur STL: watertight={tm_b.is_watertight}, dims={np.round(tm_b.bounds[1] - tm_b.bounds[0], 2).tolist()} mm')

    # Plateau combiné centré (clé centrée en Y=0, enjoliveur 8 mm à côté en Y=+19 mm)
    w_placed = tm_w.copy()
    c_w = 0.5 * (w_placed.bounds[0][:2] + w_placed.bounds[1][:2])
    w_placed.apply_translation([-c_w[0], -c_w[1] - 11.0, 0.0])

    b_placed = tm_b.copy()
    b_placed.apply_translation([0.0, 14.0, 0.0])

    scene = trimesh.Scene({'Cle_Molette_M6_V8-7': w_placed, 'Enjoliveur_USBC_V8-7': b_placed})
    threemf_path = OUT_3MF / 'Belze_V8-7_Cle_Molette_M6.3mf'
    scene.export(threemf_path)
    print(f'3MF combiné: {threemf_path}')


if __name__ == '__main__':
    main()
