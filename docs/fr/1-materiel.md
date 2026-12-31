# 1. Matériel

🇫🇷 Français · [🇬🇧 English](../en/1-parts.md) · [Accueil](../../README.md)

Tout ce qu'il faut pour un robot, avec le cou fixe (la version qui marche). Les pièces imprimées sont dans [2. Impression](2-impression.md).

## Électronique

| Qté | Composant | Repères utiles |
|---:|---|---|
| 1 | ESP32 DevKit V1, 30 broches | carte ≈ 51,5 × 28,5 mm, trous de fixation à 47 × 23,5 mm |
| 1 | Pilote de moteurs L9110S, 2 voies | ≈ 28 × 21 mm |
| 1 | Motoréducteur N20, 6 V, 100 tr/min | corps 12 × 10 × 25 mm, arbre en D Ø 3 × 9 mm |
| 1 | Fourche optique (capteur à fente) | voir « Pièces de récupération » plus bas |
| 1 | Module TCRT5000 (HW-511) | ≈ 41,5 × 11,5 mm, sortie DO |
| 1 | Barrette de 8 LED WS2812 | ≈ 52 × 10,5 mm |
| 1 | Registre 74HC595, boîtier DIP-16 | |
| 5 | LED 5 mm : blanche, bleue, rouge, verte, orange | une par rune |
| 1 | Petit abaisseur réglable (« 4R7 ») | ≈ 19 × 10 mm, réglé sur 5,0 V |
| 1 | Chargeur USB-C pour 2 accus en série (2S), 2 A | ≈ 32 × 17,5 mm, voyants CR et OK |
| 1 | Protection BMS 2S ronde | Ø 17 mm |
| 2 | Accus 18650 identiques | sans circuit intégré au bout : le logement fait 65 mm |
| 4 | Lamelles de contact pour 18650 | 2 « + » (bombées), 2 « − » (à ressort) |
| 1 | Interrupteur à bascule KCD11 | découpe 13 × 9 mm |
| 1 + 6 + 1 + 1 + 1 | Résistances 330 Ω, 220 Ω, 10 kΩ, 47 kΩ, 100 kΩ | 5 des 220 Ω sont pour les LED des runes |
| — | Fil souple fin, un peu de fil rigide, papier alu | |

## Visserie

| Qté | Pièce | Où |
|---:|---|---|
| 16 | Inserts filetés M4 × 10 à visser, Ø extérieur 7 mm | trous de 6,8 mm : vérifie le tien avec la pièce test |
| 15 | Vis M4 × 12 à tête fraisée | trappe, plateau, plaque haute, couvercle |
| 1 | Vis sans tête M4 × 12 à bout plat (clé de 2 mm) | blocage du tambour |
| 20 | Vis pour plastique Ø 3 × 13 | cage et dalle |
| 8 | Vis pour plastique Ø 3 × 8 | socle, châssis, L9110S |
| 3 | Micro-vis M2 × 6 | fourche optique |
| 5 | Petits colliers nylon | cartes, axe |

## Téléphone

Un téléphone Android avec Chrome : 140 à 168 mm de haut, 68 à 80 mm de large, 7 à 13 mm d'épaisseur, coque comprise.
En option : un disque d'acier Ø 56 mm (2 mm, ou 1 mm avec la cale) pour tenir une coque MagSafe.

## Pièces de récupération

Le prototype utilise deux pièces sorties d'une vieille imprimante. Tu ne les trouveras pas en boutique.

- **Fourche optique** (carte HP CB760-80016-A, ≈ 34 × 20 mm). Il faut un capteur à fente avec une sortie numérique qui supporte 3,3 V. Un module à fente « LM393 » du commerce devrait convenir, mais **je ne l'ai pas essayé** : ses trous ne tomberont sans doute pas en face de la patte. Le disque fait 37 mm de diamètre, ses fenêtres sont à 14,6 mm du centre.
- **Moteur d'inclinaison** (HP DeskJet 2630, moteur du scanner à vis sans fin). **Tu n'en as pas besoin** : l'inclinaison motorisée n'a jamais marché sur le prototype. Voir [3. Câblage](3-cablage.md#inclinaison-motorisée-non-aboutie).

## Outils

Imprimante 3D (plateau de 256 × 256 mm), fer à souder, multimètre, tournevis cruciforme long et fin, clés Allen de 2 et 3 mm, pince coupante, colle, adhésif double face.

> ⚠️ **Accus lithium.** Jamais sans la carte BMS, jamais de court-circuit, jamais deux accus différents, jamais de charge sans surveillance. Si tu n'as jamais soudé un pack, fais-toi aider.
