# Belzébuth

[🇫🇷 Français](README.md) · 🇬🇧 English

**A grumpy demon trapped in your phone, and its 3D-printed prison.** Stand an Android phone in front of a printed body and you get a desk companion that talks, grumbles, plays, watches you and turns towards you. Everything is open: the parts, the wiring, the firmware and the app.

<p align="center">
  <img src="docs/images/belzebuth-face.jpg" width="45%" alt="Belzébuth from the front: a horned stele holding a phone, on a round cage of stone and bars">
  <img src="docs/images/belzebuth-dos.jpg" width="45%" alt="Belzébuth from the back, with its name engraved on the stele">
</p>

*3D pictures of the printable model.*

> 🔞 **An app for adults, in French only**: crude humour, swearing, no child mode. The guides here are fully translated, but the demon only speaks and understands French.

## Try it now, without building anything

An Android phone is enough: **[install the app](https://belzebuth.vercel.app/apk)** or open **[belzebuth.vercel.app](https://belzebuth.vercel.app)** in Chrome. A free Gemini key gives it a brain, and the setup assistant explains how. The rest is in [6. The app](docs/en/6-app.md).

## Build it

| Step | Page |
|---|---|
| 1. Gather the parts | [Parts and screws](docs/en/1-parts.md) |
| 2. Print the pieces | [3D printing](docs/en/2-printing.md): 16 plates, about 1.5 kg, no supports |
| 3. Understand the wires | [Pin-by-pin wiring](docs/en/3-wiring.md) |
| 4. Assemble | [Assembly in 32 steps](docs/en/4-assembly.md) · [printable guide (PDF)](docs/assembly-guide-en.pdf) |
| 5. Install the firmware | [Body firmware](docs/en/5-firmware.md), one click from the browser |
| 6. Install the app and tune | [App, keys and calibration](docs/en/6-app.md) |
| 7. If something goes wrong | [Troubleshooting](docs/en/7-troubleshooting.md) |

You need a 3D printer with a 256 mm bed, soldering skills, and some confidence with lithium cells.

## What works, what does not

| | State on the prototype |
|---|---|
| Conversation, games, animated face, smart home | ✅ works, even without the body |
| Head rotation | ✅ works |
| 5 rune stones: touch and lights | ✅ works, sensitivity to be set stone by stone |
| Detecting the phone | ⚠️ wired and programmed, to be tuned on your build |
| **Motorised tilt** | ❌ **never finished**: the neck is locked with two printed wedges |
| Parts corrected after assembly (floor and top plate) | ⚠️ checked on the computer, not reprinted yet |
| Slotted sensor | ⚠️ salvaged part, [off-the-shelf equivalent](docs/en/1-parts.md#salvaged-parts) not tried |

This is a one-off prototype, not a finished product. You are welcome to improve it.

## What it can do

- **Talk**: it wakes up to “Belzébuth” or “Belzé”, or to a long press on the screen.
- **Cost as little as possible**: first the phone alone, then a free AI (Gemini, Groq, OpenRouter), and a paid key only if you add one, under the cap you choose. A log says who answered and what it cost.
- **Play**: 29 games without AI, by voice or touch.
- **See**: it follows your face, recognises your gestures and describes what you show it. The picture stays in the phone unless you ask it to look.
- **Run the house** with Home Assistant. Locks and alarms are blocked.
- **Help**: timers, reminders, shopping list, weather, radio, news.
- **Move**: it nods, sulks, dances, and turns towards the stone you touch.

Your keys, memories and settings stay in the phone.

## What is in the repository

| Folder | Contents |
|---|---|
| [`hardware/`](hardware/README.en.md) | 3D parts: ready-to-print files (3MF, STL) and the program that draws them |
| [`firmware/`](firmware/) | ESP32 firmware |
| `index.html`, [`js/`](js/), `app.js` | the app. Edit `js/`, then `node outils/assembler.mjs` builds `app.js` |
| [`api/`](api/) | Home Assistant and news relays |
| [`android-app/`](android-app/) | the Android shell |
| [`flash/`](flash/) | web page that installs the firmware into the ESP32 |
| [`docs/`](docs/) | the guides, in French and English |
| [`tests/`](tests/), [`outils/`](outils/) | test phrases, build script, Colab notebooks |

Code comments and file names are in French.

## Licence

- **Code**: [MIT](LICENSE).
- **3D parts, guides and pictures**: [CC BY-SA 4.0](hardware/LICENSE.md). You may print, change and share them, even commercially, as long as you credit the project and keep the same licence.
- **Wake-word models, voices and libraries**: each has its own licence, and some **forbid commercial use**. The list is in [CREDITS.md](CREDITS.md).

Provided without warranty. Building with lithium cells and motors is at your own risk. © 2026 SOBRIK
