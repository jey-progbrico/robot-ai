# 3. Câblage

🇫🇷 Français · [🇬🇧 English](../en/3-wiring.md) · [Accueil](../../README.md)

Les broches viennent du programme lui-même : [`corps.cpp`](../../firmware/belze-corps/corps.cpp), version 2.0.8. En cas de doute, c'est lui qui a raison.

![Schéma de câblage](../images/cablage.fr.svg)

## À respecter avant de mettre le courant

1. **Règle l'abaisseur à 5,0 V avec un multimètre avant de le relier à l'ESP32.** Il se règle avec sa petite vis.
2. **Capteurs sur le 3V3, jamais sur le 5 V.** Leurs sorties vont droit dans l'ESP32, qui ne supporte que 3,3 V.
3. **Toutes les masses ensemble** : BMS (P−), L9110S, abaisseur, ESP32, barrette, 74HC595, capteurs.
4. **Jamais de câble USB sur l'ESP32 quand l'interrupteur est sur MARCHE.**

## Broches de l'ESP32

| Broche | Va sur | Rôle |
|---|---|---|
| D23 | TCRT5000, DO | téléphone posé |
| D18 | L9110S, A-IA | moteur N20 (rotation) |
| D19 | L9110S, A-IB | moteur N20 (rotation) |
| D34 | fourche optique, sortie S | suivi de la rotation |
| D5 | 74HC595, patte 11 (SH_CP) | lumière des runes |
| D17 (TX2) | 74HC595, patte 14 (DS) | lumière des runes |
| D15 | 74HC595, patte 12 (ST_CP) | lumière des runes |
| D16 (RX2) | barrette de LED, DIN, par **330 Ω** | visage lumineux |
| D32 | milieu du pont 100 kΩ / 47 kΩ | tension des accus |
| D4, D13, D14, D27, D33 | papier alu des pierres 1, 2, 3, 4, 5 | toucher |
| VIN | sortie 5 V de l'abaisseur | alimentation |
| 3V3 | TCRT5000, fourche, 74HC595, « + » des 5 LED | alimentation des capteurs |
| GND | masse commune | |
| D25, D26 | L9110S, B-IA et B-IB | inclinaison (facultatif) |
| VP (36), VN (39) | codeur du moteur d'inclinaison, A et B | inclinaison (facultatif) |

Restent libres : D2, D12, D21, D22, D35, EN, TX0, RX0. Le programme prévoit aussi un ruban d'ambiance rouge et bleu (D21 et D22) et une fourche de zéro (D35) : **le prototype n'en a pas**.

## Les pierres-runes

En tournant autour du socle, l'ordre est ᛏ, ᛋ, ᛉ, ᛇ, ᚠ. Attention, les numéros de zone ne suivent pas cet ordre.

| Rune | Couleur | Zone | Toucher | Sortie du 74HC595 |
|---|---|---:|---|---|
| ᛏ | blanc | 1 | D4 | Q1 (patte 1) |
| ᛋ | bleu | 2 | D13 | Q4 (patte 4) |
| ᛉ | rouge | 3 | D14 | Q2 (patte 2) |
| ᛇ | vert | 5 | D33 | Q0 (patte 15) |
| ᚠ | orange | 4 | D27 | Q3 (patte 3) |

- **LED** : patte longue au 3V3, patte courte vers la sortie du 74HC595 à travers **220 Ω**. Si tu montes les LED dans l'autre sens (« − » commun), mets `zlInv` à 0 dans `corps.cpp`, ou envoie `CFG zlInv 0` au corps avec une appli de terminal Bluetooth.
- **74HC595** : pattes 16 (VCC) et 10 (MR) au 3V3 ; pattes 8 (GND) et 13 (OE) à la masse.
- **Toucher** : fils courts, pas torsadés ensemble. Le programme mesure le repos à l'allumage : **ne touche pas le robot pendant les 2 premières secondes.**

## Alimentation

```
2 × 18650 en série → BMS 2S → interrupteur → L9110S (VCC)
                       │                  └→ abaisseur 5 V → ESP32 (VIN) et barrette de LED
                       └→ chargeur USB-C 2S, entre P+ et P−
```

- **BMS** : B+ au « + » des deux accus, B− au « − », BM au point entre les deux.
- **Réveil du BMS** : juste après la pose des accus, il peut sortir 0 V. Relie B− et P− pendant une seconde, il se réveille.
- **Mesure de la tension** : « + » après l'interrupteur → 100 kΩ → D32 → 47 kΩ → masse.
- Le programme coupe les moteurs sous 6,5 V.

## La fourche optique

La sortie S va sur D34, avec une résistance de **10 kΩ** entre D34 et le 3V3. L'émetteur E est alimenté par le 3V3 à travers **220 Ω**. Le troisième fil va à la masse. Ce câblage correspond à la carte HP récupérée ; un module du commerce a en général trois fils (VCC sur 3V3, GND, sortie sur D34) et ses propres résistances.

## Les fils dans l'axe creux

La tête tourne, le socle non : tout ce qui monte passe dans l'axe creux.

- Version normale : **3 fils** (3V3, GND, D23).
- Avec l'inclinaison motorisée : 4 de plus (OB1, OB2, VP, VN).
- Aucune prise ne passe. Enfile les fils nus, soude après.
- Laisse une **boucle de 10 à 15 cm** sous l'axe. Il n'y a **pas de butée mécanique** : seul le programme limite la rotation à ±170°.

## Inclinaison motorisée (non aboutie)

Le programme, le châssis et la roue de 24 dents sont là, mais **le mouvement n'a jamais marché sur le prototype**. Le cou est donc bloqué par deux cales, penché de 13° en arrière. Si tu veux reprendre cette partie : moteur sur la voie B du L9110S (OB1, OB2), son codeur alimenté en **3V3** sur VP et VN, et `cod=` à surveiller dans les mesures. Sinon, coche « Bloquer l'inclinaison » dans l'appli.
