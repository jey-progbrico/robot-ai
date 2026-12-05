// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ---- Voix : une voix d'homme ou une voix de femme (Piper, dans le téléphone, gratuite) ----
// Voix qu'on peut écouter pour choisir (labo provisoire, en attendant de fixer les deux voix définitives)
const VOICE_CANDS = [
  { k: 'tom', name: 'Tom', g: 'homme', id: 'fr_FR-tom-medium' },
  { k: 'gilles', name: 'Gilles', g: 'homme', id: 'fr_FR-gilles-low' },
  { k: 'pierre', name: 'Pierre', g: 'homme', id: 'fr_FR-upmc-medium', spk: 'pierre', sid: 1 },
  { k: 'siwis', name: 'Siwis', g: 'femme', id: 'fr_FR-siwis-medium' },
  { k: 'jessica', name: 'Jessica', g: 'femme', id: 'fr_FR-upmc-medium', spk: 'jessica', sid: 0 },
  { k: 'mls', name: 'Voix au choix', g: '', id: 'fr_FR-mls-medium', multi: 125 }
];
const DEFAULT_VOICES = { homme: { k: 'tom', n: 0, fx: 'grave' }, femme: { k: 'siwis', n: 0, fx: 'aucun' } };
const candOf = (k) => VOICE_CANDS.find(c => c.k === k) || VOICE_CANDS[0];
const curVoice = () => (cfg.voices && cfg.voices[cfg.sex || 'homme']) || DEFAULT_VOICES[cfg.sex || 'homme'];
const voiceLabel = (v) => { const c = candOf(v.k); return c.multi ? `Voix n° ${v.n + 1}` : c.name; };
const liveVoice = () => cfg.sex === 'femme' ? 'Gacrux' : 'Algenib'; // timbre du mode direct (Gemini Live)
// état des modèles : prête, à télécharger, téléchargement en cours (%), chargement
const vstate = {};
let paintVoices = () => {};
async function refreshVoiceStates() {
  try { const tts = await loadPiper(), st = await tts.stored(); for (const c of VOICE_CANDS) if (!vstate[c.id] || vstate[c.id].st !== 'dl') vstate[c.id] = { st: st.includes(c.id) ? 'ready' : 'none' }; } catch {}
  paintVoices();
}
const voiceReady = (v = curVoice()) => (vstate[candOf(v.k).id] || {}).st === 'ready';
const dlRuns = {};
function ensureModel(id) { // télécharge un modèle une seule fois ; l'avancement s'affiche dans les réglages, jamais sur l'écran principal
  if ((vstate[id] || {}).st === 'ready') return Promise.resolve();
  if (dlRuns[id]) return dlRuns[id];
  vstate[id] = { st: 'dl', pct: 0 }; paintVoices();
  dlRuns[id] = (async () => {
    try { const tts = await loadPiper(); await tts.download(id, (p) => { vstate[id] = { st: 'dl', pct: Math.round(100 * p.loaded / (p.total || 1)) }; paintVoices(); }); vstate[id] = { st: 'ready' }; }
    catch (e) { vstate[id] = { st: 'none', err: 1 }; logEx({ err: 'voix : téléchargement impossible : ' + e.message }); throw e; }
    finally { delete dlRuns[id]; paintVoices(); }
  })();
  return dlRuns[id];
}
async function preparePiper() { // au démarrage : prépare la voix choisie (téléchargement silencieux si besoin)
  await refreshVoiceStates();
  const id = candOf(curVoice().k).id;
  try { await ensureModel(id); await piperLoad(id); vcfg && await phonemes('Bonjour.'); } catch {}
}
function piperSid(v) {
  const c = candOf(v.k), map = (vcfg && vcfg.speaker_id_map) || {}, n = Math.max(1, (vcfg && vcfg.num_speakers) || Object.keys(map).length || 1);
  if (c.spk) return map[c.spk] ?? c.sid;
  if (c.multi) return ((v.n || 0) % n + n) % n;
  return 0;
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
async function phonemes(text) {
  const run = async (fresh) => {
    if (!phon || fresh) { const m = await import(PHON_URL); phon = await m.createPiperPhonemize({ print: (l) => { if (phonOut) phonOut.push(l); }, printErr: () => {}, locateFile: (f) => f.endsWith('.wasm') ? PHON_BASE + '.wasm' : f.endsWith('.data') ? PHON_BASE + '.data' : f }); }
    phonOut = []; phon.callMain(['-l', vcfg.espeak.voice, '--input', JSON.stringify([{ text }]), '--espeak_data', '/espeak-ng-data']);
    const out = phonOut; phonOut = null; return out.flatMap(l => JSON.parse(l).phoneme_ids);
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
  if (Object.keys(vcfg.speaker_id_map || {}).length || (vcfg.num_speakers || 1) > 1) feeds.sid = new ort.Tensor('int64', [piperSid(v)]);
  const out = (await sess.run(feeds)).output.data; ensurePlay();
  const buf = playCtx.createBuffer(1, out.length, vcfg.audio.sample_rate); buf.copyToChannel(Float32Array.from(out), 0); return buf;
}
const waitSpoken = () => new Promise(r => { const chk = () => (eco.on && isSpeaking()) ? setTimeout(chk, 120) : r(); setTimeout(chk, 150); });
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
