# Câblage du corps de Louis (V5.1 / V6)

Le schéma complet, fil à fil, est à la **page 9 du manuel de montage** (`Manuel_Montage_Louis_V5-1.pdf`).
Ce guide reprend les broches utilisées par le programme, et ajoute la **mesure de la batterie** (facultative).

## Broches de l'ESP32 (DevKit V1, 30 broches)

| Élément | Broche du composant | Broche ESP32 | Remarque |
|---|---|---|---|
| Moteur **gauche** (L9110S, sortie MOTOR A) | A-1A | **GPIO 25** | |
| | A-1B | **GPIO 26** | |
| Moteur **droit** (L9110S, sortie MOTOR B) | B-1A | **GPIO 27** | |
| | B-1B | **GPIO 14** | |
| L9110S | VCC | +7,4 V **après l'interrupteur** | moteurs 6 V : le programme les bride à 75 % |
| L9110S | GND | masse commune | |
| 8 LED WS2812B | DIN | **GPIO 13** | avec une résistance de 330 Ω en série |
| 8 LED WS2812B | 5V / GND | sortie 5 V du step-down / masse | |
| Capteur de bord **gauche** (TCRT5000) | DO | **GPIO 32** | |
| Capteur de bord **droit** (TCRT5000) | DO | **GPIO 33** | |
| 2 × TCRT5000 | VCC | **3V3** de l'ESP32 | ⚠️ jamais sur le 5 V |
| Batterie (facultatif) | point milieu du pont | **GPIO 34** | voir ci-dessous |
| Servo de tête (facultatif) | signal | **GPIO 18** | à activer dans Réglages › Corps |
| ESP32 | 5V (VIN) / GND | sortie 5 V du step-down / masse | |

Gauche et droite : vus depuis la place du conducteur (le robot de dos).
Toutes les masses (GND) sont reliées ensemble.

## Mesure de la batterie (facultatif)

L'ESP32 ne supporte que 3,3 V sur ses broches : on divise la tension de la batterie (jusqu'à 8,4 V) avec deux résistances.

```
+7,4 V (après l'interrupteur) ──[ R1 ]──┬──[ R2 ]── GND
                                        │
                                     GPIO 34
```

- **Idéal : R1 = 100 kΩ et R2 = 47 kΩ** (rapport 3,13, réglé par défaut dans le programme).
- D'autres paires conviennent, du moment que **R1 vaut environ 2 à 2,5 fois R2** et que les deux font **au moins 10 kΩ** :
  20 kΩ + 10 kΩ, 47 kΩ + 22 kΩ, 22 kΩ + 10 kΩ…
  Avec une autre paire que 100k/47k, le rapport est (R1 + R2) / R2 : il se règle dans le programme (`CFG pont 3.0` par exemple).
- **Où en trouver :** sur n'importe quelle vieille carte électronique (box, télécommande, chargeur…). Les petites résistances CMS sont difficiles à dessouder ; préfère les résistances « à pattes ». Mesure-les au multimètre (position Ω) avant de les souder.
- Sans ces résistances, tout marche quand même : coupe simplement « Mesure de la batterie câblée » dans Réglages › Corps.

## Avant le premier essai

1. Règle le step-down sur **5,0 V au multimètre**, avant de brancher quoi que ce soit dessus.
2. Vérifie au multimètre : rouge = +, noir = −, à chaque premier branchement.
3. Installe le programme : depuis un ordinateur, ouvre **louis-robot.vercel.app/flash** (interrupteur du robot sur ARRÊT pendant l'USB).
4. Pose le robot **sur le sol** (pas sur la table) pour les premiers essais des moteurs.
5. Dans l'app : Réglages › Corps › Connecter, puis le pavé de flèches :
   - une chenille part à l'envers → « Inverser le moteur » correspondant ;
   - il tire d'un côté → curseur « Aller droit » ;
   - « Quart de tour » trop court ou trop long → curseur « Durée d'un quart de tour ».
6. Capteurs de bord : posé sur la table, l'état doit afficher « table » des deux côtés. Soulève l'avant : « vide ».
   Sinon, règle la petite vis bleue des TCRT5000 (sensibilité) ou coche « Capteurs inversés ».

## Protocole (pour les curieux)

Texte, une commande par ligne, par Bluetooth (service UART Nordic), nom `Louis-Corps`.
Le détail des commandes est en tête de `louis-corps/louis-corps.ino`.
