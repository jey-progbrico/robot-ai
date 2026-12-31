# Belzébuth

🇫🇷 Français · [🇬🇧 English](README.en.md)

**Un démon grognon enfermé dans ton téléphone, et sa prison à imprimer en 3D.** Pose un téléphone Android devant un corps imprimé : tu obtiens un compagnon de bureau qui parle, râle, joue, te regarde et se tourne vers toi. Tout est ouvert : les pièces, le câblage, le programme et l'application.

<p align="center">
  <img src="docs/images/belzebuth-face.jpg" width="45%" alt="Belzébuth vu de face : une stèle à cornes qui porte un téléphone, sur une cage ronde en pierre et barreaux">
  <img src="docs/images/belzebuth-dos.jpg" width="45%" alt="Belzébuth vu de dos, avec son nom gravé sur la stèle">
</p>

*Images 3D du modèle à imprimer.*

> 🔞 **Application pour adultes, en français uniquement** : humour gras, gros mots, aucun mode enfant.

## Essayer tout de suite, sans rien construire

Un téléphone Android suffit : **[installe l'application](https://belzebuth.vercel.app/apk)** ou ouvre **[belzebuth.vercel.app](https://belzebuth.vercel.app)** dans Chrome. Une clé Gemini gratuite lui donne un cerveau, l'assistant de départ explique comment. Le reste est dans [6. L'application](docs/fr/6-application.md).

## Le construire

| Étape | Page |
|---|---|
| 1. Réunir le matériel | [Matériel et visserie](docs/fr/1-materiel.md) |
| 2. Imprimer les pièces | [Impression 3D](docs/fr/2-impression.md) : 16 plateaux, environ 1,5 kg, sans supports |
| 3. Comprendre les fils | [Câblage broche par broche](docs/fr/3-cablage.md) |
| 4. Assembler | [Montage en 32 étapes](docs/fr/4-montage.md) · [notice à imprimer (PDF)](docs/notice-de-montage-fr.pdf) |
| 5. Installer le programme | [Programme du corps](docs/fr/5-programme.md), en un clic depuis le navigateur |
| 6. Installer l'appli et régler | [Application, clés et étalonnage](docs/fr/6-application.md) |
| 7. En cas de souci | [Pannes courantes](docs/fr/7-pannes.md) |

Il faut une imprimante 3D avec un plateau de 256 mm, savoir souder, et être à l'aise avec des accus lithium.

## Ce qui marche, ce qui ne marche pas

| | État sur le prototype |
|---|---|
| Conversation, jeux, visage animé, maison connectée | ✅ marche, même sans le corps |
| Rotation de la tête | ✅ marche |
| 5 pierres-runes : toucher et lumières | ✅ marche, sensibilité à régler pierre par pierre |
| Détection du téléphone posé | ⚠️ câblée et programmée, à régler sur ton exemplaire |
| **Inclinaison motorisée** | ❌ **jamais aboutie** : le cou se bloque avec deux cales imprimées |
| Pièces corrigées après le montage (plancher et plaque haute) | ⚠️ vérifiées à l'ordinateur, pas encore réimprimées |
| Fourche optique | ⚠️ pièce de récupération, [équivalent du commerce](docs/fr/1-materiel.md#pièces-de-récupération) pas essayé |

C'est un prototype unique, pas un produit fini. Tu es le bienvenu pour l'améliorer.

## Ce qu'il sait faire

- **Parler** : il se réveille à « Belzébuth » ou « Belzé », ou d'un appui long sur l'écran.
- **Coûter le moins possible** : d'abord le téléphone seul, puis une IA gratuite (Gemini, Groq, OpenRouter), et une clé payante seulement si tu en mets une, sous le plafond que tu choisis. Un journal dit qui a répondu et combien ça a coûté.
- **Jouer** : 29 jeux sans IA, à la voix ou au toucher.
- **Voir** : il suit ton visage, reconnaît tes gestes et décrit ce que tu lui montres. L'image reste dans le téléphone, sauf si tu lui demandes de regarder.
- **Piloter la maison** avec Home Assistant. Serrures et alarmes sont bloquées.
- **Aider** : minuteurs, rappels, courses, météo, radio, actualités.
- **Bouger** : il hoche, boude, danse, et se tourne vers la pierre que tu touches.

Tes clés, tes souvenirs et tes réglages restent dans le téléphone.

## Ce qu'il y a dans le dépôt

| Dossier | Contenu |
|---|---|
| [`hardware/`](hardware/) | pièces 3D : fichiers prêts à imprimer (3MF, STL) et programme qui les dessine |
| [`firmware/`](firmware/) | programme de l'ESP32 |
| `index.html`, [`js/`](js/), `app.js` | l'application. On modifie `js/`, puis `node outils/assembler.mjs` fabrique `app.js` |
| [`api/`](api/) | relais Home Assistant et actualités |
| [`android-app/`](android-app/) | la coquille Android |
| [`flash/`](flash/) | page d'installation du programme dans l'ESP32 |
| [`docs/`](docs/) | les guides, en français et en anglais |
| [`tests/`](tests/), [`outils/`](outils/) | phrases de test, assemblage, notebooks Colab |

## Licence

- **Code** : [MIT](LICENSE).
- **Pièces 3D, notices et images** : [CC BY-SA 4.0](hardware/LICENSE.md). Tu peux les imprimer, les modifier et les partager, même pour vendre, en citant le projet et en gardant la même licence.
- **Modèles de réveil vocal, voix et bibliothèques** : chacun a sa licence, et certains **interdisent l'usage commercial**. La liste est dans [CREDITS.md](CREDITS.md).

Fourni sans garantie. Un montage avec des accus lithium et des moteurs se fait sous ta responsabilité. © 2026 SOBRIK
