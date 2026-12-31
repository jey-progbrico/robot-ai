# 7. Pannes courantes

🇫🇷 Français · [🇬🇧 English](../en/7-troubleshooting.md) · [Accueil](../../README.md)

Presque tout se voit dans l'appli : **Réglages › Corps › Dépannage › Mesures des capteurs en direct**.

## Le corps

| Ce que tu vois | À faire |
|---|---|
| Rien ne s'allume | Le BMS dort peut-être : relie B− et P− pendant 1 seconde. Vérifie ensuite le sens des accus et les 5,0 V de l'abaisseur |
| « Belze-Corps » n'apparaît pas | Le programme n'est pas installé, ou un autre téléphone est déjà connecté |
| Le moteur couine sans tourner | Monte « Puissance ◀ ▶ ». Vérifie que la couronne et le pignon ne frottent pas sur la plaque |
| Le moteur tourne, pas la tête | Le pignon glisse sur l'arbre : un tour d'adhésif, ou une goutte de colle |
| La tête descend, l'axe s'enfonce | Resserre le collier juste au-dessus de la couronne |
| `f=` ne change pas quand ça tourne | Fourche mal branchée, ou disque hors de la fente |
| Il tourne du mauvais côté | Coche « Inverser la rotation » |
| Il se trompe de rune | Refais « Ici c'est ᛏ ». Si les runes défilent à l'envers, coche « Inverser l'ordre des pierres-runes » |
| Une LED de rune s'allume pour une autre | Deux sorties du 74HC595 sont échangées : voir le tableau des [pierres-runes](3-cablage.md#les-pierres-runes) |
| Les LED de rune sont allumées au repos | Elles sont montées avec le « − » commun : voir `zlInv` dans [3. Câblage](3-cablage.md#les-pierres-runes) |
| `t=` ne baisse pas quand tu touches une pierre | Le fil ne touche plus l'alu. Sinon, monte la sensibilité de cette pierre |
| Les pierres réagissent toutes seules | Baisse la sensibilité, éloigne les fils les uns des autres, puis « Recalibrer les 5 zones » |
| `tcrt=` ne change pas quand tu poses le téléphone | Tourne la vis bleue du capteur. Une coque noire mate renvoie peu : colle un carré de papier blanc en face |
| « Téléphone posé » affiché à l'envers | Coche « Capteur du téléphone inversé » |
| La batterie affichée est fausse | Résistances du pont : 100 kΩ côté accus, 47 kΩ côté masse |
| Le chargeur ne démarre pas | Vérifie qu'il est entre P+ et P− du BMS, et que son voyant s'allume avec un autre câble |

## L'application

| Ce que tu vois | À faire |
|---|---|
| Il n'entend pas son nom | Autorise le micro. Sinon, appui long n'importe où sur l'écran |
| Il répond bêtement ou pas du tout | Réglages › Cerveau et clés : la clé gratuite est-elle là ? L'écran « Dépenses et journal » dit qui a répondu et pourquoi ça a raté |
| Il se répond à lui-même | Coche « Ne pas l'écouter parler » |
| Pas de Bluetooth dans la page | Il faut Chrome (ou l'appli Android). Firefox et iPhone ne savent pas le faire |
| La maison ne répond pas | Le relais n'accepte qu'une adresse Home Assistant publique en `https`. Touche « Tester la connexion » |
| Le téléphone chauffe | Coupe la caméra, ou baisse la luminosité |

## Démonter

La trappe, le plateau, la plaque haute et le couvercle se dévissent sans abîmer le plastique. Pour retirer le tambour, enlève le cristal qui cache le trou de la vis sans tête. La cage est vissée directement dans le plastique : évite de la démonter souvent.
