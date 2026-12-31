# 2. 3D printing

[🇫🇷 Français](../fr/2-impression.md) · 🇬🇧 English · [Home](../../README.en.md)

The robot is about 42 cm tall and 24 cm wide. It prints on 16 plates, **without supports**, on a Bambu Lab A1 (256 mm bed, 0.4 mm nozzle). There is no colour change while printing: one spool per plate.

## The files

| You have | Take |
|---|---|
| Bambu Studio | [`hardware/3mf/`](../../hardware/3mf/): one file per plate, settings included. `Belze_V8-7_Prison_General.3mf` holds all 16 plates |
| Another slicer or printer | [`hardware/stl/`](../../hardware/stl/): one part per file, already lying the right way |
| A dimension to change | [`hardware/source/`](../../hardware/source/): the Python program that draws everything |

File names are in French. The table below and the numbers in the assembly guide tell you which is which.

## Settings

- **PLA**: 220 °C, bed at 55 °C. **PETG**: 245 °C, bed at 70 °C.
- 0.2 mm layers, 2 walls and 15 % infill by default. No supports.
- The parts below have their own settings. They are already in the 3MF files; with the STL files, set them by hand.

| Part | Walls | Infill | Brim |
|---|---:|---:|---|
| Base ring, slab, drum lid | 2 | 10 % lightning | |
| Stele | 3 | 12 % | |
| Lantern, diffuser | 3 | 15 % | |
| Core frame, top plate | 3 | 20 % | |
| Rotation axle | 6 | 60 % | 6 mm |
| Tilt axle | 6 | 60 % | |
| 40-tooth crown gear | 4 | 50 % | |
| 13-tooth pinion | 6 | 100 % | |
| Jaws | 4 | 40 % | |
| Thumbwheels | 4 | 100 % | |
| Light guides | 6 | 15 % | 4 mm |
| Crystals | 3 | 15 % | 5 mm |

## The plates, in order

Start with P00: it holds the test part and the gears. Tune your printer on it before launching the rest.

| Plate | Filament | Parts |
|---|---|---|
| P00 | clear PLA | test part, 40-tooth crown gear, 13-tooth pinion, 24-tooth wheel (tilt, optional) |
| P01 | grey PETG | base ring |
| P02 | grey PETG | drum, lid, 5 rune stones, 2 caps |
| P03 | grey PETG | top slab |
| P04 | grey PETG | stele |
| P05 | black PLA | core shell, encoder disc |
| P06 | clear PLA | lantern, 5 runes, 5 LED holders, diffuser, 7 crystals, 2 light guides |
| P07 | clear PLA | core frame, top plate, rotation axle, tilt axle |
| P08 | clear PLA | floor, battery hatch |
| P09 | clear PLA | deck |
| P10, P11, P12 | silver PLA | 10 cage panels, 10 rivets |
| P13 | brown PLA | 5 tree pieces, 8 rust rings (decoration) |
| P14 | olive PLA | 7 leaves (decoration) |
| P15 | black PLA | 2 jaws, 2 thumbwheels, MagSafe shim, 5 foot pads |

Also print:

- `Belze_V8-7_Cales_Maintien_Cou_Stele.3mf`: the 2 wedges that lock the neck;
- `Enjoliveur_USBC_V8-7.stl`: the USB-C bezel;
- `Belze_V8-7_Cle_Molette_M6.3mf`: a wrench for the thumbwheels (optional).

**Filament** (estimate, Bambu Studio gives the real figure): grey PETG 540 g, clear PLA 520 g, silver 250 g, black 165 g, brown 25 g, olive 10 g. About **1.5 kg** in total.

## Check the test part

1. The short axle fits into the **crown gear** without force.
2. The **N20** slides into its sleeve and the **pinion** goes onto the shaft. If it slips, wrap one turn of tape around the shaft.
3. An **M4 insert** screws in straight in the 6.2 mm hole. That hole is tight on purpose: in the robot they are 6.8 mm.

The small square socket on the test part is no longer used.

## Before you print

- **Two parts were corrected and have not been reprinted.** On the prototype I filed the slots for the cell contacts (floor, P08) and cut two notches in the top plate (P07) to let the shell slide past. The files already contain these fixes. The full assembly was checked on the computer, with no collision, but not in real life.
- **The `Reimpression_…` files** are only for redoing a single part. The 17- and 18-tooth wheels are tilt experiments.
- Number the 10 cage panels as you take them off the plate: they are not all the same.
