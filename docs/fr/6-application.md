# 6. L'application

🇫🇷 Français · [🇬🇧 English](../en/6-app.md) · [Accueil](../../README.md)

C'est elle le cerveau : le visage, la voix, la conversation, la maison. Elle marche aussi **sans le corps**, sur un simple téléphone posé contre un livre.

> **En français uniquement**, et **réservée aux adultes** : humour gras, gros mots, aucun mode enfant.

## Installer

### Sur Android (conseillé)

1. Ouvre **https://belzebuth.vercel.app/apk** sur le téléphone et touche le fichier `Belze.apk` téléchargé.
2. Accepte l'installation. Android prévient que l'appli ne vient pas du Play Store : c'est normal.
3. Ouvre Belzé, autorise le micro et la caméra, puis suis l'assistant de départ.

### Dans le navigateur

Ouvre **https://belzebuth.vercel.app** dans Chrome, sur Android ou sur ordinateur. Le Bluetooth du corps ne marche ni avec Firefox ni sur iPhone.

## Les clés

| Clé | Obligatoire ? | Où la créer |
|---|---|---|
| Gemini, gratuite | conseillée | [Google AI Studio](https://aistudio.google.com/apikey), dans un projet **sans facturation** |
| Groq, gratuite | non, elle prend le relais | [console.groq.com](https://console.groq.com/keys) |
| OpenRouter, gratuite | non | [openrouter.ai](https://openrouter.ai/keys) |
| Gemini, payante | non, en dernier recours seulement | même endroit, avec un **plafond mensuel** à régler dans l'appli |
| Home Assistant | seulement pour la maison | ton profil Home Assistant › Sécurité › Jetons d'accès longue durée |

Les clés se collent dans Réglages › Cerveau et clés, et Réglages › Maison. **Elles restent dans le téléphone.** Il n'y a aucune clé dans ce dépôt, et il ne faut jamais y mettre les tiennes.

Tu préfères un fichier ? [`docs/reglages.exemple.json`](../reglages.exemple.json) contient tous les champs, vides. Remplis-en une **copie en dehors du dépôt**, puis charge-la avec Réglages › Moi et souvenirs › Restaurer une sauvegarde complète.

Sans aucune clé, il donne l'heure et la météo, lance un minuteur, joue et pilote la maison.

## Relier le corps

1. Allume le robot, attends 2 secondes sans le toucher.
2. Réglages › Corps › **Connecter le corps**, puis choisis `Belze-Corps`.
3. Pas encore de robot ? Coche « Corps virtuel » : les commandes s'affichent à l'écran.

## Étalonnage

Une seule fois, après le montage, dans Réglages › Corps :

1. Si tu as posé les cales du cou, coche **« Bloquer l'inclinaison »**.
2. Appuie sur ◀. S'il tourne vers ta droite quand tu es en face de lui, coche « Inverser la rotation ».
3. **« Trouver le repère de rotation »** : il tourne doucement jusqu'à la grande fente du disque.
4. Tourne-le vers toi avec ◀ et ▶, puis touche **« C'est la face »**.
5. Tourne-le face à la rune ᛏ, puis touche **« Ici c'est ᛏ »**. Essaie les 5 boutons de couleur.
6. Touche chaque pierre. Une pierre répond mal ? Règle sa sensibilité.
7. Pose et retire le téléphone : « Téléphone » doit changer. Sinon, tourne la vis bleue du capteur.

Saute les étapes qui parlent d'inclinaison si le cou est calé.

## La maison

Il faut une adresse Home Assistant en `https`, joignable depuis Internet, et un jeton. Il pilote lumières, prises, volets, chauffage, médias, scènes et capteurs. **Serrures et alarmes sont bloquées.** Si ton Home Assistant refuse la page, la demande passe par le relais du site (`api/ha.js`) avec ton jeton, sans rien enregistrer.

## Héberger ta propre copie

Tu n'en as pas besoin pour t'en servir. Fais-le si tu veux modifier l'appli ou ne dépendre de personne.

1. Fais un *fork* du dépôt sur GitHub.
2. Sur [Vercel](https://vercel.com), importe ce fork, sans réglage particulier. Chaque modification de `main` part alors en ligne.
3. Modifie les fichiers de `js/`, jamais `app.js`, puis assemble : `node outils/assembler.mjs`.
4. Remplace l'adresse `belzebuth.vercel.app` et le nom du dépôt par les tiens :

| Fichier | Quoi |
|---|---|
| `firmware/belze-corps/corps.cpp` | `URL_MAJ` et les adresses autorisées juste en dessous (mise à jour par Wi-Fi) |
| `js/12-corps.js` | le test sur `belzebuth.vercel.app` (mise à jour par Wi-Fi) |
| `js/00-appli.js` | `APK_REPO` |
| `vercel.json` | la redirection `/apk` |
| `android-app/capacitor.config.json` et `android-app/www/` | l'adresse chargée par l'appli Android |
| `.github/workflows/firmware.yml` | le nom et l'e-mail de l'enregistrement automatique |

### Ta propre application Android

GitHub la fabrique tout seul (`.github/workflows/android.yml`, Java 21 et Node 24). Sans clé de signature, tu obtiens une version d'essai dans l'onglet *Actions*. Pour publier une version qui se met à jour :

```bash
keytool -genkeypair -alias belze -keyalg RSA -keysize 4096 -validity 10000 -storetype PKCS12 -keystore belze.jks
base64 -w0 belze.jks
```

Dans ton fork, Settings › Secrets and variables › Actions, crée `BELZE_KEYSTORE` (le texte affiché par `base64`) et `BELZE_KEYSTORE_PASS` (ton mot de passe). Garde `belze.jks` **en dehors du dépôt** et sauvegarde-le : sans lui, plus de mise à jour possible. Change aussi l'identifiant `fr.sobrik.belze` si tu distribues ta version.

## Tests

```bash
node outils/assembler.mjs --check
pip install playwright && python -m playwright install chromium
python tests/voix.py
```
