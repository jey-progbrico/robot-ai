# 3. Wiring

[🇫🇷 Français](../fr/3-cablage.md) · 🇬🇧 English · [Home](../../README.en.md)

The pins come from the firmware itself: [`corps.cpp`](../../firmware/belze-corps/corps.cpp), version 2.0.8. When in doubt, the firmware is right.

![Wiring diagram](../images/cablage.en.svg)

## Before you apply power

1. **Set the step-down to 5.0 V with a multimeter before connecting it to the ESP32.** Use its small screw.
2. **Sensors on 3V3, never on 5 V.** Their outputs go straight into the ESP32, which only tolerates 3.3 V.
3. **Join all the grounds**: BMS (P−), L9110S, step-down, ESP32, LED bar, 74HC595, sensors.
4. **Never plug USB into the ESP32 while the switch is ON.**

## ESP32 pins

| Pin | Goes to | Role |
|---|---|---|
| D23 | TCRT5000, DO | phone present |
| D18 | L9110S, A-IA | N20 motor (rotation) |
| D19 | L9110S, A-IB | N20 motor (rotation) |
| D34 | slotted sensor, output S | rotation tracking |
| D5 | 74HC595, pin 11 (SH_CP) | rune lights |
| D17 (TX2) | 74HC595, pin 14 (DS) | rune lights |
| D15 | 74HC595, pin 12 (ST_CP) | rune lights |
| D16 (RX2) | LED bar, DIN, through **330 Ω** | light bar |
| D32 | middle of the 100 kΩ / 47 kΩ divider | battery voltage |
| D4, D13, D14, D27, D33 | foil of stones 1, 2, 3, 4, 5 | touch |
| VIN | 5 V output of the step-down | supply |
| 3V3 | TCRT5000, slotted sensor, 74HC595, “+” of the 5 LEDs | sensor supply |
| GND | common ground | |
| D25, D26 | L9110S, B-IA and B-IB | tilt (optional) |
| VP (36), VN (39) | tilt motor encoder, A and B | tilt (optional) |

Unused: D2, D12, D21, D22, D35, EN, TX0, RX0. The firmware also supports a red and blue ambient strip (D21 and D22) and a zero sensor (D35): **the prototype has neither**.

## The rune stones

Going round the base, the order is ᛏ, ᛋ, ᛉ, ᛇ, ᚠ. Note that the zone numbers do not follow that order.

| Rune | Colour | Zone | Touch | 74HC595 output |
|---|---|---:|---|---|
| ᛏ | white | 1 | D4 | Q1 (pin 1) |
| ᛋ | blue | 2 | D13 | Q4 (pin 4) |
| ᛉ | red | 3 | D14 | Q2 (pin 2) |
| ᛇ | green | 5 | D33 | Q0 (pin 15) |
| ᚠ | orange | 4 | D27 | Q3 (pin 3) |

- **LEDs**: long leg to 3V3, short leg to the 74HC595 output through **220 Ω**. If you wire the LEDs the other way round (common “−”), set `zlInv` to 0 in `corps.cpp`, or send `CFG zlInv 0` to the body with a Bluetooth terminal app.
- **74HC595**: pins 16 (VCC) and 10 (MR) to 3V3; pins 8 (GND) and 13 (OE) to ground.
- **Touch**: short wires, not twisted together. The firmware measures the resting value at power-up: **do not touch the robot for the first 2 seconds.**

## Power

```
2 × 18650 in series → 2S BMS → switch → L9110S (VCC)
                        │            └→ 5 V step-down → ESP32 (VIN) and LED bar
                        └→ 2S USB-C charger, across P+ and P−
```

- **BMS**: B+ to the “+” of the pair, B− to the “−”, BM to the point between the two cells.
- **Waking the BMS**: right after fitting the cells it may output 0 V. Bridge B− and P− for one second and it wakes up.
- **Voltage measurement**: “+” after the switch → 100 kΩ → D32 → 47 kΩ → ground.
- The firmware stops the motors below 6.5 V.

## The slotted sensor

Output S goes to D34, with a **10 kΩ** resistor between D34 and 3V3. The emitter E is fed from 3V3 through **220 Ω**. The third wire goes to ground. This matches the salvaged HP board; an off-the-shelf module usually has three wires (VCC to 3V3, GND, output to D34) and its own resistors.

## Wires through the hollow axle

The head turns, the base does not: everything that goes up runs through the hollow axle.

- Normal version: **3 wires** (3V3, GND, D23).
- With the motorised tilt: 4 more (OB1, OB2, VP, VN).
- No plug fits through. Feed bare wires, solder afterwards.
- Leave a **10 to 15 cm loop** below the axle. There is **no mechanical stop**: only the firmware limits rotation to ±170°.

## Motorised tilt (unfinished)

The firmware, the frame and the 24-tooth wheel are there, but **the movement never worked on the prototype**. The neck is therefore locked with two wedges, leaning back 13°. If you want to pick this up: motor on channel B of the L9110S (OB1, OB2), its encoder powered from **3V3** on VP and VN, and watch `cod=` in the live readings. Otherwise tick “Bloquer l'inclinaison” (lock tilt) in the app.
