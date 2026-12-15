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
