# Règles pour les agents IA (Claude, Claude Code, Antigravity, Gemini)

## Où vivent les choses
- **Code (source unique)** : ce dépôt GitHub `jey-progbrico/robot-ai`, branche `main`.
- **Copie locale sur les PC de Jérémy** : `D:\Doc Projets Pro\CODE SOURCE\robot-ai`.
- **Trinité du projet** (Google Drive, second cerveau) : `02 - Second cerveau/08_BELZE/` → `BELZE_VISION.md` (cap, protégé), `BELZE_SPECS.md` (état présent), `BELZE_LOG.md` (journal daté). Anciennes versions : `08_BELZE/99 - Archives/`, sous le nom « NOM vN (archive).md ».
- **Règles globales** : `02 - Second cerveau/00_GLOBAL_SYSTEM.md` (prioritaires sur ce fichier).

## Démarrage automatique (sans rien demander à Jérémy)
1. Si `D:\Doc Projets Pro\CODE SOURCE\robot-ai` n'existe pas : `git clone https://github.com/jey-progbrico/robot-ai` dans `D:\Doc Projets Pro\CODE SOURCE`.
2. Sinon : `git pull` sur `main`, puis `git status` ; s'il reste du travail local non poussé, prévenir Jérémy en une phrase avant d'agir.
3. Lire les 15 dernières entrées de `BELZE_LOG.md` ; `BELZE_SPECS.md` avant de toucher au moteur, aux clés, à Home Assistant ou au stockage.

## Fin de chantier
- Tester (au minimum : la page s'ouvre sans erreur dans la console, réglages et réveil fonctionnent).
- Commit + push sur `main` selon la règle globale (proposer le push à Jérémy en une ligne quand on travaille en local). **Chaque push sur `main` part directement en production** sur `belzebuth.vercel.app` (et l’ancienne adresse `belzebuth.vercel.app`) (Vercel, projet `louis-robot`).
- Messages de commit en français, **sans ligne « Co-Authored-By »** (elle bloque les déploiements Vercel gratuits).
- Ajouter une ligne courte et factuelle en haut de `BELZE_LOG.md` ; mettre à jour `BELZE_SPECS.md` seulement si l'architecture, les fichiers, le stockage ou une règle change.

## Règles du projet
- Aucune clé, aucun jeton, aucune adresse privée (Home Assistant…) dans le code : tout reste sur le téléphone (`localStorage`). Le dépôt est **public**.
- Le moins cher d'abord : téléphone sans IA → IA gratuite → IA payante sous plafond. Toute nouvelle fonction doit afficher son coût dans le journal.
- Serrures et alarme interdites ; aucune commande d'appareil sans demande claire.
- Pendant une conversation, rien ne s'affiche en texte (seuls les yeux réagissent) ; la transparence passe par le journal et l'écran Dépenses.
- La page est `index.html` (HTML et CSS) ; le code est rangé par thème dans `js/01-…` à `js/14-…` (15 morceaux, dont `08-jeux2-menu.js`). On modifie `js/`, puis `node outils/assembler.mjs` régénère `app.js` (le fichier réellement chargé). GitHub refuse un `app.js` pas à jour.
- Application Android : `android-app/` (Capacitor). Elle charge le site : un changement de `js/` ou `index.html` y arrive sans nouvelle APK. Ne toucher à `android-app/` que pour le natif (chaque push dessus fabrique et publie une nouvelle APK). Dans la page, tester `NATIVE` avant d'utiliser une fonction propre à Chrome.
- Avant chaque push : `python tests/voix.py` (phrases types : téléphone, jeu ou IA). Ajouter une phrase dans `tests/phrases.json` pour chaque nouvelle commande vocale.
