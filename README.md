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

### Sur Android : l'application (conseillé)

**📲 [Télécharger Belzé pour Android](https://belzebuth.vercel.app/apk)** (lien court à partager : `belzebuth.vercel.app/apk`)

1. Ouvre le lien sur le téléphone, puis touche le fichier `Belze.apk` téléchargé.
2. Android demande d'autoriser Chrome à installer des applications : accepte (une seule fois). Play Protect peut afficher un avertissement : l'appli n'est pas sur le Play Store, c'est normal.
3. Ouvre Belzé, accepte le micro et la caméra, puis suis l'assistant (une clé Gemini gratuite suffit, le lien pour la créer est dans l'appli).

Les mises à jour se font toutes seules : le code de Belzé se recharge depuis le site, et Réglages › Mettre à jour propose la nouvelle version de l'appli quand il y en a une. Pas besoin de désinstaller.

### Sans installer : dans le navigateur

Ouvre **https://belzebuth.vercel.app** dans Chrome (Android ou ordinateur), puis « Ajouter à l'écran d'accueil » si tu veux.

### Ensuite

- Les clés (Gemini gratuite, Groq si tu veux) se collent dans l'assistant de départ ou dans Réglages › Cerveau et clés.
- Pour la maison : l'adresse de ton Home Assistant (ou d'un relais) et un jeton d'accès longue durée.

Les clés, le jeton et la mémoire restent **uniquement sur le téléphone**. Rien n'est envoyé ailleurs qu'aux services choisis (détail dans l'appli : Aide › Voir toutes les conditions). Application réservée aux adultes.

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

- Corps actuel : **la prison** (V8, socle de table) : rotation sur elle-même (N20 + disque à fenêtres), sceau qui s'incline (moteur à vis sans fin avec codeur), 5 zones tactiles, téléphone posé détecté, barrette de 8 LED, ambiance rouge et bleue, petites LED par 74HC595.
- Programme : `firmware/belze-corps/corps.cpp` (version dans `version.h`), compilé automatiquement par GitHub à chaque modification ; le suivi de la rotation (`pan.h`) est testé sur ordinateur (`firmware/tests/test_pan.cpp`).
- Première installation depuis un ordinateur avec Chrome ou Edge : **https://belzebuth.vercel.app/flash/**
- Mises à jour suivantes **par le Wi-Fi** : Réglages › Corps › « Mettre à jour le corps » (le site publie `flash/ota.json` avec la version et l'empreinte MD5 ; le corps télécharge `flash/belze-corps-ota.bin` et vérifie l'empreinte).
- Câblage : `firmware/CABLAGE.md`.
