# robot-ai

Interface du robot de bureau open source français.

Un smartphone posé sur un petit corps à roues imprimé en 3D devient un droïde de bureau : yeux animés à l'écran, conversation à la voix, maison connectée, caméra, déplacements. Tout tient dans une page web ouverte dans Chrome sur Android.

## Ce qu'il sait faire

- **Conversation à la voix**, réveil par son prénom ou appui long sur le visage.
- **Moteur en cascade, le moins cher d'abord** :
  1. le téléphone seul, sans IA (heure, date, minuteur, météo, commandes simples de la maison, salutations) : gratuit et instantané ;
  2. une IA gratuite (clé Gemini d'un projet sans facturation, puis Groq en secours) ;
  3. une clé Gemini payante en dernier recours, sous un plafond mensuel choisi.
- **Voix de droïde** : voix française calculée sur le téléphone (Piper : Tom, Siwis, UPMC), gratuite et hors ligne, passée dans un effet droïde réglable (Protocolaire, Petit droïde, Unité lourde, Rétro 8 bits, Talkie), avec un langage de bips.
- **Transparence** : écran Dépenses (jour, mois, plafond) et journal de chaque échange (qui a répondu, temps, coût), copiable en un appui.
- **Maison** : Home Assistant (lumières, prises, volets, chauffage, médias, capteurs). Serrures et alarme bloquées.
- **Écran** : cartes (recettes, listes, étapes), météo animée sur 7 jours, minuteur, horloge.
- **Caméra** : suivi du visage sur le téléphone, photo décrite par l'IA.
- **Corps** : commandes Bluetooth (service UART Nordic) vers un ESP32.
- **Jeux sans IA** : pierre-feuille-ciseaux à la main, un deux trois soleil, concours de regard et de grimaces, Simon, patate chaude, plus ou moins, ni oui ni non, devinettes, quiz, tables de multiplication, anglais, cache-cache, danse sur la musique, avec un tableau d'étoiles par joueur.
- **Quotidien** : rappels à heure fixe, liste de courses (Home Assistant ou téléphone), radio (Radio France), lecture d'un texte montré à la caméra, journal de famille, veilleuse, brossage des dents, bonjour du matin avec conseil météo, fêtes et anniversaires.
- **Caractère** : cinq personnalités, niveau de bavardage, besoins (énergie, affection, ennui), mode enfant protégé par un code avec heure du coucher.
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
