import sys; sys.path.insert(0,'.')
from assemble import *
# V8-5 : plage TILT (−35 / +4) + 2° de marge, 4 tailles de téléphone (80 de large max)
PH = [(140.0, 68.0, 7.0), (150.0, 75.0, 10.0), (166.0, 80.0, 13.0), (170.0, 80.0, 9.0)]
tilts = sys.argv[1:] and [float(t) for t in sys.argv[1:]] or [TILT[0] - 2, TILT[0], -20, 0, TILT[1], TILT[1] + 2]
for tilt in tilts:
    for ph in PH:
        A, F = build(0, tilt, ph)
        names = ['stele', 'machoire_d', 'machoire_g', 'molette0', 'molette1', 'roue', 'axe_incl']
        W = {k: A[k][0].transform(A[k][1]) for k in names + ['tambour', 'couvercle', 'capuchon0', 'capuchon1']}
        tel = F['telephone'][0].transform(F['telephone'][1]); c7 = F['c0007'][0].transform(F['c0007'][1])
        bad = []
        for a in names + ['*tel']:
            ma = tel if a == '*tel' else W[a]
            for b in ['tambour', 'couvercle', 'capuchon0', 'capuchon1']:
                v = (ma ^ W[b]).volume()
                if v > 0.05: bad.append(f'{a}/{b} {v:.1f}')
        for a in names:
            v = (W[a] ^ c7).volume()
            if v > 0.05: bad.append(f'{a}/c0007 {v:.1f}')
        print(f'inclinaison {tilt:+.0f}° tel {ph} :', 'ok' if not bad else ' ; '.join(bad))
