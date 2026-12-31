# Belzébuth 3D parts (V8-7)

[🇫🇷 Français](README.md) · 🇬🇧 English · [Home](../README.en.md)

| Folder | Contents |
|---|---|
| [`3mf/`](3mf/) | one file per plate for Bambu Studio (Bambu Lab A1), settings and colours included |
| [`stl/`](stl/) | one part per file, lying the right way for printing |
| [`source/`](source/) | the Python programs that draw, assemble and check every part |

<p align="center"><img src="../docs/images/belzebuth-eclate.jpg" width="50%" alt="Belzébuth taken apart, every part in order"></p>

Settings, quantities and print order: [2. 3D printing](../docs/en/2-printing.md).

## Change a part

You need Python 3.10 or later.

```bash
cd hardware/source
pip install manifold3d trimesh numpy matplotlib
python gen_all.py       # draws every part into out/raw
python build_v8.py      # builds the STL and 3MF files into out/livraison
```

Dimensions are at the top of `lib.py` and of each `parts….py`: holes, clearances, cell size. After a change, run the checks again:

| Program | What it checks |
|---|---|
| `assemble.py 0 0` | no part touches another, robot assembled |
| `tiltcheck.py` | the tilt, with the largest phones |
| `screwcheck.py`, `insertcheck.py` | every screw and insert has enough material |
| `battcheck.py` | the cells and their contacts |
| `acces.py` | the screwdriver reaches every screw |

`gen_cle_molette.py` and `gen_enjoliveur_usbc.py` draw the thumbwheel wrench and the USB-C bezel.

## Rebuild the assembly guide

The guide is made of 3D views rendered by Blender from the same parts. You also need Blender 5, Chrome and `pip install pillow pymupdf`.

```bash
cd hardware/source/notice
python geo.py                 # parts in their assembled position
blender -b --factory-startup -P rendu.py -- etapes e01,e02 out --neuf
python mise.py                # both PDFs and the page pictures
python page_montage.py        # docs/fr/4-montage.md and docs/en/4-assembly.md
python schema.py ../../../docs/images   # wiring diagrams
```

Views are described in `etapes.py`, texts in `textes.py`.

Licence: [CC BY-SA 4.0](LICENSE.md) for the parts, [MIT](../LICENSE) for the programs.
