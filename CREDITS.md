# Crédits et licences · Credits and licences

**FR.** Le [MIT](LICENSE) couvre le code écrit pour Belzébuth. Il ne couvre pas ce qui vient d'ailleurs. **À retenir si tu veux en faire un usage commercial : les modèles de réveil vocal l'interdisent ou laissent un doute.** L'application marche sans eux, avec l'écoute de Chrome ou l'appui long.

**EN.** The [MIT](LICENSE) licence covers the code written for Belzébuth. It does not cover what comes from elsewhere. **If you plan commercial use, note that the wake-word models forbid it or leave doubt.** The app works without them, using Chrome's own listening or a long press.

## Modèles et voix · Models and voices

| Élément · Item | Où · Where | Licence |
|---|---|---|
| [openWakeWord](https://github.com/dscripka/openWakeWord) : `melspectrogram`, `embedding_model` | téléchargés pendant la fabrication de l'APK · downloaded when the APK is built | code Apache-2.0, **modèles CC BY-NC-SA 4.0 (pas d'usage commercial · non-commercial)** |
| `belze.onnx` (mot « Belzé ») | `outils/`, `android-app/` | entraîné avec openWakeWord · trained with openWakeWord : **à traiter comme non commercial · treat as non-commercial** |
| [Piper](https://github.com/rhasspy/piper), voix `upmc` | téléchargée par l'appli · downloaded by the app | moteur MIT, voix CC BY-SA 4.0 |
| Piper, voix `siwis` | téléchargée par l'appli · downloaded by the app | voix CC BY 4.0 |
| [MediaPipe](https://github.com/google-ai-edge/mediapipe) (visage, gestes, objets · face, gestures, objects) | chargé par l'appli · loaded by the app | Apache-2.0 |

## Bibliothèques · Libraries

| Élément · Item | Licence |
|---|---|
| [@diffusionstudio/vits-web](https://github.com/diffusionstudio/vits-web), piper-wasm | MIT ; utilise · uses espeak-ng (GPL-3.0) |
| [ONNX Runtime](https://github.com/microsoft/onnxruntime) | MIT |
| [WebLLM](https://github.com/mlc-ai/web-llm) | Apache-2.0 |
| [Capacitor](https://github.com/ionic-team/capacitor), [bluetooth-le](https://github.com/capacitor-community/bluetooth-le) | MIT |
| [ESP Web Tools](https://github.com/esphome/esp-web-tools) | Apache-2.0 |
| [arduino-esp32](https://github.com/espressif/arduino-esp32) | LGPL-2.1 |
| [Adafruit NeoPixel](https://github.com/adafruit/Adafruit_NeoPixel) | LGPL-3.0 |
| [NimBLE-Arduino](https://github.com/h2zero/NimBLE-Arduino) | Apache-2.0 |
| [manifold](https://github.com/elalish/manifold), [trimesh](https://github.com/mikedh/trimesh) (dessin des pièces · drawing the parts) | Apache-2.0, MIT |
| [Grenze Gotisch](https://github.com/Omnibus-Type/Grenze-Gotisch) (nom gravé · engraved name) | SIL OFL 1.1 |
| Profils d'impression · print profiles : [Bambu Studio](https://github.com/bambulab/BambuStudio) | AGPL-3.0 |

## Services en ligne · Online services

Gemini (Google), Groq, OpenRouter, Open-Meteo, Wikipédia, Radio France, franceinfo, Le Monde, Numerama, L'Équipe. Chacun a ses conditions d'utilisation · each has its own terms of use. Les noms et marques appartiennent à leurs propriétaires · names and trademarks belong to their owners.

## Pièces 3D, notices et images · 3D parts, guides and pictures

Créées pour ce projet · made for this project: [CC BY-SA 4.0](hardware/LICENSE.md). Aucun son ni aucune image tierce n'est inclus dans le dépôt · no third-party sound or picture is included in the repository.
