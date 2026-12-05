// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Démarrage ============
let wakeLock = null;
async function keepAwake() { try { wakeLock = await navigator.wakeLock.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && mode !== 'off') keepAwake(); });
let wzStep = 0;
function wzShow(n) {
  wzStep = n; document.querySelectorAll('#wiz .wz-step').forEach(el => el.classList.toggle('on', +el.dataset.step === n));
  document.querySelectorAll('#wiz .wz-dot').forEach((d, i) => d.classList.toggle('on', i <= n));
  $('wzBack').style.visibility = n ? 'visible' : 'hidden';
  $('wzNext').textContent = n === 2 ? 'Réveiller Louis' : (n === 0 && !cfg.keyFree && !cfg.groqKey && !cfg.apiKey ? 'Plus tard' : 'Continuer');
  ['wzKeyFree', 'wzGroq'].forEach(id => { const i = $(id); i.value = ''; i.placeholder = cfg[i.dataset.key] ? 'Clé enregistrée ✓' : (id === 'wzGroq' ? 'Colle la clé Groq ici' : 'Colle ta clé ici'); });
  paintMemFile();
  $('wzName').value = cfg.name; $('wzCity').value = cfg.city; $('wzFiche').value = cfg.fiche;
  wzSexPaint();
  swatches($('wzIris'), IRIS_COLORS, IRIS_NAMES, 'iris', () => wzShow(wzStep));
}
function wzSexPaint() {
  const sx = $('wzSex'); sx.innerHTML = '';
  for (const sex of ['homme', 'femme']) {
    const v = DEFAULT_VOICES[sex], tag = 'sex-' + sex, row = document.createElement('div'); row.className = 'sx-row' + ((cfg.sex || 'homme') === sex ? ' sel' : '');
    row.innerHTML = `<button class="sx-pill">${playing === tag ? '♪' : '▶'}</button><button class="sx-lbl" style="background:none;border:0;color:inherit;font:inherit;text-align:left;flex:1;padding:0 10px">${sex === 'homme' ? 'Un homme' : 'Une femme'}<br><span class="hint">${stTxt(candOf(v.k).id, tag)}</span></button><span class="sx-check">✓</span>`;
    row.children[0].onclick = async () => { const p = previewVoice(v, tag); wzSexPaint(); await p; wzSexPaint(); };
    row.children[1].onclick = () => { cfg.sex = sex; saveCfg(); preparePiper(); wzSexPaint(); };
    sx.appendChild(row);
  }
}
function openWizard() { $('wiz').classList.add('on'); wzShow(0); }
$('wzName').oninput = () => { cfg.name = $('wzName').value.trim(); saveCfg(); };
$('wzCity').oninput = () => { cfg.city = $('wzCity').value.trim(); saveCfg(); ambient = null; ambientAt = 0; };
$('wzFiche').oninput = () => { cfg.fiche = $('wzFiche').value; saveCfg(); };
$('wzBack').onclick = () => wzShow(Math.max(0, wzStep - 1));
$('wzNext').onclick = () => {
  if (wzStep < 2) return wzShow(wzStep + 1);
  cfg.wizardDone = true; saveCfg(); $('wiz').classList.remove('on');
  if ($('start').style.display !== 'none') $('startBtn').click(); else { setEmotion('content', 2000); say(cfg.name ? `${cfg.name}. Bon. Faudra faire avec.` : 'Bon. C’est parti, puisqu’il le faut.', 2400); }
};
$('wzAgain').onclick = () => { closeSettings(); openWizard(); };
if (!cfg.wizardDone && !cfg.keyFree && !cfg.apiKey && !cfg.groqKey) openWizard();
const installed = () => matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches || navigator.standalone;
let installEvt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $('installRow').hidden = false; });
addEventListener('appinstalled', () => { installEvt = null; $('installRow').hidden = true; });
$('installBtn').onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('installRow').hidden = true; };
$('startBtn').onclick = async () => {
  $('start').style.display = 'none';
  if (!installed()) { try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch {} }
  // Chrome sur Android oublie l'autorisation du fichier mémoire à chaque ouverture : on ne la redemande
  // qu'une fois par semaine, et seulement s'il y a de nouveaux souvenirs à recopier (ils restent de toute façon dans le téléphone)
  { const last = store.get('louis.memFileOk', 0); resumeMemFile(!memory.length || (memStamp > last + 3000 && Date.now() - last > 7 * 864e5)); } try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {}
  keepAwake(); ensurePlay(); initMicCtx(); mode = 'sleep'; awake = true; stim(); setEmotion('content', 1500); say(pick(['Ouais. Je suis réveillé.', 'Quoi encore ?', 'Bon. Me voilà.']).replace('réveillé', gx('réveillé', 'réveillée')), 1800);
  startCamera(); startWake(); initDroid(); preparePiper(); ambientWeather();
  if (!SR) setStatus('Garde le doigt sur mon œil pour me parler');
};
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
if (location.hash === '#demo') window.robotDemo = { local, gameVoice, lifeVoice, geminiStream, reminders: () => reminders, parseWhen, annivToday, getGame: () => game && game.name, scores: () => scores, bodyVoice, bodyMove, bodyMsg, startEco: (t) => startEco(t), memToMd, mdToMem, tidyMemory, memRemember, setEmotion, showSym, takePhoto, meteo, ambientWeather, eye, setMode: (m) => { mode = m; }, wake, sleepNow, setAmbient: (a) => { ambient = a; ambientAt = Date.now(); } };
