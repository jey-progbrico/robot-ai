# 4. Assembly

[🇫🇷 Français](../fr/4-montage.md) · 🇬🇧 English · [Home](../../README.en.md)

📖 **[Printable guide (PDF, 37 pages)](../assembly-guide-en.pdf)**: the same pictures, plus the parts catalogue.

In **orange and yellow**, what you fit now. Other colours are already in place. The pictures are 3D drawings with simplified components.

Before you start: [the parts](1-parts.md), [the printed parts](2-printing.md) and [the wiring](3-wiring.md).

## Base

### 1. Floor inserts

![Step 1](../images/montage-en/01.jpg)

- 5 inserts on top of the columns.
- 4 inserts from below, for the hatch.
- Screw them in straight with a hex key until flush, no deeper.

### 2. Cell contacts and BMS

![Step 2](../images/montage-en/02.jpg)

- Push the contacts fully down, tab up. Each side gets one + (dome) and one − (spring), crossed over.
- One side: join both tabs, plus a wire to BM. Other side: + to B+, − to B−.
- Solder quickly: the BMS pads lift if overheated.
- Solder 2 wires to P+ and P−.
- ⚠️ **No cells yet.**

### 3. Floor into the base

![Step 3](../images/montage-en/03.jpg)

- The floor goes in from the top and rests on the 5 tabs.
- Its notch faces the back, on the USB-C side.

### 4. Screws and feet

![Step 4](../images/montage-en/04.jpg)

- 5 Ø3 × 8 screws through the tabs.
- Glue the feet into their recesses.

### 5. Back: charging and switch

![Step 5](../images/montage-en/05.jpg)

- Solder 2 wires to the charger (output + and −) before fitting it.
- USB-C port flush with the stone, then glue the bezel.
- Clip in the switch with its 2 wires. Light guides in front of the 2 charger LEDs.

## Rune stones

### 6. Rune and foil (× 5)

![Step 6](../images/montage-en/06.jpg)

- Rune from the back, strokes into the stone’s holes, until it clicks.
- 2 foil rectangles, left and right. Keep the middle clear for the light.
- A dab of glue stick holds them.

### 7. LED holder, staple and LED (× 5)

![Step 7](../images/montage-en/07.jpg)

- Solid wire stripped over 3 cm, bent into a 23 mm U: the legs go through the holder and fold flat at the front.
- Push the holder in until it clicks: it presses the staple onto the foil, no solder needed.
- Push the LED up to the rune. Long leg = +.
- 3 wires, 25 cm each: touch, LED +, LED −.

### 8. The 5 stones into the base

![Step 8](../images/montage-en/08.jpg)

- Order going round: ᛏ, ᛋ, ᛉ, ᛇ, ᚠ. Put ᛏ at the front, opposite the USB-C port.
- Each stone clips in from the outside.
- Label every wire with its rune.

## Core

### 9. Boards on the frame

![Step 9](../images/montage-en/09.jpg)

- ESP32 on its 4 pegs: USB port down, chip facing the wall, pins towards you.
- L9110S: 1 Ø3 × 8 screw. Everything else: zip ties through the slots.
- 4 inserts on top, flush with the plastic.

### 10. Deck

![Step 10](../images/montage-en/10.jpg)

- First bring all the base wires up through the centre hole.
- 5 M4 × 12 screws into the columns. Heads sit flush.

### 11. Frame on the deck

![Step 11](../images/montage-en/11.jpg)

- The wires also go through the hole in the frame.
- 2 pegs on the deck centre it, 2 Ø3 × 8 screws hold it.

### 12. Motor, pinion and sensor

![Step 12](../images/montage-en/12.jpg)

- Solder 2 wires to the motor, then slide it into its sleeve. Lock it with a zip tie or a dab of glue.
- Pinion with its teeth towards the plate, 0.5 mm away. If it slips: a strip of tape on the shaft.
- Sensor on its bracket, 3 M2 screws.

### 13. Hollow axle, crown gear and disc

![Step 13](../images/montage-en/13.jpg)

- Crown gear above the plate, disc below, inside the sensor slot. Line up the flats.
- The axle sticks out 67 mm above the plate.
- Zip tie tight just above the crown gear: it stops the axle from dropping.
- ⚠️ **Never drill the axle: its wall is 1.4 mm.**

### 14. Top plate on the frame

![Step 14](../images/montage-en/14.jpg)

- 4 M4 × 12 screws into the inserts.
- Turn the axle by hand: the disc must not touch anything.

## Electrics

### 15. Wires through the hollow axle

![Step 15](../images/montage-en/15.jpg)

- 3 thin wires for the phone sensor: 3V3, GND and D23. No plug fits through: bare wires, solder later.
- Leave a 10 to 15 cm loop below the axle: the robot turns ±170°.
- Only if you motorise the tilt: 4 more wires (OB1, OB2, VP, VN).

### 16. Wiring

![Step 16](../images/montage-en/16.jpg)

The pin-by-pin details are in [3. Wiring](3-wiring.md). Answer one question before soldering: does your step-down really output 5.0 V?

### 17. Firmware into the ESP32

![Step 17](../images/montage-en/17.jpg)

- On a computer, with Chrome or Edge, open **belzebuth.vercel.app/flash**.
- Plug in the ESP32, click “Installer le programme” (install), wait a minute, unplug.
- Do it now: the port will be hidden later. Updates then go over Wi-Fi.
- ⚠️ **Never plug in USB with battery power on.**

### 18. Cells and hatch

![Step 18](../images/montage-en/18.jpg)

- Switch OFF. With a multimeter: no short between + and −.
- − end against the spring, then tip the + end in.
- 0 V between P+ and P−? Bridge B− and P− for 1 second: this wakes the BMS.
- Hatch and 4 M4 × 12 screws.
- ⚠️ **2 identical cells, equally charged.**

### 19. First test, core still open

![Step 19](../images/montage-en/19.jpg)

- Switch ON, then on the phone: Réglages › Corps › Connecter le corps.
- ◀ and ▶ turn the axle.
- Each rune lights up when touched, and it is the right one.
- “Mesures des capteurs”: f= changes as the axle turns.
- Battery between 6.4 and 8.4 V.
- ⚠️ **Do not close it until everything works.**

## Prison

### 20. Black shell and LED bar

![Step 20](../images/montage-en/20.jpg)

- Feed the LED bar’s 3 wires through the small rectangular hole on top.
- The shell slides down over the core and sits on its 2 pegs. Do not pinch any wire.
- The diffuser’s 2 legs go through the LED bar and into the shell.

### 21. Lantern

![Step 21](../images/montage-en/21.jpg)

- It sits in the groove of the deck. No screws: the slab will hold it.

### 22. The 10 cage panels

![Step 22](../images/montage-en/22.jpg)

- The number is in the file name: Panneau-cage-0 to 9. Label each panel as soon as it is printed.
- Panels 2, 3, 6, 7 and 8 have the holes for the tree.
- Each tenon drops into its socket in the rim.

### 23. Top slab

![Step 23](../images/montage-en/23.jpg)

- Set the slab on the 10 tenons without forcing.
- 10 Ø3 × 13 screws, then push a rivet over each screw.

### 24. Bottom of the cage

![Step 24](../images/montage-en/24.jpg)

- Switch OFF, robot lying on a cloth.
- 5 screws between the tabs, 5 through the hole in the tabs: long thin screwdriver.

### 25. Tree, leaves and rust (decoration)

![Step 25](../images/montage-en/25.jpg)

- Optional: the robot works without it.
- The file number is the panel number: Arbre-panneau-2, Feuille-20…
- The rings clip around the bars.

## Head

### 26. Drum on the axle

![Step 26](../images/montage-en/26.jpg)

- First 3 inserts: 2 on top, 1 lying in the hub.
- The flat of the axle faces the screw.
- Grub screw through the hole in the stone (2 mm key), tight against the flat.

### 27. Sensor and disc on the stele

![Step 27](../images/montage-en/27.jpg)

- Trim the pins under the board. Solder 3 wires: VCC, GND, DO.
- The wires go back under the board and come out behind the neck.
- Steel disc: only for a MagSafe case. 2 mm sheet alone, or 1 mm with the shim.

### 28. Stele on the drum

![Step 28](../images/montage-en/28.jpg)

- First slide the lid onto the neck, from below.
- Solder the 3 sensor wires to those in the axle and insulate them.
- Neck into the drum, push the axle in from the side, one cap at each end.

### 29. Lid and neck wedges

![Step 29](../images/montage-en/29.jpg)

- 2 M4 × 12 screws, front and back.
- Tip the stele back and slide the 2 wedges into the collar: the neck is locked at 13°.
- In the app, tick “Bloquer l’inclinaison” (lock tilt).

### 30. Crystals

![Step 30](../images/montage-en/30.jpg)

- Push them in last; the file number is the slab edge.
- To remove the drum later, pull out the one hiding the screw.

### 31. Jaws

![Step 31](../images/montage-en/31.jpg)

- Slot over the small bar on the stele, thumbwheel in without tightening.
- Phone in place, buttons on top: bring the jaws in, leave ½ mm of play, tighten by hand.

### 32. Add the phone, and you are done

![Step 32](../images/montage-en/32.jpg)

- The phone slides in from the top, between the two arms.
- Install the app: **belzebuth.vercel.app/apk**
- Réglages › Corps › Étalonnage: find the mark, then “C’est la face” (this is the front).
- Turn it to face ᛏ, then tap “Ici c’est ᛏ”.
- Say “Belzébuth”. He grumbles? All is well.

## What next?

[Calibration in the app](6-app.md#calibration), then [troubleshooting](7-troubleshooting.md) if something does not respond.
