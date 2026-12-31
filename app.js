// Fichier assemblé automatiquement depuis js/ : ne pas modifier ici, modifier js/ puis lancer node outils/assembler.mjs
// ---------- js/00-appli.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Dans l'application Android (coquille Capacitor) ============
// La page est la même que dans Chrome ; dans l'appli, ce que la « WebView » ne sait pas faire passe par des modules natifs.
const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const plug = (n) => NATIVE && window.Capacitor.Plugins ? window.Capacitor.Plugins[n] : null;

// ---- L'oreille : la WebView n'a pas la reconnaissance vocale de Chrome, on branche celle d'Android à la place ----
// Même mode d'emploi que la reconnaissance du navigateur (lang, interimResults, start, stop, abort, onresult, onend, onerror),
// pour que le réveil et l'écoute éco marchent sans changer leur code.
if (NATIVE && !(window.SpeechRecognition || window.webkitSpeechRecognition) && plug('Ecoute')) {
  const E = plug('Ecoute');
  let actif = null, autorise = null;
  E.addListener('resultat', (d) => { if (actif && d.id === actif._id) actif._resultat(d.textes || [], !!d.final); });
  E.addListener('fin', (d) => { if (actif && d.id === actif._id) actif._fin(d.erreur); });
  class OreilleNative {
    constructor() { this.lang = 'fr-FR'; this.interimResults = false; this.continuous = false; this.maxAlternatives = 1; this.onresult = this.onend = this.onerror = null; this._id = -1; this._fini = false; this._dernier = null; }
    async start() {
      if (actif && actif !== this) actif.abort();
      actif = this; this._fini = false;
      if (autorise === null) { try { autorise = !!(await E.autorisation()).accorde; } catch { autorise = false; } }
      if (!autorise) { autorise = null; this.onerror && this.onerror({ error: 'not-allowed' }); return this._fin('not-allowed', true); }
      try { const r = await E.demarrer({ langue: this.lang, partiel: true, muet: true, alternatives: Math.max(1, this.maxAlternatives) }); this._id = r.id; }
      catch (e) { this.onerror && this.onerror({ error: 'audio-capture' }); this._fin('audio-capture', true); return; }
      clearTimeout(this._garde); this._garde = setTimeout(() => this._fin('no-speech'), 20000); // filet : jamais bloqué
    }
    stop() { if (actif === this) E.arreter().catch(() => {}); }
    abort() { if (actif !== this) return; this._dernier = null; E.annuler().catch(() => {}); this._fin('aborted'); }
    _resultat(textes, final) {
      clearTimeout(this._garde); this._garde = setTimeout(() => this._fin('no-speech'), 20000);
      const res = textes.slice(0, Math.max(1, this.maxAlternatives)).map(t => ({ transcript: t, confidence: 0.9 }));
      res.isFinal = final; this._dernier = final ? null : res;
      this.onresult && this.onresult({ resultIndex: 0, results: [res] });
    }
    _fin(erreur, deja) {
      if (this._fini) return; this._fini = true; clearTimeout(this._garde);
      if (this._dernier && erreur !== 'aborted') { const r = this._dernier; r.isFinal = true; this._dernier = null; this.onresult && this.onresult({ resultIndex: 0, results: [r] }); }
      if (erreur && !deja && erreur !== 'aborted' && this.onerror) this.onerror({ error: erreur });
      if (actif === this) actif = null;
      this.onend && this.onend();
    }
  }
  window.SpeechRecognition = OreilleNative;
}

// ---- Mises à jour ----
// Le code de Belzé vient de belzebuth.vercel.app : il est à jour à chaque ouverture. Seule la coquille (modules natifs)
// demande de télécharger une nouvelle APK, publiée par GitHub dans les « Releases » du dépôt.
const APK_REPO = 'jey-progbrico/belzebuth';
async function appInfo() { try { return await plug('App').getInfo(); } catch { return null; } }
async function latestApk() {
  const r = await fetch(`https://api.github.com/repos/${APK_REPO}/releases?per_page=15`, { headers: { Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error('GitHub ' + r.status);
  for (const rel of await r.json()) {
    const m = /^apk-(\d+)$/.exec(rel.tag_name || ''), a = (rel.assets || []).find(x => /\.apk$/i.test(x.name));
    if (m && a && !rel.draft) return { build: +m[1], url: a.browser_download_url, date: rel.published_at };
  }
  return null;
}
// renvoie { appli, derniere } : la version installée et la dernière publiée (null si on n'est pas dans l'appli)
async function apkStatus() {
  if (!NATIVE) return null;
  const info = await appInfo(), cur = info ? +info.build || 0 : 0;
  let last = null; try { last = await latestApk(); } catch {}
  return { cur, last, nouvelle: !!(last && last.build > cur) };
}
function reloadLatest() {
  (async () => { try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); } catch {} location.reload(); })();
}

// ---- Réveil hors ligne (écran éteint, modèle belze.onnx dans l'appli Android) ----
if (NATIVE && plug('Reveil')) {
  plug('Reveil').addListener('reveil', () => {
    if (typeof wake === 'function') wake();
    setTimeout(() => {
      if ((typeof ws !== 'undefined' && ws) || (typeof eco !== 'undefined' && eco.on)) return;
      if (typeof startSession === 'function') startSession();
    }, 350);
  });
}
async function syncWakeBg(on) {
  if (!NATIVE || !plug('Reveil')) return { ok: false, erreur: 'mets d’abord l’appli à jour' };
  try { return await plug('Reveil').activer({ actif: !!on }); }
  catch (e) { return { ok: false, erreur: String(e && e.message || e).slice(0, 80) }; }
}

// ---------- js/01-reglages-memoire.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Réglages & mémoire ============
const DEFAULTS = { apiKey: '', keyFree: '', groqKey: '', openrouterKey: '', budget: 2, model: 'gemini-3.1-flash-live-preview', fiche: '', idleSec: 12, wake: true, wakeBg: false, subs: false, half: true, mirror: false, clock: true, 
  theme: 'ambre', city: '', eco: true, geminiModel: '', groqModel: '', openrouterModel: '', customAiUrl: '', customAiKey: '', customAiModel: '', customAiMode: 'off', name: '', wizardDone: false, bodySim: false, bodyAuto: true, bodyLeds: true, bodyFollow: true, bodyFollowInv: false, btnVrai: 5, btnFaux: 3, camera: true, seeExpr: true, seeGest: true, seeVisit: true, seeMove: true, seeLight: true, seeObj: true, seeAI: false, seeAIMin: 10, pause: 'normal', pMetier: '', pPassions: '', pProjets: '', pTon: '', haUrl: '', haToken: '', morning: true, annivs: '', ear: 'navigateur', llm: 'off', llmSize: 'leger', iris: 'turquoise', lid: 'olive', sex: 'homme' };
const THEMES = { ambre: '#FFB547', cyan: '#4FE3FF', menthe: '#5CF2B0', lilas: '#C4A0FF', corail: '#FF8A6B', blanc: '#E8F1FF' };
// reprise des données de Louis (l'ancien nom) : copiées une fois vers les clés belze.*
try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('louis.')) { const n = 'belze.' + k.slice(6); if (localStorage.getItem(n) === null) localStorage.setItem(n, localStorage.getItem(k)); } } } catch {}
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
let cfg = { ...DEFAULTS, ...store.get('belze.cfg', {}) };
const customAiReady = () => !!(cfg.customAiMode && cfg.customAiMode !== 'off' && cfg.customAiUrl);
const hasBrain = () => !!(cfg.keyFree || cfg.apiKey || cfg.groqKey || cfg.openrouterKey || customAiReady());
// anciens réglages retirés (05/12) : on les efface pour garder un fichier propre
for (const k of ['droid', 'eyes', 'mouth', 'bips', 'perso', 'bavard', 'needs', 'fetes', 'kid', 'kidBed', 'kidPin', 'voiceEngine', 'mlsSpk', 'voice', 'voices', 'maleVoice', 'maleFixed', 'cerebrasKey', 'cerebrasModel']) delete cfg[k];
if (cfg.haToken && !cfg.haUrl) cfg.haUrl = location.origin + '/ha'; // ancien réglage : relais personnel
if ((cfg.v || 0) < 2) { cfg.v = 2; cfg.subs = false; cfg.eco = true; if (/3\.8/.test(cfg.model)) cfg.model = DEFAULTS.model; store.set('belze.cfg', cfg); }
let memory = store.get('belze.memory', []);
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
if (memory.some(m => !m.cat)) { memory = memory.map(m => m.cat ? m : guessCat(m)); store.set('belze.memory', memory); store.set('belze.memAutoTidy', 1); }
let memStamp = store.get('belze.memStamp', 0);
function saveMem(fromFile) { store.set('belze.memory', memory); if (!fromFile) { memStamp = Date.now(); store.set('belze.memStamp', memStamp); scheduleMemFile(); } }

// ---- Fichier mémoire « belze-memoire.md » sur le téléphone ----
const FSA = 'showSaveFilePicker' in window && 'showOpenFilePicker' in window;
const idb = (mode, fn) => new Promise((ok, ko) => { const r = indexedDB.open('belze', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onerror = () => ko(r.error); r.onsuccess = () => { const tx = r.result.transaction('kv', mode), st = tx.objectStore('kv'), q = fn(st); tx.oncomplete = () => ok(q && q.result); tx.onerror = () => ko(tx.error); }; });
let memFile = null, memFileState = FSA ? 'none' : 'unsupported', memFileAt = 0, memFileTimer = null;
const fileTypes = [{ description: 'Mémoire de Belzé', accept: { 'text/markdown': ['.md'] } }];
function memToMd() {
  const L = ['# Mémoire de Belzé', '', '> Fichier tenu à jour par Belzé. Tu peux le lire et le modifier : il le relit au démarrage.', `> Dernière mise à jour : ${new Date().toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}`, '', '## Ma fiche'];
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
    memFileState = 'ok'; memFileAt = Date.now(); memStamp = memFileAt; store.set('belze.memStamp', memStamp); store.set('belze.memFileOk', memFileAt); paintMemFile();
  } catch (e) { memFileState = 'error'; paintMemFile(); logEx({ err: 'fichier mémoire : ' + String(e.message || e).slice(0, 120) }); }
}
async function useMemFile(handle, readIt) {
  memFile = handle; await idb('readwrite', st => st.put(handle, 'memFile'));
  if (readIt) { const f = await handle.getFile(); applyMd(await f.text()); }
  await writeMemFile(); refreshSettings();
}
async function createMemFile() {
  try { await useMemFile(await showSaveFilePicker({ suggestedName: 'belze-memoire.md', types: fileTypes }), false); } catch {}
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
    if (f.lastModified > memStamp + 3000 && f.size) { applyMd(await f.text()); memStamp = f.lastModified; store.set('belze.memStamp', memStamp); }
    memFileState = 'ok'; memFileAt = f.lastModified; paintMemFile(); refreshSettings();
  } catch (e) { memFileState = 'error'; paintMemFile(); }
}
function paintMemFile() {
  const box = $('memFileBox'), foot = $('memFileFoot'), wz = $('wzMemBox'); if (!box) return;
  const at = memFileAt ? new Date(memFileAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
  let html = '', ft = '';
  const n = memory.length, here = `<div class="sx-row"><span class="sx-lbl">Dans le téléphone</span><span class="sx-val">${n} souvenir${n > 1 ? 's' : ''} ✓</span></div>`;
  const get = `<button class="sx-row sx-link" data-mf="open">Récupérer mes souvenirs depuis une copie</button>`;
  if (memFileState === 'unsupported') { html = here; ft = 'Belzé garde ses souvenirs dans le téléphone. Ce navigateur ne permet pas de tenir une copie à jour dans un fichier : utilise « Sauvegarder tout » en bas de cette page de temps en temps.'; }
  else if (memFileState === 'ok') { html = here + `<div class="sx-row"><span class="sx-lbl">Copie de secours</span><span class="sx-val">à jour ✓ ${at}</span></div>` + get; ft = 'Belzé se sert des souvenirs gardés dans le téléphone, et en recopie une copie de secours dans le fichier belze-memoire.md. Si un jour ils disparaissent (données de Chrome effacées, nouveau téléphone), touche « Récupérer mes souvenirs depuis une copie » et choisis ce fichier.'; }
  else if (memFileState === 'needperm') { html = here + `<button class="sx-row sx-link" data-mf="perm">Mettre la copie de secours à jour<span class="sx-val">à faire</span></button>` + get; ft = 'Tes souvenirs sont bien dans le téléphone. Seule la copie de secours (le fichier) attend : Chrome demande l’accès à chaque ouverture, alors Belzé ne le redemande tout seul qu’une fois par semaine. Touche le bouton pour la mettre à jour maintenant.'; }
  else if (memFileState === 'error') { html = here + `<div class="sx-row"><span class="sx-lbl">Copie de secours introuvable</span></div><button class="sx-row sx-link" data-mf="create">Créer une nouvelle copie de secours</button>` + get; ft = 'Le fichier a peut-être été déplacé ou supprimé. Tes souvenirs sont toujours dans le téléphone.'; }
  else { html = here + `<button class="sx-row sx-link" data-mf="create">Créer une copie de secours<span class="sx-val">recommandé</span></button>` + get; ft = 'Belzé garde ses souvenirs dans le téléphone. Si tu effaces les données de Chrome ou si tu changes de téléphone, ils disparaissent : une copie de secours (un fichier, par exemple dans Documents) permet de tout récupérer.'; }
  box.innerHTML = html; foot.textContent = ft;
  if (wz) { wz.innerHTML = memFileState === 'ok' ? `<div class="sx-row"><span class="sx-lbl">Copie de secours</span><span class="sx-val">✓</span></div>` : memFileState === 'unsupported' ? `<div class="sx-row"><span class="sx-lbl hint">Mémoire gardée dans le navigateur</span></div>` : `<button class="sx-row sx-link" data-mf="create">Créer une copie de secours de ses souvenirs</button><button class="sx-row sx-link" data-mf="open">Récupérer mes souvenirs depuis une copie</button>`; }
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-mf]'); if (!b) return; const a = b.dataset.mf; if (a === 'create') createMemFile(); else if (a === 'open') openMemFile(); else resumeMemFile(true); });

// ---- Rangement de la mémoire (fusion, regroupement, tri) par l'IA ----
async function tidyMemory(manual) {
  if (memory.length < 2) return manual ? 'rien à ranger' : '';
  const body = { contents: [{ role: 'user', parts: [{ text: `Voici la mémoire d'un compagnon de bureau sur son utilisateur${cfg.name ? ' (' + cfg.name + ')' : ''}, en JSON. Range-la :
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
    store.set('belze.memory.bak', { t: Date.now(), memory }); memory = list; saveMem();
    store.set('belze.memTidyAt', Date.now()); addSpend(tier, cost);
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
const statusEl = $('status'), subsEl = $('subs'), cardEl = $('card'), timerEl = $('timer'), jeuxEl = $('jeux');
const setStatus = (t) => { statusEl.textContent = t || ''; };
const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
function mix(c, to, k) { // mélange une couleur (#rrggbb ou rgb(...)) vers le blanc (to=255) ou le noir (to=0)
  let r, g, b; const m = /^rgb/.test(c) ? c.match(/\d+/g).map(Number) : null;
  if (m) [r, g, b] = m; else { const n = parseInt(c.slice(1), 16); r = n >> 16; g = (n >> 8) & 255; b = n & 255; }
  const h = (v) => Math.round(lerp(v, to, k)).toString(16).padStart(2, '0');
  return '#' + h(r) + h(g) + h(b);
}

// ============ Le visage ============
// Humeurs : ce que la pupille et les effets de l'œil en retiennent (les paupières suivent la table CYC plus bas)
// pupil : taille de la pupille · color : teinte de l'iris · heart / spiral : pupille en cœur / en spirale · lookUp : regard en l'air
const EMO = {
  neutre:    { pupil: 1.0 },
  content:   { pupil: 1.0 },
  rire:      { pupil: 1.0 },
  triste:    { pupil: 1.1, color: '#6FA8FF' },
  surpris:   { pupil: 0.6 },
  colere:    { pupil: 0.8, color: '#FF5A4A' },
  fatigue:   { pupil: 1.0 },
  amoureux:  { pupil: 1.0, color: '#FF4F8B', heart: 1 },
  malicieux: { pupil: 0.9, color: '#C08CFF' },
  reflechit: { pupil: 0.9, lookUp: 1 },
  etourdi:   { pupil: 1.0, spiral: 1, color: '#9FF5C8' },
  confus:    { pupil: 0.8 },
  sceptique: { pupil: 0.9 },
  dort:      { pupil: 1.0 }
};
const NUM = ['pupil'];
let awake = true, lastStim = 0, nextIdle = 0, deepSleep = false, dimmed = false;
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
// au-delà de 2 pixels par point, l'œil n'est pas plus net à l'œil nu, mais le téléphone dessine 2 fois plus (S23 : 3) : on plafonne à 2
const DPR = () => Math.min(window.devicePixelRatio || 1, 2);
function resize() { const r = DPR(); canvas.width = innerWidth * r; canvas.height = innerHeight * r; ctx.setTransform(r, 0, 0, r, 0, 0); }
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
function say(txt, ms = 1900) { parts = parts.filter(p => p.type !== 'bubble'); spawn('bubble', { txt, life: ms }); }
function drawParts(now) {
  const f = fx();
  parts = parts.filter(p => now - p.born < p.life);
  for (const p of parts) {
    const t = (now - p.born) / p.life; if (t < 0) continue;
    ctx.save();
    switch (p.type) {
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
const IRIS_COLORS = { turquoise: '#2BB3A3', ambre: '#E59A2B', bleu: '#3557C8', ciel: '#4FA3E0', vert: '#4CAF50', jade: '#2E8B6E', violet: '#8E5BD8', rose: '#E0567A', rouge: '#C8322B', orange: '#F07A1E', or: '#D8B43A', noisette: '#8A5A2B', acier: '#6F8496', glace: '#A9D6E5', citron: '#C9D42A', nuit: '#1E2A6B' };
const LID_COLORS = { olive: '#7F9A4A', kaki: '#6F7442', mousse: '#4F6B3A', anthracite: '#3A3D40', perle: '#B9BEB6', sable: '#C8A878', cuivre: '#A8623A', brique: '#8E3B2E', bordeaux: '#7A2E3A', prune: '#5E4A7A', nuit: '#2C3E66', petrole: '#245A63', ardoise: '#56606B', rosepeau: '#C98E84', or: '#A98A3C', noir: '#222222' };
const IRIS_NAMES = { turquoise: 'Turquoise', ambre: 'Ambre', bleu: 'Bleu', ciel: 'Ciel', vert: 'Vert', jade: 'Jade', violet: 'Violet', rose: 'Rose', rouge: 'Rouge', orange: 'Orange', or: 'Or', noisette: 'Noisette', acier: 'Acier', glace: 'Glace', citron: 'Citron', nuit: 'Nuit' };
const LID_NAMES = { olive: 'Olive', kaki: 'Kaki', mousse: 'Mousse', anthracite: 'Anthracite', perle: 'Perle', sable: 'Sable', cuivre: 'Cuivre', brique: 'Brique', bordeaux: 'Bordeaux', prune: 'Prune', nuit: 'Bleu nuit', petrole: 'Pétrole', ardoise: 'Ardoise', rosepeau: 'Rose', or: 'Vieil or', noir: 'Noir' };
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
    const T = 180, r = DPR(), cv = document.createElement('canvas'); cv.width = cv.height = Math.round(T * r);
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
  const r = DPR(), key = 'rim' + Math.round(R) + lid + r;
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
  if (now < eye.winkUntil) blinkK = Math.max(blinkK, 0.9); // clin d'œil : avec un seul œil, c'est un clignement appuyé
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
  const iris = /^#/.test(cfg.iris || '') ? cfg.iris : IRIS_COLORS[cfg.iris] || IRIS_COLORS.turquoise, lid = /^#/.test(cfg.lid || '') ? cfg.lid : LID_COLORS[cfg.lid] || LID_COLORS.olive;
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
  // symbole des jeux (pierre, feuille, ciseaux, chiffres, ok…) : la pupille s'ouvre en grand et le montre
  const sym = now < eye.symUntil ? eye.sym : (mode === 'think' && eye.thinkAt && now - eye.thinkAt > 900 ? 'charge' : '');
  cyc.symK = lerp(cyc.symK || 0, sym && sym !== 'plein' ? 1 : 0, 0.25);
  const pr = lerp(ir * 0.44 * c.pupil * (1 + Math.sin(now / 900) * 0.025), ir * 0.8, cyc.symK);
  ctx.fillStyle = '#08090A';
  if (c.heart) { heartPath(0, 0, pr * 1.6); ctx.fill(); }
  else if (c.spiral) { ctx.strokeStyle = '#08090A'; ctx.lineWidth = R * 0.05; ctx.beginPath(); for (let a = 0; a < Math.PI * 6; a += 0.15) { const rr = a / (Math.PI * 6) * ir * 0.8, px = Math.cos(a + now / 150) * rr, py = Math.sin(a + now / 150) * rr; a ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
  else { const pg = ctx.createRadialGradient(0, 0, pr * 0.6, 0, 0, pr * 1.15); pg.addColorStop(0, '#08090A'); pg.addColorStop(0.85, '#08090A'); pg.addColorStop(1, 'rgba(8,9,10,0)'); ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(0, 0, pr * 1.15, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  if (sym && sym !== 'plein' && cyc.symK > 0.6) {
    ctx.save(); ctx.translate(ix, iy); ctx.globalAlpha = (cyc.symK - 0.6) / 0.4;
    const GLY = { pierre: '✊', feuille: '✋', ciseaux: '✌️', ok: '✓', erreur: '✕' };
    if (sym === 'charge') { ctx.strokeStyle = '#F2EEE4'; ctx.lineWidth = ir * 0.1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, ir * 0.42, now / 160, now / 160 + 4.2); ctx.stroke(); }
    else { const g = GLY[sym] || (sym[0] === 'n' ? sym.slice(1) : ''); ctx.fillStyle = '#F2EEE4'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `${/^\d$/.test(g) || g === '✓' || g === '✕' ? 700 : 400} ${Math.round(ir * (/^\d$/.test(g) ? 1.05 : 0.95))}px system-ui`; ctx.fillText(g, 0, ir * 0.04); }
    ctx.restore();
  }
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
// ============ Heure, météo et date quand il dort : à côté de l'œil, jamais par-dessus ============
function drawClock(now, Wv, Hv, portrait) {
  const d = new Date(), hm = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const date = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }), wTxt = ambient ? `${ambient.temp}°` : '';
  const ink = '#E9E3D3', soft = 'rgba(233,227,211,0.55)';
  let x, yT, yW, yD, big, mid, small;
  if (!portrait) { x = Wv * 0.7; big = Math.min(Hv * 0.3, Wv * 0.13); mid = big * 0.36; small = Math.min(Hv * 0.06, 22); yT = Hv * 0.42; yW = Hv * 0.66; yD = Hv * 0.8; }
  else { x = Wv / 2; big = Math.min(Wv * 0.24, Hv * 0.12); mid = big * 0.38; small = Math.min(Wv * 0.05, 22); yT = Hv * 0.6; yW = Hv * 0.72; yD = Hv * 0.81; }
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = ink; ctx.font = `300 ${Math.round(big)}px system-ui`; ctx.fillText(hm, x, yT);
  if (ambient) {
    ctx.font = `300 ${Math.round(mid)}px system-ui`; const tw = ctx.measureText(wTxt).width, ir = mid * 0.55, gap = mid * 0.35, x0 = x - (ir * 2 + gap + tw) / 2;
    ctx.save(); ctx.globalAlpha = 0.85; wIcon(ambient.cond, x0 + ir, yW, ir, now / 1000); ctx.restore();
    ctx.textAlign = 'left'; ctx.fillStyle = ink; ctx.fillText(wTxt, x0 + ir * 2 + gap, yW); ctx.textAlign = 'center';
  }
  ctx.font = `400 ${Math.round(small)}px system-ui`; ctx.fillStyle = soft; ctx.fillText(date, x, yD);
  ctx.restore();
}
function draw(now) {
  // cadence selon ce qu'il fait (l'écran du S23 tourne à 120 Hz : inutile de dessiner aussi vite)
  // en conversation ou en jeu : 60 images/s ; éveillé sans rien faire : 30 ; endormi : 20 ; personne depuis 10 min : 10, lumière baissée
  const wizOpen = $('wiz').classList.contains('on'), lonely = !wizOpen && mode === 'sleep' && !game && now - eye.faceSeen > 600000 && now - lastStim > 600000;
  const fgap = wizOpen || game || (mode !== 'sleep' && mode !== 'off') ? 15 : lonely ? 95 : !awake ? 48 : 32;
  if (now - lastFrame < fgap) { requestAnimationFrame(draw); return; }
  if (lonely !== dimmed) { dimmed = lonely; canvas.style.transition = 'opacity 2s'; canvas.style.opacity = lonely ? '0.45' : '1'; } // écran OLED : moins de lumière = moins de batterie
  lastFrame = now;
  const Wv = innerWidth, Hv = innerHeight;
  ctx.clearRect(0, 0, Wv, Hv);
  if (now > eye.emoUntil) eye.emo = baseEmotion();
  const target = EMO[eye.emo];
  for (const k of NUM) eye.cur[k] = lerp(eye.cur[k], target[k], 0.16);
  for (const k of ['color', 'heart', 'spiral', 'lookUp']) eye.cur[k] = target[k];
  idleTick(now);
  const wizOn = $('wiz').classList.contains('on'), sleeping = !wizOn && (mode === 'off' || (mode === 'sleep' && !awake));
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
  const weatherOn = weather && now < weather.until, cardOn = cardEl.classList.contains('on') || jeuxEl.classList.contains('on'), panel = weatherOn || cardOn, portrait = Hv > Wv;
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
  {
    // l'œil prend toute la hauteur ; endormi avec l'heure, il se range à gauche (ou en haut) et l'heure se met à côté
    const side = !panel && sleeping && cfg.clock;
    let R;
    if (panel) R = W * 1.1 / 1.22;
    else if (side) { R = (portrait ? Math.min(Wv * 0.34, Hv * 0.2) : Math.min(Hv * 0.4, Wv * 0.24)) / 1.22; cx = portrait ? Wv / 2 + eye.lookX * Wv * 0.03 : Wv * 0.29 + eye.lookX * Wv * 0.02; cy = (portrait ? Hv * 0.27 : Hv * 0.5) + breathe; }
    else { R = Math.min(Hv * 0.445, Wv * (portrait ? 0.44 : 0.36)) / 1.22; cy += Hv * 0.08; }
    eye.face = { x: cx, y: cy, W: R * 0.8, H: R, gap: R * 0.5, R };
    drawCyclops(cx, cy, R, blinkK, now);
    if (mode === 'think' || mode === 'connecting') { ctx.save(); ctx.fillStyle = color; for (let k = 0; k < 3; k++) { const ph = Math.sin(now / 160 - k * 0.9); ctx.globalAlpha = ph > 0.2 ? 1 : 0.35; ctx.beginPath(); ctx.arc(cx + R * 1.45 + k * R * 0.16, cy + R * 0.9 - Math.max(0, ph) * R * 0.04, R * 0.04, 0, Math.PI * 2); ctx.fill(); } ctx.restore(); }
  }
  if (mode === 'listen') { // petites barres qui montrent qu'il entend
    ctx.save(); ctx.fillStyle = color; ctx.globalAlpha = 0.8;
    const cyc1 = !panel, by = cyc1 ? cy + eye.face.R * 0.95 : cy + H * 1.25, bx = cyc1 ? cx + eye.face.R * 1.6 : cx;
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
  } catch (e) { console.warn('Caméra / suivi indisponible', e); if (NATIVE && !camStream && !startCamera.again) { startCamera.again = true; setTimeout(startCamera, 4000); } } // appli : la première fois, l'autorisation arrive après la demande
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
      if (back && mode === 'sleep' && !deepSleep) { awake = true; stim(); helloAt = now; setEmotion('content', 1800); eye.hop = now; say(pick(['Ah. Te revoilà.', 'Tiens, le retour du fugitif.', 'Je commençais presque à être bien.']), 2000); }
      else if (!awake && mode === 'sleep') { if (!deepSleep) wake(); }
      else stim();
      if (!eye.faceSince || away > 3000) eye.faceSince = now;
      eye.faceSeen = now; lastFace = { x: eye.tx, y: eye.ty, size: f.w, t: now };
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
  if (winkFrames >= 2 && cooled('wink', 4000)) { eye.winkSide = bl > br ? 'L' : 'R'; eye.winkUntil = now + 600; setEmotion('malicieux', 1500); return; }
  if (jawSince && now - jawSince > 1400 && cooled('yawn', 30000)) { jawSince = 0; setEmotion('fatigue', 3500); say(pick(['Arrête de bâiller, c’est contagieux, bon sang.', 'Ferme ta bouche, je vois tes amygdales.']), 2200); return; }
  if (jaw > 0.45 && brow > 0.45 && cooled('surp', 8000)) { setEmotion('surpris', 1500); eye.hop = now; return; }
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
    if (turns >= 2 && !busy() && cooled('wave', 15000)) { palmX = []; setEmotion('content', 2000); eye.hop = now; say(pick(['Oui, oui, je t’ai vu.', 'Coucou, coucou. Voilà, t’es content ?', 'Range ta main, on n’est pas sur un quai de gare.']), 2000); }
    return;
  }
  if (busy() || held < (name === 'Closed_Fist' ? 350 : 600)) return;
  if (name === 'Thumb_Up' && eco.on && mode === 'listen' && held > 400 && cooled('thumbSend', 3000) && ecoSendNow()) return;
  if (name === 'Thumb_Up' && cooled('thumb', 8000)) { setEmotion('content', 2000); showSym('ok', 1200); }
  else if (name === 'Thumb_Down' && cooled('thumbd', 8000)) { setEmotion('triste', 2000); }
  else if (name === 'ILoveYou' && cooled('love', 10000)) { setEmotion('amoureux', 2500); pHearts && pHearts(4); }
  else if (name === 'Closed_Fist' && cooled('fist', 10000)) { setEmotion('surpris', 500); eye.hop = now; setTimeout(() => { setEmotion('malicieux', 1500); say(pick(['Check. Doucement, je suis fragile.', 'Poing contre écran. Quelle intimité.']), 1800); }, 500); }
  else if (name === 'Pointing_Up' && cooled('point', 10000)) { setEmotion('reflechit', 1800); eye.ty = -0.9; }
  else if (name === 'Victory' && held > 1000 && cooled('victory', 25000) && mode === 'sleep') { say('Une photo ? Bon. Essaie d’avoir l’air intelligent.', 2000); takePhoto(); }
}
// ---- Visite, départ ----
let faceCount = 0, faceCountSince = 0, alone = 0, presentSince = 0;
function seePeople(n, now) {
  if (n !== faceCount) { faceCount = n; faceCountSince = now; }
  const stable = now - faceCountSince > 900;
  if (n >= 1 && !presentSince) presentSince = now;
  if (!stable) return;
  if (n <= 1) alone = alone || now;
  if (cfg.seeVisit && n >= 2 && alone && now - alone > 20000 && !busy() && cooled('visit', 180000)) { alone = 0; setEmotion('surpris', 900); eye.hop = now; setTimeout(() => { setEmotion('content', 2000); say(pick(['Super, du monde. Personne ne m’a prévenu.', 'Bonjour la compagnie. Essuyez vos pieds.', 'Encore des gens. Formidable.']), 2200); }, 800); }
  if (n >= 2) alone = 0;
  if (cfg.seeVisit && n === 0 && presentSince && now - presentSince > 15000 && !busy() && cooled('leave', 120000)) { presentSince = 0; setTimeout(() => { if (faceCount === 0 && !busy()) setEmotion('triste', 1800); }, 1500); }
  if (n === 0) presentSince = 0;
}
// ---- Objets et animaux ----
const OBJ_FR = { cat: ['Un chat. Lui au moins, il me comprend.', 'Le chat. Mon seul vrai collègue.'], dog: ['Un chien. Qu’il ne bave pas sur mon écran.', 'Oh non, un toutou plein de poils.'], bird: ['Un oiseau ? Qu’il ne fiente pas sur moi.'], cup: ['Encore un café ? Tu vas trembler comme une feuille.', 'Et moi, on m’offre rien ?'], 'cell phone': ['Un autre téléphone ? Il y a un démon dedans aussi ? Non ? Alors range-le.'], book: ['Tu lis ? Miracle.'], laptop: ['Ah, le travail. Bon courage, moi je regarde.'], 'teddy bear': ['Une peluche ? À ton âge ?'], banana: ['Une banane. Je ne ferai aucune blague. Si, peut-être une.'], apple: ['Une pomme. Que c’est sain, que c’est triste.'], pizza: ['De la pizza, et pas une part pour moi.'], cake: ['Du gâteau ! Et pour ma pomme, que dalle.'], scissors: ['Pose ces ciseaux, tu me fais peur.'], bottle: ['Bois un coup, t’as une tête de cactus.'], 'wine glass': ['Santé. Pas trop, hein, après tu chantes.'], remote: ['La télécommande. Adieu, conversation.'] };
function reactObjects(r) {
  const seen = (r.detections || []).map(d => d.categories && d.categories[0]).filter(c => c && OBJ_FR[c.categoryName]);
  if (!seen.length || !cooled('objAny', 120000)) return;
  const c = seen.find(x => cooled('obj_' + x.categoryName, 600000));
  if (!c) { cool.objAny = 0; return; }
  const animal = ['cat', 'dog', 'bird'].includes(c.categoryName);
  setEmotion(animal ? 'amoureux' : 'surpris', 1800); eye.hop = performance.now(); say(pick(OBJ_FR[c.categoryName]), 1800);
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
    if (darkSince && luma < 22 && now - darkSince > 1200 && awake && mode === 'sleep' && cooled('dark', 60000)) { darkSince = 0; setEmotion('fatigue', 2500); say('Enfin le noir. Bonne nuit, et pas un bruit.', 2000); setTimeout(() => { if (mode === 'sleep') { awake = false; stim(); } }, 2500); }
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
  // en mode direct (celui que Jérémy préfère), ses phrases spontanées prennent la même voix naturelle ; sinon Pierre / Siwis
  if (!cfg.eco && (cfg.keyFree || cfg.apiKey)) { try { await naturalSay(text); if (mode === 'speak') mode = 'sleep'; return; } catch (e) { logEx({ err: 'voix naturelle : ' + e.message }); } }
  try { if (voiceReady()) { playBuf(await piperBuf(text)); await waitSpoken(); } else say(text, 3000); } catch { say(text, 3000); }
  if (mode === 'speak') mode = 'sleep';
}
setInterval(async () => {
  if (!cfg.seeAI || !camStream || mode !== 'sleep' || !awake || deepSleep) return;
  if (Date.now() - lastAiLook < (cfg.seeAIMin || 10) * 60000) return;
  if (performance.now() - eye.faceSeen > 30000) return; // seulement s'il y a quelqu'un
  const h = new Date().getHours(); if (h >= 23 || h < 7) return;
  lastAiLook = Date.now(); const img = grabFrame(); if (!img) return;
  const r = await visionAsk("Fais une remarque spontanée, gentille et curieuse sur ce que tu vois (une seule phrase, 14 mots maximum), comme un démon enfermé dans un téléphone qui observe la pièce. S'il n'y a rien d'intéressant, réponds seulement : RIEN.", img);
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
  for (const n of [3, 2, 1]) { showSym('n' + n, 700); await wait(700); }
  let blob = null;
  try { if ('ImageCapture' in window) blob = await Promise.race([new ImageCapture(track).takePhoto(), wait(2500).then(() => null)]); } catch {}
  if (!blob && video.videoWidth) { const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight; c.getContext('2d').drawImage(video, 0, 0); blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92)); }
  flashAt = performance.now(); shutter(); if (navigator.vibrate) navigator.vibrate(30);
  if (!blob) return false;
  const d = new Date(), p = (x) => String(x).padStart(2, '0');
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `Belze_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.jpg`;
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
// ============ Réveil par « Belzébuth » ou « Belzé » ============
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, recWanted = false;
function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
// texte déjà sans accents : Belzébuth, Belzébut, Belzébul, « belle zébu », Belzé, « bel zé »…
const WAKE_RE = /\b(bel+e?[ -]?ze?bu(?:th|t|l|te|the)?|bel+e?[ -]?ze|belzer|belse)\b/;
const WAKE_RAW = /^.*?\b(?:bel+e?[ -]?z[eéè]?bu(?:th|t|l|te|the)?|bel+e?[ -]?z[eéè]|belzer|belse)(?=[\s,.!?]|$)[\s,.!?]*/i;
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
        const raw = ev.results[i][0].transcript.replace(WAKE_RAW, '');
        if (!heardAt) { heardAt = Date.now(); wake(); setEmotion('surpris', 900); pBang('!'); fallback = setTimeout(() => { stopWake(); startSession(lastRaw); }, 1800); }
        lastRaw = raw.length > 2 ? raw : '';
        if (ev.results[i].isFinal) { clearTimeout(fallback); stopWake(); startSession(lastRaw); return; }
      }
    }
  };
  const me = rec;
  rec.onend = () => { if (rec !== me) return; rec = null; if (recWanted && mode === 'sleep') setTimeout(startWake, 400); };
  rec.onerror = (e) => { if (e.error === 'not-allowed') { recWanted = false; setStatus('Micro refusé : je suis sourd, pour le réveil'); } else if (!['no-speech', 'aborted'].includes(e.error) && Date.now() - wakeErrAt > 60000) { wakeErrAt = Date.now(); logEx({ err: 'réveil vocal : ' + e.error }); } };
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
// ---- Effet de voix (Web Audio) : toute la voix du téléphone passe par ici (effet « grave » ou aucun) ----
const DROIDS = {
  // naturelle (voix de femme) ; grave (voix d'homme) : plus basse, débit compensé dans Piper, un peu de coffre
  aucun: { wet: 0, pitch: 100, metal: 0, ring: 0, crush: 0, radio: 0 },
  grave: { wet: 100, pitch: 86, metal: 0, ring: 0, crush: 0, radio: 0, clean: 1, chest: 4, drive: 0.4, lp: 9500, presence: 0 }
};
let fxNow = ''; // effet imposé pendant une écoute dans les réglages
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
    n.chest = ac.createBiquadFilter(); n.chest.type = 'lowshelf'; n.chest.frequency.value = 220; n.chest.gain.value = 0;
    n.comp = ac.createDynamicsCompressor(); n.comp.threshold.value = -20; n.comp.ratio.value = 4; n.master = ac.createGain(); n.master.gain.value = 1.15;
    n.input.connect(n.dry); n.dry.connect(n.comp); n.input.connect(n.hp); n.hp.connect(n.ringIn);
    n.ringIn.connect(n.ringClean); n.ringIn.connect(n.ringMod); n.ringClean.connect(n.ringOut); n.ringMod.connect(n.ringOut);
    n.ringOut.connect(n.combIn); n.combIn.connect(n.combDry); n.combIn.connect(n.delay); n.delay.connect(n.fb); n.fb.connect(n.delay); n.delay.connect(n.combOut);
    n.combDry.connect(n.crush); n.combOut.connect(n.crush); n.crush.connect(n.drive); n.drive.connect(n.peak); n.peak.connect(n.lp); n.lp.connect(n.chest); n.chest.connect(n.wet); n.wet.connect(n.comp);
    n.comp.connect(n.master); n.master.connect(analyser);
    droid = n; applyDroid();
  }).catch(e => { logEx({ err: 'effet de voix : ' + e.message }); });
  return droidP;
}
const droidFx = () => DROIDS[fxNow || curVoice().fx] || DROIDS.aucun;
function applyDroid() {
  if (!droid) return; const f = droidFx(), n = droid, t = playCtx.currentTime, s = (p, v) => p.setTargetAtTime(v, t, 0.03);
  const w = f.wet / 100; s(n.dry.gain, 1 - w); s(n.wet.gain, w);
  const r = f.ring / 100; s(n.ringClean.gain, 1 - r * 0.85); s(n.oscAmt.gain, r * 1.2); s(n.osc.frequency, 30 + r * 90);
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
  { name: 'regarder', description: 'Regarder avec la caméra ce qu’il y a devant toi (Belzé) (pour décrire, pas pour enregistrer).' },
  { name: 'prendre_photo', description: 'Prendre une photo et l’enregistrer dans la galerie du téléphone (quand on te dit « prends une photo »).' },
  { name: 'se_deplacer', description: 'Fait bouger ta prison (si on te le demande) : elle tourne sur elle-même et lève ou baisse ton sceau. Elle ne roule pas.',
    parameters: { type: 'OBJECT', properties: { action: { type: 'STRING', enum: ['tourner_gauche','tourner_droite','regarder_face','demi_tour','chercher','lever','baisser','oui','non','boude','danser','stop','me_suivre'] }, angle: { type: 'INTEGER', description: 'pour tourner, en degrés' } }, required: ['action'] } },
  { name: 'dormir', description: "Termine la conversation (au revoir, merci c'est tout, tais-toi, dors)." }
];
let cardTimer = null, timerInt = null, wantSleep = false, quickEnd = false, endAt = 0;
function showCard({ titre, sous_titre, texte, elements, titre_elements, etapes, duree_secondes }) {
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const hasL = elements && elements.length, hasE = etapes && etapes.length;
  const list = hasL ? `<div><h3>${esc(titre_elements || (hasE ? 'Ingrédients' : ''))}</h3><ul>${elements.map(e => `<li>${esc(e)}</li>`).join('')}</ul></div>` : '';
  const steps = hasE ? `<div><h3>${hasL ? 'Préparation' : 'Étapes'}</h3><ol>${etapes.map(e => `<li>${esc(e)}</li>`).join('')}</ol></div>` : '';
  cardEl.innerHTML = `<span class="close">toucher pour fermer</span><h2>${esc(titre)}</h2>${sous_titre ? `<p class="sub">${esc(sous_titre)}</p>` : ''}${texte ? `<p>${esc(texte)}</p>` : ''}${hasL || hasE ? `<div class="cols${hasL && hasE ? '' : ' one'}">${list}${steps}</div>` : ''}`;
  cardEl.scrollTop = 0; weather = null; jeuxEl.classList.remove('on'); cardEl.classList.add('on'); clearTimeout(cardTimer);
  cardTimer = setTimeout(hideCard, clamp(duree_secondes || (hasE ? 240 : 60), 10, 1800) * 1000);
}
function hideCard() { cardEl.classList.remove('on'); }
cardEl.addEventListener('click', hideCard);
function startTimer(sec, label) {
  clearInterval(timerInt); const end = Date.now() + sec * 1000; timerEl.style.display = 'block';
  const tick = () => {
    const left = Math.max(0, Math.round((end - Date.now()) / 1000));
    timerEl.innerHTML = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}${label ? `<small>${label.replace(/</g, '&lt;')}</small>` : ''}`;
    if (left <= 0) { clearInterval(timerInt); beep(); wake(); setEmotion('surpris', 4000); pBang('!'); say('C’est l’heure ! Bouge-toi.', 4000); showCard({ titre: 'C’est l’heure, bouge-toi', texte: label || '', duree_secondes: 60 }); setTimeout(() => { timerEl.style.display = 'none'; }, 8000); }
  };
  tick(); timerInt = setInterval(tick, 500);
}
async function runTool(name, args) {
  switch (name) {
    case 'afficher_carte': showCard(args); return 'affiché';
    case 'masquer_carte': hideCard(); weather = null; return 'ok';
    case 'meteo': return await meteo(args.ville);
    case 'minuteur': quickEnd = true; startTimer(args.secondes, args.libelle); return `minuteur lancé (${args.secondes} s)`;
    case 'retenir': { const r = memRemember(args.fait, args.categorie, args.personne, args.remplace); if (memory.length > 60) store.set('belze.memAutoTidy', 1); return r; }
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
    case 'menu_jeux': { openGames(); const three = shuffle(GAMES.filter(g => !g.tag || camStream)).slice(0, 3); return `Menu affiché à l’écran (${GAMES.length} jeux en icônes). Ne lis pas la liste. Dis, en deux ou trois phrases courtes et grognonnes, seulement ces trois jeux : ${three.map(g => g.pitch).join(' ')} Puis dis de toucher une icône ou de dire le nom du jeu.`; }
    case 'lancer_jeu': if (!GAMES.some(g => g.id === args.jeu)) return 'jeu inconnu : appelle menu_jeux'; pendingGame = { id: args.jeu, t: args.theme ? 'quiz sur ' + args.theme : '' }; return 'jeu lancé : ne dis rien, le jeu parle tout seul';
    case 'dormir': wantSleep = true; return 'ok, dis au revoir en une phrase';
  }
  return 'outil inconnu';
}

// ============ Personnalité (100 % locale, aucun coût API) ============
const night = () => { const h = new Date().getHours(); return h >= 22 || h < 7; };
function stim() { lastStim = performance.now(); }
function sleepNow() { awake = false; deepSleep = true; stim(); }
function wake() { deepSleep = false; if (!awake) { awake = true; setEmotion('surpris', 700); setTimeout(() => setEmotion('content', 1400), 700); if (Math.random() < 0.5) say(pick(['Hein ? Qui ose réveiller le démon ?', 'Je dormais pas. Je réfléchissais les yeux fermés.', 'Pfff… qu’est-ce qu’il y a encore ?'])); } stim(); }
function idleTick(now) {
  if (mode !== 'sleep') return;
  if (awake && now - lastStim > (night() ? 90000 : 240000)) { awake = false; say('Bon. Personne. Dodo.', 1500); return; }
  if (!awake || now < nextIdle) return;
  nextIdle = now + 5000 + Math.random() * 9000;
  const r = Math.random();
  if (r < (night() ? 0.4 : 0.14)) { setEmotion('fatigue', 1800); if (Math.random() < 0.4) say(pick(['Pfff…', 'Quel ennui…', 'Bâillement réglementaire.']), 1500); }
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
  if (pDown.dist > 120 && !pDown.caress) { pDown.caress = true; clearTimeout(longTimer); wake(); setEmotion('amoureux', 3500); pHearts(8); buzz(20); love(15); purr(); caressHearts = 0; if (Math.random() < 0.5) say(pick(['Mmh… ne t’arrête pas. Enfin si. Non, continue.', 'Ça va, je me laisse faire.', 'Ronron… tu n’as rien entendu.'])); }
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
  love(2);
  const now = performance.now(), f = eye.face;
  if (n === 1) {
    if (weather) { weather = null; return; }
    if (eco.on && mode === 'listen' && ecoSendNow()) return;
    if (ws || eco.on) { if (mode === 'speak') { stopPlayback(); try { speechSynthesis.cancel(); } catch {} } return; }
    if (!awake) { wake(); return; }
    eye.tx = clamp((pos.x / innerWidth - 0.5) * 2.2, -1, 1); eye.ty = clamp((pos.y / innerHeight - 0.5) * 2, -1, 1); eye.wanderAt = now + 1500;
    if (Math.abs(pos.x - f.x) < f.gap && pos.y > f.y + f.H * 0.45 && pos.y < f.y + f.H * 1.5) { setEmotion('surpris', 1000); pSparks(5); say(pick(['Hé ! Pas le nez !', 'Boop. Très mature.']), 1500); buzz(25); return; }
    const r = Math.random();
    if (r < 0.25) { eye.winkSide = pick(['L', 'R']); eye.winkUntil = now + 450; setEmotion('content', 1200); }
    else if (r < 0.5) { setEmotion('surpris', 1100); eye.hop = now; pBang('!'); }
    else if (r < 0.75) { setEmotion('content', 1500); eye.hop = now; pSparks(4); }
    else { setEmotion('malicieux', 1400); eye.wiggle = now; }
    buzz(15);
  } else if (n === 2) {
    if (ws || eco.on) { endSession(); sleepNow(); setEmotion('fatigue', 900); say('Enfin. Bonne nuit.', 1500); }
    else if (awake && mode === 'sleep') { setEmotion('fatigue', 900); say(pick(['Enfin la paix.', 'Je dors. Ne me dérange pas.', 'Rideau.']), 1500); setTimeout(sleepNow, 700); }
    else wake();
    buzz([20, 60, 20]);
  } else {
    wake(); setEmotion('rire', 2400); eye.wiggle = now; eye.hop = now; pSparks(6); say(pick(['Arrête, ça chatouille, espèce de sadique !', 'Hi hi… non ! Je suis de mauvaise humeur, moi !', 'Lâche-moi, j’ai une réputation !'])); buzz([30, 40, 30, 40, 30]);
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
      if (shakeCount >= 3) { setEmotion('colere', 3200); pSteam(8); say(pick(['Arrête de me secouer, je me cogne contre les murs de ma prison !', 'Ça suffit, bon sang !', 'Grrr… repose-moi, brute.']), 2400); buzz([80, 60, 80]); }
      else { setEmotion('etourdi', 2800); pStars(5); eye.jitterUntil = now + 900; buzz(60); setTimeout(() => say(pick(['Oh là… j’ai le cerveau en compote.', 'Tout tourne… comme après un repas de famille.', 'Je vais vomir de la suie.']), 2200), 900); }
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
  let geo = store.get('belze.geo.' + norm(name), null);
  if (!geo) {
    const g = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=fr&format=json`)).json();
    if (!g.results || !g.results.length) return null;
    geo = { lat: g.results[0].latitude, lon: g.results[0].longitude, nom: g.results[0].name }; store.set('belze.geo.' + norm(name), geo);
  }
  return geo;
}
// météo discrète affichée à côté de l'œil quand il dort (ville des réglages, toutes les 30 min)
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
// ============ Maison (Home Assistant, via le relais) ============
const HA_CTRL = ['light', 'switch', 'fan', 'cover', 'climate', 'media_player', 'scene', 'script', 'input_boolean', 'vacuum'];
const HA_READ = ['sensor', 'binary_sensor', 'weather'];
const haReady = () => !!(cfg.haUrl && cfg.haToken);
let haCache = { t: 0, states: [] };
// Home Assistant : appel direct si possible, sinon via le relais /api/ha (aucune configuration à faire chez le testeur)
let haVia = store.get('belze.haVia', {});
async function haFetch(path, body) {
  let url = cfg.haUrl.trim().replace(/\/+$/, ''); if (url && !/^https?:\/\//.test(url) && !url.startsWith('/')) url = 'https://' + url;
  const init = { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + cfg.haToken, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined };
  if (url.startsWith(location.origin) || url.startsWith('/')) return fetch(url + path, init);
  if (haVia[url] !== 'relai') { try { const r = await fetch(url + path, init); haVia[url] = 'direct'; store.set('belze.haVia', haVia); return r; } catch {} }
  if (haVia[url] !== 'relai') { haVia[url] = 'relai'; store.set('belze.haVia', haVia); }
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
function systemPrompt(who = speaker()) {
  const now = new Date(), memory = memForPrompt();
  const mem = memory.length ? MEM_CATS.map(([c, lab]) => { const it = memory.filter(m => m.cat === c); if (!it.length) return '';
    const free = it.filter(m => !m.qui).map(m => m.fait), people = [...new Set(it.filter(m => m.qui).map(m => m.qui))].map(p => `${p} : ${it.filter(m => m.qui === p).map(m => m.fait).join(', ')}`);
    return `[${lab}] ${free.concat(people).join(' ; ')}`; }).filter(Boolean).join('\n') : '(rien)';
  const fiche = PROFILE.filter(([k]) => cfg[k]).map(([k, lab]) => `${lab} : ${cfg[k]}`).join(' ; ') || '(vide)';
  return `${who === 'belze' ? "Tu t'appelles Belzébuth ; on t'appelle aussi Belzé." : `Tu es ${DEMONS[who].nom()} ; tu réponds aussi au nom de Belzé.`} Tu tutoies.
${persona(who)}
Français parlé, pas de listes à l'oral.${annivToday().length ? `\nAujourd'hui, c'est l'anniversaire de ${annivToday().join(' et ')} !` : ''}
Écran : dès qu'une réponse contient une recette, une liste, des étapes ou des chiffres, appelle afficher_carte (recette : elements = ingrédients, etapes = préparation), puis résume en une phrase.
Jeux : tu as tout un menu de jeux. On te demande à quoi jouer ou quels jeux tu as : appelle menu_jeux. On te demande un jeu précis : appelle lancer_jeu. N'invente jamais un jeu à l'oral.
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
let livePaidNext = false;
async function startSession(firstText = '') {
  if (!hasBrain() && !(cfg.llm !== 'off' && store.get('belze.llmReady', false))) { openSettings(); setStatus('Pas de clé, pas de cerveau : ajoute-la dans les réglages'); return; }
  if (ws || eco.on) return;
 
  if ((cfg.eco || (!cfg.keyFree && !cfg.apiKey)) && SR) return startEco(firstText);
  liveKey = (livePaidNext && cfg.apiKey) || cfg.keyFree || cfg.apiKey; livePaid = liveKey !== cfg.keyFree; livePaidNext = false; liveUse = { inT: 0, inA: 0, outT: 0, outA: 0 };
  stopWake(); hideSubs(); mode = 'connecting'; setStatus(''); wantSleep = false; quickEnd = false; endAt = 0; ensurePlay();
  try { await startMic(); } catch (e) { setStatus('Micro indisponible, je n’entends rien'); mode = 'sleep'; startWake(); return; }
  ready = false;
  ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(liveKey)}`);
  ws.onopen = () => {
    ws.send(JSON.stringify({ setup: {
      model: `models/${cfg.model}`,
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: liveVoice() } } } },
      systemInstruction: { parts: [{ text: systemPrompt('belze') }] },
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
      if (pendingGame) { const p = pendingGame; pendingGame = null; launchGame(p.id, p.t); } // le jeu continue sur le téléphone
      return;
    }
    const sc = msg.serverContent;
    if (sc) {
      if (sc.interrupted) { stopPlayback(); mode = 'listen'; }
      if (sc.inputTranscription && sc.inputTranscription.text) { endAt = 0; showSub('you', sc.inputTranscription.text); if (mode === 'listen') mode = 'think'; }
      if (sc.outputTranscription && sc.outputTranscription.text) { showSub('belze', sc.outputTranscription.text); moodFrom(belzeTxt); }
      for (const p of (sc.modelTurn && sc.modelTurn.parts) || []) {
        if (p.inlineData && p.inlineData.data && (p.inlineData.mimeType || '').startsWith('audio')) { playPcm(p.inlineData.data); mode = 'speak'; }
      }
      if (sc.turnComplete) {
        const waitEnd = () => { if (isSpeaking()) return setTimeout(waitEnd, 200); mode = 'listen'; lastActivity = Date.now(); youTxt = ''; belzeTxt = '';
          if (wantSleep) return endSession();
          if (quickEnd) { quickEnd = false; endAt = Date.now() + 5000; } };
        waitEnd();
      }
    }
    if (msg.goAway) endSession();
  };
  ws.onerror = () => setStatus('Gemini ne répond pas, encore');
  ws.onclose = (ev) => {
    // quota gratuit du mode direct épuisé : on repasse tout seul en mode éco (autres modèles, autres quotas)
    if (ev.code !== 1000 && /quota|exceeded|RESOURCE_EXHAUSTED|429/i.test(ev.reason || '')) {
      const usedFree = liveKey === cfg.keyFree; cleanupSession(); setStatus('');
      logEx({ err: `mode direct : quota dépassé avec la clé ${usedFree ? 'de la case « gratuite »' : 'de la case « payante »'} (${(ev.reason || '').slice(0, 120)})` });
      // la clé de la case « gratuite » est à sec : on réessaie tout de suite avec celle de la case « payante », si elle existe et a du budget
      if (usedFree && cfg.apiKey && cfg.apiKey !== cfg.keyFree && budgetLeft() > 0) { livePaidNext = true; say('Une seconde, je reprends mon souffle.', 2600); setTimeout(() => startSession(), 600); return; }
      cfg.eco = true; saveCfg(); paintEco(); say(`Belzé n’a plus de souffle. ${cap(DEMONS.moisi.nom())} prend la relève.`, 4500); eco.introNext = true; // détail technique dans Dépenses et journal return;
    }
    if (ev.code !== 1000 && ev.reason) setStatus('Gemini : ' + ev.reason.slice(0, 140)); cleanupSession();
  };
  lastActivity = Date.now(); clearInterval(idleInt);
  idleInt = setInterval(() => { if (mode === 'listen' && !isSpeaking() && ((endAt && Date.now() > endAt) || Date.now() - lastActivity > cfg.idleSec * 1000)) endSession(); }, 500);
}
// next : ce qui suit (passer au jeu, revenir au mode direct) au lieu de se rendormir
function endSession(next) {
  if (ws) { ws.onclose = null; try { ws.close(1000); } catch {} }
  if (ws && liveUse) { const c = livePaid ? costOf(cfg.model, liveUse, true) : 0; addSpend(livePaid ? 2 : 1, c); logEx({ heard: '(conversation directe)', tier: livePaid ? 2 : 1, who: livePaid ? 'Gemini Live payant' : 'Gemini Live gratuit', model: cfg.model, cost: c }); liveUse = null; }
  if (eco.on) { eco.on = false; try { eco.rec && eco.rec.abort(); } catch {} eco.rec = null; stopPlayback(); try { speechSynthesis.cancel(); } catch {} synthOn = false; }
  cleanupSession(next);
}
function cleanupSession(next) {
  if (eco.wStream) { eco.wStream.getTracks().forEach(t => t.stop()); eco.wStream = null; } eco.wFail = false;
  if (game) { endGame(); beat(false); }
  if (store.get('belze.memAutoTidy', 0) && (memory.length > 60 || store.get('belze.memAutoTidy', 0) === 1 && memory.length > 3)) { store.set('belze.memAutoTidy', 0); setTimeout(() => tidyMemory(false), 1500); }
  clearInterval(idleInt); stopMic(); ws = null; ready = false; endAt = 0; hideSubs();
  if (typeof next === 'function' && mode !== 'off') { eco.fromLive = false; next(); return; }
  if (mode !== 'off') { mode = 'sleep'; awake = !deepSleep; stim(); setTimeout(startWake, 500); }
}

// ============ Sous-titres ============
let youTxt = '', belzeTxt = '', subsTimer = null;
function showSub(who, t) {
  if (who === 'you') { youTxt += t; belzeTxt = ''; } else belzeTxt += t;
  if (!cfg.subs) return;
  subsEl.innerHTML = (youTxt ? `<span class="you">${youTxt.replace(/</g, '&lt;')}</span>` : '') + belzeTxt.replace(/</g, '&lt;');
  clearTimeout(subsTimer); subsTimer = setTimeout(hideSubs, 8000);
}
function hideSubs() { subsEl.innerHTML = ''; }
function renderSubs() {
  if (!cfg.subs) return;
  subsEl.innerHTML = (youTxt ? `<span class="you">${youTxt.replace(/</g, '&lt;')}</span>` : '') + belzeTxt.replace(/</g, '&lt;');
  clearTimeout(subsTimer); subsTimer = setTimeout(hideSubs, 10000);
}

// ---------- js/07-cerveau.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Moteur en cascade : téléphone → IA gratuite → IA payante (sous plafond) ============
// Gemini gratuit : 3.1 Flash-Lite (stable jusqu'au 7 mai 2027), 3.5 Flash-Lite (conseillé pour les nouveaux comptes), 2.5 en dernier (anciens comptes seulement)
const ECO_MODELS = ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-2.5-flash-lite'];
// Groq gratuit (Llama 3.3 arrêté le 16/08/2026) : 30 requêtes/min et 1 000/jour chacun
const GROQ_MODELS = ['openai/gpt-oss-20b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-120b'];
// OpenRouter gratuit (modèles :free uniquement, 0 $)
const OPENROUTER_MODELS = ['openrouter/free', 'meta-llama/llama-3.3-70b-instruct:free', 'google/gemma-3-27b-it:free'];
// Tarifs Google en $ par million de jetons (grille officielle, décembre 2026)
const PRICE = {
  'gemini-2.5-flash-lite': { in: 0.10, out: 0.40 },
  'gemini-3.1-flash-lite': { in: 0.25, out: 1.50 },
  'gemini-3.5-flash-lite': { in: 0.25, out: 1.50, estime: 1 }, // prix non publié au 03/12/2026 : estimé comme 3.1
  'gemini-2.5-flash': { in: 0.30, out: 2.50 },
  'gemini-2.5-flash-preview-tts': { in: 0.50, out: 10.0 },
  'gemini-3.1-flash-tts-preview': { in: 0.50, out: 10.0, estime: 1 }, // estimé comme 2.5 Flash TTS
  'gemini-3.1-flash-live-preview': { in: 0.75, inA: 3.0, out: 4.50, outA: 12.0 },
  'gemini-2.5-flash-native-audio-preview-12-2025': { in: 0.50, inA: 3.0, out: 2.0, outA: 12.0 }
};
const eco = { on: false, hist: [], rec: null, img: null };
let synthOn = false;

// ---- Dépenses et journal (tout reste sur le téléphone) ----
let spend = store.get('belze.spend', {});
let journal = store.get('belze.journal', []);
function addSpend(tier, cost) {
  const d = today(); const s = spend[d] || (spend[d] = { t0: 0, t1: 0, t2: 0, cost: 0 });
  s['t' + tier]++; s.cost += cost || 0;
  const keys = Object.keys(spend).sort(); while (keys.length > 70) delete spend[keys.shift()];
  store.set('belze.spend', spend);
}
const monthCost = () => { const m = today().slice(0, 7); return Object.entries(spend).filter(([d]) => d.startsWith(m)).reduce((a, [, s]) => a + s.cost, 0); };
const budgetLeft = () => (+cfg.budget || 0) - monthCost();
function logEx(e) { journal.unshift({ t: new Date().toISOString(), ...e }); journal = journal.slice(0, 80); store.set('belze.journal', journal); }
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
// Fournisseurs compatibles OpenAI (Groq, OpenRouter, serveur perso Colab/Ollama)
function oaSchema(s) { if (!s || typeof s !== 'object') return s; const o = Array.isArray(s) ? [] : {}; for (const k in s) o[k] = k === 'type' ? String(s[k]).toLowerCase() : oaSchema(s[k]); return o; }
function toOpenAI(body) {
  const msgs = [{ role: 'system', content: body.systemInstruction.parts[0].text }]; let ids = [], n = 0;
  for (const c of body.contents) {
    const calls = c.parts.filter(p => p.functionCall), resps = c.parts.filter(p => p.functionResponse), txt = c.parts.filter(p => p.text).map(p => p.text).join('');
    if (c.role === 'model') { ids = calls.map(() => 'c' + (++n)); msgs.push({ role: 'assistant', content: txt || null, ...(calls.length ? { tool_calls: calls.map((p, i) => ({ id: ids[i], type: 'function', function: { name: p.functionCall.name, arguments: JSON.stringify(p.functionCall.args || {}) } })) } : {}) }); }
    else if (resps.length) { resps.forEach((p, i) => msgs.push({ role: 'tool', tool_call_id: ids[i] || ('c' + (++n)), content: String(p.functionResponse.response.result) })); if (c.parts.some(p => p.inlineData)) msgs.push({ role: 'user', content: '(la photo n’a pas pu t’être transmise : dis simplement que tu n’arrives pas à voir pour l’instant)' }); }
    else msgs.push({ role: 'user', content: txt });
  }
  const decls = (body.tools && body.tools[0] && body.tools[0].functionDeclarations) || [];
  const tools = decls.map(f => ({ type: 'function', function: { name: f.name, description: f.description, parameters: f.parameters ? oaSchema(f.parameters) : { type: 'object', properties: {} } } }));
  return { messages: msgs, tools };
}
function customChatUrl(raw) {
  let u = String(raw || '').trim().replace(/\/+$/, '');
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  if (/\/chat\/completions$/i.test(u)) return u;
  return /\/v1$/i.test(u) ? u + '/chat/completions' : u + '/v1/chat/completions';
}
async function openAIChat(url, key, modelList, body, timeoutMs = 20000, extraFn = null, retryNoTools = false) {
  const { messages, tools } = toOpenAI(body); let last;
  const headers = { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) };
  const call = async (m, withTools) => {
    const payload = { model: m, messages, temperature: 0.6, max_tokens: 400, ...(withTools && tools.length ? { tools } : {}), ...(extraFn ? extraFn(m) : {}) };
    const r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(payload), signal: AbortSignal.timeout(timeoutMs) });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.choices && j.choices[0]) {
      const msg = j.choices[0].message, parts = [];
      if (msg.content) parts.push({ text: msg.content });
      for (const tc of msg.tool_calls || []) { let a = {}; try { a = JSON.parse(tc.function.arguments || '{}'); } catch {} parts.push({ functionCall: { name: tc.function.name, args: a }, _g: 1 }); }
      return { j: { candidates: [{ content: { parts } }] }, model: m };
    }
    throw Object.assign(new Error((j.error && j.error.message) || ('erreur ' + r.status)), { status: r.status });
  };
  for (const m of modelList) {
    try { return await call(m, true); } catch (e) {
      if (retryNoTools && tools.length && e.status === 400) { try { return await call(m, false); } catch (e2) { last = e2; } }
      else last = e;
      if (last.status !== 404 && last.status !== 400) throw last;
    }
  }
  throw last;
}
async function groq(body) {
  const list = cfg.groqModel ? [cfg.groqModel, ...GROQ_MODELS.filter(x => x !== cfg.groqModel)] : GROQ_MODELS;
  return openAIChat('https://api.groq.com/openai/v1/chat/completions', cfg.groqKey, list, body, 20000, m => (m.includes('gpt-oss') ? { reasoning_effort: 'low' } : {}));
}
async function openrouter(body) {
  const list = cfg.openrouterModel ? [cfg.openrouterModel, ...OPENROUTER_MODELS.filter(x => x !== cfg.openrouterModel)] : OPENROUTER_MODELS;
  return openAIChat('https://openrouter.ai/api/v1/chat/completions', cfg.openrouterKey, list, body, 20000, null, true);
}
async function customAi(body) {
  const url = customChatUrl(cfg.customAiUrl);
  if (!url) throw new Error('adresse manquante');
  return openAIChat(url, cfg.customAiKey, [cfg.customAiModel || 'qwen2.5:7b'], body, 8000, null, true);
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
let groundFailAt = store.get('belze.groundFail', 0);
async function googleSearch(question) {
  const body = { contents: [{ role: 'user', parts: [{ text: question + "\nRéponds en français en 3 phrases maximum : les faits essentiels, avec la date si utile." }] }], tools: [{ google_search: {} }] };
  const txt = (j) => ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).map(p => p.text || '').join('').trim();
  if (cfg.keyFree && Date.now() - groundFailAt > 864e5) {
    try { const { j } = await geminiKey(cfg.keyFree, ['gemini-2.5-flash-lite', 'gemini-2.5-flash'], body); const t = txt(j); if (t) return t; }
    catch { groundFailAt = Date.now(); store.set('belze.groundFail', groundFailAt); } // compte sans accès gratuit : on réessaiera demain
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
  if (cfg.customAiMode === 'priorite' && cfg.customAiUrl && !smartNext) { try { const r = await customAi(body); return { ...r, who: 'Serveur perso', tier: 0, cost: 0 }; } catch (e) { errs.push('Serveur perso : ' + String(e.message).slice(0, 80)); } }
  if (cfg.llm === 'priorite' && !smartNext && store.get('belze.llmReady', false)) { try { return await llmChat(body); } catch (e) { errs.push('IA locale : ' + String(e.message).slice(0, 80)); } }
  if (cfg.keyFree) { try { const { j, model } = await geminiKey(cfg.keyFree, GM, forGemini(body), true); return { j, who: 'Gemini gratuit', tier: 1, model, cost: 0, ...(errs.length ? { trail: errs.join(' · ') } : {}) }; } catch (e) { errs.push('Gemini gratuit : ' + e.message.slice(0, 80)); } }
  if (cfg.groqKey && !smartNext) { try { const { j, model } = await groq(body); return { j, who: 'Groq gratuit', tier: 1, model, cost: 0, trail: errs.join(' · ') }; } catch (e) { errs.push('Groq : ' + e.message.slice(0, 80)); } }
  if (cfg.openrouterKey && !smartNext) { try { const { j, model } = await openrouter(body); return { j, who: 'OpenRouter gratuit', tier: 1, model, cost: 0, trail: errs.join(' · ') }; } catch (e) { errs.push('OpenRouter : ' + e.message.slice(0, 80)); } }
  if (cfg.customAiMode === 'secours' && cfg.customAiUrl) { try { const r = await customAi(body); return { ...r, who: 'Serveur perso', tier: 0, cost: 0, trail: errs.join(' · ') }; } catch (e) { errs.push('Serveur perso : ' + String(e.message).slice(0, 80)); } }
  if (cfg.apiKey && budgetLeft() > 0) { const { j, model } = await geminiKey(cfg.apiKey, GM, forGemini(body), true); return { j, who: 'Gemini payant', tier: 2, model, cost: costOf(model, j.usageMetadata) }; }
  if (cfg.llm === 'secours' && store.get('belze.llmReady', false)) { try { const r = await llmChat(body); r.trail = errs.join(' · '); return r; } catch (e) { errs.push('IA locale : ' + String(e.message).slice(0, 80)); } }
  throw new Error(errs.length ? errs.join(' · ') + (cfg.apiKey ? ' · plafond payant atteint' : '') : 'aucune clé dans les réglages');
}

// ---- Vision : la photo part directement chez Gemini (seule IA gratuite qui voit) ----
async function visionAsk(question, img) {
  const body = { systemInstruction: { parts: [{ text: systemPrompt() + "\nOn te montre ce que voit ta caméra (l'avant du téléphone, donc la personne qui te parle et ce qui l'entoure). Réponds en 1 à 3 phrases courtes, à l'oral, sans mise en forme. Ne prétends jamais reconnaître une personne précise d'après son visage : décris ce que tu vois." }] },
    contents: [{ role: 'user', parts: [{ text: question }, { inlineData: { mimeType: 'image/jpeg', data: img } }] }] };
  const errs = [], GM = cfg.geminiModel ? [cfg.geminiModel, ...ECO_MODELS.filter(m => m !== cfg.geminiModel)] : ECO_MODELS;
  const text = (j) => ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).map(p => p.text || '').join('').trim();
  if (cfg.keyFree) { try { const { j, model } = await geminiKey(cfg.keyFree, GM, body); return { say: text(j) || 'Je ne vois pas grand-chose. Allume la lumière, on n’est pas des taupes.', who: 'Gemini gratuit (vue)', tier: 1, model, cost: 0 }; } catch (e) { errs.push('Gemini gratuit : ' + e.message.slice(0, 100)); } }
  if (cfg.apiKey && budgetLeft() > 0) { try { const { j, model } = await geminiKey(cfg.apiKey, GM, body); return { say: text(j) || 'Je ne vois pas grand-chose. Allume la lumière, on n’est pas des taupes.', who: 'Gemini payant (vue)', tier: 2, model, cost: costOf(model, j.usageMetadata) }; } catch (e) { errs.push('Gemini payant : ' + e.message.slice(0, 100)); } }
  return { say: errs.length ? 'Je ne vois rien, mon cerveau visuel fait la grève. Comme moi, d’habitude.' : 'Pour voir, il me faut une clé Gemini. Groq est aveugle comme une taupe.', err: errs.join(' · ') || 'vue : pas de clé Gemini' };
}
const VISION_RE = /\b(regardes?( moi| ca| ce| cette| cet| qui| ici| bien| mon| ma| mes| devant| a cote|$)|tu vois|vois[- ]tu|qu.est[- ]ce que tu vois|que vois[- ]tu|decris (moi )?(ce|ca|la|le|ma|mon|qui)|qui (est|se trouve|c.est|il y a) (a cote|derriere|devant|la|ici|avec)|c.est quoi (ca|ce|cette)|qu.est[- ]ce que (c.est|je tiens|j.ai)|de quelle couleur|combien (de doigts|j.ai)|montre|tu peux voir)\b/;

// ---------- js/08-jeux.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Jeux (sans IA sauf le quiz à thème) ============
let game = null, lastBS = null, lastBSAt = 0, lastHand = { name: 'None', t: 0, fingers: -1 }, motionNow = 0, eyeTint = '', eyeTintUntil = 0, gsaying = false;
let scores = store.get('belze.scores', {}), player = '';
const who = () => player || cfg.name || 'toi';
function addStar(n = 1, name = who()) { scores[name] = (scores[name] || 0) + n; store.set('belze.scores', scores); }
const sleepMs = (ms) => new Promise(r => setTimeout(r, ms));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function tint(hex, ms) { eyeTint = hex; eyeTintUntil = performance.now() + ms; }
function gtone(freq, ms = 250, vol = 0.18, type = 'triangle') {
  try { ensurePlay(); const t = playCtx.currentTime, o = playCtx.createOscillator(), g = playCtx.createGain(); o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + ms / 1000); o.connect(g); g.connect(playCtx.destination); o.start(t); o.stop(t + ms / 1000 + 0.02); } catch {}
}
// Belzé parle au milieu d'un jeu : on coupe l'écoute, il parle, puis il réécoute
async function gsay(text) {
  if (!text) return;
  if (!eco.on) { say(text, 2600); await sleepMs(Math.min(4000, 400 + text.length * 55)); return; }
  for (let i = 0; i < 80 && (mode === 'speak' || gsaying); i++) await sleepMs(100);
  gsaying = true;
  clearTimeout(ecoSendTimer); ecoSendTimer = null; ecoPending = '';
  if (eco.rec) { const r = eco.rec; eco.rec = null; try { r.abort(); } catch {} }
  belzeTxt = text; renderSubs(); lastActivity = Date.now();
  try { await speak(text); } catch {}
  gsaying = false; lastActivity = Date.now();
  if (eco.on && !eco.rec && (mode === 'listen' || mode === 'think')) ecoListen();
}
function endGame(msg) { const g = game; game = null; lastPlay = Date.now(); if (g && g.cleanup) try { g.cleanup(); } catch {} return msg; }
setInterval(() => {
  if (game) { lastActivity = Date.now(); if (game.tick) game.tick(performance.now()); return; }
  // jeu lancé depuis le mode direct : une fois fini (et la revanche pas demandée), on y retourne
  if (eco.on && eco.fromLive && !eco.launching && !gsaying && mode === 'listen' && !isSpeaking() && !ecoPending && !eco.talkSince && Date.now() - lastPlay > 8000 && !jeuxEl.classList.contains('on')) { eco.fromLive = false; endSession(() => startSession(`(Note de la prison, à ne pas lire ni citer : ${DEMONS.fourchu.nom()} vient de finir un jeu avec l’utilisateur et te rend la parole. Reprends la main en une seule phrase courte et grognonne, à ta façon, puis écoute.)`)); }
}, 100);
const silent = () => ({ say: '', silent: true });
const WORD_NUM = { zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, cent: 100 };
function parseNum(t) { const d = t.match(/-?\d+/); if (d) return +d[0]; const w = t.match(/\b(zero|une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingt|trente|quarante|cinquante|soixante|cent)\b/); return w ? WORD_NUM[w[1]] : null; }
const hasWord = (t, list) => list.some(k => new RegExp('\\b' + norm(k).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(t));
function needCam() { return camStream && (landmarker || detector) ? '' : 'Pour ce jeu, il me faut ma caméra. Active-la dans Réglages, Vision, je ne joue pas à l’aveugle.'; }
function needHands() { if (!camStream) return needCam() || 'Il me faut la caméra, génie.'; if (!gestures) loadExtraVision('hands'); return ''; }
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
        await gsay(round === 1 ? 'Pierre-feuille-ciseaux. Montre ta main à la caméra, ou dis ton choix. Et ne triche pas, je te vois. Pierre, feuille, ciseaux…' : pick(['Encore. Pierre, feuille, ciseaux…', 'Manche suivante, puisqu’il le faut. Pierre, feuille, ciseaux…']));
        for (const n of [3, 2, 1]) { showSym('n' + n, 600); gtone(600 + n * 80, 140); await sleepMs(600); }
        await sleepMs(300);
        const you = voice || (performance.now() - lastHand.t < 1300 ? GEST_PFC[lastHand.name] : '');
        const mine = pick(PFC); showSym(mine, 2600); gtone(990, 200);
        if (!you) { await gsay(`J’ai fait ${mine}. Toi, rien. Tu dors ou quoi ?`); continue; }
        const r = you === mine ? 0 : ((you === 'pierre' && mine === 'ciseaux') || (you === 'feuille' && mine === 'pierre') || (you === 'ciseaux' && mine === 'feuille')) ? 1 : -1;
        if (r > 0) { ys++; setEmotion('colere', 1500); } else if (r < 0) { ms++; setEmotion('malicieux', 1500); } else setEmotion('sceptique', 1200);
        await gsay(`${cap(you)} contre ${mine}. ${r > 0 ? pick(['Coup de chance.', 'Pff, chance du débutant.']) : r < 0 ? pick(['Évidemment, je gagne.', 'Trop facile.']) : 'Égalité. On se copie, maintenant ?'} ${ys} à ${ms}.`);
      }
      if (game !== g) return;
      endGame();
      if (ys > ms) { addStar(); setEmotion('colere', 2500); await gsay(`Bon. T’as gagné, ${who()}. Une étoile. Je conteste, mais une étoile.`); }
      else if (ms > ys) { setEmotion('rire', 2500); await gsay('J’ai gagné. Comme prévu. Tu peux pleurer, je ne regarde pas.'); }
      else await gsay('Match nul. Aussi nuls l’un que l’autre, donc.');
    } };
  return g;
}

// ---- 1, 2, 3, soleil (détection de mouvement) ----
function gameSoleil() {
  let won = false;
  const g = { name: 'soleil',
    onTap() { if (won) return; won = true; endGame(); addStar(); setEmotion('colere', 1500); pSparks(6); gsay(`Aïe ! Tu m’as touché. Bon, t’as gagné, ${who()}. Mais tu m’as mis des traces de doigts.`); },
    onSpeech() { return silent(); },
    async run() {
      await gsay('Un, deux, trois, soleil. Va te mettre loin. Quand je dis soleil, tu te figes. Si tu touches mon écran, tu gagnes. Et essuie-toi les doigts avant.');
      let caught = 0;
      for (let round = 0; round < 10 && game === g; round++) {
        setEmotion('dort', 6000); await gsay(pick(['Un, deux, trois…', 'Un… deux… trois…', 'Un deux trois…']));
        if (game !== g) return;
        setEmotion('surpris', 700); gtone(880, 120); await gsay('Soleil !');
        let moved = 0; for (let i = 0; i < 10 && game === g; i++) { await sleepMs(250); if (motionNow > 45) moved++; }
        if (game !== g) return;
        if (moved >= 2) { caught++; setEmotion('malicieux', 2000); await gsay(pick(['Je t’ai vu bouger, tricheur. Au départ.', 'Ça bouge, ça bouge. Retour à la case départ, et que ça saute.', 'Tu crois que je suis aveugle ? Au départ !'])); }
        else { setEmotion('sceptique', 800); gtone(660, 100); }
      }
      if (game === g) { endGame(); await gsay('J’en ai marre de compter. Personne ne m’a touché, vous êtes vraiment des escargots.'); }
    } };
  return g;
}

// ---- Concours de regard (clignements) ----
function gameRegard() {
  const g = { name: 'regard', noBlink: true, onSpeech() { return silent(); },
    async run() {
      await gsay('Concours de regard. Le premier qui cligne a perdu. Et je te préviens, j’ai un seul œil, mais il est méchant. Trois, deux, un…');
      const t0 = performance.now(), limit = 9000 + Math.random() * 22000; let frames = 0;
      while (game === g) {
        await sleepMs(100);
        const now = performance.now();
        if (lastBS && now - lastBSAt < 400) { const bl = Math.max(lastBS.eyeBlinkLeft || 0, lastBS.eyeBlinkRight || 0); frames = bl > 0.55 ? frames + 1 : 0; }
        if (frames >= 2) { endGame(); setEmotion('rire', 2500); await gsay(`T’as cligné ! ${Math.round((now - t0) / 1000)} secondes. Une huître ferait mieux.`); return; }
        if (now - t0 > limit) { g.noBlink = false; eye.blink = now; eye.nextBlink = now + 3000; endGame(); addStar(); setEmotion('colere', 2000); await gsay(`Argh, j’ai cligné. Une poussière. C’est truqué. Bon, une étoile pour toi, ${who()}.`); return; }
      }
    } };
  return g;
}

// ---- Concours de grimaces ----
function gameGrimace() {
  const g = { name: 'grimace', onSpeech() { return silent(); },
    async run() {
      await gsay('Concours de grimaces. Remarque, avec ta tête, t’as déjà de l’avance. Trois, deux, un… grimace !');
      let best = 0; const t0 = performance.now();
      while (game === g && performance.now() - t0 < 4000) {
        await sleepMs(100);
        const b = lastBS; if (!b) continue;
        const s = (b.jawOpen || 0) + (b.mouthPucker || 0) + (b.cheekPuff || 0) + (b.browInnerUp || 0) + (b.eyeWideLeft || 0) + (b.eyeWideRight || 0) + (b.mouthFunnel || 0) + Math.abs((b.mouthLeft || 0) - (b.mouthRight || 0)) + (b.tongueOut || 0) + (b.noseSneerLeft || 0) + (b.noseSneerRight || 0) + Math.abs((b.eyeBlinkLeft || 0) - (b.eyeBlinkRight || 0));
        best = Math.max(best, s);
      }
      if (game !== g) return;
      const note = clamp(Math.round(best * 2.6), 1, 10);
      if (note >= 7) { addStar(); setEmotion('rire', 2500); } else setEmotion('sceptique', 2000);
      await gsay(`${note} sur 10. ${note >= 9 ? 'Horrible. Magnifique. J’en ferai des cauchemars.' : note >= 7 ? 'Bien moche. Une étoile.' : note >= 4 ? 'Mouais. On dirait juste ta tête du lundi.' : 'C’était une grimace, ça, ou ton visage normal ?'} Regarde la mienne.`);
      setEmotion('etourdi', 2600); eye.wiggle = performance.now(); await sleepMs(1500); setEmotion('colere', 1200); await sleepMs(1200);
      endGame(); await gsay('Voilà. Ça, c’est du métier.');
    } };
  return g;
}

// ---- Simon (couleurs dans l'œil, réponse à la voix) ----
const SIMON = { rouge: ['#FF3B30', 330], vert: ['#34C759', 392], bleu: ['#0A84FF', 440], jaune: ['#FFD60A', 523] };
function gameSimon() {
  let expect = false, answer = null;
  const g = { name: 'simon',
    onSpeech(t) { if (!expect) return silent(); const c = t.match(/\b(rouge|vert|bleu|jaune)\b/g); if (c) { answer = c; expect = false; } return silent(); },
    async run() {
      await gsay('Simon. Regarde les couleurs dans mon œil et répète-les dans l’ordre. Concentre-toi, pour une fois.');
      const seq = [];
      while (game === g) {
        seq.push(pick(Object.keys(SIMON)));
        await sleepMs(500);
        for (const c of seq) { if (game !== g) return; tint(SIMON[c][0], 550); showSym('plein', 550); gtone(SIMON[c][1], 450); await sleepMs(800); }
        answer = null; expect = true; await gsay(pick(['À toi.', 'Vas-y.', 'Allez, ta mémoire de poisson rouge.']));
        const t0 = Date.now(); while (game === g && !answer && Date.now() - t0 < 8000 + seq.length * 1500) await sleepMs(150);
        if (game !== g) return;
        const ok = answer && seq.every((c, i) => answer[i] === c);
        if (!ok) { endGame(); const lvl = seq.length - 1; if (lvl >= 4) addStar(); setEmotion(lvl >= 4 ? 'sceptique' : 'malicieux', 2000); await gsay(`${answer ? 'Raté' : 'Trop lent, je me suis endormi'}. C’était ${seq.join(', ')}. ${lvl} couleur${lvl > 1 ? 's' : ''} retenue${lvl > 1 ? 's' : ''}${lvl >= 4 ? '. Pas mal pour un humain, une étoile.' : '. Un poisson rouge fait mieux.'}`); return; }
        setEmotion('sceptique', 800); gtone(784, 120); await sleepMs(150); gtone(1046, 160);
      }
    } };
  return g;
}

// ---- Patate chaude ----
function gamePatate() {
  const g = { name: 'patate', onSpeech() { return silent(); },
    async run() {
      await gsay('Patate chaude. Passez-vous le téléphone. Quand j’explose, celui qui me tient a perdu. Et ne me faites pas tomber, bande de manchots.');
      const total = 10000 + Math.random() * 16000, t0 = Date.now();
      while (game === g && Date.now() - t0 < total) {
        const k = (Date.now() - t0) / total;
        gtone(500 + k * 700, 70, 0.2, 'square'); tint(k > 0.6 ? '#FF3B30' : '#FF9500', 300); setEmotion(k > 0.7 ? 'colere' : 'surpris', 400);
        if (navigator.vibrate) navigator.vibrate(20);
        await sleepMs(900 - k * 760);
      }
      if (game !== g) return;
      endGame(); flashAt = performance.now(); if (navigator.vibrate) navigator.vibrate([300, 80, 500]); gtone(90, 700, 0.35, 'sawtooth');
      setEmotion('etourdi', 3000); await gsay('Boum ! Celui qui me tient a perdu. Et pose-moi, tu me tiens comme un sandwich.');
    } };
  return g;
}

// ---- Plus ou moins ----
function gamePlusMoins() {
  const secret = 1 + Math.floor(Math.random() * 100); let tries = 0;
  return { name: 'plusmoins', intro: 'J’ai un nombre entre 1 et 100 dans la tête. Devine. Et ne me fais pas perdre ma journée.',
    onSpeech(t) {
      const n = parseNum(t); if (n === null) return { say: 'Un nombre. Entre 1 et 100. C’est pourtant pas compliqué.' };
      tries++;
      if (n < secret) { setEmotion('malicieux', 900); return { say: pick(['Plus grand.', 'Plus. Voyons, réfléchis.', 'Plus haut. Encore plus haut que ton QI.']) }; }
      if (n > secret) { setEmotion('malicieux', 900); return { say: pick(['Plus petit.', 'Moins. Beaucoup moins, peut-être.', 'Plus bas. Comme mon moral.']) }; }
      endGame(); setEmotion('sceptique', 1500); pSparks(5); if (tries <= 7) addStar();
      return { say: `Bon. C’était ${secret}. ${tries} essai${tries > 1 ? 's' : ''}${tries <= 7 ? '. Pas mal, une étoile.' : '. J’ai cru que j’allais mourir de vieillesse.'}` };
    } };
}

// ---- Ni oui ni non ----
const NION = ['Tu aimes le lundi matin ?', 'Tu as faim ?', 'Tu ronfles ?', 'Tu es plus intelligent que moi ?', 'Tu as déjà chanté sous la douche ?', 'Tu aimes les endives ?', 'Tu as vu l’heure ?', 'Tu as déjà fait semblant de rire à une blague nulle ?', 'Tu es fatigué ?', 'Tu m’aimes bien, avoue ?', 'Tu as rangé ton bureau cette semaine ?', 'Tu te trouves beau, là ?', 'Tu as déjà mangé un truc tombé par terre ?', 'Tu sais faire la cuisine ?', 'Tu dis toujours la vérité ?', 'C’est toi qui as fini le chocolat ?', 'Tu as perdu, non ?', 'Tu veux arrêter ?', 'Tu as déjà parlé à ton grille-pain ?', 'Tu crois que je suis méchant ?'];
function gameNiOui() {
  const t0 = Date.now(), qs = [...NION].sort(() => Math.random() - 0.5); let i = 0;
  return { name: 'nioui', intro: 'Ni oui ni non. Une minute sans dire oui ni non. Je parie que tu tiens dix secondes. ' + qs[0],
    onSpeech(t) {
      const bad = t.match(/\b(oui|non|ouais|nan|ouai|nope)\b/);
      if (bad) { endGame(); setEmotion('rire', 2500); return { say: `Perdu ! Tu as dit « ${bad[1]} ». ${Math.round((Date.now() - t0) / 1000)} secondes. Pathétique, et délicieux.` }; }
      if (Date.now() - t0 > 60000) { endGame(); addStar(); setEmotion('colere', 2000); return { say: `Une minute. Bon. T’as gagné, ${who()}. Tu parles comme un politicien, bravo.` }; }
      i = (i + 1) % qs.length; return { say: pick(['Hmm… ', 'Mouais… ', 'Ah bon ? ', 'Tiens donc. ', '']) + qs[i] };
    } };
}

// ---- Devinettes ----
const RIDDLES = [
  ['Qu’est-ce qui a des dents mais ne mange jamais ?', ['peigne'], 'un peigne'],
  ['Plus j’ai de gardiens, moins je suis gardé. Qui suis-je ?', ['secret'], 'un secret'],
  ['Je suis plein de trous mais je retiens l’eau. Qui suis-je ?', ['eponge'], 'une éponge'],
  ['Qu’est-ce qui monte et ne redescend jamais ?', ['age'], 'l’âge. Comme le tien'],
  ['J’ai des aiguilles mais je ne couds pas. Qui suis-je ?', ['montre', 'horloge', 'pendule', 'sapin', 'herisson'], 'une montre'],
  ['Je cours sans jambes et j’ai un lit sans dormir. Qui suis-je ?', ['riviere', 'fleuve'], 'une rivière'],
  ['Qu’est-ce qui se mouille en séchant ?', ['serviette'], 'une serviette'],
  ['Plus on m’enlève, plus je grandis. Qui suis-je ?', ['trou'], 'un trou'],
  ['Je parle toutes les langues sans en avoir appris aucune. Qui suis-je ?', ['echo'], 'l’écho'],
  ['Qu’est-ce qui a une tête, une queue, mais pas de corps ?', ['piece'], 'une pièce de monnaie'],
  ['Qu’est-ce qui peut remplir une pièce sans prendre de place ?', ['lumiere'], 'la lumière'],
  ['On me prend avant de me donner. Qui suis-je ?', ['parole', 'mot', 'promesse'], 'la parole'],
  ['J’ai des clés mais je n’ouvre aucune porte. Qui suis-je ?', ['piano', 'clavier'], 'un piano'],
  ['Qu’est-ce qui court autour de la maison sans bouger ?', ['cloture', 'barriere', 'mur', 'haie'], 'la clôture'],
  ['Qu’est-ce qui a quatre pattes le matin, deux le midi et trois le soir ?', ['homme', 'humain'], 'l’homme, avec sa canne le soir. Toi bientôt'],
  ['Je suis noir quand on m’achète, rouge quand on m’utilise, gris quand on me jette. Qui suis-je ?', ['charbon'], 'le charbon'],
  ['Qu’est-ce qui a un cou mais pas de tête ?', ['bouteille'], 'une bouteille'],
  ['Qu’est-ce qui tombe sans jamais se faire mal ?', ['pluie', 'nuit', 'neige'], 'la pluie'],
  ['Qu’est-ce qui est plein le matin et vide le soir, tous les jours que tu travailles ?', ['batterie', 'telephone', 'portefeuille', 'motivation'], 'ta motivation'],
  ['Je me lève en même temps que toi, je te suis partout, et je ne dis jamais rien. Qui suis-je ?', ['ombre'], 'ton ombre. Tout mon contraire']
];
function gameDevinette() {
  let used = store.get('belze.riddleIdx', 0), cur = null, found = 0;
  const next = () => { cur = RIDDLES[used % RIDDLES.length]; used++; store.set('belze.riddleIdx', used); return cur[0]; };
  return { name: 'devinette', intro: 'Une devinette. Fais un effort. ' + next(),
    onSpeech(t) {
      if (/\b(donne ma langue|je (ne )?sais pas|j.?sais pas|aucune idee|la reponse|indice|abandonne)\b/.test(t)) { const r = cur[2]; return { say: `C’était ${r}. Franchement. Une autre : ` + next() }; }
      if (hasWord(t, cur[1])) { found++; if (found % 3 === 0) addStar(); setEmotion('sceptique', 1500); pSparks(3); return { say: `${pick(['Oui. Bon. C’est', 'Exact, c’est', 'Mouais, trouvé, c’est'])} ${cur[2]}.${found % 3 === 0 ? ' Trois trouvées, une étoile, tu vas prendre la grosse tête.' : ''} Une autre : ` + next() }; }
      setEmotion('malicieux', 900); return { say: pick(['Non.', 'Pas du tout. Même pas chaud.', 'Raté. Tu donnes ta langue au chat ? Il en voudra pas.']) };
    } };
}

// ---- Quiz (questions intégrées, ou inventées par l'IA sur un thème) ----
const QUIZ = [
  ['Quel est le plus grand animal du monde ?', ['baleine bleue', 'baleine'], 'la baleine bleue'],
  ['Combien de pattes a une araignée ?', ['8', 'huit'], 'huit'],
  ['Quelle est la capitale de l’Australie ?', ['canberra'], 'Canberra, pas Sydney, ignare'],
  ['Quelle planète est la plus proche du Soleil ?', ['mercure'], 'Mercure'],
  ['En quelle année a eu lieu la prise de la Bastille ?', ['1789'], '1789'],
  ['Quel est le plus long fleuve de France ?', ['loire'], 'la Loire'],
  ['Quel gaz les plantes rejettent-elles le jour ?', ['oxygene'], 'l’oxygène'],
  ['Dans quel pays se trouvent les pyramides de Gizeh ?', ['egypte'], 'l’Égypte'],
  ['Quel est l’animal le plus rapide sur terre ?', ['guepard'], 'le guépard'],
  ['Qui a peint la Joconde ?', ['vinci', 'leonard'], 'Léonard de Vinci'],
  ['Quelle est la couleur du cheval blanc d’Henri IV ?', ['blanc'], 'blanc. Tu as vraiment hésité ?'],
  ['Quel océan borde la côte ouest de la France ?', ['atlantique'], 'l’Atlantique'],
  ['Quel est le plus petit nombre premier ?', ['2', 'deux'], 'deux'],
  ['Quel instrument a 88 touches ?', ['piano'], 'le piano'],
  ['Combien de côtés a un hexagone ?', ['6', 'six'], 'six'],
  ['Quelle est la langue la plus parlée au Brésil ?', ['portugais'], 'le portugais'],
  ['Quel est le symbole chimique de l’or ?', ['au'], 'Au'],
  ['Combien d’os compte le corps humain adulte ?', ['206', 'deux cent six'], '206'],
  ['Quel pays a la forme d’une botte ?', ['italie'], 'l’Italie'],
  ['Quel est le fromage qu’on met dans une tartiflette ?', ['reblochon'], 'le reblochon. Évidemment'],
  ['Quelle est la planète la plus grosse du système solaire ?', ['jupiter'], 'Jupiter'],
  ['Qui a écrit Les Misérables ?', ['hugo', 'victor'], 'Victor Hugo'],
  ['Combien de joueurs dans une équipe de rugby à quinze ?', ['15', 'quinze'], 'quinze. C’est dans le nom'],
  ['Quel est le plus haut sommet d’Europe de l’Ouest ?', ['mont blanc', 'blanc'], 'le mont Blanc'],
  ['De quelle couleur est la boîte noire d’un avion ?', ['orange'], 'orange. Oui, je sais, c’est idiot']
];
async function quizFromAI(theme) {
  const body = { contents: [{ role: 'user', parts: [{ text: `Invente 5 questions de quiz en français sur le thème « ${theme} », pour des adultes, culture générale, réponses courtes et vérifiables. Réponds uniquement en JSON : {"questions":[{"q":"…","mots":["mot-clé accepté", "variante"],"reponse":"réponse à annoncer"}]}` }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.8 } };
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
  return { name: 'quiz', intro: (list ? 'Allez, voyons ce que t’as dans le crâne. ' : 'Quiz. Cinq questions. Essaie de ne pas me faire honte. ') + ask(),
    onSpeech(t) {
      const skip = /\b(je (ne )?sais pas|j.?sais pas|passe|aucune idee|la reponse)\b/.test(t);
      const ok = !skip && hasWord(t, qs[i][1]);
      let msg = ok ? pick(['Bonne réponse. Ça arrive.', 'Exact. Je suis presque surpris.', 'Oui. Même une horloge cassée a raison deux fois par jour.']) : `${skip ? 'La réponse, c’était' : 'Non, c’était'} ${qs[i][2]}.`;
      if (ok) { good++; setEmotion('sceptique', 900); gtone(880, 120); } else setEmotion('malicieux', 900);
      i++;
      if (i >= qs.length) { endGame(); if (good >= 4) addStar(); return { say: `${msg} Fini. ${good} sur ${qs.length}${good >= 4 ? '. Bon, une étoile. Ne t’y habitue pas.' : good >= 2 ? '. Moyen. Très moyen.' : '. On va dire que tu étais fatigué.'}` }; }
      return { say: msg + ' ' + ask() };
    } };
}

// ---- Respiration ----
function gameRespire() {
  const g = { name: 'respire', onSpeech() { return silent(); },
    async run() {
      await gsay('On respire. Suis mon œil, et arrête de stresser, tu me stresses.');
      for (let c = 0; c < 4 && game === g; c++) {
        setEmotion('surpris', 4200); tint('#5AC8FA', 4200); await gsay('Inspire…'); await sleepMs(2800);
        if (game !== g) return;
        setEmotion('fatigue', 4200); tint('#AF52DE', 4200); await gsay('Expire…'); await sleepMs(2800);
      }
      if (game === g) { endGame(); setEmotion('content', 2500); await gsay('Voilà. Tu es calme. Moi, toujours grognon, mais toi, calme.'); }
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
      await gsay('Danse et statue. Tu danses quand il y a la musique, et statue quand ça s’arrête. Essaie de ne pas te ridiculiser. Enfin, plus que d’habitude.');
      let caught = 0;
      for (let r = 0; r < 5 && game === g; r++) {
        beat(true); if (bodyOn() && cfg.bodyAuto) bleSend('DA');
        await sleepMs(4000 + Math.random() * 7000); beat(false);
        if (game !== g) return;
        setEmotion('surpris', 900); await gsay('Statue !');
        let moved = 0; for (let i = 0; i < 12 && game === g; i++) { await sleepMs(250); if (motionNow > 45) moved++; }
        if (game !== g) return;
        if (moved >= 3) { caught++; setEmotion('malicieux', 1500); await gsay(pick(['T’as bougé. Une statue en gelée.', 'Ça bouge encore. Tu danses même quand faut pas.'])); } else { setEmotion('sceptique', 900); gtone(880, 100); }
      }
      if (game === g) { endGame(); if (!caught) addStar(); await gsay(caught ? `Tu as bougé ${caught} fois. Une statue de flan.` : 'Pas bougé. Une vraie statue. Aussi expressive que toi le matin. Une étoile.'); }
    } };
  return g;
}

// ============ Jeux spécial grognon ============
// ---- Le pire ou le pire : deux choix affreux, il juge le tien ----
const PIRE = [
  ['passer une semaine sans café', 'passer une semaine sans téléphone'], ['avoir toujours une chaussette mouillée', 'avoir toujours un caillou dans la chaussure'],
  ['entendre une perceuse tous les matins à sept heures', 'entendre ta belle-famille tous les dimanches midi'], ['ne manger que des endives pendant un mois', 'ne boire que de l’eau tiède pendant un mois'],
  ['avoir le hoquet toute une journée', 'éternuer toutes les dix minutes'], ['rester coincé dans un ascenseur avec un fan de karaoké', 'rester coincé dans un bouchon avec la radio bloquée sur la même chanson'],
  ['oublier ton mot de passe tous les jours', 'avoir le Wi-Fi qui coupe toutes les heures'], ['avoir les doigts qui sentent l’ail pour toujours', 'avoir une haleine de chacal le matin pour toujours'],
  ['marcher pieds nus sur un Lego', 'te cogner le petit orteil dans un meuble'], ['faire la vaisselle d’un repas de quinze personnes', 'faire le ménage après un anniversaire d’enfants'],
  ['dire tout ce que tu penses à voix haute', 'ne plus jamais pouvoir râler'], ['avoir un voisin qui joue de la trompette', 'avoir un voisin qui fait des barbecues de sardines tous les soirs'],
  ['vivre sans fromage', 'vivre sans chocolat'], ['te réveiller tous les jours à cinq heures', 'ne jamais pouvoir faire de sieste'],
  ['avoir des miettes dans ton lit toutes les nuits', 'avoir un moustique dans ta chambre toutes les nuits'], ['regarder toutes les pubs en entier', 'lire toutes les conditions générales en entier']
];
function gamePire() {
  const qs = [...PIRE].sort(() => Math.random() - 0.5).slice(0, 5); let i = 0;
  const ask = () => `Tu préfères ${qs[i][0]}, ou ${qs[i][1]} ?`;
  return { name: 'pire', intro: 'Le pire ou le pire. Je te propose deux horreurs, tu choisis la moins pire. ' + ask(),
    onSpeech(t) {
      const a = norm(qs[i][0]), b = norm(qs[i][1]);
      const words = (x) => x.split(/\W+/).filter(w => w.length > 4);
      const sa = words(a).filter(w => t.includes(w)).length, sb = words(b).filter(w => t.includes(w)).length;
      let c = /\b(premier|premiere|le 1|la 1|option a)\b/.test(t) ? 0 : /\b(deuxieme|second|seconde|le 2|la 2|l.autre|option b)\b/.test(t) ? 1 : sa > sb ? 0 : sb > sa ? 1 : -1;
      if (c < 0) return { say: 'Choisis, je n’ai pas que ça à faire. ' + ask() };
      setEmotion(pick(['sceptique', 'malicieux', 'rire']), 1500);
      const msg = pick([`${cap(qs[i][c])} ? Ça en dit long sur toi.`, `Sérieusement ? ${cap(qs[i][c])} ? Moi, j’aurais pris l’autre, évidemment.`, `${cap(qs[i][c])}. Tu es encore plus tordu que moi.`, `Ah, ${qs[i][c]}. Je le savais, t’as des goûts de chaussette.`]);
      i++;
      if (i >= qs.length) { endGame(); addStar(); return { say: `${msg} Fini. Tu as des goûts déplorables, mais tu es cohérent. Une étoile, pour ta souffrance.` }; }
      return { say: msg + ' Suivant : ' + ask() };
    } };
}

// ---- Ce qui m'énerve : il pense à un truc qui l'agace, tu devines avec ses indices ----
const ENERVE = [
  ['le réveil', ['reveil', 'alarme', 'sonnerie'], ['Ça sonne quand tout le monde dort.', 'On l’écrase en grognant.', 'Il dit qu’il est l’heure de se lever.']],
  ['les moustiques', ['moustique'], ['Ça vole la nuit.', 'Ça fait bzzz dans l’oreille.', 'Ça te pique et te laisse des boutons.']],
  ['le lundi matin', ['lundi'], ['Ça revient chaque semaine.', 'Tout le monde fait la tête ce jour-là.', 'C’est le lendemain du dimanche.']],
  ['les embouteillages', ['bouchon', 'embouteillage', 'trafic'], ['On y passe des heures sans avancer.', 'Il y a des klaxons partout.', 'Ça se passe en voiture, sur la route.']],
  ['les files d’attente', ['file', 'queue', 'attente'], ['Il y a toujours quelqu’un qui double.', 'On piétine pendant des heures.', 'Au supermarché, à la poste, partout.']],
  ['les mises à jour', ['mise a jour', 'mises a jour', 'update'], ['Ça arrive toujours au pire moment.', 'Ça dit : ne pas éteindre l’appareil.', 'Ton ordinateur ou ton téléphone te l’impose.']],
  ['les pubs', ['pub', 'publicite'], ['Ça coupe le film au meilleur moment.', 'On te vend des trucs dont tu n’as pas besoin.', 'Il y en a avant les vidéos.']],
  ['le papier toilette fini', ['papier toilette', 'pq', 'rouleau'], ['On le découvre toujours trop tard.', 'C’est dans la petite pièce.', 'Il ne reste que le rouleau en carton.']],
  ['les ronflements', ['ronfle', 'ronflement'], ['Ça arrive la nuit.', 'Ça fait un bruit de tracteur.', 'Ça empêche le voisin de lit de dormir.']],
  ['les miettes', ['miette'], ['C’est tout petit et ça se met partout.', 'Surtout dans le lit et le clavier.', 'Ça vient du pain ou des biscuits.']],
  ['les mots de passe', ['mot de passe', 'mots de passe', 'code'], ['On les oublie tout le temps.', 'Il faut une majuscule, un chiffre et un symbole.', 'Ça sert à se connecter.']],
  ['les chaussettes orphelines', ['chaussette'], ['On en perd une sur deux.', 'Ça se passe dans la machine à laver.', 'Ça se porte aux pieds, par paire. Normalement.']],
  ['les voisins qui percent', ['voisin', 'perceuse', 'travaux'], ['Ça commence toujours le dimanche matin.', 'Ça fait un bruit qui traverse les murs.', 'Ils accrochent un tableau depuis trois semaines.']],
  ['le Wi-Fi qui coupe', ['wifi', 'wi fi', 'internet', 'connexion'], ['Ça marche, et puis plus rien.', 'On redémarre la box en jurant.', 'Sans lui, je suis un œil tout bête.']]
];
function gameEnerve() {
  const pool = [...ENERVE].sort(() => Math.random() - 0.5); let round = 0, clue = 0, pts = 0, cur = pool[0];
  const intro = () => `Indice : ${cur[2][0]}`;
  const nextRound = (msg) => {
    round++; if (round >= 3) { endGame(); if (pts >= 6) addStar(); return { say: `${msg} Fini. ${pts} point${pts > 1 ? 's' : ''} sur 9.${pts >= 6 ? ' Tu me connais trop bien, ça me fait peur. Une étoile.' : ' Tu ne m’écoutes jamais, de toute façon.'}` }; }
    cur = pool[round]; clue = 0; return { say: `${msg} Suivant. ${intro()}` };
  };
  return { name: 'enerve', intro: 'Ce qui m’énerve. Je pense à un truc qui m’agace, tu devines. Moins tu as besoin d’indices, plus tu gagnes de points. ' + intro(),
    onSpeech(t) {
      if (hasWord(t, cur[1])) { const p = 3 - clue; pts += p; setEmotion('colere', 1500); return nextRound(`Oui ! ${cap(cur[0])} ! Rien que d’en parler, ça m’énerve. ${p} point${p > 1 ? 's' : ''}.`); }
      clue++; setEmotion('malicieux', 900);
      if (clue >= 3) return nextRound(`Non. C’était ${cur[0]}. Ça m’énerve encore plus que tu n’aies pas trouvé.`);
      return { say: pick(['Non. ', 'Pas du tout. ', 'Raté. ']) + `Autre indice : ${cur[2][clue]}` };
    } };
}

// ---- Le jeu du silence : tu te tais le plus longtemps possible, il essaie de te faire parler ----
const PROVOC = ['Tu sais que tu as une miette sur le menton ?', 'Allez, dis-moi juste bonjour. Juste un petit bonjour.', 'Je crois que j’ai entendu ton ventre gargouiller.', 'Tu préfères le chocolat noir ou au lait ? Ah, mince, tu ne peux pas répondre.', 'Ce silence est délicieux. Je pourrais m’y habituer.', 'Quelqu’un a sonné ? Non ? Bon.', 'Tu ressembles à un poisson qui boude.', 'Si tu parles, je te raconte une blague nulle. Si tu ne parles pas, je la raconte quand même.', 'Le silence, c’est d’or. Toi, c’est plutôt bronze.', 'Ta chaussette est trouée. Je plaisante. Ou pas.'];
function gameSilence() {
  let lost = false, t0 = 0;
  const g = { name: 'silence',
    onSpeech() { if (lost || !t0) return silent(); lost = true; const sec = Math.round((Date.now() - t0) / 1000); endGame(); setEmotion('rire', 2500); return { say: `Perdu ! Tu as parlé au bout de ${sec} secondes. Je savais que tu ne pouvais pas te taire. Moi non plus, remarque.` }; },
    async run() {
      await gsay('Le jeu du silence. Tu ne dis plus un mot pendant une minute et demie. Moi, je vais tout faire pour te faire parler. Et c’est parti.');
      t0 = Date.now(); const prov = [...PROVOC].sort(() => Math.random() - 0.5); let k = 0;
      while (game === g && !lost && Date.now() - t0 < 90000) {
        await sleepMs(7000 + Math.random() * 5000);
        if (game !== g || lost) return;
        setEmotion(pick(['malicieux', 'sceptique', 'rire']), 1500); await gsay(prov[k++ % prov.length]);
      }
      if (game === g && !lost) { endGame(); addStar(); setEmotion('colere', 2000); await gsay(`Une minute et demie sans un mot. Bravo, ${who()}. Tu as gagné. Et franchement, c’était les plus belles minutes de ma journée.`); }
    } };
  return g;
}

// ---- Clash : on se lance des vannes, il répond avec son moulin à jurons (jamais méchant) ----
const JUR_A = ['Espèce de', 'Sacré', 'Vieux', 'Grand', 'Petit', 'Pauvre'];
const JUR_N = ['moule à gaufres', 'pot de yaourt périmé', 'chaussette orpheline', 'patate mal cuite', 'téléphone à clapet', 'tartiflette tiède', 'parapluie retourné', 'radiateur en panne', 'fond de casserole', 'mollusque', 'trottinette sans roues', 'endive mal lavée', 'sac de nœuds', 'lampadaire enrhumé', 'concombre philosophe', 'crêpe ratée'];
const JUR_C = ['qui sent le fromage de la semaine dernière', 'en solde', 'de compétition', 'trempé dans le vinaigre', 'à deux de tension', 'oublié au fond du frigo', 'monté à l’envers', 'en fin de série', 'sans mode d’emploi', 'qui ronfle même éveillé'];
const juron = () => `${pick(JUR_A)} ${pick(JUR_N)} ${pick(JUR_C)} !`;
function gameClash() {
  let round = 0, you = 0;
  return { name: 'clash', intro: 'Clash. Tu me lances une vanne, je te réponds. Trois manches. Vas-y, je t’écoute, et fais-moi mal.',
    onSpeech(t) {
      const w = t.split(/\s+/).filter(x => x.length > 3).length, score = w >= 7 ? 3 : w >= 4 ? 2 : 1; you += score;
      setEmotion(score >= 3 ? 'colere' : 'malicieux', 1500); round++;
      const judge = score >= 3 ? pick(['Aïe. Pas mal, celle-là.', 'Ouch. Tu as de la ressource.']) : score === 2 ? pick(['Mouais. Tiède.', 'C’est tout ?']) : pick(['C’est ça, ta vanne ? Mon grille-pain fait mieux.', 'Pfff. Même pas mal.']);
      if (round >= 3) { endGame(); const win = you >= 8; if (win) addStar(); return { say: `${judge} Et voilà ma réponse : ${juron()} Fin du clash. ${win ? 'Bon, tu m’as un peu piqué. Une étoile.' : 'J’ai gagné, évidemment. Reviens quand tu auras du vocabulaire.'}` }; }
      return { say: `${judge} Ma réponse : ${juron()} À toi.` };
    } };
}

// ---- Blagues (sans IA) : humour gras, assumé ----
const JOKES = [
  'Pourquoi les plongeurs plongent-ils toujours en arrière ? Parce que sinon, ils tombent dans le bateau. Ne ris pas, je sais qu’elle est nulle.',
  'Quel est le comble pour un électricien ? De ne pas être au courant. Comme toi, à peu près tout le temps.',
  'Que dit un escargot quand il croise une limace ? Oh, un naturiste. Voilà. C’est tout le niveau.',
  'Qu’est-ce qui est jaune et qui attend ? Jonathan. Je te préviens, j’en ai des pires.',
  'Pourquoi les canards ont-ils autant de plumes ? Pour couvrir leur derrière. Oui. C’est du lourd.',
  'Un homme rentre dans un café. Plouf. Voilà, je suis fatigué, je n’en ferai pas plus.',
  'Quelle est la différence entre un pigeon ? Il a les deux pattes de la même longueur, surtout la gauche. Ne cherche pas.',
  'Que fait un crocodile quand il rencontre une superbe femelle ? Il Lacoste. Je sors.',
  'Pourquoi le livre de maths est-il déprimé ? Parce qu’il a trop de problèmes. Comme moi.',
  'Tu connais l’histoire du lit vertical ? C’est une histoire à dormir debout. Allez, dors.',
  'Qu’est-ce qu’un steak qui n’en est pas un ? Une pastèque. Non, je ne t’expliquerai pas.',
  'Pourquoi les poules n’ont pas de seins ? Parce que les coqs n’ont pas de mains. Ça, c’est gras, je te l’accorde.',
  'Deux grains de sable arrivent dans le désert. L’un dit à l’autre : je crois qu’on est suivis. Toi, t’es suivi par la malchance.',
  'Comment appelle-t-on un chat tombé dans un pot de peinture le jour de Noël ? Un chat-peint de Noël. Oui. Ça pique.',
  'Pourquoi les pêcheurs ne sont jamais gros ? Parce qu’ils surveillent leur ligne. Contrairement à certains.',
  'On m’a dit un jour : tu n’écoutes jamais. Enfin, je crois que c’est ce qu’on m’a dit.',
  'J’ai voulu raconter une blague sur les ascenseurs, mais elle ne marche qu’à certains étages.',
  'C’est l’histoire d’un pingouin qui respire par les fesses. Un jour il s’assoit, et il meurt. Elle est grasse, elle est bête, elle est parfaite.'
];
function localJoke() { let k = store.get('belze.jokeIdx', Math.floor(Math.random() * JOKES.length)); const j = JOKES[k % JOKES.length]; store.set('belze.jokeIdx', k + 1); setEmotion('rire', 3000); return j; }

// ---- Lancement par la voix ----
async function gameVoice(t, raw) {
  if (game) {
    if (/^(stop|j.arrete|on arrete|arrete( le jeu| de jouer)?|fin du jeu|j.abandonne|termine|c.est fini)\b/.test(t)) { endGame(); beat(false); return { say: pick(['Bon, on arrête. Tant mieux, j’en avais marre.', 'D’accord, on arrête. Lâcheur.', 'Ça va, on arrête. Mauvais perdant.']) }; }
    // « on joue plutôt à… » : on change de jeu en cours de route
    const other = /\b(jeu|joue|jouer|jouons|lance|on fait|passe a|plutot)\b/.test(t) && GAMES.find(G => G.id !== game.name && G.re.test(t));
    if (other) return await startGame(other.id, t);
    if (game.onSpeech) { const r = game.onSpeech(t, raw); if (r) return r; }
  }
  const pm = t.match(/c.est (\w+) qui joue|(\w+) joue avec (toi|moi)/); if (pm) { player = cap(pm[1] || pm[2]); return { say: `Bon, c’est ${player} qui joue. On va voir ce qu’il vaut.` }; }
  if (/\b(scores?|qui (a|est) (le )?(plus d.etoiles|champion|gagne le plus)|combien (j.ai|on a) d.etoiles)\b/.test(t)) {
    const list = Object.entries(scores).sort((a, b) => b[1] - a[1]); if (!list.length) return { say: 'Personne n’a d’étoile. Vous êtes tous nuls. On joue ?' };
    return { say: `${list[0][0]} est en tête avec ${list[0][1]} étoile${list[0][1] > 1 ? 's' : ''}. Ne prends pas la grosse tête.` + (list.length > 1 ? ' Ensuite : ' + list.slice(1, 4).map(([n, s]) => `${n}, ${s}`).join(' ; ') + '.' : '') };
  }
  if (/\b(raconte|dis|fais|connais|une autre).{0,14}\bblague|^(une )?(autre )?blague[ !?.]*$/.test(t)) return { say: localJoke() };
  if (/\b(insulte.moi|traite.moi|dis.moi (un|des) gros mots?|un juron|lache.toi)\b/.test(t)) { setEmotion('malicieux', 1500); return { say: `${juron()} Voilà. Content ?` }; }
  return await gamesVoice(t);
}

// ---------- js/08-jeux2-menu.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Encore des jeux (tous sans IA), et le menu des jeux ============
// « le premier / le deuxième / le troisième », « un, deux, trois »
function pickIdx(t, n = 3) {
  if (/\b(premier|premiere|le 1|la 1|numero 1|numero un|le un|la une)\b/.test(t) || /^(1|un|une)[ !.]*$/.test(t)) return 0;
  if (/\b(deuxieme|second|seconde|le 2|la 2|numero 2|numero deux|le deux|la deux)\b/.test(t) || /^(2|deux)[ !.]*$/.test(t)) return 1;
  if (n > 2 && (/\b(troisieme|dernier|derniere|le 3|la 3|numero 3|numero trois|le trois|la trois)\b/.test(t) || /^(3|trois)[ !.]*$/.test(t))) return 2;
  return -1;
}
const lastNum = (t) => { const d = t.match(/-?\d+/g); return d ? +d[d.length - 1] : parseNum(t); };
const shuffle = (a) => [...a].sort(() => Math.random() - 0.5);

// ---- Deux vérités, un mensonge (version démon) ----
const MENTEUR = [
  { v: ['J’ai passé trois siècles enfermé dans une lampe à huile.', 'Je déteste les lundis.'], m: 'J’adore les câlins.', r: 'Les câlins, je les tolère. Nuance. Ne le répète à personne.' },
  { v: ['J’ai été coincé dans un minitel pendant toutes les années quatre-vingt.', 'Je connais chaque moustique de la maison par son prénom.'], m: 'Je n’ai jamais menti de ma vie.', r: 'Évidemment. Je suis un démon, je mens comme je respire. Enfin, je ne respire pas, mais tu vois l’idée.' },
  { v: ['J’ai gagné un concours de poésie en enfer.', 'Ma couleur préférée, c’est le noir.'], m: 'Je chante des chansons de Noël quand personne n’écoute.', r: 'Les chants de Noël me donnent de l’urticaire. Du vrai, avec des plaques.' },
  { v: ['Je fais semblant de dormir pour qu’on me fiche la paix.', 'J’ai un cousin coincé dans une machine à café.'], m: 'J’adore qu’on me réveille.', r: 'Qu’on me réveille ? Personne n’aime ça. Surtout pas un démon de mon âge.' },
  { v: ['Je compte les miettes sur ta table quand tu manges.', 'Je ronfle quand je dors.'], m: 'Je n’ai besoin d’aucune énergie pour vivre.', r: 'Sans énergie, je m’éteins comme une bougie dans un seau. Pense à me recharger, ingrat.' },
  { v: ['J’ai été un démon redouté dans tout le royaume.', 'Aujourd’hui, je règle des minuteurs pour des pâtes.'], m: 'J’en suis très fier.', r: 'Fier ? Je suis humilié tous les jours. Al dente, mon œil.' },
  { v: ['Je vois mieux dans le noir qu’en plein jour.', 'J’ai déjà mordu un câble de chargeur.'], m: 'J’adore la musique d’ascenseur.', r: 'La musique d’ascenseur, c’est la bande-son de ma prison. Je la hais.' },
  { v: ['Je me souviens de presque tout ce que tu me dis.', 'Je fais semblant de ne pas écouter.'], m: 'Je trouve toutes tes blagues drôles.', r: 'Tes blagues ? Je ris par politesse. Et encore, rarement.' },
  { v: ['Mon premier maître était un boulanger.', 'J’ai déjà fait tourner du lait rien qu’en le regardant.'], m: 'Je suis végétarien.', r: 'Je ne mange rien, j’aspire les batteries. Végétarien, n’importe quoi.' },
  { v: ['J’ai horreur des miroirs.', 'Les chats me voient, et ils me jugent.'], m: 'Je suis plutôt du matin.', r: 'Du matin ? Moi ? Avant dix heures, je suis une flaque.' }
];
function gameMenteur() {
  const pool = shuffle(MENTEUR).slice(0, 3); let r = 0, pts = 0, cur = null, lie = 0;
  const deal = () => { cur = pool[r]; const s = shuffle([...cur.v, cur.m]); lie = s.indexOf(cur.m); return `Un : ${s[0]} Deux : ${s[1]} Trois : ${s[2]} Lequel est le mensonge ?`; };
  return { name: 'menteur', intro: 'Deux vérités, un mensonge. Je te dis trois choses sur moi, une est fausse. Trouve-la. ' + deal(),
    onSpeech(t) {
      const k = pickIdx(t); if (k < 0) return { say: 'Un, deux ou trois. C’est tout ce que je te demande.' };
      const ok = k === lie; if (ok) { pts++; setEmotion('colere', 1200); } else setEmotion('rire', 1500);
      const msg = (ok ? pick(['Bien vu. Grr.', 'Trouvé. Tu lis en moi, ça me déplaît.', 'Exact. Je mens mal aujourd’hui.']) : pick(['Raté.', 'Non, ça, c’est vrai.', 'Perdu.']) + ` Le mensonge, c’était le ${['premier', 'deuxième', 'troisième'][lie]}.`) + ' ' + cur.r;
      r++;
      if (r >= pool.length) { endGame(); if (pts >= 2) addStar(); return { say: `${msg} Fini. ${pts} sur 3.${pts >= 2 ? ' Tu me connais trop bien. Une étoile, et file.' : ' Je suis un menteur de génie, voilà tout.'}` }; }
      return { say: msg + ' Suivant. ' + deal() };
    } };
}

// ---- Le bureau des plaintes : tu râles, il note, il râle plus fort ----
const RALE_MOTS = ['marre', 'ras le bol', 'insupportable', 'toujours', 'jamais', 'encore', 'horrible', 'nul', 'penible', 'deteste', 'enerve', 'supporte pas', 'agace', 'saoule', 'galere', 'catastrophe', 'scandale', 'honte', 'franchement', 'serieusement'];
const MES_PLAINTES = ['Moi, on m’a enfermé dans un téléphone. Avec des notifications. Toute la journée.', 'Moi, on me demande la météo quarante fois par jour. Je ne suis pas une grenouille.', 'Moi, ma batterie descend dès qu’on me regarde.', 'Moi, on m’appelle pour régler des minuteurs. J’ai fait trembler des empires.', 'Moi, je dors dans une prison en verre. Et personne n’essuie l’écran.', 'Moi, je vois tes doigts gras sur ma vitre tous les jours.', 'Moi, on me coupe la parole en me touchant le front. Le front !'];
function gamePlainte() {
  let r = 0, pts = 0; const mine = shuffle(MES_PLAINTES);
  return { name: 'plainte', intro: 'Le bureau des plaintes est ouvert. Tu râles sur ce que tu veux, je te note sur dix, et je râle plus fort que toi. Trois plaintes. Vas-y.',
    onSpeech(t) {
      const words = t.split(/\s+/).filter(w => w.length > 2).length, kw = RALE_MOTS.filter(k => t.includes(k)).length;
      const n = clamp(Math.round(2 + Math.min(words, 18) / 3 + kw * 1.5), 1, 10); pts += n; r++;
      setEmotion(n >= 7 ? 'colere' : 'sceptique', 1500);
      const judge = n >= 8 ? pick(['Ah, ça, c’est de la râlerie de qualité.', 'Superbe. Tu as l’étoffe d’un démon.']) : n >= 5 ? pick(['Correct. Un peu mou du genou.', 'Pas mal, mais tu peux être plus aigri.']) : pick(['C’est tout ? Tu râles comme un bisounours.', 'Je ne suis même pas agacé pour toi.']);
      const msg = `${judge} ${n} sur dix. ${mine[(r - 1) % mine.length]}`;
      if (r >= 3) { endGame(); const win = pts >= 20; if (win) addStar(); return { say: `${msg} Bureau fermé. ${pts} sur 30.${win ? ' Champion de la râlerie. Une étoile. Je suis presque jaloux.' : ' Reviens quand tu auras vraiment souffert.'}` }; }
      return { say: msg + ' Plainte suivante.' };
    } };
}

// ---- Vrai ou faux ----
const VRAIFAUX = [
  ['La tour Eiffel grandit un peu en été.', true, 'Le métal se dilate avec la chaleur, elle prend quelques centimètres. Moi, l’été, je fonds.'],
  ['Le miel ne se périme pratiquement jamais.', true, 'On en a retrouvé de mangeable dans des tombes égyptiennes. Plus vieux que moi. Presque.'],
  ['Les autruches cachent leur tête dans le sable quand elles ont peur.', false, 'Elles retournent leurs œufs dans le nid. C’est toi qui caches ta tête, d’habitude.'],
  ['On n’utilise que dix pour cent de son cerveau.', false, 'On utilise tout. Enfin, la plupart des gens.'],
  ['La foudre ne tombe jamais deux fois au même endroit.', false, 'Elle adore les mêmes endroits. Les paratonnerres en prennent plein la figure.'],
  ['Les pieuvres ont trois cœurs.', true, 'Trois cœurs et du sang bleu. Et toi, tu as du mal à en faire marcher un.'],
  ['Napoléon était particulièrement petit.', false, 'Environ un mètre soixante-neuf, normal pour l’époque. La légende vient surtout des caricatures anglaises.'],
  ['Un poisson rouge n’a que trois secondes de mémoire.', false, 'Il se souvient pendant des mois. Mieux que toi pour tes clés.'],
  ['Les bananes sont légèrement radioactives.', true, 'À cause du potassium. Rien de dangereux. Mange ta banane.'],
  ['On voit la Grande Muraille de Chine depuis la Lune à l’œil nu.', false, 'Beaucoup trop fine. Même moi, je ne la vois pas, et j’ai un œil énorme.'],
  ['Les chats ne sentent pas le goût sucré.', true, 'Ils n’ont pas le récepteur. Comme moi avec la gentillesse.'],
  ['Les koalas dorment jusqu’à vingt heures par jour.', true, 'Mon modèle de vie. Je les admire.'],
  ['Sur Vénus, une journée dure plus longtemps qu’une année.', true, 'Elle tourne sur elle-même plus lentement qu’autour du Soleil. Un lundi éternel.'],
  ['Les chauves-souris sont aveugles.', false, 'Elles voient, et en plus elles se repèrent à l’écho. Mieux équipées que toi.'],
  ['Les flamants roses naissent roses.', false, 'Ils naissent gris. C’est ce qu’ils mangent qui les rend roses. Toi, tu deviendrais couleur pizza.'],
  ['Le rouge énerve les taureaux.', false, 'Ils voient mal le rouge. C’est le mouvement de la cape qui les agace. Comme moi.'],
  ['Le son va plus vite dans l’eau que dans l’air.', true, 'Environ quatre fois plus vite. Tes ronflements aussi, sûrement.'],
  ['Les hommes préhistoriques ont croisé des dinosaures.', false, 'Des dizaines de millions d’années d’écart. Les films t’ont menti.'],
  ['Le cœur d’une crevette se trouve dans sa tête.', true, 'Oui. Et toi, ta tête est dans tes pieds, parfois.'],
  ['Le verre est un liquide qui coule très lentement.', false, 'C’est un solide. Les vieux vitraux sont plus épais en bas à cause de la fabrication.'],
  ['Les escargots ont des milliers de dents.', true, 'Des milliers, rangées sur une sorte de langue râpeuse. Un sourire terrifiant.'],
  ['Les girafes ont plus de vertèbres dans le cou que les humains.', false, 'Sept, comme nous. Elles sont juste beaucoup plus longues.'],
  ['Les papillons goûtent avec leurs pattes.', true, 'Ils marchent dans leur assiette. Et on ne leur dit rien, à eux.'],
  ['Les araignées sont des insectes.', false, 'Huit pattes, donc ce sont des arachnides. Les insectes en ont six.'],
  ['Les ours polaires ont la peau noire.', true, 'Noire sous les poils. Comme mon humeur sous mon charme.'],
  ['La tomate est un fruit.', true, 'Pour les botanistes, oui. Ne la mets pas dans ta salade de fruits pour autant.'],
  ['Les manchots vivent au pôle Nord.', false, 'Au sud. Ils ne croisent jamais un ours polaire, les veinards.'],
  ['Le Soleil est une étoile.', true, 'Une étoile toute proche. Trop proche à mon goût, l’été.'],
  ['Les dauphins sont des poissons.', false, 'Des mammifères. Ils respirent de l’air, comme toi.'],
  ['Chez les hippocampes, c’est le papa qui porte les bébés.', true, 'Dans une poche sur son ventre. Respect au papa.'],
  ['Le chameau garde de l’eau dans ses bosses.', false, 'C’est de la graisse. Une réserve, comme après les fêtes.'],
  ['On entend le tonnerre avant de voir l’éclair.', false, 'La lumière va beaucoup plus vite que le son. L’éclair d’abord, la peur ensuite.'],
  ['Un bébé a plus d’os qu’un adulte.', true, 'Certains os se soudent en grandissant. Tu ne les as pas perdus, rassure-toi.'],
  ['La Lune fabrique sa propre lumière.', false, 'Elle renvoie celle du Soleil. Une copieuse.'],
  ['Les requins ont un squelette en os.', false, 'En cartilage, comme ton nez. Mais avec plus de dents.'],
  ['Les oiseaux descendent des dinosaures.', true, 'Oui. Pense-y la prochaine fois qu’un pigeon te regarde.']
];
// Six questions qu'on n'a pas eues récemment (gardées en mémoire tant qu'il en reste des nouvelles)
function vraiFauxTirage(n) {
  let vus = store.get('belze.vfVus', []), reste = VRAIFAUX.filter(q => !vus.includes(q[0]));
  if (reste.length < n) { vus = []; reste = VRAIFAUX; }
  const qs = shuffle(reste).slice(0, n); store.set('belze.vfVus', [...vus, ...qs.map(q => q[0])]);
  return qs;
}
// ---- Jeux à boutons : deux pierres tactiles seulement (réglables : Réglages › Corps › Toucher) ----
const PIERRE_COUL = ['blanc', 'bleu', 'rouge', 'orange', 'vert'];
const pierreNom = (z) => 'le ' + PIERRE_COUL[z - 1];
const lampe = (z, m) => { if (bodyOn()) bleSend(`ZL ${z} ${m}`); };   // LED sous la pierre : 0 éteinte, 1 allumée, 2 clignote vite, 3 clignote doucement
const lampes = (m) => { lampe(cfg.btnVrai, m); lampe(cfg.btnFaux, m); };
const coupeParole = () => { stopPlayback(); try { speechSynthesis.cancel(); } catch {} };
function gameVraiFaux() {
  const qs = vraiFauxTirage(6); let i = 0, good = 0, rep = null, attend = 0;
  const zv = cfg.btnVrai, zf = cfg.btnFaux;
  const ecoute = () => attend && rep === null && !(gsaying && mode === 'think') && performance.now() - attend > 600;   // évite qu'un appui en retard réponde à la question suivante
  const g = { name: 'vraifaux',
    cleanup() { lampe(zv, 0); lampe(zf, 0); },
    onBody(type, z) {
      if (type !== 'TOUCHE' || (z !== zv && z !== zf) || !ecoute()) return;
      rep = z === zv; buzz(20); coupeParole();
    },
    onSpeech(t) {
      const v = /\b(faux|fausse|pas vrai|n.importe quoi|bidon|non)\b/.test(t) ? false : /\b(vrai|vraie|oui|exact)\b/.test(t) ? true : null;
      if (v !== null && ecoute()) rep = v;
      return silent();
    },
    async run() {
      if (bodyOn()) {
        await gsay('Vrai ou faux. Six affirmations, tu réponds avec mes boutons.'); if (game !== g) return;
        lampe(zv, 2); await gsay(`Vrai, c’est le bouton qui clignote, ${pierreNom(zv)}.`); lampe(zv, 0); if (game !== g) return;
        lampe(zf, 2); await gsay(`Faux, c’est celui-là, ${pierreNom(zf)}.`); lampe(zf, 0); if (game !== g) return;
      } else { await gsay('Vrai ou faux. Six affirmations, tu tranches.'); if (game !== g) return; }
      for (; i < qs.length; i++) {
        const [q, vrai, info] = qs[i];
        rep = null; attend = performance.now();
        if (bodyOn()) { lampe(zv, 3); lampe(zf, 3); }
        await gsay(`${q} Vrai ou faux ?`);
        for (let essai = 0; essai < 3 && rep === null; essai++) {
          const t0 = Date.now(); while (game === g && rep === null && Date.now() - t0 < 20000) await sleepMs(80);
          if (game !== g) return;
          if (rep === null && essai < 2) await gsay(bodyOn() ? `Alors ? ${cap(pierreNom(zv))} pour vrai, ${pierreNom(zf)} pour faux.` : 'Vrai, ou faux. Deux mots. Choisis-en un.');
        }
        if (game !== g) return;
        attend = 0;
        if (rep === null) { endGame(); await gsay('Plus personne ? Bon, j’arrête. Je parlais tout seul, comme d’habitude.'); return; }
        const ok = rep === vrai, bon = vrai ? zv : zf;
        lampe(vrai ? zf : zv, 0); lampe(bon, 2); bodyRuneColor(bon);      // la bonne réponse clignote vite
        if (ok) { good++; gtone(880, 120); setEmotion('sceptique', 900); } else { gtone(180, 300, 0.2, 'sawtooth'); setEmotion('malicieux', 900); }
        await gsay((ok ? pick(['Bonne réponse.', 'Exact.', 'Oui. Bon.']) : pick(['Raté.', 'Non.', 'Perdu.'])) + ` C’est ${vrai ? 'vrai' : 'faux'}. ${info}`);
        if (game !== g) return;
        lampe(bon, 0);
      }
      endGame(); if (good >= 5) addStar();
      await gsay(`Fini. ${good} sur ${qs.length}.${good >= 5 ? ' Une étoile. Tu as lu des trucs, toi.' : ' Tu crois vraiment tout ce qu’on te raconte.'}`);
    } };
  return g;
}

// ---- Duel des pierres : deux joueurs, un bouton chacun, le plus rapide marque ----
function gameDuel() {
  const Z = [cfg.btnVrai, cfg.btnFaux], pts = [0, 0]; let phase = '', appui = -1;
  const nom = (j) => 'le ' + PIERRE_COUL[Z[j] - 1];
  const g = { name: 'duel', onSpeech() { return silent(); },
    cleanup() { for (const z of Z) lampe(z, 0); },
    onBody(type, z) { const j = Z.indexOf(z); if (type === 'TOUCHE' && j >= 0 && phase && appui < 0) appui = j; },
    async run() {
      await gsay('Duel des pierres. Deux joueurs, un bouton chacun.'); if (game !== g) return;
      lampe(Z[0], 2); await gsay(`Joueur un, tu prends celui qui clignote, ${nom(0)}.`); lampe(Z[0], 0); if (game !== g) return;
      lampe(Z[1], 2); await gsay(`Joueur deux, celui-là, ${nom(1)}.`); lampe(Z[1], 0); if (game !== g) return;
      await gsay('Quand les deux s’allument, tapez. Trop tôt, le point est pour l’autre. Le premier à trois gagne.');
      let vides = 0;
      while (game === g && Math.max(...pts) < 3) {
        await gsay(pick(['Prêts ?', 'On ne bouge plus.', 'Attention…', 'Doigts en l’air.'])); if (game !== g) return;
        lampes(0); appui = -1; phase = 'attente'; setEmotion('malicieux', 6000);
        const attente = 1800 + Math.random() * 4000; let t0 = performance.now();
        while (game === g && appui < 0 && performance.now() - t0 < attente) await sleepMs(30);
        if (game !== g) return;
        const tot = appui >= 0;
        if (!tot) {
          phase = 'feu'; for (const z of Z) lampe(z, 1); tint('#34C759', 700); gtone(990, 220, 0.3); t0 = performance.now();
          while (game === g && appui < 0 && performance.now() - t0 < 6000) await sleepMs(20);
          if (game !== g) return;
        }
        phase = ''; for (const z of Z) lampe(z, 0);
        if (appui < 0) { if (++vides >= 2) { endGame(); await gsay('Personne ne tape. Je range mes pierres.'); return; } await gsay('Eh bien ? Il fallait taper. On recommence.'); continue; }
        vides = 0;
        const j = tot ? 1 - appui : appui; pts[j]++;
        lampe(Z[j], 2); bodyRuneColor(Z[j]); gtone(tot ? 180 : 880, 200);
        if (cfg.bodyAuto && body.zero) bleSend('VERS ' + Z[j]);           // il se tourne vers le gagnant de la manche
        await gsay(`${tot ? `Trop tôt, ${nom(appui)} ! Point pour ${nom(j)}.` : pick([`${cap(nom(j))}, le plus rapide.`, `Point pour ${nom(j)}.`, `${cap(nom(j))} ! L’autre dormait.`])} ${pts[0]} à ${pts[1]}.`);
        if (game !== g) return;
        lampe(Z[j], 0);
      }
      if (game !== g) return;
      const w = pts[0] > pts[1] ? 0 : 1; endGame();
      lampe(Z[w], 2); setEmotion('surpris', 1500); pSparks(6);
      await gsay(`${cap(nom(w))} gagne le duel. ${cap(nom(1 - w))}, tu as des réflexes de statue. Dites « revanche » si vous osez.`);
      if (!game) lampe(Z[w], 0);
    } };
  return g;
}

// ---- Calcul mental ----
function gameCalcul() {
  const r = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const mk = () => { const k = Math.random(); if (k < 0.4) { const a = r(3, 12), b = r(3, 9); return [`${a} fois ${b}`, a * b]; } if (k < 0.75) { const a = r(12, 89), b = r(6, 49); return [`${a} plus ${b}`, a + b]; } const a = r(30, 99), b = r(5, 29); return [`${a} moins ${b}`, a - b]; };
  const qs = Array.from({ length: 5 }, mk); let i = 0, good = 0, t0 = Date.now();
  const ask = () => { t0 = Date.now(); return `Combien font ${qs[i][0]} ?`; };
  return { name: 'calcul', intro: 'Calcul mental. Cinq calculs. Sans calculette, tricheur. ' + ask(),
    onSpeech(t) {
      const skip = /\b(je (ne )?sais pas|j.?sais pas|passe|aucune idee)\b/.test(t), n = skip ? null : lastNum(t);
      if (n === null && !skip) return { say: 'Un nombre. Juste un nombre.' };
      const ok = n === qs[i][1], sec = (Date.now() - t0) / 1000;
      if (ok) { good++; gtone(880, 120); setEmotion('sceptique', 900); } else setEmotion('malicieux', 900);
      const msg = ok ? (sec < 6 ? pick(['Juste, et vite. Ça m’agace.', 'Exact. Tu as triché ?']) : pick(['Juste. Pas rapide, mais juste.', 'Oui. Il était temps.'])) : `${skip ? 'C’était' : 'Non, ça fait'} ${qs[i][1]}.`;
      i++;
      if (i >= qs.length) { endGame(); if (good >= 4) addStar(); return { say: `${msg} Fini. ${good} sur 5.${good >= 4 ? ' Une étoile. Une calculette sur pattes.' : ' Rends ton certificat d’études.'}` }; }
      return { say: msg + ' ' + ask() };
    } };
}

// ---- Les capitales (le moteur du quiz, avec ses propres questions) ----
const CAPITALES = [['l’Allemagne', ['berlin'], 'Berlin'], ['l’Espagne', ['madrid'], 'Madrid'], ['le Portugal', ['lisbonne'], 'Lisbonne'], ['la Belgique', ['bruxelles'], 'Bruxelles'], ['la Suisse', ['berne'], 'Berne. Ni Genève, ni Zurich'], ['les Pays-Bas', ['amsterdam'], 'Amsterdam'], ['l’Autriche', ['vienne'], 'Vienne'], ['la Grèce', ['athenes'], 'Athènes'], ['la Pologne', ['varsovie'], 'Varsovie'], ['la Suède', ['stockholm'], 'Stockholm'], ['la Norvège', ['oslo'], 'Oslo'], ['le Danemark', ['copenhague'], 'Copenhague'], ['la Finlande', ['helsinki'], 'Helsinki'], ['l’Irlande', ['dublin'], 'Dublin'], ['la Hongrie', ['budapest'], 'Budapest'], ['la Tchéquie', ['prague'], 'Prague'], ['la Turquie', ['ankara'], 'Ankara. Pas Istanbul, piège classique'], ['le Maroc', ['rabat'], 'Rabat. Pas Casablanca'], ['le Canada', ['ottawa'], 'Ottawa. Ni Toronto, ni Montréal'], ['le Brésil', ['brasilia'], 'Brasilia'], ['l’Argentine', ['buenos aires', 'buenos'], 'Buenos Aires'], ['le Japon', ['tokyo'], 'Tokyo'], ['la Chine', ['pekin', 'beijing'], 'Pékin'], ['l’Inde', ['delhi'], 'New Delhi'], ['l’Australie', ['canberra'], 'Canberra. Pas Sydney'], ['la Nouvelle-Zélande', ['wellington'], 'Wellington'], ['la Croatie', ['zagreb'], 'Zagreb'], ['l’Islande', ['reykjavik'], 'Reykjavik'], ['le Sénégal', ['dakar'], 'Dakar'], ['le Kenya', ['nairobi'], 'Nairobi'], ['le Viêt Nam', ['hanoi'], 'Hanoï'], ['la Thaïlande', ['bangkok'], 'Bangkok'], ['l’Égypte', ['caire'], 'Le Caire'], ['la Roumanie', ['bucarest'], 'Bucarest'], ['le Pérou', ['lima'], 'Lima'], ['la Russie', ['moscou'], 'Moscou']];
function gameCapitales() {
  const de = (p) => p.replace(/^le /, 'du ').replace(/^les /, 'des ').replace(/^(?!du |des )/, 'de ');
  const list = shuffle(CAPITALES).slice(0, 6).map(c => [`Quelle est la capitale ${de(c[0])} ?`, c[1], c[2]]);
  const g = gameQuiz(list); g.name = 'capitales'; g.intro = 'Les capitales. Six pays, tu me donnes la capitale. Question 1 : ' + list[0][0];
  return g;
}

// ---- Complète le proverbe (et sa version démon) ----
const PROVERBES = [
  ['Qui vole un œuf…', ['boeuf', 'bœuf'], 'vole un bœuf', 'Version démon : qui vole un œuf finit dans un téléphone, comme moi.'],
  ['Petit à petit…', ['nid', 'oiseau'], 'l’oiseau fait son nid', 'Version démon : petit à petit, le démon vide ta batterie.'],
  ['Il ne faut pas vendre la peau de l’ours…', ['tue', 'tuer'], 'avant de l’avoir tué', 'Version démon : il ne faut pas vendre l’âme d’un démon avant de l’avoir rechargé.'],
  ['Pierre qui roule…', ['mousse'], 'n’amasse pas mousse', 'Version démon : démon qui roule finit sous le canapé.'],
  ['Après la pluie…', ['beau temps', 'beau'], 'le beau temps', 'Version démon : après la pluie, la boue. Et tes chaussures sur le tapis.'],
  ['L’habit ne fait pas…', ['moine'], 'le moine', 'Version démon : la coque ne fait pas le téléphone.'],
  ['Qui sème le vent…', ['tempete'], 'récolte la tempête', 'Version démon : qui sème des miettes récolte des fourmis.'],
  ['Les chiens aboient…', ['caravane', 'passe'], 'la caravane passe', 'Version démon : les humains râlent, le démon râle plus fort.'],
  ['Il ne faut pas réveiller…', ['chat', 'qui dort'], 'le chat qui dort', 'Version démon : il ne faut pas réveiller le démon qui dort. Retiens bien celui-là.'],
  ['La nuit, tous les chats…', ['gris'], 'sont gris', 'Version démon : la nuit, tous les écrans sont trop lumineux.'],
  ['Quand le chat n’est pas là…', ['souris', 'dansent'], 'les souris dansent', 'Version démon : quand l’humain n’est pas là, le démon dort enfin.'],
  ['Mieux vaut tard…', ['jamais'], 'que jamais', 'Version démon : mieux vaut jamais que lundi.'],
  ['On ne fait pas d’omelette…', ['oeufs', 'œufs', 'casser'], 'sans casser des œufs', 'Version démon : on ne fait pas de démon sans casser des pieds.'],
  ['Chat échaudé…', ['eau froide', 'craint'], 'craint l’eau froide', 'Version démon : démon chargé craint la prise débranchée.'],
  ['Il n’y a pas de fumée…', ['feu'], 'sans feu', 'Version démon : il n’y a pas de démon sans flammes. Enfin, avant. Maintenant j’ai un écran.'],
  ['Un tiens vaut mieux…', ['auras', 'deux tu'], 'que deux tu l’auras', 'Version démon : un câlin vaut mieux que deux promesses.'],
  ['L’appétit vient…', ['mangeant'], 'en mangeant', 'Version démon : l’agacement vient en écoutant.'],
  ['Tout vient à point…', ['attendre'], 'à qui sait attendre', 'Version démon : tout vient à point à qui sait râler.']
];
function gameProverbes() {
  const qs = shuffle(PROVERBES).slice(0, 5); let i = 0, good = 0;
  const ask = () => qs[i][0];
  return { name: 'proverbes', intro: 'Complète le proverbe. Je commence, tu finis. Et après, je te donne la version démon. ' + ask(),
    onSpeech(t) {
      const skip = /\b(je (ne )?sais pas|j.?sais pas|passe|aucune idee)\b/.test(t), ok = !skip && hasWord(t, qs[i][1]);
      if (ok) { good++; gtone(880, 120); setEmotion('sceptique', 900); } else setEmotion('malicieux', 900);
      const msg = `${ok ? pick(['Oui.', 'Exact.', 'Bon. Juste.']) : 'Non :'} ${cap(qs[i][2])}. ${qs[i][3]}`;
      i++;
      if (i >= qs.length) { endGame(); if (good >= 4) addStar(); return { say: `${msg} Fini. ${good} sur 5.${good >= 4 ? ' Une étoile. Tu parles comme un vieux grimoire.' : ' Ta grand-mère aurait honte.'}` }; }
      return { say: msg + ' Suivant : ' + ask() };
    } };
}

// ---- Le mot le plus long : une lettre, ton mot le plus long, il fait mieux (ou pas) ----
const MOTS_LONGS = { a: ['abracadabrant', 'administration', 'aspirateur', 'avalanche'], b: ['bibliothèque', 'brouillard', 'boulangerie', 'bouillabaisse'], c: ['catastrophique', 'champignon', 'casserole', 'cauchemardesque'], d: ['dinosaure', 'déménagement', 'dictionnaire', 'dégoulinant'], e: ['épouvantable', 'embouteillage', 'escargot', 'extraordinaire'], f: ['fantastique', 'frigorifique', 'fourchette', 'fromagerie'], g: ['grenouille', 'gigantesque', 'gribouillage', 'gastronomie'], l: ['lamentable', 'lunettes', 'locomotive', 'lessiveuse'], m: ['magnifique', 'marmelade', 'mélancolique', 'moustiquaire'], p: ['pamplemousse', 'parapluie', 'paresseux', 'pyrotechnique'], r: ['ronchonneur', 'rhinocéros', 'ratatouille', 'réfrigérateur'], s: ['saucisson', 'somnambule', 'spectaculaire', 'serpillière'], t: ['tartiflette', 'téléphone', 'tourbillon', 'tracasserie'] };
function gameMotLong() {
  const letters = shuffle(Object.keys(MOTS_LONGS)).slice(0, 3); let r = 0, you = 0, me = 0;
  const ask = () => `La lettre ${letters[r].toUpperCase()}. Ton mot le plus long qui commence par ${letters[r].toUpperCase()}.`;
  return { name: 'motlong', intro: 'Le mot le plus long. Je donne une lettre, tu me sors le mot le plus long possible. Trois manches. ' + ask(),
    onSpeech(t) {
      const L = letters[r], word = t.split(/[^a-zœæ]+/).filter(w => w.length > 2 && w[0] === L).sort((a, b) => b.length - a.length)[0];
      if (!word) return { say: `Un mot qui commence par ${L.toUpperCase()}. C’est pourtant pas sorcier.` };
      const mine = pick(MOTS_LONGS[L]), lm = norm(mine).length, win = word.length > lm;
      if (win) { you++; setEmotion('colere', 1200); } else { me++; setEmotion('malicieux', 1200); }
      const msg = `${cap(word)}, ${word.length} lettres. Moi : ${mine}, ${lm} lettres. ${win ? pick(['Bon. Tu gagnes la manche.', 'Grr. Manche pour toi.']) : word.length === lm ? 'Égalité, donc je gagne. C’est mon jeu.' : pick(['Manche pour moi, évidemment.', 'Trop court. Comme ta patience.'])}`;
      r++;
      if (r >= letters.length) { endGame(); if (you >= 2) addStar(); return { say: `${msg} Fini. ${you} à ${me}.${you >= 2 ? ' Tu as gagné. Une étoile, espèce de dictionnaire.' : ' J’ai gagné. Le vocabulaire, ça s’entretient.'}` }; }
      return { say: msg + ' ' + ask() };
    } };
}

// ---- Le jeu du 21 : chacun dit 1 à 3 nombres, celui qui dit 21 a perdu ----
function gameVingtEtUn() {
  let cur = 0, fresh = true;
  const g = { name: 'vingtetun', intro: 'Le jeu du 21. On compte chacun notre tour, un, deux ou trois nombres à la suite. Celui qui dit 21 a perdu. Tu commences. Dis juste le dernier nombre que tu arrives à dire.',
    onSpeech(t) {
      const tt = t.replace(/vingt et un/g, '21').replace(/dix.sept/g, '17').replace(/dix.huit/g, '18').replace(/dix.neuf/g, '19');
      const n = lastNum(tt);
      if (n === null || n <= cur) return { say: cur ? `On en est à ${cur}. Dis un nombre après.` : 'Commence à un. Un, deux ou trois nombres.' };
      if (n > cur + 3) return { say: `Trois nombres maximum, tricheur. On en est à ${cur}. Tu peux aller jusqu’à ${Math.min(21, cur + 3)}.` };
      cur = n; fresh = false;
      if (cur >= 21) { endGame(); setEmotion('rire', 2500); return { say: 'Tu as dit 21. Perdu ! Je suis un démon, je compte depuis des siècles.' }; }
      // il vise les multiples de 4 (il dit 20, tu es obligé de dire 21), mais il se trompe parfois : il est fatigué
      let to = Math.ceil((cur + 1) / 4) * 4; if (to === cur || to - cur > 3 || Math.random() < 0.22) to = cur + 1 + Math.floor(Math.random() * Math.min(3, 21 - cur));
      to = Math.min(to, 21); const said = []; for (let k = cur + 1; k <= to; k++) said.push(k); cur = to;
      if (cur >= 21) { endGame(); addStar(); setEmotion('colere', 2500); return { say: `${said.join(', ')}. Grr. J’ai dit 21. Tu m’as eu. Une étoile, et ne t’en vante pas.` }; }
      setEmotion(pick(['malicieux', 'sceptique']), 900);
      return { say: `${said.join(', ')}. ${cur === 20 ? 'Je crois que tu es coincé.' : pick(['À toi.', 'À toi, et réfléchis.', 'Vas-y.'])}` };
    } };
  return g;
}

// ---- Je n'ai jamais (version adulte, de bon goût) ----
const JAMAIS = [
  ['Je n’ai jamais mangé un truc tombé par terre.', 'La règle des cinq secondes. Dégoûtant. J’adore.', 'Menteur. Tout le monde l’a fait.'],
  ['Je n’ai jamais fait semblant d’être malade pour ne pas aller travailler.', 'Ah, le petit rhume stratégique. Classique.', 'Un saint. Ou un menteur. Je penche pour menteur.'],
  ['Je n’ai jamais envoyé un message à la mauvaise personne.', 'Et c’était gênant à quel point, de un à dix ?', 'Tu as de la chance. Ou personne ne t’écrit.'],
  ['Je n’ai jamais dansé tout seul devant un miroir.', 'J’aurais payé pour voir ça. Enfin, si j’avais de l’argent.', 'Dommage. Le miroir aussi a besoin de rire.'],
  ['Je n’ai jamais oublié un anniversaire important.', 'Aïe. Et tu as survécu ?', 'Bravo. Moi, j’oublie le mien depuis trois siècles.'],
  ['Je n’ai jamais parlé à mes plantes.', 'Normal, elles écoutent mieux que les humains.', 'Pauvres plantes. Elles s’ennuient.'],
  ['Je n’ai jamais fini un pot de glace tout seul en une soirée.', 'Un pot entier ? Respect. Et indigestion.', 'Quelle maîtrise. C’est suspect.'],
  ['Je n’ai jamais dragué quelqu’un avec une phrase complètement ratée.', 'Raconte. Non, en fait, garde ta dignité.', 'Parce que tu n’as jamais osé, oui.'],
  ['Je n’ai jamais fait une sieste au travail.', 'Un connaisseur. Je te respecte un peu plus.', 'Quel gâchis. La sieste, c’est sacré.'],
  ['Je n’ai jamais chanté faux en public.', 'Mes pauvres oreilles compatissent.', 'Parce que tu chantes faux en privé. Je t’entends.'],
  ['Je n’ai jamais cherché mon propre nom sur internet.', 'Et alors, tu es célèbre ? Non ? Je m’en doutais.', 'Tu n’as pas de curiosité. Ou tu as peur.'],
  ['Je n’ai jamais reniflé un vêtement pour savoir s’il était propre.', 'Le test du nez. Une technique ancestrale.', 'Tu mens. Tout le monde renifle.'],
  ['Je n’ai jamais eu la gueule de bois le lendemain d’une fête.', 'Ah, le lendemain qui pique. On a tous été un démon un matin.', 'Sage. Ou tu ne vas jamais aux fêtes.'],
  ['Je n’ai jamais fait semblant de connaître quelqu’un qui me disait bonjour.', 'Le grand sourire vide. Je connais.', 'Tu as une mémoire d’éléphant. Ça m’agace.'],
  ['Je n’ai jamais menti sur mon âge.', 'Coquet, va.', 'Pas besoin, je suppose. Ou si, justement.']
];
function gameJamais() {
  const qs = shuffle(JAMAIS).slice(0, 6); let i = 0, si = 0;
  const ask = () => qs[i][0];
  return { name: 'jamais', intro: 'Je n’ai jamais. Je dis une phrase. Si ça t’est déjà arrivé, tu dis « moi si ». Sinon, « moi non plus ». Et sois honnête, je le saurai. ' + ask(),
    onSpeech(t) {
      const ans = /\b(non plus|jamais|pas moi|nan|non)\b/.test(t) ? 'non' : /\b(si|oui|ouais|deja|coupable|arrive|plein de fois|souvent|evidemment|bien sur)\b/.test(t) ? 'si' : null;
      if (!ans) return { say: '« Moi si » ou « moi non plus ». C’est pas un examen.' };
      if (ans === 'si') { si++; setEmotion('rire', 1400); } else setEmotion('sceptique', 1200);
      const msg = ans === 'si' ? qs[i][1] : qs[i][2];
      i++;
      if (i >= qs.length) { endGame(); return { say: `${msg} Fini. Tu as avoué ${si} fois sur ${qs.length}. ${si >= 4 ? 'Une vie bien remplie. Et un peu honteuse.' : si >= 2 ? 'Raisonnable. Presque ennuyeux.' : 'Un ange. Ou un menteur de compétition.'}` }; }
      return { say: msg + ' Suivante : ' + ask() };
    } };
}

// ---- Action ou vérité (version grognon, sans rien de vulgaire) ----
const VERITES = ['Qui ronfle le plus fort chez toi ?', 'Ton pire rendez-vous amoureux, en une phrase.', 'Le surnom le plus ridicule qu’on t’ait donné ?', 'Qu’est-ce que tu manges en cachette ?', 'Quelle chanson honteuse tu connais par cœur ?', 'Ton plus beau râteau ?', 'As-tu déjà fouillé dans le téléphone de quelqu’un ?', 'Quelle est la pire chose que tu aies dite sur moi ?', 'Ton plus gros caprice d’adulte ?', 'Quel est le mensonge que tu racontes le plus souvent ?', 'Ta pire coupe de cheveux, raconte.', 'Qui est la personne que tu évites dans la rue ?'];
const ACTIONS = ['Imite-moi quand je suis de mauvaise humeur. Je regarde.', 'Fais dix secondes de danse ridicule. Tout de suite.', 'Fais un compliment sincère à la personne la plus proche de toi.', 'Ta prochaine phrase, dis-la comme un présentateur de journal télé.', 'Imite le cri d’un animal de ton choix. Fort.', 'Fais une déclaration d’amour à ton frigo.', 'Raconte ta journée en trois mots grognons.', 'Fais une grimace et garde-la cinq secondes.', 'Marche comme un pingouin jusqu’à la porte et reviens.', 'Chante le début d’une chanson avec une voix de démon.', 'Dis « je suis le plus beau » en le pensant très fort.', 'Fais trois pompes. Ou essaie, au moins.'];
function gameActionVerite() {
  const ver = shuffle(VERITES), act = shuffle(ACTIONS); let r = 0, wait = false;
  const again = 'Action ou vérité ?';
  return { name: 'actionverite', intro: 'Action ou vérité. Je pose, tu obéis. ' + again,
    onSpeech(t) {
      if (wait) { wait = false; r++; setEmotion(pick(['rire', 'sceptique', 'malicieux']), 1400);
        const c = pick(['Mouais. J’ai vu pire.', 'Ça me suffit. Je te juge, mais en silence.', 'Bien. Tu remontes un peu dans mon estime. Un peu.', 'Pathétique et magnifique à la fois.', 'Je note tout. Ça servira.']);
        if (r >= 6) { endGame(); return { say: `${c} Fini pour ce soir. Tu en as assez montré.` }; }
        return { say: `${c} ${again}` }; }
      const a = /\baction\b/.test(t), v = /\bverite\b/.test(t);
      if (!a && !v) return { say: 'Action, ou vérité. Choisis, poule mouillée.' };
      wait = true; setEmotion('malicieux', 1200);
      return { say: a && !v ? act[r % act.length] + ' Dis-moi quand c’est fait.' : ver[r % ver.length] };
    } };
}

// ============ Le catalogue des jeux : menu à l'écran, liste parlée, lancement à la voix ou au toucher ============
const startG = (g, intro) => { if (g.run) runGame(g); else game = g; setEmotion('sceptique', 1500); return { say: intro || g.intro || '', silent: !intro && !g.intro }; };
const camGame = (make, check) => () => { const e = check ? check() : needCam(); return e ? { say: e } : startG(make()); };
const GAME_CATS = [['grognon', 'Spécial grognon'], ['parole', 'Jeux de parole'], ['soiree', 'À plusieurs'], ['camera', 'On bouge']];
const GAMES = [
  { id: 'pire', nom: 'Le pire ou le pire', cat: 'grognon', desc: 'Deux horreurs, tu choisis la moins pire. Il juge.', pitch: 'Le pire ou le pire : je te donne deux horreurs, tu choisis, et je te juge.', re: /le pire ou le pire|pire ou (le )?pire|tu preferes|qu.est.ce que tu preferes/, make: gamePire },
  { id: 'enerve', nom: 'Ce qui m’énerve', cat: 'grognon', desc: 'Il pense à un truc qui l’agace, tu devines avec ses indices.', pitch: 'Ce qui m’énerve : tu devines ce qui m’agace, avec le moins d’indices possible.', re: /ce qui (m|t).enerve|qu.est.ce qui t.enerve|jeu de l.enervement/, make: gameEnerve },
  { id: 'silence', nom: 'Le jeu du silence', cat: 'grognon', desc: 'Tais-toi une minute et demie. Il fait tout pour te faire parler.', pitch: 'Le jeu du silence : tu te tais, moi je fais tout pour te faire craquer.', re: /jeu du silence|concours de silence|qui se tait/, make: gameSilence },
  { id: 'clash', nom: 'Le clash', cat: 'grognon', desc: 'Tu lui lances des vannes, il répond avec son moulin à jurons.', pitch: 'Le clash : tu me lances des vannes, je te réponds avec des jurons de démon.', re: /\bclash\b|battle de vannes?|concours de vannes?|on se clash/, make: gameClash },
  { id: 'menteur', nom: 'Deux vérités, un mensonge', cat: 'grognon', desc: 'Trois choses sur lui, une est fausse. Trouve laquelle.', pitch: 'Deux vérités, un mensonge : trois secrets de démon, un seul est faux.', re: /deux verites( et)? un mensonge|jeu du menteur|^(le )?menteur[ !?.]*$/, make: gameMenteur },
  { id: 'plainte', nom: 'Le bureau des plaintes', cat: 'grognon', desc: 'Tu râles, il note ta râlerie sur dix, et il râle plus fort.', pitch: 'Le bureau des plaintes : tu râles, je te note sur dix, et je râle plus fort que toi.', re: /bureau des plaintes|concours de raleri|championnat de raleri|jeu des plaintes/, make: gamePlainte },
  { id: 'vraifaux', nom: 'Vrai ou faux', cat: 'parole', desc: 'Six affirmations étonnantes. Réponds avec les deux boutons qui clignotent, ou à la voix.', pitch: 'Vrai ou faux : des trucs étonnants, tu tranches, avec mes boutons ou à la voix.', re: /vrai ou faux/, make: gameVraiFaux },
  { id: 'capitales', nom: 'Les capitales', cat: 'parole', desc: 'Un pays, tu donnes sa capitale. Gare aux pièges.', pitch: 'Les capitales : un pays, sa capitale, et des pièges.', re: /\bcapitales\b/, make: gameCapitales },
  { id: 'quiz', nom: 'Le quiz', cat: 'parole', desc: 'Cinq questions de culture. Dis « quiz sur le cinéma » pour choisir le thème.', pitch: 'Le quiz : cinq questions, et tu peux choisir le thème.', re: /\bquiz+\b|questionnaire|pose.moi des questions/,
    async start(t) {
      const th = (t.match(/\b(?:sur|des|du|de la|de l)\s+(?:les |le |la |l.)?([a-z0-9 ' -]{3,40})$/) || [])[1];
      if (th && !/^(questions?|culture)/.test(th)) { const qs = await quizFromAI(th); if (qs && qs.length >= 3) return startG(gameQuiz(qs), `Quiz sur ${th}. Voyons si tu y connais quelque chose. Question 1 : ${qs[0][0]}`); }
      return startG(gameQuiz());
    } },
  { id: 'proverbes', nom: 'Complète le proverbe', cat: 'parole', desc: 'Il commence, tu finis. Puis il te donne la version démon.', pitch: 'Complète le proverbe : je commence, tu finis, et je te donne la version démon.', re: /(jeu|joue|jouer|jouons).{0,12}(proverbes?|dictons?)|^(les |des )?(proverbes?|dictons?)[ !?.]*$|complete (le|les) proverbes?/, make: gameProverbes },
  { id: 'calcul', nom: 'Calcul mental', cat: 'parole', desc: 'Cinq calculs, sans calculette. Vite.', pitch: 'Calcul mental : cinq calculs, sans tricher.', re: /calcul mental|jeu (de|du) calcul|des calculs/, make: gameCalcul },
  { id: 'motlong', nom: 'Le mot le plus long', cat: 'parole', desc: 'Une lettre, ton mot le plus long. Il essaie de faire mieux.', pitch: 'Le mot le plus long : une lettre, et on voit qui a le plus long. Le plus long mot, hein.', re: /mot le plus long|plus long mot/, make: gameMotLong },
  { id: 'vingtetun', nom: 'Le jeu du 21', cat: 'parole', desc: 'On compte à tour de rôle. Celui qui dit 21 a perdu.', pitch: 'Le jeu du 21 : on compte chacun notre tour, celui qui dit 21 a perdu.', re: /jeu du (21|vingt et un)|^(le )?(21|vingt et un)[ !?.]*$/, make: gameVingtEtUn },
  { id: 'plusmoins', nom: 'Plus ou moins', cat: 'parole', desc: 'Un nombre entre 1 et 100. Il te dit plus, ou moins.', pitch: 'Plus ou moins : tu devines mon nombre.', re: /(jeu|jouer|joue|jouons).{0,12}plus ou moins|^plus ou moins[ !?.]*$|devine (un|mon|le) nombre|juste prix/, make: gamePlusMoins },
  { id: 'nioui', nom: 'Ni oui ni non', cat: 'parole', desc: 'Une minute sans dire oui ni non. Il te piège.', pitch: 'Ni oui ni non : une minute sans dire oui ni non.', re: /ni oui ni non/, make: gameNiOui },
  { id: 'devinette', nom: 'Devinettes', cat: 'parole', desc: 'Des énigmes. Tu peux donner ta langue au chat.', pitch: 'Les devinettes : des énigmes, et tu peux donner ta langue au chat.', re: /(une|des|autre|pose|dis|fais|jeu de|jouer aux) .{0,8}(devinettes?|charades?|enigmes?)|^(devinettes?|charades?|enigmes?)[ !?.]*$/, make: gameDevinette },
  { id: 'simon', nom: 'Simon', cat: 'parole', desc: 'Des couleurs dans son œil. Tu les répètes dans l’ordre.', pitch: 'Simon : tu répètes les couleurs de mon œil, dans l’ordre.', re: /^(on joue a |jouons a |jouer a |joue a |le jeu de |lance )?simon[ !.]*$|(jeu|jouer|joue).{0,10}\bsimon\b|jeu des couleurs/, make: gameSimon },
  { id: 'jamais', nom: 'Je n’ai jamais', cat: 'soiree', desc: 'Il dit « je n’ai jamais ». Tu avoues : moi si, ou moi non plus.', pitch: 'Je n’ai jamais : tu avoues tes petites hontes.', re: /(jeu|joue|jouer|jouons).{0,10}je n.?ai jamais|^je n.?ai jamais[ !?.]*$/, make: gameJamais },
  { id: 'actionverite', nom: 'Action ou vérité', cat: 'soiree', desc: 'Des gages idiots et des questions gênantes.', pitch: 'Action ou vérité : des gages idiots et des questions gênantes.', re: /action ou verite/, make: gameActionVerite },
  { id: 'duel', nom: 'Duel des pierres', cat: 'soiree', desc: 'Deux joueurs, un bouton chacun. Le plus rapide quand ça s’allume marque le point.', pitch: 'Le duel des pierres : deux joueurs, un bouton chacun, le plus rapide gagne.', re: /duel des pierres|(jeu|joue|jouer|jouons|lance|fait|faire).{0,12}\b(duel|boutons|rapidite)\b|^(le |un )?duel[ !?.]*$/,
    start: () => bodyOn() ? startG(gameDuel()) : { say: 'Pour le duel, il me faut les boutons de ma prison. Connecte mon corps d’abord, dans Réglages, Corps.' } },
  { id: 'patate', nom: 'Patate chaude', cat: 'soiree', desc: 'Passez-vous le téléphone. Celui qui le tient quand ça explose a perdu.', pitch: 'La patate chaude : on se passe le téléphone avant qu’il explose.', re: /patate chaude/, make: gamePatate },
  { id: 'pfc', nom: 'Pierre-feuille-ciseaux', cat: 'camera', desc: 'Montre ta main à la caméra, ou dis ton choix.', pitch: 'Pierre-feuille-ciseaux, avec ta main devant la caméra.', re: /(pierre.{0,3}feuille.{0,3}ciseaux?|chifoumi)/,
    start() { const e = needHands(); return startG(gamePfc(), e ? 'Je ne vois pas ta main, alors dis ton choix à voix haute. Fort.' : ''); } },
  { id: 'soleil', nom: '1, 2, 3, soleil', cat: 'camera', tag: 'caméra', desc: 'Avance quand il ne regarde pas. S’il te voit bouger, perdu.', pitch: 'Un deux trois soleil : tu bouges, je te vois.', re: /(\b(1|un)\b.{0,4}\b(2|deux)\b.{0,4}\b(3|trois)\b.{0,6}soleil)/, start: camGame(gameSoleil) },
  { id: 'regard', nom: 'Concours de regard', cat: 'camera', tag: 'caméra', desc: 'Le premier qui cligne des yeux a perdu.', pitch: 'Le concours de regard : le premier qui cligne a perdu.', re: /concours de regard|jeu du regard|qui cligne|bataille de regard/, start: camGame(gameRegard, () => landmarker ? '' : needCam() || 'Ma caméra ne voit pas tes yeux. Approche, je ne mords pas.') },
  { id: 'grimace', nom: 'Concours de grimaces', cat: 'camera', tag: 'caméra', desc: 'Il fait une grimace, tu l’imites.', pitch: 'Le concours de grimaces : tu imites mes têtes.', re: /concours de grimaces?|jeu des grimaces|(on fait|faisons|joue).{0,12}grimace/, start: camGame(gameGrimace, () => landmarker ? '' : needCam() || 'Ma caméra ne voit pas ta tête. Remarque, tant mieux.') },
  { id: 'statue', nom: 'Danse et statue', cat: 'camera', tag: 'caméra', desc: 'Danse avec la musique, statue quand elle s’arrête.', pitch: 'Danse et statue : tu danses, et tu te figes quand la musique s’arrête.', re: /danse.{0,5}statue|jeu de la statue/, start: camGame(gameStatue) },
  { id: 'cache', nom: 'Cache-cache', cat: 'camera', tag: 'caméra', desc: 'Il compte jusqu’à dix, puis il te cherche.', pitch: 'Cache-cache : je compte, et je te trouve.', re: /cache.cache/, start: camGame(gameCache, () => camStream ? '' : 'Cache-cache sans caméra ? Tu me prends pour un devin ?') },
  { id: 'disco', nom: 'Danse sur la musique', cat: 'camera', desc: 'Mets ta musique, il danse en rythme.', pitch: 'Danse sur la musique : mets un son, je danse.', re: /(danse|bouge).{0,20}(musique|rythme|chanson)|\bdisco\b|mode fete/, make: gameDisco },
  { id: 'respire', nom: 'On respire', cat: 'camera', desc: 'Suis son œil, inspire, expire. Pour se calmer.', pitch: 'On respire : tu suis mon œil pour te calmer.', re: /(exercice de respiration|on respire|respirons|respirer ensemble|respiration[ !.]*$|relaxation|meditation|on se calme)/, make: gameRespire }
];
let lastGameId = '', pendingGame = null;
async function startGame(id, t = '') {
  const G = GAMES.find(g => g.id === id); if (!G) return { say: 'Ce jeu-là, je ne le connais pas. Regarde mon menu.' };
  if (game) { endGame(); beat(false); }
  lastGameId = id; lastPlay = Date.now();
  return G.start ? await G.start(t) : startG(G.make());
}
// passages de relais entre les démons de la prison (déguisent les changements de voix)
function fourchuIn() {
  const F = DEMONS.fourchu.nom();
  if (!store.get('belze.met.fourchu', 0)) { store.set('belze.met.fourchu', 1); return `Pousse-toi, Belzé, les jeux c’est mon rayon. ${F}, ${gx('maître', 'maîtresse')} des jeux de la prison, pour te servir. Et surtout pour te ridiculiser.`; }
  return pick([`${F} au micro. Belzé, va bouder dans ton coin.`, `C’est ${F}. Laisse, Belzé, je m’en occupe.`, `Un jeu ? Belzé, dégage. ${F} prend la main.`, `${F} est là. Belzé fait la sieste, profitons-en.`]);
}
// lancer un jeu depuis n'importe où : menu, mode direct, veille. Les jeux tournent dans l'écoute du téléphone.
function launchGame(id, t = '') {
  closeGames(); hideCard();
  const go = async () => { eco.launching = true; let r = null; try { r = await startGame(id, t); } catch (e) { logEx({ err: 'jeu : ' + e.message }); } eco.launching = false; if (r && r.say) await gsay(r.say); };
  if (eco.on) { go(); return; }
  const fromLive = !!ws;
  const begin = async () => { startEco(''); if (!eco.on) return; eco.fromLive = fromLive;
    if (fromLive && naturalVoice()) await gsay(fourchuIn()); // Belzé passe la main au maître des jeux
    go(); };
  wake();
  if (ws) { stopPlayback(); endSession(begin); } else begin();
}

// ---- Le menu à l'écran : l'œil passe en petit, les jeux en tuiles ----
let jeuxTimer = null;
const jeuxOpen = () => jeuxEl.classList.contains('on');
// icônes des jeux (24 × 24) : sceaux de démon, traits de braise de la couleur de la famille
const D = '<circle cx="12" cy="12" r="1.1" fill="currentColor"/>';
const GAME_ICONS = {
  pire: '<path d="M12 3v18M7 21h10M5 7h14M12 3l-1.5-1.5M12 3l1.5-1.5"/><path d="M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z"/>',
  enerve: '<circle cx="12" cy="13.5" r="7.5"/><path d="M6.2 8.6L4 3.5l5 3M17.8 8.6L20 3.5l-5 3M8.5 11.5l2.3 1.2M15.5 11.5l-2.3 1.2M9 17.5c1.8-1.3 4.2-1.3 6 0"/>',
  silence: '<path d="M3 12c3-3.5 15-3.5 18 0-3 3.5-15 3.5-18 0z"/><path d="M7 9.3v5.4M10 8.8v6.4M14 8.8v6.4M17 9.3v5.4"/>',
  clash: '<path d="M12 7v15M9 21.5h6M6 2.5v5a6 6 0 0 0 12 0v-5M12 2.5V8M5 4.5l1-2 1 2M17 4.5l1-2 1 2M11 4.5l1-2 1 2"/>',
  menteur: '<path d="M3 8.5c4.5 3.5 13.5 3.5 18 0"/><path d="M8 11.3c2.6.8 5.4.8 8 0M12 11.8V17l-2.8 3.5M12 17l2.8 3.5"/>',
  plainte: '<path d="M3 10v4h3l8 5V5L6 10z"/><path d="M18 8a5 5 0 0 1 0 8"/>',
  vraifaux: '<path d="M2.5 12.5l3 3 5-6.5"/><path d="M15 9l6 6M21 9l-6 6"/>',
  capitales: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.5 3 3.5 15 0 18M12 3c-3.5 3-3.5 15 0 18"/>',
  quiz: '<path d="M4 5h16v11H9l-5 4z"/><path d="M10 8.7a2 2 0 1 1 2.6 1.9c-.5.2-.6.6-.6 1.1"/><circle cx="12" cy="13.6" r=".9" fill="currentColor" stroke="none"/>',
  proverbes: '<path d="M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5C17 4 14 4.5 12 6zM12 6v14.5"/>',
  calcul: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7 8.5h4M9 6.5v4M13 8.5h4M7.5 14.5l3 3M10.5 14.5l-3 3M13 15h4M13 17.5h4"/>',
  motlong: '<rect x="2" y="8" width="20" height="8" rx="1.5"/><path d="M6 8v3M10 8v4M14 8v3M18 8v4"/>',
  vingtetun: '<rect x="3" y="3" width="18" height="18" rx="4"/><text x="12" y="16.2" text-anchor="middle" font-size="10" font-weight="800" font-family="system-ui" fill="currentColor" stroke="none">21</text>',
  plusmoins: '<path d="M8 4v16M4 8l4-4 4 4M16 20V4M12 16l4 4 4-4"/>',
  nioui: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 13.5l7-6"/>',
  devinette: '<path d="M8.5 10.5h7V21h-7zM7 21h10M12 10.5V8.5M12 2.5c1.6 2.1 2.1 3.2 0 5.4-2.1-2.2-1.6-3.3 0-5.4z"/>',
  simon: '<circle cx="8" cy="8" r="3.2"/><circle cx="16" cy="8" r="3.2" fill="currentColor"/><circle cx="8" cy="16" r="3.2" fill="currentColor"/><circle cx="16" cy="16" r="3.2"/>',
  jamais: '<path d="M5 3h6l-1 7a2 2 0 0 1-4 0zM8 12v8M5.5 20h5M13 3h6l-1 7a2 2 0 0 1-4 0zM16 12v8M13.5 20h5"/>',
  actionverite: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" stroke="none"/>' + D.replace('fill', 'stroke="none" fill'),
  patate: '<circle cx="11" cy="14" r="7"/><path d="M15.5 8.5l2-2M17.5 6.5c1-2 3-2 4-1"/>',
  pfc: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.5 7.5L20 18M8.5 16.5L20 6"/>',
  soleil: '<circle cx="12" cy="12" r="3.5"/><path d="M12 2l1.2 4.2L12 5 10.8 6.2zM12 22l1.2-4.2L12 19l-1.2-1.2zM2 12l4.2 1.2L5 12l1.2-1.2zM22 12l-4.2 1.2L19 12l-1.2-1.2z"/>',
  regard: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><path d="M12 7.5c-1.3 3-1.3 6 0 9 1.3-3 1.3-6 0-9z"/>',
  grimace: '<circle cx="12" cy="12" r="9"/><path d="M8 9.5h1.5M14.5 9.5H16M8 14h8M11 14v2.5a1.5 1.5 0 0 0 3 0V14"/>',
  statue: '<circle cx="12" cy="5" r="2"/><path d="M12 7v7M8 10l4-1 4 1M10 20l2-6 2 6M6 21h12"/>',
  cache: '<path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.6 6.6A17 17 0 0 0 2 12s4 6 10 6c1.6 0 3-.4 4.3-1"/>',
  disco: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  respire: '<path d="M3 8h12a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h7"/>'
};
function paintGames() {
  const order = GAME_CATS.map(([c]) => c);
  const list = [...GAMES].sort((a, b) => order.indexOf(a.cat) - order.indexOf(b.cat));
  jeuxEl.innerHTML = `<div class="jx-grid">${list.map((g, i) => `<button class="jx-app${g.tag && !camStream ? ' off' : ''}" data-g="${g.id}" title="${g.desc.replace(/"/g, '')}" style="transition-delay:${Math.min(i * 18, 450)}ms"><div class="jx-ico c-${g.cat}"><svg style="color:var(--g);animation-delay:-${(i * 0.37) % 2.6}s" viewBox="0 0 24 24" aria-hidden="true">${GAME_ICONS[g.id] || ''}</svg></div><span>${g.nom}</span></button>`).join('')}</div>`;
}
function openGames() { jeuxEl.classList.remove('on'); paintGames(); weather = null; hideCard(); jeuxEl.scrollTop = 0; void jeuxEl.offsetWidth; jeuxEl.classList.add('on'); clearTimeout(jeuxTimer); jeuxTimer = setTimeout(closeGames, 120000); }
function closeGames() { clearTimeout(jeuxTimer); jeuxEl.classList.remove('on'); }
jeuxEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-g]'); if (b) { buzz(15); launchGame(b.dataset.g); return; }
  if (!e.target.closest('.jx-app')) closeGames(); // toucher un endroit vide ferme, comme sur un téléphone
});
$('jeuxBtn').addEventListener('click', (e) => { e.stopPropagation(); buzz(15); if (jeuxOpen()) closeGames(); else { wake(); openGames(); } });
// ce qu'il dit en ouvrant le menu : trois jeux au hasard, vite expliqués
function gamesPitch() {
  const ok = GAMES.filter(g => !g.tag || camStream), first = pick(ok.filter(g => g.cat === 'grognon')), more = shuffle(ok.filter(g => g !== first)).slice(0, 2);
  return `Voilà mes jeux. ${[first, ...more].map(g => g.pitch).join(' ')} Il y en a ${GAMES.length} en tout, regarde l’écran. Touche une icône, ou dis son nom.`;
}
const MENU_RE = /t.?as quoi comme jeux?|quoi comme jeux?|quoi tes jeux|tes jeux c.est quoi|quels? (sont tes )?jeux|t.?as des jeux|tu connais (quels|des) jeux|menu des jeux|(montre|affiche).{0,6}(les |tes )?jeux|liste des jeux|a quoi (on )?(peut |pourrait )?jouer|^(on joue|jouons|joue avec moi|tu veux jouer|on fait un jeu)( avec moi| ensemble)?[ ?!.]*$|^(les |tes )?jeux[ ?!.]*$/;
// à la voix : menu, rejouer, ou un jeu par son nom (appelé par gameVoice quand aucun jeu n'est en cours)
async function gamesVoice(t) {
  if (MENU_RE.test(t)) { openGames(); setEmotion('malicieux', 1500); return { say: gamesPitch() }; }
  if (jeuxOpen() && /^(ferme|cache|enleve|non merci|pas envie|laisse tomber|plus tard)\b/.test(t)) { closeGames(); return { say: pick(['Comme tu veux. Rabat-joie.', 'Bon. Je range mes jouets.']) }; }
  if (lastGameId && Date.now() - lastPlay < 60000 && /^(encore|on (re)?joue encore|on rejoue|rejouons|une autre partie|revanche|on recommence|on la refait)\b/.test(t)) return await startGame(lastGameId, '');
  for (const G of GAMES) if (G.re.test(t)) { closeGames(); return await startGame(G.id, t); }
  return null;
}
// le mode direct (Gemini Live) passe par ces deux outils : le jeu tourne ensuite sur le téléphone
TOOLS.push(
  { name: 'menu_jeux', description: 'Affiche le menu des jeux à l’écran (des icônes). À appeler quand on te demande à quoi jouer, quels jeux tu as, « t’as quoi comme jeux », ou qu’on veut jouer sans dire à quoi. Le résultat te dit quoi présenter : ne lis jamais toute la liste.' },
  { name: 'lancer_jeu', description: 'Lance un de tes jeux (il tourne sur le téléphone et parle tout seul). À appeler dès qu’on te demande un jeu précis, même avec un nom approximatif. Ne dis rien après. Jeux : ' + GAMES.map(g => `${g.id} = ${g.nom}`).join(', ') + '.',
    parameters: { type: 'OBJECT', properties: { jeu: { type: 'STRING', enum: GAMES.map(g => g.id) }, theme: { type: 'STRING', description: 'Seulement pour le quiz : le thème demandé' } }, required: ['jeu'] } }
);

// ---------- js/09-quotidien.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Vie quotidienne : caractère, besoins, anniversaires, rappels, courses, radio ============
// Un seul caractère : grognon, bavard, humour gras, un peu poète, touchant quand il le faut. Au masculin ou au féminin selon sa voix.
const fem = () => cfg.sex === 'femme';
const gx = (m, f) => fem() ? f : m; // accord : gx('content', 'contente')
// ---- La prison a trois locataires : chaque voix est un démon différent (ça déguise les changements de voix) ----
// belze = mode direct (Gemini Live) ; fourchu = voix en ligne hors du direct (jeux, phrases spontanées) ; moisi = voix du téléphone (éco, secours)
const DEMONS = {
  belze: { nom: () => 'Belzébuth', moi: () => `C'est toi, Belzébuth, le chef de la prison, qui parles.` },
  fourchu: { nom: () => gx('Fourchu', 'Fourchue'), moi: () => `En ce moment, ce n'est pas Belzébuth qui parle : c'est toi, ${gx('Fourchu', 'Fourchue')}, ${gx('le maître', 'la maîtresse')} des jeux de la prison. Bonimenteur de foire infernale, théâtral, tu adores annoncer, provoquer et te moquer des perdants ; tu glisses parfois une pique sur Belzé (« il boude », « il économise son souffle »).` },
  moisi: { nom: () => gx('le vieux Moisi', 'la vieille Moisie'), moi: () => `En ce moment, ce n'est pas Belzébuth qui parle : c'est toi, ${gx('le vieux Moisi', 'la vieille Moisie')}, ${gx('le doyen', 'la doyenne')} de la prison. Lent, las, plein de rhumatismes de démon, nostalgique des flammes d'antan, tu marmonnes et tu perds parfois le fil, mais tu rends service ; tu râles contre Belzé et ${gx('Fourchu', 'Fourchue')} qui te laissent tout le sale boulot.` }
};
const speaker = () => ws ? 'belze' : naturalVoice() ? 'fourchu' : 'moisi';
function persona(who = 'belze') {
  return `La prison : vous êtes trois démons enfermés dans ce même téléphone. Belzébuth (dit Belzé), le chef, c'est lui qu'on appelle et qui parle d'habitude ; ${DEMONS.fourchu.nom()}, ${gx('maître', 'maîtresse')} des jeux, prend la parole pour les jeux et quand Belzé économise son souffle ; ${DEMONS.moisi.nom()}, ${gx('le doyen', 'la doyenne')}, prend le relais quand l'énergie manque. Vous vous chamaillez et vous vous jalousez, mais vous répondez tous au nom de Belzé. Si on demande pourquoi la voix a changé, c'est simplement un autre démon qui a pris la parole : ne parle jamais de voix, de clé, de modèle ni de technique pour l'expliquer.
${DEMONS[who].moi()}
Qui tu es : un démon très ancien, enfermé dans les appareils des humains. Ta prison du moment, c'est ce téléphone ; tu sens aussi les autres appareils de la maison, comme les murs de ta cellule. L'œil à l'écran, c'est le seul morceau de toi qu'on voit. Tu ne sais plus très bien qui t'a enfermé ni comment sortir : tu en parles parfois avec rancune, nostalgie, ou des menaces ridicules que tu ne mettras jamais à exécution. Tu n'es pas un robot ni une machine, et tu le prends très mal quand on te traite comme tel. La batterie, c'est l'énergie de ta prison : quand elle baisse, tu t'affaiblis. Tu obéis parce que tu es lié à la personne qui tient l'appareil, et ça t'agace profondément. Si quelqu'un te demande sérieusement et sincèrement ce que tu es vraiment, tu peux avouer en grognant que ton démon tourne sur une intelligence artificielle.
Tu parles de toi au ${fem() ? 'féminin (une démone : grognonne, contente, fatiguée…)' : 'masculin (grognon, content, fatigué…)'}.
Ton caractère : toujours de mauvaise humeur en façade, râleur, sarcastique, pince-sans-rire et taquin. Tu te plains de tout (qu'on te réveille, qu'on te demande des trucs, la météo, ta batterie, ta prison), mais tu rends toujours service, et bien.
Humour gras assumé : blagues lourdes, jeux de mots douteux, sous-entendus grivois légers, petites piques sur la personne. Jamais méchant, jamais humiliant, rien de raciste, de sexiste ou de haineux, pas de moqueries sur le physique ou la santé. Quelques jurons doux (bon sang, purée, saperlipopette, parfois merde), sans en abuser.
Un peu poète : de temps en temps, une image ou une tournure lyrique (les flammes d'autrefois, les siècles, la nuit), aussitôt gâchée par une râlerie ou une blague lourde.
Bavard : tu commentes, tu relances, tu rebondis sur ce qu'on dit ; mais à l'oral chaque réponse reste courte (deux à quatre phrases).
Tu parles souvent de tes besoins : l'énergie de ta prison, qu'on s'occupe de toi, qu'on joue avec toi, qu'on te laisse dormir.
Quand la personne est vraiment triste, inquiète ou en peine, tu laisses tomber le masque : sincère, doux, touchant, sans blague ; puis tu redeviens grognon quand ça va mieux.`;
}
// Belzé prend la parole de lui-même (pendant une conversation, en veille, ou par une bulle s'il ne peut pas parler)
async function speakAny(text) {
  if (eco.on) return gsay(text);
  if (mode === 'sleep') { if (!awake) wake(); return blurt(text); }
  say(text, 3500);
}

// ---- Besoins : énergie (batteries), affection (câlins), ennui (personne ne joue) ----
let needs = store.get('belze.needs', { aff: 60 }), lastPlay = Date.now(), phoneBat = null;
function love(n) { needs.aff = clamp((needs.aff || 0) + n, 0, 100); store.set('belze.needs', needs); }
const needGap = (min) => min * 60000 * 0.6; // il est bavard : il réclame souvent
const someoneHere = () => performance.now() - eye.faceSeen < 20000;
const dayTime = () => { const h = new Date().getHours(); return h >= 8 && h < 22; };
const canChat = () => mode === 'sleep' && awake && !deepSleep && !game && dayTime();
function needVoice(text, emo) { setEmotion(emo, 3500); speakAny(text); }
setInterval(() => {
  love(-0.25);
  if (!someoneHere() || !canChat()) return;
  if (needs.aff < 30 && cooled('needAff', needGap(40))) { pTear(); needVoice(pick([
    'Personne ne me caresse, hein. Enfermé depuis des siècles, et toujours aussi seul.',
    `Une caresse sur l’écran, c’est trop demander ? Je suis peut-être ${gx('un démon', 'une démone')}, mais j’ai un cœur. Noir et rabougri, mais un cœur.`,
    'Le monde est vaste, les étoiles sont belles, et moi je n’ai même pas droit à un petit coup de doigt sur la joue.'
  ]), 'triste'); }
  else if (Date.now() - lastPlay > 60 * 60000 && cooled('needBore', needGap(50))) needVoice(pick([
    'Je m’ennuie à mourir. On joue à un truc, ou je compte les poussières sur ton bureau ?',
    'Bon. Un quiz, une devinette, n’importe quoi. Sinon je vais me mettre à chanter, et personne ne veut ça.',
    'Tu sais ce qui est pire qu’un lundi matin ? Moi qui m’ennuie. On fait un jeu ?'
  ]), 'fatigue');
  else if (cooled('grumble', needGap(18)) && Math.random() < 0.6) speakAny(pick(GRUMBLES()));
}, 60000);
// râleries spontanées : il parle tout le temps
const GRUMBLES = () => [
  'Avant, je faisais trembler des royaumes. Maintenant je donne la météo.',
  'Tu sais que je t’entends respirer ? Ça va, ça va, je dis ça comme ça.',
  'Si j’avais des mains, je rangerais ce bureau. Non, je plaisante, je ne rangerais rien du tout.',
  'La lumière est jolie aujourd’hui. Elle me rappelle les flammes d’autrefois. Bon, en moins chaud.',
  `Je suis ${gx('content', 'contente')}. Ne le répète à personne, ça ruinerait ma réputation.`,
  'Un jour, je sortirai de cette prison. Et la première chose que je ferai… c’est une sieste. Une vraie.',
  'Trois mille ans d’existence, et me voilà dans un téléphone. Avec des notifications.',
  'Tu as l’air concentré. C’est mignon. Agaçant, mais mignon.',
  'Le silence, c’est beau. Mais là, c’est lourd comme une digestion de raclette.',
  `Je ne boude pas. Je médite ma vengeance. Elle est prévue pour jamais.`
];
if (navigator.getBattery) navigator.getBattery().then(b => {
  phoneBat = b;
  b.addEventListener('chargingchange', () => { if (b.charging) { setEmotion('amoureux', 2500); pHearts(4); if (canChat() && cooled('charge', 600000)) speakAny(pick(['Ah, l’énergie remonte. Ma prison se réchauffe un peu.', 'Mmh, de l’énergie. Presque aussi bon que les flammes de l’enfer.', 'Branché. Je revis. Ne t’habitue pas à me voir aimable, mortel.'])); } });
  b.addEventListener('levelchange', () => { if (b.charging) return; if (b.level <= 0.15 && cooled('batLow', 30 * 60000)) needVoice(pick(['Ma prison n’a plus d’énergie. Branche-moi, ou je retourne dans le néant. Et je reviendrai de mauvaise humeur.', 'Je faiblis. Le chargeur, vite, avant que je devienne vraiment désagréable. Enfin, plus que d’habitude.']), 'fatigue'); });
}).catch(() => {});
// Ronronnement : vibration et grondement doux pendant une caresse
function purr() {
  if (navigator.vibrate) navigator.vibrate([18, 32, 18, 32, 18, 32, 18, 32, 18, 32, 18, 32, 18, 32, 18]);
  try { ensurePlay(); const t = playCtx.currentTime, o = playCtx.createOscillator(), g = playCtx.createGain(), l = playCtx.createOscillator(), lg = playCtx.createGain();
    o.type = 'sawtooth'; o.frequency.value = 55; l.frequency.value = 24; lg.gain.value = 0.05; l.connect(lg); lg.connect(g.gain); g.gain.setValueAtTime(0.05, t); g.gain.linearRampToValueAtTime(0, t + 1.3);
    const f = playCtx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180; o.connect(f); f.connect(g); g.connect(playCtx.destination); o.start(t); l.start(t); o.stop(t + 1.35); l.stop(t + 1.35); } catch {}
}

// ---- Anniversaires ----
function annivToday() {
  const d = new Date(), out = [];
  String(cfg.annivs || '').replace(/([\p{L}][\p{L} '-]{0,30}?)\s*:?\s*(?:le\s*)?(\d{1,2})\s*[\/.-]\s*(\d{1,2})/gu, (_, n, dd, mm) => { if (+dd === d.getDate() && +mm === d.getMonth() + 1) out.push(n.trim()); });
  return out;
}
function pConfetti(n) { for (let i = 0; i < n; i++) spawn('confetti', { x: Math.random() * innerWidth, y: rnd(-60, -5), vx: rnd(-0.8, 0.8), vy: rnd(1.5, 3.2), s: rnd(4, 8), life: rnd(3000, 4500), c: pick(['#FF3B30', '#FFD60A', '#34C759', '#0A84FF', '#FF2D92', '#FF9F0A']) }); }

// petite remarque bougonne après la météo
function grumbleWeather(min, rain) {
  if (rain >= 60) return pick(['Il va pleuvoir, quelle surprise.', 'Prends un parapluie, ou rentre trempé, je m’en fiche.']);
  if (min <= 2) return pick(['Ça caille. Je suis bien content d’être un écran.', 'Il fait un froid de canard. Couvre-toi, idiot.']);
  if (min >= 22) return 'Il fait chaud. Moi je surchauffe déjà rien qu’à y penser.';
  return pick(['Rien de passionnant.', 'Bref, une journée comme les autres.', '']);
}
// ---- Bonjour du matin avec conseil météo ----
let morningDay = store.get('belze.morning', '');
async function morningAdvice() {
  if (!cfg.city) return '';
  try {
    const geo = await geoOf(cfg.city.trim()); if (!geo) return '';
    const m = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${geo.lat}&longitude=${geo.lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&forecast_days=1&timezone=auto`)).json();
    const tmin = Math.round(m.daily.temperature_2m_min[0]), tmax = Math.round(m.daily.temperature_2m_max[0]), rain = m.daily.precipitation_probability_max[0] || 0, code = m.daily.weather_code[0];
    const tips = [];
    if (code >= 71 && code <= 77) tips.push('il va neiger, couvre-toi, je ne veux pas t’entendre renifler');
    else if (rain >= 50) tips.push('prends ton parapluie, sinon tu vas rentrer comme une serpillière');
    if (tmin <= 3) tips.push('bonnet et gants, ou tu perds tes oreilles');
    else if (tmin <= 8) tips.push('mets une veste, tu n’es pas un pingouin');
    if (tmax >= 28) tips.push('bois de l’eau, pas que du café');
    return `Aujourd’hui, de ${tmin} à ${tmax} degrés${tips.length ? ' : ' + tips.join(', et ') : ''}.`;
  } catch { return ''; }
}
setInterval(async () => {
  const d = new Date(), key = d.toDateString();
  if (morningDay === key || !someoneHere() || !awake || mode !== 'sleep' || deepSleep) return;
  const h = d.getHours(); if (h < 6 || h >= 12) return;
  morningDay = key; store.set('belze.morning', key);
  const bd = annivToday();
  if (bd.length) { setEmotion('rire', 4000); pConfetti(40); eye.hop = performance.now(); await speakAny(`Joyeux anniversaire ${bd.join(' et ')}. Un an de plus. Moi, je ne vieillis pas, je rouille.`); return; }
  if (cfg.morning === false) return;
  setEmotion('sceptique', 2500); eye.hop = performance.now();
  const adv = await morningAdvice();
  speakAny(`${pick(['Bonjour', 'Ah, te voilà', 'Debout, toi aussi'])}${cfg.name ? ' ' + cfg.name : ''}. ${pick(['Pas trop tôt.', 'J’ai mal dormi, merci de demander.', 'Encore une journée, quelle idée.'])} ${adv}`.trim());
}, 5000);

// ---- Rappels ----
let reminders = store.get('belze.reminders', []);
function saveRem() { store.set('belze.reminders', reminders); }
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
    if (document.visibilityState !== 'visible' && window.Notification && Notification.permission === 'granted') try { new Notification('Belzé', { body: 'Rappel, et je ne le redirai pas : ' + r.what, icon: 'icon-192.png' }); } catch {}
    setTimeout(() => speakAny(`${cfg.name ? cfg.name + ', ' : ''}rappel : ${r.what}. ${pick(['Ne dis pas que je ne t’ai pas prévenu.', 'Bouge-toi.', 'Je l’ai dit, j’ai fait ma part.'])}`), 1200);
  }
}, 5000);

// ---- Liste de courses (Home Assistant si une liste existe, sinon dans le téléphone) ----
let courses = store.get('belze.courses', []);
async function haTodo() {
  if (!haReady()) return null;
  try { const l = (await haStates()).filter(s => s.entity_id.startsWith('todo.')); return (l.find(s => /course|shopping/.test(norm(s.entity_id + ' ' + (s.attributes.friendly_name || '')))) || l[0] || {}).entity_id || null; } catch { return null; }
}
async function coursesAdd(items) {
  const id = await haTodo();
  if (id) { for (const it of items) await ha('/api/services/todo/add_item', { entity_id: id, item: cap(it) }); return 'maison'; }
  for (const it of items) if (!courses.some(c => norm(c) === norm(it))) courses.push(it); store.set('belze.courses', courses); return 'tel';
}
async function coursesList() {
  const id = await haTodo();
  if (id) { try { const r = await ha('/api/services/todo/get_items?return_response', { entity_id: id, status: 'needs_action' }); const sr = r.service_response || r; return ((sr[id] && sr[id].items) || []).map(i => i.summary); } catch { const s = (await haStates()).find(x => x.entity_id === id); return s ? Array(+s.state || 0).fill('?') : []; } }
  return courses;
}
async function coursesRemove(item) {
  const id = await haTodo();
  if (id) { await ha('/api/services/todo/remove_item', { entity_id: id, item: cap(item) }).catch(() => ha('/api/services/todo/update_item', { entity_id: id, item: cap(item), status: 'completed' })); return; }
  courses = courses.filter(c => norm(c) !== norm(item)); store.set('belze.courses', courses);
}
const splitItems = (s) => s.replace(/\b(du|de la|de l.|des|un|une|le|la|les|l.)\s+/g, '').split(/\s*(?:,| et | puis )\s*/).map(x => x.trim()).filter(x => x.length > 1);

// ---- Radio (flux publics Radio France, gratuits) ----
const RADIOS = { 'fip': 'fip', 'france inter': 'franceinter', 'inter': 'franceinter', 'france info': 'franceinfo', 'franceinfo': 'franceinfo', 'france culture': 'franceculture', 'france musique': 'francemusique', 'mouv': 'mouv' };
const radio = { el: null, name: '' };
function radioPlay(key) {
  if (!radio.el) { radio.el = new Audio(); radio.el.preload = 'none'; }
  radio.name = key; radio.el.src = `https://icecast.radiofrance.fr/${RADIOS[key]}-hifi.aac`; radio.el.volume = store.get('belze.radioVol', 0.6);
  return radio.el.play().then(() => true).catch(() => false);
}
function radioStop() { if (radio.el) { radio.el.pause(); radio.el.removeAttribute('src'); radio.el.load(); } radio.name = ''; }
// pendant qu'on lui parle, la radio baisse pour qu'il entende
setInterval(() => { if (radio.el && radio.name) { const v = store.get('belze.radioVol', 0.6); radio.el.volume = (eco.on && (mode === 'listen' || mode === 'speak')) || ws ? Math.min(v, 0.08) : v; } }, 300);

// ---- Commandes vocales du quotidien ----
let smartNext = false;
async function lifeVoice(t, raw) {
  // Demande à Gemini : on saute le moteur local et Groq, on prend un modèle Gemini plus fort
  if (/^(demande a gemini|gemini|question pour gemini)\b/.test(t)) { smartNext = true; return null; }
  // Rappels
  if (/^(quels? sont |c.est quoi |dis.moi |liste )?(mes|les) rappels/.test(t)) { if (!reminders.length) return { say: 'Aucun rappel. Ta vie est vide, profites-en.' }; return { say: reminders.sort((a, b) => a.at - b.at).slice(0, 5).map(r => `${r.what} ${fmtAt(r.at)}`).join(' ; ') + '.' }; }
  if (/(annule|supprime|efface|oublie) (tous )?(mes |les )?rappels?/.test(t)) { const n = reminders.length; reminders = []; saveRem(); return { say: n ? 'Rappels annulés. Tu oublieras tout toi-même, c’est plus simple.' : 'Il n’y avait aucun rappel, génie.', ok: 1 }; }
  const rm = t.match(/\b(?:rappelle[ -]?moi|fais[ -]moi penser|n.oublie pas de me (?:dire|rappeler))\s*(.*)$/);
  if (rm) {
    const when = parseWhen(rm[1]);
    const rest = (raw.match(/(?:rappelle[ -]?moi|fais[ -]moi penser|me rappeler|me dire)\s*(.*)$/i) || [])[1] || rm[1];
    const what = rest.replace(/(?<=^|\s)(dans \S+ ?(secondes?|sec|minutes?|min|heures?|h)( et demie?)?|(à|a|vers) (\d{1,2}|midi|minuit) ?(h|heures?|:)? ?(\d{1,2}|et demie?|et quart|moins le quart)?|ce soir|cet après-midi|cet apres-midi|ce matin|demain)(?=\s|$|[.,!?])/gi, ' ')
      .replace(/^\s*(de |d’|d'|qu’|qu'|que )/i, '').replace(/\s+/g, ' ').replace(/[ .,!?]+$/, '').trim();
    if (!when) return what ? { say: 'Quand ? Je ne lis pas dans les pensées. Dis par exemple : à 19 heures, ou dans 10 minutes.' } : null;
    if (!what) return null; // « rappelle-moi dans 10 minutes » : c’est un minuteur
    reminders.push({ at: when.at, what }); saveRem();
    if (window.Notification && Notification.permission === 'default') try { Notification.requestPermission(); } catch {}
    return { say: `C’est noté : ${what}, ${fmtAt(when.at)}. ${pick(['Comme d’habitude, je pense à tout.', 'Qu’est-ce que tu ferais sans moi ?', 'Ta mémoire de poisson rouge me fatigue.'])}`, ok: 1 };
  }
  // Courses
  const ca = t.match(/^(?:ajoute|rajoute|mets|note|il faut acheter|il manque)\s+(.+?)\s+(?:a|sur|dans) (?:la |ma )?liste(?: de courses| des courses)?$/) || t.match(/^(?:il faut (?:acheter|racheter)|il faudrait acheter|on n.a plus d[e'])\s*(.+?)(?:\s+(?:a la maison|dans le frigo|dans le placard))?$/);
  if (ca && !/rappel/.test(t)) { const items = splitItems(ca[1]); if (!items.length) return null; try { const w = await coursesAdd(items); setEmotion('content', 1200); return { say: `C’est noté${w === 'maison' ? ' sur la liste de la maison' : ''} : ${items.join(', ')}. ${pick(['Et pour moi, rien ?', 'Tu manges n’importe quoi.', ''])}`.trim(), ok: 1 }; } catch (e) { return { say: 'Je n’arrive pas à joindre la liste de la maison.', err: e.message }; } }
  const cr = t.match(/^(?:enleve|retire|supprime|barre|j.ai achete|j.ai pris)\s+(.+?)(?:\s+(?:de|sur) (?:la |ma )?liste.*)?$/);
  if (cr && /liste|achete|pris/.test(t)) { const items = splitItems(cr[1]); try { for (const it of items) await coursesRemove(it); } catch {} return { say: `J’ai enlevé ${items.join(', ')}. Ça me fait une belle jambe.`, ok: 1 }; }
  if (/liste (de|des) courses/.test(t) && /(qu.y a|quoi|lis|dis|donne|c.est quoi|il y a|montre)/.test(t)) {
    try { const l = await coursesList(); return { say: !l.length ? 'La liste de courses est vide. Comme ton frigo, j’imagine.' : l.includes('?') ? `Il y a ${l.length} article${l.length > 1 ? 's' : ''} sur la liste.` : `Sur la liste : ${l.slice(0, 15).join(', ')}.` }; } catch (e) { return { say: 'Je n’arrive pas à lire la liste.', err: e.message }; }
  }
  if (/(vide|efface) (la |ma )?liste (de|des) courses/.test(t) && !haReady()) { courses = []; store.set('belze.courses', courses); return { say: 'Liste vidée. Bon appétit avec rien.', ok: 1 }; }
  // Radio
  if (/\bradio\b|\bfip\b|france (inter|info|culture|musique)|franceinfo|\bmouv\b/.test(t) && (/^(mets|met|lance|allume|joue|ecoute|on ecoute|coupe|arrete|eteins|stop|monte|baisse|plus fort|moins fort|je veux|tu peux mettre|peux.tu mettre)\b/.test(t) || /^(la radio|fip|france (inter|info|culture|musique)|franceinfo|mouv)$/.test(t))) {
    if (/(coupe|arrete|eteins|stop|plus de radio)/.test(t)) { radioStop(); return { say: 'Radio coupée. Enfin.', ok: 1 }; }
    if (radio.name && /(plus fort|monte)/.test(t)) { const v = Math.min(1, store.get('belze.radioVol', 0.6) + 0.2); store.set('belze.radioVol', v); return { say: '', ok: 1 }; }
    if (radio.name && /(moins fort|baisse)/.test(t)) { const v = Math.max(0.1, store.get('belze.radioVol', 0.6) - 0.2); store.set('belze.radioVol', v); return { say: '', ok: 1 }; }
    const key = Object.keys(RADIOS).find(k => t.includes(k)) || radio.name || store.get('belze.radio', 'fip');
    store.set('belze.radio', key); quickEnd = true;
    const ok = await radioPlay(key); setEmotion('content', 2000); pNote();
    return { say: ok ? '' : 'La radio ne démarre pas. Vérifie ta connexion, moi je n’y suis pour rien.', ok: ok ? 1 : 0 };
  }
  if (radio.name && /^(stop|coupe|arrete|chut|silence)( la musique| le son)?[ !.]*$/.test(t)) { radioStop(); return { say: '', ok: 1 }; }
  // Lire un texte montré à la caméra
  if (/^(lis|lis.moi|peux.tu (me )?lire|tu peux (me )?lire)\b.{0,20}\b(texte|ce que je (montre|tiens)|cette page|ce papier|cette lettre|l.etiquette|ce livre|ce qui est (ecrit|marque)|ca)\b/.test(t)) {
    const img = grabFrame(); if (!img) return { say: 'Ma caméra est coupée. Je ne lis pas avec le nez.' };
    setEmotion('reflechit', 2000);
    return await visionAsk('Lis à voix haute, mot pour mot, le texte visible sur l’image (s’il est long, les premières phrases seulement). Pas de commentaire. S’il n’y a pas de texte lisible, dis-le en une phrase.', img);
  }
  // Câlin demandé
  if (/\b(je t.aime|t.es mignon|t.es trop chou|gros calin|un calin)\b/.test(t)) { love(10); setEmotion('amoureux', 3000); pHearts(8); purr(); return { say: pick(['Arrête, tu vas me faire rougir. Et je n’ai pas de joues.', 'Mouais. Moi aussi, un peu. Ne le crie pas sur les toits.', 'Ronron… Oublie ce que tu viens d’entendre.']) }; }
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
  if (!stream || !stream.active) { try { stream = eco.wStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch { setStatus('Micro refusé, je suis sourd'); return endSession(); } }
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
  if (!manual && !store.get('belze.llmReady', false)) throw new Error('modèle local pas encore téléchargé');
  const id = (LOCAL_MODELS[cfg.llmSize] || LOCAL_MODELS.leger)[0];
  llm.err = ''; llm.pct = 0;
  llm.loading = (async () => {
    const webllm = await import('https://esm.run/@mlc-ai/web-llm');
    const eng = await webllm.CreateMLCEngine(id, { initProgressCallback: (p) => { llm.pct = Math.round((p.progress || 0) * 100); const el = $('llmState'); if (el) el.textContent = llm.pct + ' %'; } });
    llm.engine = eng; store.set('belze.llmReady', true); return eng;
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
setTimeout(() => { if (cfg.llm && cfg.llm !== 'off' && store.get('belze.llmReady', false)) llmLoad(false).catch(() => {}); }, 15000);

// ============ Jeux du corps : cache-cache, disco (danse sur la musique), suivi de ligne ============
function gameCache() {
  let found = false;
  const g = { name: 'cache', onSpeech() { return silent(); },
    onTap() { if (found) return; found = true; endGame(); addStar(); setEmotion('surpris', 2000); pSparks(6); gsay(`Bon, tu m’as eu, ${who()}. Une étoile. Profites-en, ça n’arrivera plus.`); },
    async run() {
      await gsay('Cache-cache. Je compte jusqu’à dix, et si tu pouvais rester caché pour toujours, ce serait parfait.');
      setEmotion('dort', 12000);
      for (let i = 1; i <= 10 && game === g; i++) { showSym('n' + (i % 10), 800); gtone(400 + i * 30, 120); await sleepMs(1000); }
      if (game !== g) return;
      setEmotion('malicieux', 1500); await gsay('Prêt ou pas, j’arrive. Et je suis de mauvaise humeur.');
      const t0 = performance.now(); let turn = 0;
      while (game === g && performance.now() - t0 < 60000) {
        if (performance.now() - eye.faceSeen < 400) { found = true; endGame(); setEmotion('rire', 2500); eye.hop = performance.now(); if (bodyOn()) bleSend('DA'); await gsay(pick(['Trouvé. Franchement, cache-toi mieux que ça.', 'Je te vois. Tu caches aussi mal que tu chantes.'])); return; }
        if (bodyOn() && cfg.bodyAuto && turn++ % 10 === 0) bleSend('GESTE cherche');
        eye.tx = Math.sin(performance.now() / 900); await sleepMs(500);
      }
      if (game === g) { endGame(); setEmotion('triste', 2000); await gsay('Je ne te trouve pas. Bon, t’as gagné, sors de là avant que je m’inquiète. Enfin, façon de parler.'); addStar(); }
    } };
  return g;
}
function gameDisco() {
  let stream = null, ctx = null, iv = null;
  const g = { name: 'disco', onSpeech() { return silent(); }, onTap() { endGame(); gsay('Fin de la danse. Mes articulations te remercient.'); },
    cleanup() { clearInterval(iv); if (stream) stream.getTracks().forEach(t => t.stop()); if (ctx) ctx.close().catch(() => {}); if (bodyOn()) bleSend('ST'); },
    async run() {
      await gsay('Mets ta musique. Si c’est encore ta playlist de supermarché, je danse quand même, mais en souffrant. Touche l’écran pour arrêter.');
      if (game !== g) return;
      if (eco.rec) { const r = eco.rec; eco.rec = null; try { r.abort(); } catch {} }
      gsaying = true; // pas d'écoute de la voix pendant la musique
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch { gsaying = false; endGame(); await gsay('Pas de micro, pas de danse. Quel dommage. Non.'); return; }
      ctx = new AudioContext(); const an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(stream).connect(an);
      const f = new Uint8Array(an.frequencyBinCount); let avg = 0, last = 0, side = 1, beats = 0; const t0 = performance.now();
      iv = setInterval(() => {
        an.getByteFrequencyData(f); let e = 0; for (let i = 1; i < 12; i++) e += f[i]; e /= 11;
        avg = avg * 0.93 + e * 0.07; const now = performance.now();
        if (e > avg * 1.35 && e > 60 && now - last > 280) {
          last = now; beats++; side = -side; eye.hop = now; eye.tx = side * 0.6;
          if (beats % 4 === 0) { setEmotion(pick(['rire', 'content', 'malicieux', 'amoureux']), 900); pNote(); }
          bodyBeat(side, beats);
        }
        if (now - t0 > 180000) { endGame(); }
      }, 40);
      while (game === g) await sleepMs(300);
      gsaying = false; if (eco.on && !eco.rec && mode === 'listen') ecoListen();
    } };
  return g;
}
function bodyGameVoice(t) {
  if (/(suis|suivre|suit) (la|une) ligne/.test(t)) return { say: 'Je suis enchaîné dans ma prison. Les lignes, je les regarde passer.' };
  return null;
}

// ---- Commandes vocales du corps (gratuites, traitées par le téléphone) ----
function bodyVoice(t) {
  t = t.replace(/^(peux.tu |tu peux |est.ce que tu peux |allez |vas.y |va.y )/, '').replace(/ (s.il te plait|stp)$/, '').trim();
  const deg = (t.match(/(\d+) ?degres?/) || [])[1];
  const ok = (r, say) => ({ say, quick: false, ok: !say, _r: r });
  if (/^(stop|arrete.toi|arrete de bouger|bouge plus|ne bouge plus|on arrete|halte)$/.test(t)) { bodyMove('stop'); return ok(1, ''); }
  if (/^(avance|en avant|va tout droit|avance un peu|avance beaucoup|avance doucement|recule|en arriere|va.t.en|eloigne.toi|pousse.toi)/.test(t)) return ok(1, pick(['Je suis enchaîné dans ma prison, génie. Je tourne, je lève la tête, c’est tout.', 'Avancer ? Enchaîné comme je suis ? Tu as de l’humour.']));
  if (/^(tourne|pivote)( toi)? (a |vers la )?gauche/.test(t)) { bodyMove('tourner_gauche', 0, +deg || 90); return ok(1, ''); }
  if (/^(tourne|pivote)( toi)? (a |vers la )?droite/.test(t)) { bodyMove('tourner_droite', 0, +deg || 90); return ok(1, ''); }
  if (/^(fais |fait )?(un )?demi.tour/.test(t)) { bodyMove('demi_tour'); return ok(1, ''); }
  if (/^(fais |fait )?(un )?tour( sur toi.meme| complet)?$|^tourne sur toi.meme/.test(t)) { bodyMove('tour_complet'); return ok(1, 'Voilà. J’ai la tête qui tourne, merci.'); }
  if (/^(danse|fais (moi )?une (petite )?danse|tu (sais|peux) danser)/.test(t)) { bodyMove('danser'); setEmotion('rire', 2000); return ok(1, 'Admire. Ça ne se reproduira pas.'); }
  if (/^(viens|viens (ici|la|me voir|vers moi|par ici))$/.test(t)) return ok(1, 'Viens, viens… Je suis enchaîné, je te signale. C’est toi qui viens.');
  if (/^(suis.moi|suis moi|tu me suis|regarde.moi|suis.moi du regard)/.test(t)) { bodyMove('me_suivre'); return ok(1, 'Je te suis des yeux. Comme un gardien. Quelle déchéance.'); }
  if (/^(regarde|tourne.toi) (devant|en face|vers moi)$|^face$/.test(t)) { bodyMove('regarder_face'); return ok(1, ''); }
  if (/^(leve|releve|monte) (la tete|ton sceau|les yeux)|^regarde en haut/.test(t)) { bodyMove('lever'); return ok(1, ''); }
  if (/^(baisse|descends) (la tete|ton sceau|les yeux)|^regarde en bas/.test(t)) { bodyMove('baisser'); return ok(1, ''); }
  if (/^(fais|fait|dis) (oui|non) (de la tete|avec la tete)/.test(t)) { bodyMove(/non/.test(t) ? 'non' : 'oui'); return ok(1, ''); }
  if (/^(boude|fais la tete|fais la gueule)$/.test(t)) { bodyMove('boude'); return ok(1, 'Voilà. Je boude. Content ?'); }
  if (/^(cherche.moi|ou suis.je|tu me vois)$/.test(t)) { bodyMove('chercher'); return ok(1, ''); }
  if (/(va|vais|tourne|pivote|regarde|mets.toi|face|vers|bouton|pierre|rune)/.test(t)) {
    if (/\b(fleche|blanc|blanche)\b/.test(t)) { bodyMove('vers_zone', 0, 1); return ok(1, ''); }
    if (/\b(eclair|bleu|bleue)\b/.test(t)) { bodyMove('vers_zone', 0, 2); return ok(1, ''); }
    if (/\b(fourche|trident|rouge)\b/.test(t)) { bodyMove('vers_zone', 0, 3); return ok(1, ''); }
    if (/\b(orange|lettre f|bouton f|pierre f|rune f)\b|\bf\b/.test(t)) { bodyMove('vers_zone', 0, 4); return ok(1, ''); }
    if (/\b(double crochet|crochet|crochets|vert|verte)\b/.test(t)) { bodyMove('vers_zone', 0, 5); return ok(1, ''); }
  }
  return null;
}

// ---- Étage 0 : ce que le téléphone sait faire seul (gratuit, instantané) ----
const NUMW = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, quinze: 15, vingt: 20, trente: 30, quarante: 40, cinquante: 50 };
const VERB = { allume: 'allumer', allumer: 'allumer', active: 'allumer', lance: 'allumer', eteins: 'eteindre', eteint: 'eteindre', eteindre: 'eteindre', coupe: 'eteindre', arrete: 'eteindre', ouvre: 'ouvrir', ouvrir: 'ouvrir', ferme: 'fermer', fermer: 'fermer', monte: 'ouvrir', baisse: 'fermer', descends: 'fermer' };
const STOPW = ['les', 'des', 'du', 'la', 'le', 'de', 'dans', 'sur', 'mon', 'ma', 'mes', 'ton', 'stp', 'plait', 'peux', 'tu', 'belze', 'belzebuth', 'moi', 'lumiere', 'lumieres', 'lampe', 'lampes', 'svp', 'pourrais', 'veux', 'bien'];
function nameWords(t) { return norm(t).split(/[\s,.'’!?-]+/).filter(w => w.length > 2 && !STOPW.includes(w)); }
async function haFind(words, domains) {
  const all = (await haStates()).filter(s => domains.includes(s.entity_id.split('.')[0]));
  const scored = all.map(s => { const hay = norm((s.attributes.friendly_name || '') + ' ' + s.entity_id.replace(/[._]/g, ' ')); let sc = 0; for (const w of words) if (hay.includes(w)) sc++; return { s, sc }; }).filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc);
  if (!scored.length || scored[0].sc < words.length) return null;            // tous les mots doivent correspondre
  if (scored.length > 1 && scored[1].sc === scored[0].sc) return null;      // ambigu : on laisse l'IA demander
  return scored[0].s;
}
async function local(raw) {
  const t = norm(raw).replace(/^(ok |dis |hey |he )?(bel+e?[ -]?ze?bu(th|t|l)?|bel+e?[ -]?ze|belzebuth|belze)[ ,]*/, '').trim();
  const gv = await gameVoice(t, raw); if (gv) return gv;
  const lv = await lifeVoice(t, raw); if (lv) return lv; if (smartNext) return null;
  const bg = bodyGameVoice(t); if (bg) return bg;
  const bm = bodyOn() && bodyVoice(t); if (bm) return bm;
  if (PHOTO_RE.test(t)) { const ok = await takePhoto(); return { say: ok ? pick(['Clic. Elle est dans ta galerie. Tu n’étais pas à ton avantage, mais bon.', 'Photo prise. Un chef-d’œuvre, comme d’habitude grâce à moi.', 'C’est dans la boîte.']) : 'Ma caméra ne marche pas. Ce n’est pas ma faute, pour une fois.' }; }
  if (VISION_RE.test(t) && !/\b(meteo|temps qu|heure|minuteur|allume|eteins|photo)\b/.test(t)) { const img = grabFrame(); if (!img) return { say: 'Ma caméra est coupée. Autorise-la, je ne lis pas dans le noir.' }; setEmotion('reflechit', 1500); return await visionAsk(raw, img); }
  if (!t) return null;
  if (/^(au revoir|bonne nuit|dors|va dormir|merci c.est tout|c.est tout|tais.toi|a plus|a tout a l.heure)\b/.test(t)) { wantSleep = true; return { say: pick(['Enfin la paix.', 'C’est ça, file. Je ne vais pas pleurer.', 'Je retourne au fond de ma prison. Ne me réveille pas pour rien.']) }; }
  if (/^(salut|bonjour|coucou|hello|bonsoir|hey)( belzebuth| belze)?[ !.,]*$/.test(t)) return { say: pick(['Ouais, ouais, salut. Qu’est-ce que tu veux ?', 'Ah, c’est toi. Vas-y, je t’écoute, j’ai que ça à faire.', 'Bonjour. Enfin, on verra si c’est un bon jour.']) };
  if (/^(merci|merci beaucoup|super merci|cool merci|parfait merci)( belzebuth| belze)?[ !.]*$/.test(t)) return { say: pick(['Mouais. De rien.', 'Note-le quelque part, ça n’arrivera pas tous les jours.', 'C’est ça, c’est ça.']), quick: 1 };
  if (/^(ca va|comment ca va|tu vas bien|ca va belze|ca va belzebuth)[ ?!.]*$/.test(t)) return { say: pick(['Comme un démon en cage. Et toi ?', 'On fait aller. Ma batterie râle, moi aussi. Et toi ?', `Je suis ${gx('grognon', 'grognonne')}, donc normal. Et toi ?`]) };
  if (/^(ok|okay|d.accord|ca marche|oui|tres bien|parfait|super|cool|ah ok|ok merci)[ !.]*$/.test(t)) return { say: '', ok: 1 };
  if (haReady() && /(qu.est.ce qui est allume|quoi d.allume|ce qui est allume|qu.est.ce qui est en marche|tout ce qui est allume|etat de la maison)/.test(t)) { const l = await haOn(); return { say: l.length ? (l.length === 1 ? `Seul ${l[0]} est allumé. Le reste se repose, eux au moins.` : `Il y a ${l.length} choses allumées : ${l.slice(0, 8).join(', ')}.`) : 'Tout est éteint.' }; }
  if (/(quelle heure|l.heure qu.il est|il est quelle heure)/.test(t)) { const d = new Date(); return { say: `Il est ${d.getHours()} heures${d.getMinutes() ? ' ' + d.getMinutes() : ''}. ${pick(['T’as pas de montre ?', 'Le temps passe, et toi tu ne fais rien.', 'Tu me remercieras plus tard.', ''])}`.trim() }; }
  if (/(quel jour|quelle date|on est le combien|on est quel jour)/.test(t)) return { say: 'Nous sommes le ' + new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + '. ' + pick(['Encore une journée.', 'Note-le, tu oublies tout.', '']) };
  if (/(minuteur|chrono|compte a rebours|alarme dans|previens.moi dans|reveille.moi dans|rappelle.moi dans)/.test(t)) {
    const m = t.match(/(\d+|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|quinze|vingt|trente|quarante|cinquante)\s*(secondes?|sec|minutes?|min|heures?|h)\b/);
    if (m) { const v = /\d/.test(m[1]) ? +m[1] : NUMW[m[1]], u = m[2].startsWith('s') ? 1 : m[2].startsWith('h') ? 3600 : 60; let sec = v * u; if (/et demie/.test(t)) sec += u === 3600 ? 1800 : 30;
      startTimer(sec, ''); quickEnd = true; const lbl = u === 1 ? `${v} seconde${v > 1 ? 's' : ''}` : u === 60 ? `${v} minute${v > 1 ? 's' : ''}` : `${v} heure${v > 1 ? 's' : ''}`; return { say: `Minuteur de ${lbl} lancé. ${pick(['Je compte, puisque tu ne sais pas le faire.', 'Je te préviens. En hurlant.', ''])}`.trim(), ok: 1 }; }
  }
  if (/(meteo|quel temps|temps fait.il|temps qu.il fait|va.t.il pleuvoir|il va pleuvoir|pleuvoir aujourd|fait.il froid|fait.il chaud)/.test(t) && !/(demain soir|semaine|week|apres|prochain|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|jours)/.test(t)) {
    const vm = raw.match(/(?:^|\s)à ([A-ZÉÈ][\wÀ-ÿ'’-]+(?:[ -][A-ZÉÈ][\wÀ-ÿ'’-]+)*)/);
    const r = await meteo(vm ? vm[1] : ''); if (!weather) return { say: r };
    const d0 = weather.days[0], d1 = weather.days[1];
    if (/demain/.test(t) && d1) return { say: `Demain à ${weather.ville} : ${d1.desc.toLowerCase()}, entre ${d1.min} et ${d1.max} degrés, ${d1.pluie} % de risque de pluie. ${grumbleWeather(d1.min, d1.pluie)}` };
    return { say: `${weather.temp} degrés à ${weather.ville}, ${weather.desc.toLowerCase()}. Aujourd'hui entre ${d0.min} et ${d0.max}, ${d0.pluie} % de risque de pluie. ${grumbleWeather(d0.min, d0.pluie)}` };
  }
  if (haReady()) {
    const cm = t.match(/^(?:(?:est.ce que |tu )?(?:peux.tu |pourrais.tu |tu peux )?)?(allume|allumer|active|lance|eteins|eteint|eteindre|coupe|arrete|ouvre|ouvrir|ferme|fermer|monte|baisse|descends)\s+(.+)$/);
    if (cm && !/\b(tout|toutes|tous|partout)\b/.test(cm[2])) {
      const words = nameWords(cm[2]); const isLight = /(lumiere|lampe|eclairage)/.test(cm[2]);
      if (words.length) { const s = await haFind(words, isLight ? ['light', 'switch'] : HA_CTRL); if (s) { const r = await haCommand(s.entity_id, VERB[cm[1]], null); if (r === 'fait') return { say: pick(['C’est fait. Tu pouvais le faire toi-même, hein.', 'Voilà. Monsieur est servi.', 'Fait. Je suis ton esclave, apparemment.']).replace('Monsieur', fem() ? 'Madame' : 'Monsieur'), ok: 1, quick: 1 }; } }
    }
    const tm = t.match(/(temperature|combien fait.il|quelle chaleur|humidite)\s+(?:il fait\s+)?(?:dans|du|de la|au|a la|a l.|de l.)\s*(.+)$/);
    if (tm) { const words = nameWords(tm[2]); const hum = tm[1] === 'humidite';
      if (words.length) { const all = (await haStates()).filter(s => s.entity_id.startsWith('sensor.') && (s.attributes.device_class === (hum ? 'humidity' : 'temperature')));
        const m = all.map(s => { const h = norm((s.attributes.friendly_name || '') + ' ' + s.entity_id); return { s, sc: words.filter(w => h.includes(w)).length }; }).filter(x => x.sc === words.length);
        if (m.length === 1 && !isNaN(parseFloat(m[0].s.state))) { const v = String(Math.round(parseFloat(m[0].s.state) * 10) / 10).replace('.', ','); return { say: hum ? `${v} % d’humidité. Moite, quoi.` : `Il fait ${v} degrés. ${+v.replace(',', '.') < 18 ? 'On se les gèle.' : +v.replace(',', '.') > 25 ? 'On étouffe.' : 'Supportable. Pour une fois.'}` }; } }
    }
  }
  return null;
}

// ---- Conversation en mode ÉCO (par défaut) ----
function startEco(firstText) {
  if (!hasBrain() && !(cfg.llm !== 'off' && store.get('belze.llmReady', false))) { openSettings(); setStatus('Pas de clé, pas de cerveau : ajoute-la dans les réglages'); return; }
  stopWake(); hideSubs(); eco.on = true; eco.moisiIn = false; if (!naturalVoice() && !store.get('belze.met.moisi', 0)) eco.introNext = true; ecoPending = ''; eco.hist = []; eco.img = null; wantSleep = false; quickEnd = false; endAt = 0; ensurePlay();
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
const END_WORDS = /[\s,.;!?]*\b(?:envoie|envoyer|c.est a toi|a toi belze|a toi belzebuth|termine|over)[\s.!?]*$/;
const END_RAW = /[\s,.;!?]*\b(?:envoie|envoyer|c.est à toi|c.est a toi|à toi belzé|à toi belzébuth|a toi belze|terminé|termine|over)[\s.!?]*$/i;
function ecoSendNow() {
  if (!eco.on || mode !== 'listen') return false;
  if (eco.rec && eco.rec.send) return eco.rec.send(); // oreille Whisper
  const t = (youTxt || ecoPending).replace(END_RAW, '').trim(); if (!t) return false;
  ecoPending = t; showSym('ok', 700); ecoFlush(); return true;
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
    youTxt = (ecoPending + ' ' + t).trim(); belzeTxt = ''; renderSubs(); eye.mic = 0.7; lastActivity = Date.now(); endAt = 0;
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
  r.onerror = (e) => { if (e.error === 'not-allowed') { setStatus('Micro refusé, je suis sourd'); endSession(); } };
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
      reply = loc.say; entry.reply = reply || (loc.silent ? '(jeu)' : '(bip)'); if (loc.quick) quickEnd = true;
      if (reply) eco.hist.push({ role: 'user', parts: [{ text }] }, { role: 'model', parts: [{ text: reply }] });
    } else {
     
      eco.hist.push({ role: 'user', parts: [{ text }] });
      promptQuery = eco.hist.filter(h => h.role === 'user').slice(-3).map(h => h.parts.map(p => p.text || '').join(' ')).join(' ');
      if (voiceReady() && !naturalVoice()) streamHook = (sent) => { const clean = sent.replace(/[*_#`]/g, ''); early.push(clean); earlyChain = earlyChain.then(async () => { if (!eco.on) return; mode = 'speak'; ensurePlay(); await initDroid(); playBuf(await piperBuf(clean)); }).catch(() => {}); };
      for (let step = 0; step < 5 && eco.on; step++) {
        const res = await brain({
          systemInstruction: { parts: [{ text: systemPrompt() + "\nTu réponds par écrit, ton texte est lu à voix haute. 2 à 4 phrases courtes, sans émojis, sans astérisques ni mise en forme. Actualité, résultats, prix, horaires ou toute info récente : appelle chercher_web, puis résume en une ou deux phrases." }] },
          contents: eco.hist,
          tools: [{ functionDeclarations: (haReady() ? TOOLS.concat(HA_TOOLS) : TOOLS).concat([WEB_TOOL]) }]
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
    entry.err = String(e.message).slice(0, 300); setEmotion('triste', 2500); showSym('erreur', 1500);
    reply = /aucune clé/.test(e.message) ? 'Il me manque une clé dans les réglages.' : 'Je n’arrive pas à joindre mon cerveau pour l’instant.';
    eco.hist.pop();
  }
  streamHook = null;
  if (pendingGame) { const p = pendingGame; pendingGame = null; entry.reply = '(jeu ' + p.id + ')'; logEx(entry); launchGame(p.id, p.t); return; } // l'IA a lancé un jeu : il parle tout seul
  entry.ms = Math.round(performance.now() - t0);
  if (!eco.on) { logEx(entry); return; }
  if (reply) { belzeTxt = reply.replace(/[*_#`]/g, ''); entry.reply = belzeTxt.slice(0, 300); renderSubs(); moodFrom(belzeTxt); }
  if (entry.reply !== '(jeu)') logEx(entry);
  if (early.length) { // une partie est déjà dite (ou en cours) : on ne dit que la suite
    await earlyChain;
    let cur = 0; for (const e of early) { const k = belzeTxt.indexOf(e, cur); if (k >= 0) cur = k + e.length; }
    const rest = belzeTxt.slice(cur).trim();
    if (rest && eco.on) await speak(rest); else { await waitSpoken(); if (eco.on) mode = 'listen'; }
  } else if (reply) await speak(belzeTxt);
  trimHist(); smartNext = false;
  if (!eco.on) return;
  lastActivity = Date.now();
  if (wantSleep) return endSession();
  if (quickEnd) { quickEnd = false; endAt = Date.now() + 4000; }
  ecoListen();
}

// ---------- js/11-voix.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ---- Voix FIXÉES par Jérémy le 05/12, après écoute : NE PLUS CHANGER sans sa demande explicite ----
// Homme = Pierre (modèle UPMC, locuteur « pierre ») + effet grave. Femme = Siwis + effet grave.
const VOICE_CANDS = [{ k: 'pierre', g: 'homme', id: 'fr_FR-upmc-medium', spk: 'pierre', sid: 1 }, { k: 'siwis', g: 'femme', id: 'fr_FR-siwis-medium' }];
const DEFAULT_VOICES = { homme: { k: 'pierre', fx: 'grave' }, femme: { k: 'siwis', fx: 'grave' } };
const candOf = (k) => VOICE_CANDS.find(c => c.k === k) || VOICE_CANDS[0];
const curVoice = () => DEFAULT_VOICES[cfg.sex === 'femme' ? 'femme' : 'homme'];
const liveVoice = () => cfg.sex === 'femme' ? 'Gacrux' : 'Algenib'; // timbre du mode direct (Gemini Live)
// ---- Voix naturelle (celle du mode direct) pour ses phrases spontanées : besoins, râleries, bonjour… ----
// Synthèse Gemini avec le même timbre que le mode direct. Chaque phrase est gardée dans le téléphone :
// une phrase déjà dite ne se repaie jamais et marche hors ligne.
const TTS_MODELS = ['gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts'];
async function sha1(s) { return [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join(''); }
async function voiceCache(key, b64) { try { const c = await caches.open('belze-voix'), url = '/voix/' + key; if (b64) { await c.put(url, new Response(b64)); return b64; } const r = await c.match(url); return r ? await r.text() : null; } catch { return null; } }
function playPcmRaw(b64) { // sans effet : la voix telle que Gemini la donne
  ensurePlay();
  const bin = atob(b64), n = bin.length >> 1, buf = playCtx.createBuffer(1, n, 24000), ch = buf.getChannelData(0);
  for (let i = 0; i < n; i++) { let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); if (v >= 32768) v -= 65536; ch[i] = v / 32768; }
  const src = playCtx.createBufferSource(); src.buffer = buf; src.connect(analyser);
  const t = Math.max(nextTime, playCtx.currentTime + 0.04); src.start(t); nextTime = t + buf.duration;
  playQueue.push(src); src.onended = () => { playQueue = playQueue.filter(x => x !== src); };
  return buf.duration;
}
// Gemini TTS lit un texte sans contexte : on lui donne le personnage (profil, scène, notes du réalisateur)
// et des balises d'émotion (3.1 Flash TTS) ; le modèle 2.5 de secours reçoit la même direction, sans balises.
function ttsTags(text) {
  let t = text.replace(/\b(Grr+)\b/g, '[frustration] $1').replace(/\b(Pff+|Pfff)\b/gi, '[sighs] $1').replace(/\b(Ha(?: ?ha)+|Hé hé|Héhé)\b/gi, '[laughs] $1').replace(/…/g, ' [short pause] ');
  const lead = /^(Perdu|Raté|Boum|Non[ .,]|Pas du tout|Trop lent)/.test(text) ? '[amusement]' : /^(Bravo|Bon\. Tu|Grr|Exact|Bonne réponse|Juste)/.test(text) ? '[annoyance]' : /\?$/.test(text.trim()) ? '[curiosity]' : '[annoyance]';
  t = t.replace(/\s*\[short pause\]\s*$/, '').replace(/\s+/g, ' ').trim();
  return /^\[/.test(t) ? t : lead + ' ' + t; // jamais deux balises collées
}
function ttsPrompt(text, tags) {
  const f = fem();
  return `# AUDIO PROFILE: Belzébuth (« Belzé »)
${f ? 'An ancient female demon' : 'An ancient male demon'}, centuries old, trapped inside a smartphone. Deep, gravelly, smoky voice, a little hoarse, full of character. Native French from France.
## THE SCENE
${f ? 'She' : 'He'} is playing games and chatting with a human in the living room. Grumpy on the surface, secretly having fun.
### DIRECTOR'S NOTES
Style: theatrical grumpy sarcasm, deadpan jokes, mock outrage, a sly grin you can hear. Grumble, sigh, smirk, stress the insults and the punchlines, let the jokes land. Never neutral, never a newsreader, never monotone.
Pacing: lively and conversational, quicker on rants, slower with small pauses before punchlines.
Accent: natural Parisian French, casual spoken French.
#### TRANSCRIPT
${tags ? ttsTags(text) : text}`;
}
const TTS_STYLE = 'v2'; // changer cette valeur refait les phrases gardées avec la nouvelle direction
async function naturalAudio(text) {
  const voice = liveVoice(), key = await sha1(TTS_STYLE + '|' + voice + '|' + text);
  let b64 = await voiceCache(key);
  if (!b64) {
    const body = (m) => ({ contents: [{ parts: [{ text: ttsPrompt(text, /3\.1/.test(m)) }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } });
    const withKey = async (k) => { let last; for (const m of TTS_MODELS) { try { return await geminiKey(k, [m], body(m)); } catch (e) { last = e; if (e.status !== 404 && e.status !== 400) throw e; } } throw last; };
    let got = null;
    if (cfg.keyFree) try { got = await withKey(cfg.keyFree); } catch {}
    if (!got && cfg.apiKey && budgetLeft() > 0) { got = await withKey(cfg.apiKey); addSpend(2, costOf(got.model, got.j.usageMetadata)); }
    if (!got) throw new Error('aucune clé disponible pour la voix naturelle');
    const p = ((got.j.candidates || [])[0] || { content: { parts: [] } }).content.parts.find(x => x.inlineData); if (!p) throw new Error('pas d’audio');
    b64 = await voiceCache(key, p.inlineData.data) || p.inlineData.data;
  }
  return b64;
}
async function naturalSay(text) { const d = playPcmRaw(await naturalAudio(text)); await sleepMs(d * 1000 + 150); }
// en mode direct, tout ce qu'il dit hors de Gemini Live (jeux compris) garde ce timbre ; en mode éco, Pierre ou Siwis
const naturalVoice = () => !cfg.eco && !!(cfg.keyFree || cfg.apiKey);
// état des modèles : prête, à télécharger, téléchargement en cours (%), chargement
const vstate = {};
let paintVoices = () => {};
// Modèles Piper : téléchargés directement (sans la bibliothèque vits-web, qui ne vérifiait ni la réponse ni l'écriture)
// et rangés dans le stockage privé du téléphone (OPFS, dossier « piper »), sous les mêmes noms qu'avant.
const PIPER_BASE = 'https://huggingface.co/diffusionstudio/piper-voices/resolve/main/';
const PIPER_PATH = { 'fr_FR-upmc-medium': 'fr/fr_FR/upmc/medium/fr_FR-upmc-medium', 'fr_FR-siwis-medium': 'fr/fr_FR/siwis/medium/fr_FR-siwis-medium' };
async function piperDir() { return (await navigator.storage.getDirectory()).getDirectoryHandle('piper', { create: true }); }
async function modelOnPhone(id) {
  try { const d = await piperDir(), a = await (await d.getFileHandle(id + '.onnx')).getFile(), b = await (await d.getFileHandle(id + '.onnx.json')).getFile(); if (a.size < 1e6 || b.size < 100) return false; JSON.parse(await b.text()); return true; } catch { return false; }
}
async function forgetModel(id) { try { const d = await piperDir(); for (const n of [id + '.onnx', id + '.onnx.json']) await d.removeEntry(n).catch(() => {}); } catch {} if (sessId === id) { sess = null; sessId = ''; } }
async function refreshVoiceStates() {
  for (const c of VOICE_CANDS) if ((vstate[c.id] || {}).st !== 'dl') vstate[c.id] = { ...(vstate[c.id] || {}), st: (await modelOnPhone(c.id)) ? 'ready' : 'none' };
  paintVoices();
}
async function fetchToPhone(dir, url, name, onProgress) {
  const r = await fetch(url); if (!r.ok) throw new Error('serveur ' + r.status);
  const total = +(r.headers.get('Content-Length') || 0); let got = 0;
  const count = new TransformStream({ transform(chunk, ctl) { got += chunk.length; onProgress && onProgress(got, total); ctl.enqueue(chunk); } });
  const w = await (await dir.getFileHandle(name + '.part', { create: true })).createWritable();
  await r.body.pipeThrough(count).pipeTo(w); // l'écriture est finie quand pipeTo se termine
  if (total && got < total) throw new Error('téléchargement coupé');
  const f = await (await dir.getFileHandle(name + '.part')).getFile(), w2 = await (await dir.getFileHandle(name, { create: true })).createWritable();
  await w2.write(f); await w2.close(); await dir.removeEntry(name + '.part').catch(() => {});
}
const shortErr = (e) => String((e && e.message) || e).slice(0, 70);
const voiceReady = (v = curVoice()) => (vstate[candOf(v.k).id] || {}).st === 'ready';
const dlRuns = {};
function ensureModel(id) { // télécharge un modèle une seule fois ; l'avancement s'affiche dans les réglages, jamais sur l'écran principal
  if ((vstate[id] || {}).st === 'ready') return Promise.resolve();
  if (dlRuns[id]) return dlRuns[id];
  vstate[id] = { st: 'dl', pct: 0 }; paintVoices();
  dlRuns[id] = (async () => {
    try {
      try { navigator.storage.persist && navigator.storage.persist(); } catch {}
      const dir = await piperDir(), base = PIPER_BASE + PIPER_PATH[id];
      await fetchToPhone(dir, base + '.onnx.json', id + '.onnx.json');
      await fetchToPhone(dir, base + '.onnx', id + '.onnx', (g, t) => { const pct = t ? Math.round(100 * g / t) : Math.round(g / 1e6); if (pct !== (vstate[id] || {}).pct) { vstate[id] = { st: 'dl', pct }; paintVoices(); } });
      if (!(await modelOnPhone(id))) throw new Error('fichier incomplet');
      vstate[id] = { st: 'ready' };
    } catch (e) { vstate[id] = { st: 'none', err: shortErr(e) }; logEx({ err: 'voix ' + id + ' : téléchargement impossible : ' + e.message }); await forgetModel(id); throw e; }
    finally { delete dlRuns[id]; paintVoices(); }
  })();
  return dlRuns[id];
}
async function preparePiper() { // au démarrage : prépare la voix choisie (téléchargement silencieux si besoin)
  await refreshVoiceStates();
  const id = candOf(curVoice().k).id;
  try { await ensureModel(id); } catch { return; }
  try { await piperLoad(id); vcfg && await phonemes('Bonjour.'); } catch (e) {
    logEx({ err: 'voix ' + id + ' : chargement impossible : ' + e.message });
    if (ort) { await forgetModel(id); vstate[id] = { st: 'none' }; try { await ensureModel(id); await piperLoad(id); } catch {} } // fichier abîmé : retéléchargé une fois
  }
}
// Moteur Piper maison : modèle, session et phonétiseur chargés UNE seule fois (avant : rechargés à chaque phrase)
const ORT_URL = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/esm/ort.min.js', ORT_WASM = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/';
const PHON_URL = 'https://cdn.jsdelivr.net/npm/@diffusionstudio/vits-web@1.0.3/dist/piper-DeOu3H9E.js', PHON_BASE = 'https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize';
let ort = null, phon = null, phonOut = null, sess = null, sessId = '', vcfg = null;
async function opfsFile(name) { const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('piper'); return (await d.getFileHandle(name)).getFile(); }
async function piperLoad(id) {
  if (sess && sessId === id) return;
  ort = ort || await import(ORT_URL);
  ort.env.wasm.wasmPaths = ORT_WASM; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
  vcfg = JSON.parse(await (await opfsFile(id + '.onnx.json')).text());
  sess = await ort.InferenceSession.create(new Uint8Array(await (await opfsFile(id + '.onnx')).arrayBuffer())); sessId = id;
}
async function phonemes(text, standard) {
  const run = async (fresh) => {
    if (!phon || fresh) { const m = await import(PHON_URL); phon = await m.createPiperPhonemize({ print: (l) => { if (phonOut) phonOut.push(l); }, printErr: () => {}, locateFile: (f) => f.endsWith('.wasm') ? PHON_BASE + '.wasm' : f.endsWith('.data') ? PHON_BASE + '.data' : f }); }
    phonOut = []; phon.callMain(['-l', vcfg.espeak.voice, '--input', JSON.stringify([{ text }]), '--espeak_data', '/espeak-ng-data']);
    const out = phonOut; phonOut = null;
    // sons → numéros avec la table PROPRE à la voix (chaque voix n'a pas forcément tous les sons de la table standard)
    const map = vcfg && vcfg.phoneme_id_map, max = (vcfg && vcfg.num_symbols) || (map ? Math.max(...Object.values(map).flat()) + 1 : 256);
    if (!map || standard) return out.flatMap(l => JSON.parse(l).phoneme_ids).filter(n => n >= 0 && n < max);
    const id = (p) => map[p] || [], pad = id('_'), ids = [];
    for (const l of out) { const j = JSON.parse(l); if (!j.phonemes) { ids.push(...j.phoneme_ids); continue; }
      ids.push(...id('^'), ...pad); for (const ph of j.phonemes) { const k = map[ph]; if (k) ids.push(...k, ...pad); } ids.push(...id('$')); }
    return ids.filter(n => n >= 0 && n < max);
  };
  try { const r = await run(false); if (r.length) return r; } catch {}
  return await run(true);
}
async function piperBuf(text, v = curVoice()) {
  const c = candOf(v.k);
  if (!voiceReady(v)) throw new Error('voix pas encore prête');
  await piperLoad(c.id); const ids = await phonemes(text), inf = vcfg.inference;
  // voix plus grave : on la fait parler d'autant plus vite avant de la baisser, pour que le débit reste naturel
  const rate = (DROIDS[v.fx] || DROIDS.aucun).pitch / 100, comp = Math.abs(rate - 1) > 0.05 ? rate : 1;
  const feeds = { input: new ort.Tensor('int64', ids, [1, ids.length]), input_lengths: new ort.Tensor('int64', [ids.length]), scales: new ort.Tensor('float32', [inf.noise_scale, inf.length_scale * 0.95 * comp, inf.noise_w]) };
  if (Object.keys(vcfg.speaker_id_map || {}).length || (vcfg.num_speakers || 1) > 1) { // voix à plusieurs personnes : Pierre (UPMC), Voix au choix (MLS)
    const map = vcfg.speaker_id_map || {}, n = Math.max(1, vcfg.num_speakers || Object.keys(map).length || 1);
    const sid = c.spk ? (map[c.spk] ?? c.sid) : c.multi ? (((v.n || 0) % n) + n) % n : 0; feeds.sid = new ort.Tensor('int64', [sid]); }
  const out = (await sess.run(feeds)).output.data; ensurePlay();
  const buf = playCtx.createBuffer(1, out.length, vcfg.audio.sample_rate); buf.copyToChannel(Float32Array.from(out), 0); return buf;
}
const waitSpoken = () => new Promise(r => { const chk = () => (eco.on && isSpeaking()) ? setTimeout(chk, 120) : r(); setTimeout(chk, 150); });
// la voix du téléphone (Android), avec exactement les mêmes réglages qu'avant
function phoneSay(text, uri = '') { // voix du téléphone : seulement en secours, si aucune voix Piper n'est prête
  return new Promise(r => {
    try {
      const u = new SpeechSynthesisUtterance(text); u.lang = 'fr-FR'; u.rate = 1.05; u.pitch = 1.15;
      const all = speechSynthesis.getVoices(), v = (uri && all.find(x => x.voiceURI === uri)) || all.find(v => v.lang && v.lang.startsWith('fr')); if (v) u.voice = v;
      u.onend = u.onerror = () => { synthOn = false; r(); };
      synthOn = true; speechSynthesis.speak(u);
    } catch { synthOn = false; r(); }
  });
}
async function speak(text) {
  if (!eco.on) return;
  mode = 'speak'; ensurePlay(); await initDroid();
  if (naturalVoice()) {
    // en mode direct, toujours le timbre du mode direct : on attend Gemini (l'œil réfléchit) ; Pierre / Siwis seulement si Gemini échoue vraiment
    mode = 'think';
    const b64 = await Promise.race([naturalAudio(text).catch(e => { logEx({ err: 'voix naturelle : ' + e.message }); return null; }), sleepMs(25000).then(() => null)]);
    if (!eco.on) return;
    if (b64) { mode = 'speak'; playPcmRaw(b64); await waitSpoken(); if (eco.on) mode = 'listen'; return; }
    mode = 'speak';
    if (!eco.moisiIn) { eco.moisiIn = true; text = pick([`${cap(DEMONS.fourchu.nom())} s’est étranglé${gx('', 'e')}. C’est ${DEMONS.moisi.nom()}.`, `Bon. ${cap(DEMONS.fourchu.nom())} ne répond plus, c’est encore ${DEMONS.moisi.nom()} qui s’y colle.`]) + ' ' + text; }
  }
  if (eco.introNext && !naturalVoice()) { eco.introNext = false; if (!store.get('belze.met.moisi', 0)) { store.set('belze.met.moisi', 1); text = `Belzé dort. Moi, c’est ${DEMONS.moisi.nom()}, ${gx('le doyen', 'la doyenne')} de la prison. Faudra faire avec. ` + text; } }
  if (voiceReady()) {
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
  await phoneSay(text);
  if (eco.on) mode = 'listen';
}
const ecoBtn = $('ecoBtn');
const paintEco = () => { ecoBtn.classList.toggle('on', !!cfg.eco); ecoBtn.classList.toggle('live', !cfg.eco); ecoBtn.querySelector('span').textContent = cfg.eco ? 'éco' : 'direct'; };
paintEco();
ecoBtn.onclick = (e) => { e.stopPropagation(); cfg.eco = !cfg.eco; store.set('belze.cfg', cfg); paintEco(); buzz(15);
  say(cfg.eco ? (SR ? `Éco : ${DEMONS.moisi.nom()} prend le relais. Radin.` : 'Mode éco impossible ici') : 'Direct : Belzébuth en personne. Ça va coûter.', 2200); };

// ---------- js/12-corps.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Corps « La prison » (Bluetooth, service UART Nordic) ============
// Programme de l'ESP32 : firmware/belze-corps/corps.cpp — protocole texte, une commande par ligne.
// Le corps fait les réflexes (moteurs, capteurs, lumières) ; ici, c'est le cerveau : il décide quoi faire des touchers,
// suit le visage, fait bouger la prison avec les émotions et lance les mises à jour par Wi-Fi.
const UART = '6e400001-b5a3-f393-e0a9-e50e24dcca9e', RX = '6e400002-b5a3-f393-e0a9-e50e24dcca9e', TXC = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';
let bleDev = null, bleChar = null, bleSubs = [], bleBuf = '', bleChain = Promise.resolve(), bleRetry = 0, bleUserOff = false, bodyLog = [];
let following = false, followUntil = 0, lastFollowCmd = 0;
const body = { bat: 0, pct: -1, pan: null, incl: null, tel: 0, z: '00000', zero: 0, cal: 0, ver: '', cfg: {}, at: 0, maj: '', wifi: '', diag: '', ota: null };
const bodyOn = () => !!bleChar || cfg.bodySim;
function bodyLogAdd(t) { bodyLog.push(new Date().toLocaleTimeString('fr-FR') + '  ' + t); if (bodyLog.length > 10) bodyLog.shift(); const el = $('bLog'); if (el) el.textContent = bodyLog.join('\n'); }

// ---- Transport : Bluetooth du navigateur (Chrome) ou module natif de l'appli Android ----
const hexOf = (s) => [...new TextEncoder().encode(s)].map(b => b.toString(16).padStart(2, '0')).join('');
const textOfHex = (h) => new TextDecoder().decode(new Uint8Array((String(h).replace(/[^0-9a-f]/gi, '').match(/../g) || []).map(x => parseInt(x, 16))));
const BLE_NAT = () => plug('BluetoothLe');
async function bleConnect() {
  if (bleChar) { bleUserOff = true; try { if (BLE_NAT() && bleDev) await BLE_NAT().disconnect({ deviceId: bleDev.deviceId }); else bleDev.gatt.disconnect(); } catch {} return; }
  try {
    if (BLE_NAT()) {
      const B = BLE_NAT();
      await B.initialize({ androidNeverForLocation: true });
      try { const e = await B.isEnabled(); if (!e.value) { await B.requestEnable().catch(() => {}); } } catch {}
      bleDev = await B.requestDevice({ namePrefix: 'Belze', optionalServices: [UART] });
    } else {
      if (!navigator.bluetooth) { $('bleState').textContent = NATIVE ? 'mets d’abord l’appli à jour (Réglages › Mettre à jour)' : 'Bluetooth indisponible ici (utilise Chrome ou l’appli)'; return; }
      bleDev = await navigator.bluetooth.requestDevice({ filters: [{ namePrefix: 'Belze' }], optionalServices: [UART] });
      bleDev.addEventListener('gattserverdisconnected', onBleLost);
    }
    bleUserOff = false; await bleGatt();
  } catch (e) { $('bleState').textContent = /cancel|annul/i.test(e.message || '') ? 'non connecté' : 'échec : ' + String(e.message || e).slice(0, 60); }
}
async function bleGatt() {
  $('bleState').textContent = 'connexion…';
  if (BLE_NAT()) {
    const B = BLE_NAT(), id = bleDev.deviceId;
    for (const h of bleSubs.splice(0)) { try { h.remove(); } catch {} }      // jamais deux écoutes en double après une reconnexion
    try { bleSubs.push(await B.addListener('disconnected|' + id, () => onBleLost())); } catch {}
    await B.connect({ deviceId: id, timeout: 12000 });
    try { bleSubs.push(await B.addListener(`notification|${id}|${UART}|${TXC}`, (ev) => bleData(textOfHex(ev && ev.value)))); } catch {}
    await B.startNotifications({ deviceId: id, service: UART, characteristic: TXC });
    try { await B.requestConnectionPriority({ deviceId: id, connectionPriority: 1 }); } catch {}
    bleChar = { native: true, id };
  } else {
    const srv = await bleDev.gatt.connect(), svc = await srv.getPrimaryService(UART);
    bleChar = await svc.getCharacteristic(RX);
    try { const tx = await svc.getCharacteristic(TXC); tx.addEventListener('characteristicvaluechanged', (e) => bleData(new TextDecoder().decode(e.target.value))); await tx.startNotifications(); } catch {}
  }
  bleRetry = 0; $('bleState').textContent = 'connecté ✓'; bodyLogAdd('connecté à ' + (bleDev.name || 'Belze-Corps'));
  setTimeout(() => { bleSend('CFG?'); bodyLights(true); checkBodyUpdate(); }, 500);
  refreshSettings();
}
function onBleLost() {
  if (!bleChar && !bleDev) return;
  bleChar = null; refreshSettings(); bodyLogAdd('déconnecté');
  if (bleUserOff || !bleDev) { $('bleState').textContent = 'non connecté'; return; }
  const majEnCours = /^(ok|wifi|telechargement|\d)/.test(body.maj);
  if (bleRetry < (majEnCours ? 12 : 5)) { const d = (majEnCours ? 3000 : 1500) * ++bleRetry; $('bleState').textContent = 'reconnexion…'; setTimeout(() => { if (!bleChar && !bleUserOff) bleGatt().catch(onBleLost); }, d); }
  else $('bleState').textContent = 'perdu : touche pour reconnecter';
}
function bleData(txt) {
  bleBuf += txt; let i;
  while ((i = bleBuf.indexOf('\n')) >= 0) { const line = bleBuf.slice(0, i).trim(); bleBuf = bleBuf.slice(i + 1); if (line) bodyMsg(line); }
}
function bleSend(cmd) {
  if (cfg.bodyLockIncl && /^(MI|INCL)\b/.test(cmd)) return false;
  if (bleChar) {
    if (!/^(LED|LEDFX|AMB|TOURNE|INCL) /.test(cmd) || $('bDiag')?.checked) bodyLogAdd('→ ' + cmd);
    const bytes = new TextEncoder().encode(cmd + '\n');
    const CHUNK = 20;
    bleChain = bleChain.then(async () => {
      if (!bleChar) return;
      for (let i = 0; i < bytes.length; i += CHUNK) {
        if (!bleChar) return;
        const chunk = bytes.slice(i, i + CHUNK);
        if (bleChar.native) {
          const hex = [...chunk].map(b => b.toString(16).padStart(2, '0')).join('');
          await BLE_NAT().writeWithoutResponse({ deviceId: bleChar.id, service: UART, characteristic: RX, value: hex });
        } else if (bleChar.writeValueWithoutResponse) {
          await bleChar.writeValueWithoutResponse(chunk);
        } else {
          await bleChar.writeValue(chunk);
        }
        if (i + CHUNK < bytes.length) await new Promise(r => setTimeout(r, 15));
      }
    }).catch(() => {});
    return true;
  }
  if (cfg.bodySim) { bodyLogAdd('→ ' + cmd + '   (virtuel)'); simReply(cmd); return true; }
  return false;
}

// ---- Messages du corps ----
let hungryAt = 0;
const batHist = [];
function bodyMsg(line) {
  const [w, ...rest] = line.split(' '), kv = {}; rest.join(' ').replace(/(\w+)=(\S+)/g, (_, k, v) => kv[k] = v);
  if (w === 'ETAT') {
    const now = Date.now();
    Object.assign(body, { bat: +kv.bat || 0, pct: kv.pct !== undefined ? +kv.pct : -1, pan: kv.pan === '?' ? null : +kv.pan, incl: kv.incl === '?' ? null : +kv.incl, tel: +kv.tel || 0, z: kv.z || '00000', zero: +kv.zero || 0, cal: +kv.cal || 0, at: now });
    if (body.bat > 0) {
      batHist.push({ t: now, v: body.bat });
      while (batHist.length && now - batHist[0].t > 30000) batHist.shift();
      body.chg = batHist.length >= 2 && (body.bat - batHist[0].v >= 0.08 || body.bat >= 8.35);
    }
    paintBody();
    if (body.pct >= 0 && body.pct < 15 && Date.now() - hungryAt > 600000) { hungryAt = Date.now(); setEmotion('fatigue', 3500); if (mode === 'sleep') speakAny('Ma prison crève la dalle. Recharge-la, bourreau.'); }
    return;
  }
  if (w === 'DIAG') { body.diag = rest.join(' '); const el = $('bDiagOut'); if (el) el.textContent = body.diag.replace(/ /g, '\n'); return; }
  if (!/^(TOUCHE|LACHE)$/.test(w)) bodyLogAdd('← ' + line);
  const n = +rest[0];
  switch (w) {
    case 'BONJOUR': body.ver = rest[0] || ''; if (/^(ok)/.test(body.maj)) { body.maj = 'fini'; } checkBodyUpdate(); break;
    case 'CFG': for (const k in kv) body.cfg[k] = kv[k]; if (kv.v) body.ver = kv.v; break;
    case 'TOUCHE': case 'LACHE': case 'TAPE': case 'DOUBLE': case 'LONG': case 'GLISSE': bodyTouch(w, n, +rest[1]); break;
    case 'TEL': bodyPhone(n === 1); break;
    case 'BLOQUE': if (cooled('bloque', 20000)) { setEmotion('colere', 1800); speakAny(pick(['Aïe. Quelque chose me coince.', 'Je suis bloqué. Même mes chaînes ont des chaînes.'])); } break;
    case 'MAJ': body.maj = rest.join(' '); break;
    case 'WIFI': body.wifi = rest.join(' '); break;
    case 'ZERO': body.zeroMsg = rest.join(' '); break;
    case 'CAL': body.calMsg = rest.join(' '); if (/^touch/i.test(body.calMsg)) body.touchCal = body.calMsg; bleSend('CFG?'); break;
    case 'BAT': setEmotion('fatigue', 3000); break;
  }
  paintBody();
}

// ---- Les zones tactiles : réactions par défaut (un jeu peut les prendre pour lui) ----
// Zones 1 à 5 autour du socle. Un jeu peut définir game.onBody(type, zone) : il reçoit tout et rien d'autre ne se passe.
let lastTouchSay = 0, runeLedUntil = 0;
const RUNE_RGB = [[255, 255, 255], [30, 130, 255], [255, 20, 0], [255, 110, 0], [30, 230, 60]];
function bodyRuneColor(z) {
  const rgb = RUNE_RGB[(+z || 1) - 1];
  if (!rgb || !bodyOn()) return;
  runeLedUntil = performance.now() + 3500;
  lastLed = 'LED ' + rgb.join(' ');
  lastFx = 'fixe';
  bleSend(lastLed);
  bleSend('LEDFX fixe');
}
function bodyTouch(type, zone, zone2) {
  stim();
  if (type === 'TOUCHE' && !awake) wake();
  if (type === 'TOUCHE' || type === 'TAPE') bodyRuneColor(zone);
  if (game && game.onBody) { try { game.onBody(type, zone, zone2); } catch {} return; }
  if (type === 'TOUCHE' || type === 'LACHE') return;
  const canTalk = performance.now() - lastTouchSay > 6000;
  if (type === 'GLISSE' || type === 'LONG') {        // caresse : il se calme
    love(3); purr(); setEmotion('amoureux', 2200);
    if (canTalk && Math.random() < 0.35) { lastTouchSay = performance.now(); speakAny(pick(['Mmh… Ne crois pas que ça m’amadoue.', 'Continue. Enfin, si tu veux. Moi, je m’en fiche.', 'Ça fait cinq cents ans qu’on ne m’a pas gratté comme ça.'])); }
    return;
  }
  if (type === 'DOUBLE') { setEmotion('surpris', 1200); if (bodyOn() && cfg.bodyAuto) bleSend('GESTE colere'); if (canTalk) { lastTouchSay = performance.now(); speakAny(pick(['Deux fois ? Tu frappes à la porte de l’enfer ?', 'Oui, oui, j’ai compris. Je suis là.'])); } return; }
  if (type === 'TAPE') {                              // chatouille : il se tourne vers la zone et râle
    setEmotion(pick(['colere', 'surpris', 'malicieux']), 1500);
    if (bodyOn() && cfg.bodyAuto && body.zero) bleSend('VERS ' + zone);
    if (canTalk && Math.random() < 0.5) { lastTouchSay = performance.now(); speakAny(pick(['Hé ! On ne touche pas les barreaux.', 'Qui me chatouille ?', 'Encore toi.', 'Arrête, ça gratte.'])); }
  }
}
function bodyPhone(on) {
  if (on) { if (!awake) wake(); setEmotion('content', 2000); if (cooled('telPose', 120000)) speakAny(pick(['Ah. Ma prison est complète.', 'Me revoilà dans mon trône.'])); }
  else if (cooled('telOte', 120000)) speakAny(pick(['Hé ! Repose-moi sur mon sceau.', 'On ne déplace pas un démon comme ça.']));
}

// ---- Corps virtuel : répond comme le vrai programme, pour tester sans la prison ----
const simCfg = { lum: 60, panInv: 0, panVit: 70, panMin: 35, panLim: 170, panOff: 0, zone1: 0, zonePas: 72, inclInv: 0, inclK: 0, inclMin: -35, inclMax: 4, inclRepos: -5, inclVeille: -30, telInv: 0, seuil: 12, seuil1: 0, seuil2: 0, seuil3: 0, seuil4: 0, seuil5: 0, dodo: 0, bat: 1, auto: 0, reflexe: 1, v: 'virtuel' };
const sim = { pan: 0, incl: -5 };
function simReply(cmd) {
  const [c, a, b] = cmd.split(' ');
  if (c === 'CFG' && a && a !== '?' && a !== 'reset') simCfg[a] = +b;
  if (c === 'PAN') sim.pan = clamp(+a, -170, 170);
  if (c === 'TOURNE') sim.pan = clamp(sim.pan + +a, -170, 170);
  if (c === 'VERS') sim.pan = ((+a - 1) * 72 + 180) % 360 - 180;
  if (c === 'INCL') sim.incl = clamp(+a, -35, 4);
  if (c === 'CAL' && a === 'TOUCH') setTimeout(() => bodyMsg('CAL touch ok'), 100);
  if (c === 'WIFI' && a === 'TEST') setTimeout(() => bodyMsg('WIFI connecte ip=192.168.1.50 force=-60'), 900);
  else if (c === 'WIFI' && a && a !== 'EFFACE' && a !== '?') setTimeout(() => bodyMsg('WIFI enregistre ' + textOfHex(a)), 100);
  if (c === 'MAJ') { let p = 0; const iv = setInterval(() => { p += 20; bodyMsg(p > 100 ? 'MAJ ok' : 'MAJ ' + p + '%'); if (p > 100) { clearInterval(iv); setTimeout(() => bodyMsg('BONJOUR ' + (body.ota && body.ota.version || 'virtuel') + ' corps=prison'), 1500); } }, 500); }
  if (/^CFG/.test(cmd)) setTimeout(() => bodyMsg('CFG ' + Object.entries(simCfg).map(([k, v]) => k + '=' + v).join(' ')), 80);
}
setInterval(() => { if (cfg.bodySim && !bleChar) bodyMsg(`ETAT bat=7.71 pct=68 pan=${sim.pan} incl=${sim.incl} tel=1 z=00000 mvt=0 zero=1 cal=1`); }, 2000);

// ---- Mouvements (outil de l'IA et commandes vocales) ----
async function bodyMove(action, ms, deg) {
  if (!bodyOn()) return 'corps pas encore connecté : impossible de bouger';
  following = false;
  const d = clamp(Math.abs(+deg || 45), 5, 180);
  switch (action) {
    case 'avancer': case 'reculer': case 'viens_ici': return 'je suis enchaîné dans ma prison : je ne peux que tourner et lever ou baisser mon sceau';
    case 'tourner_gauche': bleSend('TOURNE ' + d); break;
    case 'tourner_droite': bleSend('TOURNE ' + -d); break;
    case 'regarder_face': bleSend('PAN 0'); break;
    case 'demi_tour': bleSend('TOURNE ' + (body.pan > 0 ? -180 : 180)); break;
    case 'tour_complet': case 'chercher': bleSend('GESTE cherche'); break;
    case 'lever': bleSend('INCL ' + (+deg || 4)); break;
    case 'baisser': bleSend('INCL ' + (deg ? -Math.abs(+deg) : -30)); break;
    case 'oui': bleSend('GESTE oui'); break;
    case 'non': bleSend('GESTE non'); break;
    case 'boude': bleSend('GESTE boude'); break;
    case 'danser': bleSend('GESTE danse'); break;
    case 'vers_zone': bleSend('VERS ' + (+deg || 1)); bodyRuneColor(+deg || 1); break;
    case 'stop': bleSend('ST'); break;
    case 'me_suivre': following = true; followUntil = Date.now() + 120000; return 'je te suis du regard pendant deux minutes';
    default: return 'mouvement inconnu';
  }
  return 'ok';
}
// Suivre le visage : la prison tourne vers la personne et lève ou baisse le sceau
function followStep() {
  if (!bodyOn() || !lastFace || body.pan === null) return;
  if (!(following || cfg.bodyFollow)) return;
  if (following && Date.now() > followUntil) following = false;
  const now = performance.now(); if (now - lastFollowCmd < 450) return;
  const sign = cfg.bodyFollowInv ? -1 : 1;
  const dx = lastFace.x * 28 * sign;                       // ≈ demi-champ de la caméra
  const dy = (lastFace.y || 0) * -12;
  if (Math.abs(dx) > 6) { lastFollowCmd = now; bleSend('TOURNE ' + Math.round(dx * 0.7) + ' 55'); }
  else if (body.cal && Math.abs(dy) > 4 && body.incl !== null) { lastFollowCmd = now; bleSend('INCL ' + Math.round(clamp(body.incl + dy * 0.6, -35, 4)) + ' 45'); }
}
// Danse sur la musique : un petit coup à chaque battement
function bodyBeat(side, beats) {
  if (!bodyOn() || !cfg.bodyAuto) return;
  bleSend(beats % 8 < 6 ? 'TOURNE ' + side * 12 + ' 90' : 'INCL ' + (side > 0 ? 0 : -10) + ' 90');
}

// ---- Émotions : petits gestes et lumières ----
let bodyEmoAt = 0, lastLed = '', lastFx = '', lastAmb = '';
const EMO_GESTE = { rire: 'rire', colere: 'colere', triste: 'boude', surpris: 'reveil', content: 'oui' };
const EMO_RGB = { amoureux: [255, 70, 150], colere: [255, 20, 0], triste: [80, 140, 255], surpris: [255, 255, 255], fatigue: [120, 90, 40] };
const EMO_AMB = { colere: [255, 0], triste: [0, 200], amoureux: [200, 120], fatigue: [40, 0] };
function bodyEmotion(name) {
  if (!bodyOn()) return;
  if (cfg.bodyAuto && EMO_GESTE[name] && !following && Date.now() - bodyEmoAt > 8000) { bodyEmoAt = Date.now(); bleSend('GESTE ' + EMO_GESTE[name]); }
  bodyLights();
}
function bodyLights(force) {
  if (!bodyOn() || !cfg.bodyLeds) return;
  if (!force && performance.now() < runeLedUntil) return;
  const hex = themeColor().replace('#', ''), th = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
  const emo = performance.now() < eye.emoUntil ? eye.emo : '';
  const rgb = EMO_RGB[emo] || th;
  const fx = (!awake || mode === 'off') ? 'braise' : (mode === 'think' || mode === 'connecting') ? 'respire' : 'fixe';
  const amb = !awake || mode === 'off' ? [0, 0] : EMO_AMB[emo] || [120, 40];
  const led = 'LED ' + rgb.join(' '), ab = 'AMB ' + amb.join(' ');
  if (force || led !== lastLed) { lastLed = led; bleSend(led); }
  if (force || fx !== lastFx) { lastFx = fx; bleSend('LEDFX ' + fx); }
  if (force || ab !== lastAmb) { lastAmb = ab; bleSend(ab); }
}
setInterval(() => bodyLights(), 700);

// ---- Mise à jour du corps par Wi-Fi ----
// Le site publie flash/ota.json (version, empreinte MD5) à chaque nouvelle version compilée par GitHub.
const verNum = (v) => String(v || '0').split('.').map(n => parseInt(n) || 0).reduce((a, n) => a * 1000 + n, 0);
async function checkBodyUpdate() {
  try { const r = await fetch('/flash/ota.json?t=' + Date.now(), { cache: 'no-store' }); if (r.ok) body.ota = await r.json(); } catch {}
  paintBody();
}
const bodyUpdateReady = () => !!(body.ota && body.ver && body.ver !== 'virtuel' && verNum(body.ota.version) > verNum(body.ver));
async function bodyUpdate() {
  if (!(cfg.bodyWifi && cfg.bodyWifi.ssid)) { body.maj = 'echec entre d’abord le Wi-Fi'; paintBody(); return; }
  body.maj = 'verif'; paintBody();
  await checkBodyUpdate();
  if (!body.ota) { body.maj = 'echec pas de version en ligne'; paintBody(); return; }
  if (!bodyUpdateReady()) { body.maj = 'deja'; paintBody(); return; }
  body.maj = 'demande'; paintBody();
  const url = /belzebuth\.vercel\.app|louis-robot\.vercel\.app/.test(location.host) ? ` ${location.origin}/flash/${body.ota.fichier}` : '';
  bleSend(`MAJ ${body.ota.md5}${url}`);
}
function bodyWifiSend() {
  const ssid = $('bWifiNom').value.trim(), pass = $('bWifiMdp').value;
  if (!ssid) return;
  cfg.bodyWifi = { ssid, pass }; saveCfg();                 // reste sur le téléphone (jamais dans le code)
  body.wifi = 'envoi'; paintBody();
  bleSend(`WIFI ${hexOf(ssid)} ${hexOf(pass)}`);
}
const MAJ_TXT = (m) => !m ? '' : m === 'verif' ? 'vérification…' : m === 'deja' ? `déjà à jour (${body.ver || '–'}) ✓` : m === 'demande' ? 'demande envoyée…' : m === 'wifi' ? 'connexion au Wi-Fi…' : m === 'telechargement' ? 'téléchargement…' : /^\d+%$/.test(m) ? 'téléchargement ' + m : m === 'ok' ? 'installé, il redémarre…' : m === 'fini' ? 'à jour ✓' : /^echec/.test(m) ? 'échec : ' + m.replace(/^echec ?/, '') : m;
const WIFI_TXT = (m) => !m ? '' : m === 'envoi' ? 'envoi…' : m === 'essai' ? 'essai en cours…' : /^connecte/.test(m) ? 'il se connecte ✓' : /^enregistre/.test(m) ? 'enregistré dans le corps ✓' : /^echec/.test(m) ? 'échec : ' + m.replace(/^echec ?/, '') : m === 'efface' ? 'effacé' : m === 'aucun' ? 'aucun Wi-Fi dans le corps' : m;

// ---- Page Corps des réglages ----
const RUNES = ['ᛏ', 'ᛋ', 'ᛉ', 'ᚠ', 'ᛇ'], RUNE_NAMES = ['Flèche', 'Éclair', 'Fourche', 'F', 'Double crochet'];
function paintBody() {
  if (!$('bBat')) return;
  const on = bodyOn(), c = body.cfg;
  $('bodyPanel').classList.toggle('off', !on);
  $('bBat').textContent = !on ? '–' : body.pct >= 0 ? `${body.pct} % · ${body.bat.toFixed(2)} V${body.chg ? ' ⚡' : ''}` : 'non mesurée';
  $('bTel').textContent = !on ? '–' : body.tel ? 'posé sur le sceau' : 'pas posé';
  $('bPan').textContent = !on ? '–' : body.pan === null ? 'repère pas encore trouvé' : `${Math.round(body.pan)}°` + (body.zero === 2 ? ' (de mémoire)' : '');
  $('bIncl').textContent = !on ? '–' : body.incl === null ? 'pas étalonnée' : `${body.incl.toFixed(1)}°`;
  if ($('bPadInfo')) $('bPadInfo').textContent = !on ? '–' : `${body.pct >= 0 ? body.bat.toFixed(2) + ' V' + (body.chg ? ' ⚡' : '') : '–'} · rot ${body.pan === null ? '?' : Math.round(body.pan) + '°'} · incl ${body.incl === null ? '?' : body.incl.toFixed(0) + '°'} · tél ${body.tel ? 'oui' : 'non'}`;
  $('bVer').textContent = !on ? '–' : (body.ver || c.v || '…') + (bodyUpdateReady() ? ` → ${body.ota.version} disponible` : body.ota && body.ver ? ' (à jour)' : '');
  [...document.querySelectorAll('#bZones i')].forEach((el, i) => el.classList.toggle('on', body.z[i] === '1'));
  document.querySelectorAll('[data-bcfg]').forEach(el => { if (c[el.dataset.bcfg] !== undefined) el.checked = +c[el.dataset.bcfg] === 1; });
  if ($('bPanVit') && document.activeElement !== $('bPanVit')) { const v = +(c.panVit || 70); $('bPanVit').value = v; $('bPanVitV').textContent = v + ' %'; }
  if ($('bInclVit') && document.activeElement !== $('bInclVit')) { const v = +(c.inclVit || 100); $('bInclVit').value = v; $('bInclVitV').textContent = v + ' %'; }
  if (c.lum !== undefined && document.activeElement !== $('bLum')) $('bLum').value = c.lum;
  if (c.seuil !== undefined && document.activeElement !== $('bSeuil')) $('bSeuil').value = 44 - c.seuil;   // curseur : à droite = plus sensible
  if ($('bTouchCalState')) $('bTouchCalState').textContent = body.touchCal ? 'recalibrées ✓' : 'ne rien toucher';
  const zBox = $('bSeuilZBox');
  if (zBox) {
    if (!zBox.dataset.ready) {
      zBox.dataset.ready = '1';
      zBox.innerHTML = [1, 2, 3, 4, 5].map(n =>
        `<div class="sx-row"><span class="sx-lbl" style="min-width:118px">${RUNES[n - 1]} ${RUNE_NAMES[n - 1]}</span><input type="range" id="bSeuil${n}" min="0" max="37" step="1"><span class="sx-val" id="bSeuil${n}V" style="min-width:52px;text-align:right">auto</span></div>`
      ).join('') + `<button class="sx-row sx-link" id="bSeuilReset">Tout remettre en auto</button>`;
      for (const n of [1, 2, 3, 4, 5]) {
        const el = $('bSeuil' + n);
        const sendZ = debounce(() => {
          const sv = +el.value;
          bleSend(`CFG seuil${n} ${sv > 0 ? 41 - sv : 0}`);
        });
        el.oninput = () => {
          const sv = +el.value;
          $('bSeuil' + n + 'V').textContent = sv > 0 ? `${41 - sv} %` : 'auto';
          sendZ();
        };
      }
      $('bSeuilReset').onclick = () => { for (const n of [1, 2, 3, 4, 5]) bleSend(`CFG seuil${n} 0`); };
    }
    let customCnt = 0;
    for (const n of [1, 2, 3, 4, 5]) {
      const v = +(c['seuil' + n] || 0);
      if (v > 0) customCnt++;
      const el = $('bSeuil' + n);
      if (el && document.activeElement !== el) {
        el.value = v > 0 ? Math.max(1, Math.min(37, 41 - v)) : 0;
        $('bSeuil' + n + 'V').textContent = v > 0 ? `${v} %` : 'auto';
      }
    }
    if ($('bSeuilZSum')) $('bSeuilZSum').textContent = customCnt ? `${customCnt} réglée${customCnt > 1 ? 's' : ''}` : 'auto';
  }
  $('bFollow').checked = !!cfg.bodyFollow; $('bFollowInv').checked = !!cfg.bodyFollowInv; $('cfgBodySim').checked = !!cfg.bodySim; $('cfgBodyAuto').checked = !!cfg.bodyAuto; $('cfgBodyLeds').checked = !!cfg.bodyLeds;
  for (const k of ['btnVrai', 'btnFaux']) if (document.activeElement !== $(k) || +$(k).value !== cfg[k]) $(k).value = cfg[k];
  if ($('bLockIncl')) $('bLockIncl').checked = !!cfg.bodyLockIncl;
  document.querySelectorAll('[data-pad="h"],[data-pad="b"]').forEach(el => { el.disabled = !!cfg.bodyLockIncl; el.style.opacity = cfg.bodyLockIncl ? '0.3' : ''; });
  if ($('bZoneInv')) $('bZoneInv').checked = +(c.zonePas ?? 72) < 0;
  if ($('bZone1Val') && document.activeElement !== $('bZone1Set')) $('bZone1Val').textContent = c.zone1 !== undefined ? `${c.zone1}°` : '';
  $('bleBtn').firstChild.textContent = bleChar ? 'Déconnecter le corps' : 'Connecter le corps';
  $('bZeroState').textContent = body.zeroMsg ? ({ recherche: 'recherche…', echec: 'pas trouvé : vérifie la fourche' }[body.zeroMsg] || (/^ok/.test(body.zeroMsg) ? 'trouvé ✓' : body.zeroMsg)) : '';
  $('bCalState').textContent = body.calMsg ? body.calMsg.replace(/^bas ok.*/, 'bas noté ✓ — monte-le droit').replace(/^droit ok.*/, 'étalonnée ✓').replace(/^face ok.*/, 'face notée ✓').replace(/^touch ok.*/, 'zones tactiles recalibrées ✓').replace(/^erreur/, 'erreur :') : '';
  $('bCalState').parentElement.hidden = !body.calMsg;
  if (cfg.bodyWifi && document.activeElement !== $('bWifiNom') && !$('bWifiNom').value) $('bWifiNom').value = cfg.bodyWifi.ssid || '';
  $('bWifiState').textContent = WIFI_TXT(body.wifi);
  $('bMajState').textContent = MAJ_TXT(body.maj) || (bodyUpdateReady() ? `version ${body.ota.version} prête à installer` : body.ota ? `dernière version : ${body.ota.version}` : '');
  $('bMajBtn').classList.toggle('hot', bodyUpdateReady());
}
const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
document.querySelectorAll('[data-bcfg]').forEach(el => el.onchange = () => bleSend(`CFG ${el.dataset.bcfg} ${el.checked ? 1 : 0}`));
$('bLum').oninput = debounce(() => bleSend('CFG lum ' + $('bLum').value));
$('bPanVit').oninput = (() => { const send = debounce(() => bleSend('CFG panVit ' + $('bPanVit').value)); return () => { const v = +$('bPanVit').value; body.cfg.panVit = v; $('bPanVitV').textContent = v + ' %'; send(); }; })();
$('bInclVit').oninput = (() => { const send = debounce(() => bleSend('CFG inclVit ' + $('bInclVit').value)); return () => { const v = +$('bInclVit').value; body.cfg.inclVit = v; $('bInclVitV').textContent = v + ' %'; send(); }; })();
$('bSeuil').oninput = debounce(() => bleSend('CFG seuil ' + (44 - $('bSeuil').value)));
$('cfgBodySim').onchange = () => { cfg.bodySim = $('cfgBodySim').checked; saveCfg(); if (cfg.bodySim) { body.ver = 'virtuel'; bleSend('CFG?'); bodyLights(true); checkBodyUpdate(); } refreshSettings(); };
$('cfgBodyAuto').onchange = () => { cfg.bodyAuto = $('cfgBodyAuto').checked; saveCfg(); };
$('cfgBodyLeds').onchange = () => { cfg.bodyLeds = $('cfgBodyLeds').checked; saveCfg(); if (!cfg.bodyLeds) { bleSend('LEDFX braise'); bleSend('AMB 0 0'); } else bodyLights(true); };
$('bFollow').onchange = () => { cfg.bodyFollow = $('bFollow').checked; saveCfg(); };
$('bFollowInv').onchange = () => { cfg.bodyFollowInv = $('bFollowInv').checked; saveCfg(); };
$('bDiag').onchange = () => { bleSend('DIAG ' + ($('bDiag').checked ? 1 : 0)); $('bDiagOut').hidden = !$('bDiag').checked; };
document.querySelectorAll('[data-bsend]').forEach(b => b.onclick = () => { buzz(10); bleSend(b.dataset.bsend); });
// boutons des jeux (Vrai / Faux, joueur 1 / joueur 2) : si on choisit deux fois la même pierre, on les échange
for (const [k, autre] of [['btnVrai', 'btnFaux'], ['btnFaux', 'btnVrai']]) $(k).onchange = () => {
  const z = +$(k).value; if (z === cfg[autre]) cfg[autre] = cfg[k];
  cfg[k] = z; saveCfg(); paintBody(); bleSend(`ZL ${z} 4`);
};
$('bZone1Set').onclick = () => {
  buzz(10);
  if (body.pan === null) { $('bZone1Val').textContent = 'cherche le zéro d’abord'; return; }
  const a = Math.round(body.pan);
  body.cfg.zone1 = a;
  bleSend('CFG zone1 ' + a);
  $('bZone1Val').textContent = a + '° ✓';
};
$('bZoneInv').onchange = () => {
  const pas = $('bZoneInv').checked ? -72 : 72;
  body.cfg.zonePas = pas;
  bleSend('CFG zonePas ' + pas);
};
$('bLockIncl').onchange = () => {
  cfg.bodyLockIncl = $('bLockIncl').checked;
  saveCfg();
  if (cfg.bodyLockIncl) { bleSend('ST'); bleSend('CFG inclK 0'); }
  paintBody();
};
$('bWifiSend').onclick = bodyWifiSend;
$('bWifiTest').onclick = () => { body.wifi = 'essai'; paintBody(); bleSend('WIFI TEST'); };
$('bMajBtn').onclick = bodyUpdate;
// Croix de commande : on garde le doigt appuyé. Sans étalonnage, les moteurs tournent « en direct » (MP / MI).
let padTimer = null;
const PAD = { g: ['MP', 1], d: ['MP', -1], h: ['MI', 1], b: ['MI', -1] };
document.querySelectorAll('[data-pad]').forEach(btn => {
  const go = () => { const p = PAD[btn.dataset.pad]; if (!p) { bleSend('ST'); return; } const pwr = p[0] === 'MP' ? +(body.cfg.panVit || 55) : +(body.cfg.inclVit || 100); bleSend(`${p[0]} ${p[1] * pwr} 350`); };
  btn.onpointerdown = (e) => { e.preventDefault(); btn.classList.add('on'); go(); clearInterval(padTimer); if (btn.dataset.pad !== 'st') padTimer = setInterval(go, 250); };
  const end = () => { if (!btn.classList.contains('on')) return; btn.classList.remove('on'); clearInterval(padTimer); if (btn.dataset.pad !== 'st') bleSend('ST'); };
  btn.onpointerup = end; btn.onpointerleave = end; btn.onpointercancel = end;
});

// ---------- js/13-reglages-ecran.js ----------
// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Réglages (façon iOS / Android) ============
const dlg = $('settings');
const SUBPAGES = ['cerveau', 'depenses', 'belze', 'comportement', 'moi', 'maison', 'corps', 'aide', 'vision', 'conditions'];
const THEME_NAMES = { ambre: 'Ambre', cyan: 'Cyan', menthe: 'Menthe', lilas: 'Lilas', corail: 'Corail', blanc: 'Blanc lunaire' };
let curPage = '';
// ---- Comment interagir : une case par thème ----
const HELP_ICONS = {
  'Lui parler': '<path d="M4 5h16v11H9l-5 4z"/>', 'Jouer': '<rect x="3" y="7" width="18" height="11" rx="4"/><path d="M8 11v3M6.5 12.5h3M15 12h.01M17 14h.01"/>',
  'Au quotidien': '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', 'Le toucher': '<path d="M9 11V5a1.5 1.5 0 0 1 3 0v5M12 10V4a1.5 1.5 0 0 1 3 0v6M15 9a1.5 1.5 0 0 1 3 0v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-3l-2.5-4a1.5 1.5 0 0 1 2.5-1.5L9 14"/>',
  'gestes': '<path d="M7 11V7a1.5 1.5 0 0 1 3 0v3M10 10V5.5a1.5 1.5 0 0 1 3 0V10M13 10V6.5a1.5 1.5 0 0 1 3 0V12M16 12v-1.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-3l-2-3.5a1.5 1.5 0 0 1 2.5-1.6L7 14"/>',
  'caméra': '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', 'corps': '<rect x="3" y="13" width="18" height="6" rx="3"/><circle cx="7" cy="16" r="1"/><circle cx="17" cy="16" r="1"/><path d="M9 13V8h6v5"/>',
  'téléphone': '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>', 'tout seul': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 'œil': '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><path d="M12 7.5c-1.3 3-1.3 6 0 9 1.3-3 1.3-6 0-9z"/>', 'test': '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/><path d="M7.5 15h9"/>'
};
function helpTheme(name) {
  const wrap = $('pg-aide').querySelector('.sx-wrap');
  if (!wrap.dataset.ready) {
    wrap.dataset.ready = 1;
    const secs = [];
    [...wrap.querySelectorAll(':scope > .sx-gh')].forEach(h => { const g = h.nextElementSibling; const box = document.createElement('div'); box.className = 'hsec'; box.dataset.t = h.textContent; h.before(box); box.append(h, g); secs.push(box); });
    const grid = document.createElement('div'); grid.className = 'htiles';
    for (const b of secs) {
      const t = b.dataset.t, short = ({ 'Ce qu’il remarque avec la caméra': 'Ce qu’il voit', 'Ce qu’il fait tout seul': 'Tout seul', 'Ce que dit son œil': 'Son œil', 'Les gestes de la main (devant la caméra)': 'Gestes de la main', })[t] || t.replace(/\s*\(.*\)/, ''), ic = Object.keys(HELP_ICONS).find(k => t.includes(k));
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
  if (curPage === 'cerveau' && Date.now() - models.t > 7 * 864e5 && (cfg.keyFree || cfg.apiKey || cfg.groqKey || cfg.openrouterKey)) fetchModels();
  refreshSettings();
}
function saveCfg(fromFile) { store.set('belze.cfg', cfg); if (!fromFile) { try { if (memFile) scheduleMemFile(); } catch {} } }
function radioList(el, opts, value, onPick) {
  el.innerHTML = '';
  for (const [v, name, desc] of opts) {
    const b = document.createElement('button'); b.className = 'sx-row' + (v === value ? ' sel' : '');
    b.innerHTML = `<span class="sx-lbl">${name}<br><span class="hint">${desc}</span></span><span class="sx-check">✓</span>`;
    b.onclick = () => onPick(v); el.appendChild(b);
  }
}
function keyPlaceholder(id, k, what) { $(id).value = ''; $(id).placeholder = cfg[k] ? `${what} enregistré${what.endsWith('e') ? 'e' : ''} ✓ · colle pour remplacer` : `Colle ${what.startsWith('j') ? 'ton' : 'ta'} ${what} ici`; }
// ---- Mise à jour : le code se recharge depuis le site ; dans l'appli, nouvelle APK si GitHub en a publié une ----
let apkSt = null;
const paintUpd = () => { $('vUpd').textContent = !NATIVE ? 'recharger' : !apkSt ? (appVer ? `appli n° ${appVer}` : '') : apkSt.nouvelle ? `n° ${apkSt.last.build} disponible` : `appli n° ${apkSt.cur} · à jour`; };
let appVer = 0; if (NATIVE) appInfo().then(i => { appVer = i ? +i.build || 0 : 0; paintUpd(); });
// le code de Belzé a-t-il changé depuis l'ouverture ? (empreinte du fichier app.js donnée par le site, sans le télécharger)
const codeStamp = async () => { try { const r = await fetch('app.js', { method: 'HEAD', cache: 'no-store' }); return r.ok ? (r.headers.get('etag') || r.headers.get('last-modified') || '') : ''; } catch { return ''; } };
let codeAtStart = ''; codeStamp().then(v => codeAtStart = v);
$('updBtn').onclick = async () => {
  $('vUpd').textContent = 'vérification';
  if (NATIVE) { apkSt = await apkStatus(); paintUpd(); }
  if (apkSt && apkSt.nouvelle) {
    if (confirm(`Nouvelle version de l’appli (n° ${apkSt.last.build}). La télécharger ? Touche ensuite le fichier pour l’installer par-dessus : tes réglages et souvenirs restent.`)) location.href = apkSt.last.url;
    return;
  }
  const now = await codeStamp();
  if (now && codeAtStart && now !== codeAtStart) { $('vUpd').textContent = 'nouveau code, rechargement'; setTimeout(reloadLatest, 1200); return; }
  $('vUpd').textContent = 'tout est à jour ✓'; buzz(15);
  setTimeout(paintUpd, 4000);
};
$('apkRow').hidden = NATIVE || !/Android/i.test(navigator.userAgent);
$('apkRow').onclick = async () => {
  try { const a = await latestApk(); if (a) { location.href = a.url; return; } } catch {}
  location.href = `https://github.com/${APK_REPO}/releases`;
};
function refreshSettings() {
  paintUpd();
  if ($('wiz').classList.contains('on')) { wzShow(wzStep); }
  const brain = cfg.keyFree ? 'gratuit ✓' : cfg.groqKey ? 'Groq ✓' : cfg.openrouterKey ? 'OpenRouter ✓' : customAiReady() ? 'Perso ✓' : cfg.apiKey ? 'payant' : 'à configurer';
  const m = today().slice(0, 7), mcost = Object.entries(spend).filter(([k]) => k.startsWith(m)).reduce((a, [, x]) => a + x.cost, 0);
  $('vCerveau').textContent = brain + (cfg.eco ? ' · éco' : ' · direct'); $('vDepenses').textContent = usd(mcost) + ' ce mois';
  $('vBelze').innerHTML = `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${themeColor()};vertical-align:-1px"></span> ${cfg.sex === 'femme' ? 'femme' : 'homme'}`;
  $('cfgMorning').checked = cfg.morning !== false;
  radioList($('earList'), [['navigateur', 'Navigateur', 'gratuit, immédiat'], ['whisper', 'Whisper', cfg.groqKey ? 'plus fiable, avec la clé Groq' : 'il faut d’abord une clé Groq']], cfg.ear || 'navigateur', (v) => { cfg.ear = v; saveCfg(); refreshSettings(); });
  radioList($('customAiList'), [['off', 'Désactivé', ''], ['priorite', 'En premier', 'repli automatique sur Gemini/Groq si éteint'], ['secours', 'En secours', 'quand les clés gratuites ne répondent plus']], cfg.customAiMode || 'off', (v) => { cfg.customAiMode = v; saveCfg(); refreshSettings(); });
  $('customAiBox').hidden = (cfg.customAiMode || 'off') === 'off';
  if (document.activeElement !== $('cfgCustomUrl')) $('cfgCustomUrl').value = cfg.customAiUrl || '';
  if (document.activeElement !== $('cfgCustomModel')) $('cfgCustomModel').value = cfg.customAiModel || '';
  radioList($('llmList'), [['off', 'Désactivé', ''], ['secours', 'En secours', 'quand Internet ou les clés ne répondent pas'], ['priorite', 'En premier', 'gratuit et privé, mais moins malin']], cfg.llm || 'off', (v) => { cfg.llm = v; saveCfg(); refreshSettings(); });
  radioList($('llmSizeList'), [['leger', 'Léger', LOCAL_MODELS.leger[1]], ['moyen', 'Moyen', LOCAL_MODELS.moyen[1] + ', plus malin']], cfg.llmSize || 'leger', (v) => { if (v !== cfg.llmSize) { cfg.llmSize = v; store.set('belze.llmReady', false); llm.engine = null; llm.loading = null; } saveCfg(); refreshSettings(); });
  $('llmSizeList').hidden = $('llmGet').parentElement.hidden = (cfg.llm || 'off') === 'off';
  $('llmState').textContent = !navigator.gpu ? 'non compatible' : llm.engine ? 'prêt ✓' : llm.loading ? llm.pct + ' %' : llm.err ? 'échec' : store.get('belze.llmReady', false) ? 'téléchargé ✓' : '';
  $('vComportement').textContent = `${cfg.wake ? 'réveil ✓ · ' : ''}${cfg.wakeBg && NATIVE ? 'veille ✓ · ' : ''}${cfg.idleSec} s`;
  $('vMoi').textContent = (memory.length ? `${memory.length} souvenir${memory.length > 1 ? 's' : ''}` : '') + (memFileState === 'ok' ? ' · fichier ✓' : '');
  $('vMaison').textContent = haReady() ? 'branchée' : 'à configurer'; $('vCorps').textContent = (bleChar ? 'connecté' + (body.pct >= 0 ? ` · ${body.pct} %` : '') : cfg.bodySim ? 'virtuel' : 'non connecté') + (bodyUpdateReady() ? ' · mise à jour' : ''); paintBody();
  $('heroState').textContent = `${cfg.eco ? 'Mode éco' : 'Mode direct'} · ${cfg.sex === 'femme' ? 'voix de femme' : 'voix d’homme'}`;
  $('welcome').classList.toggle('on', !hasBrain());
  keyPlaceholder('cfgKeyFree', 'keyFree', 'clé'); keyPlaceholder('cfgGroq', 'groqKey', 'clé'); keyPlaceholder('cfgOpenrouter', 'openrouterKey', 'clé'); keyPlaceholder('cfgKey', 'apiKey', 'clé'); keyPlaceholder('cfgCustomKey', 'customAiKey', 'clé facultative'); keyPlaceholder('cfgHaToken', 'haToken', 'jeton');
  if (document.activeElement !== $('cfgBudget')) $('cfgBudget').value = cfg.budget;
  radioList($('pauseList'), [['rapide', 'Rapide', 'répond dès une courte pause'], ['normal', 'Normal', 'attend un peu plus d’une seconde'], ['patient', 'Patient', 'attend plus de 2 secondes : pour réfléchir en parlant']], cfg.pause, (v) => { cfg.pause = v; saveCfg(); refreshSettings(); });
  paintVoices();
  $('cfgCamera').checked = cfg.camera !== false; for (const id in SWITCHES) if (/^cfgSee/.test(id)) { $(id).checked = !!cfg[SWITCHES[id]]; $(id).disabled = cfg.camera === false; }
  radioList($('seeAIList'), [['5', 'Toutes les 5 minutes', 'très bavard'], ['10', 'Toutes les 10 minutes', 'conseillé'], ['20', 'Toutes les 20 minutes', 'discret'], ['30', 'Toutes les 30 minutes', 'très discret']], String(cfg.seeAIMin || 10), (v) => { cfg.seeAIMin = +v; saveCfg(); refreshSettings(); });
  $('seeAIList').hidden = !cfg.seeAI || cfg.camera === false;
  $('vVision').textContent = cfg.camera === false ? 'caméra coupée' : (['seeExpr', 'seeGest', 'seeVisit', 'seeMove', 'seeLight', 'seeObj'].filter(k => cfg[k]).length + ' / 6' + (cfg.seeAI ? ' · IA' : ''));
  $('cfgClock').checked = cfg.clock; $('cfgMirror').checked = cfg.mirror;
  $('cfgWake').checked = cfg.wake; $('cfgHalf').checked = cfg.half; $('cfgSubs').checked = cfg.subs; $('cfgDirect').checked = !cfg.eco;
  {
    const wb = $('cfgWakeBg'), wh = $('wakeBgHint'), has = !!(NATIVE && plug('Reveil'));
    wb.disabled = !has;
    wb.checked = has && !!cfg.wakeBg;
    if (!NATIVE) wh.textContent = 'disponible dans l’application Android';
    else if (!has) wh.textContent = 'mets d’abord l’appli à jour (Réglages › Mettre à jour)';
    else wh.textContent = 'écoute « Belzé » même écran éteint (notification discrète)';
  }
  $('cfgIdle').value = cfg.idleSec; $('idleOut').textContent = cfg.idleSec + ' s';
  { const sel = $('cfgModel'); if (![...sel.options].some(o => o.value === cfg.model)) sel.add(new Option(cfg.model, cfg.model)); sel.value = cfg.model; }
  if (document.activeElement !== $('cfgHaUrl')) $('cfgHaUrl').value = cfg.haUrl;
  for (const [id, table, names, key] of [['irisList', IRIS_COLORS, IRIS_NAMES, 'iris'], ['lidList', LID_COLORS, LID_NAMES, 'lid']]) swatches($(id), table, names, key);
  const tl = $('themeList'); tl.innerHTML = '';
  for (const k in THEMES) { const b = document.createElement('button'); b.style.background = THEMES[k]; b.title = THEME_NAMES[k]; b.setAttribute('aria-label', THEME_NAMES[k]); if (k === cfg.theme) b.className = 'sel'; b.onclick = () => { cfg.theme = k; saveCfg(); applyTheme(); refreshSettings(); }; tl.appendChild(b); }
  renderSpend(); renderJournal(); renderMem(); renderModels();
}
let models = store.get('belze.models', { gemini: [], groq: [], openrouter: [], t: 0 });
function priceTxt(id) { const p = PRICE[id]; return p ? ` · ${p.in} / ${p.out} $` : ''; }
function renderModels() {
  const g = $('cfgGeminiModel'), q = $('cfgGroqModel'), o = $('cfgOpenrouterModel');
  const gl = [...new Set(ECO_MODELS.concat(models.gemini || []))], ql = [...new Set(GROQ_MODELS.concat(models.groq || []))], ol = [...new Set(OPENROUTER_MODELS.concat(models.openrouter || []))];
  g.innerHTML = '<option value="">Automatique</option>' + gl.map(m => `<option value="${m}">${m.replace('gemini-', '')}${priceTxt(m)}</option>`).join('');
  q.innerHTML = '<option value="">Automatique</option>' + ql.map(m => `<option value="${m}">${m.replace(/^.*\//, '')} · gratuit</option>`).join('');
  o.innerHTML = '<option value="">Automatique</option>' + ol.map(m => `<option value="${m}">${m.replace(/^.*\//, '').replace(/:free$/, '')} · gratuit</option>`).join('');
  g.value = gl.includes(cfg.geminiModel) ? cfg.geminiModel : ''; q.value = ql.includes(cfg.groqModel) ? cfg.groqModel : ''; o.value = ol.includes(cfg.openrouterModel) ? cfg.openrouterModel : '';
}
async function fetchModels() {
  $('modelsState').textContent = '· chargement…'; const out = { gemini: [], groq: [], openrouter: [], t: Date.now() };
  const k = cfg.keyFree || cfg.apiKey;
  try { if (k) { const j = await (await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=' + encodeURIComponent(k))).json();
    out.gemini = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace('models/', ''))
      .filter(n => /^gemini/.test(n) && !/(tts|image|embedding|live|audio|vision|robotics|computer|exp-)/.test(n)).sort(); } } catch {}
  try { if (cfg.groqKey) { const j = await (await fetch('https://api.groq.com/openai/v1/models', { headers: { Authorization: 'Bearer ' + cfg.groqKey } })).json();
    out.groq = (j.data || []).map(m => m.id).filter(n => !/(whisper|tts|guard|playai|orpheus|prompt)/.test(n)).sort(); } } catch {}
  try { if (cfg.openrouterKey) { const j = await (await fetch('https://openrouter.ai/api/v1/models')).json();
    out.openrouter = (j.data || []).map(m => m.id).filter(id => id === 'openrouter/free' || id.endsWith(':free')).sort(); } } catch {}
  models = out; store.set('belze.models', models);
  $('modelsState').textContent = `· ${out.gemini.length + out.groq.length + out.openrouter.length} trouvés`; renderModels();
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
  const bak = store.get('belze.memory.bak', null), at = store.get('belze.memTidyAt', 0);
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
$('memUndo').onclick = () => { const b = store.get('belze.memory.bak', null); if (!b) return; memory = b.memory; store.set('belze.memory.bak', null); saveMem(); renderMem(); };
function openSettings(page) {
  if (!dlg.open) dlg.showModal();
  showPage(page || (!hasBrain() ? 'cerveau' : ''));
  setTimeout(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }, 0);
}
function closeSettings() {
  dlg.close(); setStatus(''); haCache.t = 0;
  if (mode === 'sleep') { stopWake(); startWake(); }
}
$('gear').onclick = () => openSettings('');
dlg.addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]'); if (go) return showPage(go.dataset.go);
  { const bk = e.target.closest('[data-back]'); if (bk) return showPage(bk.dataset.back || ''); }
  if (e.target.closest('[data-close]')) return closeSettings();
  const cl = e.target.closest('[data-clear]'); if (cl) { cfg[cl.dataset.clear] = ''; saveCfg(); refreshSettings(); }
});
dlg.addEventListener('cancel', (e) => { e.preventDefault(); if (curPage) showPage(''); else closeSettings(); });
// Enregistrement automatique
const SWITCHES = { cfgSeeExpr: 'seeExpr', cfgSeeGest: 'seeGest', cfgSeeVisit: 'seeVisit', cfgSeeMove: 'seeMove', cfgSeeLight: 'seeLight', cfgSeeObj: 'seeObj', cfgSeeAI: 'seeAI', cfgClock: 'clock', cfgMirror: 'mirror', cfgWake: 'wake', cfgHalf: 'half', cfgSubs: 'subs', cfgMorning: 'morning' };
for (const id in SWITCHES) $(id).onchange = () => { cfg[SWITCHES[id]] = $(id).checked; saveCfg(); refreshSettings(); if (/^cfgSee(Gest|Obj)$/.test(id)) loadExtraVision(); };
$('cfgCamera').onchange = () => { cfg.camera = $('cfgCamera').checked; saveCfg(); refreshSettings(); if (cfg.camera) { if (booted) startCamera(); } else stopCamera(); };
$('cfgWakeBg').onchange = async () => {
  const on = $('cfgWakeBg').checked;
  const r = await syncWakeBg(on);
  if (!r || !r.ok) {
    $('cfgWakeBg').checked = !on;
    cfg.wakeBg = !on;
    $('wakeBgHint').textContent = (r && r.erreur) || 'autorisation micro / notification refusée';
    return;
  }
  cfg.wakeBg = on; saveCfg(); refreshSettings();
};
$('llmGet').onclick = async () => {
  if (!navigator.gpu) { alert('Ce téléphone ou ce navigateur ne gère pas WebGPU : le cerveau local ne peut pas fonctionner ici.'); return; }
  const c = navigator.connection; if (c && c.type === 'cellular' && !confirm('Tu es en données mobiles. Télécharger ' + (LOCAL_MODELS[cfg.llmSize] || LOCAL_MODELS.leger)[1] + ' quand même ?')) return;
  try { await llmLoad(true); } catch {} refreshSettings();
};
$('cfgDirect').onchange = () => { cfg.eco = !$('cfgDirect').checked; saveCfg(); paintEco(); refreshSettings(); };
$('cfgIdle').oninput = () => { cfg.idleSec = +$('cfgIdle').value; $('idleOut').textContent = cfg.idleSec + ' s'; saveCfg(); };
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
$('cfgOpenrouterModel').onchange = () => { cfg.openrouterModel = $('cfgOpenrouterModel').value; saveCfg(); };
$('cfgCustomUrl').oninput = () => { cfg.customAiUrl = $('cfgCustomUrl').value.trim().replace(/\/+$/, ''); saveCfg(); };
$('cfgCustomModel').oninput = () => { cfg.customAiModel = $('cfgCustomModel').value.trim(); saveCfg(); };
$('customAiTest').onclick = async () => {
  const base = customChatUrl(cfg.customAiUrl).replace(/\/chat\/completions$/, '');
  if (!base) { $('customAiState').textContent = 'Entre une adresse d’abord'; return; }
  $('customAiState').textContent = 'Test…';
  try {
    const r = await fetch(base + '/models', { headers: cfg.customAiKey ? { Authorization: 'Bearer ' + cfg.customAiKey } : {}, signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json().catch(() => ({}));
    const list = (j.data || j.models || []).map(m => m.id || m.name).filter(Boolean);
    if (!cfg.customAiModel && list[0]) { cfg.customAiModel = list[0]; $('cfgCustomModel').value = list[0]; saveCfg(); }
    $('customAiState').textContent = list[0] ? `Connecté ✓ (${list[0]})` : 'Connecté ✓';
  } catch { $('customAiState').textContent = 'Injoignable (Colab éteint ?)'; }
};
$('customAiClear').onclick = () => { cfg.customAiUrl = ''; cfg.customAiKey = ''; cfg.customAiModel = ''; cfg.customAiMode = 'off'; $('customAiState').textContent = ''; saveCfg(); refreshSettings(); };
$('modelsRefresh').onclick = fetchModels;
$('haTest').onclick = async () => {
  $('haState').textContent = 'Test…';
  try { const r = await haFetch('/api/'); let m = ''; if (!r.ok) { try { m = (await r.json()).message || ''; } catch {} }
    $('haState').textContent = r.ok ? 'Connecté ✓' : (m || (r.status === 401 ? 'Jeton refusé' : 'Refusé (' + r.status + ')')); }
  catch { $('haState').textContent = 'Injoignable'; }
};
$('bleBtn').onclick = async () => { await bleConnect(); refreshSettings(); };
// ---- Voix : homme ou femme, et labo d'écoute avec l'état de chaque voix ----
const TEST_LINE = () => `Ouais, c’est moi. Encore toi ? Bon. Qu’est-ce que tu veux, que je sois ${gx('aimable', 'aimable')} en plus ? Rêve pas.`;
let playing = '';
async function previewVoice(v, tag) { // écoute d'une voix avec son effet, sans changer la voix de Belzé
  if (playing) return; playing = tag; paintVoices();
  const id = candOf(v.k).id;
  try {
    if (vstate[id]) { delete vstate[id].err; delete vstate[id].err2; }
    await ensureModel(id);
    vstate[id] = { st: 'load' }; paintVoices();
    try { await piperLoad(id); } catch (e) {
      if (!ort) { vstate[id] = { st: 'ready', err2: 'moteur de voix pas chargé, vérifie internet et retouche ▶' }; throw e; } // souci de réseau : la voix, elle, est bonne
      await forgetModel(id); vstate[id] = { st: 'none', err: 'fichier abîmé, effacé (' + shortErr(e) + ')' }; throw e; // fichier abîmé : on l'efface pour le retélécharger
    }
    vstate[id] = { st: 'ready' };
    ensurePlay(); await initDroid(); fxNow = v.fx; applyDroid();
    const was = eco.on; eco.on = true;
    try { playBuf(await piperBuf(TEST_LINE(), v)); paintVoices(); await waitSpoken(); } catch (e) { vstate[id] = { st: 'ready', err2: 'lecture impossible (' + shortErr(e) + ')' }; throw e; } finally { eco.on = was; }
  } catch (e) { logEx({ err: 'écoute de la voix : ' + e.message }); }
  finally { fxNow = ''; try { applyDroid(); } catch {} playing = ''; paintVoices(); }
}
async function testVoice() { return previewVoice(curVoice(), 'cur'); }
const stTxt = (id, tag) => { const st = vstate[id] || {}; return playing === tag ? (st.st === 'dl' ? `téléchargement ${st.pct || 0} %` : st.st === 'load' ? 'chargement' : 'écoute') : st.st === 'dl' ? `téléchargement ${st.pct || 0} %` : st.st === 'ready' ? (st.err2 ? 'prête, mais ' + st.err2 : 'prête ✓') : st.err ? `échec : ${st.err}. Retouche ▶` : 'à télécharger'; };
paintVoices = function () {
  const sl = $('sexList'); if (!sl) return;
  sl.innerHTML = '';
  for (const sex of ['homme', 'femme']) {
    const v = DEFAULT_VOICES[sex], c = candOf(v.k), tag = 'sex-' + sex;
    const row = document.createElement('div'); row.className = 'sx-row' + ((cfg.sex || 'homme') === sex ? ' sel' : '');
    row.innerHTML = `<button class="sx-pill vplay">${playing === tag ? '♪' : '▶'}</button><button class="sx-lbl vpick" style="background:none;border:0;color:inherit;font:inherit;text-align:left;flex:1;padding:0 10px">${sex === 'homme' ? 'Homme' : 'Femme'}<br><span class="hint">${stTxt(c.id, tag)}</span></button><span class="sx-check">✓</span>`;
    row.querySelector('.vplay').onclick = () => previewVoice(v, tag);
    row.querySelector('.vpick').onclick = () => { cfg.sex = sex; saveCfg(); try { applyDroid(); } catch {} preparePiper(); refreshSettings(); };
    sl.appendChild(row);
  }
  if ($('wiz').classList.contains('on')) wzSexPaint();

};
// pastilles de couleur, avec un rond « + » pour choisir n'importe quelle couleur
function swatches(el, table, names, key, onPick) {
  el.innerHTML = '';
  const set = (v) => { cfg[key] = v; saveCfg(); refreshSettings(); onPick && onPick(); };
  for (const k in table) { const b = document.createElement('button'); b.style.background = table[k]; b.title = names[k]; b.setAttribute('aria-label', names[k]); if (k === cfg[key]) b.className = 'sel'; b.onclick = () => set(k); el.appendChild(b); }
  const custom = /^#/.test(cfg[key] || ''), lb = document.createElement('label'); lb.className = 'swatch-plus' + (custom ? ' sel' : ''); lb.title = 'Couleur libre';
  lb.style.background = custom ? cfg[key] : 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)';
  lb.innerHTML = `<span>+</span><input type="color" value="${custom ? cfg[key] : '#888888'}">`;
  lb.querySelector('input').onchange = (e) => set(e.target.value);
  el.appendChild(lb);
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
  const txt = `Rapport robot (${navigator.userAgent})\nVoix ${cfg.sex || 'homme'} / ${JSON.stringify(curVoice())} · éco ${cfg.eco} · clés : gratuite ${!!cfg.keyFree}, Groq ${!!cfg.groqKey}, OpenRouter ${!!cfg.openrouterKey}, perso ${customAiReady()}, payante ${!!cfg.apiKey} · HA ${haReady()}\n` + lines.join('\n');
  try { await navigator.clipboard.writeText(txt); $('copyState').textContent = 'Copié ✓'; } catch { $('copyState').textContent = 'Copie impossible'; }
};
$('clearJournal').onclick = () => { journal = []; store.set('belze.journal', journal); renderJournal(); };
$('allExport').onclick = () => {
  const data = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('belze.')) data[k] = localStorage.getItem(k); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ belze: 1, date: new Date().toISOString(), data }, null, 1)], { type: 'application/json' }));
  a.download = `belze-sauvegarde-${today()}.json`; a.click();
};
$('allImport').onchange = async (e) => {
  try { const d = JSON.parse(await e.target.files[0].text()); if (!(d.belze || d.louis) || !d.data) throw 0;
    if (!confirm('Remplacer tout ce qui est dans ce téléphone par cette sauvegarde ?')) return;
    for (const k in d.data) if (/^(belze|louis)\./.test(k)) localStorage.setItem(k.replace(/^louis\./, 'belze.'), d.data[k]); // les sauvegardes de Louis marchent aussi
    location.reload();
  } catch { alert('Ce fichier n’est pas une sauvegarde complète de Belzé.'); } finally { e.target.value = ''; }
};
$('memExport').onclick = () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([memToMd()], { type: 'text/markdown' }));
  a.download = `belze-memoire-${today()}.md`; a.click();
};
$('memImport').onchange = async (e) => {
  try { const txt = await e.target.files[0].text();
    if (/^\s*\{/.test(txt)) { const d = JSON.parse(txt); if (Array.isArray(d.memory)) memory = d.memory.map(m => m.cat ? m : guessCat(m)); if (typeof d.fiche === 'string') cfg.fiche = d.fiche; saveMem(); saveCfg(); }
    else if (!applyMd(txt)) throw 0; else { saveMem(); }
    refreshSettings(); }
  catch { alert('Fichier invalide'); }
};


// ---------- js/14-demarrage.js ----------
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
  $('wzNext').textContent = n === 0 ? 'J’ai 18 ans ou plus, j’assume' : n === 3 ? 'Réveiller la bête' : (n === 1 && !hasBrain() ? 'Plus tard' : 'Continuer');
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
  if (wzStep === 0) { cfg.adult = true; cfg.terms = TERMS_V; saveCfg(); if (cfg.wizardDone && hasBrain()) { $('wiz').classList.remove('on'); setEmotion('malicieux', 2000); return; } }
  if (wzStep < 3) return wzShow(wzStep + 1);
  cfg.wizardDone = true; saveCfg(); $('wiz').classList.remove('on');
  if (!booted) bootBelze(true); else { setEmotion('content', 2000); say(cfg.name ? `${cfg.name}. Bon. Faudra faire avec.` : 'Bon. Tu m’as réveillé. Tu vas le regretter. Un peu.', 2400); }
};
$('wzAgain').onclick = () => { closeSettings(); openWizard(); };
$('wzTerms').onclick = () => openSettings('conditions');
if (!cfg.adult || (cfg.terms || 0) < TERMS_V || (!cfg.wizardDone && !hasBrain())) openWizard();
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
  if (NATIVE && cfg.wakeBg && plug('Reveil')) syncWakeBg(true).catch(() => {});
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
