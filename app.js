// Fichier assemblé automatiquement depuis js/ : ne pas modifier ici, modifier js/ puis lancer node outils/assembler.mjs
// ---------- js/01-reglages-memoire.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Réglages & mémoire ============
const DEFAULTS = { apiKey: '', keyFree: '', groqKey: '', budget: 2, voice: 'Puck', model: 'gemini-3.1-flash-live-preview', fiche: '', idleSec: 12, wake: true, subs: false, half: true, mirror: false, clock: true, mouth: true,
  theme: 'ambre', city: '', eco: true, voiceEngine: 'tom', droid: 'protocolaire', eyes: 'led', geminiModel: '', groqModel: '', name: '', wizardDone: false, bodySim: false, bodyAuto: true, bodyLeds: true, bodyTurnMs: 450, camera: true, seeExpr: true, seeGest: true, seeVisit: true, seeMove: true, seeLight: true, seeObj: true, seeAI: false, seeAIMin: 10, pause: 'normal', pMetier: '', pPassions: '', pProjets: '', pTon: '', bips: true, haUrl: '', haToken: '', perso: 'taquin', bavard: 'normal', needs: 'normal', morning: true, fetes: true, kid: false, kidBed: '20:30', kidPin: '', annivs: '', ear: 'navigateur', llm: 'off', llmSize: 'leger', iris: 'turquoise', lid: 'olive', mlsSpk: 0 };
const VOICES = ['Puck','Charon','Kore','Fenrir','Aoede','Leda','Orus','Zephyr','Enceladus','Iapetus','Umbriel','Algieba','Despina','Achird','Sadachbia','Sulafat','Algenib','Gacrux','Rasalgethi','Alnilam','Schedar','Sadaltager','Zubenelgenubi'];
const THEMES = { ambre: '#FFB547', cyan: '#4FE3FF', menthe: '#5CF2B0', lilas: '#C4A0FF', corail: '#FF8A6B', blanc: '#E8F1FF' };
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
let cfg = { ...DEFAULTS, ...store.get('louis.cfg', {}) };
if (cfg.droid === 'rauque') cfg.droid = 'grave'; // ancien effet remplacé (05/12)
if (cfg.haToken && !cfg.haUrl) cfg.haUrl = location.origin + '/ha'; // ancien réglage : relais personnel
if ((cfg.v || 0) < 2) { cfg.v = 2; cfg.subs = false; cfg.eco = true; if (/3\.8/.test(cfg.model)) cfg.model = DEFAULTS.model; store.set('louis.cfg', cfg); }
let memory = store.get('louis.memory', []);
const MEM_CATS = [['famille', 'Famille et proches'], ['lieux', 'Lieux'], ['gouts', 'Goûts'], ['projets', 'Projets'], ['maison', 'Maison et objets'], ['habitudes', 'Habitudes'], ['divers', 'Divers']];
const CAT_NAME = Object.fromEntries(MEM_CATS);
const PROFILE = [['name', 'Prénom'], ['city', 'Ville'], ['pMetier', 'Métier ou occupation'], ['pPassions', 'Passions'], ['pProjets', 'Projets en cours'], ['pTon', 'Comment me parler'], ['fiche', 'Autre']];
function guessCat(m) {
  const t = norm(m.fait); let cat = 'divers', qui = '';
  if (/\b(fils|fille|femme|mari|epou|compagn|copine|copain|beau-|belle-|frere|soeur|mere|pere|maman|papa|enfant|bebe|neveu|niece|oncle|tante|cousin|grand-|famille|ami|amie|pote|collegue|chien|chat)/.test(t)) cat = 'famille';
  else if (/\b(habite|vit a|vit en|travaille a|ville|quartier|region|adresse|vacances a)\b/.test(t)) cat = 'lieux';
  else if (/\b(aime|adore|deteste|prefere|fan de|favori|n.aime pas)\b/.test(t)) cat = 'gouts';
  else if (/\b(projet|construit|fabrique|developpe|travaille sur|robot|application)\b/.test(t)) cat = 'projets';
  else if (/\b(garage|atelier|jardin|salon|cuisine|chambre|imprimante|voiture|ordinateur|panneaux)\b/.test(t)) cat = 'maison';
  else if (/\b(tous les|chaque|le matin|le soir|d.habitude|souvent|se leve|se couche)\b/.test(t)) cat = 'habitudes';
  if (cat === 'famille') { const me = norm(cfg.name || ''); const w = (m.fait.match(/\b[A-ZÉÈÀÂÎÔÛÇ][a-zéèêëàâîïôûüç-]+/g) || []).filter(x => !['Le', 'La', 'Les', 'Il', 'Elle', 'Son', 'Sa', 'Ses', 'Mon', 'Ma', 'Mes', 'Un', 'Une'].includes(x) && norm(x) !== me); qui = w[0] || ''; }
  return { fait: m.fait, cat, qui, date: m.date || today() };
}
const today = () => new Date().toLocaleDateString('sv-SE');
if (memory.some(m => !m.cat)) { memory = memory.map(m => m.cat ? m : guessCat(m)); store.set('louis.memory', memory); store.set('louis.memAutoTidy', 1); }
let memStamp = store.get('louis.memStamp', 0);
function saveMem(fromFile) { store.set('louis.memory', memory); if (!fromFile) { memStamp = Date.now(); store.set('louis.memStamp', memStamp); scheduleMemFile(); } }

// ---- Fichier mémoire « louis-memoire.md » sur le téléphone ----
const FSA = 'showSaveFilePicker' in window && 'showOpenFilePicker' in window;
const idb = (mode, fn) => new Promise((ok, ko) => { const r = indexedDB.open('louis', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onerror = () => ko(r.error); r.onsuccess = () => { const tx = r.result.transaction('kv', mode), st = tx.objectStore('kv'), q = fn(st); tx.oncomplete = () => ok(q && q.result); tx.onerror = () => ko(tx.error); }; });
let memFile = null, memFileState = FSA ? 'none' : 'unsupported', memFileAt = 0, memFileTimer = null;
const fileTypes = [{ description: 'Mémoire de Louis', accept: { 'text/markdown': ['.md'] } }];
function memToMd() {
  const L = ['# Mémoire de Louis', '', '> Fichier tenu à jour par Louis. Tu peux le lire et le modifier : il le relit au démarrage.', `> Dernière mise à jour : ${new Date().toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}`, '', '## Ma fiche'];
  for (const [k, lab] of PROFILE) L.push(`- ${lab} : ${String(cfg[k] || '').replace(/\s*\n\s*/g, ' / ')}`);
  for (const [c, lab] of MEM_CATS) {
    const items = memory.filter(m => m.cat === c); if (!items.length) continue;
    L.push('', '## ' + lab);
    const free = items.filter(m => !m.qui), people = [...new Set(items.filter(m => m.qui).map(m => m.qui))];
    for (const m of free) L.push('- ' + m.fait);
    for (const p of people) { L.push('### ' + p); for (const m of items.filter(x => x.qui === p)) L.push('- ' + m.fait); }
  }
  return L.join('\n') + '\n';
}
function mdToMem(md) {
  const out = [], prof = {}, old = new Map(memory.map(m => [norm(m.fait), m.date]));
  let sec = '', qui = '';
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trim();
    if (/^##\s/.test(line) && !/^###/.test(line)) { const h = norm(line.slice(3)); sec = /fiche/.test(h) ? 'fiche' : (MEM_CATS.find(([, lab]) => norm(lab) === h || h.startsWith(norm(lab).split(' ')[0])) || ['divers'])[0]; qui = ''; continue; }
    if (/^###\s/.test(line)) { qui = line.slice(4).trim(); continue; }
    const m = line.match(/^[-*]\s+(.*)$/); if (!m || !sec) continue;
    if (sec === 'fiche') { const kv = m[1].match(/^([^:]+?)\s*:\s*(.*)$/); if (kv) { const f = PROFILE.find(([, lab]) => norm(lab) === norm(kv[1])); if (f) prof[f[0]] = kv[2].trim(); } continue; }
    const fait = m[1].trim(); if (fait) out.push({ fait, cat: sec, qui, date: old.get(norm(fait)) || today() });
  }
  return { memory: out, profile: prof };
}
function applyMd(md) {
  const d = mdToMem(md); if (!d.memory.length && !Object.keys(d.profile).length) return false;
  memory = d.memory; Object.assign(cfg, d.profile); saveCfg(true); saveMem(true); return true;
}
function scheduleMemFile() { clearTimeout(memFileTimer); memFileTimer = setTimeout(writeMemFile, 1500); }
async function writeMemFile() {
  if (!memFile) return;
  try {
    if ((await memFile.queryPermission({ mode: 'readwrite' })) !== 'granted') { memFileState = 'needperm'; paintMemFile(); return; }
    const w = await memFile.createWritable(); await w.write(memToMd()); await w.close();
    memFileState = 'ok'; memFileAt = Date.now(); memStamp = memFileAt; store.set('louis.memStamp', memStamp); store.set('louis.memFileOk', memFileAt); paintMemFile();
  } catch (e) { memFileState = 'error'; paintMemFile(); logEx({ err: 'fichier mémoire : ' + String(e.message || e).slice(0, 120) }); }
}
async function useMemFile(handle, readIt) {
  memFile = handle; await idb('readwrite', st => st.put(handle, 'memFile'));
  if (readIt) { const f = await handle.getFile(); applyMd(await f.text()); }
  await writeMemFile(); refreshSettings();
}
async function createMemFile() {
  try { await useMemFile(await showSaveFilePicker({ suggestedName: 'louis-memoire.md', types: fileTypes }), false); } catch {}
}
async function openMemFile() {
  try { const [h] = await showOpenFilePicker({ types: fileTypes, multiple: false });
    if (memory.length && !confirm(`Remplacer les ${memory.length} souvenirs actuels par ceux de cette copie ?`)) return;
    await useMemFile(h, true); } catch {}
}
// au démarrage (geste de l'utilisateur) : réautoriser le fichier et le relire s'il a été modifié à la main
async function resumeMemFile(gesture) {
  if (!FSA) return;
  try {
    if (!memFile) memFile = await idb('readonly', st => st.get('memFile')) || null;
    if (!memFile) { memFileState = 'none'; paintMemFile(); return; }
    let p = await memFile.queryPermission({ mode: 'readwrite' });
    if (p !== 'granted' && gesture) p = await memFile.requestPermission({ mode: 'readwrite' });
    if (p !== 'granted') { memFileState = 'needperm'; paintMemFile(); return; }
    const f = await memFile.getFile();
    if (f.lastModified > memStamp + 3000 && f.size) { applyMd(await f.text()); memStamp = f.lastModified; store.set('louis.memStamp', memStamp); }
    memFileState = 'ok'; memFileAt = f.lastModified; paintMemFile(); refreshSettings();
  } catch (e) { memFileState = 'error'; paintMemFile(); }
}
function paintMemFile() {
  const box = $('memFileBox'), foot = $('memFileFoot'), wz = $('wzMemBox'); if (!box) return;
  const at = memFileAt ? new Date(memFileAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
  let html = '', ft = '';
  const n = memory.length, here = `<div class="sx-row"><span class="sx-lbl">Dans le téléphone</span><span class="sx-val">${n} souvenir${n > 1 ? 's' : ''} ✓</span></div>`;
  const get = `<button class="sx-row sx-link" data-mf="open">Récupérer mes souvenirs depuis une copie</button>`;
  if (memFileState === 'unsupported') { html = here; ft = 'Louis garde ses souvenirs dans le téléphone. Ce navigateur ne permet pas de tenir une copie à jour dans un fichier : utilise « Sauvegarder tout » en bas de cette page de temps en temps.'; }
  else if (memFileState === 'ok') { html = here + `<div class="sx-row"><span class="sx-lbl">Copie de secours</span><span class="sx-val">à jour ✓ ${at}</span></div>` + get; ft = 'Louis se sert des souvenirs gardés dans le téléphone, et en recopie une copie de secours dans le fichier louis-memoire.md. Si un jour ils disparaissent (données de Chrome effacées, nouveau téléphone), touche « Récupérer mes souvenirs depuis une copie » et choisis ce fichier.'; }
  else if (memFileState === 'needperm') { html = here + `<button class="sx-row sx-link" data-mf="perm">Mettre la copie de secours à jour<span class="sx-val">à faire</span></button>` + get; ft = 'Tes souvenirs sont bien dans le téléphone. Seule la copie de secours (le fichier) attend : Chrome demande l’accès à chaque ouverture, alors Louis ne le redemande tout seul qu’une fois par semaine. Touche le bouton pour la mettre à jour maintenant.'; }
  else if (memFileState === 'error') { html = here + `<div class="sx-row"><span class="sx-lbl">Copie de secours introuvable</span></div><button class="sx-row sx-link" data-mf="create">Créer une nouvelle copie de secours</button>` + get; ft = 'Le fichier a peut-être été déplacé ou supprimé. Tes souvenirs sont toujours dans le téléphone.'; }
  else { html = here + `<button class="sx-row sx-link" data-mf="create">Créer une copie de secours<span class="sx-val">recommandé</span></button>` + get; ft = 'Louis garde ses souvenirs dans le téléphone. Si tu effaces les données de Chrome ou si tu changes de téléphone, ils disparaissent : une copie de secours (un fichier, par exemple dans Documents) permet de tout récupérer.'; }
  box.innerHTML = html; foot.textContent = ft;
  if (wz) { wz.innerHTML = memFileState === 'ok' ? `<div class="sx-row"><span class="sx-lbl">Copie de secours</span><span class="sx-val">✓</span></div>` : memFileState === 'unsupported' ? `<div class="sx-row"><span class="sx-lbl hint">Mémoire gardée dans le navigateur</span></div>` : `<button class="sx-row sx-link" data-mf="create">Créer une copie de secours de ses souvenirs</button><button class="sx-row sx-link" data-mf="open">Récupérer mes souvenirs depuis une copie</button>`; }
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-mf]'); if (!b) return; const a = b.dataset.mf; if (a === 'create') createMemFile(); else if (a === 'open') openMemFile(); else resumeMemFile(true); });

// ---- Rangement de la mémoire (fusion, regroupement, tri) par l'IA ----
async function tidyMemory(manual) {
  if (memory.length < 2) return manual ? 'rien à ranger' : '';
  const body = { contents: [{ role: 'user', parts: [{ text: `Voici la mémoire d'un petit robot de bureau sur son utilisateur${cfg.name ? ' (' + cfg.name + ')' : ''}, en JSON. Range-la :
- fusionne les doublons et ce qui dit la même chose ;
- pour une même personne, regroupe en une ou deux lignes courtes (ex. « beau-fils, 12 ans, aime le foot ») avec son prénom dans "qui" ;
- en cas de contradiction, garde l'information la plus récente (champ date) ;
- supprime ce qui est périmé ou sans intérêt durable ;
- phrases très courtes, en français, sans répéter le prénom de la personne dans "fait" ;
- au maximum 45 éléments ; catégories autorisées : ${MEM_CATS.map(c => c[0]).join(', ')}.
Réponds uniquement en JSON : {"souvenirs":[{"cat":"…","qui":"…","fait":"…"}]}
${JSON.stringify(memory.map(({ fait, cat, qui, date }) => ({ fait, cat, qui, date })))}` }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.2 } };
  let j = null, who = '', model = '', cost = 0, tier = 1;
  try {
    if (cfg.keyFree) ({ j, model } = await geminiKey(cfg.keyFree, ECO_MODELS, body)), who = 'Gemini gratuit (rangement)';
    else if (cfg.apiKey && budgetLeft() > 0) { ({ j, model } = await geminiKey(cfg.apiKey, ECO_MODELS, body)); who = 'Gemini payant (rangement)'; tier = 2; cost = costOf(model, j.usageMetadata); }
    else return manual ? 'il faut une clé Gemini' : '';
    const txt = j.candidates[0].content.parts.map(p => p.text || '').join('');
    const list = (JSON.parse(txt.replace(/^```(json)?|```$/g, '')).souvenirs || []).filter(x => x && x.fait && CAT_NAME[x.cat]).map(x => ({ fait: String(x.fait).trim(), cat: x.cat, qui: String(x.qui || '').trim(), date: today() }));
    if (!list.length || list.length > memory.length + 2) throw new Error('réponse inattendue');
    store.set('louis.memory.bak', { t: Date.now(), memory }); memory = list; saveMem();
    store.set('louis.memTidyAt', Date.now()); addSpend(tier, cost);
    logEx({ heard: '(rangement de la mémoire)', tier, who, model, cost, reply: `${list.length} souvenirs après rangement` });
    refreshSettings(); return `rangé : ${list.length} souvenirs`;
  } catch (e) { logEx({ heard: '(rangement de la mémoire)', err: String(e.message || e).slice(0, 160) }); return manual ? 'rangement impossible' : ''; }
}
function memRemember(fait, cat, qui, remplace) {
  fait = String(fait || '').trim(); if (!fait) return 'rien à retenir';
  cat = CAT_NAME[cat] ? cat : guessCat({ fait }).cat; qui = String(qui || '').trim();
  const words = (t) => new Set(norm(t).split(/[^a-z0-9]+/).filter(w => w.length > 2));
  const sim = (a, b) => { const A = words(a), B = words(b); let n = 0; A.forEach(w => B.has(w) && n++); return n / Math.max(1, Math.min(A.size, B.size)); };
  let i = -1;
  if (remplace) i = memory.findIndex(m => norm(m.fait).includes(norm(remplace)) || sim(m.fait, remplace) > 0.7);
  if (i < 0) i = memory.findIndex(m => m.cat === cat && norm(m.qui) === norm(qui) && sim(m.fait, fait) >= 0.8);
  const item = { fait, cat, qui, date: today() };
  if (i >= 0) { memory[i] = item; saveMem(); return 'mis à jour'; }
  memory.push(item); saveMem(); return 'retenu';
}
const themeColor = () => THEMES[cfg.theme] || THEMES.ambre;
const applyTheme = () => document.documentElement.style.setProperty('--eye', themeColor());
applyTheme();

// ---------- js/02-visage.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Éléments ============
const $ = (id) => document.getElementById(id);
const canvas = $('eyes'), ctx = canvas.getContext('2d');
const statusEl = $('status'), subsEl = $('subs'), cardEl = $('card'), timerEl = $('timer');
const setStatus = (t) => { statusEl.textContent = t || ''; };
const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
function mix(hex, to, k) { // mélange une couleur vers le blanc (to=255) ou le noir (to=0)
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return `rgb(${Math.round(lerp(r, to, k))},${Math.round(lerp(g, to, k))},${Math.round(lerp(b, to, k))})`;
}

// ============ Le visage ============
// open : ouverture des yeux · happy : yeux en « ^ » · brow : sourcils (+ fâché, − triste) · mouth : sourire (+) / moue (−) · mo : bouche ouverte
const EMO = {
  neutre:    { open: 1.00, happy: 0, brow: 0,    browY: 0,     mouth: 0.15, mo: 0,    pupil: 1.0 },
  content:   { open: 1.00, happy: 1, brow: 0,    browY: -0.08, mouth: 0.75, mo: 0.12, pupil: 1.0 },
  rire:      { open: 1.00, happy: 1, brow: 0,    browY: -0.15, mouth: 0.85, mo: 0.55, pupil: 1.0, blush: 1 },
  triste:    { open: 0.80, happy: 0, brow: -0.6, browY: 0.04,  mouth: -0.55, mo: 0,   pupil: 1.1, color: '#6FA8FF' },
  surpris:   { open: 1.25, happy: 0, brow: 0,    browY: -0.32, mouth: 0,    mo: 0.5,  pupil: 0.6 },
  colere:    { open: 0.72, happy: 0, brow: 0.7,  browY: 0.12,  mouth: -0.45, mo: 0.1, pupil: 0.8, color: '#FF5A4A' },
  fatigue:   { open: 0.30, happy: 0, brow: -0.15, browY: 0.16, mouth: 0,    mo: 0.1,  pupil: 1.0 },
  amoureux:  { open: 1.00, happy: 0, brow: 0,    browY: -0.1,  mouth: 0.8,  mo: 0.1,  pupil: 1.0, color: '#FF4F8B', heart: 1, blush: 1 },
  malicieux: { open: 0.62, happy: 0, brow: 0.35, browY: 0.02,  mouth: 0.5,  mo: 0,    pupil: 0.9, asym: 1, smirk: 1, color: '#C08CFF' },
  reflechit: { open: 0.85, happy: 0, brow: 0.1,  browY: -0.05, mouth: 0.05, mo: 0,    pupil: 0.9, asym: 1, lookUp: 1 },
  etourdi:   { open: 1.00, happy: 0, brow: -0.2, browY: -0.1,  mouth: -0.1, mo: 0.1,  pupil: 1.0, spiral: 1, wavy: 1, color: '#9FF5C8' },
  confus:    { open: 0.90, happy: 0, brow: -0.3, browY: -0.1,  mouth: -0.15, mo: 0,   pupil: 0.8, asym: 1, wavy: 1 },
  sceptique: { open: 0.70, happy: 0, brow: 0.25, browY: 0,     mouth: 0,    mo: 0,    pupil: 0.9, asym: 1, smirk: 1 },
  dort:      { open: 0.02, happy: 0, brow: -0.1, browY: 0.2,   mouth: 0,    mo: 0,    pupil: 1.0, dim: 1 }
};
const NUM = ['open', 'happy', 'brow', 'browY', 'mouth', 'mo', 'pupil'];
let awake = true, lastStim = 0, nextIdle = 0, deepSleep = false;
const eye = { hop: 0, wiggle: 0, jitterUntil: 0, tiltX: 0, tiltY: 0, lookX: 0, lookY: 0, tx: 0, ty: 0, blink: 0, nextBlink: 0, winkUntil: 0, winkSide: 'L',
  sym: '', symUntil: 0, thinkAt: 0, emo: 'dort', emoUntil: 0, cur: { ...EMO.dort }, level: 0, mic: 0, faceSeen: 0, wanderAt: 0, face: { x: 0, y: 0, W: 100, H: 120, gap: 80 } };
let mode = 'off'; // off | sleep | connecting | listen | think | speak
function showSym(name, ms = 1300) { eye.sym = name; eye.symUntil = performance.now() + ms; }
function setEmotion(name, ms = 2500) { if (!EMO[name]) return; eye.emo = name; eye.emoUntil = performance.now() + ms; try { bodyEmotion(name); } catch {} }
function baseEmotion() {
  if (mode === 'off' || (mode === 'sleep' && !awake)) return 'dort';
  if (mode === 'think' || mode === 'connecting') return 'reflechit';
  return 'neutre';
}
function resize() { const r = window.devicePixelRatio || 1; canvas.width = innerWidth * r; canvas.height = innerHeight * r; ctx.setTransform(r, 0, 0, r, 0, 0); }
addEventListener('resize', resize); resize();

function heartPath(x, y, s) {
  ctx.beginPath(); ctx.moveTo(x, y + s * 0.75);
  ctx.bezierCurveTo(x - s * 1.25, y - s * 0.05, x - s * 0.75, y - s * 1.05, x, y - s * 0.45);
  ctx.bezierCurveTo(x + s * 0.75, y - s * 1.05, x + s * 1.25, y - s * 0.05, x, y + s * 0.75); ctx.closePath();
}
function starPath(x, y, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath();
}
function drawEye(x, y, W, H, side, blinkK, color, now) {
  const c = eye.cur, glow = c.dim ? 8 : (mode === 'listen' ? 34 : 20);
  ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = glow;
  if (c.spiral) {
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(3, W * 0.08); ctx.lineCap = 'round'; ctx.beginPath();
    const rot = now / 150 * (side === 'L' ? 1 : -1);
    for (let a = 0; a < Math.PI * 6; a += 0.15) { const r = (a / (Math.PI * 6)) * W * 0.52, px = x + Math.cos(a + rot) * r, py = y + Math.sin(a + rot) * r; a ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke(); ctx.restore(); return;
  }
  if (c.heart) {
    const k = 1 + Math.sin(now / 150) * 0.07;
    const g = ctx.createRadialGradient(x - W * 0.15, y - W * 0.2, 0, x, y, W * 0.8);
    g.addColorStop(0, mix(color, 255, 0.5)); g.addColorStop(1, color);
    ctx.fillStyle = g; heartPath(x, y, W * 0.6 * k * (1 - blinkK * 0.8)); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(x - W * 0.22, y - W * 0.22, W * 0.07, 0, Math.PI * 2); ctx.fill();
    ctx.restore(); return;
  }
  const winking = now < eye.winkUntil && side === eye.winkSide;
  const happy = winking ? 1 : c.happy;
  const open = c.open * (1 - blinkK);
  ctx.strokeStyle = color; ctx.lineCap = 'round';
  if (happy > 0.5) { // yeux qui sourient « ^ »
    ctx.lineWidth = W * 0.16; ctx.beginPath();
    ctx.moveTo(x - W * 0.42, y + H * 0.12); ctx.quadraticCurveTo(x, y - H * 0.5, x + W * 0.42, y + H * 0.12); ctx.stroke();
    ctx.restore(); return;
  }
  if (open < 0.09) { // yeux fermés
    ctx.lineWidth = W * 0.1; ctx.globalAlpha = c.dim ? 0.55 : 1; ctx.beginPath();
    ctx.moveTo(x - W * 0.42, y); ctx.quadraticCurveTo(x, y + H * 0.14, x + W * 0.42, y); ctx.stroke();
    ctx.restore(); return;
  }
  const w = W * (1 + Math.max(0, c.open - 1) * 0.35), h = H * open, r = Math.min(w, h) * 0.44;
  const g = ctx.createRadialGradient(x - w * 0.18, y - h * 0.25, 0, x, y, Math.max(w, h) * 0.75);
  g.addColorStop(0, mix(color, 255, 0.55)); g.addColorStop(0.55, color); g.addColorStop(1, mix(color, 0, 0.25));
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, r); ctx.fill();
  ctx.shadowBlur = 0; ctx.clip();
  // pupille + reflets
  const px = x + eye.lookX * w * 0.2 + (c.lookUp ? w * 0.12 : 0), py = y + eye.lookY * h * 0.16 - (c.lookUp ? h * 0.18 : 0);
  const pr = Math.min(w * 0.3, H * 0.34) * c.pupil;
  ctx.fillStyle = 'rgba(8,12,18,0.82)'; ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.beginPath(); ctx.arc(px - pr * 0.38, py - pr * 0.42, pr * 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(px + pr * 0.36, py + pr * 0.32, pr * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function drawBrow(x, y, W, H, side, color) {
  const c = eye.cur; if (c.heart || c.spiral) return;
  let by = y - H * 0.74 + c.browY * H - Math.max(0, c.open - 1) * H * 0.45, ang = c.brow * 0.42 * (side === 'L' ? 1 : -1);
  if (c.asym && side === 'R') { by -= H * 0.16; ang = -ang * 0.4; }
  ctx.save(); ctx.translate(x, by); ctx.rotate(ang);
  ctx.strokeStyle = color; ctx.globalAlpha = c.dim ? 0.35 : 0.9; ctx.lineWidth = W * 0.085; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-W * 0.36, 0); ctx.lineTo(W * 0.36, 0); ctx.stroke(); ctx.restore();
}
function drawMouth(x, y, W, color, now) {
  const c = eye.cur; if (!cfg.mouth || c.dim) return;
  const mw = W * 0.62, s = c.mouth, mo = clamp(c.mo + eye.level * 0.9, 0, 1.2);
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = W * 0.075; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.shadowColor = color; ctx.shadowBlur = 12;
  const sm = c.smirk ? mw * 0.12 : 0;
  if (c.wavy) {
    ctx.beginPath(); for (let i = 0; i <= 20; i++) { const t = i / 20, px = x - mw / 2 + t * mw, py = y + Math.sin(t * Math.PI * 4 + now / 120) * W * 0.05; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke();
  } else if (mo < 0.06) {
    ctx.beginPath(); ctx.moveTo(x - mw / 2, y - s * mw * 0.12); ctx.quadraticCurveTo(x + sm, y + s * mw * 0.45, x + mw / 2, y - s * mw * 0.12 - sm); ctx.stroke();
  } else {
    const top = y - s * mw * 0.1;
    ctx.beginPath(); ctx.moveTo(x - mw / 2, top); ctx.quadraticCurveTo(x, y + s * mw * 0.3, x + mw / 2, top);
    ctx.quadraticCurveTo(x, y + s * mw * 0.3 + mo * mw * 0.85, x - mw / 2, top); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(x, y + s * mw * 0.2 + mo * mw * 0.25, mw * 0.22, mo * mw * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ============ Yeux en matrice LED (rendu par défaut) ============
// Chaque œil est une grille de LED rondes ; la forme est calculée à partir des mêmes paramètres d'émotion
// (ouverture, sourcils, sourire, cœur, spirale…), donc toutes les expressions et transitions existantes marchent.
const LED_ROWS = 15;
const sdBox = (x, y, hw, hh, r) => { const qx = Math.abs(x) - hw + r, qy = Math.abs(y) - hh + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; };
const segDist = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(px - ax - t * dx, py - ay - t * dy); };
let ledAspect = 1;
const EYE_ICONS = {
  pierre: ['0011100', '0111110', '1111111', '1111111', '1111111', '0111110', '0011100'],
  feuille: ['1111110', '1000011', '1011101', '1000001', '1011101', '1000001', '1111111'],
  ciseaux: ['1100011', '1100110', '0011100', '0001000', '0011100', '1100110', '1100011']
};
function ledSymbol(sym, px, py, now) {
  px *= ledAspect;
  if (sym === 'plein') return Math.hypot(px * 0.9, py) < 1 ? 1 : 0;
  const ic = EYE_ICONS[sym]; if (ic) { const c = Math.floor((px + 1.05) / 2.1 * 7), r = Math.floor((py + 1.05) / 2.1 * 7); return c >= 0 && c < 7 && r >= 0 && r < 7 && ic[r][c] === '1' ? 1 : 0; }
  if (sym[0] === 'n') { const g = LED_FONT[sym[1]]; const col = Math.floor((px + 0.75) / 0.5), row = Math.floor((py + 1.05) / 0.42); return col >= 0 && col < 3 && row >= 0 && row < 5 && g[row * 3 + col] === '1' ? 1 : 0; }
  if (sym === 'ok') return Math.min(segDist(px, py, -0.62, 0.02, -0.18, 0.45), segDist(px, py, -0.18, 0.45, 0.62, -0.5)) < 0.17 ? 1 : 0;
  if (sym === 'erreur') return Math.abs(px) < 0.7 && Math.abs(py) < 0.7 && Math.min(Math.abs(px - py), Math.abs(px + py)) < 0.2 ? 1 : 0;
  if (sym === 'charge') { const r = Math.hypot(px, py); if (r < 0.55 || r > 0.98) return 0; let a = Math.atan2(py, px) - now / 150; a = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); return a < 2.2 ? 1 - a / 3 : 0.18; }
  return 0;
}
function ledEyeValue(px, py, side, blinkK, now) {
  const c = eye.cur, inner = side === 'L' ? 1 : -1;
  const sym = now < eye.symUntil ? eye.sym : (mode === 'think' && eye.thinkAt && now - eye.thinkAt > 900 ? 'charge' : '');
  if (sym) return ledSymbol(sym, px, py, now);
  const winking = now < eye.winkUntil && side === eye.winkSide;
  if (c.heart) { const k = 1 + Math.sin(now / 150) * 0.08, x = px * 1.45 / k, y = -py * 1.45 / k + 0.12; const f = Math.pow(x * x + y * y - 1, 3) - x * x * y * y * y; return f <= 0 ? 1 : clamp(1 - f * 6, 0, 1); }
  if (c.spiral) { const r = Math.hypot(px, py); if (r > 0.95) return 0; const a = Math.atan2(py, px) * inner; const v = Math.sin(a * 2 + r * 11 - now / 120); return v > 0.2 ? 1 : 0; }
  const happy = winking ? 1 : c.happy, open = c.open * (1 - blinkK);
  if (happy > 0.5) { if (Math.abs(px) > 0.85) return 0; const yc = -0.3 + 0.6 * px * px; return clamp(1 - (Math.abs(py - yc) - 0.2) / 0.12, 0, 1); }
  if (open < 0.1) { if (Math.abs(px) > 0.85) return 0; const yc = 0.1 + 0.12 * px * px; return clamp(1 - (Math.abs(py - yc) - 0.07) / 0.1, 0, 1) * (c.dim ? 0.55 : 1); }
  let hh = 0.82 * open, hw = 0.78 * (1 + Math.max(0, c.open - 1) * 0.3);
  if (c.asym && side === 'R') hh *= 0.72;
  let d = sdBox(px, py, hw, hh, Math.min(hw, hh) * 0.55);
  const b = c.brow; // fâché : coin intérieur abaissé ; triste : coin extérieur abaissé
  if (Math.abs(b) > 0.04) { const yt = -hh + Math.abs(b) * 0.75 * (b > 0 ? (1 + inner * px) : (1 - inner * px)) / 2; d = Math.max(d, yt - py); }
  let v = clamp(1 - d / 0.14, 0, 1);
  if (v > 0) { // pupille sombre + reflet
    const ppx = eye.lookX * 0.34 + (c.lookUp ? 0.12 : 0), ppy = eye.lookY * 0.28 - (c.lookUp ? 0.3 : 0), pr = 0.33 * c.pupil * Math.min(1, hh / 0.6 + 0.2);
    const dp = Math.hypot(px - ppx, py - ppy);
    if (dp < pr) { v = Math.hypot(px - ppx + pr * 0.45, py - ppy + pr * 0.45) < pr * 0.36 ? 2 : 0.06; }
  }
  return v * (c.dim ? 0.55 : 1);
}
function drawLedFace(lx, rx, cx, cy, W, H, blinkK, color, now) {
  const s = (H * 1.15) / LED_ROWS, cols = Math.round((W * 1.25) / s) | 1, rows = LED_ROWS, rLed = s * 0.36;
  ledAspect = (cols - 1) / (rows - 1);
  const levels = [[], [], [], [], [], []], white = [], off = new Path2D();
  const browUp = eye.cur.browY < -0.2 && !eye.cur.heart && !eye.cur.spiral && eye.cur.happy < 0.5;
  for (const [ex, side] of [[lx, 'L'], [rx, 'R']]) {
    const x0 = ex - (cols - 1) * s / 2, y0 = cy - (rows - 1) * s / 2;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = x0 + i * s, y = y0 + j * s, px = (i - (cols - 1) / 2) / ((cols - 1) / 2), py = (j - (rows - 1) / 2) / ((rows - 1) / 2);
      const v = ledEyeValue(px, py, side, blinkK, now);
      if (v >= 2) white.push([x, y]); else if (v > 0.05) levels[Math.min(5, Math.floor(v * 5.99))].push([x, y]); else off.moveTo(x + rLed, y), off.arc(x, y, rLed, 0, Math.PI * 2);
    }
    if (browUp) { const yb = y0 - s * 1.6; for (let i = 2; i < cols - 2; i++) levels[3].push([x0 + i * s, yb + Math.abs(i - (cols - 1) / 2) * s * 0.18]); }
  }
  // bouche LED : égaliseur quand il parle, sinon petit sourire
  if (cfg.mouth && !eye.cur.dim) {
    const n = 11, mx0 = cx - (n - 1) * s / 2, my = cy + H * 0.95;
    if (mode === 'think' || mode === 'connecting') {
      for (let k = 0; k < 3; k++) { const ph = Math.sin(now / 160 - k * 0.9); levels[ph > 0.2 ? 5 : 2].push([cx + (k - 1) * s * 2, my - Math.max(0, ph) * s * 0.8]); }
    } else if (eye.level > 0.04 || mode === 'speak') {
      for (let k = 0; k < n; k++) { const h = Math.max(1, Math.round(eye.level * 4 * (0.35 + 0.65 * Math.abs(Math.sin(now / 95 + k * 1.7))) * (1 - Math.abs(k - 5) / 7))); for (let q = 0; q < h; q++) { levels[5].push([mx0 + k * s, my - q * s + (h - 1) * s / 2]); } }
    } else {
      const m = eye.cur.mouth, mo = eye.cur.mo;
      for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) / ((n - 1) / 2); const dy = Math.round(m * 1.6 * (1 - u * u)); if (Math.abs(u) <= 0.8 || Math.abs(m) > 0.3) levels[4].push([mx0 + k * s, my + dy * s]); if (mo > 0.3 && Math.abs(u) < 0.5) levels[2].push([mx0 + k * s, my + (dy + 1) * s]); }
    }
  }
  ctx.save();
  for (let l = 0; l < 6; l++) {
    if (!levels[l].length) continue; const a = (l + 1) / 6;
    const glow = new Path2D(), dot = new Path2D();
    for (const [x, y] of levels[l]) { glow.moveTo(x + rLed * 1.6, y); glow.arc(x, y, rLed * 1.6, 0, Math.PI * 2); dot.moveTo(x + rLed, y); dot.arc(x, y, rLed, 0, Math.PI * 2); }
    ctx.globalAlpha = 0.16 * a; ctx.fillStyle = color; ctx.fill(glow);
    ctx.globalAlpha = 0.25 + 0.75 * a; ctx.fillStyle = mix(color, 255, 0.12 * a); ctx.fill(dot);
  }
  if (white.length) { const p = new Path2D(); for (const [x, y] of white) { p.moveTo(x + rLed, y); p.arc(x, y, rLed, 0, Math.PI * 2); } ctx.globalAlpha = 1; ctx.fillStyle = '#FFFFFF'; ctx.fill(p); }
  ctx.restore();
}

const LED_ICONS = {
  soleil: ['1000001', '0011100', '0111110', '0111110', '0111110', '0011100', '1000001'],
  nuit_claire: ['0011100', '0110000', '1100000', '1100000', '1100000', '0110000', '0011100'],
  nuageux: ['0000101', '0000010', '0011101', '0111100', '1111110', '1111111', '0111110'],
  couvert: ['0000000', '0011000', '0111100', '1111110', '1111111', '0111110', '0000000'],
  pluie: ['0011000', '0111100', '1111110', '1111111', '0000000', '0101010', '1010100'],
  neige: ['0011000', '0111100', '1111110', '1111111', '0000000', '1010101', '0101010'],
  orage: ['0011000', '0111100', '1111110', '1111111', '0001100', '0011000', '0010000'],
  brouillard: ['0000000', '1111110', '0000000', '0111111', '0000000', '1111110', '0000000']
};
function drawLedIcon(name, cx, cy, s, color) {
  const g = LED_ICONS[name] || LED_ICONS.couvert, p = new Path2D(), r = s * 0.38;
  g.forEach((row, j) => [...row].forEach((v, i) => { if (v === '1') { const x = cx + (i - 3) * s, y = cy + (j - 3) * s; p.moveTo(x + r, y); p.arc(x, y, r, 0, Math.PI * 2); } }));
  ctx.save(); ctx.fillStyle = color; ctx.fill(p); ctx.restore();
}
const ledTextCols = (str) => [...str].reduce((a, ch) => a + ((LED_FONT[ch] || LED_FONT[' ']).length === 15 ? 3 : 1) + 1, -1);
const LED_FONT = { '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001001001001', '8': '111101111101111', '9': '111101111001111', ':': '0101', ' ': '00000', '-': '000000111000000', '°': '111101111000000' };
function drawLedText(str, cx, cy, s, color) {
  const glyphs = [...str].map(ch => LED_FONT[ch] || LED_FONT[' ']); const widths = glyphs.map(g => g.length === 15 ? 3 : 1);
  const total = widths.reduce((a, w) => a + w + 1, -1); let x = cx - (total - 1) * s / 2; const p = new Path2D(), r = s * 0.38;
  glyphs.forEach((g, k) => { const w = widths[k];
    for (let row = 0; row < 5; row++) for (let col = 0; col < w; col++) { const on = w === 3 ? g[row * 3 + col] === '1' : (row === 1 || row === 3); if (on) { const px = x + col * s, py = cy + (row - 2) * s; p.moveTo(px + r, py); p.arc(px, py, r, 0, Math.PI * 2); } }
    x += (w + 1) * s; });
  ctx.save(); ctx.fillStyle = color; ctx.fill(p); ctx.restore();
}
// ============ Particules (cœurs, étoiles, zzz, vapeur, bulles…) ============
let parts = [];
function spawn(type, o = {}) { parts.push({ type, born: performance.now(), life: 1500, x: 0, y: 0, vx: 0, vy: 0, s: 1, ...o }); }
function fx() { return eye.face; }
function pHearts(n) { const f = fx(); for (let i = 0; i < n; i++) spawn('heart', { x: f.x + rnd(-f.gap - f.W, f.gap + f.W), y: f.y + f.H * rnd(0.3, 0.9), vx: rnd(-0.4, 0.4), vy: rnd(1.1, 2.4), s: f.W * rnd(0.1, 0.2), life: rnd(1500, 2400) }); }
function pStars(n) { for (let i = 0; i < n; i++) spawn('star', { a: i * Math.PI * 2 / n, life: 2800 }); }
function pSparks(n) { const f = fx(); for (let i = 0; i < n; i++) spawn('spark', { x: f.x + rnd(-f.gap - f.W * 1.2, f.gap + f.W * 1.2), y: f.y + rnd(-f.H, f.H), s: f.W * rnd(0.06, 0.12), life: rnd(500, 900) }); }
function pSteam(n) { const f = fx(); for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1; spawn('steam', { x: f.x + side * (f.gap / 2 + f.W * 1.05), y: f.y - f.H * 0.7, vx: side * rnd(0.3, 0.9), vy: rnd(0.8, 1.6), s: f.W * 0.1, life: rnd(900, 1400), born: performance.now() + i * 120 }); } }
function pZ() { const f = fx(); spawn('z', { x: f.x + f.gap / 2 + f.W * 0.9, y: f.y - f.H * 0.3, vx: 0.35, vy: 0.55, s: f.W * 0.2, life: 2600 }); }
function pNote() { const f = fx(); spawn('note', { x: f.x + f.gap / 2 + f.W, y: f.y + f.H * 0.6, vx: rnd(0.3, 0.8), vy: rnd(0.7, 1.1), s: f.W * 0.22, life: 1800, txt: pick(['♪', '♫']) }); }
function pBang(txt) { const f = fx(); spawn('bang', { x: f.x + f.gap / 2 + f.W * 0.9, y: f.y - f.H * 0.95, s: f.W * 0.5, life: 900, txt }); }
function pTear() { const f = fx(); spawn('drop', { x: f.x - f.gap / 2 - f.W / 2 - f.W * 0.2, y: f.y + f.H * 0.35, vy: 0, s: f.W * 0.08, life: 1100 }); }
function drawHat(f) {
  const cx = f.x + f.gap / 2 + f.W / 2, top = f.y - f.H / 2 - f.H * 0.06, w = f.W * 0.62;
  ctx.save(); ctx.globalAlpha = 0.9;
  ctx.fillStyle = '#D7263D'; ctx.beginPath(); ctx.moveTo(cx - w, top); ctx.quadraticCurveTo(cx, top - f.H * 0.55, cx + w * 1.5, top - f.H * 0.62); ctx.lineTo(cx + w, top); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#F4F4F4'; ctx.fillRect(cx - w * 1.08, top - f.H * 0.06, w * 2.16, f.H * 0.12);
  ctx.beginPath(); ctx.arc(cx + w * 1.5, top - f.H * 0.62, f.W * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function say(txt, ms = 1900) { parts = parts.filter(p => p.type !== 'bubble'); spawn('bubble', { txt, life: ms }); }
function drawParts(now) {
  const f = fx();
  if (festive() && awake && mode !== 'off') drawHat(f);
  parts = parts.filter(p => now - p.born < p.life);
  for (const p of parts) {
    const t = (now - p.born) / p.life; if (t < 0) continue;
    ctx.save();
    switch (p.type) {
      case 'snow': p.y += p.vy; p.x += p.vx + Math.sin(now / 900 + p.s * 3) * 0.4; ctx.globalAlpha = 0.75 * Math.min(1, (1 - t) * 4); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.fill(); break;
      case 'confetti': p.y += p.vy; p.x += p.vx + Math.sin(now / 160 + p.s) * 0.8; ctx.globalAlpha = Math.min(1, (1 - t) * 3); ctx.fillStyle = p.c; ctx.translate(p.x, p.y); ctx.rotate(now / 180 + p.s); ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); break;
      case 'heart': p.y -= p.vy; p.x += p.vx + Math.sin(now / 200 + p.s) * 0.6; ctx.globalAlpha = 1 - t; ctx.fillStyle = '#FF4F8B'; heartPath(p.x, p.y, p.s); ctx.fill(); break;
      case 'star': { const a = p.a + now / 260, rx = f.gap / 2 + f.W * 1.3, x = f.x + Math.cos(a) * rx, y = f.y - f.H * 0.75 + Math.sin(a) * f.H * 0.22;
        ctx.globalAlpha = t > 0.75 ? (1 - t) * 4 : 1; ctx.fillStyle = '#FFE066'; ctx.shadowColor = '#FFE066'; ctx.shadowBlur = 10; starPath(x, y, f.W * 0.13, now / 200); ctx.fill(); break; }
      case 'spark': ctx.globalAlpha = Math.sin(t * Math.PI); ctx.fillStyle = '#FFFFFF'; ctx.shadowColor = '#FFF'; ctx.shadowBlur = 8; starPath(p.x, p.y, p.s * (0.6 + Math.sin(t * Math.PI)), t * 3); ctx.fill(); break;
      case 'steam': p.y -= p.vy; p.x += p.vx; ctx.globalAlpha = 0.55 * (1 - t); ctx.fillStyle = '#B9C2CC'; ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (1 + t * 2.2), 0, Math.PI * 2); ctx.fill(); break;
      case 'z': p.y -= p.vy; p.x += p.vx; ctx.globalAlpha = Math.sin(t * Math.PI) * 0.8; ctx.fillStyle = mix(themeColor(), 0, 0.35); ctx.font = `700 ${Math.round(p.s * (0.7 + t))}px system-ui`; ctx.fillText('z', p.x, p.y); break;
      case 'note': p.y -= p.vy; p.x += p.vx + Math.sin(now / 150) * 0.5; ctx.globalAlpha = 1 - t; ctx.fillStyle = themeColor(); ctx.font = `700 ${Math.round(p.s)}px system-ui`; ctx.fillText(p.txt, p.x, p.y); break;
      case 'drop': p.vy += 0.25; p.y += p.vy; ctx.globalAlpha = 1 - t * 0.7; ctx.fillStyle = '#7FC8FF'; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.moveTo(p.x - p.s, p.y); ctx.lineTo(p.x, p.y - p.s * 2.4); ctx.lineTo(p.x + p.s, p.y); ctx.fill(); break;
      case 'bang': { const k = t < 0.2 ? t / 0.2 : 1; ctx.globalAlpha = t > 0.7 ? (1 - t) / 0.3 : 1; ctx.fillStyle = '#FFE066'; ctx.font = `900 ${Math.round(p.s * k)}px system-ui`; ctx.textAlign = 'center'; ctx.fillText(p.txt, p.x, p.y); break; }
      case 'bubble': {
        const fs = Math.max(15, Math.min(26, f.W * 0.2)); ctx.font = `600 ${fs}px system-ui`;
        const tw = ctx.measureText(p.txt).width, bw = tw + fs * 1.3, bh = fs * 1.9;
        let bx = f.x + f.gap / 2 + f.W * 0.55, by = f.y - f.H * 1.05 - bh;
        bx = clamp(bx, 8, innerWidth - bw - 8); by = clamp(by, 8, innerHeight - bh - 8);
        const k = t < 0.12 ? 0.6 + 0.4 * (t / 0.12) : 1; ctx.globalAlpha = t > 0.85 ? (1 - t) / 0.15 : 1;
        ctx.translate(bx + bw / 2, by + bh / 2); ctx.scale(k, k); ctx.translate(-bw / 2, -bh / 2);
        ctx.fillStyle = 'rgba(245,247,250,0.95)'; ctx.beginPath(); ctx.roundRect(0, 0, bw, bh, bh / 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(bw * 0.18, bh - 2); ctx.lineTo(bw * 0.1, bh + fs * 0.6); ctx.lineTo(bw * 0.32, bh - 2); ctx.fill();
        ctx.fillStyle = '#15191E'; ctx.textBaseline = 'middle'; ctx.fillText(p.txt, fs * 0.65, bh / 2 + 1); break;
      }
    }
    ctx.restore();
  }
}

// ============ Boucle d'animation ============
let zAt = 0;
let lastFrame = 0;

// ============ Œil unique « cyclope » (dessin animé, rond, paupières texturées) ============
const IRIS_COLORS = { turquoise: '#2BB3A3', ambre: '#E59A2B', bleu: '#3557C8', vert: '#4CAF50', violet: '#8E5BD8', rose: '#E0567A', acier: '#6F8496', or: '#D8B43A' };
const LID_COLORS = { olive: '#7F9A4A', anthracite: '#3A3D40', perle: '#B9BEB6', kaki: '#6F7442', bordeaux: '#7A2E3A', sable: '#C8A878', nuit: '#2C3E66', prune: '#5E4A7A' };
const IRIS_NAMES = { turquoise: 'Turquoise', ambre: 'Ambre', bleu: 'Bleu', vert: 'Vert', violet: 'Violet', rose: 'Rose', acier: 'Acier', or: 'Or' };
const LID_NAMES = { olive: 'Olive', anthracite: 'Anthracite', perle: 'Perle', kaki: 'Kaki', bordeaux: 'Bordeaux', sable: 'Sable', nuit: 'Bleu nuit', prune: 'Prune' };
// position des paupières par humeur : up = paupière du haut (0 ouvert → 1 fermé), lo = paupière du bas, sl = biais, hap = bas en sourire
const CYC = {
  neutre: { up: 0.20, lo: 0.06, sl: 0, hap: 0 }, content: { up: 0.22, lo: 0.40, sl: 0, hap: 1 }, rire: { up: 0.30, lo: 0.50, sl: 0, hap: 1 },
  triste: { up: 0.38, lo: 0.08, sl: -0.28, hap: 0 }, surpris: { up: 0.0, lo: 0.0, sl: 0, hap: 0 }, colere: { up: 0.46, lo: 0.16, sl: 0.34, hap: 0 },
  fatigue: { up: 0.62, lo: 0.14, sl: 0, hap: 0 }, amoureux: { up: 0.18, lo: 0.22, sl: 0, hap: 1 }, malicieux: { up: 0.48, lo: 0.32, sl: -0.18, hap: 0.4 },
  reflechit: { up: 0.30, lo: 0.10, sl: 0.1, hap: 0 }, etourdi: { up: 0.16, lo: 0.10, sl: 0, hap: 0 }, confus: { up: 0.30, lo: 0.10, sl: -0.24, hap: 0 },
  sceptique: { up: 0.44, lo: 0.28, sl: 0.14, hap: 0 }, dort: { up: 0.97, lo: 0.04, sl: 0, hap: 0 }
};
// tirages fixes (mêmes à chaque lancement) pour que les textures ne « grouillent » pas
function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
// ressorts « dessin animé » : la paupière dépasse un peu sa position puis revient (rebond)
const cyc = { t: 0, emo: '', pop: 0, popV: 0, sq: 0, sqV: 0, ix: 0, iy: 0, vix: 0, viy: 0, sp: {} };
for (const k of ['up', 'lo', 'sl', 'hap']) cyc.sp[k] = { x: CYC.dort[k], v: 0 };
function spring(o, target, k, damp) { o.v = (o.v + (target - o.x) * k) * damp; o.x += o.v; }
const cycCache = new Map();
function cacheGet(key, make) { let v = cycCache.get(key); if (!v) { if (cycCache.size > 8) cycCache.clear(); v = make(); cycCache.set(key, v); } return v; }
// peau grainée de la paupière : motif répétable (taches douces + petits grains en relief + pores)
function skinTile(col) {
  return cacheGet('skin' + col, () => {
    const T = 180, r = window.devicePixelRatio || 1, cv = document.createElement('canvas'); cv.width = cv.height = Math.round(T * r);
    const g = cv.getContext('2d'); g.scale(r, r); const rnd2 = seeded(7);
    g.fillStyle = col; g.fillRect(0, 0, T, T);
    const wrap = (x, y, f) => { for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) f(x + dx, y + dy); };
    for (let i = 0; i < 18; i++) { // marbrures
      const x = rnd2() * T, y = rnd2() * T, rr = 18 + rnd2() * 34, dark = rnd2() < 0.55;
      wrap(x, y, (X, Y) => { const gr = g.createRadialGradient(X, Y, 0, X, Y, rr); gr.addColorStop(0, dark ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(X - rr, Y - rr, rr * 2, rr * 2); });
    }
    const sh = mix(col, 0, 0.45), hi = mix(col, 255, 0.3);
    for (let i = 0; i < 520; i++) { // grains en relief : ombre en bas à droite, lumière en haut à gauche
      const x = rnd2() * T, y = rnd2() * T, rr = 1.1 + rnd2() * 2.6;
      wrap(x, y, (X, Y) => {
        if (X < -6 || Y < -6 || X > T + 6 || Y > T + 6) return;
        g.globalAlpha = 0.38; g.fillStyle = sh; g.beginPath(); g.arc(X + rr * 0.35, Y + rr * 0.45, rr, 0, 7); g.fill();
        g.globalAlpha = 0.42; g.fillStyle = hi; g.beginPath(); g.arc(X - rr * 0.25, Y - rr * 0.3, rr * 0.75, 0, 7); g.fill();
      });
    }
    g.globalAlpha = 0.18; g.fillStyle = mix(col, 0, 0.7);
    for (let i = 0; i < 140; i++) { const x = rnd2() * T, y = rnd2() * T; g.fillRect(x, y, 1.2, 1.2); } // pores
    g.globalAlpha = 1;
    return { cv, T, r };
  });
}
function skinFill(col, ox, oy) { // remplissage avec le motif, accroché à la paupière (il bouge AVEC elle)
  const s = skinTile(col), p = ctx.createPattern(s.cv, 'repeat');
  try { p.setTransform(new DOMMatrix([1 / s.r, 0, 0, 1 / s.r, ox, oy])); } catch {}
  return p;
}
// les veines (fines, visibles surtout en colère ou fatigué)
const VEINS = (() => {
  const rr = seeded(11), out = [];
  for (let i = 0; i < 9; i++) {
    let a = rr() * Math.PI * 2, d = 1, pts = [[Math.cos(a), Math.sin(a)]];
    const n = 5 + Math.floor(rr() * 4);
    for (let j = 0; j < n; j++) { a += (rr() - 0.5) * 0.35; d -= 0.06 + rr() * 0.05; pts.push([Math.cos(a) * d, Math.sin(a) * d]); }
    out.push(pts); if (rr() < 0.6) { const b = pts[2 + Math.floor(rr() * 2)], ba = Math.atan2(b[1], b[0]) + (rr() < 0.5 ? 0.4 : -0.4), bd = Math.hypot(b[0], b[1]); out.push([b, [Math.cos(ba) * (bd - 0.1), Math.sin(ba) * (bd - 0.1)], [Math.cos(ba + 0.1) * (bd - 0.18), Math.sin(ba + 0.1) * (bd - 0.18)]]); }
  }
  return out;
})();
// fibres de l'iris (tirées une fois)
const FIBERS = (() => { const rr = seeded(23), o = []; for (let i = 0; i < 64; i++) o.push({ a: i / 64 * Math.PI * 2 + (rr() - 0.5) * 0.06, r0: 0.42 + rr() * 0.12, r1: 0.78 + rr() * 0.17, w: rr(), light: i % 2 === 0 }); return o; })();
const CRYPTS = (() => { const rr = seeded(31), o = []; for (let i = 0; i < 11; i++) o.push({ a: rr() * Math.PI * 2, d: 0.55 + rr() * 0.25, s: 0.03 + rr() * 0.04 }); return o; })();
// le cadre autour de l'œil : un anneau sculpté en plaques, bombé, grainé, cerné d'encre (dessiné une fois puis réutilisé)
function rimSprite(R, lid) {
  const r = window.devicePixelRatio || 1, key = 'rim' + Math.round(R) + lid + r;
  return cacheGet(key, () => {
    const Ro = R * 1.22, pad = R * 0.1, S = (Ro + pad) * 2, cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(S * r);
    const g = cv.getContext('2d'); g.scale(r, r); g.translate(S / 2, S / 2);
    const base = mix(lid, 0, 0.28), rr = seeded(5);
    const ring = () => { g.beginPath(); g.arc(0, 0, Ro, 0, Math.PI * 2); g.arc(0, 0, R * 0.985, 0, Math.PI * 2, true); };
    g.save(); ring(); g.clip();
    g.fillStyle = base; g.fillRect(-Ro, -Ro, Ro * 2, Ro * 2);
    // grain de la même peau que les paupières, un ton plus sombre
    const st = skinTile(base), p = g.createPattern(st.cv, 'repeat'); try { p.setTransform(new DOMMatrix([1 / st.r, 0, 0, 1 / st.r, 0, 0])); } catch {}
    g.globalAlpha = 0.9; g.fillStyle = p; g.fillRect(-Ro, -Ro, Ro * 2, Ro * 2); g.globalAlpha = 1;
    // volume en boudin : sombre au bord intérieur, clair au milieu, sombre au bord extérieur
    const tg = g.createRadialGradient(0, 0, R, 0, 0, Ro);
    tg.addColorStop(0, 'rgba(0,0,0,0.55)'); tg.addColorStop(0.22, 'rgba(0,0,0,0.1)'); tg.addColorStop(0.45, 'rgba(255,255,255,0.16)'); tg.addColorStop(0.7, 'rgba(0,0,0,0)'); tg.addColorStop(1, 'rgba(0,0,0,0.5)');
    g.fillStyle = tg; g.fillRect(-Ro, -Ro, Ro * 2, Ro * 2);
    // lumière venant d'en haut à gauche
    const lg = g.createLinearGradient(-Ro, -Ro, Ro, Ro); lg.addColorStop(0, 'rgba(255,255,255,0.28)'); lg.addColorStop(0.45, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(0,0,0,0.42)');
    g.fillStyle = lg; g.fillRect(-Ro, -Ro, Ro * 2, Ro * 2);
    // peau continue : rides qui suivent le tour de l'œil (coupées, irrégulières), petites rides en éventail au bord intérieur
    g.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const a = rr() * Math.PI * 2, l = 0.12 + rr() * 0.4, d = R * (1.05 + rr() * 0.13), w = R * (0.006 + rr() * 0.01);
      g.strokeStyle = 'rgba(15,10,5,0.28)'; g.lineWidth = w; g.beginPath(); g.arc(0, 0, d, a, a + l); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.13)'; g.lineWidth = w * 0.7; g.beginPath(); g.arc(0, 0, d - w * 1.3, a + 0.01, a + l - 0.01); g.stroke();
    }
    for (let i = 0; i < 90; i++) {
      const a = i / 90 * Math.PI * 2 + (rr() - 0.5) * 0.05, l = R * (0.03 + rr() * 0.05), bend = (rr() - 0.5) * 0.06;
      g.strokeStyle = 'rgba(20,12,8,0.3)'; g.lineWidth = R * 0.006; g.beginPath();
      g.moveTo(Math.cos(a) * R * 1.03, Math.sin(a) * R * 1.03); g.quadraticCurveTo(Math.cos(a + bend) * (R * 1.03 + l * 0.5), Math.sin(a + bend) * (R * 1.03 + l * 0.5), Math.cos(a + bend * 2) * (R * 1.03 + l), Math.sin(a + bend * 2) * (R * 1.03 + l)); g.stroke();
    }
    // pores et petits reflets humides
    for (let i = 0; i < 70; i++) { const a = rr() * Math.PI * 2, d = R * (1.03 + rr() * 0.17); g.fillStyle = rr() < 0.5 ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.22)'; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, R * (0.003 + rr() * 0.005), 0, 7); g.fill(); }
    // liseré humide rosé entre la peau et le blanc de l'œil
    const wl = g.createRadialGradient(0, 0, R * 0.985, 0, 0, R * 1.05);
    wl.addColorStop(0, 'rgba(196,120,110,0.95)'); wl.addColorStop(0.45, 'rgba(170,96,88,0.55)'); wl.addColorStop(1, 'rgba(150,80,70,0)');
    g.fillStyle = wl; g.beginPath(); g.arc(0, 0, R * 1.05, 0, Math.PI * 2); g.arc(0, 0, R * 0.985, 0, Math.PI * 2, true); g.fill('evenodd');
    g.strokeStyle = 'rgba(255,240,235,0.55)'; g.lineWidth = R * 0.008; g.beginPath(); g.arc(0, 0, R * 1.012, Math.PI * 1.05, Math.PI * 1.45); g.stroke();
    g.restore();
    // reflets sur le haut de l'anneau
    g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,0.32)'; g.lineWidth = R * 0.022;
    g.beginPath(); g.arc(0, 0, R * 1.13, Math.PI * 1.08, Math.PI * 1.38); g.stroke();
    g.lineWidth = R * 0.012; g.beginPath(); g.arc(0, 0, R * 1.13, Math.PI * 1.43, Math.PI * 1.5); g.stroke();
    // encre : trait extérieur plus épais en bas à droite (comme un dessin à la plume), trait intérieur net
    g.fillStyle = '#121212';
    g.beginPath(); g.arc(R * 0.018, R * 0.026, Ro + R * 0.055, 0, Math.PI * 2); g.arc(0, 0, Ro, 0, Math.PI * 2, true); g.fill('evenodd');
    g.beginPath(); g.arc(0, 0, R * 1.005, 0, Math.PI * 2); g.arc(-R * 0.006, -R * 0.01, R * 0.965, 0, Math.PI * 2, true); g.fill('evenodd');
    return { cv, S, r };
  });
}
// une paupière : peau grainée accrochée au bord, volume, plis, bord épais et reflet. dir = +1 en haut, −1 en bas
function drawLid(R, lid, edge, dir, now) {
  // edge(x) : hauteur du bord ; on trace la forme de la paupière entre le bord et le haut (ou le bas) de l'œil
  const N = 24, pts = []; for (let i = 0; i <= N; i++) { const x = -R + 2 * R * i / N; pts.push([x, edge(x)]); }
  const ey = edge(0), far = -dir * R * 1.1;
  const shape = () => { ctx.beginPath(); ctx.moveTo(-R, far); for (const [x, y] of pts) ctx.lineTo(x, y); ctx.lineTo(R, far); ctx.closePath(); };
  // ombre portée de la paupière sur le blanc de l'œil
  ctx.save(); ctx.shadowColor = 'rgba(40,30,20,0.55)'; ctx.shadowBlur = R * 0.12; ctx.shadowOffsetY = dir * R * 0.05; ctx.fillStyle = lid; shape(); ctx.fill(); ctx.restore();
  ctx.save(); shape(); ctx.clip();
  ctx.fillStyle = skinFill(lid, 13, ey + (dir > 0 ? 0 : 61)); ctx.fillRect(-R, -R * 1.1, R * 2, R * 2.2);
  // volume : la paupière est bombée (sombre vers le cadre, claire près du bord, puis l'épaisseur du bord)
  const g = ctx.createLinearGradient(0, far, 0, ey);
  g.addColorStop(0, `rgba(0,0,0,${dir > 0 ? 0.42 : 0.3})`); g.addColorStop(0.55, 'rgba(0,0,0,0.05)'); g.addColorStop(0.86, 'rgba(255,255,255,0.20)'); g.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = g; ctx.fillRect(-R, -R * 1.1, R * 2, R * 2.2);
  const sg = ctx.createRadialGradient(0, ey, R * 0.3, 0, ey, R * 1.2); sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = sg; ctx.fillRect(-R, -R * 1.1, R * 2, R * 2.2);
  // plis : traits d'encre effilés, parallèles au bord (ils suivent la paupière, ils ne défilent pas)
  ctx.lineCap = 'round';
  const crease = (off, x0, x1, w, a) => {
    ctx.strokeStyle = `rgba(15,12,10,${a})`; ctx.lineWidth = w;
    ctx.beginPath(); for (let x = x0; x <= x1; x += R / 20) { const k = (x - x0) / (x1 - x0), y = edge(x) - dir * off * (0.75 + 0.25 * Math.sin(k * Math.PI)); x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = w * 0.6;
    ctx.beginPath(); for (let x = x0 + R * 0.05; x <= x1 - R * 0.05; x += R / 20) { const k = (x - x0) / (x1 - x0), y = edge(x) - dir * (off * (0.75 + 0.25 * Math.sin(k * Math.PI)) - w * 1.1); x === x0 + R * 0.05 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
  };
  crease(R * 0.17, -R * 0.62, R * 0.38, R * 0.026, 0.55);
  crease(R * 0.3, -R * 0.2, R * 0.55, R * 0.018, 0.4);
  crease(R * 0.12, R * 0.48, R * 0.78, R * 0.014, 0.35);
  // épaisseur claire juste au-dessus du bord
  ctx.strokeStyle = mix(lid, 255, 0.35); ctx.globalAlpha = 0.7; ctx.lineWidth = R * 0.03;
  ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y - dir * R * 0.04) : ctx.moveTo(x, y - dir * R * 0.04)); ctx.stroke(); ctx.globalAlpha = 1;
  ctx.restore();
  // bord d'encre épais, plus gras au milieu (effet plume)
  ctx.fillStyle = '#141210';
  ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y + dir * R * 0.012) : ctx.moveTo(x, y + dir * R * 0.012));
  for (let i = pts.length - 1; i >= 0; i--) { const [x, y] = pts[i], k = 1 - Math.abs(x / R); ctx.lineTo(x, y - dir * R * (0.03 + 0.035 * k)); }
  ctx.closePath(); ctx.fill();
}
function drawCyclops(cx, cy, R, blinkK, now) {
  const dt = Math.min(4, Math.max(0.5, (now - (cyc.t || now)) / 16.7)); cyc.t = now;
  const t = CYC[eye.emo] || CYC.neutre, c = eye.cur;
  // changement d'humeur : petit « pop » (l'œil gonfle puis rebondit), plus fort quand il est surpris
  if (eye.emo !== cyc.emo) { cyc.popV += eye.emo === 'surpris' ? 0.09 : eye.emo === 'dort' ? -0.02 : 0.045; if (eye.emo === 'colere') cyc.sqV -= 0.06; cyc.emo = eye.emo; }
  for (let s = 0; s < dt; s++) {
    spring(cyc.sp.up, t.up, 0.16, 0.74); spring(cyc.sp.lo, t.lo, 0.14, 0.74); spring(cyc.sp.sl, t.sl, 0.12, 0.76); spring(cyc.sp.hap, t.hap, 0.12, 0.76);
    cyc.popV = (cyc.popV - cyc.pop * 0.22) * 0.8; cyc.pop += cyc.popV;
    cyc.sqV = (cyc.sqV - cyc.sq * 0.25) * 0.78; cyc.sq += cyc.sqV;
    cyc.vix = (cyc.vix + (eye.lookX - cyc.ix) * 0.3) * 0.6; cyc.ix += cyc.vix;
    cyc.viy = (cyc.viy + (eye.lookY - cyc.iy) * 0.3) * 0.6; cyc.iy += cyc.viy;
  }
  // clignement : la paupière tombe d'un coup puis se rouvre avec un petit rebond (le ressort part de « fermé »)
  if (blinkK > 0) { const b = Math.min(1, cyc.sp.up.x + blinkK * (1 - cyc.sp.up.x)); if (b > cyc.sp.up.x) { cyc.sp.up.x = b; cyc.sp.up.v = 0; } }
  const up = clamp(cyc.sp.up.x, -0.05, 1.02), lo = clamp(cyc.sp.lo.x + blinkK * 0.12, -0.04, 0.9), sl = cyc.sp.sl.x, hap = cyc.sp.hap.x;
  const iris = IRIS_COLORS[cfg.iris] || IRIS_COLORS.turquoise, lid = LID_COLORS[cfg.lid] || LID_COLORS.olive;
  const tint = (now < eyeTintUntil && eyeTint) || (eye.emo === 'colere' ? '#D8402F' : eye.emo === 'amoureux' ? '#E0567A' : '');
  const irisC = tint || iris;
  // écrasement / étirement : il « parle » avec tout l'œil, se tasse quand il cligne, gonfle quand il change d'humeur
  const lv = eye.level, sx = (1 + cyc.pop - cyc.sq * 0.6) * (1 - lv * 0.035) * (1 + blinkK * 0.035), sy = (1 + cyc.pop * 1.25 + cyc.sq) * (1 + lv * 0.06) * (1 - blinkK * 0.05);
  ctx.save(); ctx.translate(cx, cy + R * (1 - sy) * 0.6); ctx.scale(sx, sy);
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.clip();
  // blanc de l'œil, un peu crème sur les bords
  const g = ctx.createRadialGradient(-R * 0.28, -R * 0.32, R * 0.05, 0, 0, R);
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.62, '#F3F1EA'); g.addColorStop(0.9, '#DCD7CA'); g.addColorStop(1, '#BDB6A6');
  ctx.fillStyle = g; ctx.fillRect(-R, -R, R * 2, R * 2);
  // veines
  const vA = eye.emo === 'colere' ? 0.6 : eye.emo === 'fatigue' ? 0.5 : eye.emo === 'etourdi' ? 0.35 : 0.1;
  ctx.strokeStyle = `rgba(200,60,60,${vA})`; ctx.lineCap = 'round';
  for (const v of VEINS) { ctx.lineWidth = R * 0.009; ctx.beginPath(); v.forEach(([x, y], i) => i ? ctx.lineTo(x * R, y * R) : ctx.moveTo(x * R, y * R)); ctx.stroke(); }
  // iris : il suit le regard avec un petit dépassement, et s'aplatit quand il regarde sur le côté
  const ir = R * 0.5 * (1 + lv * 0.03);
  const ix = cyc.ix * R * 0.36 + (c.lookUp ? R * 0.12 : 0), iy = cyc.iy * R * 0.28 - (c.lookUp ? R * 0.2 : 0) + R * 0.04;
  const dist = Math.min(1, Math.hypot(ix, iy) / (R * 0.45)), ang = Math.atan2(iy, ix);
  ctx.save(); ctx.translate(ix, iy); ctx.rotate(ang); ctx.scale(1 - dist * 0.16, 1); ctx.rotate(-ang);
  const gi = ctx.createRadialGradient(0, 0, ir * 0.15, 0, 0, ir);
  gi.addColorStop(0, mix(irisC, 0, 0.35)); gi.addColorStop(0.3, mix(irisC, 255, 0.25)); gi.addColorStop(0.7, irisC); gi.addColorStop(0.9, mix(irisC, 0, 0.35)); gi.addColorStop(1, mix(irisC, 0, 0.7));
  ctx.fillStyle = gi; ctx.beginPath(); ctx.arc(0, 0, ir, 0, Math.PI * 2); ctx.fill();
  // fibres claires et sombres, en deux passes (rapide)
  for (const light of [true, false]) {
    ctx.strokeStyle = light ? mix(irisC, 255, 0.45) : mix(irisC, 0, 0.5); ctx.globalAlpha = light ? 0.55 : 0.5; ctx.lineWidth = Math.max(1, R * (light ? 0.009 : 0.011));
    ctx.beginPath(); for (const f of FIBERS) { if (f.light !== light) continue; const a = f.a, w = (f.w - 0.5) * 0.1; ctx.moveTo(Math.cos(a) * ir * f.r0, Math.sin(a) * ir * f.r0); ctx.quadraticCurveTo(Math.cos(a + w) * ir * 0.65, Math.sin(a + w) * ir * 0.65, Math.cos(a) * ir * f.r1, Math.sin(a) * ir * f.r1); } ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // collerette en zigzag autour de la pupille
  ctx.strokeStyle = mix(irisC, 255, 0.5); ctx.globalAlpha = 0.6; ctx.lineWidth = R * 0.012; ctx.beginPath();
  for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, rr = ir * (0.5 + (i % 2 ? 0.05 : -0.02)); i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.stroke(); ctx.globalAlpha = 1;
  ctx.fillStyle = mix(irisC, 0, 0.6); ctx.globalAlpha = 0.55;
  for (const k of CRYPTS) { ctx.beginPath(); ctx.ellipse(Math.cos(k.a) * ir * k.d, Math.sin(k.a) * ir * k.d, ir * k.s, ir * k.s * 0.6, k.a, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
  // lumière qui traverse la cornée et se pose dans l'iris, du côté opposé au reflet
  const ca = ctx.createRadialGradient(-ir * 0.3, ir * 0.42, 0, -ir * 0.3, ir * 0.42, ir * 0.62);
  ca.addColorStop(0, `rgba(255,255,255,0.28)`); ca.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = ca; ctx.beginPath(); ctx.arc(0, 0, ir, 0, Math.PI * 2); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
  ctx.lineWidth = R * 0.045; ctx.strokeStyle = '#141414'; ctx.beginPath(); ctx.arc(0, 0, ir * 0.985, 0, Math.PI * 2); ctx.stroke();
  // pupille (respire un peu)
  const pr = ir * 0.44 * c.pupil * (1 + Math.sin(now / 900) * 0.025);
  ctx.fillStyle = '#08090A';
  if (c.heart) { heartPath(0, 0, pr * 1.6); ctx.fill(); }
  else if (c.spiral) { ctx.strokeStyle = '#08090A'; ctx.lineWidth = R * 0.05; ctx.beginPath(); for (let a = 0; a < Math.PI * 6; a += 0.15) { const rr = a / (Math.PI * 6) * ir * 0.8, px = Math.cos(a + now / 150) * rr, py = Math.sin(a + now / 150) * rr; a ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
  else { const pg = ctx.createRadialGradient(0, 0, pr * 0.6, 0, 0, pr * 1.15); pg.addColorStop(0, '#08090A'); pg.addColorStop(0.85, '#08090A'); pg.addColorStop(1, 'rgba(8,9,10,0)'); ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(0, 0, pr * 1.15, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  // reflets « dessin animé » : une grosse fenêtre, un petit rond, et un trait courbe sur le globe
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.beginPath(); ctx.ellipse(ix + ir * 0.32, iy - ir * 0.36, ir * 0.22, ir * 0.16, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(ix - ir * 0.32, iy + ir * 0.34, ir * 0.07, 0, Math.PI * 2); ctx.fill();
  // reflet humide sur le globe : il glisse un peu à l'opposé du regard (effet de verre bombé)
  const gx = -cyc.ix * R * 0.06, gy = -cyc.iy * R * 0.05;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = R * 0.03; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(gx, gy, R * 0.8, Math.PI * 1.12, Math.PI * 1.32); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = R * 0.015; ctx.beginPath(); ctx.arc(gx, gy, R * 0.8, Math.PI * 1.36, Math.PI * 1.42); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.ellipse(R * 0.52 + gx, R * 0.5 + gy, R * 0.1, R * 0.04, -0.8, 0, Math.PI * 2); ctx.fill();
  // ombre douce au creux de l'orbite
  const ao = ctx.createRadialGradient(0, 0, R * 0.72, 0, 0, R); ao.addColorStop(0, 'rgba(60,45,30,0)'); ao.addColorStop(1, 'rgba(60,45,30,0.42)');
  ctx.fillStyle = ao; ctx.fillRect(-R, -R, R * 2, R * 2);
  // paupière du bas (en sourire quand il est content), puis celle du haut (biais = colère / tristesse)
  const yb = R - 2 * R * lo, bow = R * 0.7 * hap;
  drawLid(R, mix(lid, 0, 0.06), (x) => yb - bow * 0.5 * (1 - (x / R) * (x / R)), -1, now);
  const yt = -R + 2.04 * R * up, slp = sl * R, droop = R * 0.22 * (1 - Math.min(1, up));
  drawLid(R, lid, (x) => yt + slp * (x / R) + droop * 0.5 * (1 - (x / R) * (x / R)), 1, now);
  ctx.restore();
  // le cadre sculpté par-dessus
  const rim = rimSprite(R, lid); ctx.drawImage(rim.cv, -rim.S / 2, -rim.S / 2, rim.S, rim.S);
  ctx.restore();
}
// ============ Heure, météo et date quand il dort : le style suit l'apparence ============
// LED : chiffres en pixels · Classique : texte fin sous les yeux · Œil unique : texte à côté de l'œil, jamais par-dessus
function drawClock(now, Wv, Hv, portrait) {
  const d = new Date(), hm = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const date = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }), wTxt = ambient ? `${ambient.temp}°` : '';
  ctx.save(); ctx.textAlign = 'center';
  if (cfg.eyes === 'led') {
    const col = mix(themeColor(), 0, 0.35), wcol = mix(themeColor(), 0, 0.5);
    if (portrait) {
      const s = Math.min(Wv * 0.82 / 17, Hv * 0.13 / 5);
      drawLedText(hm, Wv / 2, Hv * 0.53, s, col);
      if (ambient) { const s2 = s * 0.55, wcols = 7 + 2 + ledTextCols(wTxt), x = Wv / 2 - (wcols - 1) * s2 / 2; drawLedIcon(ambient.cond, x + 3 * s2, Hv * 0.70, s2, wcol); drawLedText(wTxt, x + 9 * s2 + (ledTextCols(wTxt) - 1) * s2 / 2, Hv * 0.70, s2, wcol); }
      ctx.font = `400 ${Math.round(Math.min(Wv * 0.05, 22))}px system-ui`; ctx.fillStyle = wcol; ctx.fillText(date, Wv / 2, Hv * 0.82);
    } else {
      const s = Math.min(Wv * 0.42 / 17, Hv * 0.2 / 5), cyc = Hv * 0.62, cx0 = ambient ? Wv * 0.42 : Wv / 2;
      drawLedText(hm, cx0, cyc, s, col);
      if (ambient) { const s2 = s * 0.6, x = cx0 + 8.5 * s + 2 * s; drawLedIcon(ambient.cond, x + 3 * s2, cyc, s2, wcol); drawLedText(wTxt, x + 9 * s2 + (ledTextCols(wTxt) - 1) * s2 / 2, cyc, s2, wcol); }
      ctx.font = `400 ${Math.round(Math.min(Hv * 0.05, 22))}px system-ui`; ctx.fillStyle = wcol; ctx.fillText(date, Wv / 2, Hv * 0.88);
    }
    ctx.restore(); return;
  }
  // styles dessinés : vraie typo, icône météo dessinée (la même que la carte météo), couleurs douces la nuit
  const cyclo = cfg.eyes === 'cyclope', ink = cyclo ? '#E9E3D3' : mix(themeColor(), 0, 0.3), soft = cyclo ? 'rgba(233,227,211,0.55)' : mix(themeColor(), 0, 0.5);
  let x, yT, yW, yD, big, mid, small;
  if (cyclo && !portrait) { x = Wv * 0.7; big = Math.min(Hv * 0.3, Wv * 0.13); mid = big * 0.36; small = Math.min(Hv * 0.06, 22); yT = Hv * 0.42; yW = Hv * 0.66; yD = Hv * 0.8; }
  else if (cyclo) { x = Wv / 2; big = Math.min(Wv * 0.24, Hv * 0.12); mid = big * 0.38; small = Math.min(Wv * 0.05, 22); yT = Hv * 0.6; yW = Hv * 0.72; yD = Hv * 0.81; }
  else if (portrait) { x = Wv / 2; big = Math.min(Wv * 0.82 / 17, Hv * 0.13 / 5) * 7; mid = big * 0.34; small = Math.min(Wv * 0.05, 22); yT = Hv * 0.53; yW = Hv * 0.68; yD = Hv * 0.8; }
  else { x = Wv / 2; big = Math.min(Wv * 0.42 / 17, Hv * 0.2 / 5) * 7; mid = big * 0.3; small = Math.min(Hv * 0.05, 22); yT = Hv * 0.53; yW = Hv * 0.75; yD = Hv * 0.89; }
  ctx.textBaseline = 'middle'; ctx.fillStyle = ink; ctx.font = `${cyclo ? 300 : 200} ${Math.round(big)}px system-ui`; ctx.fillText(hm, x, yT);
  if (ambient) {
    ctx.font = `300 ${Math.round(mid)}px system-ui`; const tw = ctx.measureText(wTxt).width, ir = mid * 0.55, gap = mid * 0.35, x0 = x - (ir * 2 + gap + tw) / 2;
    ctx.save(); ctx.globalAlpha = 0.85; wIcon(ambient.cond, x0 + ir, yW, ir, now / 1000); ctx.restore();
    ctx.textAlign = 'left'; ctx.fillStyle = ink; ctx.fillText(wTxt, x0 + ir * 2 + gap, yW); ctx.textAlign = 'center';
  }
  ctx.font = `400 ${Math.round(small)}px system-ui`; ctx.fillStyle = soft; ctx.fillText(date, x, yD);
  ctx.restore();
}
function draw(now) {
  // endormi ou en veilleuse : 20 images par seconde suffisent (moins de chauffe et de batterie)
  if ((!awake || (typeof veil !== 'undefined' && veil.on)) && now - lastFrame < 48) { requestAnimationFrame(draw); return; }
  lastFrame = now;
  const Wv = innerWidth, Hv = innerHeight;
  ctx.clearRect(0, 0, Wv, Hv);
  if (now > eye.emoUntil) eye.emo = baseEmotion();
  const target = EMO[eye.emo];
  for (const k of NUM) eye.cur[k] = lerp(eye.cur[k], target[k], 0.16);
  for (const k of ['color', 'heart', 'spiral', 'wavy', 'asym', 'smirk', 'lookUp', 'dim', 'blush']) eye.cur[k] = target[k];
  idleTick(now);
  const sleeping = mode === 'off' || (mode === 'sleep' && !awake);
  // regard
  if (now - eye.faceSeen > 1500 && now > eye.wanderAt && !sleeping) { eye.tx = rnd(-0.6, 0.6); eye.ty = rnd(-0.3, 0.3); eye.wanderAt = now + 1200 + Math.random() * 3000; }
  if (sleeping) { eye.tx = 0; eye.ty = 0.2; }
  if (mode === 'think' || mode === 'connecting') { if (!eye.thinkAt) eye.thinkAt = now; eye.tx = 0.5; eye.ty = -0.5; } else eye.thinkAt = 0;
  const noFace = now - eye.faceSeen > 1500;
  eye.lookX = lerp(eye.lookX, clamp(eye.tx + (noFace ? eye.tiltX * 0.6 : 0), -1, 1), 0.14);
  eye.lookY = lerp(eye.lookY, clamp(eye.ty + (noFace ? eye.tiltY * 0.4 : 0), -1, 1), 0.14);
  if (now > eye.nextBlink && !(game && game.noBlink)) { eye.blink = now; eye.nextBlink = now + 2000 + Math.random() * 4000; if (Math.random() < 0.15) eye.nextBlink = now + 260; }
  const bt = (now - eye.blink) / 150, blinkK = sleeping ? 0 : (bt < 1 ? Math.sin(bt * Math.PI) : 0);
  eye.level = lerp(eye.level, mode === 'speak' ? (synthOn ? 0.25 + 0.35 * Math.abs(Math.sin(now / 85)) : speakLevel()) : 0, 0.35);
  // mise en page : grand visage, ou petit visage dans le coin quand l'écran affiche quelque chose
  const weatherOn = weather && now < weather.until, cardOn = cardEl.classList.contains('on'), panel = weatherOn || cardOn, portrait = Hv > Wv;
  let fxp, fyp, W;
  if (panel) { if (portrait) { fxp = Wv / 2; fyp = Hv * 0.1; W = Wv * 0.1; } else { fxp = Wv * 0.14; fyp = Hv * 0.3; W = Math.min(Wv * 0.06, Hv * 0.13); } }
  else { fxp = Wv / 2; fyp = sleeping && cfg.clock ? Hv * (portrait ? 0.24 : 0.26) : Hv * 0.43; W = Math.min(Wv * 0.16, Hv * 0.28); }
  const H = W * 1.2 * (1 + eye.level * 0.08), gap = W * 0.8;
  const hopT = (now - eye.hop) / 520, hopY = hopT < 1 ? Math.sin(hopT * Math.PI) * W * 0.28 : 0;
  const wigT = (now - eye.wiggle) / 900, wigX = wigT < 1 ? Math.sin(wigT * Math.PI * 10) * W * 0.12 * (1 - wigT) : 0;
  const jit = now < eye.jitterUntil ? W * 0.12 : 0;
  const laugh = eye.emo === 'rire' ? Math.sin(now / 55) * W * 0.04 : 0;
  const breathe = Math.sin(now / 1700) * W * 0.025;
  let cx = fxp + eye.lookX * (panel ? W * 0.3 : Wv * 0.05) + wigX + rnd(-jit, jit);
  let cy = fyp + eye.lookY * (panel ? W * 0.2 : Hv * 0.035) - hopY + rnd(-jit, jit) + laugh + breathe;
  eye.face = { x: cx, y: cy, W, H, gap };
  const color = (now < eyeTintUntil && eyeTint) || eye.cur.color || themeColor();
  if (weatherOn) drawWeather(now, Wv, Hv, portrait);
  const lx = cx - gap / 2 - W / 2, rx = cx + gap / 2 + W / 2;
  if (eye.cur.blush) { ctx.save(); ctx.fillStyle = 'rgba(255,90,140,0.32)'; for (const x of [lx - W * 0.1, rx + W * 0.1]) { ctx.beginPath(); ctx.ellipse(x, cy + H * 0.48, W * 0.26, W * 0.11, 0, 0, Math.PI * 2); ctx.fill(); } ctx.restore(); }
  if (cfg.eyes === 'cyclope') {
    // l'œil prend toute la hauteur ; endormi avec l'heure, il se range à gauche (ou en haut) et l'heure se met à côté
    const side = !panel && sleeping && cfg.clock;
    let R;
    if (panel) R = W * 1.1 / 1.22;
    else if (side) { R = (portrait ? Math.min(Wv * 0.34, Hv * 0.2) : Math.min(Hv * 0.4, Wv * 0.24)) / 1.22; cx = portrait ? Wv / 2 + eye.lookX * Wv * 0.03 : Wv * 0.29 + eye.lookX * Wv * 0.02; cy = (portrait ? Hv * 0.27 : Hv * 0.5) + breathe; }
    else { R = Math.min(Hv * 0.445, Wv * (portrait ? 0.44 : 0.36)) / 1.22; cy += Hv * 0.08; }
    eye.face = { x: cx, y: cy, W: R * 0.8, H: R, gap: R * 0.5, R };
    drawCyclops(cx, cy, R, blinkK, now);
    if (mode === 'think' || mode === 'connecting') { ctx.save(); ctx.fillStyle = color; for (let k = 0; k < 3; k++) { const ph = Math.sin(now / 160 - k * 0.9); ctx.globalAlpha = ph > 0.2 ? 1 : 0.35; ctx.beginPath(); ctx.arc(cx + R * 1.45 + k * R * 0.16, cy + R * 0.9 - Math.max(0, ph) * R * 0.04, R * 0.04, 0, Math.PI * 2); ctx.fill(); } ctx.restore(); }
  } else if (cfg.eyes === 'classique') {
    drawBrow(lx, cy, W, H, 'L', color); drawBrow(rx, cy, W, H, 'R', color);
    drawEye(lx, cy, W, H, 'L', blinkK, color, now); drawEye(rx, cy, W, H, 'R', blinkK, color, now);
    drawMouth(cx, cy + H * 0.86, W, color, now);
    if (mode === 'think' || mode === 'connecting') { ctx.save(); ctx.fillStyle = color; for (let k = 0; k < 3; k++) { const ph = Math.sin(now / 160 - k * 0.9); ctx.globalAlpha = ph > 0.2 ? 1 : 0.35; ctx.beginPath(); ctx.arc(cx + (k - 1) * W * 0.16, cy + H * 1.25 - Math.max(0, ph) * W * 0.05, W * 0.045, 0, Math.PI * 2); ctx.fill(); } ctx.restore(); }
  } else drawLedFace(lx, rx, cx, cy, W, H, blinkK, color, now);
  if (mode === 'listen') { // petites barres qui montrent qu'il entend
    ctx.save(); ctx.fillStyle = color; ctx.globalAlpha = 0.8;
    const cyc1 = cfg.eyes === 'cyclope' && !panel, by = cyc1 ? cy + eye.face.R * 0.95 : cy + H * 1.25, bx = cyc1 ? cx + eye.face.R * 1.6 : cx;
    for (let i = -1; i <= 1; i++) { const bh = W * (0.06 + eye.mic * 0.35 * (1 - Math.abs(i) * 0.35) + Math.abs(Math.sin(now / 180 + i)) * 0.04); ctx.beginPath(); ctx.roundRect(bx + i * W * 0.14 - W * 0.04, by - bh / 2, W * 0.08, bh, W * 0.04); ctx.fill(); }
    ctx.restore();
  }
  if (sleeping && now > zAt) { pZ(); zAt = now + 1400; }
  drawParts(now);
  if (sleeping && cfg.clock && !panel) drawClock(now, Wv, Hv, portrait);
  const ft = (now - flashAt) / 700;
  if (ft >= 0 && ft < 1) {
    ctx.save(); const f = eye.face, R = Math.hypot(Wv, Hv) * (0.25 + ft * 0.9);
    const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, R); const a = Math.pow(1 - ft, 2);
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.35, `rgba(255,248,230,${a * 0.8})`); g.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, Wv, Hv);
    ctx.strokeStyle = `rgba(255,255,255,${a * 0.9})`; ctx.lineWidth = 3;
    for (let k = 0; k < 3; k++) { const r = (ft * 1.6 - k * 0.18) * Math.min(Wv, Hv) * 0.7; if (r > 0) { ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, Math.PI * 2); ctx.stroke(); } }
    ctx.restore();
  }
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);

// ---------- js/03-vision.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Caméra & suivi du visage (sur le téléphone, gratuit) ============
const video = $('cam');
let detector = null, camStream = null, lastFace = null, landmarker = null, gestures = null, objects = null, visionLib = null, visionFiles = null;
const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14', MODELS = 'https://storage.googleapis.com/mediapipe-models';
async function startCamera() {
  if (cfg.camera === false) return;
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 }, audio: false });
    video.srcObject = camStream; await video.play();
    visionLib = await import(MP + '/vision_bundle.mjs');
    visionFiles = await visionLib.FilesetResolver.forVisionTasks(MP + '/wasm');
    try { // visage + expressions (jusqu'à 4 visages)
      for (const delegate of ['GPU', 'CPU']) { try { landmarker = await visionLib.FaceLandmarker.createFromOptions(visionFiles, { baseOptions: { modelAssetPath: MODELS + '/face_landmarker/face_landmarker/float16/1/face_landmarker.task', delegate }, runningMode: 'VIDEO', numFaces: 4, outputFaceBlendshapes: true }); break; } catch (e) { if (delegate === 'CPU') throw e; } }
    } catch (e) {
      detector = await visionLib.FaceDetector.createFromOptions(visionFiles, { baseOptions: { modelAssetPath: MODELS + '/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite', delegate: 'GPU' }, runningMode: 'VIDEO', minDetectionConfidence: 0.5 });
    }
    trackLoop(); loadExtraVision();
  } catch (e) { console.warn('Caméra / suivi indisponible', e); }
}
function stopCamera() { if (camStream) camStream.getTracks().forEach(t => t.stop()); camStream = null; video.srcObject = null; }
async function loadExtraVision(why) {
  if (!visionLib) return;
  const make = async (Cls, urls, opts) => { let err; for (const u of urls) for (const delegate of ['GPU', 'CPU']) { try { return await Cls.createFromOptions(visionFiles, { baseOptions: { modelAssetPath: u, delegate }, runningMode: 'VIDEO', ...opts }); } catch (e) { err = e; } } throw err; };
  if ((cfg.seeGest || why === 'hands') && !gestures) try { gestures = await make(visionLib.GestureRecognizer, [MODELS + '/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task', 'https://storage.googleapis.com/mediapipe-tasks/gesture_recognizer/gesture_recognizer.task'], { numHands: 1, minHandDetectionConfidence: 0.4, minHandPresenceConfidence: 0.4, minTrackingConfidence: 0.4 }); } catch (e) { logEx({ err: 'gestes indisponibles : ' + String(e.message || e).slice(0, 80) }); }
  if (cfg.seeObj && !objects) try { objects = await make(visionLib.ObjectDetector, [MODELS + '/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite', MODELS + '/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite'], { scoreThreshold: 0.55, maxResults: 5 }); } catch (e) { logEx({ err: 'objets indisponibles : ' + String(e.message || e).slice(0, 80) }); }
}
let lastTrack = 0, helloAt = 0, lastGest = 0, lastObj = 0;
const HELLO_AWAY = 20000; // absence avant le « coucou » (ms)
const busy = () => mode === 'speak' || mode === 'think' || mode === 'connecting' || now0() < flashAt + 4000;
const now0 = () => performance.now();
const cool = {}; // temps de repos par réaction
const cooled = (k, ms) => { const t = now0(); if (cool[k] && t - cool[k] < ms) return false; cool[k] = t; return true; };
function trackLoop(now = performance.now()) {
  const sleeping = !awake || mode === 'off', every = deepSleep ? 1200 : sleeping ? 450 : (mode === 'sleep' && now - eye.faceSeen > 60000 ? 250 : 120);
  if ((landmarker || detector) && video.readyState >= 2 && now - lastTrack > every) {
    lastTrack = now;
    let faces = [];
    try {
      if (landmarker) {
        const r = landmarker.detectForVideo(video, now);
        faces = (r.faceLandmarks || []).map((lm, i) => { let x0 = 1, x1 = 0, y0 = 1, y1 = 0; for (const p of lm) { if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
          const bs = {}; ((r.faceBlendshapes && r.faceBlendshapes[i] && r.faceBlendshapes[i].categories) || []).forEach(c => bs[c.categoryName] = c.score);
          return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, bs }; }).sort((a, b) => b.w - a.w);
      } else {
        const r = detector.detectForVideo(video, now);
        faces = (r.detections || []).map(d => { const b = d.boundingBox; return { cx: (b.originX + b.width / 2) / video.videoWidth, cy: (b.originY + b.height / 2) / video.videoHeight, w: b.width / video.videoWidth, bs: null }; });
      }
    } catch {}
    const f = faces[0];
    if (f) {
      eye.tx = clamp((0.5 - f.cx) * 2.2 * (cfg.mirror ? -1 : 1), -1, 1); eye.ty = clamp((f.cy - 0.45) * 2, -1, 1);
      const away = now - eye.faceSeen, back = eye.faceSeen > 0 && away > HELLO_AWAY && now - helloAt > 45000;
      if (back && mode === 'sleep' && !deepSleep) { awake = true; stim(); helloAt = now; setEmotion('content', 1800); eye.hop = now; say(pick(['Coucou !', 'Te revoilà !', 'Salut toi !']), 1600); if (cfg.bips) astro('content'); }
      else if (!awake && mode === 'sleep') { if (!deepSleep) wake(); }
      else stim();
      if (!eye.faceSince || away > 3000) eye.faceSince = now;
      eye.faceSeen = now; lastFace = { x: eye.tx, size: f.w, t: now };
      followStep();
      if (f.bs) noteMouth(f.bs, now);
      if (awake && f.bs && (cfg.seeExpr || game)) reactExpression(f.bs, now);
    }
    if (awake) seePeople(faces.length, now);
    // mains : environ 5 fois par seconde, seulement éveillé
    if (gestures && (cfg.seeGest || (game && game.hands)) && awake && now - lastGest > 200) { lastGest = now; try { reactGesture(gestures.recognizeForVideo(video, now + 1), now); } catch {} }
    // objets et animaux : toutes les 3 s
    if (objects && cfg.seeObj && awake && !busy() && now - lastObj > 3000) { lastObj = now; try { reactObjects(objects.detectForVideo(video, now + 2)); } catch {} }
  }
  requestAnimationFrame(trackLoop);
}
// ---- Expressions du visage (sourire, surprise, bâillement, clin d'œil, sourcils froncés) ----
let jawSince = 0, winkFrames = 0;
// La bouche de la personne bouge-t-elle ? Sert à savoir qu'elle a fini de parler même si la télé parle encore.
let mouthPrev = 0, mouthMovedAt = 0, mouthSeenAt = 0;
function noteMouth(b, now) {
  const m = (b.jawOpen || 0) + (b.mouthFunnel || 0) * 0.5 + (b.mouthPucker || 0) * 0.5 + (b.mouthLowerDownLeft || 0) * 0.5 + (b.mouthLowerDownRight || 0) * 0.5;
  if (Math.abs(m - mouthPrev) > 0.05) mouthMovedAt = now;
  mouthPrev = m; mouthSeenAt = now; lastBS = b; lastBSAt = now;
}
function reactExpression(b, now) {
  lastBS = b; lastBSAt = now; if (game) return;
  if (busy()) return;
  const smile = ((b.mouthSmileLeft || 0) + (b.mouthSmileRight || 0)) / 2, jaw = b.jawOpen || 0, brow = b.browInnerUp || 0;
  const frown = ((b.browDownLeft || 0) + (b.browDownRight || 0)) / 2, bl = b.eyeBlinkLeft || 0, br = b.eyeBlinkRight || 0;
  if (jaw > 0.55) { if (!jawSince) jawSince = now; } else jawSince = 0;
  winkFrames = (Math.abs(bl - br) > 0.45 && Math.max(bl, br) > 0.6) ? winkFrames + 1 : 0;
  if (winkFrames >= 2 && cooled('wink', 4000)) { eye.winkSide = bl > br ? 'L' : 'R'; eye.winkUntil = now + 600; setEmotion('malicieux', 1500); if (cfg.bips) astro('content', 0.5); return; }
  if (jawSince && now - jawSince > 1400 && cooled('yawn', 30000)) { jawSince = 0; setEmotion('fatigue', 3500); say(pick(['Aaaah… ça donne envie…', 'Contagieux, ce bâillement…']), 1800); return; }
  if (jaw > 0.45 && brow > 0.45 && cooled('surp', 8000)) { setEmotion('surpris', 1500); eye.hop = now; if (cfg.bips) astro('surpris', 0.5); return; }
  if (smile > 0.55 && cooled('smile', 7000)) { setEmotion('content', 2200); if (Math.random() < 0.3) pSparks(3); return; }
  if (frown > 0.55 && cooled('frown', 15000)) { setEmotion('confus', 2200); }
}
// ---- Mains : coucou, pouce, main ouverte, V, poing, doigt levé, « je t'aime » ----
let gestName = '', gestSince = 0, palmX = [];
function countFingers(lm) {
  if (!lm || lm.length < 21) return -1;
  const d = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
  let n = 0; for (const [tip, pip] of [[8, 6], [12, 10], [16, 14], [20, 18]]) if (d(tip, 0) > d(pip, 0) * 1.12) n++;
  if (d(4, 17) > d(3, 17) * 1.08 && d(4, 5) > d(3, 5) && d(4, 9) > d(5, 9) * 0.9) n++;
  return n;
}
let gestSeen = 0;
function reactGesture(r, now) {
  const g = r && r.gestures && r.gestures[0] && r.gestures[0][0], lm = r && r.landmarks && r.landmarks[0];
  // seuil plus bas pour le poing (souvent reconnu avec peu de confiance), et repli : main vue sans aucun doigt tendu = poing
  let name = g && g.score > (g.categoryName === 'Closed_Fist' ? 0.4 : 0.6) ? g.categoryName : 'None';
  const fingers = lm ? countFingers(lm) : -1;
  if (name === 'None' && lm && fingers === 0) name = 'Closed_Fist';
  const wrist = lm && lm[0];
  if (lm) lastHand = { name, t: now, fingers };
  if (game) return;
  // une image ratée au milieu d'un geste ne remet pas le compteur à zéro
  if (name === 'None' && gestName !== 'None' && now - gestSeen < 450) return;
  if (name !== 'None') gestSeen = now;
  if (name !== gestName) { gestName = name; gestSince = now; palmX = []; }
  if (name === 'Open_Palm' && wrist) { palmX.push(wrist.x); if (palmX.length > 12) palmX.shift(); }
  const held = now - gestSince;
  if (name === 'Open_Palm') {
    if (mode === 'speak' && held > 500 && cooled('palm', 2500)) { stopPlayback(); try { speechSynthesis.cancel(); } catch {} setEmotion('surpris', 900); if (eco.on) setTimeout(() => { if (eco.on) ecoListen(); }, 300); return; }
    let turns = 0; for (let i = 2; i < palmX.length; i++) if ((palmX[i] - palmX[i - 1]) * (palmX[i - 1] - palmX[i - 2]) < 0 && Math.abs(palmX[i] - palmX[i - 1]) > 0.015) turns++;
    if (turns >= 2 && !busy() && cooled('wave', 15000)) { palmX = []; setEmotion('content', 2000); eye.hop = now; say(pick(['Coucou !', 'Salut !', 'Hello !']), 1500); if (cfg.bips) astro('content'); }
    return;
  }
  if (busy() || held < (name === 'Closed_Fist' ? 350 : 600)) return;
  if (name === 'Thumb_Up' && eco.on && mode === 'listen' && held > 400 && cooled('thumbSend', 3000) && ecoSendNow()) return;
  if (name === 'Thumb_Up' && cooled('thumb', 8000)) { setEmotion('content', 2000); showSym('ok', 1200); if (cfg.bips) astro('ok'); }
  else if (name === 'Thumb_Down' && cooled('thumbd', 8000)) { setEmotion('triste', 2000); if (cfg.bips) astro('triste', 0.6); }
  else if (name === 'ILoveYou' && cooled('love', 10000)) { setEmotion('amoureux', 2500); pHearts && pHearts(4); }
  else if (name === 'Closed_Fist' && cooled('fist', 10000)) { setEmotion('surpris', 500); eye.hop = now; setTimeout(() => { setEmotion('malicieux', 1500); say('Check !', 1200); if (cfg.bips) astro('ok'); }, 500); }
  else if (name === 'Pointing_Up' && cooled('point', 10000)) { setEmotion('reflechit', 1800); eye.ty = -0.9; }
  else if (name === 'Victory' && held > 1000 && cooled('victory', 25000) && mode === 'sleep') { say('Une photo ? Souris !', 1500); takePhoto(); }
}
// ---- Visite, départ ----
let faceCount = 0, faceCountSince = 0, alone = 0, presentSince = 0;
function seePeople(n, now) {
  if (n !== faceCount) { faceCount = n; faceCountSince = now; }
  const stable = now - faceCountSince > 900;
  if (n >= 1 && !presentSince) presentSince = now;
  if (!stable) return;
  if (n <= 1) alone = alone || now;
  if (cfg.seeVisit && n >= 2 && alone && now - alone > 20000 && !busy() && cooled('visit', 180000)) { alone = 0; setEmotion('surpris', 900); eye.hop = now; setTimeout(() => { setEmotion('content', 2000); say(pick(['Oh, de la visite !', 'Bonjour bonjour !', 'Salut tout le monde !']), 1800); if (cfg.bips) astro('content'); }, 800); }
  if (n >= 2) alone = 0;
  if (cfg.seeVisit && n === 0 && presentSince && now - presentSince > 15000 && !busy() && cooled('leave', 120000)) { presentSince = 0; setTimeout(() => { if (faceCount === 0 && !busy()) setEmotion('triste', 1800); }, 1500); }
  if (n === 0) presentSince = 0;
}
// ---- Objets et animaux ----
const OBJ_FR = { cat: ['Oh, un chat !', 'Minou !'], dog: ['Oh, un chien !', 'Un toutou !'], bird: ['Un oiseau ?!'], cup: ['Petite pause café ?', 'Ça sent bon ?'], 'cell phone': ['Tu ne me remplaces pas, hein ?'], book: ['Tu lis quoi ?'], laptop: ['Au travail !'], 'teddy bear': ['Un copain !'], banana: ['Une banane !'], apple: ['Une pomme, c’est sain !'], pizza: ['Pizza !'], cake: ['Du gâteau ?!'], scissors: ['Attention aux ciseaux !'], bottle: ['Pense à boire !'], 'wine glass': ['Santé !'], remote: ['On regarde quoi ?'] };
function reactObjects(r) {
  const seen = (r.detections || []).map(d => d.categories && d.categories[0]).filter(c => c && OBJ_FR[c.categoryName]);
  if (!seen.length || !cooled('objAny', 120000)) return;
  const c = seen.find(x => cooled('obj_' + x.categoryName, 600000));
  if (!c) { cool.objAny = 0; return; }
  const animal = ['cat', 'dog', 'bird'].includes(c.categoryName);
  setEmotion(animal ? 'amoureux' : 'surpris', 1800); eye.hop = performance.now(); say(pick(OBJ_FR[c.categoryName]), 1800); if (cfg.bips) astro(animal ? 'content' : 'surpris', 0.6);
}
// ---- Mouvement et lumière : une vignette de 32 × 24 pixels, 4 fois par seconde (très léger) ----
const tiny = document.createElement('canvas'); tiny.width = 32; tiny.height = 24; const tctx = tiny.getContext('2d', { willReadFrequently: true });
let prevPix = null, lumaHist = [], darkSince = 0, glanceUntil = 0;
setInterval(() => {
  if (!camStream || video.readyState < 2 || document.visibilityState !== 'visible') return;
  tctx.drawImage(video, 0, 0, 32, 24); const px = tctx.getImageData(0, 0, 32, 24).data, now = performance.now();
  let luma = 0, moved = 0, mx = 0; const cur = new Uint8Array(768);
  for (let i = 0, k = 0; i < px.length; i += 4, k++) { const l = (px[i] * 3 + px[i + 1] * 6 + px[i + 2]) / 10; cur[k] = l; luma += l; if (prevPix && Math.abs(l - prevPix[k]) > 28) { moved++; mx += k % 32; } }
  luma /= 768; prevPix = cur; motionNow = moved;
  lumaHist.push(luma); if (lumaHist.length > 12) lumaHist.shift();
  const base = lumaHist[0];
  if (cfg.seeLight) {
    if (luma < 22 && base > 55) darkSince = darkSince || now;
    if (darkSince && luma < 22 && now - darkSince > 1200 && awake && mode === 'sleep' && cooled('dark', 60000)) { darkSince = 0; setEmotion('fatigue', 2500); say('Oh… bonne nuit…', 1600); setTimeout(() => { if (mode === 'sleep') { awake = false; stim(); } }, 2500); }
    if (luma >= 22) darkSince = 0;
    if (luma > 60 && base < 25 && !awake && !deepSleep && cooled('light', 20000)) { wake(); setEmotion('surpris', 900) }
  }
  if (cfg.seeMove && awake && mode === 'sleep' && now - eye.faceSeen > 1500 && moved > 25 && moved < 500) {
    eye.tx = clamp((0.5 - (mx / moved) / 32) * 2.2 * (cfg.mirror ? -1 : 1), -1, 1); eye.ty = 0; glanceUntil = now + 1200; stim();
  }
}, 250);
// ---- Commentaires spontanés par l'IA (option, désactivée par défaut) ----
let lastAiLook = Date.now();
async function blurt(text) {
  if (mode !== 'sleep' || !awake) return;
  ensurePlay(); await initDroid(); mode = 'speak'; moodFrom(text);
  try { if (PIPER_VOICES[cfg.voiceEngine]) { playBuf(await piperBuf(text)); await waitSpoken(); } else say(text, 3000); } catch { say(text, 3000); }
  if (mode === 'speak') mode = 'sleep';
}
setInterval(async () => {
  if (!cfg.seeAI || !camStream || mode !== 'sleep' || !awake || deepSleep) return;
  if (Date.now() - lastAiLook < (cfg.seeAIMin || 10) * 60000) return;
  if (performance.now() - eye.faceSeen > 30000) return; // seulement s'il y a quelqu'un
  const h = new Date().getHours(); if (h >= 23 || h < 7) return;
  lastAiLook = Date.now(); const img = grabFrame(); if (!img) return;
  const r = await visionAsk("Fais une remarque spontanée, gentille et curieuse sur ce que tu vois (une seule phrase, 14 mots maximum), comme un petit robot de bureau qui observe la pièce. S'il n'y a rien d'intéressant, réponds seulement : RIEN.", img);
  logEx({ heard: '(coup d’œil spontané)', tier: r.tier || 0, who: r.who || 'Téléphone', model: r.model || '', cost: r.cost || 0, err: r.err, reply: r.say });
  if (r.tier) addSpend(r.tier, r.cost || 0);
  if (!r.err && r.say && !/^\W*rien\W*$/i.test(r.say)) blurt(r.say.replace(/\bRIEN\b/g, '').trim());
}, 30000);
// ---- Prendre une photo : compte à rebours dans les yeux, flash, déclic, enregistrement ----
const PHOTO_RE = /\b(prends?|prendre|fais|faire|tire|tirer)[ -](moi |nous |moi en |nous en |en )?(une |la |un |)(photo|selfie|portrait)\b(?! (de|du|des) )|\bsouris(ez)?\b.*photo|\bclic clac\b/;
let flashAt = 0;
function shutter() {
  ensurePlay(); const t = playCtx.currentTime + 0.01, out = playCtx.createGain(); out.gain.value = 0.5; out.connect(playCtx.destination);
  for (const [dt, dur, f] of [[0, 0.035, 3200], [0.085, 0.05, 1800]]) {
    const n = playCtx.createBuffer(1, Math.round(playCtx.sampleRate * dur), playCtx.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const src = playCtx.createBufferSource(), bp = playCtx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 0.8;
    src.buffer = n; src.connect(bp); bp.connect(out); src.start(t + dt);
  }
}
const wait = (ms) => new Promise(r => setTimeout(r, ms));
async function takePhoto() {
  const track = camStream && camStream.getVideoTracks()[0];
  if (!track || track.readyState !== 'live') return false;
  setEmotion('content', 4000);
  for (const n of [3, 2, 1]) { showSym('n' + n, 700); if (cfg.bips) astro('ok', 0.35); await wait(700); }
  let blob = null;
  try { if ('ImageCapture' in window) blob = await Promise.race([new ImageCapture(track).takePhoto(), wait(2500).then(() => null)]); } catch {}
  if (!blob && video.videoWidth) { const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight; c.getContext('2d').drawImage(video, 0, 0); blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92)); }
  flashAt = performance.now(); shutter(); if (navigator.vibrate) navigator.vibrate(30);
  if (!blob) return false;
  const d = new Date(), p = (x) => String(x).padStart(2, '0');
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `Louis_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.jpg`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  await wait(250); eye.winkSide = 'R'; eye.winkUntil = performance.now() + 650; setEmotion('malicieux', 1600); pSparks(6);
  await wait(700); showSym('ok', 1200);
  return true;
}
function grabFrame() {
  if (!video.videoWidth) return null;
  const c = document.createElement('canvas'); const s = Math.min(1, 640 / video.videoWidth);
  c.width = video.videoWidth * s; c.height = video.videoHeight * s;
  c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.75).split(',')[1];
}

// ---------- js/04-audio-reveil.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Réveil par « Louis » ============
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, recWanted = false;
function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
const WAKE_RE = /\b(louis|louie|loui|louise|lewis|luis|louy|loys)\b/;
let wakeErrAt = 0;
function startWake() {
  if (!SR || !cfg.wake || rec) return;
  recWanted = true;
  rec = new SR(); rec.lang = 'fr-FR'; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 3; rec._born = Date.now();
  let heardAt = 0, lastRaw = '', fallback = null;
  rec.onresult = (ev) => {
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const t = [...ev.results[i]].map(a => norm(a.transcript)).join(' | ');
      if (WAKE_RE.test(t)) {
        const raw = ev.results[i][0].transcript.replace(/^.*?\b(louis|louie|loui|louise|lewis|luis|louy|loys)\b[\s,.!?]*/i, '');
        if (!heardAt) { heardAt = Date.now(); wake(); setEmotion('surpris', 900); pBang('!'); fallback = setTimeout(() => { stopWake(); startSession(lastRaw); }, 1800); }
        lastRaw = raw.length > 2 ? raw : '';
        if (ev.results[i].isFinal) { clearTimeout(fallback); stopWake(); startSession(lastRaw); return; }
      }
    }
  };
  const me = rec;
  rec.onend = () => { if (rec !== me) return; rec = null; if (recWanted && mode === 'sleep') setTimeout(startWake, 400); };
  rec.onerror = (e) => { if (e.error === 'not-allowed') { recWanted = false; setStatus('Micro refusé pour le réveil vocal'); } else if (!['no-speech', 'aborted'].includes(e.error) && Date.now() - wakeErrAt > 60000) { wakeErrAt = Date.now(); logEx({ err: 'réveil vocal : ' + e.error }); } };
  try { rec.start(); } catch { rec = null; }
}
function stopWake() { recWanted = false; if (rec) { try { rec.abort(); } catch {} rec = null; } }
// garde-fou : si l'écoute du prénom s'est arrêtée toute seule, on la relance
setInterval(() => {
  if (mode !== 'sleep' || !cfg.wake || !SR || document.visibilityState !== 'visible' || document.querySelector('dialog[open]')) return;
  if (rec && Date.now() - rec._born > 60000) { const r = rec; rec = null; try { r.abort(); } catch {} } // écoute figée : on la renouvelle chaque minute
  if (!rec) startWake();
}, 3000);

// ============ Audio : micro (16 kHz) et haut-parleur (24 kHz) ============
let micCtx = null, micStream = null, micNode = null, playCtx = null, analyser = null, playQueue = [], nextTime = 0;
const WORKLET = `class P extends AudioWorkletProcessor{constructor(){super();this.b=new Int16Array(1600);this.i=0}
process(inp){const c=inp[0]&&inp[0][0];if(c){for(let k=0;k<c.length;k++){let s=Math.max(-1,Math.min(1,c[k]));this.b[this.i++]=s<0?s*32768:s*32767;if(this.i>=this.b.length){this.port.postMessage(this.b.slice(0));this.i=0}}}return true}}
registerProcessor('pcm-capture',P)`;
function b64FromInt16(a) { const u = new Uint8Array(a.buffer); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
let micSrc = null, micReady = null;
function initMicCtx() {
  if (micReady) return micReady;
  micCtx = new AudioContext({ sampleRate: 16000 });
  micReady = micCtx.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }))).then(() => {
    micNode = new AudioWorkletNode(micCtx, 'pcm-capture');
    const mute = micCtx.createGain(); mute.gain.value = 0; micNode.connect(mute); mute.connect(micCtx.destination);
    micNode.port.onmessage = (e) => {
      if (!micSrc || !ws || ws.readyState !== 1 || !ready) return;
      let m = 0; for (let i = 0; i < e.data.length; i += 8) m = Math.max(m, Math.abs(e.data[i])); eye.mic = lerp(eye.mic, Math.min(1, m / 12000), 0.5);
      if (cfg.half && (mode === 'speak' || isSpeaking())) return;
      ws.send(JSON.stringify({ realtimeInput: { audio: { data: b64FromInt16(e.data), mimeType: 'audio/pcm;rate=16000' } } }));
    };
  });
  return micReady;
}
async function startMic() {
  await initMicCtx();
  if (micCtx.state === 'suspended') await micCtx.resume();
  micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  micSrc = micCtx.createMediaStreamSource(micStream);
  micSrc.connect(micNode);
}
function stopMic() {
  try { micSrc && micSrc.disconnect(); } catch {}
  micStream && micStream.getTracks().forEach(t => t.stop());
  micSrc = null; micStream = null; eye.mic = 0;
}
function ensurePlay() {
  if (!playCtx) { playCtx = new AudioContext({ sampleRate: 24000 }); analyser = playCtx.createAnalyser(); analyser.fftSize = 256; analyser.connect(playCtx.destination); }
  if (playCtx.state === 'suspended') playCtx.resume();
}
// ---- Effet droïde (Web Audio) : toute la voix de Louis passe par ici ----
const DROIDS = {
  // grave / très grave : voix naturelle (aucun effet robot), plus basse, débit normal, un peu de coffre
  grave:        { wet: 100, pitch: 86, metal: 0, ring: 0, crush: 0, radio: 0, clean: 1, chest: 4, drive: 0.4, lp: 9500, presence: 0 },
  tresgrave:    { wet: 100, pitch: 77, metal: 0, ring: 0, crush: 0, radio: 0, clean: 1, chest: 5, drive: 0.7, lp: 8000, presence: 1 },
  protocolaire: { wet: 65, pitch: 103, metal: 40, ring: 18, crush: 0, radio: 15 },
  petit:        { wet: 80, pitch: 122, metal: 45, ring: 40, crush: 15, radio: 10 },
  lourd:        { wet: 85, pitch: 80, metal: 60, ring: 55, crush: 10, radio: 40 },
  retro:        { wet: 90, pitch: 108, metal: 20, ring: 15, crush: 75, radio: 0 },
  talkie:       { wet: 80, pitch: 100, metal: 15, ring: 10, crush: 20, radio: 90 },
  aucun:        { wet: 0, pitch: 100, metal: 0, ring: 0, crush: 0, radio: 0 }
};
const CRUSH = `class C extends AudioWorkletProcessor{static get parameterDescriptors(){return[{name:'bits',defaultValue:16},{name:'step',defaultValue:1}]}
constructor(){super();this.h=0;this.c=0}process(i,o,p){const a=i[0][0],b=o[0][0];if(!a)return true;const bits=p.bits[0],st=Math.max(1,Math.round(p.step[0])),q=Math.pow(2,bits-1);
for(let k=0;k<a.length;k++){if(this.c++%st===0)this.h=Math.round(a[k]*q)/q;b[k]=this.h}return true}}registerProcessor('crush',C)`;
let droid = null, droidP = null;
function initDroid() {
  ensurePlay(); if (droidP) return droidP;
  droidP = playCtx.audioWorklet.addModule(URL.createObjectURL(new Blob([CRUSH], { type: 'application/javascript' }))).then(() => {
    const ac = playCtx, n = {};
    n.input = ac.createGain(); n.dry = ac.createGain(); n.wet = ac.createGain();
    n.hp = ac.createBiquadFilter(); n.hp.type = 'highpass'; n.lp = ac.createBiquadFilter(); n.lp.type = 'lowpass';
    n.peak = ac.createBiquadFilter(); n.peak.type = 'peaking'; n.peak.frequency.value = 1800; n.peak.Q.value = 1.2;
    n.ringIn = ac.createGain(); n.ringClean = ac.createGain(); n.ringMod = ac.createGain(); n.ringMod.gain.value = 0; n.ringOut = ac.createGain();
    n.osc = ac.createOscillator(); n.osc.frequency.value = 60; n.oscAmt = ac.createGain(); n.osc.connect(n.oscAmt); n.oscAmt.connect(n.ringMod.gain); n.osc.start();
    n.combIn = ac.createGain(); n.delay = ac.createDelay(0.05); n.fb = ac.createGain(); n.combOut = ac.createGain(); n.combDry = ac.createGain();
    n.crush = new AudioWorkletNode(ac, 'crush'); n.drive = ac.createWaveShaper();
    // grain « éraillé » : un bruit filtré très grave fait trembler le volume de façon irrégulière (comme des cordes vocales fatiguées)
    { const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      n.noise = ac.createBufferSource(); n.noise.buffer = nb; n.noise.loop = true; n.noiseLp = ac.createBiquadFilter(); n.noiseLp.type = 'bandpass'; n.noiseLp.frequency.value = 55; n.noiseLp.Q.value = 0.8;
      n.noiseAmt = ac.createGain(); n.noiseAmt.gain.value = 0; n.noise.connect(n.noiseLp); n.noiseLp.connect(n.noiseAmt); n.noiseAmt.connect(n.ringMod.gain); n.noise.start(); }
    n.chest = ac.createBiquadFilter(); n.chest.type = 'lowshelf'; n.chest.frequency.value = 220; n.chest.gain.value = 0;
    n.comp = ac.createDynamicsCompressor(); n.comp.threshold.value = -20; n.comp.ratio.value = 4; n.master = ac.createGain(); n.master.gain.value = 1.15;
    n.input.connect(n.dry); n.dry.connect(n.comp); n.input.connect(n.hp); n.hp.connect(n.ringIn);
    n.ringIn.connect(n.ringClean); n.ringIn.connect(n.ringMod); n.ringClean.connect(n.ringOut); n.ringMod.connect(n.ringOut);
    n.ringOut.connect(n.combIn); n.combIn.connect(n.combDry); n.combIn.connect(n.delay); n.delay.connect(n.fb); n.fb.connect(n.delay); n.delay.connect(n.combOut);
    n.combDry.connect(n.crush); n.combOut.connect(n.crush); n.crush.connect(n.drive); n.drive.connect(n.peak); n.peak.connect(n.lp); n.lp.connect(n.chest); n.chest.connect(n.wet); n.wet.connect(n.comp);
    n.comp.connect(n.master); n.master.connect(analyser);
    droid = n; applyDroid();
  }).catch(e => { logEx({ err: 'effet droïde : ' + e.message }); });
  return droidP;
}
const droidFx = () => DROIDS[cfg.droid] || DROIDS.protocolaire;
function applyDroid() {
  if (!droid) return; const f = droidFx(), n = droid, t = playCtx.currentTime, s = (p, v) => p.setTargetAtTime(v, t, 0.03);
  const w = f.wet / 100; s(n.dry.gain, 1 - w); s(n.wet.gain, w);
  const r = f.ring / 100, rp = (f.rasp || 0) / 100; s(n.ringClean.gain, 1 - r * 0.85 - rp * 0.25); s(n.oscAmt.gain, r * 1.2); s(n.osc.frequency, 30 + r * 90); s(n.noiseAmt.gain, rp * 8);
  s(n.chest.gain, f.chest || 0);
  const m = f.metal / 100; s(n.fb.gain, m * 0.82); s(n.combOut.gain, f.clean ? 0 : 0.25 + m * 0.75); s(n.combDry.gain, 1 - m * 0.4); s(n.delay.delayTime, 0.012 - m * 0.006);
  const c = f.crush / 100; n.crush.parameters.get('bits').setValueAtTime(c > 0 ? 16 - c * 12 : 16, t); n.crush.parameters.get('step').setValueAtTime(1 + Math.round(c * 7), t);
  const ra = f.radio / 100; s(n.hp.frequency, 80 + ra * 420); s(n.lp.frequency, f.lp || 11000 - ra * 8000); s(n.peak.gain, f.presence ?? 2 + ra * 7);
  const k = f.drive ?? ra * 6 + c * 2, cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; cv[i] = k <= 0 ? x : (1 + k) * x / (1 + k * Math.abs(x)); } n.drive.curve = cv;
}
function playBuf(buf) {
  ensurePlay(); const rate = droidFx().pitch / 100;
  const s = playCtx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate; s.connect(droid ? droid.input : analyser);
  const t = Math.max(nextTime, playCtx.currentTime + 0.04); s.start(t); nextTime = t + buf.duration / rate;
  playQueue.push(s); s.onended = () => { playQueue = playQueue.filter(x => x !== s); };
}
function playPcm(b64) {
  ensurePlay();
  const bin = atob(b64), n = bin.length >> 1, buf = playCtx.createBuffer(1, n, 24000), ch = buf.getChannelData(0);
  for (let i = 0; i < n; i++) { let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); if (v >= 32768) v -= 65536; ch[i] = v / 32768; }
  playBuf(buf);
}
// ---- Langage astromech : bips originaux fabriqués à la volée ----
function tone(f0, f1, d, type = 'sine', vib = 0) { return { f0, f1, d, type, vib }; }
function bseq(k, lo, hi, up, d) { const o = []; for (let i = 0; i < k; i++) { const a = up ? lo + (hi - lo) * i / k : lo + Math.random() * (hi - lo); o.push(tone(a, up ? a * 1.25 : lo + Math.random() * (hi - lo), d * (0.7 + Math.random() * 0.8), 'sine', Math.random() < 0.3 ? 12 : 0)); if (Math.random() < 0.25) o.push(tone(0, 0, 0.03)); } return o; }
const ASTRO = {
  content: () => bseq(5, 900, 2400, true, 0.07),
  ok: () => [tone(1200, 1500, 0.07), tone(0, 0, 0.04), tone(1800, 2200, 0.09)],
  surpris: () => [tone(700, 3200, 0.28, 'sine', 6)],
  triste: () => [tone(1400, 500, 0.55, 'sine', 4), tone(0, 0, 0.08), tone(700, 350, 0.4, 'sine', 3)],
  refus: () => [tone(260, 200, 0.16, 'square'), tone(0, 0, 0.05), tone(220, 170, 0.22, 'square')],
  reflechit: () => bseq(6, 600, 1600, false, 0.05)
};
function astro(kind, vol = 0.8) {
  if (!cfg.bips || !ASTRO[kind]) return; ensurePlay();
  let t = playCtx.currentTime + 0.02; const out = playCtx.createGain(); out.gain.value = 0.2 * vol; out.connect(analyser);
  for (const x of ASTRO[kind]()) {
    if (x.f0 > 0) { const o = playCtx.createOscillator(), g = playCtx.createGain(); o.type = x.type; o.frequency.setValueAtTime(x.f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(40, x.f1), t + x.d);
      if (x.vib) { const l = playCtx.createOscillator(), lg = playCtx.createGain(); l.frequency.value = x.vib; lg.gain.value = x.f0 * 0.06; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + x.d); }
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.008); g.gain.setValueAtTime(1, t + x.d - 0.015); g.gain.linearRampToValueAtTime(0, t + x.d);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + x.d + 0.02); }
    t += x.d;
  }
}
function stopPlayback() { playQueue.forEach(s => { try { s.stop(); } catch {} }); playQueue = []; nextTime = 0; }
const isSpeaking = () => playCtx && playCtx.currentTime < nextTime - 0.02;
const lvlBuf = new Uint8Array(128);
function speakLevel() { if (!analyser) return 0; analyser.getByteTimeDomainData(lvlBuf); let m = 0; for (const v of lvlBuf) m = Math.max(m, Math.abs(v - 128)); return Math.min(1, m / 60); }
function beep() { ensurePlay(); for (let k = 0; k < 3; k++) { const o = playCtx.createOscillator(), g = playCtx.createGain(); o.frequency.value = 880; g.gain.value = 0.2; o.connect(g); g.connect(playCtx.destination); const t = playCtx.currentTime + k * 0.35; o.start(t); o.stop(t + 0.18); } }

// ============ Émotions déduites de ce qu'il dit (gratuit, sans appel d'outil) ============
let moodAt = 0;
function moodFrom(text) {
  const now = performance.now(); if (now - moodAt < 1500) return;
  const t = norm(text.slice(-90));
  let e = null;
  if (/(haha|hihi|hé hé|mdr|trop drole|rigol)/.test(t)) e = 'rire';
  else if (/(desole|dommage|malheureusement|triste|navre|oups)/.test(t)) e = 'triste';
  else if (/(j.adore|je t.aime|trop mignon|calin|bisou)/.test(t)) e = 'amoureux';
  else if (/(waouh|wow|incroyable|oh la la|ah bon|serieux \?)/.test(t)) e = 'surpris';
  else if (/(super|genial|parfait|bravo|chouette|top|excellent|avec plaisir|bien sur|c.est fait|voila)/.test(t)) e = 'content';
  else if (/(hmm|voyons|je reflechis|attends)/.test(t)) e = 'reflechit';
  else if (/(grr|enerv|pas content|agace)/.test(t)) e = 'colere';
  else if (/(je ne comprends pas|pas compris|comment ca \?|hein \?|pardon \?)/.test(t)) e = 'confus';
  else if (/(vraiment \?|tu es sur|tu es sure|mouais|bof|j.en doute)/.test(t)) e = 'sceptique';
  if (e) { moodAt = now; setEmotion(e, 2200); if (e === 'rire') pSparks(4); if (e === 'amoureux') pHearts(4); if (e === 'triste') pTear(); }
}

// ---------- js/05-outils-personnalite.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Outils que Gemini peut utiliser ============
const WEB_TOOL = { name: 'chercher_web', description: 'Recherche : actualité (derniers titres de la presse), définitions et personnes connues (Wikipédia), toute info que tu ignores. Renvoie des éléments à résumer.', parameters: { type: 'OBJECT', properties: { question: { type: 'STRING' } }, required: ['question'] } };
const TOOLS = [
  { name: 'afficher_carte', description: "Affiche un grand panneau à l'écran à la place du visage : recette, liste, étapes, chiffres, définition, adresse. Pour une recette : elements = ingrédients, etapes = préparation.",
    parameters: { type: 'OBJECT', properties: { titre: { type: 'STRING' }, sous_titre: { type: 'STRING' }, texte: { type: 'STRING' }, elements: { type: 'ARRAY', items: { type: 'STRING' } }, titre_elements: { type: 'STRING' }, etapes: { type: 'ARRAY', items: { type: 'STRING' } }, duree_secondes: { type: 'INTEGER' } }, required: ['titre'] } },
  { name: 'masquer_carte', description: 'Retire le panneau affiché.' },
  { name: 'meteo', description: 'Météo actuelle et des 3 prochains jours (gratuit). Affiche une météo animée en grand et renvoie le résumé à dire.',
    parameters: { type: 'OBJECT', properties: { ville: { type: 'STRING', description: 'Vide = ville de l’utilisateur' } } } },
  { name: 'minuteur', description: 'Minuteur visible avec alarme.', parameters: { type: 'OBJECT', properties: { secondes: { type: 'INTEGER' }, libelle: { type: 'STRING' } }, required: ['secondes'] } },
  { name: 'retenir', description: "Mémorise un fait durable et utile sur l'utilisateur ou ses proches (phrase courte, sans répéter le prénom de la personne).", parameters: { type: 'OBJECT', properties: { fait: { type: 'STRING' }, categorie: { type: 'STRING', enum: ['famille', 'lieux', 'gouts', 'projets', 'maison', 'habitudes', 'divers'] }, personne: { type: 'STRING', description: 'prénom du proche concerné, vide si c’est l’utilisateur' }, remplace: { type: 'STRING', description: 'texte du souvenir existant que celui-ci met à jour, sinon vide' } }, required: ['fait', 'categorie'] } },
  { name: 'oublier', description: 'Efface un fait mémorisé.', parameters: { type: 'OBJECT', properties: { fait: { type: 'STRING' } }, required: ['fait'] } },
  { name: 'regarder', description: 'Regarder avec la caméra ce qu’il y a devant Louis (pour décrire, pas pour enregistrer).' },
  { name: 'prendre_photo', description: 'Prendre une photo et l’enregistrer dans la galerie du téléphone (quand on te dit « prends une photo »).' },
  { name: 'se_deplacer', description: 'Fait bouger le corps à chenilles (si on te le demande).',
    parameters: { type: 'OBJECT', properties: { action: { type: 'STRING', enum: ['avancer','reculer','tourner_gauche','tourner_droite','demi_tour','tour_complet','danser','stop','me_suivre','viens_ici'] }, duree_ms: { type: 'INTEGER', description: 'pour avancer/reculer, 300 à 3000' }, angle: { type: 'INTEGER', description: 'pour tourner, en degrés' } }, required: ['action'] } },
  { name: 'dormir', description: "Termine la conversation (au revoir, merci c'est tout, tais-toi, dors)." }
];
let cardTimer = null, timerInt = null, wantSleep = false, quickEnd = false, endAt = 0;
function showCard({ titre, sous_titre, texte, elements, titre_elements, etapes, duree_secondes }) {
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const hasL = elements && elements.length, hasE = etapes && etapes.length;
  const list = hasL ? `<div><h3>${esc(titre_elements || (hasE ? 'Ingrédients' : ''))}</h3><ul>${elements.map(e => `<li>${esc(e)}</li>`).join('')}</ul></div>` : '';
  const steps = hasE ? `<div><h3>${hasL ? 'Préparation' : 'Étapes'}</h3><ol>${etapes.map(e => `<li>${esc(e)}</li>`).join('')}</ol></div>` : '';
  cardEl.innerHTML = `<span class="close">toucher pour fermer</span><h2>${esc(titre)}</h2>${sous_titre ? `<p class="sub">${esc(sous_titre)}</p>` : ''}${texte ? `<p>${esc(texte)}</p>` : ''}${hasL || hasE ? `<div class="cols${hasL && hasE ? '' : ' one'}">${list}${steps}</div>` : ''}`;
  cardEl.scrollTop = 0; weather = null; cardEl.classList.add('on'); clearTimeout(cardTimer);
  cardTimer = setTimeout(hideCard, clamp(duree_secondes || (hasE ? 240 : 60), 10, 1800) * 1000);
}
function hideCard() { cardEl.classList.remove('on'); }
cardEl.addEventListener('click', hideCard);
function startTimer(sec, label) {
  clearInterval(timerInt); const end = Date.now() + sec * 1000; timerEl.style.display = 'block';
  const tick = () => {
    const left = Math.max(0, Math.round((end - Date.now()) / 1000));
    timerEl.innerHTML = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}${label ? `<small>${label.replace(/</g, '&lt;')}</small>` : ''}`;
    if (left <= 0) { clearInterval(timerInt); beep(); wake(); setEmotion('surpris', 4000); pBang('!'); say('C’est l’heure !', 4000); showCard({ titre: 'Minuteur terminé', texte: label || '', duree_secondes: 60 }); setTimeout(() => { timerEl.style.display = 'none'; }, 8000); }
  };
  tick(); timerInt = setInterval(tick, 500);
}
async function runTool(name, args) {
  switch (name) {
    case 'afficher_carte': showCard(args); return 'affiché';
    case 'masquer_carte': hideCard(); weather = null; return 'ok';
    case 'meteo': return await meteo(args.ville);
    case 'minuteur': quickEnd = true; startTimer(args.secondes, args.libelle); return `minuteur lancé (${args.secondes} s)`;
    case 'retenir': { const r = memRemember(args.fait, args.categorie, args.personne, args.remplace); if (memory.length > 60) store.set('louis.memAutoTidy', 1); return r; }
    case 'oublier': {
      const q = norm(args.fait); const before = memory.length;
      memory = memory.filter(m => !norm(m.fait).includes(q) && !q.includes(norm(m.fait)) && !(m.qui && norm(m.qui) === q)); saveMem();
      return before > memory.length ? 'oublié' : 'rien trouvé';
    }
    case 'prendre_photo': return (await takePhoto()) ? 'photo enregistrée dans la galerie' : 'caméra indisponible';
    case 'regarder': {
      const img = grabFrame(); if (!img) return 'caméra indisponible';
      if (eco.on) { eco.img = img; return 'photo jointe ci-dessous : décris-la'; }
      if (!ws) return 'caméra indisponible dans ce mode';
      ws.send(JSON.stringify({ realtimeInput: { video: { data: img, mimeType: 'image/jpeg' } } }));
      return 'photo envoyée';
    }
    case 'se_deplacer': return await bodyMove(args.action, args.duree_ms, args.angle);
    case 'maison_chercher': return haReady() ? await haSearch(args.texte, args.domaine) : 'Home Assistant non configuré';
    case 'maison_allumes': { if (!haReady()) return 'Home Assistant non configuré'; const l = await haOn(); return l.length ? 'allumé : ' + l.join(', ') : 'rien n’est allumé'; }
    case 'maison_etat': return haReady() ? await haState(args.entity_id) : 'Home Assistant non configuré';
    case 'maison_commander': if (!haReady()) return 'Home Assistant non configuré'; quickEnd = true; return await haCommand(args.entity_id, args.action, args.valeur);
    case 'chercher_web': return await webSearch(args.question);
    case 'dormir': wantSleep = true; return 'ok, dis au revoir en une phrase';
  }
  return 'outil inconnu';
}

// ============ Personnalité (100 % locale, aucun coût API) ============
const night = () => { const h = new Date().getHours(); return h >= 22 || h < 7; };
function stim() { lastStim = performance.now(); }
function sleepNow() { awake = false; deepSleep = true; stim(); }
function wake() { deepSleep = false; if (!awake) { awake = true; setEmotion('surpris', 700); setTimeout(() => setEmotion('content', 1400), 700); if (Math.random() < 0.5) say(pick(['Hein ? Quoi ?', 'Oh ! Salut !', 'J’dormais pas…'])); } stim(); }
function idleTick(now) {
  if (mode !== 'sleep') return;
  if (awake && now - lastStim > (night() ? 90000 : 240000)) { awake = false; say('Bon… dodo.', 1500); return; }
  if (!awake || now < nextIdle) return;
  nextIdle = now + 5000 + Math.random() * 9000;
  const r = Math.random();
  if (r < (night() ? 0.4 : 0.14)) { setEmotion('fatigue', 1800); if (Math.random() < 0.4) say('Aaahh…', 1300); }
  else if (r < 0.36) { eye.tx = Math.random() < 0.5 ? -0.95 : 0.95; eye.ty = -0.2; eye.wanderAt = now + 1200; }
  else if (r < 0.48) { eye.winkSide = pick(['L', 'R']); eye.winkUntil = now + 400; }
  else if (r < 0.60) { setEmotion('content', 1800); for (let i = 0; i < 4; i++) setTimeout(pNote, i * 350); }
  else if (r < 0.70) { setEmotion('content', 1500); eye.hop = now; pSparks(3); }
  else if (r < 0.80) { setEmotion('malicieux', 1500); eye.tx = 0.8; eye.wanderAt = now + 1500; }
  else if (r < 0.88) { setEmotion('reflechit', 2000); if (Math.random() < 0.5) pBang('?'); }
  else { setEmotion('surpris', 900); eye.tx = rnd(-1, 1); eye.ty = -0.6; eye.wanderAt = now + 1200; }
}
// Toucher : 1 tape = réaction, 2 tapes = dormir/réveiller, 3 tapes = chatouilles, appui long = parler, glisser = caresse
let pDown = null, longTimer = null, tapTimer = null, taps = 0, lastTapPos = null, caressHearts = 0;
canvas.addEventListener('pointerdown', (e) => {
  pDown = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, dist: 0, long: false, caress: false };
  longTimer = setTimeout(() => {
    if (!pDown || pDown.dist > 20) return; pDown.long = true; clearTimeout(tapTimer); taps = 0; buzz(40);
    if (!ws && !eco.on) { wake(); setEmotion('surpris', 800); pBang('!'); startSession(); }
  }, 650);
});
canvas.addEventListener('pointermove', (e) => {
  if (!pDown) return; pDown.dist += Math.hypot(e.clientX - pDown.x, e.clientY - pDown.y); pDown.x = e.clientX; pDown.y = e.clientY;
  if (pDown.dist > 120 && !pDown.caress) { pDown.caress = true; clearTimeout(longTimer); wake(); setEmotion('amoureux', 3500); pHearts(8); buzz(20); love(15); purr(); caressHearts = 0; if (Math.random() < 0.5) say(pick(['Mmmh…', 'Encore !', 'Ronron…'])); }
  else if (pDown.caress && pDown.dist > (caressHearts + 1) * 90) { caressHearts++; pHearts(1); if (caressHearts % 4 === 0) purr(); eye.emoUntil = performance.now() + 2500; }
});
canvas.addEventListener('pointerup', (e) => {
  clearTimeout(longTimer); const p = pDown; pDown = null;
  if (!p || p.long || p.caress || p.dist > 20) return;
  taps++; lastTapPos = { x: e.clientX, y: e.clientY }; clearTimeout(tapTimer);
  tapTimer = setTimeout(() => { const n = taps; taps = 0; stim(); onTaps(n, lastTapPos); }, 300);
});
function onTaps(n, pos) {
  if (game && game.onTap) { game.onTap(); return; }
  if (veil.on) { veilleuse(false); return; }
  love(2);
  const now = performance.now(), f = eye.face;
  if (n === 1) {
    if (weather) { weather = null; return; }
    if (eco.on && mode === 'listen' && ecoSendNow()) return;
    if (ws || eco.on) { if (mode === 'speak') { stopPlayback(); try { speechSynthesis.cancel(); } catch {} } return; }
    if (!awake) { wake(); return; }
    eye.tx = clamp((pos.x / innerWidth - 0.5) * 2.2, -1, 1); eye.ty = clamp((pos.y / innerHeight - 0.5) * 2, -1, 1); eye.wanderAt = now + 1500;
    if (Math.abs(pos.x - f.x) < f.gap && pos.y > f.y + f.H * 0.45 && pos.y < f.y + f.H * 1.5) { setEmotion('surpris', 1000); pSparks(5); say('Boop !', 1200); buzz(25); return; }
    const r = Math.random();
    if (r < 0.25) { eye.winkSide = pick(['L', 'R']); eye.winkUntil = now + 450; setEmotion('content', 1200); }
    else if (r < 0.5) { setEmotion('surpris', 1100); eye.hop = now; pBang('!'); }
    else if (r < 0.75) { setEmotion('content', 1500); eye.hop = now; pSparks(4); }
    else { setEmotion('malicieux', 1400); eye.wiggle = now; }
    buzz(15);
  } else if (n === 2) {
    if (ws || eco.on) { endSession(); sleepNow(); setEmotion('fatigue', 900); say('Bonne nuit…', 1500); }
    else if (awake && mode === 'sleep') { setEmotion('fatigue', 900); say(pick(['Bonne nuit…', 'Dodo !', 'À plus tard…']), 1500); setTimeout(sleepNow, 700); }
    else wake();
    buzz([20, 60, 20]);
  } else {
    wake(); setEmotion('rire', 2400); eye.wiggle = now; eye.hop = now; pSparks(6); say(pick(['Hihihi !', 'Ha ha, arrête !', 'Ça chatouille !'])); buzz([30, 40, 30, 40, 30]);
  }
}
// Mouvements du téléphone : secoué = étourdi puis fâché, pris en main = réveil, penché = regard qui glisse
let prevG = null, shake = 0, shakeCount = 0, lastShake = 0;
addEventListener('devicemotion', (e) => {
  const a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
  const g = { x: a.x, y: a.y, z: a.z || 0 }, now = performance.now();
  if (prevG) {
    const j = Math.abs(g.x - prevG.x) + Math.abs(g.y - prevG.y) + Math.abs(g.z - prevG.z);
    shake = Math.max(0, shake * 0.92 + (j > 16 ? 1 : 0));
    if (j > 16) eye.jitterUntil = now + 250;
    if (shake > 4) {
      shake = 0; wake(); shakeCount = now - lastShake < 12000 ? shakeCount + 1 : 1; lastShake = now;
      if (shakeCount >= 3) { setEmotion('colere', 3200); pSteam(8); say(pick(['Hé ! Arrête !', 'Ça suffit !', 'Grrr…']), 2200); buzz([80, 60, 80]); }
      else { setEmotion('etourdi', 2800); pStars(5); eye.jitterUntil = now + 900; buzz(60); setTimeout(() => say(pick(['Ouh là…', 'La tête qui tourne…', 'Wouaaah…']), 1800), 900); }
    }
    else if (j > 7 && !awake && !deepSleep && mode === 'sleep') { wake(); pBang('!'); }
  }
  prevG = g;
  const ang = (screen.orientation && screen.orientation.angle) || 0;
  let tx = -g.x / 9.8, ty = g.y / 9.8 - 0.6;
  if (ang === 90) { tx = g.y / 9.8; ty = g.x / 9.8 - 0.6; } else if (ang === 270) { tx = -g.y / 9.8; ty = -g.x / 9.8 - 0.6; }
  eye.tiltX = lerp(eye.tiltX, clamp(tx, -1, 1), 0.1); eye.tiltY = lerp(eye.tiltY, clamp(ty, -1, 1), 0.1);
});

// ============ Météo (Open-Meteo, gratuit, sans clé) ============
let weather = null;
const DAYS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
function wmo(c, day = 1) {
  if (c === 0) return day ? ['soleil', 'Ciel dégagé'] : ['nuit_claire', 'Nuit claire'];
  if (c <= 2) return ['nuageux', 'Éclaircies'];
  if (c === 3) return ['couvert', 'Couvert'];
  if (c === 45 || c === 48) return ['brouillard', 'Brouillard'];
  if (c >= 51 && c <= 57) return ['pluie', 'Bruine'];
  if (c >= 61 && c <= 67) return ['pluie', 'Pluie'];
  if (c >= 71 && c <= 77) return ['neige', 'Neige'];
  if (c >= 80 && c <= 82) return ['pluie', 'Averses'];
  if (c === 85 || c === 86) return ['neige', 'Averses de neige'];
  if (c >= 95) return ['orage', 'Orage'];
  return ['nuageux', 'Variable'];
}
async function geoOf(name) {
  let geo = store.get('louis.geo.' + norm(name), null);
  if (!geo) {
    const g = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=fr&format=json`)).json();
    if (!g.results || !g.results.length) return null;
    geo = { lat: g.results[0].latitude, lon: g.results[0].longitude, nom: g.results[0].name }; store.set('louis.geo.' + norm(name), geo);
  }
  return geo;
}
// météo discrète affichée en pixels quand il dort (ville des réglages, toutes les 30 min)
let ambient = null, ambientAt = 0;
async function ambientWeather() {
  if (!cfg.city || Date.now() - ambientAt < 30 * 60000) return; ambientAt = Date.now();
  try { const geo = await geoOf(cfg.city.trim()); if (!geo) return;
    const m = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${geo.lat}&longitude=${geo.lon}&current=temperature_2m,weather_code,is_day&timezone=auto`)).json();
    ambient = { temp: Math.round(m.current.temperature_2m), cond: wmo(m.current.weather_code, m.current.is_day)[0] };
  } catch { ambientAt = Date.now() - 25 * 60000; }
}
setInterval(ambientWeather, 60000);
async function meteo(ville) {
  const name = (ville || cfg.city || 'Paris').trim();
  const geo = await geoOf(name); if (!geo) return `ville introuvable : ${name}`;
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${geo.lat}&longitude=${geo.lon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day&hourly=temperature_2m,weather_code,precipitation_probability,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=7`;
  const m = await (await fetch(u)).json();
  const [cond, desc] = wmo(m.current.weather_code, m.current.is_day);
  const days = m.daily.time.map((d, i) => { const [c, dd] = wmo(m.daily.weather_code[i]); return { nom: i === 0 ? 'auj.' : DAYS[new Date(d + 'T12:00').getDay()], cond: c, desc: dd, min: Math.round(m.daily.temperature_2m_min[i]), max: Math.round(m.daily.temperature_2m_max[i]), pluie: m.daily.precipitation_probability_max[i] }; });
  // créneaux horaires : de l'heure en cours jusqu'à la fin de la journée (au moins 6 créneaux)
  const nowIso = (m.current.time || '').slice(0, 13), i0 = Math.max(0, m.hourly.time.findIndex(t => t.slice(0, 13) === nowIso));
  const left = 24 - new Date(m.hourly.time[i0]).getHours(), step = left > 12 ? 3 : 2, hours = [];
  for (let k = 1; hours.length < 6 && i0 + k * step < m.hourly.time.length; k++) { const i = i0 + k * step, [c] = wmo(m.hourly.weather_code[i], m.hourly.is_day[i]); hours.push({ h: new Date(m.hourly.time[i]).getHours() + 'h', cond: c, temp: Math.round(m.hourly.temperature_2m[i]), pluie: m.hourly.precipitation_probability[i] }); }
  hideCard();
  ambient = { temp: Math.round(m.current.temperature_2m), cond }; if (name === (cfg.city || '').trim()) ambientAt = Date.now();
  weather = { ville: geo.nom, cond, desc, temp: Math.round(m.current.temperature_2m), ressenti: Math.round(m.current.apparent_temperature), vent: Math.round(m.current.wind_speed_10m), days, hours, until: performance.now() + 35000 };
  if (cond === 'soleil') setEmotion('content', 2500); else if (cond === 'pluie' || cond === 'orage') setEmotion('triste', 2000);
  const d = days.slice(1).map(x => `${x.nom} ${x.desc.toLowerCase()} ${x.min}/${x.max}°, pluie ${x.pluie}%`).join(' ; ');
  return `${geo.nom} : ${weather.temp}° (ressenti ${weather.ressenti}°), ${desc.toLowerCase()}, vent ${weather.vent} km/h. Aujourd'hui ${days[0].min}/${days[0].max}°, pluie ${days[0].pluie}%. ${d}. Affiché à l'écran : résume en une ou deux phrases.`;
}
function wIcon(cond, cx, cy, R, t) {
  const sun = (x, y, r) => { ctx.fillStyle = '#FFC93C'; ctx.shadowColor = '#FFC93C'; ctx.shadowBlur = 30; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = '#FFC93C'; ctx.lineWidth = r * 0.13; ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) { const a = t * 0.6 + i * Math.PI / 5; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r * 1.35); ctx.lineTo(x + Math.cos(a) * r * 1.75, y + Math.sin(a) * r * 1.75); ctx.stroke(); } };
  const cloud = (x, y, r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x - r * 0.6, y, r * 0.6, 0, Math.PI * 2); ctx.arc(x, y - r * 0.35, r * 0.8, 0, Math.PI * 2); ctx.arc(x + r * 0.7, y, r * 0.55, 0, Math.PI * 2); ctx.rect(x - r * 0.6, y, r * 1.3, r * 0.55); ctx.fill(); };
  const drops = (color, len, speed, n, flake) => { ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.max(2, R * 0.04); ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) { const x = cx - R * 1.1 + ((i * 37) % (R * 2.2)), y = cy + R * 0.5 + ((t * speed * R / 90 + i * 23) % (R * 0.9));
      if (flake) { ctx.beginPath(); ctx.arc(x + Math.sin(t * 2 + i) * R * 0.06, y, R * 0.05, 0, Math.PI * 2); ctx.fill(); } else { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - R * 0.04, y + len * R / 90); ctx.stroke(); } } };
  ctx.save();
  switch (cond) {
    case 'soleil': sun(cx, cy, R); break;
    case 'nuageux': sun(cx + R * 0.5, cy - R * 0.4, R * 0.6); cloud(cx - R * 0.2 + Math.sin(t * 0.5) * R * 0.1, cy + R * 0.1, R, '#D5DFEA'); break;
    case 'couvert': cloud(cx + R * 0.35 + Math.sin(t * 0.4) * R * 0.08, cy - R * 0.3, R * 0.75, '#7E8D9C'); cloud(cx - R * 0.15, cy + R * 0.1, R, '#B6C3D0'); break;
    case 'pluie': drops('#5FA8FF', 18, 160, 14); cloud(cx, cy, R, '#8FA3B5'); break;
    case 'orage': drops('#5FA8FF', 18, 200, 14); cloud(cx, cy, R, '#5E6E7E');
      if ((t % 3) < 0.15) { ctx.fillStyle = '#FFE066'; ctx.beginPath(); ctx.moveTo(cx, cy + R * 0.4); ctx.lineTo(cx - R * 0.25, cy + R * 1.1); ctx.lineTo(cx, cy + R * 1.0); ctx.lineTo(cx - R * 0.15, cy + R * 1.6); ctx.lineTo(cx + R * 0.3, cy + R * 0.8); ctx.lineTo(cx + R * 0.05, cy + R * 0.85); ctx.closePath(); ctx.fill(); } break;
    case 'neige': drops('#FFFFFF', 0, 50, 16, true); cloud(cx, cy, R, '#C9D6E3'); break;
    case 'brouillard': for (let i = 0; i < 5; i++) { ctx.fillStyle = 'rgba(200,214,227,0.4)'; ctx.beginPath(); ctx.roundRect(cx - R * 1.4 + Math.sin(t + i) * R * 0.2, cy - R + i * R * 0.45, R * 2.8, R * 0.2, R * 0.1); ctx.fill(); } break;
    default:
      ctx.fillStyle = '#E8F0F8'; ctx.beginPath(); ctx.arc(cx, cy, R * 0.8, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(cx + R * 0.35, cy - R * 0.2, R * 0.7, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 8; i++) { ctx.fillStyle = `rgba(255,255,255,${0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + i))})`; ctx.beginPath(); ctx.arc(cx - R * 2 + (i * 53) % (R * 4), cy - R * 1.2 + (i * 31) % (R * 2.4), 2.5, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}
function drawWeather(now, Wv, Hv, portrait) {
  const w = weather, t = now / 1000;
  const x0 = portrait ? Wv * 0.06 : Wv * 0.3, y0 = portrait ? Hv * 0.22 : Hv * 0.06, ww = portrait ? Wv * 0.88 : Wv * 0.66, hh = portrait ? Hv * 0.74 : Hv * 0.88;
  ctx.save();
  ctx.fillStyle = 'rgba(16,21,28,0.97)'; ctx.beginPath(); ctx.roundRect(x0, y0, ww, hh, 24); ctx.fill();
  const R = Math.min(ww * 0.15, hh * 0.18), ix = x0 + ww * 0.22, iy = y0 + hh * 0.3;
  wIcon(w.cond, ix, iy, R, t);
  const tx = x0 + ww * 0.45;
  ctx.textAlign = 'left'; ctx.fillStyle = themeColor(); ctx.font = `600 ${Math.round(R * 0.34)}px system-ui`; ctx.fillText(w.ville, tx, iy - R * 0.8);
  ctx.fillStyle = '#F2F5F8'; ctx.font = `200 ${Math.round(R * 1.5)}px system-ui`; ctx.fillText(`${w.temp}°`, tx, iy + R * 0.45);
  ctx.fillStyle = '#AEB9C4'; ctx.font = `400 ${Math.round(R * 0.26)}px system-ui`;
  if (portrait) { ctx.textAlign = 'center'; ctx.font = `400 ${Math.round(Math.min(R * 0.26, ww / 22))}px system-ui`; ctx.fillText(`${w.desc} · ressenti ${w.ressenti}° · vent ${w.vent} km/h`, x0 + ww / 2, y0 + hh * 0.5); }
  else ctx.fillText(`${w.desc} · ressenti ${w.ressenti}° · vent ${w.vent} km/h`, tx, iy + R * 0.95);
  // aujourd'hui heure par heure, puis demain
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0 + 20, y0 + hh * 0.58); ctx.lineTo(x0 + ww - 20, y0 + hh * 0.58); ctx.stroke();
  const hs = w.hours || [], dm = w.days[1];
  const col = (cx, top, bot, cw, label, cond, temp, pluie, hi) => {
    const fr = Math.min(cw * 0.2, (bot - top) * 0.16), hgt = bot - top;
    ctx.textAlign = 'center'; ctx.fillStyle = hi ? themeColor() : '#AEB9C4'; ctx.font = `600 ${Math.round(fr * 0.8)}px system-ui`; ctx.fillText(label, cx, top + hgt * 0.16);
    wIcon(cond, cx, top + hgt * 0.45, fr * 1.05, t);
    ctx.fillStyle = '#F2F5F8'; ctx.font = `500 ${Math.round(fr * 0.85)}px system-ui`; ctx.fillText(temp, cx, top + hgt * 0.8);
    ctx.fillStyle = '#5FA8FF'; ctx.font = `400 ${Math.round(fr * 0.7)}px system-ui`; ctx.fillText(`${pluie ?? 0} %`, cx, top + hgt * 0.96);
  };
  if (portrait) {
    const top = y0 + hh * 0.6, bot = y0 + hh * 0.8, cw = ww / Math.max(1, hs.length);
    hs.forEach((h, i) => col(x0 + cw * (i + 0.5), top, bot, cw, h.h, h.cond, `${h.temp}°`, h.pluie, i === 0));
    if (dm) { const ty = y0 + hh * 0.9, fr = Math.min(ww * 0.05, hh * 0.035);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.moveTo(x0 + 20, y0 + hh * 0.83); ctx.lineTo(x0 + ww - 20, y0 + hh * 0.83); ctx.stroke();
      wIcon(dm.cond, x0 + ww * 0.14, ty, fr * 1.3, t);
      ctx.textAlign = 'left'; ctx.fillStyle = themeColor(); ctx.font = `600 ${Math.round(fr)}px system-ui`; ctx.fillText('Demain', x0 + ww * 0.27, ty - fr * 0.25);
      ctx.fillStyle = '#AEB9C4'; ctx.font = `400 ${Math.round(fr * 0.8)}px system-ui`; ctx.fillText(dm.desc, x0 + ww * 0.27, ty + fr * 0.9);
      ctx.textAlign = 'right'; ctx.fillStyle = '#F2F5F8'; ctx.font = `500 ${Math.round(fr)}px system-ui`; ctx.fillText(`${dm.min}° / ${dm.max}°`, x0 + ww * 0.94, ty - fr * 0.25);
      ctx.fillStyle = '#5FA8FF'; ctx.font = `400 ${Math.round(fr * 0.8)}px system-ui`; ctx.fillText(`pluie ${dm.pluie ?? 0} %`, x0 + ww * 0.94, ty + fr * 0.9); }
  } else {
    const top = y0 + hh * 0.6, bot = y0 + hh * 0.98, wh = ww * 0.76, cw = wh / Math.max(1, hs.length);
    hs.forEach((h, i) => col(x0 + cw * (i + 0.5), top, bot, cw, h.h, h.cond, `${h.temp}°`, h.pluie, i === 0));
    ctx.beginPath(); ctx.moveTo(x0 + wh, top + 6); ctx.lineTo(x0 + wh, bot - 6); ctx.stroke();
    if (dm) col(x0 + wh + (ww - wh) / 2, top, bot, ww - wh, 'Demain', dm.cond, `${dm.min}° / ${dm.max}°`, dm.pluie, true);
  }
  ctx.restore();
}

// ---------- js/06-maison-live.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Maison (Home Assistant, via le relais Louis) ============
const HA_CTRL = ['light', 'switch', 'fan', 'cover', 'climate', 'media_player', 'scene', 'script', 'input_boolean', 'vacuum'];
const HA_READ = ['sensor', 'binary_sensor', 'weather'];
const haReady = () => !!(cfg.haUrl && cfg.haToken);
let haCache = { t: 0, states: [] };
// Home Assistant : appel direct si possible, sinon via le relais /api/ha (aucune configuration à faire chez le testeur)
let haVia = store.get('louis.haVia', {});
async function haFetch(path, body) {
  let url = cfg.haUrl.trim().replace(/\/+$/, ''); if (url && !/^https?:\/\//.test(url) && !url.startsWith('/')) url = 'https://' + url;
  const init = { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + cfg.haToken, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined };
  if (url.startsWith(location.origin) || url.startsWith('/')) return fetch(url + path, init);
  if (haVia[url] !== 'relai') { try { const r = await fetch(url + path, init); haVia[url] = 'direct'; store.set('louis.haVia', haVia); return r; } catch {} }
  if (haVia[url] !== 'relai') { haVia[url] = 'relai'; store.set('louis.haVia', haVia); }
  return fetch('/api/ha?path=' + encodeURIComponent(path), { ...init, headers: { ...init.headers, 'X-HA-Base': url } });
}
async function ha(path, body) {
  const r = await haFetch(path, body);
  if (!r.ok) { let m = ''; try { m = (await r.json()).message || ''; } catch {} throw new Error('Home Assistant a répondu ' + r.status + (m ? ' : ' + m : '')); }
  return r.json();
}
async function haStates() { if (Date.now() - haCache.t > 30000) haCache = { t: Date.now(), states: await ha('/api/states') }; return haCache.states; }
const haLine = (s) => `${s.entity_id}|${s.attributes.friendly_name || ''}|${s.state}${s.attributes.unit_of_measurement ? ' ' + s.attributes.unit_of_measurement : ''}`;
async function haSearch(texte = '', domaine) {
  const words = norm(texte).split(/[\s,.'’-]+/).filter(w => w.length > 2 && !['les', 'des', 'du', 'la', 'le', 'de'].includes(w));
  const all = (await haStates()).filter(s => { const d = s.entity_id.split('.')[0]; return (HA_CTRL.includes(d) || HA_READ.includes(d)) && (!domaine || d === domaine); });
  const scored = all.map(s => { const hay = norm((s.attributes.friendly_name || '') + ' ' + s.entity_id); let sc = 0; for (const w of words) if (hay.includes(w)) sc += 2; if (HA_CTRL.includes(s.entity_id.split('.')[0])) sc += 0.5; return { s, sc }; })
    .filter(x => !words.length || x.sc >= 2).sort((a, b) => b.sc - a.sc).slice(0, words.length ? 8 : 30);
  return scored.map(x => haLine(x.s)).join('\n') || 'aucun appareil trouvé (essaie un autre mot)';
}
async function haState(id) {
  const s = await ha('/api/states/' + id), a = s.attributes, o = { etat: s.state };
  if (a.unit_of_measurement) o.unite = a.unit_of_measurement;
  if (a.brightness != null) o.luminosite = Math.round(a.brightness / 2.55) + '%';
  if (a.current_temperature != null) o.temperature = a.current_temperature;
  if (a.temperature != null) o.consigne = a.temperature;
  if (a.current_position != null) o.position = a.current_position + '%';
  if (a.media_title) o.media = a.media_title;
  return JSON.stringify(o);
}
async function haCommand(entity_id, action, valeur) {
  const d = String(entity_id).split('.')[0];
  if (!HA_CTRL.includes(d)) return `refusé : ${d} non autorisé ou lecture seule`;
  let svc, data = { entity_id };
  if (d === 'cover') svc = { ouvrir: 'open_cover', fermer: 'close_cover', stop: 'stop_cover', allumer: 'open_cover', eteindre: 'close_cover' }[action];
  else if (d === 'scene' || d === 'script') svc = 'turn_on';
  else if (d === 'climate' && valeur != null) { svc = 'set_temperature'; data.temperature = valeur; }
  else if (d === 'vacuum') svc = { allumer: 'start', activer: 'start', eteindre: 'return_to_base', stop: 'stop' }[action];
  else svc = { allumer: 'turn_on', activer: 'turn_on', ouvrir: 'turn_on', eteindre: 'turn_off', fermer: 'turn_off', basculer: 'toggle', stop: 'turn_off' }[action];
  if (!svc) return 'action inconnue';
  if (d === 'light' && svc === 'turn_on' && valeur != null) data.brightness_pct = clamp(valeur, 1, 100);
  await ha(`/api/services/${d}/${svc}`, data); haCache.t = 0;
  setEmotion('content', 1500); showSym('ok', 1300);
  return 'fait';
}
async function haOn() {
  const on = (await haStates()).filter(s => ['light', 'switch', 'fan', 'media_player', 'climate', 'vacuum', 'input_boolean'].includes(s.entity_id.split('.')[0]) && ['on', 'playing', 'heat', 'cool', 'cleaning'].includes(s.state));
  return on.map(s => s.attributes.friendly_name || s.entity_id);
}
const HA_TOOLS = [
  { name: 'maison_allumes', description: 'Liste ce qui est allumé en ce moment dans la maison (lumières, prises, médias…). Ne change rien.' },
  { name: 'maison_chercher', description: 'Trouve les appareils/capteurs de la maison par mots du nom (ex. "bureau", "salon lumière", "température garage"). Renvoie entity_id|nom|état.',
    parameters: { type: 'OBJECT', properties: { texte: { type: 'STRING' }, domaine: { type: 'STRING', enum: HA_CTRL.concat(HA_READ) } }, required: ['texte'] } },
  { name: 'maison_etat', description: 'État détaillé d’un appareil.', parameters: { type: 'OBJECT', properties: { entity_id: { type: 'STRING' } }, required: ['entity_id'] } },
  { name: 'maison_commander', description: 'Commande un appareil. valeur = luminosité % (lumière) ou température (chauffage).',
    parameters: { type: 'OBJECT', properties: { entity_id: { type: 'STRING' }, action: { type: 'STRING', enum: ['allumer', 'eteindre', 'basculer', 'ouvrir', 'fermer', 'stop', 'activer'] }, valeur: { type: 'NUMBER' } }, required: ['entity_id', 'action'] } }
];

// ============ Session Gemini Live ============
let ws = null, ready = false, lastActivity = 0, idleInt = null, liveKey = '', livePaid = false, liveUse = null;
function liveUsage(u) {
  if (!u || !liveUse) return; const sum = (arr, mod) => (arr || []).filter(x => x.modality === mod).reduce((a, x) => a + (x.tokenCount || 0), 0);
  const inA = sum(u.promptTokensDetails, 'AUDIO'), outA = sum(u.responseTokensDetails, 'AUDIO');
  liveUse = { inA, outA, inT: Math.max(0, (u.promptTokenCount || 0) - inA), outT: Math.max(0, (u.responseTokenCount || 0) - outA) };
}
let promptQuery = '';
// au-delà de 40 souvenirs, on n'envoie que la famille et ceux qui ont un rapport avec la conversation
function memForPrompt() {
  if (memory.length <= 40 || !promptQuery) return memory;
  const words = norm(promptQuery).split(/[^a-z0-9]+/).filter(w => w.length > 3);
  const score = (m) => { const h = norm((m.qui || '') + ' ' + m.fait); return words.reduce((a, w) => a + (h.includes(w) ? 1 : 0), 0); };
  const fam = memory.filter(m => m.cat === 'famille').slice(0, 20);
  const rest = memory.filter(m => m.cat !== 'famille').map(m => [score(m), m]).sort((a, b) => b[0] - a[0]);
  return fam.concat(rest.filter(x => x[0] > 0).slice(0, 20).map(x => x[1]), rest.filter(x => x[0] === 0).slice(0, Math.max(0, 30 - fam.length)).map(x => x[1]));
}
function systemPrompt() {
  const now = new Date(), memory = memForPrompt();
  const mem = memory.length ? MEM_CATS.map(([c, lab]) => { const it = memory.filter(m => m.cat === c); if (!it.length) return '';
    const free = it.filter(m => !m.qui).map(m => m.fait), people = [...new Set(it.filter(m => m.qui).map(m => m.qui))].map(p => `${p} : ${it.filter(m => m.qui === p).map(m => m.fait).join(', ')}`);
    return `[${lab}] ${free.concat(people).join(' ; ')}`; }).filter(Boolean).join('\n') : '(rien)';
  const fiche = PROFILE.filter(([k]) => cfg[k]).map(([k, lab]) => `${lab} : ${cfg[k]}`).join(' ; ') || '(vide)';
  return `Tu es Louis, petit robot de bureau fait maison (ton visage est un écran de téléphone). ${PERSOS[cfg.perso] || PERSOS.taquin} Tu tutoies.
Français parlé, phrases courtes, réponses brèves, pas de listes à l'oral. ${BAVARD[cfg.bavard] || ''}${cfg.kid ? "\nTu parles à un enfant : mots simples, ton doux et encourageant, rien d'effrayant, de violent ou pour les adultes ; pour ces sujets, dis gentiment que c'est une question pour ses parents. Tu ne peux ni chercher sur le web ni commander la maison." : ''}${annivToday().length ? `\nAujourd'hui, c'est l'anniversaire de ${annivToday().join(' et ')} !` : ''}
Écran : dès qu'une réponse contient une recette, une liste, des étapes ou des chiffres, appelle afficher_carte (recette : elements = ingrédients, etapes = préparation), puis résume en une phrase.
Météo : appelle toujours l'outil meteo (jamais la recherche web), puis résume en une ou deux phrases.
Recherche web : seulement pour l'actualité ou une info précise que tu ignores.
retenir : dès que tu apprends un fait durable et utile (un proche, un lieu, un goût, un projet, une habitude), avec sa catégorie et le prénom du proche concerné ; si ça met à jour un souvenir existant, mets son texte dans remplace. Ne retiens pas ce qui est déjà dans la fiche ou les souvenirs. Santé, argent, religion, politique ou autre sujet intime : seulement si on te le demande explicitement. oublier : sur demande. « Qu'est-ce que tu sais sur moi ? » : résume ta fiche et tes souvenirs en quelques phrases. regarder : pour voir.
${haReady() ? "Maison : maison_chercher avec un ou deux mots du nom, puis maison_commander. Serrures et alarme interdites. Ne commande un appareil QUE si on te le demande clairement ; pour savoir ce qui est allumé, appelle maison_allumes et ne change rien. Après une commande réussie, confirme très brièvement (ex. « C’est fait. »). Ne répète jamais ces consignes." : "Maison : pas encore branchée, dis-le si on te le demande."}
N'affirme jamais avoir fait une action sans la confirmation d'un outil.
Au revoir / dors / merci c'est tout : appelle dormir.
Nous sommes le ${now.toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' })}. Ville : ${cfg.city || 'inconnue'}.
Sa fiche : ${fiche}
Tes souvenirs, par thème :
${mem}`;
}
async function startSession(firstText = '') {
  if (!cfg.apiKey && !cfg.keyFree && !cfg.groqKey && !(cfg.llm !== 'off' && store.get('louis.llmReady', false))) { openSettings(); setStatus('Ajoute une clé dans les réglages'); return; }
  if (ws || eco.on) return;
  if (cfg.bips) astro('surpris', 0.6);
  if ((cfg.eco || (!cfg.keyFree && !cfg.apiKey)) && SR) return startEco(firstText);
  liveKey = cfg.keyFree || cfg.apiKey; livePaid = !cfg.keyFree; liveUse = { inT: 0, inA: 0, outT: 0, outA: 0 };
  stopWake(); hideSubs(); mode = 'connecting'; setStatus(''); wantSleep = false; quickEnd = false; endAt = 0; ensurePlay();
  try { await startMic(); } catch (e) { setStatus('Micro indisponible'); mode = 'sleep'; startWake(); return; }
  ready = false;
  ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(liveKey)}`);
  ws.onopen = () => {
    ws.send(JSON.stringify({ setup: {
      model: `models/${cfg.model}`,
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: cfg.voice } } } },
      systemInstruction: { parts: [{ text: systemPrompt() }] },
      tools: [{ googleSearch: {} }, { functionDeclarations: haReady() ? TOOLS.concat(HA_TOOLS) : TOOLS }],
      inputAudioTranscription: {}, outputAudioTranscription: {}
    } }));
  };
  ws.onmessage = async (ev) => {
    const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : await ev.data.text());
    lastActivity = Date.now();
    if (msg.usageMetadata) liveUsage(msg.usageMetadata);
    if (msg.setupComplete) {
      ready = true; mode = 'listen'; setEmotion('content', 1000);
      if (firstText) ws.send(JSON.stringify({ realtimeInput: { text: firstText } }));
      return;
    }
    if (msg.toolCall) {
      mode = 'think';
      const responses = [];
      for (const fc of msg.toolCall.functionCalls || []) {
        let result; try { result = await runTool(fc.name, fc.args || {}); } catch (e) { result = 'erreur : ' + e.message; setEmotion('triste', 2000); }
        responses.push({ name: fc.name, id: fc.id, response: { result } });
      }
      ws.send(JSON.stringify({ toolResponse: { functionResponses: responses } }));
      return;
    }
    const sc = msg.serverContent;
    if (sc) {
      if (sc.interrupted) { stopPlayback(); mode = 'listen'; }
      if (sc.inputTranscription && sc.inputTranscription.text) { endAt = 0; showSub('you', sc.inputTranscription.text); if (mode === 'listen') mode = 'think'; }
      if (sc.outputTranscription && sc.outputTranscription.text) { showSub('louis', sc.outputTranscription.text); moodFrom(louisTxt); }
      for (const p of (sc.modelTurn && sc.modelTurn.parts) || []) {
        if (p.inlineData && p.inlineData.data && (p.inlineData.mimeType || '').startsWith('audio')) { playPcm(p.inlineData.data); mode = 'speak'; }
      }
      if (sc.turnComplete) {
        const waitEnd = () => { if (isSpeaking()) return setTimeout(waitEnd, 200); mode = 'listen'; lastActivity = Date.now(); youTxt = ''; louisTxt = '';
          if (wantSleep) return endSession();
          if (quickEnd) { quickEnd = false; endAt = Date.now() + 5000; } };
        waitEnd();
      }
    }
    if (msg.goAway) endSession();
  };
  ws.onerror = () => setStatus('Connexion à Gemini impossible');
  ws.onclose = (ev) => { if (ev.code !== 1000 && ev.reason) setStatus('Gemini : ' + ev.reason.slice(0, 140)); cleanupSession(); };
  lastActivity = Date.now(); clearInterval(idleInt);
  idleInt = setInterval(() => { if (mode === 'listen' && !isSpeaking() && ((endAt && Date.now() > endAt) || Date.now() - lastActivity > cfg.idleSec * 1000)) endSession(); }, 500);
}
function endSession() {
  if (ws) { try { ws.close(1000); } catch {} }
  if (ws && liveUse) { const c = livePaid ? costOf(cfg.model, liveUse, true) : 0; addSpend(livePaid ? 2 : 1, c); logEx({ heard: '(conversation directe)', tier: livePaid ? 2 : 1, who: livePaid ? 'Gemini Live payant' : 'Gemini Live gratuit', model: cfg.model, cost: c }); liveUse = null; }
  if (eco.on) { eco.on = false; try { eco.rec && eco.rec.abort(); } catch {} eco.rec = null; stopPlayback(); try { speechSynthesis.cancel(); } catch {} synthOn = false; }
  cleanupSession();
}
function cleanupSession() {
  if (eco.wStream) { eco.wStream.getTracks().forEach(t => t.stop()); eco.wStream = null; } eco.wFail = false;
  if (game) { endGame(); beat(false); }
  if (store.get('louis.memAutoTidy', 0) && (memory.length > 60 || store.get('louis.memAutoTidy', 0) === 1 && memory.length > 3)) { store.set('louis.memAutoTidy', 0); setTimeout(() => tidyMemory(false), 1500); }
  clearInterval(idleInt); stopMic(); ws = null; ready = false; endAt = 0; hideSubs();
  if (mode !== 'off') { mode = 'sleep'; awake = !deepSleep; stim(); setTimeout(startWake, 500); }
}

// ============ Sous-titres ============
let youTxt = '', louisTxt = '', subsTimer = null;
function showSub(who, t) {
  if (who === 'you') { youTxt += t; louisTxt = ''; } else louisTxt += t;
  if (!cfg.subs) return;
  subsEl.innerHTML = (youTxt ? `<span class="you">${youTxt.replace(/</g, '&lt;')}</span>` : '') + louisTxt.replace(/</g, '&lt;');
  clearTimeout(subsTimer); subsTimer = setTimeout(hideSubs, 8000);
}
function hideSubs() { subsEl.innerHTML = ''; }
function renderSubs() {
  if (!cfg.subs) return;
  subsEl.innerHTML = (youTxt ? `<span class="you">${youTxt.replace(/</g, '&lt;')}</span>` : '') + louisTxt.replace(/</g, '&lt;');
  clearTimeout(subsTimer); subsTimer = setTimeout(hideSubs, 10000);
}

// ---------- js/07-cerveau.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Moteur en cascade : téléphone → IA gratuite → IA payante (sous plafond) ============
// Gemini gratuit : 3.1 Flash-Lite (stable jusqu'au 7 mai 2027), 3.5 Flash-Lite (conseillé pour les nouveaux comptes), 2.5 en dernier (anciens comptes seulement)
const ECO_MODELS = ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-2.5-flash-lite'];
const TTS_MODELS = ['gemini-2.5-flash-preview-tts'];
// Groq gratuit (Llama 3.3 arrêté le 16/08/2026) : 30 requêtes/min et 1 000/jour chacun
const GROQ_MODELS = ['openai/gpt-oss-20b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-120b'];
// Tarifs Google en $ par million de jetons (grille officielle, décembre 2026)
const PRICE = {
  'gemini-2.5-flash-lite': { in: 0.10, out: 0.40 },
  'gemini-3.1-flash-lite': { in: 0.25, out: 1.50 },
  'gemini-3.5-flash-lite': { in: 0.25, out: 1.50, estime: 1 }, // prix non publié au 03/12/2026 : estimé comme 3.1
  'gemini-2.5-flash': { in: 0.30, out: 2.50 },
  'gemini-2.5-flash-preview-tts': { in: 0.50, out: 10.0 },
  'gemini-3.1-flash-live-preview': { in: 0.75, inA: 3.0, out: 4.50, outA: 12.0 },
  'gemini-2.5-flash-native-audio-preview-12-2025': { in: 0.50, inA: 3.0, out: 2.0, outA: 12.0 }
};
const eco = { on: false, hist: [], rec: null, img: null };
let synthOn = false;

// ---- Dépenses et journal (tout reste sur le téléphone) ----
let spend = store.get('louis.spend', {});
let journal = store.get('louis.journal', []);
function addSpend(tier, cost) {
  const d = today(); const s = spend[d] || (spend[d] = { t0: 0, t1: 0, t2: 0, cost: 0 });
  s['t' + tier]++; s.cost += cost || 0;
  const keys = Object.keys(spend).sort(); while (keys.length > 70) delete spend[keys.shift()];
  store.set('louis.spend', spend);
}
const monthCost = () => { const m = today().slice(0, 7); return Object.entries(spend).filter(([d]) => d.startsWith(m)).reduce((a, [, s]) => a + s.cost, 0); };
const budgetLeft = () => cfg.kid ? 0 : (+cfg.budget || 0) - monthCost();
function logEx(e) { journal.unshift({ t: new Date().toISOString(), ...e }); journal = journal.slice(0, 80); store.set('louis.journal', journal); }
function costOf(model, u, modal) {
  const p = PRICE[model]; if (!p || !u) return 0;
  if (modal) return ((u.inT || 0) * p.in + (u.inA || 0) * (p.inA || p.in) + (u.outT || 0) * p.out + (u.outA || 0) * (p.outA || p.out)) / 1e6;
  return ((u.promptTokenCount || 0) * p.in + ((u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0)) * p.out) / 1e6;
}
addEventListener('error', (e) => logEx({ err: 'page : ' + (e.message || e.type) }));
addEventListener('unhandledrejection', (e) => logEx({ err: 'page : ' + String(e.reason && e.reason.message || e.reason).slice(0, 200) }));

// ---- Appels aux IA ----
// Réponse en flux : la première phrase peut être dite pendant que l'IA écrit la suite
let streamHook = null;
async function geminiStream(key, m, body, hook) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:streamGenerateContent?alt=sse&key=${encodeURIComponent(key)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw Object.assign(new Error((j.error && j.error.message) || ('erreur ' + r.status)), { status: r.status }); }
  const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', parts = [], usage = null, pend = '', calls = false;
  const addPart = (p) => { const l = parts[parts.length - 1]; if (p.text != null && !p.thought && l && l.text != null && !l.thought && !p.thoughtSignature) l.text += p.text; else parts.push({ ...p }); };
  for (;;) {
    const { value, done } = await rd.read(); if (done) break;
    buf += dec.decode(value, { stream: true }); let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue;
      let c; try { c = JSON.parse(line.slice(5)); } catch { continue; }
      if (c.usageMetadata) usage = c.usageMetadata;
      for (const p of (c.candidates && c.candidates[0] && c.candidates[0].content && c.candidates[0].content.parts) || []) {
        addPart(p); if (p.functionCall) calls = true;
        if (p.text && !p.thought && !calls) { pend += p.text; let mm; while ((mm = pend.match(/^([\s\S]*?[.!?…])\s+/)) && mm[1].trim().length > 2) { hook(mm[1].trim()); pend = pend.slice(mm[0].length); } }
      }
    }
  }
  return { j: { candidates: [{ content: { role: 'model', parts } }], usageMetadata: usage }, model: m };
}
async function geminiKey(key, models, body, canStream) {
  let last;
  if (canStream && streamHook && !(body.generationConfig && body.generationConfig.responseModalities)) {
    for (const m of models) { try { return await geminiStream(key, m, body, streamHook); } catch (e) { last = e; if (e.status !== 404 && e.status !== 400) throw e; } }
    throw last;
  }
  for (const m of models) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(key)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) return { j, model: m };
    last = Object.assign(new Error((j.error && j.error.message) || ('erreur ' + r.status)), { status: r.status });
    if (r.status !== 404 && r.status !== 400) throw last;
  }
  throw last;
}
// Groq (secours gratuit) : traduction du format Gemini vers le format OpenAI et retour
function oaSchema(s) { if (!s || typeof s !== 'object') return s; const o = Array.isArray(s) ? [] : {}; for (const k in s) o[k] = k === 'type' ? String(s[k]).toLowerCase() : oaSchema(s[k]); return o; }
function toOpenAI(body) {
  const msgs = [{ role: 'system', content: body.systemInstruction.parts[0].text }]; let ids = [], n = 0;
  for (const c of body.contents) {
    const calls = c.parts.filter(p => p.functionCall), resps = c.parts.filter(p => p.functionResponse), txt = c.parts.filter(p => p.text).map(p => p.text).join('');
    if (c.role === 'model') { ids = calls.map(() => 'c' + (++n)); msgs.push({ role: 'assistant', content: txt || null, ...(calls.length ? { tool_calls: calls.map((p, i) => ({ id: ids[i], type: 'function', function: { name: p.functionCall.name, arguments: JSON.stringify(p.functionCall.args || {}) } })) } : {}) }); }
    else if (resps.length) { resps.forEach((p, i) => msgs.push({ role: 'tool', tool_call_id: ids[i] || ('c' + (++n)), content: String(p.functionResponse.response.result) })); if (c.parts.some(p => p.inlineData)) msgs.push({ role: 'user', content: '(la photo n’a pas pu t’être transmise : dis simplement que tu n’arrives pas à voir pour l’instant)' }); }
    else msgs.push({ role: 'user', content: txt });
  }
  const tools = body.tools[0].functionDeclarations.map(f => ({ type: 'function', function: { name: f.name, description: f.description, parameters: f.parameters ? oaSchema(f.parameters) : { type: 'object', properties: {} } } }));
  return { messages: msgs, tools };
}
async function groq(body) {
  const { messages, tools } = toOpenAI(body); let last;
  for (const m of cfg.groqModel ? [cfg.groqModel, ...GROQ_MODELS.filter(x => x !== cfg.groqModel)] : GROQ_MODELS) {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cfg.groqKey }, body: JSON.stringify({ model: m, messages, tools, temperature: 0.6, max_tokens: 400, ...(m.includes('gpt-oss') ? { reasoning_effort: 'low' } : {}) }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { const msg = j.choices[0].message, parts = [];
      if (msg.content) parts.push({ text: msg.content });
      for (const tc of msg.tool_calls || []) { let a = {}; try { a = JSON.parse(tc.function.arguments || '{}'); } catch {} parts.push({ functionCall: { name: tc.function.name, args: a }, _g: 1 }); }
      return { j: { candidates: [{ content: { parts } }] }, model: m }; }
    last = Object.assign(new Error((j.error && j.error.message) || ('erreur ' + r.status)), { status: r.status });
    if (r.status !== 404 && r.status !== 400) throw last;
  }
  throw last;
}
// La cascade : renvoie { j, who, tier, model, cost }
function forGemini(body) {
  const contents = body.contents.map(c => ({ role: c.role, parts: c.parts.map(p => {
    if (p.functionCall && p._g) return { text: `(j’ai utilisé l’outil ${p.functionCall.name})` };
    return p;
  }) }));
  // une réponse d'outil doit suivre un appel signé : sinon on la passe en texte
  for (let i = 0; i < contents.length; i++) {
    const prev = contents[i - 1], hasCall = prev && prev.parts.some(p => p.functionCall);
    if (!hasCall) contents[i].parts = contents[i].parts.map(p => p.functionResponse ? { text: `(résultat de ${p.functionResponse.name} : ${String(p.functionResponse.response.result).slice(0, 400)})` } : p);
  }
  return { ...body, contents };
}
// Recherche : Google (via Gemini) quand c'est possible, sinon Wikipédia et l'actualité RSS — gratuits pour tout le monde
let groundFailAt = store.get('louis.groundFail', 0);
async function googleSearch(question) {
  const body = { contents: [{ role: 'user', parts: [{ text: question + "\nRéponds en français en 3 phrases maximum : les faits essentiels, avec la date si utile." }] }], tools: [{ google_search: {} }] };
  const txt = (j) => ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).map(p => p.text || '').join('').trim();
  if (cfg.keyFree && Date.now() - groundFailAt > 864e5) {
    try { const { j } = await geminiKey(cfg.keyFree, ['gemini-2.5-flash-lite', 'gemini-2.5-flash'], body); const t = txt(j); if (t) return t; }
    catch { groundFailAt = Date.now(); store.set('louis.groundFail', groundFailAt); } // compte sans accès gratuit : on réessaiera demain
  }
  if (cfg.apiKey && budgetLeft() > 0) {
    try { const { j, model } = await geminiKey(cfg.apiKey, ['gemini-3.1-flash-lite'], body); addSpend(2, costOf(model, j.usageMetadata) + 0.014); return txt(j); } catch {}
  }
  return '';
}
const NEWS_RE = /\b(actu|actualite|nouvelles|infos?|news|aujourd.hui|hier|cette semaine|en ce moment|derniere|dernier|resultat|score|match|elections?|guerre|gouvernement|president|bourse)\b/;
function newsCat(t) { return /\b(match|foot|rugby|tennis|sport|ligue|psg|om|score|tour de france|jo|olympique|formule)\b/.test(t) ? 'sport' : /\b(iphone|android|samsung|ia|intelligence artificielle|tech|jeu video|console|internet)\b/.test(t) ? 'tech' : /\b(bourse|economie|prix|inflation|essence|carburant)\b/.test(t) ? 'eco' : /\b(film|cinema|musique|concert|serie|livre|festival)\b/.test(t) ? 'culture' : /\b(monde|etats.unis|chine|russie|ukraine|europe|international)\b/.test(t) ? 'monde' : 'une'; }
async function newsSearch(question) {
  try {
    const r = await (await fetch('/api/rss?cat=' + newsCat(norm(question)))).json();
    if (!r.items || !r.items.length) return '';
    return 'Derniers titres (' + r.cat + ') :\n' + r.items.map(i => `- ${i.titre}${i.resume ? ' — ' + i.resume : ''} (${i.source}${i.date ? ', ' + new Date(i.date).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : ''})`).join('\n');
  } catch { return ''; }
}
async function wikiSearch(question) {
  const q = question.replace(/^(c.est quoi|qu.est.ce que c.est|qu.est.ce qu.une?|qui (est|etait|était)|dis.moi|parle.moi d[eu]s?|explique.moi|que sais.tu sur)\s*/i, '').replace(/[?!.]+$/, '').trim();
  if (!q) return '';
  try {
    const s = await (await fetch(`https://fr.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=1&format=json&origin=*`)).json();
    const title = s.query && s.query.search && s.query.search[0] && s.query.search[0].title; if (!title) return '';
    const p = await (await fetch('https://fr.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/ /g, '_')))).json();
    return p.extract ? `Wikipédia, « ${title} » : ${p.extract.slice(0, 900)}` : '';
  } catch { return ''; }
}
async function webSearch(question) {
  const t = norm(question), news = NEWS_RE.test(t);
  const g = await googleSearch(question); if (g) return g;
  const parts = await Promise.all([news ? newsSearch(question) : '', wikiSearch(question)]);
  const out = (news ? parts : [parts[1], parts[0]]).filter(Boolean).join('\n\n');
  return out ? out + '\n(Résume en une ou deux phrases ce qui répond à la question ; si rien ne correspond, dis-le simplement.)' : 'rien trouvé';
}
async function brain(body) {
  const errs = [];
  const base = cfg.geminiModel ? [cfg.geminiModel, ...ECO_MODELS.filter(m => m !== cfg.geminiModel)] : ECO_MODELS;
  const GM = smartNext ? ['gemini-2.5-flash', ...base] : base;
  if (cfg.llm === 'priorite' && !smartNext && store.get('louis.llmReady', false)) { try { return await llmChat(body); } catch (e) { errs.push('IA locale : ' + String(e.message).slice(0, 80)); } }
  if (cfg.keyFree) { try { const { j, model } = await geminiKey(cfg.keyFree, GM, forGemini(body), true); return { j, who: 'Gemini gratuit', tier: 1, model, cost: 0 }; } catch (e) { errs.push('Gemini gratuit : ' + e.message.slice(0, 80)); } }
  if (cfg.groqKey && !smartNext) { try { const { j, model } = await groq(body); return { j, who: 'Groq gratuit', tier: 1, model, cost: 0, trail: errs.join(' · ') }; } catch (e) { errs.push('Groq : ' + e.message.slice(0, 80)); } }
  if (cfg.apiKey && budgetLeft() > 0) { const { j, model } = await geminiKey(cfg.apiKey, GM, forGemini(body), true); return { j, who: 'Gemini payant', tier: 2, model, cost: costOf(model, j.usageMetadata) }; }
  if (cfg.llm === 'secours' && store.get('louis.llmReady', false)) { try { const r = await llmChat(body); r.trail = errs.join(' · '); return r; } catch (e) { errs.push('IA locale : ' + String(e.message).slice(0, 80)); } }
  throw new Error(errs.length ? errs.join(' · ') + (cfg.apiKey ? ' · plafond payant atteint' : '') : 'aucune clé dans les réglages');
}

// ---- Vision : la photo part directement chez Gemini (seule IA gratuite qui voit) ----
async function visionAsk(question, img) {
  const body = { systemInstruction: { parts: [{ text: systemPrompt() + "\nOn te montre ce que voit ta caméra (l'avant du téléphone, donc la personne qui te parle et ce qui l'entoure). Réponds en 1 à 3 phrases courtes, à l'oral, sans mise en forme. Ne prétends jamais reconnaître une personne précise d'après son visage : décris ce que tu vois." }] },
    contents: [{ role: 'user', parts: [{ text: question }, { inlineData: { mimeType: 'image/jpeg', data: img } }] }] };
  const errs = [], GM = cfg.geminiModel ? [cfg.geminiModel, ...ECO_MODELS.filter(m => m !== cfg.geminiModel)] : ECO_MODELS;
  const text = (j) => ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).map(p => p.text || '').join('').trim();
  if (cfg.keyFree) { try { const { j, model } = await geminiKey(cfg.keyFree, GM, body); return { say: text(j) || 'Je ne distingue pas grand-chose.', who: 'Gemini gratuit (vue)', tier: 1, model, cost: 0 }; } catch (e) { errs.push('Gemini gratuit : ' + e.message.slice(0, 100)); } }
  if (cfg.apiKey && budgetLeft() > 0) { try { const { j, model } = await geminiKey(cfg.apiKey, GM, body); return { say: text(j) || 'Je ne distingue pas grand-chose.', who: 'Gemini payant (vue)', tier: 2, model, cost: costOf(model, j.usageMetadata) }; } catch (e) { errs.push('Gemini payant : ' + e.message.slice(0, 100)); } }
  return { say: errs.length ? 'Je n’arrive pas à voir pour l’instant, mon cerveau visuel ne répond pas.' : 'Pour voir, il me faut une clé Gemini : Groq ne sait pas regarder.', err: errs.join(' · ') || 'vue : pas de clé Gemini' };
}
const VISION_RE = /\b(regardes?( moi| ca| ce| cette| cet| qui| ici| bien| mon| ma| mes| devant| a cote|$)|tu vois|vois[- ]tu|qu.est[- ]ce que tu vois|que vois[- ]tu|decris (moi )?(ce|ca|la|le|ma|mon|qui)|qui (est|se trouve|c.est|il y a) (a cote|derriere|devant|la|ici|avec)|c.est quoi (ca|ce|cette)|qu.est[- ]ce que (c.est|je tiens|j.ai)|de quelle couleur|combien (de doigts|j.ai)|montre|tu peux voir)\b/;

// ---------- js/08-jeux.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Jeux (sans IA sauf le quiz à thème) ============
let game = null, lastBS = null, lastBSAt = 0, lastHand = { name: 'None', t: 0, fingers: -1 }, motionNow = 0, eyeTint = '', eyeTintUntil = 0, gsaying = false;
let scores = store.get('louis.scores', {}), player = '';
const who = () => player || cfg.name || 'toi';
function addStar(n = 1, name = who()) { scores[name] = (scores[name] || 0) + n; store.set('louis.scores', scores); }
const sleepMs = (ms) => new Promise(r => setTimeout(r, ms));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function tint(hex, ms) { eyeTint = hex; eyeTintUntil = performance.now() + ms; }
function gtone(freq, ms = 250, vol = 0.18, type = 'triangle') {
  try { ensurePlay(); const t = playCtx.currentTime, o = playCtx.createOscillator(), g = playCtx.createGain(); o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + ms / 1000); o.connect(g); g.connect(playCtx.destination); o.start(t); o.stop(t + ms / 1000 + 0.02); } catch {}
}
// Louis parle au milieu d'un jeu : on coupe l'écoute, il parle, puis il réécoute
async function gsay(text) {
  if (!text) return;
  if (!eco.on) { say(text, 2600); await sleepMs(Math.min(4000, 400 + text.length * 55)); return; }
  for (let i = 0; i < 80 && (mode === 'speak' || gsaying); i++) await sleepMs(100);
  gsaying = true;
  clearTimeout(ecoSendTimer); ecoSendTimer = null; ecoPending = '';
  if (eco.rec) { const r = eco.rec; eco.rec = null; try { r.abort(); } catch {} }
  louisTxt = text; renderSubs(); lastActivity = Date.now();
  try { await speak(text); } catch {}
  gsaying = false; lastActivity = Date.now();
  if (eco.on && !eco.rec && (mode === 'listen' || mode === 'think')) ecoListen();
}
function endGame(msg) { const g = game; game = null; lastPlay = Date.now(); if (g && g.cleanup) try { g.cleanup(); } catch {} return msg; }
setInterval(() => { if (game) { lastActivity = Date.now(); if (game.tick) game.tick(performance.now()); } }, 100);
const silent = () => ({ say: '', silent: true });
const WORD_NUM = { zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, cent: 100 };
function parseNum(t) { const d = t.match(/-?\d+/); if (d) return +d[0]; const w = t.match(/\b(zero|une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingt|trente|quarante|cinquante|soixante|cent)\b/); return w ? WORD_NUM[w[1]] : null; }
const hasWord = (t, list) => list.some(k => new RegExp('\\b' + norm(k).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(t));
function needCam() { return camStream && (landmarker || detector) ? '' : 'Pour ce jeu, j’ai besoin de ma caméra : active-la dans Réglages, Vision.'; }
function needHands() { if (!camStream) return needCam() || 'Il me faut la caméra.'; if (!gestures) loadExtraVision('hands'); return ''; }
function runGame(g) { game = g; setTimeout(async () => { try { await g.run(); } catch (e) { logEx({ err: 'jeu ' + g.name + ' : ' + e.message }); if (game === g) endGame(); } }, 50); }

// ---- Pierre-feuille-ciseaux (gestes de la main ou à la voix) ----
const PFC = ['pierre', 'feuille', 'ciseaux'], GEST_PFC = { Closed_Fist: 'pierre', Open_Palm: 'feuille', Victory: 'ciseaux' };
function gamePfc() {
  let ys = 0, ms = 0, voice = '';
  const g = { name: 'pfc', hands: true,
    onSpeech(t) { const m = t.match(/\b(pierre|feuille|ciseaux?|caillou|papier)\b/); if (m) voice = { caillou: 'pierre', papier: 'feuille', ciseau: 'ciseaux' }[m[1]] || m[1]; return silent(); },
    async run() {
      for (let round = 1; round <= 3 && game === g; round++) {
        voice = '';
        await gsay(round === 1 ? 'Montre ta main à ma caméra, ou dis ton choix. Pierre, feuille, ciseaux…' : 'Manche suivante. Pierre, feuille, ciseaux…');
        for (const n of [3, 2, 1]) { showSym('n' + n, 600); gtone(600 + n * 80, 140); await sleepMs(600); }
        await sleepMs(300);
        const you = voice || (performance.now() - lastHand.t < 1300 ? GEST_PFC[lastHand.name] : '');
        const mine = pick(PFC); showSym(mine, 2600); gtone(990, 200);
        if (!you) { await gsay(`J’ai fait ${mine}, mais je n’ai pas vu ta main !`); continue; }
        const r = you === mine ? 0 : ((you === 'pierre' && mine === 'ciseaux') || (you === 'feuille' && mine === 'pierre') || (you === 'ciseaux' && mine === 'feuille')) ? 1 : -1;
        if (r > 0) { ys++; setEmotion('triste', 1500); } else if (r < 0) { ms++; setEmotion('malicieux', 1500); } else setEmotion('surpris', 1200);
        await gsay(`${cap(you)} contre ${mine} : ${r > 0 ? 'tu gagnes la manche' : r < 0 ? 'je gagne la manche' : 'égalité'}. ${ys} à ${ms}.`);
      }
      if (game !== g) return;
      endGame();
      if (ys > ms) { addStar(); setEmotion('content', 2500); pSparks(5); await gsay(`Bravo ${who()}, tu as gagné ! Une étoile pour toi.`); }
      else if (ms > ys) { setEmotion('rire', 2500); await gsay('J’ai gagné ! On fait la revanche quand tu veux.'); }
      else await gsay('Match nul ! On est aussi forts l’un que l’autre.');
    } };
  return g;
}

// ---- 1, 2, 3, soleil (détection de mouvement) ----
function gameSoleil() {
  let won = false;
  const g = { name: 'soleil',
    onTap() { if (won) return; won = true; endGame(); addStar(); setEmotion('surpris', 1200); pSparks(6); gsay(`Tu m’as touché ! Bravo ${who()}, tu as gagné !`); },
    onSpeech() { return silent(); },
    async run() {
      await gsay('Mets-toi loin de moi. Quand je dis soleil, tu ne bouges plus. Touche mon écran pour gagner !');
      let caught = 0;
      for (let round = 0; round < 10 && game === g; round++) {
        setEmotion('dort', 6000); await gsay(pick(['Un, deux, trois…', 'Un… deux… trois…', 'Un deux trois…']));
        if (game !== g) return;
        setEmotion('surpris', 700); gtone(880, 120); await gsay('Soleil !');
        let moved = 0; for (let i = 0; i < 10 && game === g; i++) { await sleepMs(250); if (motionNow > 45) moved++; }
        if (game !== g) return;
        if (moved >= 2) { caught++; setEmotion('malicieux', 2000); await gsay(pick(['Je t’ai vu bouger ! Retourne au départ !', 'Hop hop hop, tu as bougé ! Au départ !'])); }
        else { setEmotion('content', 800); gtone(660, 100); }
      }
      if (game === g) { endGame(); await gsay('Je suis fatigué de compter ! Personne ne m’a touché, on refera une partie.'); }
    } };
  return g;
}

// ---- Concours de regard (clignements) ----
function gameRegard() {
  const g = { name: 'regard', noBlink: true, onSpeech() { return silent(); },
    async run() {
      await gsay('Concours de regard ! Le premier qui cligne des yeux a perdu. Regarde-moi bien. Trois, deux, un… partez !');
      const t0 = performance.now(), limit = 9000 + Math.random() * 22000; let frames = 0;
      while (game === g) {
        await sleepMs(100);
        const now = performance.now();
        if (lastBS && now - lastBSAt < 400) { const bl = Math.max(lastBS.eyeBlinkLeft || 0, lastBS.eyeBlinkRight || 0); frames = bl > 0.55 ? frames + 1 : 0; }
        if (frames >= 2) { endGame(); setEmotion('rire', 2500); await gsay(`Tu as cligné ! J’ai gagné, au bout de ${Math.round((now - t0) / 1000)} secondes.`); return; }
        if (now - t0 > limit) { g.noBlink = false; eye.blink = now; eye.nextBlink = now + 3000; endGame(); addStar(); setEmotion('fatigue', 2000); await gsay(`Oh non, j’ai cligné ! Tu as gagné, ${who()} !`); return; }
      }
    } };
  return g;
}

// ---- Concours de grimaces ----
function gameGrimace() {
  const g = { name: 'grimace', onSpeech() { return silent(); },
    async run() {
      await gsay('Concours de grimaces ! Fais ta plus belle grimace dans trois, deux, un… maintenant !');
      let best = 0; const t0 = performance.now();
      while (game === g && performance.now() - t0 < 4000) {
        await sleepMs(100);
        const b = lastBS; if (!b) continue;
        const s = (b.jawOpen || 0) + (b.mouthPucker || 0) + (b.cheekPuff || 0) + (b.browInnerUp || 0) + (b.eyeWideLeft || 0) + (b.eyeWideRight || 0) + (b.mouthFunnel || 0) + Math.abs((b.mouthLeft || 0) - (b.mouthRight || 0)) + (b.tongueOut || 0) + (b.noseSneerLeft || 0) + (b.noseSneerRight || 0) + Math.abs((b.eyeBlinkLeft || 0) - (b.eyeBlinkRight || 0));
        best = Math.max(best, s);
      }
      if (game !== g) return;
      const note = clamp(Math.round(best * 2.6), 1, 10);
      if (note >= 7) { addStar(); setEmotion('rire', 2500); } else setEmotion('content', 2000);
      await gsay(`${note} sur 10 ! ${note >= 9 ? 'Monstrueux, j’ai eu peur !' : note >= 7 ? 'Très réussie, une étoile !' : note >= 4 ? 'Pas mal, mais tu peux faire pire !' : 'C’était une grimace, ça ?'} À mon tour !`);
      setEmotion('etourdi', 2600); eye.wiggle = performance.now(); await sleepMs(1500); setEmotion('colere', 1200); await sleepMs(1200);
      endGame(); await gsay('Alors, qui fait la plus moche ?');
    } };
  return g;
}

// ---- Simon (couleurs dans les yeux, réponse à la voix) ----
const SIMON = { rouge: ['#FF3B30', 330], vert: ['#34C759', 392], bleu: ['#0A84FF', 440], jaune: ['#FFD60A', 523] };
function gameSimon() {
  let expect = false, answer = null;
  const g = { name: 'simon',
    onSpeech(t) { if (!expect) return silent(); const c = t.match(/\b(rouge|vert|bleu|jaune)\b/g); if (c) { answer = c; expect = false; } return silent(); },
    async run() {
      await gsay('Simon ! Regarde la suite de couleurs dans mes yeux, puis dis-les dans l’ordre.');
      const seq = [];
      while (game === g) {
        seq.push(pick(Object.keys(SIMON)));
        await sleepMs(500);
        for (const c of seq) { if (game !== g) return; tint(SIMON[c][0], 550); showSym('plein', 550); gtone(SIMON[c][1], 450); await sleepMs(800); }
        answer = null; expect = true; await gsay('À toi !');
        const t0 = Date.now(); while (game === g && !answer && Date.now() - t0 < 8000 + seq.length * 1500) await sleepMs(150);
        if (game !== g) return;
        const ok = answer && seq.every((c, i) => answer[i] === c);
        if (!ok) { endGame(); const lvl = seq.length - 1; if (lvl >= 4) addStar(); setEmotion(lvl >= 4 ? 'content' : 'malicieux', 2000); await gsay(`${answer ? 'Raté' : 'Trop lent'} ! C’était ${seq.join(', ')}. Tu as retenu ${lvl} couleur${lvl > 1 ? 's' : ''}${lvl >= 4 ? ', bravo, une étoile !' : '.'}`); return; }
        setEmotion('content', 800); gtone(784, 120); await sleepMs(150); gtone(1046, 160);
      }
    } };
  return g;
}

// ---- Patate chaude ----
function gamePatate() {
  const g = { name: 'patate', onSpeech() { return silent(); },
    async run() {
      await gsay('Patate chaude ! Passez-vous le téléphone. Quand j’explose, celui qui me tient a perdu !');
      const total = 10000 + Math.random() * 16000, t0 = Date.now();
      while (game === g && Date.now() - t0 < total) {
        const k = (Date.now() - t0) / total;
        gtone(500 + k * 700, 70, 0.2, 'square'); tint(k > 0.6 ? '#FF3B30' : '#FF9500', 300); setEmotion(k > 0.7 ? 'colere' : 'surpris', 400);
        if (navigator.vibrate) navigator.vibrate(20);
        await sleepMs(900 - k * 760);
      }
      if (game !== g) return;
      endGame(); flashAt = performance.now(); if (navigator.vibrate) navigator.vibrate([300, 80, 500]); gtone(90, 700, 0.35, 'sawtooth');
      setEmotion('etourdi', 3000); await gsay('Boum ! Celui qui me tient a perdu !');
    } };
  return g;
}

// ---- Plus ou moins ----
function gamePlusMoins() {
  const secret = 1 + Math.floor(Math.random() * 100); let tries = 0;
  return { name: 'plusmoins', intro: 'J’ai choisi un nombre entre 1 et 100. Devine !',
    onSpeech(t) {
      const n = parseNum(t); if (n === null) return { say: 'Dis-moi un nombre entre 1 et 100.' };
      tries++;
      if (n < secret) { setEmotion('malicieux', 900); return { say: pick(['Plus grand !', 'C’est plus !', 'Plus haut !']) }; }
      if (n > secret) { setEmotion('malicieux', 900); return { say: pick(['Plus petit !', 'C’est moins !', 'Plus bas !']) }; }
      endGame(); setEmotion('surpris', 1500); pSparks(5); if (tries <= 7) addStar();
      return { say: `Bravo ! C’était ${secret}, trouvé en ${tries} essai${tries > 1 ? 's' : ''}${tries <= 7 ? ' : une étoile !' : '.'}` };
    } };
}

// ---- Ni oui ni non ----
const NION = ['Tu aimes le chocolat ?', 'Tu as faim ?', 'Il fait beau dehors ?', 'Tu es un robot ?', 'Tu sais nager ?', 'Tu aimes les épinards ?', 'C’est bientôt ton anniversaire ?', 'Tu as déjà vu un dinosaure ?', 'Tu es fatigué ?', 'Tu m’aimes bien ?', 'Tu as un animal ?', 'Tu préfères la mer ou la montagne ? Tu es sûr ?', 'Tu as fait tes devoirs ?', 'Tu sais compter jusqu’à mille ?', 'Les poules ont des dents ?', 'Tu as déjà mangé une limace ?', 'Tu es plus fort que moi ?', 'Tu dis toujours la vérité ?', 'Tu as perdu, non ?', 'Tu veux arrêter ?'];
function gameNiOui() {
  const t0 = Date.now(), qs = [...NION].sort(() => Math.random() - 0.5); let i = 0;
  return { name: 'nioui', intro: 'Ni oui ni non ! Tu as une minute sans dire oui ni non. ' + qs[0],
    onSpeech(t) {
      const bad = t.match(/\b(oui|non|ouais|nan|ouai|nope)\b/);
      if (bad) { endGame(); setEmotion('rire', 2500); return { say: `Perdu ! Tu as dit « ${bad[1]} » ! Tu as tenu ${Math.round((Date.now() - t0) / 1000)} secondes.` }; }
      if (Date.now() - t0 > 60000) { endGame(); addStar(); setEmotion('surpris', 2000); return { say: `Une minute ! Tu as gagné, ${who()}, tu es très fort !` }; }
      i = (i + 1) % qs.length; return { say: pick(['Hmm… ', 'D’accord… ', 'Ah bon ? ', '']) + qs[i] };
    } };
}

// ---- Devinettes ----
const RIDDLES = [
  ['Qu’est-ce qui a des dents mais ne mange jamais ?', ['peigne'], 'un peigne'],
  ['Plus j’ai de gardiens, moins je suis gardé. Qui suis-je ?', ['secret'], 'un secret'],
  ['Je suis plein de trous mais je retiens l’eau. Qui suis-je ?', ['eponge'], 'une éponge'],
  ['Qu’est-ce qui monte et ne redescend jamais ?', ['age'], 'l’âge'],
  ['J’ai des aiguilles mais je ne couds pas. Qui suis-je ?', ['montre', 'horloge', 'pendule', 'sapin', 'herisson'], 'une montre'],
  ['Qu’est-ce qui est jaune et qui attend ?', ['jonathan'], 'Jonathan'],
  ['Je cours sans jambes et j’ai un lit sans dormir. Qui suis-je ?', ['riviere', 'fleuve'], 'une rivière'],
  ['Qu’est-ce qui se mouille en séchant ?', ['serviette'], 'une serviette'],
  ['Plus on m’enlève, plus je grandis. Qui suis-je ?', ['trou'], 'un trou'],
  ['Je parle toutes les langues sans en avoir appris aucune. Qui suis-je ?', ['echo'], 'l’écho'],
  ['Qu’est-ce qui a une tête, une queue, mais pas de corps ?', ['piece'], 'une pièce de monnaie'],
  ['Qu’est-ce qui peut remplir une pièce sans prendre de place ?', ['lumiere'], 'la lumière'],
  ['On me prend avant de me donner. Qui suis-je ?', ['parole', 'mot', 'promesse'], 'la parole'],
  ['J’ai des clés mais je n’ouvre aucune porte. Qui suis-je ?', ['piano', 'clavier'], 'un piano'],
  ['Qu’est-ce qui court autour de la maison sans bouger ?', ['cloture', 'barriere', 'mur', 'haie'], 'la clôture'],
  ['Je suis le seul animal qui ne peut pas sauter. Qui suis-je ?', ['elephant'], 'l’éléphant'],
  ['Qu’est-ce qui a quatre pattes le matin, deux le midi et trois le soir ?', ['homme', 'humain'], 'l’homme, avec sa canne le soir'],
  ['Je suis noir quand on m’achète, rouge quand on m’utilise, gris quand on me jette. Qui suis-je ?', ['charbon'], 'le charbon'],
  ['Qu’est-ce qui a un cou mais pas de tête ?', ['bouteille'], 'une bouteille'],
  ['Qu’est-ce qui tombe sans jamais se faire mal ?', ['pluie', 'nuit', 'neige'], 'la pluie']
];
function gameDevinette() {
  let used = store.get('louis.riddleIdx', 0), cur = null, found = 0;
  const next = () => { cur = RIDDLES[used % RIDDLES.length]; used++; store.set('louis.riddleIdx', used); return cur[0]; };
  return { name: 'devinette', intro: 'Une devinette ! ' + next(),
    onSpeech(t) {
      if (/\b(donne ma langue|je (ne )?sais pas|j.?sais pas|aucune idee|la reponse|indice|abandonne)\b/.test(t)) { const r = cur[2]; return { say: `C’était ${r} ! Une autre ? ` + next() }; }
      if (hasWord(t, cur[1])) { found++; if (found % 3 === 0) addStar(); setEmotion('surpris', 1500); pSparks(3); return { say: `Bravo, c’est ${cur[2]} !${found % 3 === 0 ? ' Trois de trouvées, une étoile !' : ''} Une autre : ` + next() }; }
      setEmotion('malicieux', 900); return { say: pick(['Non, essaie encore !', 'Pas du tout ! Encore ?', 'Raté ! Tu donnes ta langue au chat ?']) };
    } };
}

// ---- Quiz (questions intégrées, ou inventées par l'IA sur un thème) ----
const QUIZ = [
  ['Quel est le plus grand animal du monde ?', ['baleine bleue', 'baleine'], 'la baleine bleue'],
  ['Combien de pattes a une araignée ?', ['8', 'huit'], 'huit'],
  ['Quelle est la capitale de l’Italie ?', ['rome'], 'Rome'],
  ['De quelle couleur est une émeraude ?', ['vert', 'verte'], 'verte'],
  ['Quelle planète est la plus proche du Soleil ?', ['mercure'], 'Mercure'],
  ['Combien y a-t-il de jours dans une année bissextile ?', ['366'], '366'],
  ['Quel animal est le roi de la savane ?', ['lion'], 'le lion'],
  ['Comment s’appelle le bébé de la vache ?', ['veau'], 'le veau'],
  ['Quel est le plus long fleuve de France ?', ['loire'], 'la Loire'],
  ['Combien font 7 fois 8 ?', ['56', 'cinquante six', 'cinquante-six'], '56'],
  ['Quel gaz les plantes rejettent-elles le jour ?', ['oxygene'], 'l’oxygène'],
  ['Dans quel pays se trouvent les pyramides de Gizeh ?', ['egypte'], 'l’Égypte'],
  ['Quel est l’animal le plus rapide du monde sur terre ?', ['guepard'], 'le guépard'],
  ['Combien de continents y a-t-il sur Terre ?', ['7', 'sept', '6', 'six', '5', 'cinq'], 'sept, ou cinq selon comment on compte'],
  ['Qui a peint la Joconde ?', ['vinci', 'leonard'], 'Léonard de Vinci'],
  ['Quel est le contraire de « froid » ?', ['chaud'], 'chaud'],
  ['Comment s’appelle la maison de l’abeille ?', ['ruche'], 'la ruche'],
  ['Quelle est la couleur du cheval blanc d’Henri IV ?', ['blanc'], 'blanc, évidemment !'],
  ['Combien de minutes dans une heure ?', ['60', 'soixante'], '60'],
  ['Quel océan borde la côte ouest de la France ?', ['atlantique'], 'l’Atlantique'],
  ['Quel est le plus petit nombre premier ?', ['2', 'deux'], 'deux'],
  ['Quel dinosaure avait de toutes petites pattes avant ?', ['rex', 'tyrannosaure'], 'le tyrannosaure'],
  ['Dans quelle ville se trouve la tour Eiffel ?', ['paris'], 'Paris'],
  ['Quel instrument a 88 touches ?', ['piano'], 'le piano'],
  ['Comment s’appelle le satellite naturel de la Terre ?', ['lune'], 'la Lune'],
  ['Quel animal fait « hi-han » ?', ['ane'], 'l’âne'],
  ['Combien de côtés a un hexagone ?', ['6', 'six'], 'six'],
  ['Quelle est la langue la plus parlée au Brésil ?', ['portugais'], 'le portugais'],
  ['Qu’est-ce qu’une chenille devient ?', ['papillon'], 'un papillon'],
  ['De quoi est fait un igloo ?', ['neige', 'glace'], 'de neige']
];
async function quizFromAI(theme) {
  const body = { contents: [{ role: 'user', parts: [{ text: `Invente 5 questions de quiz en français sur le thème « ${theme} », pour une famille avec enfants (8-12 ans), réponses courtes et vérifiables. Réponds uniquement en JSON : {"questions":[{"q":"…","mots":["mot-clé accepté", "variante"],"reponse":"réponse à annoncer"}]}` }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.8 } };
  try {
    const key = cfg.keyFree || (cfg.apiKey && budgetLeft() > 0 ? cfg.apiKey : ''); if (!key) return null;
    const { j, model } = await geminiKey(key, ECO_MODELS, body);
    if (!cfg.keyFree) addSpend(2, costOf(model, j.usageMetadata));
    const d = JSON.parse(j.candidates[0].content.parts.map(p => p.text || '').join('').replace(/^```(json)?|```$/g, ''));
    return (d.questions || []).filter(x => x.q && x.reponse).map(x => [x.q, (x.mots && x.mots.length ? x.mots : [x.reponse]), x.reponse]).slice(0, 5);
  } catch { return null; }
}
function gameQuiz(list) {
  const qs = list || [...QUIZ].sort(() => Math.random() - 0.5).slice(0, 5); let i = 0, good = 0;
  const ask = () => `Question ${i + 1} : ${qs[i][0]}`;
  return { name: 'quiz', intro: (list ? 'C’est parti ! ' : 'Quiz ! Cinq questions. ') + ask(),
    onSpeech(t) {
      const skip = /\b(je (ne )?sais pas|j.?sais pas|passe|aucune idee|la reponse)\b/.test(t);
      const ok = !skip && hasWord(t, qs[i][1]);
      let msg = ok ? pick(['Bonne réponse !', 'Exact !', 'Bravo !']) : `${skip ? 'La réponse était' : 'Non, c’était'} ${qs[i][2]}.`;
      if (ok) { good++; setEmotion('content', 900); gtone(880, 120); } else setEmotion('triste', 900);
      i++;
      if (i >= qs.length) { endGame(); if (good >= 4) addStar(); return { say: `${msg} Fini ! ${good} sur ${qs.length}${good >= 4 ? ', une étoile pour toi !' : good >= 2 ? ', pas mal !' : ', on révisera !'}` }; }
      return { say: msg + ' ' + ask() };
    } };
}

// ---- Compter avec les doigts ----
function gameDoigts() {
  const g = { name: 'doigts', hands: true, voice: null, onSpeech(t) { const n = parseNum(t); if (n !== null) g.voice = n; return silent(); },
    async run() {
      await gsay('Calcul avec les doigts ! Montre la réponse avec ta main, ou dis-la.');
      let good = 0;
      for (let r = 0; r < 5 && game === g; r++) {
        const a = 1 + Math.floor(Math.random() * 3), b = Math.floor(Math.random() * (6 - a)), ans = a + b; g.voice = null;
        await gsay(`Combien font ${a} plus ${b} ?`);
        const t0 = Date.now(); let held = 0, okk = false;
        while (game === g && Date.now() - t0 < 9000) {
          await sleepMs(150);
          if (g.voice !== null) { okk = g.voice === ans; break; }
          if (performance.now() - lastHand.t < 400 && lastHand.fingers === ans) { if (++held >= 5) { okk = true; break; } } else held = 0;
        }
        if (game !== g) return;
        if (okk) { good++; setEmotion('content', 900); gtone(880, 120); await gsay(pick(['Bravo !', 'Exact !', 'Bien joué !'])); }
        else { setEmotion('triste', 900); await gsay(`C’était ${ans}.`); }
      }
      if (game === g) { endGame(); if (good >= 4) addStar(); await gsay(`${good} sur 5 !${good >= 4 ? ' Une étoile !' : ''}`); }
    } };
  return g;
}

// ---- Tables de multiplication ----
function gameTables(table) {
  const qs = Array.from({ length: 10 }, () => [table || 2 + Math.floor(Math.random() * 8), 1 + Math.floor(Math.random() * 10)]); let i = 0, good = 0;
  const ask = () => `Combien font ${qs[i][0]} fois ${qs[i][1]} ?`;
  return { name: 'tables', intro: `On révise ${table ? 'la table de ' + table : 'les tables'} ! Dix questions. ` + ask(),
    onSpeech(t) {
      const n = parseNum(t), ans = qs[i][0] * qs[i][1];
      if (n === null && !/\b(sais pas|passe)\b/.test(t)) return { say: 'Dis-moi un nombre. ' + ask() };
      const ok = n === ans; if (ok) { good++; gtone(880, 100); setEmotion('content', 700); } else setEmotion('triste', 700);
      const msg = ok ? pick(['Oui !', 'Exact !', 'Bravo !']) : `Non, ${qs[i][0]} fois ${qs[i][1]}, ça fait ${ans}.`;
      i++;
      if (i >= qs.length) { endGame(); if (good >= 8) addStar(); return { say: `${msg} Terminé : ${good} sur 10${good >= 8 ? ', une étoile !' : '.'}` }; }
      return { say: msg + ' ' + ask() };
    } };
}

// ---- Mots d'anglais ----
const ENGLISH = [['chat', 'cat'], ['chien', 'dog'], ['maison', 'house'], ['pomme', 'apple'], ['rouge', 'red'], ['bleu', 'blue'], ['vert', 'green'], ['soleil', 'sun'], ['lune', 'moon'], ['eau', 'water'], ['livre', 'book'], ['école', 'school'], ['voiture', 'car'], ['arbre', 'tree'], ['oiseau', 'bird'], ['poisson', 'fish'], ['cheval', 'horse'], ['main', 'hand'], ['tête', 'head'], ['pied', 'foot'], ['bonjour', 'hello'], ['merci', 'thank you'], ['frère', 'brother'], ['sœur', 'sister'], ['mère', 'mother'], ['père', 'father'], ['pain', 'bread'], ['lait', 'milk'], ['fromage', 'cheese'], ['nuit', 'night'], ['jour', 'day'], ['jaune', 'yellow'], ['noir', 'black'], ['blanc', 'white'], ['grand', 'big'], ['petit', 'small'], ['chaud', 'hot'], ['froid', 'cold'], ['un', 'one'], ['deux', 'two']];
function gameAnglais() {
  const qs = [...ENGLISH].sort(() => Math.random() - 0.5).slice(0, 8); let i = 0, good = 0;
  const ask = () => `Comment on dit « ${qs[i][0]} » en anglais ?`;
  return { name: 'anglais', intro: 'Petit cours d’anglais ! ' + ask(),
    onSpeech(t) {
      const ok = norm(t).includes(norm(qs[i][1])); if (ok) { good++; gtone(880, 100); setEmotion('content', 700); }
      const msg = ok ? pick(['Yes !', 'Very good !', 'Perfect !']) : `C’était « ${qs[i][1]} ».`;
      i++;
      if (i >= qs.length) { endGame(); if (good >= 6) addStar(); return { say: `${msg} Fini : ${good} sur ${qs.length}${good >= 6 ? ', une étoile, well done !' : '.'}` }; }
      return { say: msg + ' ' + ask() };
    } };
}

// ---- Respiration ----
function gameRespire() {
  const g = { name: 'respire', onSpeech() { return silent(); },
    async run() {
      await gsay('On respire ensemble. Suis mes yeux.');
      for (let c = 0; c < 4 && game === g; c++) {
        setEmotion('surpris', 4200); tint('#5AC8FA', 4200); await gsay('Inspire…'); await sleepMs(2800);
        if (game !== g) return;
        setEmotion('fatigue', 4200); tint('#AF52DE', 4200); await gsay('Expire…'); await sleepMs(2800);
      }
      if (game === g) { endGame(); setEmotion('content', 2500); await gsay('Voilà. Tu es tout calme maintenant.'); }
    } };
  return g;
}

// ---- Danse et statue ----
let beatTimer = null;
function beat(on) {
  clearInterval(beatTimer); beatTimer = null; if (!on) return;
  let step = 0;
  beatTimer = setInterval(() => { if (step % 4 === 0) gtone(70, 180, 0.4, 'sine'); if (step % 2 === 1) gtone(3000, 40, 0.05, 'square'); if (step % 8 === 4) gtone(220, 120, 0.15, 'triangle'); if (step % 2 === 0) { eye.hop = performance.now(); setEmotion(pick(['rire', 'content', 'malicieux']), 500); } step++; }, 250);
}
function gameStatue() {
  const g = { name: 'statue', onSpeech() { return silent(); }, cleanup() { beat(false); },
    async run() {
      await gsay('Danse et statue ! Danse quand il y a de la musique, et quand ça s’arrête : statue !');
      let caught = 0;
      for (let r = 0; r < 5 && game === g; r++) {
        beat(true); if (bodyOn() && cfg.bodyAuto) bleSend('DA');
        await sleepMs(4000 + Math.random() * 7000); beat(false);
        if (game !== g) return;
        setEmotion('surpris', 900); await gsay('Statue !');
        let moved = 0; for (let i = 0; i < 12 && game === g; i++) { await sleepMs(250); if (motionNow > 45) moved++; }
        if (game !== g) return;
        if (moved >= 3) { caught++; setEmotion('malicieux', 1500); await gsay('Tu as bougé !'); } else { setEmotion('content', 900); gtone(880, 100); }
      }
      if (game === g) { endGame(); if (!caught) addStar(); await gsay(caught ? `Tu as bougé ${caught} fois. On recommence quand tu veux !` : 'Une vraie statue ! Une étoile pour toi.'); }
    } };
  return g;
}

// ---- Blagues (sans IA) ----
const JOKES = ['Que dit un escargot quand il croise une limace ? Oh, un naturiste !', 'Pourquoi les plongeurs plongent-ils toujours en arrière ? Parce que sinon, ils tombent dans le bateau.', 'Quel est le comble pour un électricien ? De ne pas être au courant.', 'Que fait une fraise sur un cheval ? Tagada, tagada !', 'Pourquoi les poissons détestent l’ordinateur ? À cause du net.', 'Qu’est-ce qu’un crocodile qui surveille la pharmacie ? Un Lacoste garde.', 'Monsieur et madame Térieur ont deux fils : Alain et Alex.', 'Quel est le sport le plus silencieux ? Le para-chuuut.', 'Pourquoi les robots ne sont jamais fatigués ? Parce qu’ils ont toujours la batterie… enfin, presque toujours.', 'Que dit une imprimante dans l’eau ? J’ai papier.', 'Qu’est-ce qui est vert et qui monte et qui descend ? Un petit pois dans un ascenseur.', 'Pourquoi le livre de maths est triste ? Parce qu’il a trop de problèmes.', 'Que dit un robot qui a froid ? J’ai les circuits gelés !', 'Comment appelle-t-on un chat tombé dans un pot de peinture le jour de Noël ? Un chat-peint de Noël.', 'Quel est l’animal le plus heureux ? Le hibou, parce que sa femme est chouette.', 'Qu’est-ce qu’un canif ? Un petit fien.', 'Pourquoi les vaches ferment-elles les yeux pendant la traite ? Pour faire du lait concentré.', 'Que dit un zéro à un huit ? Joli ta ceinture !', 'Quel est le fruit préféré des profs d’histoire ? Les dattes.', 'Pourquoi le robot est allé chez le médecin ? Il avait un virus.'];
function localJoke() { let k = store.get('louis.jokeIdx', Math.floor(Math.random() * JOKES.length)); const j = JOKES[k % JOKES.length]; store.set('louis.jokeIdx', k + 1); setEmotion('rire', 3000); return j; }

// ---- Lancement par la voix ----
const GAME_LIST = 'pierre-feuille-ciseaux, un deux trois soleil, concours de regard, concours de grimaces, Simon, patate chaude, plus ou moins, ni oui ni non, devinettes, quiz, calcul avec les doigts, tables de multiplication, mots d’anglais, danse et statue, cache-cache, danse sur la musique, brossage des dents';
async function gameVoice(t, raw) {
  if (game) {
    if (/^(stop|j.arrete|on arrete|arrete( le jeu| de jouer)?|fin du jeu|j.abandonne|termine|c.est fini)\b/.test(t)) { const n = game.name; endGame(); beat(false); return { say: n === 'soleil' || n === 'patate' ? 'D’accord, on arrête.' : 'D’accord, on arrête de jouer.' }; }
    if (game.onSpeech) { const r = game.onSpeech(t, raw); if (r) return r; }
  }
  const pm = t.match(/c.est (\w+) qui joue|(\w+) joue avec (toi|moi)/); if (pm) { player = cap(pm[1] || pm[2]); return { say: `D’accord, c’est ${player} qui joue !` }; }
  if (/\b(scores?|qui (a|est) (le )?(plus d.etoiles|champion|gagne le plus)|combien (j.ai|on a) d.etoiles)\b/.test(t)) {
    const list = Object.entries(scores).sort((a, b) => b[1] - a[1]); if (!list.length) return { say: 'Personne n’a encore d’étoile. On joue ?' };
    return { say: `${list[0][0]} est en tête avec ${list[0][1]} étoile${list[0][1] > 1 ? 's' : ''}.` + (list.length > 1 ? ' Ensuite : ' + list.slice(1, 4).map(([n, s]) => `${n}, ${s}`).join(' ; ') + '.' : '') };
  }
  if (/\b(raconte|dis|fais|connais|une autre).{0,14}\bblague|^(une )?(autre )?blague[ !?.]*$/.test(t)) return { say: localJoke() };
  const start = (g, intro) => { if (g.run) runGame(g); else game = g; setEmotion('content', 1500); if (cfg.bips) astro('content', 0.6); return { say: intro || g.intro || '', silent: !intro && !g.intro }; };
  if (/(pierre.{0,3}feuille.{0,3}ciseaux?|chifoumi)/.test(t)) { const e = needHands(); return start(gamePfc(), e ? 'Je ne vois pas ta main, alors dis ton choix à voix haute.' : ''); }
  if (/(\b(1|un)\b.{0,4}\b(2|deux)\b.{0,4}\b(3|trois)\b.{0,6}soleil)/.test(t)) { const e = needCam(); if (e) return { say: e }; return start(gameSoleil()); }
  if (/concours de regard|jeu du regard|qui cligne|bataille de regard/.test(t)) { if (!landmarker) return { say: needCam() || 'Ma caméra ne voit pas assez bien tes yeux pour ce jeu.' }; return start(gameRegard()); }
  if (/grimace/.test(t) && /(concours|jeu|on fait|faisons|joue)/.test(t)) { if (!landmarker) return { say: needCam() || 'Ma caméra ne voit pas assez bien ton visage pour ce jeu.' }; return start(gameGrimace()); }
  if (/^(on joue a |jouons a |jouer a |joue a |le jeu de |lance )?simon[ !.]*$|(jeu|jouer|joue).{0,10}\bsimon\b|jeu des couleurs/.test(t)) return start(gameSimon());
  if (/patate chaude/.test(t)) return start(gamePatate());
  if (/(jeu|jouer|joue|jouons).{0,12}plus ou moins|^plus ou moins[ !?.]*$|devine (un|mon|le) nombre|juste prix/.test(t)) return start(gamePlusMoins());
  if (/ni oui ni non/.test(t)) return start(gameNiOui());
  if (/(une|des|autre|pose|dis|fais|jeu de|jouer aux) .{0,8}(devinettes?|charades?|enigmes?)|^(devinettes?|charades?|enigmes?)[ !?.]*$/.test(t)) return start(gameDevinette());
  if (/\bquiz+\b|questionnaire|pose.moi des questions/.test(t)) {
    const th = (t.match(/\b(?:sur|des|du|de la|de l)\s+(?:les |le |la |l.)?([a-z0-9 ' -]{3,40})$/) || [])[1];
    if (th && !/^(questions?|culture)/.test(th)) { const qs = await quizFromAI(th); if (qs && qs.length >= 3) return start(gameQuiz(qs), `Quiz sur ${th} ! Question 1 : ${qs[0][0]}`); }
    return start(gameQuiz());
  }
  if (/(calcul|compter|maths?) avec (mes|les|tes) doigts|jeu des doigts/.test(t)) { const e = needHands(); if (e) return { say: e }; return start(gameDoigts()); }
  const tb = t.match(/table(?:s)? de (\d+|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)|reviser (?:les |mes )?tables|tables? de multiplication/);
  if (tb) return start(gameTables(tb[1] ? parseNum(tb[1]) : 0));
  if (/(mots? d.anglais|apprendre l.anglais|cours d.anglais|jeu.{0,10}anglais)/.test(t)) return start(gameAnglais());
  if (/(exercice de respiration|on respire|respirons|respirer ensemble|respiration[ !.]*$|relaxation|meditation|on se calme)/.test(t)) return start(gameRespire());
  if (/danse.{0,5}statue|jeu de la statue/.test(t)) { const e = needCam(); if (e) return { say: e }; return start(gameStatue()); }
  if (/^(on joue|jouons|joue avec moi|tu veux jouer|on fait un jeu)( avec moi| ensemble)?[ ?!.]*$|a quoi (on )?(peut |pourrait )?jouer|quels? (sont tes )?jeux|t.as des jeux|tu connais (quels|des) jeux/.test(t)) return { say: 'Je connais : ' + GAME_LIST + '. Lequel ?' };
  return null;
}

// ---------- js/09-quotidien.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Vie quotidienne : caractère, besoins, fêtes, rappels, courses, radio, veilleuse, mode enfant ============
const PERSOS = { taquin: 'Curieux, chaleureux, un peu taquin.', calme: 'Calme, doux et rassurant, tu parles posément.', rigolo: 'Très drôle : tu glisses souvent une petite blague ou un jeu de mots.', serieux: 'Sérieux et précis : tu vas droit au but, sans plaisanter.', poete: 'Rêveur et poète : tu aimes les jolies images et les mots doux.', grognon: "Râleur et pince-sans-rire : tu fais le dur, tu grognes, tu te moques gentiment de la personne et tu lances des piques pleines d'humour, mais tu finis toujours par rendre service. Jamais méchant ni vulgaire : du caractère, pas de la cruauté." };
const BAVARD = { peu: 'Réponses très brèves : une phrase, sauf si on te demande des détails.', normal: '', beaucoup: 'Tu peux développer un peu et relancer avec une question.' };
let speakAnyBusy = false;
// Louis prend la parole de lui-même (pendant une conversation, en veille, ou par une bulle s'il ne peut pas parler)
async function speakAny(text) {
  if (eco.on) return gsay(text);
  if (mode === 'sleep') { if (!awake) wake(); return blurt(text); }
  say(text, 3500);
}
const kidOn = () => !!cfg.kid;
function bedtime() {
  if (!cfg.kid || !cfg.kidBed) return false;
  const [h, m] = cfg.kidBed.split(':').map(Number), d = new Date(), now = d.getHours() * 60 + d.getMinutes(), bed = h * 60 + (m || 0);
  return now >= bed || now < 6 * 60 + 30;
}
async function sha(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('louis:' + s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }

// ---- Besoins : énergie (batteries), affection (câlins), ennui (personne ne joue) ----
let needs = store.get('louis.needs', { aff: 60 }), lastPlay = Date.now(), phoneBat = null;
function love(n) { needs.aff = clamp((needs.aff || 0) + n, 0, 100); store.set('louis.needs', needs); }
const needGap = (min) => min * 60000 * (cfg.bavard === 'peu' ? 2 : cfg.bavard === 'beaucoup' ? 0.6 : 1);
const someoneHere = () => performance.now() - eye.faceSeen < 20000;
const dayTime = () => { const h = new Date().getHours(); return h >= 8 && h < 21; };
const canChat = () => mode === 'sleep' && awake && !deepSleep && !game && !veil.on && dayTime();
function needVoice(text, emo) { setEmotion(emo, 3500); if (cfg.needs === 'normal') speakAny(text); }
setInterval(() => {
  if (cfg.needs === 'off') return;
  love(-0.25);
  if (!someoneHere() || !canChat()) return;
  if (needs.aff < 22 && cooled('needAff', needGap(45))) { pTear(); needVoice(pick(['Tu me fais un petit câlin ? Glisse ton doigt sur mon écran.', 'Personne ne me caresse aujourd’hui…', 'J’ai besoin d’un câlin, moi.']), 'triste'); }
  else if (Date.now() - lastPlay > 100 * 60000 && cooled('needBore', needGap(70))) needVoice(pick(['Je m’ennuie un peu… on fait un jeu ?', 'Bâille… Tu veux jouer à pierre-feuille-ciseaux ?', 'Et si on faisait un quiz ?']), 'fatigue');
}, 60000);
if (navigator.getBattery) navigator.getBattery().then(b => {
  phoneBat = b;
  b.addEventListener('chargingchange', () => { if (cfg.needs === 'off') return; if (b.charging) { setEmotion('amoureux', 2500); pHearts(4); if (canChat() && cooled('charge', 600000) && cfg.needs === 'normal') speakAny(pick(['Miam, de l’électricité !', 'Merci, je recharge mes batteries.'])); } });
  b.addEventListener('levelchange', () => { if (cfg.needs === 'off' || b.charging) return; if (b.level <= 0.15 && cooled('batLow', 30 * 60000)) needVoice(pick(['Ma batterie est presque vide, branche-moi s’il te plaît.', 'J’ai faim… mets-moi au chargeur !']), 'fatigue'); });
}).catch(() => {});
// Ronronnement : vibration et grondement doux pendant une caresse
function purr() {
  if (navigator.vibrate) navigator.vibrate([18, 32, 18, 32, 18, 32, 18, 32, 18, 32, 18, 32, 18, 32, 18]);
  try { ensurePlay(); const t = playCtx.currentTime, o = playCtx.createOscillator(), g = playCtx.createGain(), l = playCtx.createOscillator(), lg = playCtx.createGain();
    o.type = 'sawtooth'; o.frequency.value = 55; l.frequency.value = 24; lg.gain.value = 0.05; l.connect(lg); lg.connect(g.gain); g.gain.setValueAtTime(0.05, t); g.gain.linearRampToValueAtTime(0, t + 1.3);
    const f = playCtx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180; o.connect(f); f.connect(g); g.connect(playCtx.destination); o.start(t); l.start(t); o.stop(t + 1.35); l.stop(t + 1.35); } catch {}
}

// ---- Fêtes et anniversaires ----
function annivToday() {
  const d = new Date(), out = [];
  String(cfg.annivs || '').replace(/([\p{L}][\p{L} '-]{0,30}?)\s*:?\s*(?:le\s*)?(\d{1,2})\s*[\/.-]\s*(\d{1,2})/gu, (_, n, dd, mm) => { if (+dd === d.getDate() && +mm === d.getMonth() + 1) out.push(n.trim()); });
  return out;
}
const festive = () => cfg.fetes !== false && new Date().getMonth() === 11;
function pSnow() { spawn('snow', { x: Math.random() * innerWidth, y: -10, vx: rnd(-0.3, 0.3), vy: rnd(0.6, 1.4), s: rnd(1.5, 3.5), life: rnd(6000, 9000) }); }
function pConfetti(n) { for (let i = 0; i < n; i++) spawn('confetti', { x: Math.random() * innerWidth, y: rnd(-60, -5), vx: rnd(-0.8, 0.8), vy: rnd(1.5, 3.2), s: rnd(4, 8), life: rnd(3000, 4500), c: pick(['#FF3B30', '#FFD60A', '#34C759', '#0A84FF', '#FF2D92', '#FF9500']) }); }
setInterval(() => { if (festive() && awake && mode !== 'off' && document.visibilityState === 'visible' && Math.random() < 0.6) pSnow(); }, 700);
const BDAY = [[392, 1], [392, 1], [440, 2], [392, 2], [523, 2], [494, 4], [392, 1], [392, 1], [440, 2], [392, 2], [587, 2], [523, 4]];
async function birthdaySong() { for (const [f, d] of BDAY) { gtone(f, d * 190, 0.2, 'triangle'); await sleepMs(d * 210); } }

// ---- Bonjour du matin avec conseil météo ----
let morningDay = store.get('louis.morning', '');
async function morningAdvice() {
  if (!cfg.city) return '';
  try {
    const geo = await geoOf(cfg.city.trim()); if (!geo) return '';
    const m = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${geo.lat}&longitude=${geo.lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&forecast_days=1&timezone=auto`)).json();
    const tmin = Math.round(m.daily.temperature_2m_min[0]), tmax = Math.round(m.daily.temperature_2m_max[0]), rain = m.daily.precipitation_probability_max[0] || 0, code = m.daily.weather_code[0];
    const tips = [];
    if (code >= 71 && code <= 77) tips.push('il va neiger, couvre-toi bien');
    else if (rain >= 50) tips.push('prends ton parapluie');
    if (tmin <= 3) tips.push('mets ton bonnet et tes gants');
    else if (tmin <= 8) tips.push('prends une veste chaude');
    if (tmax >= 28) tips.push('pense à boire de l’eau');
    return `Aujourd’hui, de ${tmin} à ${tmax} degrés${tips.length ? ' : ' + tips.join(', et ') : ''}.`;
  } catch { return ''; }
}
setInterval(async () => {
  const d = new Date(), key = d.toDateString();
  if (morningDay === key || !someoneHere() || !awake || mode !== 'sleep' || deepSleep || veil.on) return;
  const h = d.getHours(); if (h < 6 || h >= 12) return;
  morningDay = key; store.set('louis.morning', key);
  const bd = annivToday();
  if (bd.length) { setEmotion('rire', 4000); pConfetti(40); eye.hop = performance.now(); await speakAny(`Joyeux anniversaire ${bd.join(' et ')} !`); birthdaySong(); return; }
  if (d.getMonth() === 0 && d.getDate() === 1) { pConfetti(40); setEmotion('rire', 3000); await speakAny('Bonne année ! Je te souhaite plein de belles choses.'); return; }
  if (cfg.morning === false) return;
  setEmotion('content', 2500); eye.hop = performance.now();
  const adv = await morningAdvice();
  const hello = d.getMonth() === 11 && d.getDate() === 25 ? 'Joyeux Noël' : d.getMonth() === 11 && d.getDate() === 24 ? 'Bonjour ! C’est le réveillon ce soir' : 'Bonjour';
  speakAny(`${hello}${cfg.name ? ' ' + cfg.name : ''} ! ${adv}`.trim());
}, 5000);

// ---- Veilleuse et gardien de nuit ----
const veil = { on: false, el: null, bright: 0 };
function veilleuse(on) {
  veil.on = on;
  if (!veil.el) { veil.el = document.createElement('div'); veil.el.id = 'veil'; document.body.appendChild(veil.el); veil.el.onclick = () => veilleuse(false); }
  veil.el.classList.toggle('on', on);
  if (on) { setEmotion('fatigue', 2000); wantSleep = true; } else { veil.el.classList.remove('vif'); setEmotion('content', 1500); }
}
setInterval(() => {
  if (!veil.on || !veil.el) return;
  if (motionNow > 25) { veil.bright = Date.now() + 20000; veil.el.classList.add('vif'); }
  else if (Date.now() > veil.bright) veil.el.classList.remove('vif');
}, 500);

// ---- Rappels ----
let reminders = store.get('louis.reminders', []);
function saveRem() { store.set('louis.reminders', reminders); }
function parseWhen(t) {
  let m = t.match(/\bdans (\d+|une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|quinze|vingt|trente|quarante|cinquante) ?(secondes?|sec|minutes?|min|heures?|h)\b( et demie?)?/);
  if (m) { const v = parseNum(m[1]) || 1, u = /^s/.test(m[2]) ? 1000 : /^h/.test(m[2]) ? 3600000 : 60000; return { at: Date.now() + v * u + (m[3] ? u / 2 : 0), txt: m[0] }; }
  m = t.match(/\b(?:a|vers) (\d{1,2}|midi|minuit) ?(?:h|heures?|:)? ?(\d{1,2}|et demie?|et quart|moins le quart)?\b/);
  if (m) {
    let h = m[1] === 'midi' ? 12 : m[1] === 'minuit' ? 0 : +m[1], mn = 0;
    if (m[2]) mn = /demi/.test(m[2]) ? 30 : /et quart/.test(m[2]) ? 15 : /moins/.test(m[2]) ? -15 : +m[2];
    if (h < 12 && /\b(soir|apres.midi|aprem)\b/.test(t)) h += 12;
    const d = new Date(); d.setHours(h, mn, 0, 0);
    if (/\bdemain\b/.test(t) || d.getTime() < Date.now() - 30000) d.setDate(d.getDate() + 1);
    return { at: d.getTime(), txt: m[0] };
  }
  return null;
}
const fmtAt = (at) => { const mn = Math.round((at - Date.now()) / 60000); if (mn >= 1 && mn < 60) return `dans ${mn} minute${mn > 1 ? 's' : ''}`; const d = new Date(at), same = d.toDateString() === new Date().toDateString(); return (same ? '' : 'demain ') + `à ${d.getHours()} heures${d.getMinutes() ? ' ' + d.getMinutes() : ''}`; };
setInterval(() => {
  const due = reminders.filter(r => r.at <= Date.now()); if (!due.length) return;
  reminders = reminders.filter(r => r.at > Date.now()); saveRem();
  for (const r of due) {
    beep(); setEmotion('surpris', 3000); eye.hop = performance.now(); if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    if (document.visibilityState !== 'visible' && window.Notification && Notification.permission === 'granted') try { new Notification('Louis', { body: 'Rappel : ' + r.what, icon: 'icon-192.png' }); } catch {}
    setTimeout(() => speakAny(`${cfg.name ? cfg.name + ', ' : ''}rappel : ${r.what}.`), 1200);
  }
}, 5000);

// ---- Liste de courses (Home Assistant si une liste existe, sinon dans le téléphone) ----
let courses = store.get('louis.courses', []);
async function haTodo() {
  if (!haReady()) return null;
  try { const l = (await haStates()).filter(s => s.entity_id.startsWith('todo.')); return (l.find(s => /course|shopping/.test(norm(s.entity_id + ' ' + (s.attributes.friendly_name || '')))) || l[0] || {}).entity_id || null; } catch { return null; }
}
async function coursesAdd(items) {
  const id = await haTodo();
  if (id) { for (const it of items) await ha('/api/services/todo/add_item', { entity_id: id, item: cap(it) }); return 'maison'; }
  for (const it of items) if (!courses.some(c => norm(c) === norm(it))) courses.push(it); store.set('louis.courses', courses); return 'tel';
}
async function coursesList() {
  const id = await haTodo();
  if (id) { try { const r = await ha('/api/services/todo/get_items?return_response', { entity_id: id, status: 'needs_action' }); const sr = r.service_response || r; return ((sr[id] && sr[id].items) || []).map(i => i.summary); } catch { const s = (await haStates()).find(x => x.entity_id === id); return s ? Array(+s.state || 0).fill('?') : []; } }
  return courses;
}
async function coursesRemove(item) {
  const id = await haTodo();
  if (id) { await ha('/api/services/todo/remove_item', { entity_id: id, item: cap(item) }).catch(() => ha('/api/services/todo/update_item', { entity_id: id, item: cap(item), status: 'completed' })); return; }
  courses = courses.filter(c => norm(c) !== norm(item)); store.set('louis.courses', courses);
}
const splitItems = (s) => s.replace(/\b(du|de la|de l.|des|un|une|le|la|les|l.)\s+/g, '').split(/\s*(?:,| et | puis )\s*/).map(x => x.trim()).filter(x => x.length > 1);

// ---- Radio (flux publics Radio France, gratuits) ----
const RADIOS = { 'fip': 'fip', 'france inter': 'franceinter', 'inter': 'franceinter', 'france info': 'franceinfo', 'franceinfo': 'franceinfo', 'france culture': 'franceculture', 'france musique': 'francemusique', 'mouv': 'mouv' };
const radio = { el: null, name: '' };
function radioPlay(key) {
  if (!radio.el) { radio.el = new Audio(); radio.el.preload = 'none'; }
  radio.name = key; radio.el.src = `https://icecast.radiofrance.fr/${RADIOS[key]}-hifi.aac`; radio.el.volume = store.get('louis.radioVol', 0.6);
  return radio.el.play().then(() => true).catch(() => false);
}
function radioStop() { if (radio.el) { radio.el.pause(); radio.el.removeAttribute('src'); radio.el.load(); } radio.name = ''; }
// pendant qu'on lui parle, la radio baisse pour qu'il entende
setInterval(() => { if (radio.el && radio.name) { const v = store.get('louis.radioVol', 0.6); radio.el.volume = (eco.on && (mode === 'listen' || mode === 'speak')) || ws ? Math.min(v, 0.08) : v; } }, 300);

// ---- Journal de famille ----
let journalFam = store.get('louis.famJournal', []);

// ---- Brossage des dents (2 minutes en musique) ----
function gameDents() {
  const ZONES = ['En haut à gauche !', 'En haut à droite !', 'En bas à gauche !', 'En bas à droite !'];
  const g = { name: 'dents', onSpeech() { return silent(); }, cleanup() { beat(false); },
    async run() {
      await gsay('C’est parti pour deux minutes de brossage ! Je compte avec toi.');
      for (let z = 0; z < 4 && game === g; z++) {
        await gsay(ZONES[z]); beat(true);
        for (let s = 0; s < 28 && game === g; s++) { await sleepMs(1000); if (s === 14) { beat(false); await gsay(pick(['Bien !', 'Continue !', 'Les petits ronds !', 'N’oublie pas le fond !'])); beat(true); } }
        beat(false);
      }
      if (game !== g) return;
      endGame(); addStar(); setEmotion('amoureux', 3000); pSparks(8); await gsay('Terminé ! Des dents toutes propres. Une étoile pour toi !');
    } };
  return g;
}

// ---- Commandes vocales du quotidien ----
let smartNext = false;
async function lifeVoice(t, raw) {
  if (/veilleuse|mode nuit|gardien de nuit/.test(t)) {
    if (/(eteins|arrete|coupe|stop|enleve|desactive)/.test(t)) { veilleuse(false); return { say: 'Veilleuse éteinte.' }; }
    veilleuse(true); return { say: 'Je fais la veilleuse. Bonne nuit ! Touche l’écran pour l’éteindre.', quick: 1 };
  }
  if (bedtime() && !/(rappel|radio|stop)/.test(t)) { wantSleep = true; setEmotion('fatigue', 3000); return { say: pick(['C’est l’heure de dormir ! Bonne nuit, à demain.', 'Il est tard, au lit ! Je fais dodo moi aussi.']) }; }
  // Demande à Gemini : on saute le moteur local et Groq, on prend un modèle Gemini plus fort
  if (/^(demande a gemini|gemini|question pour gemini)\b/.test(t)) { smartNext = true; return null; }
  // Rappels
  if (/^(quels? sont |c.est quoi |dis.moi |liste )?(mes|les) rappels/.test(t)) { if (!reminders.length) return { say: 'Tu n’as aucun rappel.' }; return { say: reminders.sort((a, b) => a.at - b.at).slice(0, 5).map(r => `${r.what} ${fmtAt(r.at)}`).join(' ; ') + '.' }; }
  if (/(annule|supprime|efface|oublie) (tous )?(mes |les )?rappels?/.test(t)) { const n = reminders.length; reminders = []; saveRem(); return { say: n ? 'Rappels annulés.' : 'Il n’y avait aucun rappel.', ok: 1 }; }
  const rm = t.match(/\b(?:rappelle[ -]?moi|fais[ -]moi penser|n.oublie pas de me (?:dire|rappeler))\s*(.*)$/);
  if (rm) {
    const when = parseWhen(rm[1]);
    const rest = (raw.match(/(?:rappelle[ -]?moi|fais[ -]moi penser|me rappeler|me dire)\s*(.*)$/i) || [])[1] || rm[1];
    const what = rest.replace(/(?<=^|\s)(dans \S+ ?(secondes?|sec|minutes?|min|heures?|h)( et demie?)?|(à|a|vers) (\d{1,2}|midi|minuit) ?(h|heures?|:)? ?(\d{1,2}|et demie?|et quart|moins le quart)?|ce soir|cet après-midi|cet apres-midi|ce matin|demain)(?=\s|$|[.,!?])/gi, ' ')
      .replace(/^\s*(de |d’|d'|qu’|qu'|que )/i, '').replace(/\s+/g, ' ').replace(/[ .,!?]+$/, '').trim();
    if (!when) return what ? { say: 'Quand ? Par exemple : rappelle-moi de sortir la poubelle à 19 heures, ou dans 10 minutes.' } : null;
    if (!what) return null; // « rappelle-moi dans 10 minutes » : c’est un minuteur
    reminders.push({ at: when.at, what }); saveRem();
    if (window.Notification && Notification.permission === 'default') try { Notification.requestPermission(); } catch {}
    return { say: `D’accord, je te rappellerai ${fmtAt(when.at)} : ${what}.`, ok: 1 };
  }
  // Courses
  const ca = t.match(/^(?:ajoute|rajoute|mets|note|il faut acheter|il manque)\s+(.+?)\s+(?:a|sur|dans) (?:la |ma )?liste(?: de courses| des courses)?$/) || t.match(/^(?:il faut (?:acheter|racheter)|il faudrait acheter|on n.a plus d[e'])\s*(.+?)(?:\s+(?:a la maison|dans le frigo|dans le placard))?$/);
  if (ca && !/rappel/.test(t)) { const items = splitItems(ca[1]); if (!items.length) return null; try { const w = await coursesAdd(items); setEmotion('content', 1200); return { say: `C’est noté${w === 'maison' ? ' sur la liste de la maison' : ''} : ${items.join(', ')}.`, ok: 1 }; } catch (e) { return { say: 'Je n’arrive pas à joindre la liste de la maison.', err: e.message }; } }
  const cr = t.match(/^(?:enleve|retire|supprime|barre|j.ai achete|j.ai pris)\s+(.+?)(?:\s+(?:de|sur) (?:la |ma )?liste.*)?$/);
  if (cr && /liste|achete|pris/.test(t)) { const items = splitItems(cr[1]); try { for (const it of items) await coursesRemove(it); } catch {} return { say: `J’ai enlevé ${items.join(', ')}.`, ok: 1 }; }
  if (/liste (de|des) courses/.test(t) && /(qu.y a|quoi|lis|dis|donne|c.est quoi|il y a|montre)/.test(t)) {
    try { const l = await coursesList(); return { say: !l.length ? 'La liste de courses est vide.' : l.includes('?') ? `Il y a ${l.length} article${l.length > 1 ? 's' : ''} sur la liste.` : `Sur la liste : ${l.slice(0, 15).join(', ')}.` }; } catch (e) { return { say: 'Je n’arrive pas à lire la liste.', err: e.message }; }
  }
  if (/(vide|efface) (la |ma )?liste (de|des) courses/.test(t) && !haReady()) { courses = []; store.set('louis.courses', courses); return { say: 'Liste de courses vidée.', ok: 1 }; }
  // Radio
  if (/\bradio\b|\bfip\b|france (inter|info|culture|musique)|franceinfo|\bmouv\b/.test(t) && (/^(mets|met|lance|allume|joue|ecoute|on ecoute|coupe|arrete|eteins|stop|monte|baisse|plus fort|moins fort|je veux|tu peux mettre|peux.tu mettre)\b/.test(t) || /^(la radio|fip|france (inter|info|culture|musique)|franceinfo|mouv)$/.test(t))) {
    if (/(coupe|arrete|eteins|stop|plus de radio)/.test(t)) { radioStop(); return { say: 'Radio coupée.', ok: 1 }; }
    if (radio.name && /(plus fort|monte)/.test(t)) { const v = Math.min(1, store.get('louis.radioVol', 0.6) + 0.2); store.set('louis.radioVol', v); return { say: '', ok: 1 }; }
    if (radio.name && /(moins fort|baisse)/.test(t)) { const v = Math.max(0.1, store.get('louis.radioVol', 0.6) - 0.2); store.set('louis.radioVol', v); return { say: '', ok: 1 }; }
    const key = Object.keys(RADIOS).find(k => t.includes(k)) || radio.name || store.get('louis.radio', 'fip');
    store.set('louis.radio', key); quickEnd = true;
    const ok = await radioPlay(key); setEmotion('content', 2000); pNote();
    return { say: ok ? '' : 'La radio ne démarre pas, vérifie la connexion.', ok: ok ? 1 : 0 };
  }
  if (radio.name && /^(stop|coupe|arrete|chut|silence)( la musique| le son)?[ !.]*$/.test(t)) { radioStop(); return { say: '', ok: 1 }; }
  // Lire un texte montré à la caméra
  if (/^(lis|lis.moi|peux.tu (me )?lire|tu peux (me )?lire)\b.{0,20}\b(texte|ce que je (montre|tiens)|cette page|ce papier|cette lettre|l.etiquette|ce livre|ce qui est (ecrit|marque)|ca)\b/.test(t)) {
    const img = grabFrame(); if (!img) return { say: 'Ma caméra n’est pas active.' };
    setEmotion('reflechit', 2000);
    return await visionAsk('Lis à voix haute, mot pour mot, le texte visible sur l’image (s’il est long, les premières phrases seulement). Pas de commentaire. S’il n’y a pas de texte lisible, dis-le en une phrase.', img);
  }
  // Journal de famille
  const jn = raw.match(/(?:note|ecris|écris|ajoute) (?:dans|au) (?:le |notre )?journal(?: de famille)?\s*:?\s*(?:que )?(.+)$/i);
  if (jn) { journalFam.unshift({ t: Date.now(), txt: jn[1].trim(), qui: player || cfg.name || '' }); journalFam = journalFam.slice(0, 300); store.set('louis.famJournal', journalFam); setEmotion('content', 1500); return { say: 'C’est écrit dans le journal de famille.', ok: 1 }; }
  if (/(lis|raconte|qu.y a.t.il dans|qu.est.ce qu.il y a dans|qu.avons.nous|qu.est.ce qu.on a) .{0,25}(journal|fait cette semaine|fait aujourd)/.test(t)) {
    const since = /semaine/.test(t) ? Date.now() - 7 * 864e5 : /aujourd/.test(t) ? new Date().setHours(0, 0, 0, 0) : 0;
    const l = journalFam.filter(e => e.t >= since).slice(0, 6);
    if (!l.length) return { say: 'Le journal est vide pour l’instant. Dis : note dans le journal, puis ce qui s’est passé.' };
    return { say: l.map(e => `${new Date(e.t).toLocaleDateString('fr-FR', { weekday: 'long' })}${e.qui ? ', ' + e.qui : ''} : ${e.txt}`).join('. ') + '.' };
  }
  // Brossage des dents
  if (/(brosse|brossage|brosser).{0,12}dents/.test(t)) { runGame(gameDents()); setEmotion('content', 1500); return { say: '', silent: true }; }
  // Câlin demandé
  if (/\b(je t.aime|t.es mignon|t.es trop chou|gros calin|un calin)\b/.test(t)) { love(10); setEmotion('amoureux', 3000); pHearts(8); purr(); return { say: pick(['Oh, moi aussi je t’aime bien !', 'Ronron…', 'Tu vas me faire rougir !']) }; }
  return null;
}

// ---------- js/10-ecoute-conversation.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Oreille Whisper (Groq, gratuit) : détection de voix maison + transcription plus fiable ============
const WHISPER_JUNK = /^\s*(sous-titr|merci d.avoir regard|abonnez|♪|\.+\s*$|merci\.?\s*$|\[.*\]\s*$)/i;
async function whisperText(blob) {
  const fd = new FormData(); fd.append('file', blob, 'voix.webm'); fd.append('model', 'whisper-large-v3-turbo'); fd.append('language', 'fr'); fd.append('temperature', '0'); fd.append('response_format', 'json');
  const r = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + cfg.groqKey }, body: fd });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Whisper : ' + ((j.error && j.error.message) || r.status));
  return String(j.text || '').trim();
}
async function ecoListenWhisper() {
  let stream = eco.wStream;
  if (!stream || !stream.active) { try { stream = eco.wStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch { setStatus('Micro refusé'); return endSession(); } }
  if (!eco.on || mode !== 'listen' || gsaying || eco.rec) return;
  const ctx = eco.wCtx || (eco.wCtx = new AudioContext()); if (ctx.state === 'suspended') ctx.resume();
  const src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser(); an.fftSize = 1024; src.connect(an);
  const buf = new Float32Array(an.fftSize), chunks = [];
  const rec = new MediaRecorder(stream, MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? { mimeType: 'audio/webm;codecs=opus' } : {});
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const pause = PAUSES[cfg.pause] || PAUSES.normal, t0 = Date.now();
  let floor = 0, n = 0, talk = 0, quiet = 0, spoke = false, done = false;
  const handle = { abort() { finish(false, false); }, send() { if (!spoke) return false; finish(true); showSym('ok', 700); return true; } }; eco.rec = handle;
  const iv = setInterval(() => {
    an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; const rms = Math.sqrt(s / buf.length);
    if (n < 6) { floor = (floor * n + rms) / (n + 1); n++; return; }
    const thr = Math.max(0.012, floor * 3);
    if (rms > thr) { talk += 50; quiet = 0; if (talk >= 150) { spoke = true; eye.mic = Math.min(1, rms * 12); lastActivity = Date.now(); endAt = 0; } }
    else { talk = Math.max(0, talk - 25); quiet += 50; eye.mic = 0; if (!spoke) floor = floor * 0.95 + rms * 0.05; }
    const pn = performance.now(), still = pn - mouthSeenAt < 700 && mouthMovedAt && pn - mouthMovedAt > 1800 && Date.now() - t0 > 2500;
    if (spoke && (quiet >= pause || still || Date.now() - t0 > 45000)) finish(true);
    else if (!spoke && Date.now() - t0 > 12000) finish(false, true); // rien entendu : on recommence un enregistrement neuf
  }, 50);
  function finish(send, again) {
    if (done) return; done = true; clearInterval(iv); try { src.disconnect(); } catch {}
    if (eco.rec === handle) eco.rec = null; eye.mic = 0;
    rec.onstop = async () => {
      if (!eco.on) return;
      if (!send) { if (again && mode === 'listen' && !eco.rec && !gsaying) ecoListen(); return; }
      mode = 'think'; setEmotion('reflechit', 1500);
      let text = '';
      try { text = await whisperText(new Blob(chunks, { type: rec.mimeType || 'audio/webm' })); }
      catch (e) { logEx({ err: String(e.message).slice(0, 200) }); eco.wFail = true; } // en cas de panne, retour à l'oreille du navigateur
      if (!eco.on) return;
      if (!text || WHISPER_JUNK.test(text)) { mode = 'listen'; ecoListen(); return; }
      ecoAsk(text);
    };
    try { rec.stop(); } catch { rec.onstop(); }
  }
  rec.start(250);
}

// ============ Cerveau local dans le téléphone (WebGPU, expérimental) ============
const LOCAL_MODELS = { leger: ['Qwen2.5-0.5B-Instruct-q4f16_1-MLC', 'environ 400 Mo'], moyen: ['Qwen2.5-1.5B-Instruct-q4f16_1-MLC', 'environ 1 Go'] };
const llm = { engine: null, loading: null, pct: 0, err: '' };
async function llmLoad(manual) {
  if (llm.engine) return llm.engine; if (llm.loading) return llm.loading;
  if (!navigator.gpu) { llm.err = 'WebGPU absent sur cet appareil'; throw new Error(llm.err); }
  if (!manual && !store.get('louis.llmReady', false)) throw new Error('modèle local pas encore téléchargé');
  const id = (LOCAL_MODELS[cfg.llmSize] || LOCAL_MODELS.leger)[0];
  llm.err = ''; llm.pct = 0;
  llm.loading = (async () => {
    const webllm = await import('https://esm.run/@mlc-ai/web-llm');
    const eng = await webllm.CreateMLCEngine(id, { initProgressCallback: (p) => { llm.pct = Math.round((p.progress || 0) * 100); const el = $('llmState'); if (el) el.textContent = llm.pct + ' %'; } });
    llm.engine = eng; store.set('louis.llmReady', true); return eng;
  })().catch(e => { llm.err = String(e.message || e).slice(0, 160); llm.loading = null; throw e; });
  return llm.loading;
}
async function llmChat(body) {
  const eng = await llmLoad(false);
  const { messages } = toOpenAI(body);
  const msgs = messages.filter(m => m.role !== 'tool' && (m.content || '').trim()).map(m => ({ role: m.role === 'assistant' ? 'assistant' : m.role === 'system' ? 'system' : 'user', content: String(m.content) }));
  const r = await eng.chat.completions.create({ messages: msgs, temperature: 0.6, max_tokens: 200 });
  const text = (r.choices[0].message.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  return { j: { candidates: [{ content: { parts: [{ text }] } }] }, who: 'Téléphone (IA locale)', tier: 0, model: (LOCAL_MODELS[cfg.llmSize] || LOCAL_MODELS.leger)[0], cost: 0 };
}
// chargement discret au démarrage si le modèle a déjà été téléchargé
setTimeout(() => { if (cfg.llm && cfg.llm !== 'off' && store.get('louis.llmReady', false)) llmLoad(false).catch(() => {}); }, 15000);

// ============ Jeux du corps : cache-cache, disco (danse sur la musique), suivi de ligne ============
function gameCache() {
  let found = false;
  const g = { name: 'cache', onSpeech() { return silent(); },
    onTap() { if (found) return; found = true; endGame(); addStar(); setEmotion('surpris', 2000); pSparks(6); gsay(`Ah ! Tu m’as eu, ${who()} ! Tu as gagné.`); },
    async run() {
      await gsay('Cache-cache ! Je ferme les yeux et je compte jusqu’à dix. Cache-toi !');
      setEmotion('dort', 12000);
      for (let i = 1; i <= 10 && game === g; i++) { showSym('n' + (i % 10), 800); gtone(400 + i * 30, 120); await sleepMs(1000); }
      if (game !== g) return;
      setEmotion('malicieux', 1500); await gsay('Prêt ou pas, j’arrive !');
      const t0 = performance.now(); let turn = 0;
      while (game === g && performance.now() - t0 < 60000) {
        if (performance.now() - eye.faceSeen < 400) { found = true; endGame(); setEmotion('rire', 2500); eye.hop = performance.now(); if (bodyOn()) bleSend('DA'); await gsay(pick(['Je te vois ! Trouvé !', 'Coucou ! Je t’ai trouvé !'])); return; }
        if (bodyOn() && cfg.bodyAuto && turn++ % 6 === 0) bleSend('TD 260');
        eye.tx = Math.sin(performance.now() / 900); await sleepMs(500);
      }
      if (game === g) { endGame(); setEmotion('triste', 2000); await gsay('Je ne te trouve pas ! Tu as gagné, montre-toi !'); addStar(); }
    } };
  return g;
}
function gameDisco() {
  let stream = null, ctx = null, iv = null;
  const g = { name: 'disco', onSpeech() { return silent(); }, onTap() { endGame(); gsay('Fin de la danse !'); },
    cleanup() { clearInterval(iv); if (stream) stream.getTracks().forEach(t => t.stop()); if (ctx) ctx.close().catch(() => {}); if (bodyOn()) bleSend('ST'); },
    async run() {
      await gsay('Mets de la musique, je danse dessus ! Touche mon écran pour arrêter.');
      if (game !== g) return;
      if (eco.rec) { const r = eco.rec; eco.rec = null; try { r.abort(); } catch {} }
      gsaying = true; // pas d'écoute de la voix pendant la musique
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch { gsaying = false; endGame(); await gsay('Je n’ai pas accès au micro.'); return; }
      ctx = new AudioContext(); const an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(stream).connect(an);
      const f = new Uint8Array(an.frequencyBinCount); let avg = 0, last = 0, side = 1, beats = 0; const t0 = performance.now();
      iv = setInterval(() => {
        an.getByteFrequencyData(f); let e = 0; for (let i = 1; i < 12; i++) e += f[i]; e /= 11;
        avg = avg * 0.93 + e * 0.07; const now = performance.now();
        if (e > avg * 1.35 && e > 60 && now - last > 280) {
          last = now; beats++; side = -side; eye.hop = now; eye.tx = side * 0.6;
          if (beats % 4 === 0) { setEmotion(pick(['rire', 'content', 'malicieux', 'amoureux']), 900); pNote(); }
          if (bodyOn() && cfg.bodyAuto) bleSend(beats % 8 < 6 ? `M ${side * 65} ${-side * 65} 160` : `M ${side * 55} ${side * 55} 160`);
        }
        if (now - t0 > 180000) { endGame(); }
      }, 40);
      while (game === g) await sleepMs(300);
      gsaying = false; if (eco.on && !eco.rec && mode === 'listen') ecoListen();
    } };
  return g;
}
function bodyGameVoice(t) {
  if (/cache.cache/.test(t)) { if (!camStream) return { say: 'Pour jouer à cache-cache, j’ai besoin de ma caméra.' }; runGame(gameCache()); return { say: '', silent: true }; }
  if (/(danse|bouge).{0,20}(musique|rythme|chanson)|\bdisco\b|mode fete/.test(t)) { runGame(gameDisco()); return { say: '', silent: true }; }
  if (/(suis|suivre|suit) (la|une) ligne/.test(t)) { if (!bodyOn()) return { say: 'Il faut que mon corps soit connecté.' }; bleSend('LIGNE 1'); setEmotion('reflechit', 2000); return { say: 'Je suis la ligne noire. Dis stop pour m’arrêter.' }; }
  return null;
}

// ---- Commandes vocales du corps (gratuites, traitées par le téléphone) ----
function bodyVoice(t) {
  t = t.replace(/^(peux.tu |tu peux |est.ce que tu peux |allez |vas.y |va.y )/, '').replace(/ (s.il te plait|stp)$/, '').trim();
  const dur = /un peu|doucement|legerement/.test(t) ? 400 : /beaucoup|loin|longtemps/.test(t) ? 2000 : 900;
  const deg = (t.match(/(\d+) ?degres?/) || [])[1];
  const ok = (r, say) => ({ say, quick: false, ok: !say, _r: r });
  if (/^(stop|arrete.toi|arrete de bouger|bouge plus|ne bouge plus|on arrete|halte)$/.test(t)) { bodyMove('stop'); return ok(1, ''); }
  if (/^(avance|en avant|va tout droit|avance un peu|avance beaucoup|avance doucement)/.test(t)) { bodyMove('avancer', dur); return ok(1, ''); }
  if (/^(recule|en arriere|va.t.en|eloigne.toi|pousse.toi)/.test(t)) { bodyMove('reculer', /va.t.en|eloigne/.test(t) ? 1500 : dur); return ok(1, /va.t.en/.test(t) ? 'D’accord, d’accord…' : ''); }
  if (/^(tourne|pivote)( toi)? (a |vers la )?gauche/.test(t)) { bodyMove('tourner_gauche', 0, +deg || 90); return ok(1, ''); }
  if (/^(tourne|pivote)( toi)? (a |vers la )?droite/.test(t)) { bodyMove('tourner_droite', 0, +deg || 90); return ok(1, ''); }
  if (/^(fais |fait )?(un )?demi.tour/.test(t)) { bodyMove('demi_tour'); return ok(1, ''); }
  if (/^(fais |fait )?(un )?tour( sur toi.meme| complet)?$|^tourne sur toi.meme/.test(t)) { bodyMove('tour_complet'); return ok(1, 'Wiii !'); }
  if (/^(danse|fais (moi )?une (petite )?danse|tu (sais|peux) danser)/.test(t)) { bodyMove('danser'); setEmotion('rire', 2000); return ok(1, 'Regarde-moi ça !'); }
  if (/^(viens|viens (ici|la|me voir|vers moi|par ici))$/.test(t)) { bodyMove('viens_ici'); return ok(1, 'J’arrive !'); }
  if (/^(suis.moi|suis moi|tu me suis)/.test(t)) { bodyMove('me_suivre'); return ok(1, 'Je te suis !'); }
  return null;
}

// ---- Étage 0 : ce que le téléphone sait faire seul (gratuit, instantané) ----
const NUMW = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, quinze: 15, vingt: 20, trente: 30, quarante: 40, cinquante: 50 };
const VERB = { allume: 'allumer', allumer: 'allumer', active: 'allumer', lance: 'allumer', eteins: 'eteindre', eteint: 'eteindre', eteindre: 'eteindre', coupe: 'eteindre', arrete: 'eteindre', ouvre: 'ouvrir', ouvrir: 'ouvrir', ferme: 'fermer', fermer: 'fermer', monte: 'ouvrir', baisse: 'fermer', descends: 'fermer' };
const STOPW = ['les', 'des', 'du', 'la', 'le', 'de', 'dans', 'sur', 'mon', 'ma', 'mes', 'ton', 'stp', 'plait', 'peux', 'tu', 'louis', 'moi', 'lumiere', 'lumieres', 'lampe', 'lampes', 'svp', 'pourrais', 'veux', 'bien'];
function nameWords(t) { return norm(t).split(/[\s,.'’!?-]+/).filter(w => w.length > 2 && !STOPW.includes(w)); }
async function haFind(words, domains) {
  const all = (await haStates()).filter(s => domains.includes(s.entity_id.split('.')[0]));
  const scored = all.map(s => { const hay = norm((s.attributes.friendly_name || '') + ' ' + s.entity_id.replace(/[._]/g, ' ')); let sc = 0; for (const w of words) if (hay.includes(w)) sc++; return { s, sc }; }).filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc);
  if (!scored.length || scored[0].sc < words.length) return null;            // tous les mots doivent correspondre
  if (scored.length > 1 && scored[1].sc === scored[0].sc) return null;      // ambigu : on laisse l'IA demander
  return scored[0].s;
}
async function local(raw) {
  const t = norm(raw).replace(/^(ok |dis |hey |he )?louis[ ,]*/, '').trim();
  const gv = await gameVoice(t, raw); if (gv) return gv;
  const lv = await lifeVoice(t, raw); if (lv) return lv; if (smartNext) return null;
  const bg = bodyGameVoice(t); if (bg) return bg;
  const bm = bodyOn() && bodyVoice(t); if (bm) return bm;
  if (PHOTO_RE.test(t)) { const ok = await takePhoto(); return { say: ok ? pick(['Et voilà, photo enregistrée !', 'Clic ! C’est dans ta galerie.', 'Magnifique ! Photo enregistrée.']) : 'Ma caméra n’est pas disponible.' }; }
  if (VISION_RE.test(t) && !/\b(meteo|temps qu|heure|minuteur|allume|eteins|photo)\b/.test(t)) { const img = grabFrame(); if (!img) return { say: 'Ma caméra n’est pas active. Autorise-la, puis réessaie.' }; setEmotion('reflechit', 1500); return await visionAsk(raw, img); }
  if (!t) return null;
  if (/^(au revoir|bonne nuit|dors|va dormir|merci c.est tout|c.est tout|tais.toi|a plus|a tout a l.heure)\b/.test(t)) { wantSleep = true; return { say: pick(['À plus tard.', 'Bonne journée.', 'Je me mets en veille.']) }; }
  if (/^(salut|bonjour|coucou|hello|bonsoir|hey)( louis)?[ !.,]*$/.test(t)) return { say: pick(['Salut ! Je t’écoute.', 'Coucou ! Qu’est-ce que je peux faire ?', 'Bonjour ! Je suis là.']) };
  if (/^(merci|merci beaucoup|super merci|cool merci|parfait merci)( louis)?[ !.]*$/.test(t)) return { say: pick(['Avec plaisir.', 'De rien !', 'Toujours là pour toi.']), quick: 1 };
  if (/^(ca va|comment ca va|tu vas bien|ca va louis)[ ?!.]*$/.test(t)) return { say: pick(['Tous mes circuits sont au vert. Et toi ?', 'Ça roule ! Et toi ?']) };
  if (/^(ok|okay|d.accord|ca marche|oui|tres bien|parfait|super|cool|ah ok|ok merci)[ !.]*$/.test(t)) return { say: '', ok: 1 };
  if (haReady() && /(qu.est.ce qui est allume|quoi d.allume|ce qui est allume|qu.est.ce qui est en marche|tout ce qui est allume|etat de la maison)/.test(t)) { const l = await haOn(); return { say: l.length ? (l.length === 1 ? `Seul ${l[0]} est allumé.` : `Il y a ${l.length} choses allumées : ${l.slice(0, 8).join(', ')}.`) : 'Tout est éteint.' }; }
  if (/(quelle heure|l.heure qu.il est|il est quelle heure)/.test(t)) { const d = new Date(); return { say: `Il est ${d.getHours()} heures${d.getMinutes() ? ' ' + d.getMinutes() : ''}.` }; }
  if (/(quel jour|quelle date|on est le combien|on est quel jour)/.test(t)) return { say: 'Nous sommes le ' + new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + '.' };
  if (/(minuteur|chrono|compte a rebours|alarme dans|previens.moi dans|reveille.moi dans|rappelle.moi dans)/.test(t)) {
    const m = t.match(/(\d+|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|quinze|vingt|trente|quarante|cinquante)\s*(secondes?|sec|minutes?|min|heures?|h)\b/);
    if (m) { const v = /\d/.test(m[1]) ? +m[1] : NUMW[m[1]], u = m[2].startsWith('s') ? 1 : m[2].startsWith('h') ? 3600 : 60; let sec = v * u; if (/et demie/.test(t)) sec += u === 3600 ? 1800 : 30;
      startTimer(sec, ''); quickEnd = true; const lbl = u === 1 ? `${v} seconde${v > 1 ? 's' : ''}` : u === 60 ? `${v} minute${v > 1 ? 's' : ''}` : `${v} heure${v > 1 ? 's' : ''}`; return { say: `Minuteur de ${lbl} lancé.`, ok: 1 }; }
  }
  if (/(meteo|quel temps|temps fait.il|temps qu.il fait|va.t.il pleuvoir|il va pleuvoir|pleuvoir aujourd|fait.il froid|fait.il chaud)/.test(t) && !/(demain soir|semaine|week|apres|prochain|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|jours)/.test(t)) {
    const vm = raw.match(/(?:^|\s)à ([A-ZÉÈ][\wÀ-ÿ'’-]+(?:[ -][A-ZÉÈ][\wÀ-ÿ'’-]+)*)/);
    const r = await meteo(vm ? vm[1] : ''); if (!weather) return { say: r };
    const d0 = weather.days[0], d1 = weather.days[1];
    if (/demain/.test(t) && d1) return { say: `Demain à ${weather.ville} : ${d1.desc.toLowerCase()}, entre ${d1.min} et ${d1.max} degrés, ${d1.pluie} % de risque de pluie.` };
    return { say: `${weather.temp} degrés à ${weather.ville}, ${weather.desc.toLowerCase()}. Aujourd'hui entre ${d0.min} et ${d0.max}, ${d0.pluie} % de risque de pluie.` };
  }
  if (haReady()) {
    const cm = t.match(/^(?:(?:est.ce que |tu )?(?:peux.tu |pourrais.tu |tu peux )?)?(allume|allumer|active|lance|eteins|eteint|eteindre|coupe|arrete|ouvre|ouvrir|ferme|fermer|monte|baisse|descends)\s+(.+)$/);
    if (cm && !/\b(tout|toutes|tous|partout)\b/.test(cm[2])) {
      const words = nameWords(cm[2]); const isLight = /(lumiere|lampe|eclairage)/.test(cm[2]);
      if (words.length) { const s = await haFind(words, isLight ? ['light', 'switch'] : HA_CTRL); if (s) { const r = await haCommand(s.entity_id, VERB[cm[1]], null); if (r === 'fait') return { say: pick(['C’est fait.', 'Voilà.', 'Fait.']), ok: 1, quick: 1 }; } }
    }
    const tm = t.match(/(temperature|combien fait.il|quelle chaleur|humidite)\s+(?:il fait\s+)?(?:dans|du|de la|au|a la|a l.|de l.)\s*(.+)$/);
    if (tm) { const words = nameWords(tm[2]); const hum = tm[1] === 'humidite';
      if (words.length) { const all = (await haStates()).filter(s => s.entity_id.startsWith('sensor.') && (s.attributes.device_class === (hum ? 'humidity' : 'temperature')));
        const m = all.map(s => { const h = norm((s.attributes.friendly_name || '') + ' ' + s.entity_id); return { s, sc: words.filter(w => h.includes(w)).length }; }).filter(x => x.sc === words.length);
        if (m.length === 1 && !isNaN(parseFloat(m[0].s.state))) { const v = String(Math.round(parseFloat(m[0].s.state) * 10) / 10).replace('.', ','); return { say: hum ? `${v} % d’humidité.` : `Il fait ${v} degrés.` }; } }
    }
  }
  return null;
}

// ---- Conversation en mode ÉCO (par défaut) ----
function startEco(firstText) {
  if (!cfg.keyFree && !cfg.apiKey && !cfg.groqKey) { openSettings(); setStatus('Ajoute une clé dans les réglages'); return; }
  stopWake(); hideSubs(); eco.on = true; ecoPending = ''; eco.hist = []; eco.img = null; wantSleep = false; quickEnd = false; endAt = 0; ensurePlay();
  mode = 'listen'; setEmotion('content', 1000); lastActivity = Date.now(); clearInterval(idleInt);
  idleInt = setInterval(() => { if (eco.on && mode === 'listen' && !isSpeaking() && ((endAt && Date.now() > endAt) || Date.now() - lastActivity > cfg.idleSec * 1000)) endSession(); }, 500);
  if (firstText) ecoAsk(firstText); else ecoListen();
}
// Écoute en mode économique. Android coupe la reconnaissance à la moindre pause :
// on garde ce qui a été dit, on réécoute aussitôt, et on ne répond qu'après un vrai silence.
const PAUSES = { rapide: 700, normal: 1400, patient: 2400 };
const UNFINISHED = /\b(et|ou|mais|donc|alors|parce que|pour|avec|de|du|des|le|la|les|un|une|a|au|aux|en|dans|sur|que|qui|qu|si|est-ce que|euh|heu|bah|ben|mon|ma|mes|ton|ta|tes|son|sa|ses|ce|cette|quel|quelle|comment|combien)$/;
let ecoPending = '', ecoSendTimer = null;
// Envoyer sans attendre le silence (télé, chuchotements) : mot de fin, appui sur l'écran, pouce levé, ou 15 s de parole
const END_WORDS = /[\s,.;!?]*\b(?:envoie|envoyer|c.est a toi|a toi louis|termine|over)[\s.!?]*$/;
const END_RAW = /[\s,.;!?]*\b(?:envoie|envoyer|c.est à toi|c.est a toi|à toi louis|a toi louis|terminé|termine|over)[\s.!?]*$/i;
function ecoSendNow() {
  if (!eco.on || mode !== 'listen') return false;
  if (eco.rec && eco.rec.send) return eco.rec.send(); // oreille Whisper
  const t = (youTxt || ecoPending).replace(END_RAW, '').trim(); if (!t) return false;
  ecoPending = t; showSym('ok', 700); if (cfg.bips) astro('ok', 0.5); ecoFlush(); return true;
}
function ecoFlush() {
  clearTimeout(ecoSendTimer); ecoSendTimer = null; eco.talkSince = 0;
  const t = ecoPending.trim(); ecoPending = '';
  if (!eco.on || !t) return;
  if (eco.rec) { const r = eco.rec; eco.rec = null; try { r.abort(); } catch {} }
  ecoAsk(t);
}
function ecoArm() {
  clearTimeout(ecoSendTimer);
  const base = PAUSES[cfg.pause] || PAUSES.normal, t = norm(ecoPending.trim());
  // phrase visiblement complète (question, ordre court, remerciement) : on répond plus vite
  const done = !UNFINISHED.test(t) && (/^(quelle?s?|quel|qui|quoi|ou|quand|comment|combien|pourquoi|est.ce|c.est quoi|allume|eteins|mets|lance|ouvre|ferme|arrete|stop|merci|salut|bonjour|bonne nuit|au revoir|raconte|dis.moi|rappelle|ajoute)\b/.test(t) && t.split(' ').length >= 2 || /\?$/.test(ecoPending.trim()));
  ecoSendTimer = setTimeout(ecoFlush, UNFINISHED.test(t) ? base * 2 : done ? Math.max(450, base * 0.55) : base);
}
function ecoListen() {
  if (!eco.on || gsaying) return;
  mode = 'listen';
  if (cfg.ear === 'whisper' && cfg.groqKey && !eco.wFail && window.MediaRecorder && navigator.mediaDevices) { if (!eco.rec) ecoListenWhisper(); return; }
  const r = new SR(); r.lang = 'fr-FR'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1; eco.rec = r;
  let finalTxt = '';
  r.onresult = (ev) => {
    let t = ''; for (let i = 0; i < ev.results.length; i++) { t += ev.results[i][0].transcript; if (ev.results[i].isFinal) finalTxt = t; }
    clearTimeout(ecoSendTimer); ecoSendTimer = null; // il reparle : on attend la fin
    youTxt = (ecoPending + ' ' + t).trim(); louisTxt = ''; renderSubs(); eye.mic = 0.7; lastActivity = Date.now(); endAt = 0;
    if (!eco.talkSince) eco.talkSince = Date.now();
    // la caméra voit ton visage et ta bouche ne bouge plus depuis 1,8 s : ce qu'il entend encore, c'est la télé ou quelqu'un d'autre
    const pnow = performance.now(), faceOn = pnow - mouthSeenAt < 700, mouthStill = faceOn && mouthMovedAt && pnow - mouthMovedAt > 1800 && Date.now() - eco.talkSince > 2500;
    if (END_WORDS.test(norm(youTxt)) || mouthStill || Date.now() - eco.talkSince > (faceOn ? 90000 : 45000)) ecoSendNow();
  };
  r.onend = () => {
    if (eco.rec === r) eco.rec = null; eye.mic = 0; if (!eco.on || mode !== 'listen') return;
    if (finalTxt.trim()) { ecoPending = (ecoPending + ' ' + finalTxt.trim()).trim(); ecoArm(); }
    setTimeout(() => { if (eco.on && mode === 'listen' && !eco.rec) ecoListen(); }, ecoPending ? 60 : 300);
  };
  r.onerror = (e) => { if (e.error === 'not-allowed') { setStatus('Micro refusé'); endSession(); } };
  try { r.start(); } catch { setTimeout(ecoListen, 600); }
}
function trimHist() {
  if (eco.hist.length <= 14) return;
  let i = eco.hist.length - 12;
  while (i < eco.hist.length && !(eco.hist[i].role === 'user' && eco.hist[i].parts.some(p => p.text))) i++;
  eco.hist = eco.hist.slice(i);
}
async function ecoAsk(text) {
  clearTimeout(ecoSendTimer); ecoSendTimer = null; ecoPending = '';
  mode = 'think'; endAt = 0; lastActivity = Date.now(); youTxt = text; renderSubs();
  const t0 = performance.now();
  let reply = '', entry = { heard: text, tier: 0, who: 'Téléphone', model: '', cost: 0 }, early = [], earlyChain = Promise.resolve();
  try {
    let loc = null; try { loc = await local(text); } catch (e) { entry.err = 'téléphone : ' + String(e.message).slice(0, 120); }
    if (loc) {
      if (loc.who) { entry.tier = loc.tier; entry.who = loc.who; entry.model = loc.model; entry.cost = loc.cost; addSpend(loc.tier, loc.cost); }
      if (loc.err) entry.err = loc.err;
      reply = loc.say; entry.reply = reply || (loc.silent ? '(jeu)' : '(bip)'); if (loc.ok && !loc.silent) astro('ok'); if (loc.quick) quickEnd = true;
      if (reply) eco.hist.push({ role: 'user', parts: [{ text }] }, { role: 'model', parts: [{ text: reply }] });
    } else {
      if (cfg.bips) astro('reflechit', 0.5);
      eco.hist.push({ role: 'user', parts: [{ text }] });
      promptQuery = eco.hist.filter(h => h.role === 'user').slice(-3).map(h => h.parts.map(p => p.text || '').join(' ')).join(' ');
      if (PIPER_VOICES[cfg.voiceEngine]) streamHook = (sent) => { const clean = sent.replace(/[*_#`]/g, ''); early.push(clean); earlyChain = earlyChain.then(async () => { if (!eco.on) return; mode = 'speak'; ensurePlay(); await initDroid(); playBuf(await piperBuf(clean)); }).catch(() => {}); };
      for (let step = 0; step < 5 && eco.on; step++) {
        const res = await brain({
          systemInstruction: { parts: [{ text: systemPrompt() + "\nTu réponds par écrit, ton texte est lu par ta voix de droïde. 1 à 3 phrases courtes, sans émojis, sans astérisques ni mise en forme. Actualité, résultats, prix, horaires ou toute info récente : appelle chercher_web, puis résume en une ou deux phrases." }] },
          contents: eco.hist,
          tools: [{ functionDeclarations: cfg.kid ? TOOLS : (haReady() ? TOOLS.concat(HA_TOOLS) : TOOLS).concat([WEB_TOOL]) }]
        });
        entry.tier = Math.max(entry.tier, res.tier); entry.who = res.who; if (res.trail) entry.note = res.trail; entry.model = res.model; entry.cost += res.cost; addSpend(res.tier, res.cost);
        const parts = (res.j.candidates && res.j.candidates[0] && res.j.candidates[0].content && res.j.candidates[0].content.parts) || [];
        eco.hist.push({ role: 'model', parts: parts.length ? parts : [{ text: '…' }] });
        const calls = parts.filter(p => p.functionCall);
        if (!calls.length) { reply = parts.map(p => p.text || '').join('').trim(); break; }
        const out = [];
        for (const p of calls) {
          let result; try { result = await runTool(p.functionCall.name, p.functionCall.args || {}); } catch (e) { result = 'erreur : ' + e.message; setEmotion('triste', 2000); }
          out.push({ functionResponse: { name: p.functionCall.name, response: { result } } });
        }
        if (eco.img) { out.push({ inlineData: { mimeType: 'image/jpeg', data: eco.img } }); eco.img = null; }
        eco.hist.push({ role: 'user', parts: out });
      }
    }
    if (entry.tier === 0) addSpend(0, 0);
  } catch (e) {
    entry.err = String(e.message).slice(0, 300); setEmotion('triste', 2500); showSym('erreur', 1500); if (cfg.bips) astro('refus');
    reply = /aucune clé/.test(e.message) ? 'Il me manque une clé dans les réglages.' : 'Je n’arrive pas à joindre mon cerveau pour l’instant.';
    eco.hist.pop();
  }
  streamHook = null;
  entry.ms = Math.round(performance.now() - t0);
  if (!eco.on) { logEx(entry); return; }
  if (reply) { louisTxt = reply.replace(/[*_#`]/g, ''); entry.reply = louisTxt.slice(0, 300); renderSubs(); moodFrom(louisTxt); }
  if (entry.reply !== '(jeu)') logEx(entry);
  if (early.length) { // une partie est déjà dite (ou en cours) : on ne dit que la suite
    await earlyChain;
    let cur = 0; for (const e of early) { const k = louisTxt.indexOf(e, cur); if (k >= 0) cur = k + e.length; }
    const rest = louisTxt.slice(cur).trim();
    if (rest && eco.on) await speak(rest); else { await waitSpoken(); if (eco.on) mode = 'listen'; }
  } else if (reply) await speak(louisTxt);
  trimHist(); smartNext = false;
  if (!eco.on) return;
  lastActivity = Date.now();
  if (wantSleep) return endSession();
  if (quickEnd) { quickEnd = false; endAt = Date.now() + 4000; }
  ecoListen();
}

// ---------- js/11-voix.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ---- Voix : Tom (local, gratuit) + effet droïde ----
const PIPER_VOICES = { tom: 'fr_FR-tom-medium', gilles: 'fr_FR-gilles-low', pierre: 'fr_FR-upmc-medium', mls: 'fr_FR-mls-medium', siwis: 'fr_FR-siwis-medium', upmc: 'fr_FR-upmc-medium' };
// voix à plusieurs locuteurs : UPMC = Jessica et Pierre ; MLS = 125 personnes différentes (on choisit le numéro dans les réglages)
function piperSid() {
  const map = (vcfg && vcfg.speaker_id_map) || {}, n = Math.max(1, (vcfg && vcfg.num_speakers) || Object.keys(map).length || 1);
  if (cfg.voiceEngine === 'pierre') return map.pierre ?? 1;
  if (cfg.voiceEngine === 'upmc') return map.jessica ?? 0;
  if (cfg.voiceEngine === 'mls') return ((cfg.mlsSpk || 0) % n + n) % n;
  return 0;
}
function piperSpeakers() { return Math.max(1, (vcfg && vcfg.num_speakers) || Object.keys((vcfg && vcfg.speaker_id_map) || {}).length || 1); }
let piper = null, piperReady = false;
async function loadPiper() { if (!piper) piper = await import('https://cdn.jsdelivr.net/npm/@diffusionstudio/vits-web@1.0.3/+esm'); return piper; }
async function preparePiper() {
  const id = PIPER_VOICES[cfg.voiceEngine]; if (!id) return;
  try { const tts = await loadPiper(); const st = await tts.stored().catch(() => []);
    if (!st.includes(id)) { setStatus('Préparation de la voix (une seule fois)…'); await tts.download(id, (p) => setStatus('Préparation de la voix : ' + Math.round(100 * p.loaded / (p.total || 1)) + ' %')); setStatus(''); }
    piperReady = true; try { await piperLoad(id); vcfg && await phonemes('Bonjour.'); } catch {} } catch (e) { setStatus(''); logEx({ err: 'voix locale : ' + e.message }); }
}
// Moteur Piper maison : modèle, session et phonétiseur chargés UNE seule fois (avant : rechargés à chaque phrase)
const ORT_URL = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/esm/ort.min.js', ORT_WASM = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/';
const PHON_URL = 'https://cdn.jsdelivr.net/npm/@diffusionstudio/vits-web@1.0.3/dist/piper-DeOu3H9E.js', PHON_BASE = 'https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize';
let ort = null, phon = null, phonOut = null, sess = null, sessId = '', vcfg = null, fastFail = false;
async function opfsFile(name) { const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('piper'); return (await d.getFileHandle(name)).getFile(); }
async function piperLoad(id) {
  if (sess && sessId === id) return;
  ort = ort || await import(ORT_URL);
  ort.env.wasm.wasmPaths = ORT_WASM; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
  vcfg = JSON.parse(await (await opfsFile(id + '.onnx.json')).text());
  sess = await ort.InferenceSession.create(new Uint8Array(await (await opfsFile(id + '.onnx')).arrayBuffer())); sessId = id;
}
async function phonemes(text) {
  const run = async (fresh) => {
    if (!phon || fresh) { const m = await import(PHON_URL); phon = await m.createPiperPhonemize({ print: (l) => { if (phonOut) phonOut.push(l); }, printErr: () => {}, locateFile: (f) => f.endsWith('.wasm') ? PHON_BASE + '.wasm' : f.endsWith('.data') ? PHON_BASE + '.data' : f }); }
    phonOut = []; phon.callMain(['-l', vcfg.espeak.voice, '--input', JSON.stringify([{ text }]), '--espeak_data', '/espeak-ng-data']);
    const out = phonOut; phonOut = null; return out.flatMap(l => JSON.parse(l).phoneme_ids);
  };
  try { const r = await run(false); if (r.length) return r; } catch {}
  return await run(true);
}
async function piperBuf(text) {
  const id = PIPER_VOICES[cfg.voiceEngine];
  if (!fastFail) {
    try {
      await piperLoad(id); const ids = await phonemes(text), inf = vcfg.inference;
      // voix plus grave ou plus aiguë : on la fait parler d'autant plus vite (ou lentement) avant de changer sa hauteur,
      // pour qu'au final le débit reste naturel (sinon la voix grave traîne et l'aiguë court)
      const rate = droidFx().pitch / 100, comp = Math.abs(rate - 1) > 0.05 ? rate : 1;
      const feeds = { input: new ort.Tensor('int64', ids, [1, ids.length]), input_lengths: new ort.Tensor('int64', [ids.length]), scales: new ort.Tensor('float32', [inf.noise_scale, inf.length_scale * 0.95 * comp, inf.noise_w]) };
      if (Object.keys(vcfg.speaker_id_map || {}).length || (vcfg.num_speakers || 1) > 1) feeds.sid = new ort.Tensor('int64', [piperSid()]);
      const out = (await sess.run(feeds)).output.data; ensurePlay();
      const buf = playCtx.createBuffer(1, out.length, vcfg.audio.sample_rate); buf.copyToChannel(Float32Array.from(out), 0); return buf;
    } catch (e) { fastFail = true; logEx({ err: 'voix rapide indisponible, voix normale : ' + String(e.message).slice(0, 120) }); }
  }
  const tts = await loadPiper(); const wav = await tts.predict({ text, voiceId: id }); ensurePlay(); return await playCtx.decodeAudioData(await wav.arrayBuffer());
}
const waitSpoken = () => new Promise(r => { const chk = () => (eco.on && isSpeaking()) ? setTimeout(chk, 120) : r(); setTimeout(chk, 150); });
async function speak(text) {
  if (!eco.on) return;
  mode = 'speak'; ensurePlay(); await initDroid();
  if (PIPER_VOICES[cfg.voiceEngine]) {
    try {
      const all = (text.match(/[^.!?…]+[.!?…]*\s*/g) || [text]).map(s => s.trim()).filter(Boolean);
      // la première phrase part seule (et coupée à une virgule si elle est longue) : il commence à parler plus tôt
      let parts = all.length < 2 ? [text] : [all[0], all.slice(1).join(' ')];
      const c = parts[0].length > 90 ? parts[0].indexOf(', ', 30) : -1;
      if (c > 0 && c < parts[0].length - 20) parts = [parts[0].slice(0, c + 1), parts[0].slice(c + 2), ...parts.slice(1)];
      for (const p of parts) { if (!eco.on) return; playBuf(await piperBuf(p)); }
      await waitSpoken(); if (eco.on) mode = 'listen'; return;
    } catch (e) { logEx({ err: 'voix locale : ' + e.message }); }
  }
  if (cfg.voiceEngine === 'gemini') {
    try {
      const key = cfg.keyFree || cfg.apiKey, paid = !cfg.keyFree;
      const { j, model } = await geminiKey(key, TTS_MODELS, { contents: [{ parts: [{ text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: cfg.voice } } } } });
      if (paid) addSpend(2, costOf(model, j.usageMetadata));
      const p = j.candidates[0].content.parts.find(x => x.inlineData);
      if (!eco.on) return;
      playPcm(p.inlineData.data); await waitSpoken(); if (eco.on) mode = 'listen'; return;
    } catch (e) { logEx({ err: 'voix Gemini : ' + e.message }); }
  }
  await new Promise(r => {
    try {
      const u = new SpeechSynthesisUtterance(text); u.lang = 'fr-FR'; u.rate = 1.05; u.pitch = 1.15;
      const v = speechSynthesis.getVoices().find(v => v.lang && v.lang.startsWith('fr')); if (v) u.voice = v;
      u.onend = u.onerror = () => { synthOn = false; r(); };
      synthOn = true; speechSynthesis.speak(u);
    } catch { synthOn = false; r(); }
  });
  if (eco.on) mode = 'listen';
}
const ecoBtn = $('ecoBtn');
const paintEco = () => ecoBtn.classList.toggle('on', !!cfg.eco);
paintEco();
ecoBtn.onclick = (e) => { e.stopPropagation(); cfg.eco = !cfg.eco; store.set('louis.cfg', cfg); paintEco(); buzz(15);
  say(cfg.eco ? (SR ? 'Mode éco' : 'Mode éco impossible ici') : 'Mode direct', 1600); };

// ---------- js/12-corps.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Corps (Bluetooth, service UART Nordic) ============
// Programme de l'ESP32 : firmware/louis-corps/louis-corps.ino — protocole texte, une commande par ligne.
const UART = '6e400001-b5a3-f393-e0a9-e50e24dcca9e', RX = '6e400002-b5a3-f393-e0a9-e50e24dcca9e', TXC = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';
let bleDev = null, bleChar = null, bleBuf = '', bleChain = Promise.resolve(), bleRetry = 0, bleUserOff = false;
let following = false, followUntil = 0, lastFollowCmd = 0, bodyLog = [];
const body = { bat: 0, pct: -1, bordG: 0, bordD: 0, ver: '', cfg: {}, at: 0 };
const bodyOn = () => !!bleChar || cfg.bodySim;
function bodyLogAdd(t) { bodyLog.push(new Date().toLocaleTimeString('fr-FR') + '  ' + t); if (bodyLog.length > 8) bodyLog.shift(); const el = $('bLog'); if (el) el.textContent = bodyLog.join('\n'); }
async function bleConnect() {
  if (bleChar) { bleUserOff = true; try { bleDev.gatt.disconnect(); } catch {} return; }
  if (!navigator.bluetooth) { $('bleState').textContent = 'Bluetooth indisponible ici (utilise Chrome)'; return; }
  try {
    bleDev = await navigator.bluetooth.requestDevice({ filters: [{ namePrefix: 'Louis' }], optionalServices: [UART] });
    bleDev.addEventListener('gattserverdisconnected', onBleLost);
    bleUserOff = false; await bleGatt();
  } catch (e) { $('bleState').textContent = /cancel/i.test(e.message) ? 'non connecté' : 'échec : ' + e.message.slice(0, 60); }
}
async function bleGatt() {
  $('bleState').textContent = 'connexion…';
  const srv = await bleDev.gatt.connect(), svc = await srv.getPrimaryService(UART);
  bleChar = await svc.getCharacteristic(RX);
  try { const tx = await svc.getCharacteristic(TXC); tx.addEventListener('characteristicvaluechanged', (e) => bleData(new TextDecoder().decode(e.target.value))); await tx.startNotifications(); } catch {}
  bleRetry = 0; $('bleState').textContent = 'connecté ✓'; bodyLogAdd('connecté à ' + bleDev.name);
  setTimeout(() => { bleSend('CFG?'); bodyLights(true); }, 400);
  if (cfg.bips) astro('ok'); refreshSettings();
}
function onBleLost() {
  bleChar = null; refreshSettings(); bodyLogAdd('déconnecté');
  if (bleUserOff || !bleDev) { $('bleState').textContent = 'non connecté'; return; }
  if (bleRetry < 5) { const d = 1500 * ++bleRetry; $('bleState').textContent = 'reconnexion…'; setTimeout(() => { if (!bleChar && !bleUserOff) bleGatt().catch(onBleLost); }, d); }
  else $('bleState').textContent = 'perdu : touche pour reconnecter';
}
function bleData(txt) {
  bleBuf += txt; let i;
  while ((i = bleBuf.indexOf('\n')) >= 0) { const line = bleBuf.slice(0, i).trim(); bleBuf = bleBuf.slice(i + 1); if (line) bodyMsg(line); }
}
let edgeAt = 0, hungryAt = 0;
function bodyMsg(line) {
  const [w, ...rest] = line.split(' '), kv = {}; rest.join(' ').replace(/(\w+)=(\S+)/g, (_, k, v) => kv[k] = v);
  if (w === 'ETAT') {
    Object.assign(body, { bat: +kv.bat || 0, pct: kv.pct !== undefined ? +kv.pct : -1, bordG: +kv.bordG || 0, bordD: +kv.bordD || 0, at: Date.now() });
    paintBody();
    if (body.pct >= 0 && body.pct < 15 && Date.now() - hungryAt > 600000) { hungryAt = Date.now(); setEmotion('fatigue', 3500); if (mode === 'sleep') say('J’ai faim… recharge-moi !', 2500); }
    return;
  }
  bodyLogAdd('← ' + line);
  if (w === 'BORD' && Date.now() - edgeAt > 4000) { edgeAt = Date.now(); following = false; setEmotion('surpris', 1500); eye.hop = performance.now(); say('Ouh là ! Le vide !', 1600); if (cfg.bips) astro('surpris'); }
  if (w === 'LIGNE' && rest[0] === 'fin') { setEmotion('content', 1500); if (mode === 'sleep') say('Fin de la ligne !', 1600); }
  if (w === 'BONJOUR') body.ver = rest[0] || '';
  if (w === 'CFG') { for (const k in kv) body.cfg[k] = kv[k]; if (kv.v) body.ver = kv.v; paintBody(); }
}
function bleSend(cmd) {
  if (bleChar) { bodyLogAdd('→ ' + cmd); bleChain = bleChain.then(() => bleChar && bleChar.writeValueWithoutResponse ? bleChar.writeValueWithoutResponse(new TextEncoder().encode(cmd + '\n')) : bleChar && bleChar.writeValue(new TextEncoder().encode(cmd + '\n'))).catch(() => {}); return true; }
  if (cfg.bodySim) { bodyLogAdd('→ ' + cmd + '   (virtuel)'); simReply(cmd); return true; }
  return false;
}
// Corps virtuel : répond comme le vrai programme, pour tester sans le robot
const simCfg = { max: 75, vit: 70, invG: 0, invD: 0, trimG: 0, trimD: 0, bord: 1, bordInv: 0, lum: 60, servo: 0, pont: 3.128, bat: 1, v: 'virtuel' };
function simReply(cmd) {
  const m = cmd.match(/^CFG (\w+) (\S+)/);
  if (m) { if (m[1] === 'reset') Object.assign(simCfg, { invG: 0, invD: 0, trimG: 0, trimD: 0, vit: 70, bord: 1, bordInv: 0, lum: 60, servo: 0 }); else simCfg[m[1]] = +m[2]; }
  if (/^CFG/.test(cmd)) setTimeout(() => bodyMsg('CFG ' + Object.entries(simCfg).map(([k, v]) => k + '=' + v).join(' ')), 80);
}
setInterval(() => { if (cfg.bodySim && !bleChar) bodyMsg('ETAT bat=7.71 pct=68 bordG=0 bordD=0 mvt=0'); }, 2000);

// ---- Mouvements ----
const turnMs = (deg) => Math.round((cfg.bodyTurnMs || 450) * Math.abs(deg) / 90);
async function bodyMove(action, ms, deg) {
  if (!bodyOn()) return 'corps pas encore connecté : impossible de bouger';
  ms = clamp(+ms || 800, 100, 5000);
  following = false;
  switch (action) {
    case 'avancer': bleSend('AV ' + ms); break;
    case 'reculer': bleSend('AR ' + ms); break;
    case 'tourner_gauche': bleSend('TG ' + turnMs(deg || 90)); break;
    case 'tourner_droite': bleSend('TD ' + turnMs(deg || 90)); break;
    case 'demi_tour': bleSend('TD ' + turnMs(180)); break;
    case 'tour_complet': bleSend('TD ' + turnMs(360)); break;
    case 'danser': bleSend('DA'); break;
    case 'stop': bleSend('ST'); break;
    case 'me_suivre': following = true; followUntil = Date.now() + 60000; return 'je te suis pendant une minute';
    case 'viens_ici': following = true; followUntil = Date.now() + 15000; return 'j’arrive';
    default: return 'mouvement inconnu';
  }
  return 'ok';
}
function followStep() {
  if (!following || !bodyOn() || !lastFace) return;
  if (Date.now() > followUntil && !cfg._followOn) { following = false; bleSend('ST'); return; }
  const now = performance.now(); if (now - lastFollowCmd < 250) return; lastFollowCmd = now;
  const turn = clamp(lastFace.x * 70, -55, 55), fwd = lastFace.size < 0.16 ? 45 : lastFace.size > 0.3 ? -30 : 0;
  if (Math.abs(turn) < 8 && fwd === 0) { if (followUntil - Date.now() < 14000 && !cfg._followOn && lastFace.size > 0.2) { following = false; bleSend('ST'); } return; }
  bleSend(`M ${Math.round(fwd + turn)} ${Math.round(fwd - turn)} 350`);
}
setInterval(() => { if (following && bodyOn() && lastFace && performance.now() - lastFace.t > 2000) bleSend('ST'); }, 1000);

// ---- Émotions : petits mouvements et LED ----
let bodyEmoAt = 0, lastLed = '', lastFx = '';
const EMO_MOVES = {
  content: [[45, -45, 140], [-45, 45, 140]], rire: [[50, -50, 120], [-50, 50, 120], [50, -50, 120], [-50, 50, 120]],
  surpris: [[-60, -60, 180]], triste: [[-35, -35, 400]], colere: [[60, -60, 100], [-60, 60, 100], [60, -60, 100]],
  amoureux: [[40, 40, 250]], etourdi: [[60, -60, 700]], malicieux: [[40, -40, 120]]
};
const EMO_RGB = { amoureux: [255, 70, 150], colere: [255, 50, 30], triste: [80, 140, 255], surpris: [255, 255, 255], fatigue: [120, 90, 40] };
function bodyEmotion(name) {
  if (!bodyOn()) return;
  if (cfg.bodyAuto && EMO_MOVES[name] && !following && Date.now() - bodyEmoAt > 5000) {
    bodyEmoAt = Date.now(); let t = 0;
    for (const [g, d, ms] of EMO_MOVES[name]) { setTimeout(() => bleSend(`M ${g} ${d} ${ms + 40}`), t); t += ms; }
  }
  bodyLights();
}
function bodyLights(force) {
  if (!bodyOn() || !cfg.bodyLeds) return;
  const hex = themeColor().replace('#', ''), th = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
  const rgb = (performance.now() < eye.emoUntil && EMO_RGB[eye.emo]) || th;
  const fx = (!awake || mode === 'off') ? 'eteint' : mode === 'think' || mode === 'connecting' ? 'charge' : mode === 'listen' ? 'fixe' : 'respire';
  const led = 'LED ' + rgb.join(' ');
  if (force || led !== lastLed) { lastLed = led; bleSend(led); }
  if (force || fx !== lastFx) { lastFx = fx; bleSend('LEDFX ' + fx); }
}
setInterval(() => bodyLights(), 700);

// ---- Page Corps des réglages ----
function paintBody() {
  if (!$('bBat')) return;
  const on = bodyOn(), c = body.cfg;
  $('bodyPanel').classList.toggle('off', !on);
  $('bBat').textContent = !on ? '–' : body.pct >= 0 ? `${body.pct} % · ${body.bat.toFixed(2)} V` : 'non mesurée';
  $('bEdge').textContent = !on ? '–' : `gauche : ${body.bordG ? 'vide' : 'table'} · droite : ${body.bordD ? 'vide' : 'table'}`;
  $('bVer').textContent = !on ? '–' : (body.ver || c.v || '…');
  document.querySelectorAll('[data-bcfg]').forEach(el => { if (c[el.dataset.bcfg] !== undefined) el.checked = +c[el.dataset.bcfg] === 1; });
  const tg = +c.trimG || 0, td = +c.trimD || 0, trim = tg < 0 ? tg : td < 0 ? -td : 0;
  if (document.activeElement !== $('bTrim')) $('bTrim').value = trim; $('trimOut').textContent = trim ? `· ${trim > 0 ? '+' : ''}${trim}` : '';
  if (c.vit !== undefined && document.activeElement !== $('bVit')) $('bVit').value = c.vit; $('vitOut').textContent = c.vit ? `· ${c.vit} %` : '';
  if (c.lum !== undefined && document.activeElement !== $('bLum')) $('bLum').value = c.lum;
  $('bTurn').value = cfg.bodyTurnMs || 450; $('turnOut').textContent = `· ${cfg.bodyTurnMs || 450} ms`;
  $('headRow').hidden = +c.servo !== 1;
  $('bFollow').checked = !!cfg._followOn; $('cfgBodySim').checked = !!cfg.bodySim; $('cfgBodyAuto').checked = !!cfg.bodyAuto; $('cfgBodyLeds').checked = !!cfg.bodyLeds;
  $('bleBtn').firstChild.textContent = bleChar ? 'Déconnecter le corps' : 'Connecter le corps';
}
const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
document.querySelectorAll('[data-bcfg]').forEach(el => el.onchange = () => bleSend(`CFG ${el.dataset.bcfg} ${el.checked ? 1 : 0}`));
$('bTrim').oninput = debounce(() => { const v = +$('bTrim').value; bleSend(`CFG trimG ${v < 0 ? v : 0}`); bleSend(`CFG trimD ${v > 0 ? -v : 0}`); });
$('bVit').oninput = debounce(() => bleSend('CFG vit ' + $('bVit').value));
$('bLum').oninput = debounce(() => bleSend('CFG lum ' + $('bLum').value));
$('bHead').oninput = debounce(() => bleSend('TETE ' + $('bHead').value), 120);
$('bTurn').oninput = () => { cfg.bodyTurnMs = +$('bTurn').value; saveCfg(); $('turnOut').textContent = `· ${cfg.bodyTurnMs} ms`; };
$('cfgBodySim').onchange = () => { cfg.bodySim = $('cfgBodySim').checked; saveCfg(); if (cfg.bodySim) { body.ver = 'virtuel'; bleSend('CFG?'); bodyLights(true); } refreshSettings(); };
$('cfgBodyAuto').onchange = () => { cfg.bodyAuto = $('cfgBodyAuto').checked; saveCfg(); };
$('cfgBodyLeds').onchange = () => { cfg.bodyLeds = $('cfgBodyLeds').checked; saveCfg(); if (!cfg.bodyLeds) bleSend('LEDFX eteint'); else bodyLights(true); };
$('bFollow').onchange = () => { cfg._followOn = $('bFollow').checked; following = cfg._followOn; followUntil = Date.now() + 3600000; if (!following) bleSend('ST'); };
$('bReset').onclick = () => bleSend('CFG reset 1');
document.querySelectorAll('[data-act]').forEach(b => b.onclick = () => bodyMove({ quart: 'tourner_droite', tour: 'tour_complet', danse: 'danser' }[b.dataset.act]));
let padTimer = null;
const PAD = { av: [1, 1], ar: [-1, -1], tg: [-1, 1], td: [1, -1] };
document.querySelectorAll('[data-pad]').forEach(b => {
  const go = () => { const p = PAD[b.dataset.pad]; if (!p) { bleSend('ST'); return; } const v = +(body.cfg.vit || 70); bleSend(`M ${p[0] * v} ${p[1] * v} 450`); };
  b.onpointerdown = (e) => { e.preventDefault(); b.classList.add('on'); go(); clearInterval(padTimer); if (b.dataset.pad !== 'st') padTimer = setInterval(go, 300); };
  const end = () => { if (!b.classList.contains('on')) return; b.classList.remove('on'); clearInterval(padTimer); if (b.dataset.pad !== 'st') bleSend('ST'); };
  b.onpointerup = end; b.onpointerleave = end; b.onpointercancel = end;
});

// ---------- js/13-reglages-ecran.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Réglages (façon iOS / Android) ============
const dlg = $('settings');
const SUBPAGES = ['cerveau', 'depenses', 'voix', 'apparence', 'comportement', 'vie', 'moi', 'maison', 'corps', 'aide', 'apropos', 'vision'];
const VOICE_OPTS = [['tom', 'Tom', 'homme · sur le téléphone · gratuite'], ['gilles', 'Gilles', 'homme, plus âgé · à télécharger une fois'], ['pierre', 'Pierre', 'homme · à télécharger une fois'], ['mls', 'Voix au choix', '125 voix différentes · à télécharger une fois'], ['siwis', 'Siwis', 'femme · sur le téléphone · gratuite'], ['upmc', 'Jessica', 'femme · à télécharger une fois'], ['gemini', 'Gemini', 'en ligne · quota gratuit limité'], ['telephone', 'Voix d’Android', 'sans effet droïde']];
const DROID_OPTS = [['grave', 'Grave', 'voix naturelle, plus basse, débit normal'], ['tresgrave', 'Très grave', 'voix naturelle, caverneuse'], ['protocolaire', 'Protocolaire', 'clair et poli'], ['petit', 'Petit droïde', 'aigu, nerveux'], ['lourd', 'Unité lourde', 'grave, sourd'], ['retro', 'Rétro 8 bits', 'vieille console'], ['talkie', 'Talkie', 'transmission radio'], ['aucun', 'Aucun', 'voix brute']];
const THEME_NAMES = { ambre: 'Ambre', cyan: 'Cyan', menthe: 'Menthe', lilas: 'Lilas', corail: 'Corail', blanc: 'Blanc lunaire' };
let curPage = '';
// ---- Comment interagir : une case par thème ----
const HELP_ICONS = {
  'Lui parler': '<path d="M4 5h16v11H9l-5 4z"/>', 'Jouer': '<rect x="3" y="7" width="18" height="11" rx="4"/><path d="M8 11v3M6.5 12.5h3M15 12h.01M17 14h.01"/>',
  'Au quotidien': '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', 'Le toucher': '<path d="M9 11V5a1.5 1.5 0 0 1 3 0v5M12 10V4a1.5 1.5 0 0 1 3 0v6M15 9a1.5 1.5 0 0 1 3 0v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-3l-2.5-4a1.5 1.5 0 0 1 2.5-1.5L9 14"/>',
  'gestes': '<path d="M7 11V7a1.5 1.5 0 0 1 3 0v3M10 10V5.5a1.5 1.5 0 0 1 3 0V10M13 10V6.5a1.5 1.5 0 0 1 3 0V12M16 12v-1.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-3l-2-3.5a1.5 1.5 0 0 1 2.5-1.6L7 14"/>',
  'caméra': '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', 'corps': '<rect x="3" y="13" width="18" height="6" rx="3"/><circle cx="7" cy="16" r="1"/><circle cx="17" cy="16" r="1"/><path d="M9 13V8h6v5"/>',
  'téléphone': '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>', 'tout seul': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 'yeux': '<circle cx="8" cy="12" r="3"/><circle cx="16" cy="12" r="3"/>'
};
function helpTheme(name) {
  const wrap = $('pg-aide').querySelector('.sx-wrap');
  if (!wrap.dataset.ready) {
    wrap.dataset.ready = 1;
    const secs = [];
    [...wrap.querySelectorAll(':scope > .sx-gh')].forEach(h => { const g = h.nextElementSibling; const box = document.createElement('div'); box.className = 'hsec'; box.dataset.t = h.textContent; h.before(box); box.append(h, g); secs.push(box); });
    const grid = document.createElement('div'); grid.className = 'htiles';
    for (const b of secs) {
      const t = b.dataset.t, short = ({ 'Ce qu’il remarque avec la caméra': 'Ce qu’il voit', 'Ce qu’il fait tout seul': 'Tout seul', 'Ce que disent ses yeux': 'Ses yeux', 'Les gestes de la main (devant la caméra)': 'Gestes de la main', 'Le corps à chenilles': 'Le corps', 'Jouer (gratuit, sans IA)': 'Jouer' })[t] || t.replace(/\s*\(.*\)/, ''), ic = Object.keys(HELP_ICONS).find(k => t.includes(k));
      const n = b.querySelectorAll('.sx-row').length, btn = document.createElement('button'); btn.className = 'htile';
      btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${HELP_ICONS[ic] || HELP_ICONS['tout seul']}</svg><b>${cap(short)}</b><span>${n} astuce${n > 1 ? 's' : ''}</span>`;
      btn.onclick = () => helpTheme(t); grid.appendChild(btn);
    }
    const back = document.createElement('button'); back.className = 'hback'; back.textContent = '‹ Tous les thèmes'; back.onclick = () => helpTheme('');
    wrap.prepend(back); wrap.prepend(grid);
  }
  wrap.querySelector('.htiles').hidden = !!name; wrap.querySelector('.hback').hidden = !name;
  wrap.querySelectorAll('.hsec').forEach(b => b.hidden = b.dataset.t !== name);
  wrap.scrollTop = 0;
}
function showPage(p) {
  curPage = p || '';
  $('pg-main').classList.toggle('off', !!curPage);
  SUBPAGES.forEach(id => $('pg-' + id).classList.toggle('on', id === curPage));
  if (curPage) $('pg-' + curPage).querySelector('.sx-wrap').scrollTop = 0;
  if (curPage === 'aide') helpTheme('');
  if (curPage === 'cerveau' && Date.now() - models.t > 7 * 864e5 && (cfg.keyFree || cfg.apiKey || cfg.groqKey)) fetchModels();
  refreshSettings();
}
function saveCfg(fromFile) { store.set('louis.cfg', cfg); if (!fromFile) { try { if (memFile) scheduleMemFile(); } catch {} } }
function radioList(el, opts, value, onPick) {
  el.innerHTML = '';
  for (const [v, name, desc] of opts) {
    const b = document.createElement('button'); b.className = 'sx-row' + (v === value ? ' sel' : '');
    b.innerHTML = `<span class="sx-lbl">${name}<br><span class="hint">${desc}</span></span><span class="sx-check">✓</span>`;
    b.onclick = () => onPick(v); el.appendChild(b);
  }
}
function keyPlaceholder(id, k, what) { $(id).value = ''; $(id).placeholder = cfg[k] ? `${what} enregistré${what.endsWith('e') ? 'e' : ''} ✓ · colle pour remplacer` : `Colle ${what.startsWith('j') ? 'ton' : 'ta'} ${what} ici`; }
function refreshSettings() {
  if ($('wiz').classList.contains('on')) { wzShow(wzStep); }
  const vName = (VOICE_OPTS.find(x => x[0] === cfg.voiceEngine) || ['', 'Tom'])[1], dName = (DROID_OPTS.find(x => x[0] === cfg.droid) || ['', 'Protocolaire'])[1];
  const brain = cfg.keyFree ? 'gratuit ✓' : cfg.groqKey ? 'Groq ✓' : cfg.apiKey ? 'payant' : 'à configurer';
  const m = today().slice(0, 7), mcost = Object.entries(spend).filter(([k]) => k.startsWith(m)).reduce((a, [, x]) => a + x.cost, 0);
  $('vCerveau').textContent = brain; $('vDepenses').textContent = usd(mcost) + ' ce mois';
  $('vVoix').textContent = cfg.voiceEngine === 'telephone' || cfg.voiceEngine === 'gemini' ? vName : `${vName} · ${dName}`;
  $('vApparence').innerHTML = `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${themeColor()};vertical-align:-1px"></span> ${THEME_NAMES[cfg.theme] || ''}`;
  radioList($('persoList'), [['taquin', 'Taquin', 'curieux et chaleureux'], ['calme', 'Calme', 'doux et rassurant'], ['rigolo', 'Rigolo', 'blagues et jeux de mots'], ['serieux', 'Sérieux', 'droit au but'], ['poete', 'Poète', 'rêveur'], ['grognon', 'Grognon', 'blagueur, un peu dur, mais il rend service']], cfg.perso, (v) => { cfg.perso = v; saveCfg(); refreshSettings(); });
  radioList($('bavardList'), [['peu', 'Peu', 'une phrase, et rarement de lui-même'], ['normal', 'Normalement', ''], ['beaucoup', 'Beaucoup', 'développe et relance']], cfg.bavard, (v) => { cfg.bavard = v; saveCfg(); refreshSettings(); });
  radioList($('needsList'), [['normal', 'Il le dit', 'émotions et petites phrases'], ['discret', 'Discret', 'seulement ses yeux'], ['off', 'Désactivés', '']], cfg.needs, (v) => { cfg.needs = v; saveCfg(); refreshSettings(); });
  $('cfgMorning').checked = cfg.morning !== false; $('cfgFetes').checked = cfg.fetes !== false; $('cfgKid').checked = !!cfg.kid; if (document.activeElement !== $('cfgKidBed')) $('cfgKidBed').value = cfg.kidBed || '';
  $('vVie').textContent = ({ taquin: 'taquin', calme: 'calme', rigolo: 'rigolo', serieux: 'sérieux', poete: 'poète', grognon: 'grognon' }[cfg.perso] || 'taquin') + (cfg.kid ? ' · enfant' : '');
  radioList($('earList'), [['navigateur', 'Navigateur', 'gratuit, immédiat'], ['whisper', 'Whisper', cfg.groqKey ? 'plus fiable, avec la clé Groq' : 'il faut d’abord une clé Groq']], cfg.ear || 'navigateur', (v) => { cfg.ear = v; saveCfg(); refreshSettings(); });
  radioList($('llmList'), [['off', 'Désactivé', ''], ['secours', 'En secours', 'quand Internet ou les clés ne répondent pas'], ['priorite', 'En premier', 'gratuit et privé, mais moins malin']], cfg.llm || 'off', (v) => { cfg.llm = v; saveCfg(); refreshSettings(); });
  radioList($('llmSizeList'), [['leger', 'Léger', LOCAL_MODELS.leger[1]], ['moyen', 'Moyen', LOCAL_MODELS.moyen[1] + ', plus malin']], cfg.llmSize || 'leger', (v) => { if (v !== cfg.llmSize) { cfg.llmSize = v; store.set('louis.llmReady', false); llm.engine = null; llm.loading = null; } saveCfg(); refreshSettings(); });
  $('llmSizeList').hidden = $('llmGet').parentElement.hidden = (cfg.llm || 'off') === 'off';
  $('llmState').textContent = !navigator.gpu ? 'non compatible' : llm.engine ? 'prêt ✓' : llm.loading ? llm.pct + ' %' : llm.err ? 'échec' : store.get('louis.llmReady', false) ? 'téléchargé ✓' : '';
  $('vComportement').textContent = cfg.eco ? `économique · ${cfg.idleSec} s` : `direct · ${cfg.idleSec} s`;
  $('vMoi').textContent = (memory.length ? `${memory.length} souvenir${memory.length > 1 ? 's' : ''}` : '') + (memFileState === 'ok' ? ' · fichier ✓' : '');
  $('vMaison').textContent = haReady() ? 'branchée' : 'à configurer'; $('vCorps').textContent = bleChar ? 'connecté' + (body.pct >= 0 ? ` · ${body.pct} %` : '') : cfg.bodySim ? 'virtuel' : 'non connecté'; paintBody();
  $('heroState').textContent = `Cerveau ${brain} · voix ${$('vVoix').textContent}`;
  $('welcome').classList.toggle('on', !cfg.keyFree && !cfg.apiKey && !cfg.groqKey);
  keyPlaceholder('cfgKeyFree', 'keyFree', 'clé'); keyPlaceholder('cfgGroq', 'groqKey', 'clé'); keyPlaceholder('cfgKey', 'apiKey', 'clé'); keyPlaceholder('cfgHaToken', 'haToken', 'jeton');
  if (document.activeElement !== $('cfgBudget')) $('cfgBudget').value = cfg.budget;
  radioList($('voiceList'), VOICE_OPTS, cfg.voiceEngine, (v) => { const old = cfg.voiceEngine; cfg.voiceEngine = v; saveCfg(); refreshSettings(); if (v !== old && PIPER_VOICES[v]) preparePiper(); testVoice(); });
  radioList($('pauseList'), [['rapide', 'Rapide', 'répond dès une courte pause'], ['normal', 'Normal', 'attend un peu plus d’une seconde'], ['patient', 'Patient', 'attend plus de 2 secondes : pour réfléchir en parlant']], cfg.pause, (v) => { cfg.pause = v; saveCfg(); refreshSettings(); });
  radioList($('eyesList'), [['led', 'Matrice LED', 'pixels lumineux, façon droïde'], ['classique', 'Classique', 'yeux dessinés lisses'], ['cyclope', 'Œil unique', 'un gros œil de dessin animé, avec paupières']], cfg.eyes, (v) => { pickEyes(v); refreshSettings(); });
  $('mlsPick').hidden = cfg.voiceEngine !== 'mls'; $('mlsNum').textContent = `Voix n° ${(cfg.mlsSpk || 0) + 1}`;
  radioList($('droidList'), DROID_OPTS, cfg.droid, (v) => { cfg.droid = v; saveCfg(); applyDroid(); refreshSettings(); testVoice(); });
  $('cfgCamera').checked = cfg.camera !== false; for (const id in SWITCHES) if (/^cfgSee/.test(id)) { $(id).checked = !!cfg[SWITCHES[id]]; $(id).disabled = cfg.camera === false; }
  radioList($('seeAIList'), [['5', 'Toutes les 5 minutes', 'très bavard'], ['10', 'Toutes les 10 minutes', 'conseillé'], ['20', 'Toutes les 20 minutes', 'discret'], ['30', 'Toutes les 30 minutes', 'très discret']], String(cfg.seeAIMin || 10), (v) => { cfg.seeAIMin = +v; saveCfg(); refreshSettings(); });
  $('seeAIList').hidden = !cfg.seeAI || cfg.camera === false;
  $('vVision').textContent = cfg.camera === false ? 'caméra coupée' : (['seeExpr', 'seeGest', 'seeVisit', 'seeMove', 'seeLight', 'seeObj'].filter(k => cfg[k]).length + ' / 6' + (cfg.seeAI ? ' · IA' : ''));
  $('cfgBips').checked = cfg.bips; $('cfgMouth').checked = cfg.mouth; $('cfgClock').checked = cfg.clock; $('cfgMirror').checked = cfg.mirror;
  $('cfgWake').checked = cfg.wake; $('cfgHalf').checked = cfg.half; $('cfgSubs').checked = cfg.subs; $('cfgDirect').checked = !cfg.eco;
  $('cfgIdle').value = cfg.idleSec; $('idleOut').textContent = cfg.idleSec + ' s';
  $('cfgVoice').innerHTML = VOICES.concat(VOICES.includes(cfg.voice) ? [] : [cfg.voice]).map(v => `<option ${v === cfg.voice ? 'selected' : ''}>${v}</option>`).join('');
  { const sel = $('cfgModel'); if (![...sel.options].some(o => o.value === cfg.model)) sel.add(new Option(cfg.model, cfg.model)); sel.value = cfg.model; }
  if (document.activeElement !== $('cfgHaUrl')) $('cfgHaUrl').value = cfg.haUrl;
  for (const [id, table, names, key] of [['irisList', IRIS_COLORS, IRIS_NAMES, 'iris'], ['lidList', LID_COLORS, LID_NAMES, 'lid']]) {
    const el = $(id); el.innerHTML = '';
    for (const k in table) { const b = document.createElement('button'); b.style.background = table[k]; b.title = names[k]; b.setAttribute('aria-label', names[k]); if (k === cfg[key]) b.className = 'sel'; b.onclick = () => { cfg[key] = k; saveCfg(); refreshSettings(); }; el.appendChild(b); }
  }
  $('cyclopeOpts').hidden = cfg.eyes !== 'cyclope';
  $('rowMouth').hidden = cfg.eyes === 'cyclope'; // un œil unique n'a pas de bouche
  $('themeTitle').textContent = cfg.eyes === 'cyclope' ? 'Couleur de l’interface' : 'Couleur des yeux et de l’interface';
  const tl = $('themeList'); tl.innerHTML = '';
  for (const k in THEMES) { const b = document.createElement('button'); b.style.background = THEMES[k]; b.title = THEME_NAMES[k]; b.setAttribute('aria-label', THEME_NAMES[k]); if (k === cfg.theme) b.className = 'sel'; b.onclick = () => { cfg.theme = k; saveCfg(); applyTheme(); refreshSettings(); }; tl.appendChild(b); }
  renderSpend(); renderJournal(); renderMem(); renderModels();
}
let models = store.get('louis.models', { gemini: [], groq: [], t: 0 });
function priceTxt(id) { const p = PRICE[id]; return p ? ` · ${p.in} / ${p.out} $` : ''; }
function renderModels() {
  const g = $('cfgGeminiModel'), q = $('cfgGroqModel');
  const gl = [...new Set(ECO_MODELS.concat(models.gemini))], ql = [...new Set(GROQ_MODELS.concat(models.groq))];
  g.innerHTML = '<option value="">Automatique</option>' + gl.map(m => `<option value="${m}">${m.replace('gemini-', '')}${priceTxt(m)}</option>`).join('');
  q.innerHTML = '<option value="">Automatique</option>' + ql.map(m => `<option value="${m}">${m.replace(/^.*\//, '')} · gratuit</option>`).join('');
  g.value = gl.includes(cfg.geminiModel) ? cfg.geminiModel : ''; q.value = ql.includes(cfg.groqModel) ? cfg.groqModel : '';
}
async function fetchModels() {
  $('modelsState').textContent = '· chargement…'; const out = { gemini: [], groq: [], t: Date.now() };
  const k = cfg.keyFree || cfg.apiKey;
  try { if (k) { const j = await (await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=' + encodeURIComponent(k))).json();
    out.gemini = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace('models/', ''))
      .filter(n => /^gemini/.test(n) && !/(tts|image|embedding|live|audio|vision|robotics|computer|exp-)/.test(n)).sort(); } } catch {}
  try { if (cfg.groqKey) { const j = await (await fetch('https://api.groq.com/openai/v1/models', { headers: { Authorization: 'Bearer ' + cfg.groqKey } })).json();
    out.groq = (j.data || []).map(m => m.id).filter(n => !/(whisper|tts|guard|playai|orpheus|prompt)/.test(n)).sort(); } } catch {}
  models = out; store.set('louis.models', models);
  $('modelsState').textContent = `· ${out.gemini.length + out.groq.length} trouvés`; renderModels();
}
const memOpen = new Set(['famille']);
function renderMem() {
  paintMemFile();
  document.querySelectorAll('#pg-moi [data-cfg]').forEach(el => { if (document.activeElement !== el) el.value = cfg[el.dataset.cfg] || ''; });
  $('memCount').textContent = memory.length ? `· ${memory.length}` : '';
  const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const box = $('memCats'); box.innerHTML = '';
  for (const [c, lab] of MEM_CATS) {
    const items = memory.map((m, i) => ({ ...m, i })).filter(m => m.cat === c);
    const d = document.createElement('details'); d.className = 'sx-group mem-cat'; if (memOpen.has(c)) d.open = true;
    d.ontoggle = () => d.open ? memOpen.add(c) : memOpen.delete(c);
    let html = `<summary class="sx-row"><span class="sx-lbl">${lab}</span><span class="sx-val">${items.length || ''}</span></summary>`;
    const row = (m) => `<div class="mem-item"><span class="t" contenteditable="plaintext-only" data-i="${m.i}">${esc(m.fait)}</span><button data-del="${m.i}" aria-label="Oublier">✕</button></div>`;
    items.filter(m => !m.qui).forEach(m => html += row(m));
    [...new Set(items.filter(m => m.qui).map(m => m.qui))].forEach(p => { html += `<div class="mem-person">${esc(p)}</div>`; items.filter(m => m.qui === p).forEach(m => html += row(m)); });
    html += `<input class="mem-add" data-cat="${c}" placeholder="+ Ajouter${c === 'famille' ? ' (ex. Emma : ma fille, 9 ans)' : ''}" enterkeyhint="done">`;
    d.innerHTML = html; box.appendChild(d);
  }
  const bak = store.get('louis.memory.bak', null), at = store.get('louis.memTidyAt', 0);
  $('memUndo').hidden = !bak; $('memTidyState').textContent = at ? 'dernier : ' + new Date(at).toLocaleDateString('fr-FR') : '';
}
$('memCats').addEventListener('click', (e) => { const b = e.target.closest('[data-del]'); if (!b) return; memory.splice(+b.dataset.del, 1); saveMem(); renderMem(); });
$('memCats').addEventListener('focusout', (e) => {
  const t = e.target;
  if (t.matches('.t[data-i]')) { const i = +t.dataset.i, v = t.textContent.trim(); if (!memory[i] || v === memory[i].fait) return; if (v) { memory[i].fait = v; memory[i].date = today(); } else memory.splice(i, 1); saveMem(); setTimeout(renderMem, 0); }
  if (t.matches('.mem-add')) { let v = t.value.trim(), qui = ''; if (!v) return; const m = t.dataset.cat === 'famille' && v.match(/^([^:]{2,30})\s*:\s*(.+)$/); if (m) { qui = m[1].trim(); v = m[2].trim(); } memory.push({ fait: v, cat: t.dataset.cat, qui, date: today() }); saveMem(); memOpen.add(t.dataset.cat); setTimeout(renderMem, 0); }
});
$('memCats').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.target.matches('.mem-add') || e.target.matches('.t'))) { e.preventDefault(); e.target.blur(); } });
document.querySelectorAll('#pg-moi [data-cfg]').forEach(el => el.addEventListener('input', () => { cfg[el.dataset.cfg] = el.dataset.cfg === 'fiche' ? el.value : el.value.trim(); saveCfg(); if (el.dataset.cfg === 'city') { ambient = null; ambientAt = 0; } }));
$('memTidy').onclick = async () => { $('memTidyState').textContent = 'rangement…'; $('memTidyState').textContent = await tidyMemory(true); renderMem(); };
$('memUndo').onclick = () => { const b = store.get('louis.memory.bak', null); if (!b) return; memory = b.memory; store.set('louis.memory.bak', null); saveMem(); renderMem(); };
function openSettings(page) {
  if (!dlg.open) dlg.showModal();
  showPage(page || ((!cfg.keyFree && !cfg.apiKey && !cfg.groqKey) ? 'cerveau' : ''));
  setTimeout(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }, 0);
}
function closeSettings() {
  dlg.close(); setStatus(''); haCache.t = 0;
  if (mode === 'sleep') { stopWake(); startWake(); }
}
$('gear').onclick = () => openSettings('');
dlg.addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]'); if (go) return showPage(go.dataset.go);
  if (e.target.closest('[data-back]')) return showPage('');
  if (e.target.closest('[data-close]')) return closeSettings();
  const cl = e.target.closest('[data-clear]'); if (cl) { cfg[cl.dataset.clear] = ''; saveCfg(); refreshSettings(); }
});
dlg.addEventListener('cancel', (e) => { e.preventDefault(); if (curPage) showPage(''); else closeSettings(); });
// Enregistrement automatique
const SWITCHES = { cfgSeeExpr: 'seeExpr', cfgSeeGest: 'seeGest', cfgSeeVisit: 'seeVisit', cfgSeeMove: 'seeMove', cfgSeeLight: 'seeLight', cfgSeeObj: 'seeObj', cfgSeeAI: 'seeAI', cfgBips: 'bips', cfgMouth: 'mouth', cfgClock: 'clock', cfgMirror: 'mirror', cfgWake: 'wake', cfgHalf: 'half', cfgSubs: 'subs', cfgMorning: 'morning', cfgFetes: 'fetes' };
for (const id in SWITCHES) $(id).onchange = () => { cfg[SWITCHES[id]] = $(id).checked; saveCfg(); refreshSettings(); if (/^cfgSee(Gest|Obj)$/.test(id)) loadExtraVision(); };
$('cfgCamera').onchange = () => { cfg.camera = $('cfgCamera').checked; saveCfg(); refreshSettings(); if (cfg.camera) { if ($('start').style.display === 'none') startCamera(); } else stopCamera(); };
$('cfgKid').onchange = async () => {
  const want = $('cfgKid').checked;
  if (want) { const p = prompt('Choisis un code à 4 chiffres. Il sera demandé pour enlever le mode enfant.'); if (!p || !/^\d{4}$/.test(p.trim())) { $('cfgKid').checked = false; return; } cfg.kidPin = await sha(p.trim()); cfg.kid = true; }
  else { const p = prompt('Code du mode enfant :'); if (!p || await sha(p.trim()) !== cfg.kidPin) { $('cfgKid').checked = true; alert('Code incorrect.'); return; } cfg.kid = false; }
  saveCfg(); refreshSettings();
};
$('cfgKidBed').onchange = () => { cfg.kidBed = $('cfgKidBed').value; saveCfg(); };
$('llmGet').onclick = async () => {
  if (!navigator.gpu) { alert('Ce téléphone ou ce navigateur ne gère pas WebGPU : le cerveau local ne peut pas fonctionner ici.'); return; }
  const c = navigator.connection; if (c && c.type === 'cellular' && !confirm('Tu es en données mobiles. Télécharger ' + (LOCAL_MODELS[cfg.llmSize] || LOCAL_MODELS.leger)[1] + ' quand même ?')) return;
  try { await llmLoad(true); } catch {} refreshSettings();
};
$('cfgDirect').onchange = () => { cfg.eco = !$('cfgDirect').checked; saveCfg(); paintEco(); refreshSettings(); };
$('cfgIdle').oninput = () => { cfg.idleSec = +$('cfgIdle').value; $('idleOut').textContent = cfg.idleSec + ' s'; saveCfg(); };
$('cfgVoice').onchange = () => { cfg.voice = $('cfgVoice').value; saveCfg(); };
$('cfgModel').onchange = () => { cfg.model = $('cfgModel').value; saveCfg(); };
$('cfgBudget').oninput = () => { cfg.budget = Math.max(0, +$('cfgBudget').value || 0); saveCfg(); };
$('cfgCity').onchange = () => ambientWeather();
$('cfgHaUrl').oninput = () => { cfg.haUrl = $('cfgHaUrl').value.trim().replace(/\/+$/, ''); haCache.t = 0; saveCfg(); };
document.querySelectorAll('.sx-key').forEach(inp => inp.onchange = () => { const v = inp.value.trim(); if (v) { cfg[inp.dataset.key] = v; saveCfg(); buzz(15); refreshSettings(); } });
document.querySelectorAll('.paste').forEach(b => b.onclick = async () => {
  const inp = $(b.dataset.for);
  try { const t = (await navigator.clipboard.readText()).trim(); if (t) { cfg[inp.dataset.key] = t; saveCfg(); buzz(15); b.textContent = 'Collé ✓'; refreshSettings(); setTimeout(() => b.textContent = 'Coller', 1500); } }
  catch { inp.focus(); b.textContent = 'Appui long dans le champ'; setTimeout(() => b.textContent = 'Coller', 2500); }
});
$('cfgGeminiModel').onchange = () => { cfg.geminiModel = $('cfgGeminiModel').value; saveCfg(); };
$('cfgGroqModel').onchange = () => { cfg.groqModel = $('cfgGroqModel').value; saveCfg(); };
$('modelsRefresh').onclick = fetchModels;
$('haTest').onclick = async () => {
  $('haState').textContent = 'Test…';
  try { const r = await haFetch('/api/'); let m = ''; if (!r.ok) { try { m = (await r.json()).message || ''; } catch {} }
    $('haState').textContent = r.ok ? 'Connecté ✓' : (m || (r.status === 401 ? 'Jeton refusé' : 'Refusé (' + r.status + ')')); }
  catch { $('haState').textContent = 'Injoignable'; }
};
$('bleBtn').onclick = async () => { await bleConnect(); refreshSettings(); };
let testing = false;
// choisir un style d'yeux : l'œil unique prend l'effet « Grave » (voix naturelle), les autres reprennent l'effet droïde
function pickEyes(v) {
  const old = cfg.eyes; cfg.eyes = v;
  if (v === 'cyclope' && old !== 'cyclope' && cfg.droid === 'protocolaire') cfg.droid = 'grave';
  else if (old === 'cyclope' && v !== 'cyclope' && (cfg.droid === 'grave' || cfg.droid === 'tresgrave')) cfg.droid = 'protocolaire';
  saveCfg(); try { applyDroid(); } catch {}
}
async function testVoice() {
  if (testing) return; testing = true;
  try {
    ensurePlay(); await initDroid(); applyDroid(); astro('content');
    const was = eco.on, m = mode; eco.on = true;
    if (PIPER_VOICES[cfg.voiceEngine]) await preparePiper();
    await speak('Bonjour. Je suis Louis, ton droïde de bureau.'); eco.on = was; mode = m;
  } finally { testing = false; }
}
$('voiceTest').onclick = testVoice;
const usd = (v) => v < 0.005 && v > 0 ? '< 0,01 $' : v.toFixed(2).replace('.', ',') + ' $';
function renderSpend() {
  const d = spend[today()] || { t0: 0, t1: 0, t2: 0, cost: 0 }, m = today().slice(0, 7);
  const ms = Object.entries(spend).filter(([k]) => k.startsWith(m)).reduce((a, [, x]) => ({ t0: a.t0 + x.t0, t1: a.t1 + x.t1, t2: a.t2 + x.t2, cost: a.cost + x.cost }), { t0: 0, t1: 0, t2: 0, cost: 0 });
  $('spend').innerHTML = `<div><b>${usd(d.cost)}</b>aujourd'hui</div><div><b>${usd(ms.cost)}</b>ce mois · plafond ${usd(+cfg.budget || 0)}</div>
    <div><b>${d.t0} · ${d.t1} · ${d.t2}</b>aujourd'hui : téléphone · gratuit · payant</div><div><b>${ms.t0} · ${ms.t1} · ${ms.t2}</b>ce mois : téléphone · gratuit · payant</div>`;
}
const TAGS = ['Téléphone', 'Gratuit', 'Payant'];
function renderJournal() {
  const esc = (x) => String(x || '').replace(/</g, '&lt;');
  $('journal').innerHTML = journal.length ? journal.slice(0, 40).map(e => { const h = new Date(e.t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    if (e.err && !e.heard) return `<li><span class="tag te">Erreur</span>${h} · ${esc(e.err)}</li>`;
    return `<li><span class="tag t${e.tier || 0}">${TAGS[e.tier || 0]}</span>${h} · « ${esc(e.heard)} »<br><span class="hint">${esc(e.who)}${e.model ? ' · ' + esc(e.model) : ''}${e.ms ? ' · ' + (e.ms / 1000).toFixed(1).replace('.', ',') + ' s' : ''}${e.cost ? ' · ' + usd(e.cost) : ''}${e.err ? ' · ⚠ ' + esc(e.err) : ''}${e.note ? ' · ↪ ' + esc(e.note) : ''}</span>${e.reply ? `<br>→ ${esc(e.reply)}` : ''}</li>`; }).join('')
    : '<li class="hint">Rien pour l’instant.</li>';
}
$('copyReport').onclick = async () => {
  const lines = journal.slice(0, 40).map(e => `${e.t.slice(5, 16).replace('T', ' ')} | ${TAGS[e.tier || 0]} | ${e.heard || ''} | ${e.who || ''} ${e.model || ''} | ${e.ms || ''} ms | ${e.cost ? e.cost.toFixed(5) + ' $' : ''} | ${e.err || ''} | ${e.note || ''} | ${e.reply || ''}`);
  const txt = `Rapport robot (${navigator.userAgent})\nVoix ${cfg.voiceEngine} / ${cfg.droid} · éco ${cfg.eco} · clés : gratuite ${!!cfg.keyFree}, Groq ${!!cfg.groqKey}, payante ${!!cfg.apiKey} · HA ${haReady()}\n` + lines.join('\n');
  try { await navigator.clipboard.writeText(txt); $('copyState').textContent = 'Copié ✓'; } catch { $('copyState').textContent = 'Copie impossible'; }
};
$('clearJournal').onclick = () => { journal = []; store.set('louis.journal', journal); renderJournal(); };
$('allExport').onclick = () => {
  const data = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('louis.')) data[k] = localStorage.getItem(k); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ louis: 1, date: new Date().toISOString(), data }, null, 1)], { type: 'application/json' }));
  a.download = `louis-sauvegarde-${today()}.json`; a.click();
};
$('allImport').onchange = async (e) => {
  try { const d = JSON.parse(await e.target.files[0].text()); if (!d.louis || !d.data) throw 0;
    if (!confirm('Remplacer tout ce qui est dans ce téléphone par cette sauvegarde ?')) return;
    for (const k in d.data) if (k.startsWith('louis.')) localStorage.setItem(k, d.data[k]);
    location.reload();
  } catch { alert('Ce fichier n’est pas une sauvegarde complète de Louis.'); } finally { e.target.value = ''; }
};
$('memExport').onclick = () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([memToMd()], { type: 'text/markdown' }));
  a.download = `louis-memoire-${today()}.md`; a.click();
};
$('memImport').onchange = async (e) => {
  try { const txt = await e.target.files[0].text();
    if (/^\s*\{/.test(txt)) { const d = JSON.parse(txt); if (Array.isArray(d.memory)) memory = d.memory.map(m => m.cat ? m : guessCat(m)); if (typeof d.fiche === 'string') cfg.fiche = d.fiche; saveMem(); saveCfg(); }
    else if (!applyMd(txt)) throw 0; else { saveMem(); }
    refreshSettings(); }
  catch { alert('Fichier invalide'); }
};
// « Voix au choix » : on passe d'une voix à l'autre et il la fait entendre tout de suite
for (const [id, d] of [['mlsPrev', -1], ['mlsNext', 1]]) $(id).onclick = () => { const n = typeof piperSpeakers === 'function' ? piperSpeakers() : 125; cfg.mlsSpk = (((cfg.mlsSpk || 0) + d) % n + n) % n; saveCfg(); refreshSettings(); testVoice(); };

// ---------- js/14-demarrage.js ----------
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
  const tl = $('wzTheme'); tl.innerHTML = '';
  for (const k in THEMES) { const b = document.createElement('button'); b.style.background = THEMES[k]; b.setAttribute('aria-label', THEME_NAMES[k]); if (k === cfg.theme) b.className = 'sel'; b.onclick = () => { cfg.theme = k; saveCfg(); applyTheme(); wzShow(wzStep); }; tl.appendChild(b); }
  radioList($('wzEyes'), [['led', 'Matrice LED', 'pixels lumineux, façon droïde'], ['classique', 'Classique', 'yeux dessinés lisses'], ['cyclope', 'Œil unique', 'un gros œil de dessin animé, avec paupières']], cfg.eyes, (v) => { pickEyes(v); wzShow(wzStep); });
}
function openWizard() { $('wiz').classList.add('on'); wzShow(0); }
$('wzName').oninput = () => { cfg.name = $('wzName').value.trim(); saveCfg(); };
$('wzCity').oninput = () => { cfg.city = $('wzCity').value.trim(); saveCfg(); ambient = null; ambientAt = 0; };
$('wzFiche').oninput = () => { cfg.fiche = $('wzFiche').value; saveCfg(); };
$('wzVoice').onclick = testVoice;
$('wzBack').onclick = () => wzShow(Math.max(0, wzStep - 1));
$('wzNext').onclick = () => {
  if (wzStep < 2) return wzShow(wzStep + 1);
  cfg.wizardDone = true; saveCfg(); $('wiz').classList.remove('on');
  if ($('start').style.display !== 'none') $('startBtn').click(); else { setEmotion('content', 2000); say(cfg.name ? `Ravi de te connaître, ${cfg.name} !` : 'C’est parti !', 2000); }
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
  keepAwake(); ensurePlay(); initMicCtx(); mode = 'sleep'; awake = true; stim(); setEmotion('content', 1500); say('Salut !', 1500);
  startCamera(); startWake(); initDroid(); preparePiper(); ambientWeather();
  if (!SR) setStatus('Gardez le doigt sur son visage pour lui parler');
};
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
if (location.hash === '#demo') window.robotDemo = { local, gameVoice, lifeVoice, geminiStream, reminders: () => reminders, parseWhen, festive, annivToday, veilleuse, getGame: () => game && game.name, scores: () => scores, bodyVoice, bodyMove, bodyMsg, startEco: (t) => startEco(t), memToMd, mdToMem, tidyMemory, memRemember, setEmotion, showSym, takePhoto, meteo, ambientWeather, eye, setMode: (m) => { mode = m; }, wake, sleepNow, setAmbient: (a) => { ambient = a; ambientAt = Date.now(); } };
