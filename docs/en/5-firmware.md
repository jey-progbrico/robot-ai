# 5. Body firmware (ESP32)

[🇫🇷 Français](../fr/5-programme.md) · 🇬🇧 English · [Home](../../README.en.md)

## The easy way: from the browser

1. Turn the robot's switch **OFF**.
2. Connect the ESP32 to a computer with a USB-C cable that carries data.
3. Open **https://belzebuth.vercel.app/flash/** in Chrome or Edge and click “Installer le programme” (install the firmware). The page is in French.
4. Wait about a minute, then unplug.

Do this **before** closing the core: the port cannot be reached afterwards.

## Later updates

Over Wi-Fi, from the app: Réglages › Corps (Settings › Body), enter the Wi-Fi name and password, then “Mettre à jour le corps” (update the body). The Wi-Fi details stay in the phone and the ESP32, nowhere else. The body only turns Wi-Fi on during the update and checks the fingerprint of the file it receives.

## Build it yourself

These are the versions GitHub uses on every change.

```bash
arduino-cli core install esp32:esp32@3.0.7 --additional-urls https://espressif.github.io/arduino-esp32/package_esp32_index.json
arduino-cli lib install "Adafruit NeoPixel" "NimBLE-Arduino@2.5.2"
arduino-cli compile --fqbn esp32:esp32:esp32:PartitionScheme=min_spiffs firmware/belze-corps
arduino-cli upload --fqbn esp32:esp32:esp32:PartitionScheme=min_spiffs -p PORT firmware/belze-corps
```

Replace `PORT` with your board's port (`COM5`, `/dev/ttyUSB0`…). Rotation tracking can be tested without a robot:

```bash
g++ -O2 -o test_pan firmware/tests/test_pan.cpp && ./test_pan
```

## What to change where

| File | Contents |
|---|---|
| [`corps.cpp`](../../firmware/belze-corps/corps.cpp) | the whole firmware; pins and settings are at the top |
| [`pan.h`](../../firmware/belze-corps/pan.h) | rotation tracking with the slotted disc |
| [`version.h`](../../firmware/belze-corps/version.h) | the version number |

The body and the app talk over Bluetooth (Nordic UART service, name `Belze-Corps`), in plain text, one command per line. The list is at the top of `corps.cpp`, so you can drive the body with your own program. Comments in the code are in French.

> **Good to know.** The Bluetooth link has no code and no pairing: someone within range can send commands to the robot while your phone is not connected to it. Harmless on a desk, best avoided in public.

## After installing

Settings are made in the app: [6. App](6-app.md#calibration). If something does not respond: [7. Troubleshooting](7-troubleshooting.md).
