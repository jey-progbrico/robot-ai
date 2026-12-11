// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Démarrage ============
const TERMS_V = 1; // version des conditions : l'augmenter les fait relire et accepter une fois
let wakeLock = null;
async function keepAwake() { try { wakeLock = await navigator.wakeLock.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && mode !== 'off') keepAwake(); });
let wzStep = 0;
function wzShow(n) {
  wzStep = n; document.querySelectorAll('#wiz .wz-step').forEach(el => el.classList.toggle('on', +el.dataset.step === n));
  document.querySelectorAll('#wiz .wz-dot').forEach((d, i) => d.classList.toggle('on', i <= n));
  $('wzNext').textContent = n === 0 ? 'J’ai 18 ans ou plus, j’assume' : n === 3 ? 'Réveiller la bête' : (n === 1 && !cfg.keyFree && !cfg.groqKey && !cfg.apiKey ? 'Plus tard' : 'Continuer');
  $('wzBack').textContent = n === 0 ? 'Non merci' : 'Retour';
  setEmotion(['sceptique', 'malicieux', 'reflechit', 'content'][n] || 'sceptique', 600000);
  $('wiz').style.setProperty('--skin', /^#/.test(cfg.lid || '') ? cfg.lid : LID_COLORS[cfg.lid] || LID_COLORS.olive); wzEyeLoop();
  ['wzKeyFree', 'wzGroq'].forEach(id => { const i = $(id); i.value = ''; i.placeholder = cfg[i.dataset.key] ? 'Clé enregistrée ✓' : (id === 'wzGroq' ? 'Colle la clé Groq ici' : 'Colle ta clé ici'); });
  paintMemFile();
  $('wzName').value = cfg.name; $('wzCity').value = cfg.city; $('wzFiche').value = cfg.fiche;
  wzSexPaint();
  swatches($('wzIris'), IRIS_COLORS, IRIS_NAMES, 'iris', () => wzShow(wzStep));
  swatches($('wzLid'), LID_COLORS, LID_NAMES, 'lid', () => wzShow(wzStep));
}
function wzSexPaint() {
  const sx = $('wzSex'); sx.innerHTML = '';
  for (const sex of ['homme', 'femme']) {
    const v = DEFAULT_VOICES[sex], tag = 'sex-' + sex, row = document.createElement('div'); row.className = 'sx-row' + ((cfg.sex || 'homme') === sex ? ' sel' : '');
    row.innerHTML = `<button class="sx-pill">${playing === tag ? '♪' : '▶'}</button><button class="sx-lbl" style="background:none;border:0;color:inherit;font:inherit;text-align:left;flex:1;padding:0 10px">${sex === 'homme' ? 'Un homme' : 'Une femme'}<br><span class="hint">${stTxt(candOf(v.k).id, tag)}</span></button><span class="sx-check">✓</span>`;
    row.children[0].onclick = async () => { const p = previewVoice(v, tag); wzSexPaint(); await p; wzSexPaint(); };
    row.children[1].onclick = () => { cfg.sex = sex; saveCfg(); try { applyDroid(); } catch {} preparePiper(); wzSexPaint(); };
    sx.appendChild(row);
  }
}
function openWizard() { $('wiz').classList.add('on'); wzShow(0); }
$('wzName').oninput = () => { cfg.name = $('wzName').value.trim(); saveCfg(); };
$('wzCity').oninput = () => { cfg.city = $('wzCity').value.trim(); saveCfg(); ambient = null; ambientAt = 0; };
$('wzFiche').oninput = () => { cfg.fiche = $('wzFiche').value; saveCfg(); };
$('wzBack').onclick = () => {
  if (wzStep === 0) { $('wiz').querySelector('.wz-warn p:last-child').textContent = 'Pas de souci. Je ne suis pas fait pour toi, et franchement, ça me va. Tu peux fermer cette page.'; setEmotion('triste', 600000); return; }
  wzShow(wzStep - 1);
};
// l'œil vivant en haut de l'assistant : copie de l'œil dessiné derrière
let wzEyeOn = false;
function wzEyeLoop() {
  if (wzEyeOn) return; wzEyeOn = true;
  const c = $('wzEye'), g = c.getContext('2d'), r = window.devicePixelRatio || 1;
  c.width = c.clientWidth * r || 264; c.height = c.clientHeight * r || 264;
  const step = () => {
    if (!$('wiz').classList.contains('on')) { wzEyeOn = false; return; }
    const f = eye.face, k = canvas.width / innerWidth;
    if (f && f.R) { const half = f.R * 1.36; g.clearRect(0, 0, c.width, c.height); g.drawImage(canvas, (f.x - half) * k, (f.y - half) * k, half * 2 * k, half * 2 * k, 0, 0, c.width, c.height); }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
$('wzNext').onclick = () => {
  if (wzStep === 0) { cfg.adult = true; cfg.terms = TERMS_V; saveCfg(); if (cfg.wizardDone && (cfg.keyFree || cfg.groqKey || cfg.apiKey)) { $('wiz').classList.remove('on'); setEmotion('malicieux', 2000); return; } }
  if (wzStep < 3) return wzShow(wzStep + 1);
  cfg.wizardDone = true; saveCfg(); $('wiz').classList.remove('on');
  if (!booted) bootBelze(true); else { setEmotion('content', 2000); say(cfg.name ? `${cfg.name}. Bon. Faudra faire avec.` : 'Bon. Tu m’as réveillé. Tu vas le regretter. Un peu.', 2400); }
};
$('wzAgain').onclick = () => { closeSettings(); openWizard(); };
$('wzTerms').onclick = () => openSettings('conditions');
if (!cfg.adult || (cfg.terms || 0) < TERMS_V || (!cfg.wizardDone && !cfg.keyFree && !cfg.apiKey && !cfg.groqKey)) openWizard();
const installed = () => matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches || navigator.standalone;
let installEvt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $('installRow').hidden = false; });
addEventListener('appinstalled', () => { installEvt = null; $('installRow').hidden = true; });
$('installBtn').onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('installRow').hidden = true; };
// Démarrage : plus d'écran « Réveiller le grognon » à chaque ouverture. Belzé démarre tout seul ;
// ce qui exige un geste (son si le navigateur le bloque, plein écran, fichier mémoire) se débloque à la première touche, n'importe où.
let booted = false;
function bootBelze(gesture) {
  if (booted) return; booted = true;
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {}
  resumeMemFile(false);
  keepAwake(); ensurePlay(); initMicCtx(); mode = 'sleep'; awake = true; stim(); setEmotion('content', 1500); say(pick(['Ouais. Je suis réveillé.', 'Quoi encore ?', 'Bon. Me voilà.']).replace('réveillé', gx('réveillé', 'réveillée')), 1800);
  startCamera(); startWake(); initDroid(); preparePiper(); ambientWeather();
  if (!SR) setStatus('Garde le doigt sur mon œil pour me parler');
  // dans l'appli : une fois par jour, regarder si une nouvelle version de la coquille est publiée
  if (NATIVE && store.get('belze.apkCheck', '') !== today()) setTimeout(async () => { store.set('belze.apkCheck', today()); const st = await apkStatus(); if (st && st.nouvelle) { apkSt = st; setStatus('Nouvelle version de l’appli : Réglages › Mettre à jour'); } }, 15000);
  if (gesture) firstTouch();
  else setTimeout(() => { if (playCtx && playCtx.state === 'suspended') setStatus('Touche l’écran une fois pour que je puisse parler'); }, 1500);
}
let touched = false;
async function firstTouch() {
  if (touched) return; touched = true;
  ensurePlay(); try { playCtx && playCtx.resume(); } catch {}
  if (/Touche l’écran une fois/.test(statusEl.textContent)) setStatus('');
  if (!installed()) { try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch {} }
  // Chrome sur Android oublie l'autorisation du fichier mémoire à chaque ouverture : on ne la redemande
  // qu'une fois par semaine, et seulement s'il y a de nouveaux souvenirs à recopier (ils restent de toute façon dans le téléphone)
  { const last = store.get('belze.memFileOk', 0); resumeMemFile(!memory.length || (memStamp > last + 3000 && Date.now() - last > 7 * 864e5)); }
}
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { if (booted) firstTouch(); }, { capture: true });
// réglages déjà faits : on démarre directement, sans page d'accueil
if (!$('wiz').classList.contains('on')) bootBelze(false);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
if (location.hash === '#demo') window.robotDemo = { local, gameVoice, lifeVoice, geminiStream, reminders: () => reminders, parseWhen, annivToday, getGame: () => game && game.name, scores: () => scores, bodyVoice, bodyMove, bodyMsg, bodySim: (on) => { cfg.bodySim = !!on; }, startEco: (t) => startEco(t), memToMd, mdToMem, tidyMemory, memRemember, setEmotion, showSym, takePhoto, meteo, ambientWeather, eye, setMode: (m) => { mode = m; }, wake, sleepNow, setAmbient: (a) => { ambient = a; ambientAt = Date.now(); } };
