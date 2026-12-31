# -*- coding: utf-8 -*-
"""Belzé V8 – La prison : plateaux d'impression, STL et 3MF Bambu (A1 sans AMS, 8 bobines).
   Pré-requis : gen_all.py (pièces en position d'impression dans out/raw/*.npz)."""
import sys, json, zipfile, uuid, struct
from pathlib import Path
import numpy as np
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from parts_print import FIL

RAW = HERE / 'out' / 'raw'
OUT = HERE / 'out' / 'livraison'
TEMPLATE = HERE / 'gabarit_bambu_a1.json'      # réglages Bambu Studio de référence (A1, buse 0,4, sans AMS)
BED, MARGIN, GAP = 256.0, 3.0, 5.0
PLATE_STRIDE = 307.2
INFO = {r['key']: r for r in json.load(open(RAW / 'info.json'))}

# ---------------------------------------------------------------- plateaux
# (n°, nom de fichier, titre, [rangées de clés]) ; une rangée = pièces côte à côte (X), rangées empilées (Y)
PLATES = [
    (0, 'Piece-test', 'Piece test + engrenages (a imprimer en premier)', [['piece_test'], ['couronne', 'pignon', 'roue']]),
    (1, 'Socle', 'Socle pierre (anneau)', [['socle']]),
    (2, 'Tambour-pierres-runes', 'Tambour + couvercle + pierres-runes + capuchons',
     [['tambour', 'couvercle'], [f'pierre{i}' for i in range(5)] + ['capuchon0', 'capuchon1']]),
    (3, 'Dalle', 'Dalle du dessus de la cage', [['dalle']]),
    (4, 'Stele', 'Stele gravee', [['stele']]),
    (5, 'Coque-noire', 'Coque du noyau + disque codeur', [['coque', 'disque']]),
    (6, 'Lanterne-lumieres', 'Lanterne, diffuseur, runes, cristaux, guides',
     [['lanterne'], [f'rune{i}' for i in range(5)] + [f'porteled{i}' for i in range(5)], ['diffuseur', 'guide0', 'guide1'] + [f'cristal{k}' for k in (0, 1, 3, 4, 6, 7, 9)]]),
    (7, 'Interne-transparent', 'Pieces cachees : chassis, plaque haute, trappe, axes',
     [['chassis', 'plaque', 'axe'], ['axe_incl']]),
    (8, 'Plancher-trappe', 'Plancher du socle + trappe des accus (transparent)', [['plancher'], ['trappe']]),
    (9, 'Plateau', 'Plateau interieur (transparent)', [['plateau']]),
    (10, 'Cage-A', 'Cage : panneaux 0 a 3', [['panneau0', 'panneau1', 'panneau2', 'panneau3']]),
    (11, 'Cage-B', 'Cage : panneaux 4 a 6', [['panneau4', 'panneau5', 'panneau6']]),
    (12, 'Cage-C-rivets', 'Cage : panneaux 7 a 9 + 10 rivets', [['panneau7', 'panneau8', 'panneau9'], [f'rivet{k}' for k in range(10)]]),
    (13, 'Arbre-rouille', 'Arbre mort + bagues de rouille',
     [['arbre7', 'arbre2', 'arbre6'], ['arbre8', 'arbre3'], [f'rouille{i}' for i in range(8)]]),
    (14, 'Feuilles', 'Feuilles de monstera', [['feuille70', 'feuille80', 'feuille81', 'feuille60'], ['feuille61', 'feuille20', 'feuille30']]),
    (15, 'Noir-telephone', 'Machoires, molettes, cale MagSafe, patins (PLA noir)', [['machoire_d', 'machoire_g', 'cale_magsafe'], ['molette0', 'molette1'] + [f'patin{i}' for i in range(5)]]),
]

# réglages par objet (surcharge du profil) ; supports seulement pour le socle (rebord de la trappe)
OBJ_SET = {
    # socle : supports arbres depuis le plateau (rebord de la trappe) ; 2 parois, 10 % (économie)
    'socle': {'sparse_infill_pattern': 'lightning', 'sparse_infill_density': '10%'},
    'stele': {'wall_loops': '3', 'sparse_infill_density': '12%'},
    'plancher': {'sparse_infill_density': '12%'},
    # pierre décorative qui ne porte presque rien : remplissage « foudre » (économie)
    'dalle': {'sparse_infill_pattern': 'lightning', 'sparse_infill_density': '10%'},
    'couvercle': {'sparse_infill_pattern': 'lightning', 'sparse_infill_density': '10%'},
    'axe': {'wall_loops': '6', 'sparse_infill_density': '60%', 'brim_type': 'outer_only', 'brim_width': '6'},
    'axe_incl': {'wall_loops': '6', 'sparse_infill_density': '60%'},
    'couronne': {'wall_loops': '4', 'sparse_infill_density': '50%'},
    'pignon': {'wall_loops': '6', 'sparse_infill_density': '100%'},
    'roue': {'wall_loops': '6', 'sparse_infill_density': '100%'},
    'piece_test': {'wall_loops': '4', 'sparse_infill_density': '30%'},
    'lanterne': {'wall_loops': '3'},
    'diffuseur': {'wall_loops': '3'},
    'chassis': {'wall_loops': '3', 'sparse_infill_density': '20%'},
    'plaque': {'wall_loops': '3', 'sparse_infill_density': '20%'},
    'pignon_n20': {'wall_loops': '6', 'sparse_infill_density': '100%'},
    'molette0': {'wall_loops': '4', 'sparse_infill_density': '100%'},
    'molette1': {'wall_loops': '4', 'sparse_infill_density': '100%'},
    'machoire_d': {'wall_loops': '4', 'sparse_infill_density': '40%'},
    'machoire_g': {'wall_loops': '4', 'sparse_infill_density': '40%'},
    'test_filet': {'wall_loops': '3', 'sparse_infill_density': '12%'},
}
for k in ('guide0', 'guide1'):
    OBJ_SET[k] = {'wall_loops': '6', 'brim_type': 'outer_only', 'brim_width': '4'}
for k in (0, 1, 3, 4, 6, 7, 9):
    OBJ_SET[f'cristal{k}'] = {'wall_loops': '3', 'brim_type': 'outer_only', 'brim_width': '5'}


def load(key, rot):
    d = np.load(RAW / f'{key}.npz'); v, f = d['v'].copy(), d['f']
    if rot:
        v = v[:, [1, 0, 2]] * np.array([-1, 1, 1])       # rotation 90° autour de Z
    lo, hi = v.min(0), v.max(0)
    v[:, 0] -= (lo[0] + hi[0]) / 2; v[:, 1] -= (lo[1] + hi[1]) / 2; v[:, 2] -= lo[2]
    return v, f


def pack(rows):
    """rangement en rangées ; renvoie [(clé, rot, x, y)] en coordonnées du plateau (0..256)"""
    placed, y = [], MARGIN
    usable = BED - 2 * MARGIN
    rows_dims = []
    for row in rows:
        items = []
        for k in row:
            dx, dy = INFO[k]['dx'], INFO[k]['dy']
            rot = False
            items.append([k, rot, dy if rot else dx, dx if rot else dy])
        w = sum(i[2] for i in items) + GAP * (len(items) - 1)
        if w > usable:   # essaie de tourner les pièces les plus larges
            for it in sorted(items, key=lambda i: -(i[2] - i[3])):
                if it[2] > it[3] and w > usable:
                    w -= it[2] - it[3]; it[1] = not it[1]; it[2], it[3] = it[3], it[2]
        h = max(i[3] for i in items)
        rows_dims.append((items, w, h))
    total_h = sum(r[2] for r in rows_dims) + GAP * (len(rows_dims) - 1)
    y = (BED - total_h) / 2
    for items, w, h in rows_dims:
        x = (BED - w) / 2
        for k, rot, iw, ih in items:
            placed.append((k, rot, x + iw / 2, y + h / 2))
            x += iw + GAP
        y += h + GAP
    ok = total_h <= usable + 1e-6 and all(r[1] <= usable + 1e-6 for r in rows_dims)
    return placed, ok, max(r[1] for r in rows_dims), total_h


# ---------------------------------------------------------------- fichiers
def write_stl(path, v, f):
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    n = np.cross(b - a, c - a); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    dt = np.dtype([('n', '<f4', 3), ('v', '<f4', (3, 3)), ('a', '<u2')])
    arr = np.zeros(len(f), dt); arr['n'] = n; arr['v'] = v[f]; arr['a'] = 0
    hdr = b'Belze V8 - La prison'.ljust(80, b' ')
    path.write_bytes(hdr + struct.pack('<I', len(f)) + arr.tobytes())


def expand_to_8(cfg):
    cfg = dict(cfg)
    idx = [0, 1, 2, 0, 4, 5, 0, 0]       # profil de référence pris dans les 7 bobines du gabarit
    for k, v in list(cfg.items()):
        if isinstance(v, list) and len(v) == 7 and k != 'upward_compatible_machine':
            cfg[k] = [v[i] for i in idx]
    cfg['filament_settings_id'] = ['Bambu PLA Basic @BBL A1', 'Bambu PETG HF @BBL A1', 'Bambu PLA Basic @BBL A1',
                                   'Bambu PLA Basic @BBL A1', 'Bambu PLA Basic @BBL A1', 'Bambu TPU 95A HF @BBL A1',
                                   'Bambu PLA Basic @BBL A1', 'Bambu PLA Basic @BBL A1']
    cfg['filament_type'] = ['PLA', 'PETG', 'PLA', 'PLA', 'PLA', 'TPU', 'PLA', 'PLA']
    cfg['filament_ids'] = ['GFA00', 'GFG02', 'GFA00', 'GFA00', 'GFA00', 'GFU02', 'GFA00', 'GFA00']
    cfg['filament_colour'] = [FIL[i][1] for i in range(1, 9)]
    cfg['filament_map'] = [str(i) for i in range(1, 9)]
    cfg['filament_self_index'] = ['1', '1', '1', '1', '1', '2', '1', '1']
    # températures adaptées à chaque matière (le gabarit avait 220 °C partout)
    temp = {'PLA': ('220', '220', '55'), 'PETG': ('245', '245', '70'), 'TPU': ('230', '230', '45')}
    for i, t in enumerate(cfg['filament_type']):
        noz, noz0, bed = temp[t]
        cfg['nozzle_temperature'][i] = noz; cfg['nozzle_temperature_initial_layer'][i] = noz0
        for k in ('hot_plate_temp', 'hot_plate_temp_initial_layer', 'textured_plate_temp', 'textured_plate_temp_initial_layer'):
            cfg[k][i] = bed
        if t == 'PETG':
            cfg['nozzle_temperature_range_low'][i], cfg['nozzle_temperature_range_high'][i] = '230', '260'
            cfg['fan_min_speed'][i], cfg['fan_max_speed'][i] = '10', '40'
            cfg['filament_max_volumetric_speed'][i] = '18'
        if t == 'TPU':
            cfg['filament_max_volumetric_speed'][i] = '3.6'
    cfg['different_settings_to_system'] = [''] * 10
    cfg['inherits_group'] = [''] * 10
    cfg['flush_volumes_matrix'] = ['0' if i == j else '200' for i in range(8) for j in range(8)]
    cfg['flush_volumes_vector'] = ['140'] * 16
    for k in ('filament_dev_ams_drying_temperature', 'filament_dev_ams_drying_time'):
        if isinstance(cfg.get(k), list):
            cfg[k] = (cfg[k] + [cfg[k][-1]])[:9]
    cfg['wall_loops'] = '2'
    cfg['sparse_infill_density'] = '15%'
    cfg['sparse_infill_pattern'] = 'gyroid'
    cfg['enable_support'] = '0'
    return cfg


def object_xml(obj_id, v, f, obj_uuid):
    zm = 0.5 * (v[:, 2].min() + v[:, 2].max())
    L = ['<?xml version="1.0" encoding="UTF-8"?>',
         '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" '
         'xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" '
         'xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">',
         ' <metadata name="BambuStudio:3mfVersion">1</metadata>', ' <resources>',
         f'  <object id="{obj_id}" p:UUID="{obj_uuid}" type="model">', '   <mesh>', '    <vertices>']
    L += [f'     <vertex x="{x:.4f}" y="{y:.4f}" z="{z - zm:.4f}"/>' for x, y, z in v]
    L += ['    </vertices>', '    <triangles>']
    L += [f'     <triangle v1="{a}" v2="{b}" v3="{c}"/>' for a, b, c in f]
    L += ['    </triangles>', '   </mesh>', '  </object>', ' </resources>', ' <build/>', '</model>']
    return '\n'.join(L)


def build_3mf(out, plates, title):
    """plates : [(nom, [(clé, nom objet, stl, bobine, v, f, x, y)])]"""
    cfg = expand_to_8(json.loads(TEMPLATE.read_text(encoding='utf-8')))
    rels = ['<?xml version="1.0" encoding="UTF-8"?>',
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">']
    res, items, ms_obj, ms_pl, cut, files, seq = [], [], [], [], ['<?xml version="1.0" encoding="UTF-8"?>', '<objects>'], {}, {}
    cols = max(1, int(np.ceil(np.sqrt(len(plates)))))
    n = 0
    for p, (pname, objs) in enumerate(plates, start=1):
        ox, oy = ((p - 1) % cols) * PLATE_STRIDE, -((p - 1) // cols) * PLATE_STRIDE
        seq[f'plate_{p}'] = {'nozzle_sequence': [0], 'optimal_assignment': [0] * 8,
                             'sequence': sorted({o[3] for o in objs})}
        inst = []
        for key, oname, stl, fil, v, f, x, y in objs:
            n += 1
            mid, aid = 2 * n - 1, 2 * n
            path = f'/3D/Objects/object_{n}.model'
            ou, au, pu, iu = (str(uuid.uuid4()) for _ in range(4))
            files[path[1:]] = object_xml(mid, v, f, ou)
            rels.append(f' <Relationship Target="{path}" Id="rel-{n}" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>')
            res += [f'  <object id="{aid}" p:UUID="{au}" type="model">', '   <components>',
                    f'    <component p:path="{path}" objectid="{mid}" p:UUID="{pu}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>',
                    '   </components>', '  </object>']
            dz = float(v[:, 2].max() - v[:, 2].min())
            items.append(f'  <item objectid="{aid}" p:UUID="{iu}" transform="1 0 0 0 1 0 0 0 1 {ox + x:.4f} {oy + y:.4f} {dz / 2:.4f}" printable="1"/>')
            extra = [f'    <metadata key="{k}" value="{val}"/>' for k, val in OBJ_SET.get(key, {}).items()]
            ms_obj += [f'  <object id="{aid}">', f'    <metadata key="name" value="{oname}"/>',
                       f'    <metadata key="extruder" value="{fil}"/>', *extra, f'    <metadata face_count="{len(f)}"/>',
                       f'    <part id="1" subtype="normal_part" uuid="{pu}">', f'      <metadata key="name" value="{oname}"/>',
                       '      <metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>',
                       f'      <metadata key="source_file" value="{stl}"/>', '      <metadata key="source_object_id" value="0"/>',
                       '      <metadata key="source_volume_id" value="0"/>',
                       '      <metadata key="source_offset_x" value="0"/>', '      <metadata key="source_offset_y" value="0"/>',
                       '      <metadata key="source_offset_z" value="0"/>',
                       f'      <mesh_stat face_count="{len(f)}" edges_fixed="0" degenerate_facets="0" facets_removed="0" facets_reversed="0" backwards_edges="0"/>',
                       '    </part>', '  </object>']
            inst += ['    <model_instance>', f'      <metadata key="object_id" value="{aid}"/>',
                     '      <metadata key="instance_id" value="0"/>', f'      <metadata key="identify_id" value="{7000 + n}"/>',
                     '    </model_instance>']
            cut += [f' <object id="{aid}">', '  <cut_id id="0" check_sum="1" connectors_cnt="0"/>', ' </object>']
        ms_pl += ['  <plate>', f'    <metadata key="plater_id" value="{p}"/>', f'    <metadata key="plater_name" value="{pname}"/>',
                  '    <metadata key="locked" value="false"/>', '    <metadata key="filament_map_mode" value="Auto For Flush"/>',
                  '    <metadata key="filament_maps" value="1 1 1 1 1 1 1 1"/>',
                  '    <metadata key="filament_volume_maps" value="0 0 0 0 0 0 0 0"/>', *inst, '  </plate>']
    rels.append('</Relationships>'); cut.append('</objects>')
    ns = ('xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" '
          'xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p"')
    main = '\n'.join(['<?xml version="1.0" encoding="UTF-8"?>', f'<model unit="millimeter" xml:lang="en-US" {ns}>',
                      ' <metadata name="Application">BambuStudio-02.09.02.62</metadata>',
                      ' <metadata name="BambuStudio:3mfVersion">1</metadata>', f' <metadata name="Title">{title}</metadata>',
                      ' <resources>', *res, ' </resources>', f' <build p:UUID="{uuid.uuid4()}">', *items, ' </build>', '</model>'])
    ms = '\n'.join(['<?xml version="1.0" encoding="UTF-8"?>', '<config>', *ms_obj, *ms_pl, '  <assemble>', '  </assemble>', '</config>'])
    ct = ('<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n'
          ' <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n'
          ' <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n'
          ' <Default Extension="png" ContentType="image/png"/>\n <Default Extension="gcode" ContentType="text/x.gcode"/>\n</Types>')
    rr = ('<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n'
          ' <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n</Relationships>')
    si = ('<?xml version="1.0" encoding="UTF-8"?>\n<config>\n  <header>\n    <header_item key="X-BBL-Client-Type" value="slicer"/>\n'
          '    <header_item key="X-BBL-Client-Version" value="02.09.02.62"/>\n  </header>\n</config>')
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml', ct); z.writestr('_rels/.rels', rr)
        z.writestr('3D/3dmodel.model', main); z.writestr('3D/_rels/3dmodel.model.rels', '\n'.join(rels))
        for k, c in files.items():
            z.writestr(k, c)
        z.writestr('Metadata/project_settings.config', json.dumps(cfg, indent=4))
        z.writestr('Metadata/model_settings.config', ms)
        z.writestr('Metadata/cut_information.xml', '\n'.join(cut))
        z.writestr('Metadata/slice_info.config', si)
        z.writestr('Metadata/filament_sequence.json', json.dumps(seq))


def nice(s):
    return s.replace(' ', '-')


if __name__ == '__main__':
    (OUT / 'STL').mkdir(parents=True, exist_ok=True)
    (OUT / '3MF_Plateaux').mkdir(parents=True, exist_ok=True)
    allplates, layout = [], {}
    for num, fname, title, rows in PLATES:
        placed, ok, w, h = pack(rows)
        fils = {INFO[k]['fil'] for k, *_ in placed}
        assert len(fils) == 1, (fname, fils)
        fil = fils.pop()
        print(f'P{num:02d} {fname:26s} {FIL[fil][0]:16s} {w:6.1f} x {h:6.1f}  {"OK" if ok else "TROP GRAND"}')
        assert ok
        objs = []
        for k, rot, x, y in placed:
            v, f = load(k, rot)
            stl = f'P{num:02d}_{nice(INFO[k]["name"])}_{FIL[fil][0]}_V8-7.stl'
            write_stl(OUT / 'STL' / stl, v, f)
            objs.append((k, INFO[k]['name'], stl, fil, v, f, x, y))
        layout[num] = dict(name=fname, title=title, fil=fil, items=[(k, rot, x, y) for k, rot, x, y in placed])
        pname = f'P{num:02d} {title} - {FIL[fil][0]}'
        build_3mf(OUT / '3MF_Plateaux' / f'Belze_V8-7_P{num:02d}_{fname}_{FIL[fil][0]}.3mf', [(pname, objs)], f'Belze V8 - {title}')
        allplates.append((pname, objs))
    build_3mf(OUT / 'Belze_V8-7_Prison_General.3mf', allplates, 'Belze V8-7 - La prison (toutes les pieces)')
    json.dump(layout, open(OUT / 'layout.json', 'w'), indent=1)
    print('fini')
