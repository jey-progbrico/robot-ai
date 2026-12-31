# -*- coding: utf-8 -*-
"""Pages docs/fr/4-montage.md et docs/en/4-assembly.md : les images de la notice et leurs consignes en texte."""
import os, re
from textes import E, PH
D = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../docs'))
md = lambda t: re.sub(r'</?b>', '**', t)
for i, (l, f) in enumerate((('fr', 'fr/4-montage.md'), ('en', 'en/4-assembly.md'))):
    T = lambda a, b: (a, b)[i]
    s = [T('# 4. Montage', '# 4. Assembly'), '', T('🇫🇷 Français · [🇬🇧 English](../en/4-assembly.md) · [Accueil](../../README.md)', '[🇫🇷 Français](../fr/4-montage.md) · 🇬🇧 English · [Home](../../README.en.md)'), '',
         T('📖 **[Notice à imprimer (PDF, 37 pages)](../notice-de-montage-fr.pdf)** : les mêmes images, avec le catalogue des pièces.', '📖 **[Printable guide (PDF, 37 pages)](../assembly-guide-en.pdf)**: the same pictures, plus the parts catalogue.'), '',
         T('En **orange et jaune**, ce que tu poses maintenant. Les autres couleurs sont déjà en place. Les images sont des dessins 3D : les composants y sont simplifiés.', 'In **orange and yellow**, what you fit now. Other colours are already in place. The pictures are 3D drawings with simplified components.'), '',
         T('Avant de commencer : [le matériel](1-materiel.md), [les pièces imprimées](2-impression.md) et [le câblage](3-cablage.md).', 'Before you start: [the parts](1-parts.md), [the printed parts](2-printing.md) and [the wiring](3-wiring.md).'), '']
    k = -1
    for n, e in enumerate(E, 1):
        if e['ph'] != k: k = e['ph']; s += [f'## {PH[k][0][i]}', '']
        s += [f'### {n}. {e["t"][i]}' + (f' (× {e["n"]})' if 'n' in e else ''), '', f'![{T("Étape", "Step")} {n}](../images/montage-{l}/{n:02d}.jpg)', '']
        if e['v'] == 'schema': s += [T('Le détail, broche par broche, est dans [3. Câblage](3-cablage.md). Réponds à une question avant de souder : ton abaisseur sort-il bien 5,0 V ?', 'The pin-by-pin details are in [3. Wiring](3-wiring.md). Answer one question before soldering: does your step-down really output 5.0 V?'), '']
        s += [f'- {md(x[i])}' for x in e['x']] + ([f'- ⚠️ **{e["w"][i]}**'] if 'w' in e else []) + ([''] if e['x'] else [])
    s += [T('## Et après ?', '## What next?'), '', T('[L’étalonnage dans l’appli](6-application.md#étalonnage), puis [les pannes courantes](7-pannes.md) si quelque chose ne répond pas.', '[Calibration in the app](6-app.md#calibration), then [troubleshooting](7-troubleshooting.md) if something does not respond.'), '']
    open(os.path.join(D, f), 'w', encoding='utf-8', newline='\n').write('\n'.join(s))
