# Belzé (dépôt robot-ai)

Belzé (Belzébuth) : un démon grognon enfermé dans tes appareils. Compagnon de bureau open source français.

Un smartphone posé devant un corps imprimé en 3D devient un compagnon de bureau grognon : un gros œil de dessin animé à l'écran, conversation à la voix, maison connectée, caméra. Tout tient dans une page web ouverte dans Chrome sur Android.

## Ce qu'il sait faire

- **Conversation à la voix**, réveil par « Belzébuth » ou « Belzé », ou appui long sur l'œil.
- **Moteur en cascade, le moins cher d'abord** :
  1. le téléphone seul, sans IA (heure, date, minuteur, météo, commandes simples de la maison, salutations) : gratuit et instantané ;
  2. une IA gratuite (clé Gemini d'un projet sans facturation, puis Groq en secours) ;
  3. une clé Gemini payante en dernier recours, sous un plafond mensuel choisi.
- **Voix et personnages** : trois démons partagent la prison. Mode direct (Gemini Live) : Belzébuth, voix Algenib ou Gacrux. Jeux et phrases spontanées en mode direct : Fourchu, voix Gemini TTS dirigée et gardée dans le téléphone. Mode éco : le vieux Moisi, voix Piper calculée sur le téléphone (Pierre ou Siwis en grave), gratuite et hors ligne.
- **Transparence** : écran Dépenses (jour, mois, plafond) et journal de chaque échange (qui a répondu, temps, coût), copiable en un appui.
- **Maison** : Home Assistant (lumières, prises, volets, chauffage, médias, capteurs). Serrures et alarme bloquées.
- **Écran** : un œil unique (iris et peau aux couleurs au choix), cartes (recettes, listes, étapes), météo animée sur 7 jours, minuteur, horloge.
- **Caméra** : suivi du visage sur le téléphone, photo décrite par l'IA.
- **Corps** : commandes Bluetooth (service UART Nordic) vers un ESP32.
- **28 jeux sans IA, avec un menu** : « t'as quoi comme jeux ? » (ou le bouton JEUX) affiche les jeux en icônes (sceaux de démon), l'œil en petit ; on touche une icône ou on dit le nom, en mode éco comme en mode direct. Spécial grognon (le pire ou le pire, ce qui m'énerve, jeu du silence, clash, deux vérités un mensonge, bureau des plaintes), jeux de parole (vrai ou faux, capitales, quiz, proverbes, calcul mental, mot le plus long, jeu du 21, plus ou moins, ni oui ni non, devinettes, Simon), à plusieurs (je n'ai jamais, action ou vérité, patate chaude), et on bouge (pierre-feuille-ciseaux, un deux trois soleil, regard, grimaces, statue, cache-cache, danse, respiration). Tableau d'étoiles par joueur.
- **Quotidien** : rappels à heure fixe, liste de courses (Home Assistant ou téléphone), radio (Radio France), lecture d'un texte montré à la caméra, bonjour du matin avec la météo, anniversaires.
- **Caractère** : un seul personnage, au masculin ou au féminin : toujours grognon, humour gras, un peu poète, bavard, qui réclame ses besoins (énergie, attention, jeux) et sait être touchant. Application pour adultes.
- **Batterie** : dessin plafonné à 2 pixels par point, cadence selon l'activité, lumière baissée quand personne n'est là.
- **Conditions** : avertissement 18+ et « ce que j'engage » au premier lancement, page Conditions complète dans l'Aide.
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
- `manifest.webmanifest`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` : installation comme une app.
- `vercel.json` : en-têtes (caméra, micro, Bluetooth, calcul multi-cœurs).

## Licence

MIT © 2026 SOBRIK

## Corps (ESP32)

- Programme : `firmware/belze-corps/belze-corps.ino` (compilé automatiquement par GitHub à chaque modification). Version 1.1 : mode suivi de ligne (`LIGNE 1`).
- Installation depuis un ordinateur avec Chrome ou Edge : **https://belzebuth.vercel.app/flash/**
- Câblage : `firmware/CABLAGE.md`. Le corps « Veilleur » (tête qui monte et pivote) demandera un nouveau programme.
