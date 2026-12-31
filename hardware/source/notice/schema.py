# -*- coding: utf-8 -*-
"""Schéma de câblage (français et anglais) -> cablage.fr.svg, cablage.en.svg. Broches : firmware/belze-corps/corps.cpp v2.0.8."""
import html, os, re, sys
ICI = os.path.dirname(os.path.abspath(__file__)); W, H = 1600, 1096
R, N, J, B, V, VI, O, M, G = '#d62828', '#222', '#d99a00', '#1f6fd0', '#2a9d3f', '#8b3fc7', '#e2730f', '#7a4a22', '#7b8590'
GAUCHE = ['D23', 'D22', 'TX0', 'RX0', 'D21', 'D19', 'D18', 'D5', 'D17 / TX2', 'D16 / RX2', 'D4', 'D2', 'D15', 'GND', '3V3']
DROITE = ['EN', 'D36 / VP', 'D39 / VN', 'D34', 'D35', 'D32', 'D33', 'D25', 'D26', 'D27', 'D14', 'D12', 'D13', 'GND', 'VIN']
EX, EW, EY, PAS = 690, 220, 92, 43                    # carte ESP32
yp = lambda i: EY + 48 + i * PAS

def dessin(lang, titre=True):
    T = lambda fr, en: en if lang == 'en' else fr
    s = []
    def rect(x, y, w, h, f='#fff', c='#222', r=8, ep=2.4, d=''): s.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{f}" stroke="{c}" stroke-width="{ep}"{d}/>')
    def txt(x, y, t, sz=17, a='start', g=400, c='#111'): s.append(f'<text x="{x}" y="{y}" font-size="{sz}" text-anchor="{a}" font-weight="{g}" fill="{c}">{html.escape(t)}</text>')
    def fil(P, c, ep=4, d=''):
        p = ' '.join(f'{x},{y}' for x, y in P); s.append(f'<polyline points="{p}" fill="none" stroke="#fff" stroke-width="{ep + 4}"/><polyline points="{p}" fill="none" stroke="{c}" stroke-width="{ep}" stroke-linejoin="round"{d}/>')
    def tag(x, y, t, c, a='g'):                      # étiquette d'alimentation (3V3, 5V, GND, BAT)
        w = 13 + 10.5 * len(t); X = x if a == 'g' else x - w
        s.append(f'<rect x="{X}" y="{y - 13}" width="{w}" height="26" rx="13" fill="{c}"/>'); txt(X + w / 2, y + 6, t, 16, 'middle', 700, '#fff')
    P3, P5, GN, BA = ('3V3', J), ('5V', R), ('GND', N), ('BAT+', O)
    TI = ' stroke-dasharray="9 6"'
    def boite(x, y, w, titre, lignes, cote, opt=False, note=None, sous=None):
        """cote 'd' : broches à droite (boîte de gauche) ; renvoie {broche: (x, y)}"""
        h = 44 + (22 if sous else 0) + 34 * len(lignes) + (22 if note else 0); rect(x, y, w, h, '#f4f6f8' if not opt else '#fbf7ee', '#222' if not opt else '#a07b2c', d=TI if opt else '')
        txt(x + 12, y + 27, titre, 18, g=700); q = {}; y0 = y + 44
        if sous: txt(x + 12, y + 47, sous, 14.5, c='#444'); y0 += 22
        for i, (nom, al) in enumerate(lignes):
            yy = y0 + 17 + 34 * i
            if cote == 'd': txt(x + w - 14, yy + 6, nom, 16, 'end'); q[nom] = (x + w, yy); 
            else: txt(x + 14, yy + 6, nom, 16); q[nom] = (x, yy)
            if al: tag(x + 10 if cote == 'd' else x + w - 10, yy, *al, a='g' if cote == 'd' else 'd')
        if note: txt(x + 12, y + h - 10, note, 14, c='#444')
        return q
    s.append(f'<rect width="{W}" height="{H}" fill="#fff"/>')
    if titre: txt(24, 44, T('Câblage de Belzébuth', 'Belzébuth wiring'), 32, g=800); txt(24, 70, T('broches du programme du corps v2.0.8, câblage du prototype', 'pins from body firmware v2.0.8, as wired on the prototype'), 16, c='#555')
    # ESP32
    rect(EX, EY, EW, 48 + 15 * PAS, '#1c3557', '#0c1c33', 12); txt(EX + EW / 2, EY + 26, 'ESP32 DevKit V1', 19, 'middle', 700, '#fff')
    rect(EX + 75, EY + 48 + 15 * PAS - 14, 70, 26, '#c9cdd2', '#555', 5); txt(EX + EW / 2, EY + 48 + 15 * PAS + 4, 'USB-C', 14, 'middle', 700)
    libre = {'D22', 'TX0', 'RX0', 'D21', 'D2', 'EN', 'D35', 'D12'}
    for i, (g, d) in enumerate(zip(GAUCHE, DROITE)):
        for n, x, a in ((g, EX, 'start'), (d, EX + EW, 'end')):
            s.append(f'<circle cx="{x}" cy="{yp(i)}" r="7" fill="{"#8593a5" if n in libre else "#ffd166"}" stroke="#0c1c33" stroke-width="2"/>'); txt(x + (14 if a == 'start' else -14), yp(i) + 6, n, 16, a, 600, '#8fa3bd' if n in libre else '#fff')
    L = {n: (EX - 7, yp(i)) for i, n in enumerate(GAUCHE)}; D = {n: (EX + EW + 7, yp(i)) for i, n in enumerate(DROITE)}
    def lien(p, q, xm, c, d=''): fil([p, (xm, p[1]), (xm, q[1]), q], c, d=d)
    # ---------------- gauche
    a = boite(24, 92, 330, T('Capteur du téléphone', 'Phone sensor'), [('DO', None), ('VCC', P3), ('GND', GN)], 'd', sous=T('TCRT5000, par l’axe creux', 'TCRT5000, through the hollow axle')); lien(a['DO'], L['D23'], 470, V)
    a = boite(24, 282, 330, T('Pilote L9110S, voie A', 'L9110S driver, channel A'), [('A-IB', None), ('A-IA', None), ('VCC', BA), ('GND', GN)], 'd', sous=T('OA1, OA2 → moteur N20 (rotation)', 'OA1, OA2 → N20 motor (rotation)')); lien(a['A-IB'], L['D19'], 520, B); lien(a['A-IA'], L['D18'], 545, VI)
    a = boite(24, 506, 330, T('74HC595 (lumière des runes)', '74HC595 (rune lights)'), [('11 · SH_CP', None), ('14 · DS', None), ('12 · ST_CP', None), ('16 · VCC, 10 · MR', P3), ('8 · GND, 13 · OE', GN)], 'd'); lien(a['11 · SH_CP'], L['D5'], 460, J); lien(a['14 · DS'], L['D17 / TX2'], 495, O); lien(a['12 · ST_CP'], L['D15'], 430, M)
    a = boite(24, 746, 330, T('Barrette 8 LED WS2812', 'WS2812 8-LED bar'), [('DIN', None), ('5V', P5), ('GND', GN)], 'd'); x0, y0 = a['DIN']
    fil([(x0, y0), (585, y0), (585, L['D16 / RX2'][1]), L['D16 / RX2']], V); rect(572, 640, 26, 58, '#f5deb3', '#8a6d3b', 5, 2); s.append(f'<text x="585" y="669" font-size="13" font-weight="700" text-anchor="middle" transform="rotate(-90 585 669)" dy="4">330 Ω</text>')
    # ---------------- droite
    X = 1246
    a = boite(X, 92, 330, T('Codeur d’inclinaison (option)', 'Tilt encoder (optional)'), [('A', None), ('B', None), ('VCC, GND', GN)], 'g', opt=True); tag(X + 262, a['VCC, GND'][1], *P3, a='d'); lien(D['D36 / VP'], a['A'], 1130, B, TI); lien(D['D39 / VN'], a['B'], 1105, M, TI)
    a = boite(X, 250, 330, T('Fourche optique (rotation)', 'Slotted sensor (rotation)'), [('S', None), ('E', None), ('GND', GN)], 'g'); lien(D['D34'], a['S'], 1080, V); tag(X + 320, a['S'][1], '+ 10 kΩ → 3V3', J, 'd'); tag(X + 320, a['E'][1], '220 Ω → 3V3', J, 'd')
    a = boite(X, 408, 330, T('Mesure de la batterie', 'Battery measurement'), [('100 kΩ + 47 kΩ', None)], 'g', note=T('BAT+ ─100k─●─47k─ GND ; ● → D32', 'BAT+ ─100k─●─47k─ GND ; ● → D32')); lien(D['D32'], a['100 kΩ + 47 kΩ'], 1055, J)
    a = boite(X, 520, 330, T('L9110S, voie B (option)', 'L9110S, channel B (optional)'), [('B-IA', None), ('B-IB', None)], 'g', opt=True, sous=T('OB1, OB2 → moteur d’inclinaison', 'OB1, OB2 → tilt motor')); lien(D['D25'], a['B-IA'], 1000, O, TI); lien(D['D26'], a['B-IB'], 975, VI, TI)
    a = boite(X, 664, 330, T('Pierres-runes', 'Rune stones'), [(n, None) for n in ('ᛇ', 'ᚠ', 'ᛉ', 'ᛋ', 'ᛏ')], 'g')
    txt(X + 318, 691, T('LED : + au 3V3, − par 220 Ω', 'LED: + to 3V3, − via 220 Ω'), 14, 'end', 600, '#9a6b00')
    lien(D['D33'], a['ᛇ'], 1030, V); lien(D['D27'], a['ᚠ'], 1080, B); lien(D['D14'], a['ᛉ'], 1055, R); lien(D['D13'], a['ᛋ'], 1005, VI)
    for n, z, br, pt in (('ᛇ', 5, 'D33', 'Q0 · 15'), ('ᚠ', 4, 'D27', 'Q3 · 3'), ('ᛉ', 3, 'D14', 'Q2 · 2'), ('ᛋ', 2, 'D13', 'Q4 · 4'), ('ᛏ', 1, 'D4', 'Q1 · 1')):
        yy = a[n][1]; txt(X + 40, yy + 6, f'zone {z}', 15, c='#444'); txt(X + 100, yy + 6, br, 15, g=700); txt(X + 318, yy + 6, f'{pt} (595)', 15, 'end', 400, '#444')
    yb = 860; xq, yq = a['ᛏ']; fil([L['D4'], (640, L['D4'][1]), (640, yb), (955, yb), (955, yq), (xq, yq)], O)
    # ---------------- alimentation
    rect(24, 906, W - 48, 166, '#eef3f8', '#9aa8b7', 12, 2); txt(40, 934, T('Alimentation', 'Power'), 21, g=800)
    y1, y2 = 978, 1046
    def bloc(x, w, t, u, f='#fff', y=y1 - 28, h=96): rect(x, y, w, h, f); txt(x + w / 2, y + h / 2 - 3, t, 17, 'middle', 700); txt(x + w / 2, y + h / 2 + 19, u, 14.5, 'middle', c='#444')
    fil([(170, y1), (1360, y1)], O); fil([(170, y2), (1360, y2)], N); fil([(170, (y1 + y2) / 2), (270, (y1 + y2) / 2)], J)
    bloc(40, 140, T('2 accus 18650', '2 × 18650 cells'), T('en série, 7,4 V', 'in series, 7.4 V'), '#d9f5e1'); txt(186, y1 - 9, 'B+', 14, g=700); txt(186, (y1 + y2) / 2 - 7, 'BM', 14, g=700); txt(186, y2 - 9, 'B−', 14, g=700)
    bloc(262, 130, 'BMS 2S', T('protection', 'protection'), '#eadcf8'); txt(398, y1 - 9, 'P+', 14, g=700); txt(398, y2 - 9, 'P−', 14, g=700)
    bloc(470, 170, T('Chargeur USB-C 2S', 'USB-C 2S charger'), T('entre P+ et P−', 'across P+ and P−'), '#dff3e4')
    bloc(700, 150, T('Interrupteur', 'Switch'), 'KCD11', '#e3e5e8', y=y1 - 28, h=56); tag(872, y1, 'BAT+', O); txt(947, y1 - 12, T('→ L9110S, mesure', '→ L9110S, divider'), 14)
    bloc(1090, 180, T('Abaisseur 5 V', '5 V step-down'), T('régler AVANT : 5,0 V', 'set to 5.0 V FIRST'), '#ffe6cc'); fil([(1270, y1), (1360, y1)], R); tag(1360, y1, '5V', R); txt(1406, y1 + 6, T('→ VIN, barrette', '→ VIN, LED bar'), 14.5); tag(1360, y2, 'GND', N); txt(1418, y2 + 6, T('masse commune', 'common ground'), 14.5)
    tag(EX - 24, L['GND'][1], *GN, a='d'); fil([L['GND'], (EX - 26, L['GND'][1])], N); tag(EX - 24, L['3V3'][1], *P3, a='d'); fil([L['3V3'], (EX - 26, L['3V3'][1])], J)
    tag(EX + EW + 24, D['GND'][1], *GN); fil([D['GND'], (EX + EW + 26, D['GND'][1])], N); tag(EX + EW + 24, D['VIN'][1], *P5); fil([D['VIN'], (EX + EW + 26, D['VIN'][1])], R)
    txt(EX + EW / 2, 886, T('Capteurs sur le 3V3, jamais sur le 5 V.', 'Sensors on 3V3, never on 5 V.'), 16, 'middle', 700, R)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 {0 if titre else 84} {W} {H - (0 if titre else 84)}" font-family="Segoe UI, Segoe UI Historic, Noto Sans Runic, Arial, sans-serif">' + ''.join(s) + '</svg>'

def controle():
    """les broches du dessin sont-elles celles du programme ?"""
    c = open(os.path.join(ICI, '../../../firmware/belze-corps/corps.cpp'), encoding='utf-8').read(); g = lambda n: int(re.search(n + r' = (\d+)', c).group(1))
    v = dict(tcrt=g('P_TCRT') == 23, rot=(g('P_ROT_A'), g('P_ROT_B')) == (18, 19), inc=(g('P_INC_A'), g('P_INC_B')) == (25, 26), h595=(g('P_595_HORLOGE'), g('P_595_DONNEES'), g('P_595_VERROU')) == (5, 17, 15), barre=g('P_BARRE') == 16,
             cod=(g('P_COD_A'), g('P_COD_B')) == (36, 39), fourche=g('P_FOURCHE') == 34, bat=g('P_BATTERIE') == 32, zones='{4, 13, 14, 27, 33}' in c, led='BIT_ZL[8] = {1, 4, 2, 3, 0, 5, 6, 7}' in c)
    print('broches du schéma = programme :', all(v.values()), [k for k in v if not v[k]])
if __name__ == '__main__':
    controle(); d = sys.argv[1] if len(sys.argv) > 1 else ICI
    for l in ('fr', 'en'): open(os.path.join(d, f'cablage.{l}.svg'), 'w', encoding='utf-8', newline='\n').write(dessin(l))
