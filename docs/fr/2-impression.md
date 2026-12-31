# 2. Impression 3D

🇫🇷 Français · [🇬🇧 English](../en/2-printing.md) · [Accueil](../../README.md)

Le robot fait environ 42 cm de haut et 24 cm de large. Il s'imprime en 16 plateaux, **sans supports**, sur une Bambu Lab A1 (plateau de 256 mm, buse de 0,4 mm). Aucun changement de couleur pendant l'impression : une seule bobine par plateau.

## Les fichiers

| Tu as | Prends |
|---|---|
| Bambu Studio | [`hardware/3mf/`](../../hardware/3mf/) : un fichier par plateau, réglages compris. `Belze_V8-7_Prison_General.3mf` contient les 16 plateaux |
| Un autre logiciel ou une autre imprimante | [`hardware/stl/`](../../hardware/stl/) : une pièce par fichier, déjà posée dans le bon sens |
| Envie de modifier une cote | [`hardware/source/`](../../hardware/source/) : le programme Python qui dessine tout |

## Réglages

- **PLA** : 220 °C, plateau à 55 °C. **PETG** : 245 °C, plateau à 70 °C.
- Couches de 0,2 mm, 2 parois et 15 % de remplissage par défaut. Aucun support.
- Les pièces ci-dessous ont leurs propres réglages. Ils sont déjà dans les 3MF ; avec les STL, remets-les à la main.

| Pièce | Parois | Remplissage | Bordure |
|---|---:|---:|---|
| Socle, dalle, couvercle | 2 | 10 % « foudre » | |
| Stèle | 3 | 12 % | |
| Lanterne, diffuseur | 3 | 15 % | |
| Châssis, plaque haute | 3 | 20 % | |
| Axe de rotation | 6 | 60 % | 6 mm |
| Axe d'inclinaison | 6 | 60 % | |
| Couronne 40 dents | 4 | 50 % | |
| Pignon 13 dents | 6 | 100 % | |
| Mâchoires | 4 | 40 % | |
| Molettes | 4 | 100 % | |
| Guides de lumière | 6 | 15 % | 4 mm |
| Cristaux | 3 | 15 % | 5 mm |

## Les plateaux, dans l'ordre

Commence par P00 : il contient la pièce test et les engrenages. Règle ton imprimante dessus avant de lancer le reste.

| Plateau | Filament | Pièces |
|---|---|---|
| P00 | PLA transparent | pièce test, couronne 40 dents, pignon 13 dents, roue 24 dents (inclinaison, facultative) |
| P01 | PETG gris | socle |
| P02 | PETG gris | tambour, couvercle, 5 pierres-runes, 2 capuchons |
| P03 | PETG gris | dalle |
| P04 | PETG gris | stèle |
| P05 | PLA noir | coque du noyau, disque codeur |
| P06 | PLA transparent | lanterne, 5 runes, 5 porte-LED, diffuseur, 7 cristaux, 2 guides de lumière |
| P07 | PLA transparent | châssis, plaque haute, axe de rotation, axe d'inclinaison |
| P08 | PLA transparent | plancher, trappe des accus |
| P09 | PLA transparent | plateau |
| P10, P11, P12 | PLA argent | 10 panneaux de cage, 10 rivets |
| P13 | PLA marron | 5 morceaux d'arbre, 8 bagues de rouille (décor) |
| P14 | PLA olive | 7 feuilles (décor) |
| P15 | PLA noir | 2 mâchoires, 2 molettes, cale MagSafe, 5 patins |

En plus, à imprimer aussi :

- `Belze_V8-7_Cales_Maintien_Cou_Stele.3mf` : les 2 cales qui bloquent le cou ;
- `Enjoliveur_USBC_V8-7.stl` : le tour de la prise USB-C ;
- `Belze_V8-7_Cle_Molette_M6.3mf` : une clé pour serrer les molettes (facultative).

**Filament** (estimation, Bambu Studio donne le vrai chiffre) : PETG gris 540 g, PLA transparent 520 g, argent 250 g, noir 165 g, marron 25 g, olive 10 g. Environ **1,5 kg** en tout.

## Vérifier la pièce test

1. L'axe court entre dans la **couronne** sans forcer.
2. Le **N20** glisse dans son fourreau et le **pignon** se monte sur l'arbre. S'il tourne dans le vide, enroule un tour d'adhésif sur l'arbre.
3. Un **insert M4** se visse droit dans le trou de 6,2 mm. Ce trou est trop serré exprès : dans le robot ils font 6,8 mm.

La petite douille carrée de la pièce test ne sert plus.

## À savoir avant d'imprimer

- **Deux pièces ont été corrigées et n'ont pas été réimprimées.** Sur le prototype, j'ai limé les fentes des lamelles d'accu (plancher, P08) et creusé deux encoches dans la plaque haute (P07) pour laisser passer la coque. Les fichiers contiennent déjà ces corrections. Le montage complet a été vérifié à l'ordinateur, sans collision, mais pas en vrai.
- **Les fichiers `Reimpression_…`** ne servent qu'à refaire une pièce seule. Les roues de 17 et 18 dents sont des essais pour l'inclinaison.
- Numérote les 10 panneaux de cage en les sortant du plateau : ils ne sont pas tous pareils.
