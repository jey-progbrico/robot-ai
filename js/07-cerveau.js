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
