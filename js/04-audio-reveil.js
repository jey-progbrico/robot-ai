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
