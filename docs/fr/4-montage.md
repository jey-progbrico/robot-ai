# 4. Montage

🇫🇷 Français · [🇬🇧 English](../en/4-assembly.md) · [Accueil](../../README.md)

📖 **[Notice à imprimer (PDF, 37 pages)](../notice-de-montage-fr.pdf)** : les mêmes images, avec le catalogue des pièces.

En **orange et jaune**, ce que tu poses maintenant. Les autres couleurs sont déjà en place. Les images sont des dessins 3D : les composants y sont simplifiés.

Avant de commencer : [le matériel](1-materiel.md), [les pièces imprimées](2-impression.md) et [le câblage](3-cablage.md).

## Socle

### 1. Inserts du plancher

![Étape 1](../images/montage-fr/01.jpg)

- 5 inserts en haut des colonnes.
- 4 inserts par dessous, pour la trappe.
- Visse-les bien droit à la clé Allen, jusqu’à affleurer, pas plus bas.

### 2. Contacts des accus et BMS

![Étape 2](../images/montage-fr/02.jpg)

- Lamelles jusqu’au fond, languette en haut. Chaque côté reçoit un + (bombé) et un − (ressort), croisés.
- Un côté : relie les 2 languettes, plus un fil vers BM. L’autre côté : + vers B+, − vers B−.
- Soude vite : les pastilles du BMS se décollent si on chauffe trop.
- Soude 2 fils sur P+ et P−.
- ⚠️ **Pas d’accus maintenant.**

### 3. Plancher dans le socle

![Étape 3](../images/montage-fr/03.jpg)

- Le plancher entre par le haut et se pose sur les 5 pattes.
- Son encoche va à l’arrière, du côté de la prise USB-C.

### 4. Vis et patins

![Étape 4](../images/montage-fr/04.jpg)

- 5 vis Ø3 × 8 à travers les pattes.
- Les patins se collent dans leurs creux.

### 5. Arrière : charge et interrupteur

![Étape 5](../images/montage-fr/05.jpg)

- Soude 2 fils au chargeur (sortie + et −) avant de le poser.
- Prise USB-C au ras de la pierre, puis enjoliveur collé.
- Interrupteur clipsé avec ses 2 fils. Guides en face des 2 LED du chargeur.

## Pierres-runes

### 6. Rune et papier alu (× 5)

![Étape 6](../images/montage-fr/06.jpg)

- Rune par l’arrière, traits dans les trous de la pierre, jusqu’au clic.
- 2 rectangles d’alu, à gauche et à droite. Le milieu reste libre pour la lumière.
- Une touche de colle en bâton les tient.

### 7. Porte-LED, agrafe et LED (× 5)

![Étape 7](../images/montage-fr/07.jpg)

- Fil rigide dénudé sur 3 cm, plié en U de 23 mm : les pattes traversent le porte-LED et se replient devant.
- Enfonce le porte-LED jusqu’au clic : il presse l’agrafe sur l’alu, sans soudure.
- LED enfoncée jusqu’à la rune. Patte longue = +.
- 3 fils de 25 cm : tactile, LED +, LED −.

### 8. Les 5 pierres dans le socle

![Étape 8](../images/montage-fr/08.jpg)

- Ordre en tournant : ᛏ, ᛋ, ᛉ, ᛇ, ᚠ. La ᛏ devant, à l’opposé de la prise USB-C.
- Chaque pierre se clipse depuis l’extérieur.
- Note la rune sur chaque fil.

## Noyau

### 9. Cartes sur le châssis

![Étape 9](../images/montage-fr/09.jpg)

- ESP32 sur ses 4 picots : prise USB en bas, puce côté paroi, broches vers toi.
- L9110S : 1 vis Ø3 × 8. Le reste : colliers dans les fentes.
- 4 inserts en haut, au ras du plastique.

### 10. Plateau

![Étape 10](../images/montage-fr/10.jpg)

- Fais d’abord monter tous les fils du socle par le trou central.
- 5 vis M4 × 12 dans les colonnes. Les têtes affleurent.

### 11. Châssis sur le plateau

![Étape 11](../images/montage-fr/11.jpg)

- Les fils passent aussi dans le trou du châssis.
- 2 picots du plateau le centrent, 2 vis Ø3 × 8 le tiennent.

### 12. Moteur, pignon et fourche

![Étape 12](../images/montage-fr/12.jpg)

- Soude 2 fils au moteur, puis glisse-le dans son fourreau. Un collier ou un point de colle le bloque.
- Pignon dents vers la plaque, à 0,5 mm d’elle. S’il tourne dans le vide : une bande d’adhésif sur l’arbre.
- Fourche sur sa patte, 3 vis M2.

### 13. Axe creux, couronne et disque

![Étape 13](../images/montage-fr/13.jpg)

- Couronne au-dessus de la plaque, disque au-dessous, dans la fente de la fourche. Les méplats s’alignent.
- L’axe dépasse de 67 mm au-dessus de la plaque.
- Collier serré juste au-dessus de la couronne : il empêche l’axe de descendre.
- ⚠️ **Ne perce jamais l’axe : sa paroi fait 1,4 mm.**

### 14. Plaque haute sur le châssis

![Étape 14](../images/montage-fr/14.jpg)

- 4 vis M4 × 12 dans les inserts.
- Tourne l’axe à la main : le disque ne doit rien toucher.

## Électricité

### 15. Les fils dans l’axe creux

![Étape 15](../images/montage-fr/15.jpg)

- 3 fils fins pour le capteur du téléphone : 3V3, GND et D23. Aucune prise ne passe : fils nus, à souder après.
- Laisse une boucle de 10 à 15 cm sous l’axe : le robot tourne de ±170°.
- Seulement si tu motorises l’inclinaison : 4 fils de plus (OB1, OB2, VP, VN).

### 16. Câblage

![Étape 16](../images/montage-fr/16.jpg)

Le détail, broche par broche, est dans [3. Câblage](3-cablage.md). Réponds à une question avant de souder : ton abaisseur sort-il bien 5,0 V ?

### 17. Programme dans l’ESP32

![Étape 17](../images/montage-fr/17.jpg)

- Sur un ordinateur, avec Chrome ou Edge, ouvre **belzebuth.vercel.app/flash**.
- Branche l’ESP32, clique sur « Installer le programme », attends une minute, débranche.
- Fais-le maintenant : la prise sera cachée ensuite. Les mises à jour passeront par le Wi-Fi.
- ⚠️ **Jamais d’USB avec les accus allumés.**

### 18. Accus et trappe

![Étape 18](../images/montage-fr/18.jpg)

- Interrupteur sur ARRÊT. Au testeur : aucun court-circuit entre + et −.
- Bout − contre le ressort, puis bascule le bout +.
- 0 V entre P+ et P− ? Relie B− et P− pendant 1 seconde : le BMS se réveille.
- Trappe et 4 vis M4 × 12.
- ⚠️ **2 accus identiques, chargés pareil.**

### 19. Premier essai, noyau ouvert

![Étape 19](../images/montage-fr/19.jpg)

- Interrupteur sur MARCHE, téléphone : Réglages › Corps › Connecter le corps.
- ◀ et ▶ font tourner l’axe.
- Chaque rune touchée s’allume, et c’est la bonne.
- « Mesures des capteurs » : f= change quand l’axe tourne.
- Batterie entre 6,4 et 8,4 V.
- ⚠️ **Ne referme pas tant que tout ne marche pas.**

## Prison

### 20. Coque noire et barrette de LED

![Étape 20](../images/montage-fr/20.jpg)

- Passe les 3 fils de la barrette dans le petit trou rectangulaire du dessus.
- La coque descend autour du noyau et se pose sur ses 2 picots. Aucun fil pincé.
- Les 2 pieds du diffuseur traversent la barrette et se plantent dans la coque.

### 21. Lanterne

![Étape 21](../images/montage-fr/21.jpg)

- Elle se pose dans la rainure du plateau. Pas de vis : la dalle la bloquera.

### 22. Les 10 panneaux de la cage

![Étape 22](../images/montage-fr/22.jpg)

- Le numéro est dans le nom du fichier : Panneau-cage-0 à 9. Marque chaque panneau dès qu’il est imprimé.
- Les panneaux 2, 3, 6, 7 et 8 ont les trous de l’arbre.
- Chaque tenon entre dans sa douille de la margelle.

### 23. Dalle du dessus

![Étape 23](../images/montage-fr/23.jpg)

- Pose la dalle sur les 10 tenons, sans forcer.
- 10 vis Ø3 × 13, puis un rivet enfoncé sur chaque vis.

### 24. Bas de la cage

![Étape 24](../images/montage-fr/24.jpg)

- Interrupteur sur ARRÊT, robot couché sur un tissu.
- 5 vis entre les pattes, 5 à travers le trou des pattes : tournevis long et fin.

### 25. Arbre, feuilles et rouille (décor)

![Étape 25](../images/montage-fr/25.jpg)

- Facultatif : le robot marche sans.
- Le numéro du fichier est celui du panneau : Arbre-panneau-2, Feuille-20…
- Les bagues se clipsent autour des barreaux.

## Tête

### 26. Tambour sur l’axe

![Étape 26](../images/montage-fr/26.jpg)

- D’abord 3 inserts : 2 en haut, 1 couché dans le moyeu.
- Le plat de l’axe va du côté de la vis.
- Vis sans tête par le trou de la pierre (clé de 2 mm), serrée sur le plat.

### 27. Capteur et disque sur la stèle

![Étape 27](../images/montage-fr/27.jpg)

- Coupe à ras les pattes sous la carte. 3 fils soudés : VCC, GND, DO.
- Les fils repassent sous la carte et sortent au dos du cou.
- Disque acier : seulement pour une coque MagSafe. Tôle de 2 mm seule, ou 1 mm avec la cale.

### 28. Stèle sur le tambour

![Étape 28](../images/montage-fr/28.jpg)

- Enfile d’abord le couvercle sur le cou, par le bas.
- Soude les 3 fils du capteur à ceux de l’axe, isole-les.
- Cou dans le tambour, axe poussé par le côté, un capuchon à chaque bout.

### 29. Couvercle et cales du cou

![Étape 29](../images/montage-fr/29.jpg)

- 2 vis M4 × 12, devant et derrière.
- Penche la stèle en arrière et glisse les 2 cales dans la collerette : le cou est bloqué à 13°.
- Dans l’appli, coche « Bloquer l’inclinaison ».

### 30. Cristaux

![Étape 30](../images/montage-fr/30.jpg)

- Enfonce-les en dernier, le numéro du fichier est celui du bord de la dalle.
- Pour démonter le tambour plus tard, retire celui qui cache la vis.

### 31. Mâchoires

![Étape 31](../images/montage-fr/31.jpg)

- Fente sur la petite barre de la stèle, molette vissée sans serrer.
- Téléphone posé, boutons en haut : approche les mâchoires, laisse ½ mm de jeu, serre à la main.

### 32. Le téléphone, et c’est fini

![Étape 32](../images/montage-fr/32.jpg)

- Le téléphone glisse par le haut, entre les deux bras.
- Installe l’appli : **belzebuth.vercel.app/apk**
- Réglages › Corps › Étalonnage : cherche le repère, puis « C’est la face ».
- Tourne-le face à ᛏ, puis « Ici c’est ᛏ ».
- Dis « Belzébuth ». Il râle ? Tout va bien.

## Et après ?

[L’étalonnage dans l’appli](6-application.md#étalonnage), puis [les pannes courantes](7-pannes.md) si quelque chose ne répond pas.
