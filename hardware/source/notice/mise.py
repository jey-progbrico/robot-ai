# -*- coding: utf-8 -*-
"""Notice illustrée, étape 3 : images + textes -> HTML -> PDF, en français et en anglais, et une image par page pour la version en ligne.
   python mise.py [fr] [en]   (Chrome requis, pip install pillow pymupdf)"""
import json, os, re, tempfile, html, sys, math, subprocess, io, shutil
from collections import Counter
from textes import E, PH
import etapes, schema
from trait import trait
from PIL import Image
ICI = os.path.dirname(os.path.abspath(__file__)); os.chdir(ICI); os.makedirs('img', exist_ok=True)
DOCS = os.path.abspath(os.path.join(ICI, '../../../docs')); CHROME = os.environ.get('CHROME') or shutil.which('chrome') or shutil.which('google-chrome') or shutil.which('chromium') or r'C:\Program Files\Google\Chrome\Application\chrome.exe'
CAT = {c[0]: c for c in etapes.CAT}; EL = {k: (f, e) for k, _, f, e in etapes.ELEC}; EL['m2'] = ('Micro-vis M2 × 6', 'M2 × 6 micro screw'); EL['fil'] = ('Fil fin, 40 cm', 'Thin wire, 40 cm')
NB = Counter()
for e in E:
    for p, q in e['p']: NB[p] += q * e.get('n', 1)
ko = [(c[0], c[2], c[4], NB[c[0]]) for c in etapes.CAT if NB[c[0]] != c[4]]; print('quantités catalogue = étapes :', 'OK' if not ko else ko)
def img(n, q=86):
    if not os.path.exists(f'out/{n}_no.png'): return None
    d = f'img/{n}.jpg'
    if not os.path.exists(d) or os.path.getmtime(d) < max(os.path.getmtime(f'out/{n}_no.png'), os.path.getmtime('trait.py')): trait(f'out/{n}').save(d, quality=q)
    return d
def fleche(a, b, k=1.):
    L = math.dist(a, b) or 1; ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L; w, h, t = 8 * k, 20 * k, min(30 * k, L * .55); mx, my = b[0] - ux * t, b[1] - uy * t; nx, ny = -uy, ux
    P = [(a[0] + nx * w, a[1] + ny * w), (mx + nx * w, my + ny * w), (mx + nx * h, my + ny * h), b, (mx - nx * h, my - ny * h), (mx - nx * w, my - ny * w), (a[0] - nx * w, a[1] - ny * w)]
    return '<polygon points="' + ' '.join(f'{x:.1f},{y:.1f}' for x, y in P) + f'" fill="#1d6fd8" stroke="#fff" stroke-width="{4 * k}" stroke-linejoin="round" paint-order="stroke"/>'
def svg(n, fl, et, k=1., cote=None):
    J = json.load(open(f'out/{n}.json')); w, h = etapes.VUES[n].get('px', (1500, 1100)); s = []
    for a, t, dx, dy in et:
        x, y = J[a]; X, Y = x + dx, y + dy
        if dx or dy: s.append(f'<line x1="{x:.0f}" y1="{y:.0f}" x2="{X:.0f}" y2="{Y:.0f}" stroke="#fff" stroke-width="{7 * k}"/><line x1="{x:.0f}" y1="{y:.0f}" x2="{X:.0f}" y2="{Y:.0f}" stroke="#111" stroke-width="{2.6 * k}"/><circle cx="{x:.0f}" cy="{y:.0f}" r="{5.5 * k}" fill="#111" stroke="#fff" stroke-width="{2 * k}"/>')
    if cote:
        (x, y0), (_, y1) = J[cote[0]], J[cote[1]]; s.append(f'<path d="M{x} {y0}V{y1}M{x - 16 * k} {y0}h{32 * k}M{x - 16 * k} {y1}h{32 * k}" stroke="#1d6fd8" stroke-width="{5 * k}" fill="none"/>')
    for a, b in fl: s.append(fleche(J[a], J[b], k))
    for a, t, dx, dy in et:
        x, y = J[a]; X, Y = x + dx, y + dy
        if len(t) == 1:
            if t == '●': s.append(f'<circle cx="{X:.0f}" cy="{Y:.0f}" r="{15 * k}" fill="#f58a1f" stroke="#111" stroke-width="{3 * k}"/>'); continue
            f = {'+': '#d62626', '−': '#222'}.get(t); s.append(f'<circle cx="{X:.0f}" cy="{Y:.0f}" r="{27 * k}" fill="{f or "#fff"}" stroke="#111" stroke-width="{3.4 * k}"/><text x="{X:.0f}" y="{Y + 11 * k:.0f}" font-size="{33 * k}" font-weight="800" text-anchor="middle" fill="{"#fff" if f else "#111"}">{t}</text>')
        else:
            W = (len(t) * 14.2 + 30) * k; X = min(max(X, W / 2 + 4), w - W / 2 - 4); s.append(f'<rect x="{X - W / 2:.0f}" y="{Y - 22 * k:.0f}" width="{W:.0f}" height="{44 * k}" rx="{8 * k}" fill="#fff" stroke="#111" stroke-width="{2.6 * k}"/><text x="{X:.0f}" y="{Y + 9 * k:.0f}" font-size="{27 * k}" font-weight="600" text-anchor="middle">{html.escape(t)}</text>')
    return f'<svg viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg">' + ''.join(s) + '</svg>'
CSS = open('notice.css', encoding='utf-8').read()

def nbsp(t):
    """espaces insécables devant : ; ? ! » et après « (texte seul, pas les balises)"""
    return ''.join(x if x.startswith('<') else re.sub(r' ([:;?!»])', '\u00a0\\1', x).replace('« ', '«\u00a0') for x in re.split(r'(<[^>]*>)', t))

def notice(lang):
    i = ('fr', 'en').index(lang); T = lambda fr, en: (fr, en)[i]; manque = []
    def im(n):
        d = img(n)
        if not d: manque.append(n)
        return d or ''
    def vig(p, q):
        if isinstance(p, int): return f'<div class="pc"><i>{p}</i><img src="{im(f"p{p:02d}")}"><b>×{q}</b><span>{CAT[p][2 + i]}</span></div>'
        g = f'<img src="{im("c_" + p)}">' if p in {k for k, *_ in etapes.ELEC} else '<div class="vide">' + ('⌇' if p == 'fil' else '⟊') + '</div>'
        return f'<div class="pc">{g}<b>×{q}</b><span>{EL[p][i]}</span></div>'
    P = []
    for n, e in enumerate(E, 1):
        ph, co = PH[e['ph']]; pied = f'<footer><div class="bar">' + ''.join(f'<u style="background:{PH[x["ph"]][1] if k <= n else "#dfe3e8"}"></u>' for k, x in enumerate(E, 1)) + f'</div><span>Belzébuth V8 · {T(f"étape {n} sur {len(E)}", f"step {n} of {len(E)}")}</span></footer>'
        tete = f'<div class="num" style="background:{co}">{n}</div><header><h2>{e["t"][i]}</h2><span class="ph" style="color:{co}">{ph[i]}</span></header>'
        if e['v'] == 'schema': P.append(f'<section class="page" id="e{n}">{tete}<div class="schema">{schema.dessin(lang, False)}</div>{pied}</section>'); continue
        pcs = ''.join(vig(*x) for x in e['p']) + ''.join(f'<div class="pc ss"><img src="{im(k)}"><b>×{q}</b><span>{t[i]}</span></div>' for k, q, t in e.get('ss', [])); np_ = len(e['p']) + len(e.get('ss', []))
        box = f'<div class="box"><h3>{T("À prendre", "You need")}</h3><div class="pcs n{min(np_, 5)}">{pcs}</div></div>' if pcs else ''
        fois = f'<div class="fois">{T("À faire", "Do this")} <b>{e["n"]} {T("fois", "times")}</b></div>' if 'n' in e else ''; ret = f'<div class="ret">↻ {e["ret"][i].capitalize()}</div>' if 'ret' in e else ''
        w = f'<div class="att">⚠ {e["w"][i]}</div>' if 'w' in e else ''; li = ''.join(f'<li{" class=ck" if e.get("ck") else ""}>{x[i]}</li>' for x in e['x']); ins = ''
        if 'i' in e:
            v = etapes.VUES[e['i']]; ins = f'<figure class="ins {e.get("ic", "")}"><div class="im"><img src="{im(e["i"])}">{svg(e["i"], e.get("ifl", []), e.get("iet_en" if i and "iet_en" in e else "iet", []), v["px"][0] * .0019, e.get("cote"))}</div><figcaption>{e["it"][i]}</figcaption></figure>'
        P.append(f'<section class="page" id="e{n}">{tete}<aside>{box}{fois}{ret}<ul>{li}</ul>{w}</aside><main><div class="im"><img src="{im(e["v"])}">{svg(e["v"], e.get("fl", []), e.get("et_en" if i and "et_en" in e else "et", []))}</div>{ins}</main>{pied}</section>')
    def rg(k): L = [a for a, e in enumerate(E, 1) if e['ph'] == k]; return f'{L[0]}–{L[-1]}'
    som = ''.join(f'<li><span style="background:{c}"></span>{p[i]} <em>{rg(k)}</em></li>' for k, (p, c) in enumerate(PH))
    couv = f'<section class="page couv"><div class="ci"><img src="{im("h_face")}"></div><div class="ct0"><h1>Belzébuth</h1><p class="s">{T("Notice de montage<br>pas à pas", "Step-by-step<br>assembly guide")}<br>{len(E)} {T("étapes", "steps")}</p><ol class="som">{som}</ol></div></section>'
    mode = f'''<section class="page mode"><header><h2>{T("Comment lire cette notice", "How to read this guide")}</h2></header><div class="g">
<div><span class="pastille" style="background:linear-gradient(135deg,#f58a1f 50%,#ffc21a 50%)"></span><p>{T("<b>Orange et jaune</b> : ce que tu poses maintenant.", "<b>Orange and yellow</b>: what you fit now.")}</p></div>
<div><span class="pastille" style="background:linear-gradient(135deg,#a3a09b 50%,#dfeaf0 50%)"></span><p>{T("<b>Les autres couleurs</b> : ce qui est déjà en place.", "<b>Other colours</b>: what is already in place.")}</p></div>
<div><svg viewBox="0 0 120 60" width="30mm">{fleche((8, 30), (112, 30), 1.2)}</svg><p>{T("<b>Flèche bleue</b> : le sens d’entrée de la pièce.", "<b>Blue arrow</b>: which way the part goes in.")}</p></div>
<div><svg viewBox="0 0 120 60" width="30mm"><circle cx="60" cy="30" r="25" fill="#fff" stroke="#111" stroke-width="3"/><text x="60" y="41" font-size="30" font-weight="800" text-anchor="middle">12</text></svg><p>{T("<b>Numéro</b> : la pièce du catalogue, pages suivantes, avec son plateau d’impression.", "<b>Number</b>: the part in the catalogue on the next pages, with its print plate.")}</p></div></div>
<h3>{T("Avant de commencer", "Before you start")}</h3><ul class="av"><li>{T("Outils : tournevis cruciforme fin et long, clés Allen 2 et 3 mm, fer à souder, multimètre, pince, colle.", "Tools: long thin Phillips screwdriver, 2 and 3 mm hex keys, soldering iron, multimeter, pliers, glue.")}</li>
<li>{T("Devant = la rune ᛏ et l’écran. Derrière = la prise USB-C.", "Front = the ᛏ rune and the screen. Back = the USB-C port.")}</li>
<li>{T("Rien ne doit forcer. Si ça force, regarde encore l’image.", "Nothing should need force. If it does, look at the picture again.")}</li>
<li>{T("Accus lithium : jamais de court-circuit, jamais sans la carte BMS, jamais en charge sans surveillance.", "Lithium cells: never short them, never skip the BMS board, never charge unattended.")}</li></ul>
<p class="note">{T("Ce qui est prouvé : la rotation, le toucher, les lumières et la conversation marchent sur le prototype. <b>L’inclinaison motorisée n’a jamais marché</b> : cette notice bloque donc le cou avec deux cales. Les images sont des dessins 3D, les composants y sont simplifiés.", "What is proven: rotation, touch, lights and conversation work on the prototype. <b>The motorised tilt never worked</b>, so this guide locks the neck with two wedges. The pictures are 3D drawings with simplified components.")}</p></section>'''
    ct = lambda c: f'<div class="ct"><i>{c[0]}</i><img src="{im(f"p{c[0]:02d}")}"><b>×{c[4]}</b><strong>{c[2 + i]}</strong><small>{ {"STL": T("fichier STL seul", "STL file only"), "CALES": T("fichier « Cales »", "“Cales” file")}.get(c[5], c[5])}</small></div>'
    c1, c2 = (f'<section class="page cat"><header><h2>{T("Pièces imprimées", "Printed parts")} ({a + 1}–{b})</h2><span class="ph">{T("numéro, quantité, plateau d’impression", "number, quantity, print plate")}</span></header><div class="cg">{"".join(ct(c) for c in etapes.CAT[a:b])}</div></section>' for a, b in ((0, 18), (18, 36)))
    ec = lambda k: f'<div class="ct"><img src="{im("c_" + k)}"><b>×{NB[k]}</b><strong>{EL[k][i]}</strong></div>'
    c3 = f'<section class="page cat"><header><h2>{T("Le reste du matériel", "Everything else")}</h2><span class="ph">{T("électronique et vis", "electronics and screws")}</span></header><div class="cg el">{"".join(ec(k) for k, *_ in etapes.ELEC)}</div><div class="ls"><p>{T("<b>Aussi</b> : 3 micro-vis M2 × 6, résistances (1 de 330 Ω, 6 de 220 Ω, 1 de 10 kΩ, 1 de 47 kΩ, 1 de 100 kΩ), fil souple fin, colle, adhésif double face. Références et équivalents : docs/fr/1-materiel.md.", "<b>Also</b>: 3 M2 × 6 micro screws, resistors (1 × 330 Ω, 6 × 220 Ω, 1 × 10 kΩ, 1 × 47 kΩ, 1 × 100 kΩ), thin flexible wire, glue, double-sided tape. References and equivalents: docs/en/1-parts.md.")}</p></div></section>'
    P[:] = [nbsp(p) for p in P] if not i else P; couv, mode, c1, c2, c3 = [nbsp(p) if not i else p for p in (couv, mode, c1, c2, c3)]
    doc = f'<!DOCTYPE html><html lang="{lang}"><head><meta charset="utf-8"><title>Belzébuth : {T("notice de montage", "assembly guide")}</title><style>{CSS}</style></head><body>{couv}{mode}{c1}{c2}{c3}{"".join(P)}</body></html>'
    open(f'notice.{lang}.html', 'w', encoding='utf-8', newline='\n').write(doc); print(lang, 'pages', 5 + len(P), 'images manquantes', sorted(set(manque)))
    pdf = os.path.join(DOCS, T('notice-de-montage-fr.pdf', 'assembly-guide-en.pdf')); os.makedirs(DOCS, exist_ok=True)
    subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + os.path.join(tempfile.gettempdir(), 'belze-notice-' + lang), '--no-pdf-header-footer', '--allow-file-access-from-files', '--print-to-pdf=' + pdf, 'file:///' + f'{ICI}/notice.{lang}.html'.replace('\\', '/')], capture_output=True, timeout=110)
    import pymupdf
    d = pymupdf.open(pdf); dst = os.path.join(DOCS, 'images', f'montage-{lang}'); os.makedirs(dst, exist_ok=True); print(lang, 'PDF', d.page_count, 'pages', os.path.getsize(pdf) // 1024, 'ko')
    for a, pg in enumerate(d):
        if a < 5: continue
        z = 1200 / pg.rect.width; px = pg.get_pixmap(matrix=pymupdf.Matrix(z, z)); Image.open(io.BytesIO(px.tobytes('png'))).convert('RGB').save(f'{dst}/{a - 4:02d}.jpg', quality=80, optimize=True)
if __name__ == '__main__':
    for l in [a for a in sys.argv[1:] if a in ('fr', 'en')] or ['fr', 'en']: notice(l)
