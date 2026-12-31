# 6. The app

[🇫🇷 Français](../fr/6-application.md) · 🇬🇧 English · [Home](../../README.en.md)

This is the brain: the face, the voice, the conversation, the smart home. It also works **without the body**, on a phone leaning against a book.

> **French only**, and **for adults**: crude humour, swearing, no child mode. The menus and the voice are in French; this page gives the French label with its meaning.

## Install

### On Android (recommended)

1. Open **https://belzebuth.vercel.app/apk** on the phone and tap the downloaded `Belze.apk` file.
2. Accept the installation. Android warns that the app does not come from the Play Store: this is normal.
3. Open Belzé, allow the microphone and camera, then follow the setup assistant.

### In the browser

Open **https://belzebuth.vercel.app** in Chrome, on Android or on a computer. The body's Bluetooth link does not work with Firefox or on iPhone.

## Keys

| Key | Required? | Where to create it |
|---|---|---|
| Gemini, free | recommended | [Google AI Studio](https://aistudio.google.com/apikey), in a project **without billing** |
| Groq, free | no, it takes over when needed | [console.groq.com](https://console.groq.com/keys) |
| OpenRouter, free | no | [openrouter.ai](https://openrouter.ai/keys) |
| Gemini, paid | no, last resort only | same place, with a **monthly cap** set in the app |
| Home Assistant | only for the smart home | your Home Assistant profile › Security › Long-lived access tokens |

Paste the keys in Réglages › Cerveau et clés (Settings › Brain and keys) and Réglages › Maison (Settings › Home). **They stay in the phone.** There is no key in this repository, and you should never put yours here.

Prefer a file? [`docs/reglages.exemple.json`](../reglages.exemple.json) holds every field, empty. Fill in a **copy outside the repository**, then load it with Réglages › Moi et souvenirs › Restaurer une sauvegarde complète (restore a full backup).

Without any key it tells the time and weather, runs a timer, plays games and drives the smart home.

## Connect the body

1. Switch the robot on and wait 2 seconds without touching it.
2. Réglages › Corps › **Connecter le corps** (connect the body), then choose `Belze-Corps`.
3. No robot yet? Tick “Corps virtuel” (virtual body): commands are shown on screen.

## Calibration

Once only, after assembly, in Réglages › Corps:

1. If you fitted the neck wedges, tick **“Bloquer l'inclinaison”** (lock tilt).
2. Press ◀. If it turns to your right when you are facing it, tick “Inverser la rotation” (invert rotation).
3. **“Trouver le repère de rotation”** (find the rotation mark): it turns slowly until the wide slot in the disc.
4. Turn it towards you with ◀ and ▶, then tap **“C'est la face”** (this is the front).
5. Turn it to face the ᛏ rune, then tap **“Ici c'est ᛏ”** (this is ᛏ). Try the 5 coloured buttons.
6. Touch each stone. One responds badly? Adjust its sensitivity.
7. Place and remove the phone: “Téléphone” should change. If not, turn the blue screw on the sensor.

Skip the steps about tilt if the neck is wedged.

## Smart home

You need an `https` Home Assistant address reachable from the Internet, and a token. It controls lights, plugs, covers, heating, media, scenes and sensors. **Locks and alarms are blocked.** If your Home Assistant refuses the page, the request goes through the site's relay (`api/ha.js`) with your token, without storing anything.

## Host your own copy

You do not need this to use it. Do it if you want to change the app or depend on nobody.

1. Fork the repository on GitHub.
2. On [Vercel](https://vercel.com), import that fork, with no special settings. Every change to `main` then goes live.
3. Edit the files in `js/`, never `app.js`, then assemble: `node outils/assembler.mjs`.
4. Replace the address `belzebuth.vercel.app` and the repository name with yours:

| File | What |
|---|---|
| `firmware/belze-corps/corps.cpp` | `URL_MAJ` and the allowed addresses just below (Wi-Fi update) |
| `js/12-corps.js` | the test on `belzebuth.vercel.app` (Wi-Fi update) |
| `js/00-appli.js` | `APK_REPO` |
| `vercel.json` | the `/apk` redirect |
| `android-app/capacitor.config.json` and `android-app/www/` | the address loaded by the Android app |
| `.github/workflows/firmware.yml` | the name and e-mail used by the automatic commit |

### Your own Android app

GitHub builds it for you (`.github/workflows/android.yml`, Java 21 and Node 24). Without a signing key you get a test version in the *Actions* tab. To publish a version that can update itself:

```bash
keytool -genkeypair -alias belze -keyalg RSA -keysize 4096 -validity 10000 -storetype PKCS12 -keystore belze.jks
base64 -w0 belze.jks
```

In your fork, Settings › Secrets and variables › Actions, create `BELZE_KEYSTORE` (the text printed by `base64`) and `BELZE_KEYSTORE_PASS` (your password). Keep `belze.jks` **outside the repository** and back it up: without it, updates are no longer possible. Also change the `fr.sobrik.belze` identifier if you distribute your version.

## Tests

```bash
node outils/assembler.mjs --check
pip install playwright && python -m playwright install chromium
python tests/voix.py
```
