// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ---- Voix FIXÉES par Jérémy le 05/12, après écoute : NE PLUS CHANGER sans sa demande explicite ----
// Homme = Pierre (modèle UPMC, locuteur « pierre ») + effet grave. Femme = Siwis + effet grave.
const VOICE_CANDS = [{ k: 'pierre', g: 'homme', id: 'fr_FR-upmc-medium', spk: 'pierre', sid: 1 }, { k: 'siwis', g: 'femme', id: 'fr_FR-siwis-medium' }];
const DEFAULT_VOICES = { homme: { k: 'pierre', fx: 'grave' }, femme: { k: 'siwis', fx: 'grave' } };
const candOf = (k) => VOICE_CANDS.find(c => c.k === k) || VOICE_CANDS[0];
// si Gilles ne veut vraiment pas se télécharger, Tom grave le remplace (jamais la voix d'Android si on peut l'éviter)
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
