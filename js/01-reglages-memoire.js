// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Réglages & mémoire ============
const DEFAULTS = { apiKey: '', keyFree: '', groqKey: '', budget: 2, voice: 'Puck', model: 'gemini-3.1-flash-live-preview', fiche: '', idleSec: 12, wake: true, subs: false, half: true, mirror: false, clock: true, mouth: true,
  theme: 'ambre', city: '', eco: true, voiceEngine: 'tom', droid: 'protocolaire', eyes: 'led', geminiModel: '', groqModel: '', name: '', wizardDone: false, bodySim: false, bodyAuto: true, bodyLeds: true, bodyTurnMs: 450, camera: true, seeExpr: true, seeGest: true, seeVisit: true, seeMove: true, seeLight: true, seeObj: true, seeAI: false, seeAIMin: 10, pause: 'normal', pMetier: '', pPassions: '', pProjets: '', pTon: '', bips: true, haUrl: '', haToken: '', perso: 'taquin', bavard: 'normal', needs: 'normal', morning: true, fetes: true, kid: false, kidBed: '20:30', kidPin: '', annivs: '', ear: 'navigateur', llm: 'off', llmSize: 'leger' };
const VOICES = ['Puck','Charon','Kore','Fenrir','Aoede','Leda','Orus','Zephyr','Enceladus','Iapetus','Umbriel','Algieba','Despina','Achird','Sadachbia','Sulafat'];
const THEMES = { ambre: '#FFB547', cyan: '#4FE3FF', menthe: '#5CF2B0', lilas: '#C4A0FF', corail: '#FF8A6B', blanc: '#E8F1FF' };
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
let cfg = { ...DEFAULTS, ...store.get('louis.cfg', {}) };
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
  try { const [h] = await showOpenFilePicker({ types: fileTypes, multiple: false }); await useMemFile(h, true); } catch {}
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
  if (memFileState === 'unsupported') { html = `<div class="sx-row"><span class="sx-lbl">Dans ce navigateur seulement</span></div>`; ft = 'Ce navigateur ne permet pas d’écrire dans un fichier (c’est possible sur Android avec Chrome). Pense à télécharger une copie de temps en temps, en bas de cette page.'; }
  else if (memFileState === 'ok') { html = `<div class="sx-row"><span class="sx-lbl">louis-memoire.md</span><span class="sx-val">enregistré ✓ ${at}</span></div><button class="sx-row sx-link" data-mf="open">Utiliser un autre fichier</button>`; ft = 'Louis écrit ce fichier à chaque nouveau souvenir. Même si les données du navigateur sont effacées, il suffit de rouvrir ce fichier pour tout retrouver.'; }
  else if (memFileState === 'needperm') { html = `<button class="sx-row sx-link" data-mf="perm">Réautoriser le fichier mémoire<span class="sx-val">à faire</span></button>`; ft = 'Les souvenirs sont bien gardés dans le téléphone. Pour les recopier aussi dans le fichier, touche le bouton : Chrome demande l’accès à chaque ouverture, alors Louis ne le redemande tout seul qu’une fois par semaine.'; }
  else if (memFileState === 'error') { html = `<div class="sx-row"><span class="sx-lbl">Fichier introuvable ou illisible</span></div><button class="sx-row sx-link" data-mf="create">Créer un nouveau fichier</button><button class="sx-row sx-link" data-mf="open">Ouvrir un fichier existant</button>`; ft = 'Le fichier a peut-être été déplacé ou supprimé.'; }
  else { html = `<button class="sx-row sx-link" data-mf="create">Créer mon fichier mémoire<span class="sx-val">recommandé</span></button><button class="sx-row sx-link" data-mf="open">J’ai déjà un fichier louis-memoire.md</button>`; ft = 'Pour l’instant, la mémoire est seulement dans le navigateur : si tu effaces les données de Chrome, elle disparaît. Avec un fichier sur le téléphone (par exemple dans Documents), elle est à l’abri.'; }
  box.innerHTML = html; foot.textContent = ft;
  if (wz) { wz.innerHTML = memFileState === 'ok' ? `<div class="sx-row"><span class="sx-lbl">louis-memoire.md</span><span class="sx-val">✓</span></div>` : memFileState === 'unsupported' ? `<div class="sx-row"><span class="sx-lbl hint">Mémoire gardée dans le navigateur</span></div>` : `<button class="sx-row sx-link" data-mf="create">Créer mon fichier mémoire</button><button class="sx-row sx-link" data-mf="open">J’ai déjà un fichier</button>`; }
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
