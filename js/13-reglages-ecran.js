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

