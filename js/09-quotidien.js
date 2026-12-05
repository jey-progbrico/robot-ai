// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Vie quotidienne : caractère, besoins, fêtes, rappels, courses, radio, veilleuse, mode enfant ============
const PERSOS = { taquin: 'Curieux, chaleureux, un peu taquin.', calme: 'Calme, doux et rassurant, tu parles posément.', rigolo: 'Très drôle : tu glisses souvent une petite blague ou un jeu de mots.', serieux: 'Sérieux et précis : tu vas droit au but, sans plaisanter.', poete: 'Rêveur et poète : tu aimes les jolies images et les mots doux.', grognon: "Râleur et pince-sans-rire : tu fais le dur, tu grognes, tu te moques gentiment de la personne et tu lances des piques pleines d'humour, mais tu finis toujours par rendre service. Jamais méchant ni vulgaire : du caractère, pas de la cruauté." };
const BAVARD = { peu: 'Réponses très brèves : une phrase, sauf si on te demande des détails.', normal: '', beaucoup: 'Tu peux développer un peu et relancer avec une question.' };
let speakAnyBusy = false;
// Louis prend la parole de lui-même (pendant une conversation, en veille, ou par une bulle s'il ne peut pas parler)
async function speakAny(text) {
  if (eco.on) return gsay(text);
  if (mode === 'sleep') { if (!awake) wake(); return blurt(text); }
  say(text, 3500);
}
const kidOn = () => !!cfg.kid;
function bedtime() {
  if (!cfg.kid || !cfg.kidBed) return false;
  const [h, m] = cfg.kidBed.split(':').map(Number), d = new Date(), now = d.getHours() * 60 + d.getMinutes(), bed = h * 60 + (m || 0);
  return now >= bed || now < 6 * 60 + 30;
}
async function sha(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('louis:' + s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }

// ---- Besoins : énergie (batteries), affection (câlins), ennui (personne ne joue) ----
let needs = store.get('louis.needs', { aff: 60 }), lastPlay = Date.now(), phoneBat = null;
function love(n) { needs.aff = clamp((needs.aff || 0) + n, 0, 100); store.set('louis.needs', needs); }
const needGap = (min) => min * 60000 * (cfg.bavard === 'peu' ? 2 : cfg.bavard === 'beaucoup' ? 0.6 : 1);
const someoneHere = () => performance.now() - eye.faceSeen < 20000;
const dayTime = () => { const h = new Date().getHours(); return h >= 8 && h < 21; };
const canChat = () => mode === 'sleep' && awake && !deepSleep && !game && !veil.on && dayTime();
function needVoice(text, emo) { setEmotion(emo, 3500); if (cfg.needs === 'normal') speakAny(text); }
setInterval(() => {
  if (cfg.needs === 'off') return;
  love(-0.25);
  if (!someoneHere() || !canChat()) return;
  if (needs.aff < 22 && cooled('needAff', needGap(45))) { pTear(); needVoice(pick(['Tu me fais un petit câlin ? Glisse ton doigt sur mon écran.', 'Personne ne me caresse aujourd’hui…', 'J’ai besoin d’un câlin, moi.']), 'triste'); }
  else if (Date.now() - lastPlay > 100 * 60000 && cooled('needBore', needGap(70))) needVoice(pick(['Je m’ennuie un peu… on fait un jeu ?', 'Bâille… Tu veux jouer à pierre-feuille-ciseaux ?', 'Et si on faisait un quiz ?']), 'fatigue');
}, 60000);
if (navigator.getBattery) navigator.getBattery().then(b => {
  phoneBat = b;
  b.addEventListener('chargingchange', () => { if (cfg.needs === 'off') return; if (b.charging) { setEmotion('amoureux', 2500); pHearts(4); if (canChat() && cooled('charge', 600000) && cfg.needs === 'normal') speakAny(pick(['Miam, de l’électricité !', 'Merci, je recharge mes batteries.'])); } });
  b.addEventListener('levelchange', () => { if (cfg.needs === 'off' || b.charging) return; if (b.level <= 0.15 && cooled('batLow', 30 * 60000)) needVoice(pick(['Ma batterie est presque vide, branche-moi s’il te plaît.', 'J’ai faim… mets-moi au chargeur !']), 'fatigue'); });
}).catch(() => {});
// Ronronnement : vibration et grondement doux pendant une caresse
function purr() {
  if (navigator.vibrate) navigator.vibrate([18, 32, 18, 32, 18, 32, 18, 32, 18, 32, 18, 32, 18, 32, 18]);
  try { ensurePlay(); const t = playCtx.currentTime, o = playCtx.createOscillator(), g = playCtx.createGain(), l = playCtx.createOscillator(), lg = playCtx.createGain();
    o.type = 'sawtooth'; o.frequency.value = 55; l.frequency.value = 24; lg.gain.value = 0.05; l.connect(lg); lg.connect(g.gain); g.gain.setValueAtTime(0.05, t); g.gain.linearRampToValueAtTime(0, t + 1.3);
    const f = playCtx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180; o.connect(f); f.connect(g); g.connect(playCtx.destination); o.start(t); l.start(t); o.stop(t + 1.35); l.stop(t + 1.35); } catch {}
}

// ---- Fêtes et anniversaires ----
function annivToday() {
  const d = new Date(), out = [];
  String(cfg.annivs || '').replace(/([\p{L}][\p{L} '-]{0,30}?)\s*:?\s*(?:le\s*)?(\d{1,2})\s*[\/.-]\s*(\d{1,2})/gu, (_, n, dd, mm) => { if (+dd === d.getDate() && +mm === d.getMonth() + 1) out.push(n.trim()); });
  return out;
}
const festive = () => cfg.fetes !== false && new Date().getMonth() === 11;
function pSnow() { spawn('snow', { x: Math.random() * innerWidth, y: -10, vx: rnd(-0.3, 0.3), vy: rnd(0.6, 1.4), s: rnd(1.5, 3.5), life: rnd(6000, 9000) }); }
function pConfetti(n) { for (let i = 0; i < n; i++) spawn('confetti', { x: Math.random() * innerWidth, y: rnd(-60, -5), vx: rnd(-0.8, 0.8), vy: rnd(1.5, 3.2), s: rnd(4, 8), life: rnd(3000, 4500), c: pick(['#FF3B30', '#FFD60A', '#34C759', '#0A84FF', '#FF2D92', '#FF9500']) }); }
setInterval(() => { if (festive() && awake && mode !== 'off' && document.visibilityState === 'visible' && Math.random() < 0.6) pSnow(); }, 700);
const BDAY = [[392, 1], [392, 1], [440, 2], [392, 2], [523, 2], [494, 4], [392, 1], [392, 1], [440, 2], [392, 2], [587, 2], [523, 4]];
async function birthdaySong() { for (const [f, d] of BDAY) { gtone(f, d * 190, 0.2, 'triangle'); await sleepMs(d * 210); } }

// ---- Bonjour du matin avec conseil météo ----
let morningDay = store.get('louis.morning', '');
async function morningAdvice() {
  if (!cfg.city) return '';
  try {
    const geo = await geoOf(cfg.city.trim()); if (!geo) return '';
    const m = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${geo.lat}&longitude=${geo.lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&forecast_days=1&timezone=auto`)).json();
    const tmin = Math.round(m.daily.temperature_2m_min[0]), tmax = Math.round(m.daily.temperature_2m_max[0]), rain = m.daily.precipitation_probability_max[0] || 0, code = m.daily.weather_code[0];
    const tips = [];
    if (code >= 71 && code <= 77) tips.push('il va neiger, couvre-toi bien');
    else if (rain >= 50) tips.push('prends ton parapluie');
    if (tmin <= 3) tips.push('mets ton bonnet et tes gants');
    else if (tmin <= 8) tips.push('prends une veste chaude');
    if (tmax >= 28) tips.push('pense à boire de l’eau');
    return `Aujourd’hui, de ${tmin} à ${tmax} degrés${tips.length ? ' : ' + tips.join(', et ') : ''}.`;
  } catch { return ''; }
}
setInterval(async () => {
  const d = new Date(), key = d.toDateString();
  if (morningDay === key || !someoneHere() || !awake || mode !== 'sleep' || deepSleep || veil.on) return;
  const h = d.getHours(); if (h < 6 || h >= 12) return;
  morningDay = key; store.set('louis.morning', key);
  const bd = annivToday();
  if (bd.length) { setEmotion('rire', 4000); pConfetti(40); eye.hop = performance.now(); await speakAny(`Joyeux anniversaire ${bd.join(' et ')} !`); birthdaySong(); return; }
  if (d.getMonth() === 0 && d.getDate() === 1) { pConfetti(40); setEmotion('rire', 3000); await speakAny('Bonne année ! Je te souhaite plein de belles choses.'); return; }
  if (cfg.morning === false) return;
  setEmotion('content', 2500); eye.hop = performance.now();
  const adv = await morningAdvice();
  const hello = d.getMonth() === 11 && d.getDate() === 25 ? 'Joyeux Noël' : d.getMonth() === 11 && d.getDate() === 24 ? 'Bonjour ! C’est le réveillon ce soir' : 'Bonjour';
  speakAny(`${hello}${cfg.name ? ' ' + cfg.name : ''} ! ${adv}`.trim());
}, 5000);

// ---- Veilleuse et gardien de nuit ----
const veil = { on: false, el: null, bright: 0 };
function veilleuse(on) {
  veil.on = on;
  if (!veil.el) { veil.el = document.createElement('div'); veil.el.id = 'veil'; document.body.appendChild(veil.el); veil.el.onclick = () => veilleuse(false); }
  veil.el.classList.toggle('on', on);
  if (on) { setEmotion('fatigue', 2000); wantSleep = true; } else { veil.el.classList.remove('vif'); setEmotion('content', 1500); }
}
setInterval(() => {
  if (!veil.on || !veil.el) return;
  if (motionNow > 25) { veil.bright = Date.now() + 20000; veil.el.classList.add('vif'); }
  else if (Date.now() > veil.bright) veil.el.classList.remove('vif');
}, 500);

// ---- Rappels ----
let reminders = store.get('louis.reminders', []);
function saveRem() { store.set('louis.reminders', reminders); }
function parseWhen(t) {
  let m = t.match(/\bdans (\d+|une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|quinze|vingt|trente|quarante|cinquante) ?(secondes?|sec|minutes?|min|heures?|h)\b( et demie?)?/);
  if (m) { const v = parseNum(m[1]) || 1, u = /^s/.test(m[2]) ? 1000 : /^h/.test(m[2]) ? 3600000 : 60000; return { at: Date.now() + v * u + (m[3] ? u / 2 : 0), txt: m[0] }; }
  m = t.match(/\b(?:a|vers) (\d{1,2}|midi|minuit) ?(?:h|heures?|:)? ?(\d{1,2}|et demie?|et quart|moins le quart)?\b/);
  if (m) {
    let h = m[1] === 'midi' ? 12 : m[1] === 'minuit' ? 0 : +m[1], mn = 0;
    if (m[2]) mn = /demi/.test(m[2]) ? 30 : /et quart/.test(m[2]) ? 15 : /moins/.test(m[2]) ? -15 : +m[2];
    if (h < 12 && /\b(soir|apres.midi|aprem)\b/.test(t)) h += 12;
    const d = new Date(); d.setHours(h, mn, 0, 0);
    if (/\bdemain\b/.test(t) || d.getTime() < Date.now() - 30000) d.setDate(d.getDate() + 1);
    return { at: d.getTime(), txt: m[0] };
  }
  return null;
}
const fmtAt = (at) => { const mn = Math.round((at - Date.now()) / 60000); if (mn >= 1 && mn < 60) return `dans ${mn} minute${mn > 1 ? 's' : ''}`; const d = new Date(at), same = d.toDateString() === new Date().toDateString(); return (same ? '' : 'demain ') + `à ${d.getHours()} heures${d.getMinutes() ? ' ' + d.getMinutes() : ''}`; };
setInterval(() => {
  const due = reminders.filter(r => r.at <= Date.now()); if (!due.length) return;
  reminders = reminders.filter(r => r.at > Date.now()); saveRem();
  for (const r of due) {
    beep(); setEmotion('surpris', 3000); eye.hop = performance.now(); if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    if (document.visibilityState !== 'visible' && window.Notification && Notification.permission === 'granted') try { new Notification('Louis', { body: 'Rappel : ' + r.what, icon: 'icon-192.png' }); } catch {}
    setTimeout(() => speakAny(`${cfg.name ? cfg.name + ', ' : ''}rappel : ${r.what}.`), 1200);
  }
}, 5000);

// ---- Liste de courses (Home Assistant si une liste existe, sinon dans le téléphone) ----
let courses = store.get('louis.courses', []);
async function haTodo() {
  if (!haReady()) return null;
  try { const l = (await haStates()).filter(s => s.entity_id.startsWith('todo.')); return (l.find(s => /course|shopping/.test(norm(s.entity_id + ' ' + (s.attributes.friendly_name || '')))) || l[0] || {}).entity_id || null; } catch { return null; }
}
async function coursesAdd(items) {
  const id = await haTodo();
  if (id) { for (const it of items) await ha('/api/services/todo/add_item', { entity_id: id, item: cap(it) }); return 'maison'; }
  for (const it of items) if (!courses.some(c => norm(c) === norm(it))) courses.push(it); store.set('louis.courses', courses); return 'tel';
}
async function coursesList() {
  const id = await haTodo();
  if (id) { try { const r = await ha('/api/services/todo/get_items?return_response', { entity_id: id, status: 'needs_action' }); const sr = r.service_response || r; return ((sr[id] && sr[id].items) || []).map(i => i.summary); } catch { const s = (await haStates()).find(x => x.entity_id === id); return s ? Array(+s.state || 0).fill('?') : []; } }
  return courses;
}
async function coursesRemove(item) {
  const id = await haTodo();
  if (id) { await ha('/api/services/todo/remove_item', { entity_id: id, item: cap(item) }).catch(() => ha('/api/services/todo/update_item', { entity_id: id, item: cap(item), status: 'completed' })); return; }
  courses = courses.filter(c => norm(c) !== norm(item)); store.set('louis.courses', courses);
}
const splitItems = (s) => s.replace(/\b(du|de la|de l.|des|un|une|le|la|les|l.)\s+/g, '').split(/\s*(?:,| et | puis )\s*/).map(x => x.trim()).filter(x => x.length > 1);

// ---- Radio (flux publics Radio France, gratuits) ----
const RADIOS = { 'fip': 'fip', 'france inter': 'franceinter', 'inter': 'franceinter', 'france info': 'franceinfo', 'franceinfo': 'franceinfo', 'france culture': 'franceculture', 'france musique': 'francemusique', 'mouv': 'mouv' };
const radio = { el: null, name: '' };
function radioPlay(key) {
  if (!radio.el) { radio.el = new Audio(); radio.el.preload = 'none'; }
  radio.name = key; radio.el.src = `https://icecast.radiofrance.fr/${RADIOS[key]}-hifi.aac`; radio.el.volume = store.get('louis.radioVol', 0.6);
  return radio.el.play().then(() => true).catch(() => false);
}
function radioStop() { if (radio.el) { radio.el.pause(); radio.el.removeAttribute('src'); radio.el.load(); } radio.name = ''; }
// pendant qu'on lui parle, la radio baisse pour qu'il entende
setInterval(() => { if (radio.el && radio.name) { const v = store.get('louis.radioVol', 0.6); radio.el.volume = (eco.on && (mode === 'listen' || mode === 'speak')) || ws ? Math.min(v, 0.08) : v; } }, 300);

// ---- Journal de famille ----
let journalFam = store.get('louis.famJournal', []);

// ---- Brossage des dents (2 minutes en musique) ----
function gameDents() {
  const ZONES = ['En haut à gauche !', 'En haut à droite !', 'En bas à gauche !', 'En bas à droite !'];
  const g = { name: 'dents', onSpeech() { return silent(); }, cleanup() { beat(false); },
    async run() {
      await gsay('C’est parti pour deux minutes de brossage ! Je compte avec toi.');
      for (let z = 0; z < 4 && game === g; z++) {
        await gsay(ZONES[z]); beat(true);
        for (let s = 0; s < 28 && game === g; s++) { await sleepMs(1000); if (s === 14) { beat(false); await gsay(pick(['Bien !', 'Continue !', 'Les petits ronds !', 'N’oublie pas le fond !'])); beat(true); } }
        beat(false);
      }
      if (game !== g) return;
      endGame(); addStar(); setEmotion('amoureux', 3000); pSparks(8); await gsay('Terminé ! Des dents toutes propres. Une étoile pour toi !');
    } };
  return g;
}

// ---- Commandes vocales du quotidien ----
let smartNext = false;
async function lifeVoice(t, raw) {
  if (/veilleuse|mode nuit|gardien de nuit/.test(t)) {
    if (/(eteins|arrete|coupe|stop|enleve|desactive)/.test(t)) { veilleuse(false); return { say: 'Veilleuse éteinte.' }; }
    veilleuse(true); return { say: 'Je fais la veilleuse. Bonne nuit ! Touche l’écran pour l’éteindre.', quick: 1 };
  }
  if (bedtime() && !/(rappel|radio|stop)/.test(t)) { wantSleep = true; setEmotion('fatigue', 3000); return { say: pick(['C’est l’heure de dormir ! Bonne nuit, à demain.', 'Il est tard, au lit ! Je fais dodo moi aussi.']) }; }
  // Demande à Gemini : on saute le moteur local et Groq, on prend un modèle Gemini plus fort
  if (/^(demande a gemini|gemini|question pour gemini)\b/.test(t)) { smartNext = true; return null; }
  // Rappels
  if (/^(quels? sont |c.est quoi |dis.moi |liste )?(mes|les) rappels/.test(t)) { if (!reminders.length) return { say: 'Tu n’as aucun rappel.' }; return { say: reminders.sort((a, b) => a.at - b.at).slice(0, 5).map(r => `${r.what} ${fmtAt(r.at)}`).join(' ; ') + '.' }; }
  if (/(annule|supprime|efface|oublie) (tous )?(mes |les )?rappels?/.test(t)) { const n = reminders.length; reminders = []; saveRem(); return { say: n ? 'Rappels annulés.' : 'Il n’y avait aucun rappel.', ok: 1 }; }
  const rm = t.match(/\b(?:rappelle[ -]?moi|fais[ -]moi penser|n.oublie pas de me (?:dire|rappeler))\s*(.*)$/);
  if (rm) {
    const when = parseWhen(rm[1]);
    const rest = (raw.match(/(?:rappelle[ -]?moi|fais[ -]moi penser|me rappeler|me dire)\s*(.*)$/i) || [])[1] || rm[1];
    const what = rest.replace(/(?<=^|\s)(dans \S+ ?(secondes?|sec|minutes?|min|heures?|h)( et demie?)?|(à|a|vers) (\d{1,2}|midi|minuit) ?(h|heures?|:)? ?(\d{1,2}|et demie?|et quart|moins le quart)?|ce soir|cet après-midi|cet apres-midi|ce matin|demain)(?=\s|$|[.,!?])/gi, ' ')
      .replace(/^\s*(de |d’|d'|qu’|qu'|que )/i, '').replace(/\s+/g, ' ').replace(/[ .,!?]+$/, '').trim();
    if (!when) return what ? { say: 'Quand ? Par exemple : rappelle-moi de sortir la poubelle à 19 heures, ou dans 10 minutes.' } : null;
    if (!what) return null; // « rappelle-moi dans 10 minutes » : c’est un minuteur
    reminders.push({ at: when.at, what }); saveRem();
    if (window.Notification && Notification.permission === 'default') try { Notification.requestPermission(); } catch {}
    return { say: `D’accord, je te rappellerai ${fmtAt(when.at)} : ${what}.`, ok: 1 };
  }
  // Courses
  const ca = t.match(/^(?:ajoute|rajoute|mets|note|il faut acheter|il manque)\s+(.+?)\s+(?:a|sur|dans) (?:la |ma )?liste(?: de courses| des courses)?$/) || t.match(/^(?:il faut (?:acheter|racheter)|il faudrait acheter|on n.a plus d[e'])\s*(.+?)(?:\s+(?:a la maison|dans le frigo|dans le placard))?$/);
  if (ca && !/rappel/.test(t)) { const items = splitItems(ca[1]); if (!items.length) return null; try { const w = await coursesAdd(items); setEmotion('content', 1200); return { say: `C’est noté${w === 'maison' ? ' sur la liste de la maison' : ''} : ${items.join(', ')}.`, ok: 1 }; } catch (e) { return { say: 'Je n’arrive pas à joindre la liste de la maison.', err: e.message }; } }
  const cr = t.match(/^(?:enleve|retire|supprime|barre|j.ai achete|j.ai pris)\s+(.+?)(?:\s+(?:de|sur) (?:la |ma )?liste.*)?$/);
  if (cr && /liste|achete|pris/.test(t)) { const items = splitItems(cr[1]); try { for (const it of items) await coursesRemove(it); } catch {} return { say: `J’ai enlevé ${items.join(', ')}.`, ok: 1 }; }
  if (/liste (de|des) courses/.test(t) && /(qu.y a|quoi|lis|dis|donne|c.est quoi|il y a|montre)/.test(t)) {
    try { const l = await coursesList(); return { say: !l.length ? 'La liste de courses est vide.' : l.includes('?') ? `Il y a ${l.length} article${l.length > 1 ? 's' : ''} sur la liste.` : `Sur la liste : ${l.slice(0, 15).join(', ')}.` }; } catch (e) { return { say: 'Je n’arrive pas à lire la liste.', err: e.message }; }
  }
  if (/(vide|efface) (la |ma )?liste (de|des) courses/.test(t) && !haReady()) { courses = []; store.set('louis.courses', courses); return { say: 'Liste de courses vidée.', ok: 1 }; }
  // Radio
  if (/\bradio\b|\bfip\b|france (inter|info|culture|musique)|franceinfo|\bmouv\b/.test(t) && (/^(mets|met|lance|allume|joue|ecoute|on ecoute|coupe|arrete|eteins|stop|monte|baisse|plus fort|moins fort|je veux|tu peux mettre|peux.tu mettre)\b/.test(t) || /^(la radio|fip|france (inter|info|culture|musique)|franceinfo|mouv)$/.test(t))) {
    if (/(coupe|arrete|eteins|stop|plus de radio)/.test(t)) { radioStop(); return { say: 'Radio coupée.', ok: 1 }; }
    if (radio.name && /(plus fort|monte)/.test(t)) { const v = Math.min(1, store.get('louis.radioVol', 0.6) + 0.2); store.set('louis.radioVol', v); return { say: '', ok: 1 }; }
    if (radio.name && /(moins fort|baisse)/.test(t)) { const v = Math.max(0.1, store.get('louis.radioVol', 0.6) - 0.2); store.set('louis.radioVol', v); return { say: '', ok: 1 }; }
    const key = Object.keys(RADIOS).find(k => t.includes(k)) || radio.name || store.get('louis.radio', 'fip');
    store.set('louis.radio', key); quickEnd = true;
    const ok = await radioPlay(key); setEmotion('content', 2000); pNote();
    return { say: ok ? '' : 'La radio ne démarre pas, vérifie la connexion.', ok: ok ? 1 : 0 };
  }
  if (radio.name && /^(stop|coupe|arrete|chut|silence)( la musique| le son)?[ !.]*$/.test(t)) { radioStop(); return { say: '', ok: 1 }; }
  // Lire un texte montré à la caméra
  if (/^(lis|lis.moi|peux.tu (me )?lire|tu peux (me )?lire)\b.{0,20}\b(texte|ce que je (montre|tiens)|cette page|ce papier|cette lettre|l.etiquette|ce livre|ce qui est (ecrit|marque)|ca)\b/.test(t)) {
    const img = grabFrame(); if (!img) return { say: 'Ma caméra n’est pas active.' };
    setEmotion('reflechit', 2000);
    return await visionAsk('Lis à voix haute, mot pour mot, le texte visible sur l’image (s’il est long, les premières phrases seulement). Pas de commentaire. S’il n’y a pas de texte lisible, dis-le en une phrase.', img);
  }
  // Journal de famille
  const jn = raw.match(/(?:note|ecris|écris|ajoute) (?:dans|au) (?:le |notre )?journal(?: de famille)?\s*:?\s*(?:que )?(.+)$/i);
  if (jn) { journalFam.unshift({ t: Date.now(), txt: jn[1].trim(), qui: player || cfg.name || '' }); journalFam = journalFam.slice(0, 300); store.set('louis.famJournal', journalFam); setEmotion('content', 1500); return { say: 'C’est écrit dans le journal de famille.', ok: 1 }; }
  if (/(lis|raconte|qu.y a.t.il dans|qu.est.ce qu.il y a dans|qu.avons.nous|qu.est.ce qu.on a) .{0,25}(journal|fait cette semaine|fait aujourd)/.test(t)) {
    const since = /semaine/.test(t) ? Date.now() - 7 * 864e5 : /aujourd/.test(t) ? new Date().setHours(0, 0, 0, 0) : 0;
    const l = journalFam.filter(e => e.t >= since).slice(0, 6);
    if (!l.length) return { say: 'Le journal est vide pour l’instant. Dis : note dans le journal, puis ce qui s’est passé.' };
    return { say: l.map(e => `${new Date(e.t).toLocaleDateString('fr-FR', { weekday: 'long' })}${e.qui ? ', ' + e.qui : ''} : ${e.txt}`).join('. ') + '.' };
  }
  // Brossage des dents
  if (/(brosse|brossage|brosser).{0,12}dents/.test(t)) { runGame(gameDents()); setEmotion('content', 1500); return { say: '', silent: true }; }
  // Câlin demandé
  if (/\b(je t.aime|t.es mignon|t.es trop chou|gros calin|un calin)\b/.test(t)) { love(10); setEmotion('amoureux', 3000); pHearts(8); purr(); return { say: pick(['Oh, moi aussi je t’aime bien !', 'Ronron…', 'Tu vas me faire rougir !']) }; }
  return null;
}
