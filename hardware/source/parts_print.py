# -*- coding: utf-8 -*-
"""Belzé V8 — toutes les pièces en orientation d'impression, posées à z=0.
   Liste : (clé, nom lisible, filament 1..8, fonction de construction, transformation d'impression)"""
import sys
sys.path.insert(0, '.')
from lib import *
from parts1 import *
from parts2 import *
from parts3 import *
from parts4 import *
from parts5 import *

FIL = {  # n° de bobine -> (nom court, couleur)
    1: ('PLA-olive', '#6B6B2E'),
    2: ('PETG-gris', '#7F7E83'),
    3: ('PLA-noir', '#1A1B1E'),
    4: ('PLA-silver', '#B8BBBF'),
    5: ('PLA-blanc', '#F2F1EC'),
    6: ('TPU-noir', '#141414'),
    7: ('PLA-transparent', '#DDECF2'),
    8: ('PLA-marron', '#5B3A22'),
}

FLIPX = [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, 0]]   # retournement 180° autour de X


def leaf_seeds():
    out = []
    for k in TREES:
        for j, _ in enumerate(TREES[k]['leaves']):
            out.append(k * 10 + j)
    return out


def catalogue():
    """[(clé, nom, bobine, constructeur, flip)]  — V8-2 : pièces cachées en transparent, runes incrustées"""
    C = []
    add = lambda key, name, fil, fn, flip=False: C.append((key, name, fil, fn, flip))
    T = 7   # PLA transparent
    add('piece_test', 'Piece test', T, piece_test)
    add('couronne', 'Couronne 40 dents', T, couronne)
    add('pignon', 'Pignon 13 dents', T, pignon)
    add('roue', 'Roue dentee stele 24 dents', T, roue)                # V8-6 : pas de 2 mm
    add('trappe', 'Trappe accus', T, trappe)
    add('plancher', 'Plancher du socle', T, plancher)
    add('plateau', 'Plateau interieur', T, plateau)
    add('axe', 'Axe rotation', T, axe)
    add('axe_incl', 'Axe inclinaison', T, axe_inclinaison)
    add('chassis', 'Chassis noyau', T, chassis)
    add('plaque', 'Plaque haute', T, plaque_haute, True)
    add('lanterne', 'Lanterne', T, lanterne, True)
    for i in range(2):
        add(f'guide{i}', f'Guide lumiere {i + 1}', T, guide_lumiere)
    add('diffuseur', 'Diffuseur barrette LED', T, diffuseur, True)
    for i in range(5):
        add(f'rune{i}', f'Rune transparente {i + 1}', T, (lambda i=i: rune_insert(i)))
    for i in range(5):
        add(f'porteled{i}', f'Porte-LED rune {i + 1}', T, porte_led)              # V8-6
    for x, y, k in CRISTAUX:
        add(f'cristal{k}', f'Cristal {k}', T, (lambda k=k: cristal(k)))
    add('socle', 'Socle pierre', 2, socle)
    for i in range(5):
        add(f'pierre{i}', f'Pierre rune {i + 1}', 2, (lambda i=i: pierre_bouton(i)))
    add('dalle', 'Dalle du dessus', 2, dalle)
    add('capuchon0', 'Capuchon gauche', 2, lambda: capuchon(0))
    add('capuchon1', 'Capuchon droit', 2, lambda: capuchon(1))
    add('tambour', 'Tambour pierre', 2, tambour)
    add('couvercle', 'Couvercle tambour', 2, couvercle)
    add('stele', 'Stele gravee', 2, stele)
    add('coque', 'Coque noyau', 3, coque, True)
    add('disque', 'Disque code', 3, disque)
    for k in range(10):
        pins = TREES[k]['pins'] if k in TREES else []
        paths = [p for p, _ in TREES[k]['paths']] if k in TREES else []
        add(f'panneau{k}', f'Panneau cage {k}', 4, (lambda k=k, pins=pins, paths=paths: panneau(k, pins, tree_paths=paths)))
    for k in range(10):
        add(f'rivet{k}', f'Rivet {k + 1}', 4, (lambda k=k: rivet(k)))
    for k in sorted(TREES):
        add(f'arbre{k}', f'Arbre panneau {k}', 8, (lambda k=k: arbre(k)))
    for i in range(8):
        add(f'rouille{i}', f'Bague rouille {i + 1}', 8, (lambda i=i: rouille(i)))
    for s_ in leaf_seeds():
        add(f'feuille{s_}', f'Feuille {s_}', 1, (lambda s_=s_: feuille(s_)))
    for i in range(5):
        add(f'patin{i}', f'Patin {i + 1}', 3, patin)          # V8-5 : PLA noir pour commencer (TPU possible ensuite)
    add('machoire_d', 'Machoire droite telephone', 3, lambda: machoire(1))
    add('machoire_g', 'Machoire gauche telephone', 3, lambda: machoire(-1))
    for i in range(2):
        add(f'molette{i}', f'Molette {i + 1}', 3, molette)
    add('cale_magsafe', 'Cale disque MagSafe', 3, cale_magsafe)
    return C


def make(fn, flip):
    m = fn()
    if flip:
        m = m.transform(FLIPX)
    parts = m.decompose()
    if len(parts) > 1:                       # éclats flottants issus des booléens : supprimés
        m = U([p for p in parts if p.volume() > 1.0])
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
