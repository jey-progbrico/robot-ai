# -*- coding: utf-8 -*-
"""Notice illustrée : ce que montre chaque vue (pièces, couleurs, décalages, caméra, points des flèches)."""
import json, os, re
from math import cos, sin, radians
ICI = os.path.dirname(os.path.abspath(__file__)); BB = json.load(open(ICI + '/bbox.json'))
def C(k, dx=0, dy=0, dz=0): a, b = BB[k]; return ((a[0] + b[0]) / 2 + dx, (a[1] + b[1]) / 2 + dy, (a[2] + b[2]) / 2 + dz)
add = lambda p, q: tuple(x + y for x, y in zip(p, q))
o = lambda c, **k: dict(c=c, **k)
def G(rx, c, **k): return {n: o(c, **k) for n in BB if re.fullmatch(rx, n)}
def mix(*L):
    d = {}
    for x in L: d.update(x)
    return d
def sans(d, rx): return {k: v for k, v in d.items() if not re.fullmatch(rx, k)}
def mv(d, off): return {k: dict(v, off=add(v.get('off', (0, 0, 0)), off)) for k, v in d.items()}
def col(d, c): return {k: dict(v, c=c) for k, v in d.items()}
# ---------- couleurs réelles (filaments du prototype)
SOCLE = mix(G('socle', 'gris'), G('pierre\\d', 'gris'), G('rune\\d', 'clair'), G('enjoliveur', 'gris'), G('guide\\d', 'clair'), G('e_kcd', 'noir'))
FOND = mix(G('plancher', 'clair'), G('trappe', 'clair'), G('patin\\d', 'noir'))
NOYAU = mix(G('chassis|plaque', 'clair'), G('coque', 'noir'), G('diffuseur', 'clair'))
CAGE = mix(G('panneau\\d', 'argent'), G('rouille\\d', 'marron'), G('rivet\\d', 'argent'), G('arbre.*|racine.*', 'marron'), G('feuille.*', 'olive'))
HAUT = mix(G('dalle', 'gris'), G('cristal\\d', 'clair'), G('lanterne', 'clair'), G('plateau', 'clair'))
TETE = mix(G('tambour|couvercle|capuchon\\d', 'gris'), G('stele', 'gris'), G('machoire_.', 'noir'), G('molette\\d', 'noir'), G('cale_a[vr]', 'gris'))
TEL = mix(G('e_telephone', 'ecran'))
TOUT = mix(SOCLE, FOND, NOYAU, CAGE, HAUT, TETE)
AV = (1, .55, .55); DR = (1, 0, .18); AR = (-1, .6, .5)
V = {}
V['h_face'] = dict(obj=mix(TOUT, TEL), dir=(1, .5, .32), auto=1.06, px=(1200, 1500), ech=64)
V['h_dos'] = dict(obj=TOUT, dir=(-1, .55, .4), auto=1.06, px=(1200, 1500), ech=64)
VUES = V

# =================================================================== étapes
N = 'neuf'; N2 = 'neuf2'
def ex(rx, off, c=N): return G(rx, c, off=off)
u = lambda a, r=1., z=0.: (r * cos(radians(a)), r * sin(radians(a)), z)
LAMES = G('e_lame\\d', 'acier'); BMS = G('e_bms', 'violet'); FILS = mix(G('f_serie', 'jaune'), G('f_plus', 'rouge'), G('f_moins', 'noir'))
SOLNU = G('plancher', 'clair'); SOL = mix(SOLNU, G('v_ins_sol_haut|v_ins_sol_bas', 'laiton'), LAMES, BMS, FILS)
PATINS = G('patin\\d', 'noir'); CHARGE = mix(G('e_charge', 'vert'), G('e_kcd', 'noir'), G('guide\\d', 'clair'), G('enjoliveur', 'gris'))
BASE0 = mix(G('socle', 'gris'), SOL); BASE1 = mix(BASE0, PATINS, CHARGE, G('v_plancher', 'acier'))
RUNES = mix(G('pierre\\d', 'gris'), G('rune\\d', 'clair'), G('porteled\\d', 'clair'), G('e_led\\d', 'blanc')); BASE2 = mix(BASE1, RUNES)
CARTES = mix(G('e_esp32', 'bleu'), G('e_esp_puces', 'acier'), G('e_l9110', 'violet'), G('e_l9_bornes', 'vert'), G('e_595', 'noir'), G('e_abaisseur', 'orange'))
CHAS = mix(G('chassis', 'clair'), G('v_ins_chassis', 'laiton'), CARTES)
PLAT = mix(G('plateau', 'clair'), G('v_plateau', 'acier'))
MOT = mix(G('e_n20', 'jaune'), G('pignon', 'clair'), G('e_fourche', 'noir'))
ROTOR = mix(G('axe', 'clair'), G('disque', 'noir'), G('couronne', 'clair'), G('e_colson', 'blanc'))
PLAQ = mix(G('plaque', 'clair'), MOT, ROTOR); FA = {f'f_axe{i}': o(c) for i, c in enumerate(('bleu', 'violet', 'marron', 'blanc', 'noir', 'rouge', 'vert'))}
COEUR = mix(BASE2, PLAT, CHAS, G('v_chassis', 'acier')); COEUR2 = mix(COEUR, PLAQ, G('v_plaque', 'acier'), FA)
ACCUS = G('e_accu\\d', 'vertc'); TRAPPE = mix(G('trappe', 'clair'), G('v_trappe', 'acier'))
NOIR = mix(G('coque', 'noir'), G('e_barrette', 'vert'), G('diffuseur', 'clair'))
CORPS = mix(COEUR2, ACCUS, TRAPPE, NOIR); LANT = G('lanterne', 'clair'); PAN = G('panneau\\d', 'argent'); DALLE = mix(G('dalle', 'gris'), G('rivet\\d', 'argent'))
FILC = sans(FA, 'x')                                       # fils qui sortent en haut
CAGE1 = mix(CORPS, LANT, PAN, DALLE, G('v_dalle|v_cage', 'acier')); DECO = mix(G('rouille\\d', 'marron'), G('arbre\\d', 'marron'), G('feuille\\d+', 'olive')); CAGE2 = mix(CAGE1, DECO)
TAMB = mix(G('tambour', 'gris'), G('v_ins_tambour|v_ins_bloc', 'laiton'), G('v_sth', 'acier'))
STELE = mix(G('stele', 'gris'), G('e_tcrt', 'bleu'), G('e_acier', 'acier')); TETE1 = mix(TAMB, STELE, G('couvercle', 'gris'), G('axe_incl', 'clair'), G('capuchon\\d', 'gris'), G('v_couvercle', 'acier'))
HB = (.55, -.62, .85)                                      # 3/4 avant, un peu d'en haut
BAS = (.35, -.35, -1)                                      # par dessous
def cam(d, cible, larg, **k): return dict(dir=d, cible=cible, larg=larg, **k)

V['e01'] = dict(obj=mix(SOLNU, ex('v_ins_sol_haut', (0, 0, 45))), **cam(HB, (0, 0, 42), 225), pts=dict(n=(70, 24, 90), a=(-43, -57, 78), b=(-43, -57, 50), a2=(43, -57, 78), b2=(43, -57, 50)))
V['e01b'] = dict(obj=mix(SOLNU, ex('v_ins_sol_bas', (0, 0, -30))), **cam((.35, -.6, -1), (0, 0, 0), 150), px=(900, 700), pts=dict(a=(51, -24, -18), b=(51, -24, 3), a2=(-51, -24, -18), b2=(-51, -24, 3)))
z = 28
V['e02'] = dict(obj=mix(SOLNU, G('v_ins_sol_haut', 'laiton'), ex('e_lame\\d', (0, 0, z)), ex('e_bms', (0, 0, 24), N2)), **cam((.3, -.75, .95), (0, 0, 32), 128),
  pts=dict(l0=C('e_lame0', 0, 0, z + 8), l1=C('e_lame1', 0, 0, z + 8), l2=C('e_lame2', 0, 0, z + 8), l3=C('e_lame3', 0, 0, z + 8), bms=C('e_bms', 0, 0, 24), a=C('e_lame2', 0, 0, z - 12), b=C('e_lame2', 0, 0, 10), c=C('e_bms', 0, 0, 22), d=C('e_bms')))
V['e02b'] = dict(obj=SOL, **cam((.05, -.35, 1), (0, 0, 28), 96), px=(900, 620), pts=dict(s=(-36, 0, 28), p=(26, 14, 29), m=(26, -14, 29), bm=(0, 0, 28)))
V['e03'] = dict(obj=mix(G('socle', 'gris'), mv(col(SOLNU, N), (0, 0, 95)), mv(sans(SOL, 'plancher'), (0, 0, 95))), **cam(HB, (0, 0, 72), 330), pts=dict(a=(60, -70, 92), b=(60, -70, 52), a2=(-60, -70, 92), b2=(-60, -70, 52), n=(82, 30, 102)))
V['e04'] = dict(obj=mix(BASE0, ex('v_plancher', (0, 0, -38)), ex('patin\\d', (0, 0, -30), N2)), **cam(BAS, (0, 0, -6), 300), pts=dict(v=(0, 80, -34), va=(76, 25, -30), vb=(76, 25, -2), p=C('patin0', 0, 0, -30), pa=C('patin0', 0, 0, -28), pb=C('patin0')))
RX = 32
V['e05'] = dict(obj=mix(BASE0, PATINS, ex('e_kcd', (-RX, 0, 0)), ex('enjoliveur', (-RX, 0, 0)), ex('guide\\d', (-RX, 0, 0), N2)), **cam((-1, .55, .5), (-118, 2, 14), 125), pts=dict(k=(-155, 24, 14), e=(-153, 0, 14), g=(-152, -18, 13), ka=(-136, 24, 11), kb=(-120, 24, 11)))
V['e05b'] = dict(obj=mix(BASE0, ex('e_charge', (36, 0, 16))), **cam((.75, -.5, .9), (-92, 0, 26), 110), px=(900, 700), pts=dict(c=C('e_charge', 40, -8, 18), a=C('e_charge', 18, 0, 10), b=C('e_charge', 0, 0, 4)))
# ---------- pierre-rune, éclatée (dos vers le haut)
RD = (.35, -.75, .8)
V['e06'] = dict(obj=dict(r_pierre=o('gris'), r_rune=o(N, off=(0, 0, 13)), r_alu=o('acier', off=(0, 0, 24))), **cam(RD, (0, 0, 13), 58), pts=dict(p=(-20, 0, 6), r=(-7.5, 0, 15), al=(-15.8, 0, 25.5), ar=(15.8, 0, 25.5), a=(0, 0, 11), b=(0, 0, 4), c=(11.8, -3, 23), d=(11.8, -3, 8)))
V['e06b'] = dict(obj=dict(r_pierre=o('gris'), r_rune=o(N), r_alu=o('acier')), **cam((0, -.02, 1), (0, 0, 3), 46), px=(900, 520), up=(0, 1, 0), pts=dict(g=(-11.8, 0, 2), d=(11.8, 0, 2), m=(0, 0, 2)))
V['e07'] = dict(obj=dict(r_pierre=o('gris'), r_rune=o('clair'), r_alu=o('acier'), r_porte=o(N, off=(0, 0, 14)), r_agrafe=o('laiton', off=(0, 0, 14)), r_led=o('blanc', off=(0, 0, 24))), **cam(RD, (0, 0, 17), 62), pts=dict(l=(2.5, 0, 36), po=(-16, 0, 17), ag=(17, 5.5, 22), a=(-9, -3, 14), b=(-9, -3, 7), c=(0, 0, 26), d=(0, 0, 20)))
def eclat(k, r, z): return u(k * 72, r, z)
V['e08'] = dict(obj=mix(BASE1, *[mix(G(f'pierre{k}', N, off=eclat(k, 34, 20)), G(f'rune{k}', 'clair', off=eclat(k, 34, 20)), G(f'porteled{k}', 'clair', off=eclat(k, 34, 20)), G(f'e_led{k}', 'blanc', off=eclat(k, 34, 20))) for k in range(5)]), **cam((.75, .1, 1), (0, 0, 32), 372),
  pts={**{f'r{k}': C(f'pierre{k}', *eclat(k, 39, 20)) for k in range(5)}, **{f'a{k}': C(f'pierre{k}', *eclat(k, 26, 16)) for k in range(5)}, **{f'b{k}': C(f'pierre{k}', *eclat(k, 8, 4)) for k in range(5)}})
# ---------- noyau
YB = 46
V['e09'] = dict(obj=mix(G('chassis', 'clair'), ex('v_ins_chassis', (0, 0, 26)), mv(CARTES, (0, YB, 0))), **cam((.2, 1, .38), (0, 14, 116), 205),
  pts=dict(esp=C('e_esp32', 0, YB + 5, 22), l9=C('e_l9110', 0, YB + 5, 6), ic=C('e_595', 0, YB, 0), ab=C('e_abaisseur', 0, YB, 0), i=(-40, 40, 172), ia=(40, 40, 162), ib=(40, 40, 150), a=(-18, 28, 92), b=(-18, -6, 92), c=(22, 28, 108), d=(22, -8, 108)))
V['e10'] = dict(obj=mix(BASE2, ex('plateau', (0, 0, 40)), ex('v_plateau', (0, 0, 75), N2)), **cam(HB, (0, 0, 55), 300), pts=dict(n=(-40, -72, 90), v=(43, -57, 122), a=(43, -57, 108), b=(43, -57, 92), c=(-20, -84, 82), d=(-20, -84, 54)))
V['e11'] = dict(obj=mix(BASE2, PLAT, mv(col(G('chassis', 'clair'), N), (0, 0, 55)), mv(sans(CHAS, 'chassis'), (0, 0, 55)), ex('v_chassis', (0, 0, 80), N2)), **cam((.62, -.75, .6), (0, 0, 105), 300), pts=dict(n=(46, -20, 104), v=(40, -40, 132), a=(40, -40, 124), b=(40, -40, 108), c=(-46, -46, 100), d=(-46, -46, 56)))
V['e12'] = dict(obj=mix(G('plaque', 'clair'), ex('e_n20', (0, 0, -34)), ex('pignon', (0, 0, 22)), ex('e_fourche', (0, -26, -6), N2)), **cam((.85, -.55, -.28), (6, 0, 139), 158),
  pts=dict(m=C('e_n20', 0, 0, -42), p=C('pignon', 0, 0, 24), f=C('e_fourche', 0, -28, -8), a=C('e_n20', 0, 0, -20), b=C('e_n20', 0, 0, -4), c=C('pignon', 0, 0, 14), d=C('pignon', 0, 0, 2)))
V['e13'] = dict(obj=mix(G('plaque', 'clair'), MOT, ex('disque', (0, 0, -30)), ex('axe', (0, 0, 104)), ex('couronne', (0, 0, 24)), ex('e_colson', (0, 0, 52), N2)), **cam((.9, -.6, .3), (0, 0, 210), 330),
  pts=dict(ax=(0, -6, 290), co=(0, -21, 181), cl=(0, -8, 215), di=(4, -16, 108), a=(0, 0, 238), b=(0, 0, 220), c=(0, 0, 112), d=(0, 0, 128), e=(0, 0, 174), f=(0, 0, 158)))
V['e13b'] = dict(obj=mix(PLAQ), **cam((1, -.25, .12), (0, 0, 172), 128), px=(760, 860), pts=dict(h=(0, 6, 219.6), b=(0, 46, 152.2), hb=(0, 46, 219.6), bb=(0, 46, 152.2), c=(0, 8, 163), d=(0, 18, 130)))
V['e14'] = dict(obj=mix(COEUR, mv(col(G('plaque', 'clair'), N), (0, 0, 52)), mv(mix(MOT, ROTOR), (0, 0, 52)), ex('v_plaque', (0, 0, 82), N2)), **cam((.62, -.72, .55), (0, 0, 160), 350), pts=dict(n=(46, 10, 202), v=(30, -22, 236), a=(30, -22, 226), b=(30, -22, 210), c=(46, -46, 196), d=(46, -46, 154)))
V['e15'] = dict(obj=COEUR2, **cam((.55, .85, .45), (0, 0, 130), 300), pts=dict(h=(0, 0, 236), b=(3, 3, 172), ax=(0, 6, 200)))
V['e17'] = dict(obj=mix(COEUR2), **cam((.35, 1, .25), (0, 0, 118), 210), pts=dict(u=(-18, -8, 74), a=(-18, 60, 58), b=(-18, 2, 72)))
V['e19'] = dict(obj=mix(COEUR2, TRAPPE, G('rune\\d', 'lueur')), **cam(HB, (0, 0, 125), 300), pts=dict(r=C('rune0'), a=(0, 0, 200)))
V['e18'] = dict(obj=mix(sans(BASE2, 'x'), PLAT, ex('e_accu\\d', (0, 0, -52)), ex('trappe', (0, 0, -88)), ex('v_trappe', (0, 0, -112), N2)), **cam((.3, -.72, -.62), (0, 0, -30), 300),
  pts=dict(ac=(-30, -18, -38), t=(56, -28, -84), v=(51, -24, -108), a=(0, -14, -28), b=(0, -14, -4), pl=(33, 10, -38), mo=(-33, 10, -38), pl2=(-33, -10, -38), mo2=(33, -10, -38)))
V['e18b'] = dict(obj=mix(sans(BASE2, 'x'), G('e_accu\\d', 'vertc')), **cam((0, -.02, -1), (0, 0, 0), 120), up=(1, 0, 0), px=(760, 860), pts=dict(p0=(-29, -10.2, 5), m0=(29, -10.2, 5), p1=(29, 10.2, 5), m1=(-29, 10.2, 5)))
V['e20'] = dict(obj=mix(COEUR2, TRAPPE, ex('coque', (0, 0, 92)), ex('e_barrette', (0, 0, 122), N2), ex('diffuseur', (0, 0, 146))), **cam((.6, .72, .5), (0, 0, 180), 380),
  pts=dict(c=(50, 20, 220), ba=(26, 24, 302), di=(30, 24, 328), a=(50, 50, 136), b=(50, 50, 92), f=(33, 26, 270)))
V['e21'] = dict(obj=mix(CORPS, ex('lanterne', (0, 0, 135))), **cam(HB, (0, 0, 180), 520), pts=dict(n=(76, -20, 300), a=(60, -58, 176), b=(60, -58, 120)))
V['e22'] = dict(obj=mix(CORPS, LANT, *[G(f'panneau{k}', N, off=u(k * 36, 46 if k in (0, 9) else 0, 14 if k in (0, 9) else 0)) for k in range(10)]), **cam((.85, -.42, .5), (12, 0, 125), 360), pts=dict(n=(146, 6, 196), a=(135, -8, 70), b=(102, -8, 52), a2=(118, -84, 80), b2=(84, -62, 56)))
V['e22b'] = dict(obj=mix(CORPS, LANT, PAN), **cam((0, 0, 1), (0, 0, 100), 262), up=(-1, 0, 0), px=(900, 900), pts={f'q{k}': u(k * 36, 104, 200) for k in range(10)})
V['e23'] = dict(obj=mix(CORPS, LANT, PAN, ex('dalle', (0, 0, 62)), ex('v_dalle', (0, 0, 108), N2), ex('rivet\\d', (0, 0, 140))), **cam(HB, (0, 0, 218), 520), pts=dict(n=(100, -20, 264), v=(84, -28, 304), r=(84, -28, 346), a=(84, 28, 254), b=(84, 28, 208)))
V['e24'] = dict(obj=mix(CAGE1, ex('v_cage', (0, 0, -72))), **cam(BAS, (0, 0, -10), 320), pts=dict(v=(90, -30, -34), a=(-55, -76, -20), b=(-55, -76, 2), a2=(90, 30, -20), b2=(90, 30, 2)))
V['e24b'] = dict(obj=mix(CAGE1), **cam((0, .02, -1), (0, 0, 0), 250), up=(1, 0, 0), px=(900, 900), pts={f't{k}': (BB['v_cage'][1][0] * 0 + 94 * cos(radians(18 + 36 * k)), 94 * sin(radians(18 + 36 * k)), 0) for k in range(10)})
V['e25'] = dict(obj=mix(CAGE1, G('arbre\\d', N), G('feuille\\d+', N), G('rouille\\d', N2)), dir=(.75, .75, .35), cible=(0, 0, 108), larg=330, pts=dict(ar=C('arbre2'), fe=C('feuille20'), ro=C('rouille0')))
V['e26'] = dict(obj=mix(CAGE2, ex('tambour', (0, 0, 62)), mv(FA, (0, 0, 0)), mix(ex('v_ins_tambour', (0, 0, 96), N2), ex('v_ins_bloc', (0, 0, 62), N2)), ex('v_sth', (72, 0, 62), N2)), **cam((.9, -.35, .5), (0, 0, 245), 330),
  pts=dict(n=(58, -20, 300), i=(51, 0, 342), s=(91, 0, 277), a=(30, -58, 262), b=(30, -58, 212), c=(80, 0, 277), d=(63, 0, 277)))
V['e26b'] = dict(obj=mix(G('tambour', 'gris'), ex('v_ins_bloc', (16, 0, 0)), G('axe', 'clair'), ex('v_sth', (28, 0, 0), N2)), **cam((.12, -.3, 1), (6, 0, 215), 125), px=(900, 760), pts=dict(i=(28, 0, 218), s=(40, 0, 216)))
# ---------- tête
SD = (1, .16, .22); SP = (1, 0, .23)
V['e27'] = dict(obj=mix(G('stele', 'gris'), ex('e_tcrt', (80, 0, 18)), ex('e_acier', (85, 0, 19)), ex('cale_magsafe', (45, 0, 10), N2)), **cam((.8, -.85, .3), (30, 0, 332), 330), pts=dict(t=C('e_tcrt', 82, 0, 18), ac=C('e_acier', 87, 0, 19), cm=C('cale_magsafe', 45, 0, 38), a=C('e_tcrt', 62, 0, 14), b=C('e_tcrt', 12, 0, 3), c=C('cale_magsafe', 34, 0, 8), d=C('cale_magsafe', 6, 0, 1)))
V['e27b'] = dict(obj=mix(G('stele', 'gris'), G('e_tcrt', 'bleu')), **cam(SP, C('e_tcrt'), 92), px=(900, 520), pts=dict(c=C('e_tcrt', 6, -11, 0), b=C('e_tcrt', 6, 23, 0)))
V['e28'] = dict(obj=mix(CAGE2, TAMB, mv(col(STELE, N), (0, 0, 74)), ex('couvercle', (0, 0, 66), N2), ex('axe_incl', (0, 118, 0)), G('capuchon0', N, off=(0, -30, 0)), G('capuchon1', N, off=(0, 144, 0))), **cam((.95, .5, .42), (0, 20, 330), 470),
  pts=dict(co=(55, 20, 324), ax=(0, 118, 238), ca=C('capuchon1', 0, 148, 6), a=(0, 84, 235), b=(0, 60, 235), c=(56, -10, 306), d=(56, -10, 256)))
V['e29'] = dict(obj=mix(CAGE2, TETE1, ex('v_couvercle', (0, 0, 38), N2), ex('cale_av', (30, 0, 36)), ex('cale_ar', (-26, 0, 40))), **cam((.8, -.95, .85), (0, 0, 268), 215), pts=dict(v=(52, 0, 300), a=(52, 0, 280), b=(52, 0, 264), ca=C('cale_av', 30, 0, 38), cr=C('cale_ar', -26, 0, 42), c=C('cale_av', 24, 0, 26), d=C('cale_av', 3, 0, 5)))
V['e30'] = dict(obj=mix(CAGE2, TETE1, G('cale_a[vr]', 'gris'), ex('cristal\\d', (0, 0, 34))), **cam(HB, (0, 0, 225), 300), pts=dict(c=C('cristal0', 0, 0, 44), a=C('cristal0', 0, 0, 20), b=C('cristal0', 0, 0, 2)))
V['e31'] = dict(obj=mix(G('stele', 'gris'), G('e_tcrt', 'bleu'), G('e_acier', 'acier'), G('couvercle|tambour', 'gris'), G('cale_a[vr]', 'gris'), ex('machoire_[dg]', (40, 0, 9)), ex('molette\\d', (78, 0, 17), N2)), **cam((1, -.38, .3), (15, 0, 315), 330),
  pts=dict(ma=C('machoire_g', 44, -10, 20), mo=C('molette0', 84, 0, 18), a=C('molette0', 66, 0, 15), b=C('molette0', 48, 0, 11)))
V['e32'] = dict(obj=mix(CAGE2, TETE1, G('cristal\\d', 'clair'), G('cale_a[vr]', 'gris'), G('machoire_[dg]|molette\\d', 'noir'), G('e_telephone', N, off=(-14, 0, 62))), **cam((1, -.42, .35), (0, 0, 330), 420), pts=dict(t=(0, 60, 400), a=(0, 0, 350), b=(8, 0, 320)))
V['e29b'] = dict(obj=mix(CAGE2, TETE1, G('cale_av', 'gris'), ex('cale_ar', (-26, 0, 40))), **cam((-1, -.55, .75), (-10, 0, 285), 130), px=(900, 760), pts=dict(c=C('cale_ar', -18, 0, 28), d=C('cale_ar', -2, 0, 5)))
# ---------- vue éclatée de la page d'accueil
_r = lambda rx, z: {k: v for k, v in mv({n: w for n, w in mix(TOUT, TEL, CORPS, TETE1, CAGE2, ACCUS).items() if re.fullmatch(rx, n)}, (0, 0, z)).items()}
V['h_eclate'] = dict(obj=mix(_r('trappe|v_trappe', -95), _r('e_accu\\d', -45), _r('socle|plancher|pierre\\d|rune\\d|patin\\d|enjoliveur|guide\\d|e_kcd|e_lame\\d|e_bms|f_(serie|plus|moins)|v_ins_sol_haut', 0),
   _r('plateau', 38), _r('chassis|v_ins_chassis|e_esp.*|e_l9.*|e_595|e_abaisseur', 70), _r('plaque|e_n20|pignon|e_fourche|couronne|disque|axe|e_colson', 112), _r('coque|e_barrette|diffuseur', 268), _r('lanterne', 400), _r('panneau\\d|arbre\\d|feuille\\d+|rouille\\d', 560), _r('dalle|rivet\\d|cristal\\d', 600), _r('tambour', 635), _r('couvercle|capuchon\\d|axe_incl', 660), _r('stele|e_tcrt|e_acier', 675), _r('machoire_.|molette\\d', 675)),
   dir=(1, .5, .3), auto=1.04, px=(760, 2100), ech=48)
# =================================================================== vignettes : clé, vue, nom FR, nom EN, quantité, plateau
CAT = [  # pièces imprimées
 (1, 'socle', 'Socle', 'Base ring', 1, 'P01'), (2, 'plancher', 'Plancher', 'Floor', 1, 'P08'), (3, 'trappe', 'Trappe des accus', 'Battery hatch', 1, 'P08'), (4, 'plateau', 'Plateau', 'Deck', 1, 'P09'),
 (5, 'patin0', 'Patin', 'Foot pad', 5, 'P15'), (6, 'enjoliveur', 'Enjoliveur USB-C', 'USB-C bezel', 1, 'STL'), (7, 'guide0', 'Guide de lumière', 'Light guide', 2, 'P06'),
 (8, 'r_pierre', 'Pierre-rune', 'Rune stone', 5, 'P02'), (9, 'r_rune', 'Rune', 'Rune insert', 5, 'P06'), (10, 'r_porte', 'Porte-LED', 'LED holder', 5, 'P06'),
 (11, 'chassis', 'Châssis', 'Core frame', 1, 'P07'), (12, 'plaque', 'Plaque haute', 'Top plate', 1, 'P07'), (13, 'axe', 'Axe de rotation', 'Rotation axle', 1, 'P07'), (14, 'couronne', 'Couronne 40 dents', 'Crown gear, 40 teeth', 1, 'P00'), (15, 'pignon', 'Pignon 13 dents', 'Pinion, 13 teeth', 1, 'P00'), (16, 'disque', 'Disque codeur', 'Encoder disc', 1, 'P05'),
 (17, 'coque', 'Coque noire', 'Black shell', 1, 'P05'), (18, 'diffuseur', 'Diffuseur', 'Diffuser', 1, 'P06'), (19, 'lanterne', 'Lanterne', 'Lantern', 1, 'P06'), (20, 'panneau0', 'Panneau de cage', 'Cage panel', 10, 'P10–P12'),
 (21, 'dalle', 'Dalle', 'Top slab', 1, 'P03'), (22, 'rivet0', 'Rivet', 'Rivet', 10, 'P12'), (23, 'arbre2', 'Arbre', 'Dead tree', 5, 'P13'), (24, 'rouille0', 'Bague de rouille', 'Rust ring', 8, 'P13'), (25, 'feuille20', 'Feuille', 'Leaf', 7, 'P14'), (26, 'cristal0', 'Cristal', 'Crystal', 7, 'P06'),
 (27, 'tambour', 'Tambour', 'Drum', 1, 'P02'), (28, 'couvercle', 'Couvercle', 'Drum lid', 1, 'P02'), (29, 'stele', 'Stèle', 'Stele', 1, 'P04'), (30, 'axe_incl', 'Axe d’inclinaison', 'Tilt axle', 1, 'P07'), (31, 'capuchon0', 'Capuchon', 'Axle cap', 2, 'P02'),
 (32, 'cale_av', 'Cale avant', 'Front wedge', 1, 'CALES'), (33, 'cale_ar', 'Cale arrière', 'Rear wedge', 1, 'CALES'), (34, 'cale_magsafe', 'Cale MagSafe', 'MagSafe shim', 1, 'P15'), (35, 'machoire_d', 'Mâchoire', 'Jaw', 2, 'P15'), (36, 'molette0', 'Molette M6', 'M6 thumbwheel', 2, 'P15')]
ELEC = [  # le reste : clé, pièces de la vue, nom FR, nom EN
 ('ins', G('u_ins', 'laiton'), 'Insert fileté M4 × 10', 'M4 × 10 threaded insert'), ('m4', G('u_m4', 'acier'), 'Vis M4 × 12 fraisée', 'M4 × 12 countersunk screw'), ('sth', G('u_sth', 'acier'), 'Vis sans tête M4 × 12', 'M4 × 12 grub screw'), ('v13', G('u_v13', 'acier'), 'Vis plastique Ø3 × 13', 'Ø3 × 13 plastic screw'), ('v8', G('u_v8', 'acier'), 'Vis plastique Ø3 × 8', 'Ø3 × 8 plastic screw'),
 ('lames', mix(G('e_lame[02]', 'acier')), 'Contacts d’accu (2 + et 2 −)', 'Cell contacts (2 + and 2 −)'), ('bms', BMS, 'Protection BMS 2S', '2S BMS board'), ('charge', G('e_charge', 'vert'), 'Chargeur USB-C 2S', 'USB-C 2S charger'), ('kcd', G('e_kcd', 'noir'), 'Interrupteur KCD11', 'KCD11 rocker switch'), ('accu', ACCUS, 'Accu 18650', '18650 cell'),
 ('esp', mix(G('e_esp32', 'bleu'), G('e_esp_puces', 'acier')), 'ESP32 DevKit V1', 'ESP32 DevKit V1'), ('l9', mix(G('e_l9110', 'violet'), G('e_l9_bornes', 'vert')), 'Pilote moteur L9110S', 'L9110S motor driver'), ('ic', G('e_595', 'noir'), 'Registre 74HC595', '74HC595 register'), ('ab', G('e_abaisseur', 'orange'), 'Abaisseur 5 V', '5 V step-down'),
 ('n20', G('e_n20', 'jaune'), 'Moteur N20 6 V 100 tr/min', 'N20 motor, 6 V 100 rpm'), ('four', G('e_fourche', 'noir'), 'Fourche optique', 'Slotted opto sensor'), ('col', G('e_colson', 'blanc'), 'Collier nylon', 'Zip tie'), ('barre', G('e_barrette', 'vert'), 'Barrette 8 LED WS2812', 'WS2812 8-LED bar'), ('led', G('r_led', 'blanc'), 'LED 5 mm', '5 mm LED'), ('alu', G('r_alu', 'argent'), 'Papier alu 9 × 13 mm', 'Foil 9 × 13 mm'), ('agr', G('r_agrafe', 'laiton'), 'Agrafe de fil rigide', 'Solid-wire staple'),
 ('tcrt', G('e_tcrt', 'bleu'), 'Capteur TCRT5000', 'TCRT5000 sensor'), ('acier', G('e_acier', 'acier'), 'Disque acier Ø56', 'Ø56 steel disc'), ('tel', G('e_telephone', 'ecran'), 'Téléphone Android', 'Android phone')]
VD = {'socle': (.5, -.6, .8), 'r_pierre': (.35, -.75, -1), 'r_rune': (.35, -.75, -1), 'r_porte': (.35, -.75, 1), 'plaque': (.8, -.6, -.45), 'coque': (.7, -.6, .5), 'lanterne': (.7, -.6, .5), 'panneau0': (1, -.35, .15), 'stele': (1, -.35, .2), 'machoire_d': (1, -.4, .5), 'molette0': (.6, -.9, .5), 'enjoliveur': (-1, .5, .5), 'cale_magsafe': (1, -.3, .3), 'feuille20': (.2, 1, .2), 'cale_av': (.6, -.8, .5), 'cale_ar': (-.6, -.8, .5),
      'acier': (1, -.35, .25), 'tel': (1, -.35, .25), 'tcrt': (1, -.4, .5), 'esp': (.3, 1, .35), 'l9': (.3, 1, .4), 'ab': (.4, 1, .4), 'ic': (.4, 1, .6), 'charge': (-.8, .7, .8), 'kcd': (-1, .7, .5), 'lames': (.7, -.8, .4), 'rouille0': (1, -.3, .3), 'arbre2': (.3, 1, .15)}
for n, k, *_ in CAT: V[f'p{n:02d}'] = dict(obj=G(re.escape(k), 'pale'), dir=VD.get(k, (.55, -.7, .7)), auto=1.12, px=(420, 330), ech=24)
for k, ob, *_ in ELEC: V['c_' + k] = dict(obj=ob, dir=VD.get(k, (.55, -.7, .6)), auto=1.18, px=(420, 330), ech=24)
VUES = V
