# 7. Troubleshooting

[🇫🇷 Français](../fr/7-pannes.md) · 🇬🇧 English · [Home](../../README.en.md)

Almost everything shows up in the app: **Réglages › Corps › Dépannage › Mesures des capteurs en direct** (Settings › Body › Troubleshooting › Live sensor readings).

## The body

| What you see | What to do |
|---|---|
| Nothing lights up | The BMS may be asleep: bridge B− and P− for 1 second. Then check the cell direction and the 5.0 V from the step-down |
| “Belze-Corps” does not appear | The firmware is not installed, or another phone is already connected |
| The motor whines without turning | Raise “Puissance ◀ ▶” (power). Check that the crown gear and pinion do not rub on the plate |
| The motor turns, the head does not | The pinion slips on the shaft: one turn of tape, or a drop of glue |
| The head sinks, the axle drops | Tighten the zip tie just above the crown gear |
| `f=` does not change while turning | Slotted sensor wired wrong, or disc outside the slot |
| It turns the wrong way | Tick “Inverser la rotation” (invert rotation) |
| It faces the wrong rune | Redo “Ici c'est ᛏ” (this is ᛏ). If the runes go round backwards, tick “Inverser l'ordre des pierres-runes” (invert the order) |
| The wrong rune LED lights up | Two 74HC595 outputs are swapped: see the [rune stone](3-wiring.md#the-rune-stones) table |
| Rune LEDs are on at rest | They are wired with a common “−”: see `zlInv` in [3. Wiring](3-wiring.md#the-rune-stones) |
| `t=` does not drop when you touch a stone | The wire no longer touches the foil. Otherwise raise that stone's sensitivity |
| Stones react on their own | Lower the sensitivity, move the wires apart, then “Recalibrer les 5 zones” (recalibrate) |
| `tcrt=` does not change when you place the phone | Turn the blue screw on the sensor. A matt black case reflects little: stick a square of white paper opposite it |
| “Phone present” is shown the wrong way round | Tick “Capteur du téléphone inversé” (invert phone sensor) |
| Wrong battery level | Divider resistors: 100 kΩ on the battery side, 47 kΩ on the ground side |
| The charger does not start | Check that it sits across P+ and P− of the BMS, and that its light comes on with another cable |

## The app

| What you see | What to do |
|---|---|
| It does not hear its name | Allow the microphone. Otherwise, long-press anywhere on the screen |
| Silly answers or none at all | Réglages › Cerveau et clés (brain and keys): is the free key there? The “Dépenses et journal” screen (costs and log) says who answered and why it failed |
| It answers itself | Tick “Ne pas l'écouter parler” (do not listen while talking) |
| No Bluetooth in the page | You need Chrome (or the Android app). Firefox and iPhone cannot do it |
| The smart home does not respond | The relay only accepts a public `https` Home Assistant address. Tap “Tester la connexion” (test connection) |
| The phone gets hot | Turn the camera off, or lower the brightness |

## Taking it apart

The hatch, deck, top plate and lid unscrew without wearing the plastic. To remove the drum, pull out the crystal that hides the grub screw hole. The cage is screwed straight into plastic: avoid taking it apart often.
