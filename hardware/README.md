# Pièces 3D de Belzébuth (V8-7)

🇫🇷 Français · [🇬🇧 English](README.en.md) · [Accueil](../README.md)

| Dossier | Contenu |
|---|---|
| [`3mf/`](3mf/) | un fichier par plateau pour Bambu Studio (Bambu Lab A1), réglages et couleurs compris |
| [`stl/`](stl/) | une pièce par fichier, dans le bon sens d'impression |
| [`source/`](source/) | les programmes Python qui dessinent, assemblent et vérifient toutes les pièces |

<p align="center"><img src="../docs/images/belzebuth-eclate.jpg" width="50%" alt="Belzébuth démonté, toutes les pièces dans l’ordre"></p>

Réglages, quantités et ordre d'impression : [2. Impression 3D](../docs/fr/2-impression.md).

## Modifier une pièce

Il faut Python 3.10 ou plus récent.

```bash
cd hardware/source
pip install manifold3d trimesh numpy matplotlib
python gen_all.py       # dessine toutes les pièces dans out/raw
python build_v8.py      # fabrique les STL et les 3MF dans out/livraison
```

Les cotes sont en tête de `lib.py` et de chaque `parts….py` : perçages, jeux, taille des accus. Après une modification, relance les contrôles :

| Programme | Ce qu'il vérifie |
|---|---|
| `assemble.py 0 0` | aucune pièce n'en touche une autre, robot monté |
| `tiltcheck.py` | l'inclinaison, avec les plus grands téléphones |
| `screwcheck.py`, `insertcheck.py` | chaque vis et chaque insert ont assez de matière |
| `battcheck.py` | les accus et leurs contacts |
| `acces.py` | le tournevis atteint chaque vis |

`gen_cle_molette.py` et `gen_enjoliveur_usbc.py` dessinent la clé des molettes et le tour de la prise USB-C.

## Refaire la notice

La notice est faite de vues 3D calculées par Blender à partir des mêmes pièces. Il faut aussi Blender 5, Chrome et `pip install pillow pymupdf`.

```bash
cd hardware/source/notice
python geo.py                 # pièces en position montée
blender -b --factory-startup -P rendu.py -- etapes e01,e02 out --neuf
python mise.py                # les deux PDF et les images des pages
python page_montage.py        # docs/fr/4-montage.md et docs/en/4-assembly.md
python schema.py ../../../docs/images   # schémas de câblage
```

Les vues sont décrites dans `etapes.py`, les textes dans `textes.py`.

Licence : [CC BY-SA 4.0](LICENSE.md) pour les pièces, [MIT](../LICENSE) pour les programmes.
