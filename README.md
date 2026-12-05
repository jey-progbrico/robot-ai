# Belzé (dépôt robot-ai)

Belzé (Belzébuth) : un démon grognon enfermé dans tes appareils. Compagnon de bureau open source français.

Un smartphone posé devant un corps imprimé en 3D devient un compagnon de bureau grognon : un gros œil de dessin animé à l'écran, conversation à la voix, maison connectée, caméra. Tout tient dans une page web ouverte dans Chrome sur Android.

## Ce qu'il sait faire

- **Conversation à la voix**, réveil par « Belzébuth » ou « Belzé », ou appui long sur l'œil.
- **Moteur en cascade, le moins cher d'abord** :
  1. le téléphone seul, sans IA (heure, date, minuteur, météo, commandes simples de la maison, salutations) : gratuit et instantané ;
  2. une IA gratuite (clé Gemini d'un projet sans facturation, puis Groq en secours) ;
  3. une clé Gemini payante en dernier recours, sous un plafond mensuel choisi.
- **Voix** : une voix d'homme ou une voix de femme, calculée sur le téléphone (Piper), gratuite et hors ligne ; effet naturel, grave, très grave ou protocolaire.
- **Transparence** : écran Dépenses (jour, mois, plafond) et journal de chaque échange (qui a répondu, temps, coût), copiable en un appui.
- **Maison** : Home Assistant (lumières, prises, volets, chauffage, médias, capteurs). Serrures et alarme bloquées.
- **Écran** : un œil unique (iris et peau aux couleurs au choix), cartes (recettes, listes, étapes), météo animée sur 7 jours, minuteur, horloge.
- **Caméra** : suivi du visage sur le téléphone, photo décrite par l'IA.
- **Corps** : commandes Bluetooth (service UART Nordic) vers un ESP32.
- **Jeux sans IA** : pierre-feuille-ciseaux à la main, un deux trois soleil, concours de regard et de grimaces, Simon, patate chaude, plus ou moins, ni oui ni non, devinettes, quiz, cache-cache, danse sur la musique, avec un tableau d'étoiles par joueur.
- **Quotidien** : rappels à heure fixe, liste de courses (Home Assistant ou téléphone), radio (Radio France), lecture d'un texte montré à la caméra, bonjour du matin avec la météo, anniversaires.
- **Caractère** : un seul personnage, au masculin ou au féminin : toujours grognon, humour gras, un peu poète, bavard, qui réclame ses besoins (énergie, attention, jeux) et sait être touchant. Application pour adultes.
- **Options** : oreille Whisper (Groq, gratuit) et petit cerveau local dans le téléphone (WebGPU, expérimental).

## Installation

1. Ouvre l'adresse de l'app dans Chrome sur Android, puis « Ajouter à l'écran d'accueil ».
2. Dans les réglages (roue dentée), crée et colle ta clé Gemini gratuite (lien direct dans l'app), et si tu veux une clé Groq.
3. Pour la maison : l'adresse de ton Home Assistant (ou d'un relais) et un jeton d'accès longue durée.

Les clés, le jeton et la mémoire restent **uniquement sur le téléphone** (stockage du navigateur). Rien n'est envoyé ailleurs qu'aux services choisis.

## Fichiers

- `index.html` : la page (HTML et CSS).
- `js/` : le code, rangé par thème ; `app.js` : ces morceaux assemblés (`node outils/assembler.mjs`).
- `api/` : relais Home Assistant et actualités ; `tests/` : phrases types vérifiées à chaque modification.
- `sw.js` : garde l'app sur le téléphone pour démarrer vite et marcher sans Internet.
- `manifest.webmanifest`, `sw.js`, `icon.svg`, `icon-192.png` : installation comme une app.
- `vercel.json` : en-têtes (caméra, micro, Bluetooth, calcul multi-cœurs).

## Licence

MIT © 2026 SOBRIK

## Corps à chenilles (ESP32)

- Programme : `firmware/louis-corps/louis-corps.ino` (compilé automatiquement par GitHub à chaque modification). Version 1.1 : mode suivi de ligne (`LIGNE 1`).
- Installation depuis un ordinateur avec Chrome ou Edge : **https://louis-robot.vercel.app/flash/**
- Câblage et étalonnage : `firmware/CABLAGE.md`
