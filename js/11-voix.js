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
