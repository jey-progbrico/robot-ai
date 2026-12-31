# 1. Parts

[🇫🇷 Français](../fr/1-materiel.md) · 🇬🇧 English · [Home](../../README.en.md)

Everything needed for one robot, with the fixed neck (the version that works). Printed parts are in [2. Printing](2-printing.md).

## Electronics

| Qty | Component | Useful details |
|---:|---|---|
| 1 | ESP32 DevKit V1, 30 pins | board ≈ 51.5 × 28.5 mm, mounting holes 47 × 23.5 mm apart |
| 1 | L9110S dual motor driver | ≈ 28 × 21 mm |
| 1 | N20 gear motor, 6 V, 100 rpm | body 12 × 10 × 25 mm, D-shaft Ø 3 × 9 mm |
| 1 | Slotted optical sensor | see “Salvaged parts” below |
| 1 | TCRT5000 module (HW-511) | ≈ 41.5 × 11.5 mm, DO output |
| 1 | WS2812 8-LED bar | ≈ 52 × 10.5 mm |
| 1 | 74HC595 shift register, DIP-16 | |
| 5 | 5 mm LEDs: white, blue, red, green, orange | one per rune |
| 1 | Small adjustable step-down (“4R7”) | ≈ 19 × 10 mm, set to 5.0 V |
| 1 | USB-C charger for 2 cells in series (2S), 2 A | ≈ 32 × 17.5 mm, CR and OK lights |
| 1 | Round 2S BMS protection board | Ø 17 mm |
| 2 | Identical 18650 cells | without a built-in circuit at the end: the bay is 65 mm long |
| 4 | 18650 contact plates | 2 “+” (dome), 2 “−” (spring) |
| 1 | KCD11 rocker switch | 13 × 9 mm cut-out |
| 1 + 6 + 1 + 1 + 1 | Resistors 330 Ω, 220 Ω, 10 kΩ, 47 kΩ, 100 kΩ | five of the 220 Ω are for the rune LEDs |
| — | Thin flexible wire, a little solid wire, aluminium foil | |

## Screws

| Qty | Part | Where |
|---:|---|---|
| 16 | M4 × 10 screw-in threaded inserts, 7 mm outer Ø | 6.8 mm holes: check yours with the test part |
| 15 | M4 × 12 countersunk screws | hatch, deck, top plate, lid |
| 1 | M4 × 12 flat-point grub screw (2 mm key) | locks the drum |
| 20 | Ø 3 × 13 screws for plastic | cage and slab |
| 8 | Ø 3 × 8 screws for plastic | base, frame, L9110S |
| 3 | M2 × 6 micro screws | slotted sensor |
| 5 | Small zip ties | boards, axle |

## Phone

An Android phone with Chrome: 140 to 168 mm tall, 68 to 80 mm wide, 7 to 13 mm thick, case included.
Optional: a Ø 56 mm steel disc (2 mm, or 1 mm with the shim) to hold a MagSafe case.

## Salvaged parts

The prototype uses two parts taken from an old printer. You will not find them in shops.

- **Slotted optical sensor** (HP board CB760-80016-A, ≈ 34 × 20 mm). You need a slotted sensor with a digital output that works at 3.3 V. An off-the-shelf “LM393” slot module should do, but **I have not tried one**: its holes will probably not line up with the bracket. The disc is 37 mm across, with its windows 14.6 mm from the centre.
- **Tilt motor** (HP DeskJet 2630 scanner motor with worm). **You do not need it**: the motorised tilt never worked on the prototype. See [3. Wiring](3-wiring.md#motorised-tilt-unfinished).

## Tools

3D printer (256 × 256 mm bed), soldering iron, multimeter, long thin Phillips screwdriver, 2 and 3 mm hex keys, side cutters, glue, double-sided tape.

> ⚠️ **Lithium cells.** Never without the BMS board, never shorted, never two different cells, never charged unattended. If you have never wired a battery pack, get help.
