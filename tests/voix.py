# Vérifie que les phrases types vont au bon endroit (téléphone, jeu ou IA).
# Lancé par GitHub à chaque modification de index.html : python tests/voix.py
import asyncio, json, os, subprocess, sys, time
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = next((p for p in ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'] if os.path.exists(p)), None)

async def main():
    phrases = json.load(open(os.path.join(ROOT, 'tests', 'phrases.json'), encoding='utf-8'))
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8799', '--directory', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    fails = []
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path=CHROME) if CHROME else await p.chromium.launch()
            c = await b.new_context(service_workers='block'); pg = await c.new_page()
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('http://localhost:8799/index.html#demo')
            await pg.evaluate("localStorage.clear(); localStorage.setItem('belze.cfg', JSON.stringify({keyFree:'x', v:2, wizardDone:true, camera:false}))")
            await pg.reload(); await pg.wait_for_timeout(800)
            for q, exp in phrases:
                if q.startswith('!corps'):   # « !corps 1 » / « !corps 0 » : branche ou débranche le corps virtuel
                    await pg.evaluate(f"robotDemo.bodySim({q.split()[1]})"); continue
                r = json.loads(await pg.evaluate(f"robotDemo.local({json.dumps(q)}).then(r => JSON.stringify(r))"))
                g = await pg.evaluate("robotDemo.getGame()")
                ok = (r is None) if exp == 'ia' else (g == exp[4:]) if exp.startswith('jeu:') else (r is not None and exp[1:] in (r.get('say') or ''))
                print(('OK  ' if ok else 'ÉCHEC') + f' {q!r} -> {r} {g or ""}')
                if not ok: fails.append(q)
            if errs: fails.append('erreurs de page : ' + ' | '.join(errs[:3]))
            await b.close()
    finally:
        srv.kill()
    n = len([p for p in phrases if not p[0].startswith('!')])
    print(f'\n{n - len(fails)} / {n} réussies')
    sys.exit(1 if fails else 0)

asyncio.run(main())
