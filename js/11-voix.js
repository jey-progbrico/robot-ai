// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ---- Voix : Femme = Siwis grave (fixée). Homme = celle que Jérémy garde parmi 4 (cfg.maleVoice), puis fixée ----
// gilles = Gilles grave, lu avec sa propre table de sons ; gillesStd = Gilles grave lu avec la table standard (accent bizarre) ;
// tom = Tom grave ; android = la voix du téléphone (celle qui parlait quand Gilles plantait).
const VOICE_CANDS = [{ k: 'pierre', g: 'homme', id: 'fr_FR-upmc-medium', spk: 'pierre', sid: 1 }, { k: 'mls', g: 'homme', id: 'fr_FR-mls-medium', multi: 125 }, { k: 'siwis', g: 'femme', id: 'fr_FR-siwis-medium' }, { k: 'gilles', g: 'homme', id: 'fr_FR-gilles-low' }, { k: 'gillesStd', g: 'homme', id: 'fr_FR-gilles-low', ids: 'standard' }, { k: 'tom', g: 'homme', id: 'fr_FR-tom-medium' }, { k: 'android', g: 'homme', id: 'android' }];
// candidates de la voix d'homme encore possibles (celles du labo d'écoute : Pierre et les 125 « Voix au choix »), toutes en grave
function maleOpts() { return [['pierre', 'Pierre grave', ''], ['pierreTres', 'Pierre très grave', ''], ['mls', 'Voix au choix', '125 voix, flèches pour changer']]; }
const DEFAULT_VOICES = { homme: { k: 'pierre', fx: 'grave' }, femme: { k: 'siwis', fx: 'grave' } };
function keyToVoice(k) {
  if (k.startsWith('android')) return { k: 'android', uri: k.slice(8), fx: 'aucun' };
  if (k === 'tomTres') return { k: 'tom', fx: 'tresgrave' };
  if (k === 'pierreTres') return { k: 'pierre', fx: 'tresgrave' };
  if (k.startsWith('mls')) return { k: 'mls', n: +(k.split(':')[1] || 0), fx: 'grave' };
  return { k, fx: 'grave' };
}
const maleVoice = () => keyToVoice(cfg.maleVoice || 'pierre');
const candOf = (k) => VOICE_CANDS.find(c => c.k === k) || VOICE_CANDS[0];
// si Gilles ne veut vraiment pas se télécharger, Tom grave le remplace (jamais la voix d'Android si on peut l'éviter)
const curVoice = () => cfg.sex === 'femme' ? DEFAULT_VOICES.femme : maleVoice();
const liveVoice = () => cfg.sex === 'femme' ? 'Gacrux' : 'Algenib'; // timbre du mode direct (Gemini Live)
// état des modèles : prête, à télécharger, téléchargement en cours (%), chargement
const vstate = {};
let paintVoices = () => {};
// Modèles Piper : téléchargés directement (sans la bibliothèque vits-web, qui ne vérifiait ni la réponse ni l'écriture)
// et rangés dans le stockage privé du téléphone (OPFS, dossier « piper »), sous les mêmes noms qu'avant.
const PIPER_BASE = 'https://huggingface.co/diffusionstudio/piper-voices/resolve/main/';
const PIPER_PATH = { 'fr_FR-upmc-medium': 'fr/fr_FR/upmc/medium/fr_FR-upmc-medium', 'fr_FR-mls-medium': 'fr/fr_FR/mls/medium/fr_FR-mls-medium', 'fr_FR-tom-medium': 'fr/fr_FR/tom/medium/fr_FR-tom-medium', 'fr_FR-siwis-medium': 'fr/fr_FR/siwis/medium/fr_FR-siwis-medium', 'fr_FR-gilles-low': 'fr/fr_FR/gilles/low/fr_FR-gilles-low' };
async function piperDir() { return (await navigator.storage.getDirectory()).getDirectoryHandle('piper', { create: true }); }
async function modelOnPhone(id) {
  try { const d = await piperDir(), a = await (await d.getFileHandle(id + '.onnx')).getFile(), b = await (await d.getFileHandle(id + '.onnx.json')).getFile(); if (a.size < 1e6 || b.size < 100) return false; JSON.parse(await b.text()); return true; } catch { return false; }
}
async function forgetModel(id) { try { const d = await piperDir(); for (const n of [id + '.onnx', id + '.onnx.json']) await d.removeEntry(n).catch(() => {}); } catch {} if (sessId === id) { sess = null; sessId = ''; } }
async function refreshVoiceStates() {
  for (const c of VOICE_CANDS) if (c.id !== 'android' && (vstate[c.id] || {}).st !== 'dl') vstate[c.id] = { ...(vstate[c.id] || {}), st: (await modelOnPhone(c.id)) ? 'ready' : 'none' };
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
const voiceReady = (v = curVoice()) => v.k !== 'android' && (vstate[candOf(v.k).id] || {}).st === 'ready';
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
  if (curVoice().k === 'android') return;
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
    // sons → numéros avec la table PROPRE à la voix (les voix anciennes comme Gilles n'ont pas tous les sons de la table standard)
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
  await piperLoad(c.id); const ids = await phonemes(text, c.ids === 'standard'), inf = vcfg.inference;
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
function phoneSay(text, uri = (curVoice().uri || '')) { // voix du téléphone, réglages d'origine (rapide 1,05, hauteur 1,15)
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
const paintEco = () => ecoBtn.classList.toggle('on', !!cfg.eco);
paintEco();
ecoBtn.onclick = (e) => { e.stopPropagation(); cfg.eco = !cfg.eco; store.set('louis.cfg', cfg); paintEco(); buzz(15);
  say(cfg.eco ? (SR ? 'Mode éco. Radin.' : 'Mode éco impossible ici') : 'Mode direct. Ça va coûter.', 1800); };
