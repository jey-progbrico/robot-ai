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
  if (!cfg.apiKey && !cfg.keyFree && !cfg.groqKey && !(cfg.llm !== 'off' && store.get('belze.llmReady', false))) { openSettings(); setStatus('Pas de clé, pas de cerveau : ajoute-la dans les réglages'); return; }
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
