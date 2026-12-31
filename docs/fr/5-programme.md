# 5. Programme du corps (ESP32)

🇫🇷 Français · [🇬🇧 English](../en/5-firmware.md) · [Accueil](../../README.md)

## Le plus simple : depuis le navigateur

1. Mets l'interrupteur du robot sur **ARRÊT**.
2. Branche l'ESP32 à un ordinateur avec un câble USB-C qui transporte les données.
3. Ouvre **https://belzebuth.vercel.app/flash/** dans Chrome ou Edge et clique sur « Installer le programme ».
4. Attends environ une minute, puis débranche.

Fais-le **avant** de refermer le noyau : la prise n'est plus accessible ensuite.

## Mises à jour suivantes

Par le Wi-Fi, depuis l'appli : Réglages › Corps › donne le nom et le mot de passe du Wi-Fi, puis « Mettre à jour le corps ». Le Wi-Fi est gardé dans le téléphone et dans l'ESP32, nulle part ailleurs. Le corps ne l'allume que pendant la mise à jour et vérifie l'empreinte du fichier reçu.

## Compiler soi-même

Ces versions sont celles que GitHub utilise à chaque modification.

```bash
arduino-cli core install esp32:esp32@3.0.7 --additional-urls https://espressif.github.io/arduino-esp32/package_esp32_index.json
arduino-cli lib install "Adafruit NeoPixel" "NimBLE-Arduino@2.5.2"
arduino-cli compile --fqbn esp32:esp32:esp32:PartitionScheme=min_spiffs firmware/belze-corps
arduino-cli upload --fqbn esp32:esp32:esp32:PartitionScheme=min_spiffs -p PORT firmware/belze-corps
```

Remplace `PORT` par le port de ta carte (`COM5`, `/dev/ttyUSB0`…). Le suivi de la rotation se teste sans robot :

```bash
g++ -O2 -o test_pan firmware/tests/test_pan.cpp && ./test_pan
```

## Où changer quoi

| Fichier | Contenu |
|---|---|
| [`corps.cpp`](../../firmware/belze-corps/corps.cpp) | tout le programme ; les broches et les réglages sont en haut |
| [`pan.h`](../../firmware/belze-corps/pan.h) | le suivi de la rotation avec le disque à fenêtres |
| [`version.h`](../../firmware/belze-corps/version.h) | le numéro de version |

Le corps et l'appli se parlent en Bluetooth (service UART Nordic, nom `Belze-Corps`), en texte, une ligne par commande. La liste est en tête de `corps.cpp`. Tu peux donc piloter le corps avec ton propre programme.

> **Bon à savoir.** Le Bluetooth n'a ni code ni appairage : quelqu'un à portée peut envoyer des commandes au robot quand ton téléphone n'y est pas connecté. Pas gênant sur un bureau, à éviter en public.

## Après l'installation

Les réglages se font dans l'appli : [6. Application](6-application.md#étalonnage). Si quelque chose ne répond pas : [7. Pannes](7-pannes.md).
