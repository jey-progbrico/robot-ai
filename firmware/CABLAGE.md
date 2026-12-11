# Câblage de la prison de Belzé (corps V8)

Programme : `firmware/belze-corps/corps.cpp` (version dans `version.h`).
Carte : **ESP32 DevKit V1, 30 broches**, collée dans le noyau (puce et prise USB-C côté paroi, prise en bas, broches vers le centre).

## Broches de l'ESP32

Vue de face (puce visible), prise USB en bas. « Gauche » = colonne qui commence par D23, « droite » = colonne qui commence par EN.

| N° | Gauche | Branché sur | Droite | Branché sur |
|---|---|---|---|---|
| 1 | D23 | TCRT5000 du sceau, sortie **DO** (téléphone posé) | EN | — (bouton reset) |
| 2 | D22 | transistor de l'**ambiance bleue** | VP = 36 | codeur du moteur d'inclinaison **voie A** |
| 3 | TX0 | — (laisser libre : programmation) | VN = 39 | codeur du moteur d'inclinaison **voie B** |
| 4 | RX0 | — (laisser libre : programmation) | D34 | fourche **C0005** (disque de rotation), sortie |
| 5 | D21 | transistor de l'**ambiance rouge** | D35 | fourche **C0012** (zéro de l'inclinaison, réservée) |
| 6 | D19 | L9110S **B-IB** (moteur d'inclinaison C0007) | D32 | **batterie** (point milieu du pont 100 kΩ / 47 kΩ) |
| 7 | D18 | L9110S **B-IA** | D33 | zone tactile **5** |
| 8 | D5 | 74HC595 **SH_CP** (horloge, patte 11) | D25 | L9110S **A-IA** (moteur de rotation N20) |
| 9 | TX2 = 17 | 74HC595 **DS** (données, patte 14) | D26 | L9110S **A-IB** |
| 10 | RX2 = 16 | barrette de 8 LED, **DIN** (330 Ω en série) | D27 | zone tactile **4** |
| 11 | D4 | zone tactile **1** | D14 | zone tactile **3** |
| 12 | D2 | réserve | D12 | réserve (à éviter : gêne le démarrage) |
| 13 | D15 | 74HC595 **ST_CP** (verrou, patte 12) | D13 | zone tactile **2** |
| 14 | GND | masse commune | GND | masse commune |
| 15 | 3V3 | + 3,3 V : TCRT5000, fourches, **codeur** | VIN | + 5 V de l'abaisseur C0103 |

⚠️ **Le codeur, les fourches et le TCRT5000 se branchent sur le 3V3, jamais sur le 5 V** : leurs sorties arrivent directement dans l'ESP32, qui ne supporte pas plus de 3,3 V.

## Alimentation

- Batterie 2S (6,4 à 8,4 V) → BMS → **interrupteur KCD11** → L9110S (VCC) et abaisseur C0103.
- Abaisseur C0103 réglé sur **5 V** → VIN de l'ESP32 et barrette de LED (5V).
- **Toutes les masses ensemble** (BMS P−, L9110S, abaisseur, ESP32, barrette, 74HC595, capteurs).
- Ne branche **jamais** l'USB de l'ESP32 quand l'interrupteur est sur MARCHE.

## Mesure de la batterie

```
+ batterie (après l'interrupteur) ──[ 100 kΩ ]──┬──[ 47 kΩ ]── GND
                                                │
                                             GPIO 32
```
Autres paires possibles (réglage « pont » = rapport × 1000) : 20 kΩ + 10 kΩ (3000), 47 kΩ + 22 kΩ (3136).

## Petites LED (74HC595)

| Sortie du 595 | Patte | LED |
|---|---|---|
| Q0 | 15 | sous la zone 1 |
| Q1 | 1 | sous la zone 2 |
| Q2 | 2 | sous la zone 3 |
| Q3 | 3 | sous la zone 4 |
| Q4 | 4 | sous la zone 5 |
| Q5 à Q7 | 5 à 7 | LED de décor |

Chaque LED avec **sa résistance** (kit R4, 220 à 470 Ω) vers la masse. 595 : VCC (16) et MR (10) au 3V3, GND (8) et OE (13) à la masse.

## Zones tactiles

Un fil par zone, soudé ou scotché sur le papier alu (ou cuivre) collé derrière la pierre. Fils **les plus courts possible**, sans les torsader ensemble. Le programme mesure tout seul la valeur au repos à chaque démarrage : **ne touche pas la prison pendant les 2 premières secondes** après l'allumage.

## Si quelque chose ne répond pas (Réglages › Corps › Dépannage › Mesures des capteurs)

| Ce que tu vois | Ce que ça veut dire |
|---|---|
| `f=` ne change jamais quand la prison tourne | fourche C0005 mal branchée, ou le disque ne passe pas dans la fente |
| `cod=` ne bouge pas quand le sceau monte ou descend | codeur muet : vérifie son 3V3 et sa masse ; s'il ne marche toujours pas, ajoute une résistance de **10 kΩ** entre chaque voie (A, B) et le 3V3 |
| `cod=` bouge, mais à l'envers | rien à faire : l'étalonnage le comprend tout seul |
| `tcrt=` ne change pas quand tu poses le téléphone | régler la vis bleue du module TCRT5000 |
| `t=` : un nombre qui ne baisse pas quand tu touches une zone | fil de la zone décollé de l'alu |

## Messages Bluetooth

Le protocole complet (commandes et messages) est décrit en tête de `firmware/belze-corps/corps.cpp`.

Bibliothèques : Adafruit NeoPixel, NimBLE-Arduino 2.5.2 (Bluetooth léger : le programme occupe environ 70 % de sa place, dont seulement 36 ko pour le code de Belzé lui-même).
