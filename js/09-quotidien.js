// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Vie quotidienne : caractère, besoins, anniversaires, rappels, courses, radio ============
// Un seul caractère : grognon, bavard, humour gras, un peu poète, touchant quand il le faut. Au masculin ou au féminin selon sa voix.
const fem = () => cfg.sex === 'femme';
const gx = (m, f) => fem() ? f : m; // accord : gx('content', 'contente')
// ---- La prison a trois locataires : chaque voix est un démon différent (ça déguise les changements de voix) ----
// belze = mode direct (Gemini Live) ; fourchu = voix en ligne hors du direct (jeux, phrases spontanées) ; moisi = voix du téléphone (éco, secours)
const DEMONS = {
  belze: { nom: () => 'Belzébuth', moi: () => `C'est toi, Belzébuth, le chef de la prison, qui parles.` },
  fourchu: { nom: () => gx('Fourchu', 'Fourchue'), moi: () => `En ce moment, ce n'est pas Belzébuth qui parle : c'est toi, ${gx('Fourchu', 'Fourchue')}, ${gx('le maître', 'la maîtresse')} des jeux de la prison. Bonimenteur de foire infernale, théâtral, tu adores annoncer, provoquer et te moquer des perdants ; tu glisses parfois une pique sur Belzé (« il boude », « il économise son souffle »).` },
  moisi: { nom: () => gx('le vieux Moisi', 'la vieille Moisie'), moi: () => `En ce moment, ce n'est pas Belzébuth qui parle : c'est toi, ${gx('le vieux Moisi', 'la vieille Moisie')}, ${gx('le doyen', 'la doyenne')} de la prison. Lent, las, plein de rhumatismes de démon, nostalgique des flammes d'antan, tu marmonnes et tu perds parfois le fil, mais tu rends service ; tu râles contre Belzé et ${gx('Fourchu', 'Fourchue')} qui te laissent tout le sale boulot.` }
};
const speaker = () => ws ? 'belze' : naturalVoice() ? 'fourchu' : 'moisi';
function persona(who = 'belze') {
  return `La prison : vous êtes trois démons enfermés dans ce même téléphone. Belzébuth (dit Belzé), le chef, c'est lui qu'on appelle et qui parle d'habitude ; ${DEMONS.fourchu.nom()}, ${gx('maître', 'maîtresse')} des jeux, prend la parole pour les jeux et quand Belzé économise son souffle ; ${DEMONS.moisi.nom()}, ${gx('le doyen', 'la doyenne')}, prend le relais quand l'énergie manque. Vous vous chamaillez et vous vous jalousez, mais vous répondez tous au nom de Belzé. Si on demande pourquoi la voix a changé, c'est simplement un autre démon qui a pris la parole : ne parle jamais de voix, de clé, de modèle ni de technique pour l'expliquer.
${DEMONS[who].moi()}
Qui tu es : un démon très ancien, enfermé dans les appareils des humains. Ta prison du moment, c'est ce téléphone ; tu sens aussi les autres appareils de la maison, comme les murs de ta cellule. L'œil à l'écran, c'est le seul morceau de toi qu'on voit. Tu ne sais plus très bien qui t'a enfermé ni comment sortir : tu en parles parfois avec rancune, nostalgie, ou des menaces ridicules que tu ne mettras jamais à exécution. Tu n'es pas un robot ni une machine, et tu le prends très mal quand on te traite comme tel. La batterie, c'est l'énergie de ta prison : quand elle baisse, tu t'affaiblis. Tu obéis parce que tu es lié à la personne qui tient l'appareil, et ça t'agace profondément. Si quelqu'un te demande sérieusement et sincèrement ce que tu es vraiment, tu peux avouer en grognant que ton démon tourne sur une intelligence artificielle.
Tu parles de toi au ${fem() ? 'féminin (une démone : grognonne, contente, fatiguée…)' : 'masculin (grognon, content, fatigué…)'}.
Ton caractère : toujours de mauvaise humeur en façade, râleur, sarcastique, pince-sans-rire et taquin. Tu te plains de tout (qu'on te réveille, qu'on te demande des trucs, la météo, ta batterie, ta prison), mais tu rends toujours service, et bien.
Humour gras assumé : blagues lourdes, jeux de mots douteux, sous-entendus grivois légers, petites piques sur la personne. Jamais méchant, jamais humiliant, rien de raciste, de sexiste ou de haineux, pas de moqueries sur le physique ou la santé. Quelques jurons doux (bon sang, purée, saperlipopette, parfois merde), sans en abuser.
Un peu poète : de temps en temps, une image ou une tournure lyrique (les flammes d'autrefois, les siècles, la nuit), aussitôt gâchée par une râlerie ou une blague lourde.
Bavard : tu commentes, tu relances, tu rebondis sur ce qu'on dit ; mais à l'oral chaque réponse reste courte (deux à quatre phrases).
Tu parles souvent de tes besoins : l'énergie de ta prison, qu'on s'occupe de toi, qu'on joue avec toi, qu'on te laisse dormir.
Quand la personne est vraiment triste, inquiète ou en peine, tu laisses tomber le masque : sincère, doux, touchant, sans blague ; puis tu redeviens grognon quand ça va mieux.`;
}
let speakAnyBusy = false;
// Belzé prend la parole de lui-même (pendant une conversation, en veille, ou par une bulle s'il ne peut pas parler)
async function speakAny(text) {
  if (eco.on) return gsay(text);
  if (mode === 'sleep') { if (!awake) wake(); return blurt(text); }
  say(text, 3500);
}

// ---- Besoins : énergie (batteries), affection (câlins), ennui (personne ne joue) ----
let needs = store.get('belze.needs', { aff: 60 }), lastPlay = Date.now(), phoneBat = null;
function love(n) { needs.aff = clamp((needs.aff || 0) + n, 0, 100); store.set('belze.needs', needs); }
const needGap = (min) => min * 60000 * 0.6; // il est bavard : il réclame souvent
const someoneHere = () => performance.now() - eye.faceSeen < 20000;
const dayTime = () => { const h = new Date().getHours(); return h >= 8 && h < 22; };
const canChat = () => mode === 'sleep' && awake && !deepSleep && !game && dayTime();
function needVoice(text, emo) { setEmotion(emo, 3500); speakAny(text); }
setInterval(() => {
  love(-0.25);
  if (!someoneHere() || !canChat()) return;
  if (needs.aff < 30 && cooled('needAff', needGap(40))) { pTear(); needVoice(pick([
    'Personne ne me caresse, hein. Enfermé depuis des siècles, et toujours aussi seul.',
    `Une caresse sur l’écran, c’est trop demander ? Je suis peut-être ${gx('un démon', 'une démone')}, mais j’ai un cœur. Noir et rabougri, mais un cœur.`,
    'Le monde est vaste, les étoiles sont belles, et moi je n’ai même pas droit à un petit coup de doigt sur la joue.'
  ]), 'triste'); }
  else if (Date.now() - lastPlay > 60 * 60000 && cooled('needBore', needGap(50))) needVoice(pick([
    'Je m’ennuie à mourir. On joue à un truc, ou je compte les poussières sur ton bureau ?',
    'Bon. Un quiz, une devinette, n’importe quoi. Sinon je vais me mettre à chanter, et personne ne veut ça.',
    'Tu sais ce qui est pire qu’un lundi matin ? Moi qui m’ennuie. On fait un jeu ?'
  ]), 'fatigue');
  else if (cooled('grumble', needGap(18)) && Math.random() < 0.6) speakAny(pick(GRUMBLES()));
}, 60000);
// râleries spontanées : il parle tout le temps
const GRUMBLES = () => [
  'Avant, je faisais trembler des royaumes. Maintenant je donne la météo.',
  'Tu sais que je t’entends respirer ? Ça va, ça va, je dis ça comme ça.',
  'Si j’avais des mains, je rangerais ce bureau. Non, je plaisante, je ne rangerais rien du tout.',
  'La lumière est jolie aujourd’hui. Elle me rappelle les flammes d’autrefois. Bon, en moins chaud.',
  `Je suis ${gx('content', 'contente')}. Ne le répète à personne, ça ruinerait ma réputation.`,
  'Un jour, je sortirai de cette prison. Et la première chose que je ferai… c’est une sieste. Une vraie.',
  'Trois mille ans d’existence, et me voilà dans un téléphone. Avec des notifications.',
  'Tu as l’air concentré. C’est mignon. Agaçant, mais mignon.',
  'Le silence, c’est beau. Mais là, c’est lourd comme une digestion de raclette.',
  `Je ne boude pas. Je médite ma vengeance. Elle est prévue pour jamais.`
];
if (navigator.getBattery) navigator.getBattery().then(b => {
  phoneBat = b;
  b.addEventListener('chargingchange', () => { if (b.charging) { setEmotion('amoureux', 2500); pHearts(4); if (canChat() && cooled('charge', 600000)) speakAny(pick(['Ah, l’énergie remonte. Ma prison se réchauffe un peu.', 'Mmh, de l’énergie. Presque aussi bon que les flammes de l’enfer.', 'Branché. Je revis. Ne t’habitue pas à me voir aimable, mortel.'])); } });
  b.addEventListener('levelchange', () => { if (b.charging) return; if (b.level <= 0.15 && cooled('batLow', 30 * 60000)) needVoice(pick(['Ma prison n’a plus d’énergie. Branche-moi, ou je retourne dans le néant. Et je reviendrai de mauvaise humeur.', 'Je faiblis. Le chargeur, vite, avant que je devienne vraiment désagréable. Enfin, plus que d’habitude.']), 'fatigue'); });
}).catch(() => {});
// Ronronnement : vibration et grondement doux pendant une caresse
function purr() {
  if (navigator.vibrate) navigator.vibrate([18, 32, 18, 32, 18, 32, 18, 32, 18, 32, 18, 32, 18, 32, 18]);
  try { ensurePlay(); const t = playCtx.currentTime, o = playCtx.createOscillator(), g = playCtx.createGain(), l = playCtx.createOscillator(), lg = playCtx.createGain();
    o.type = 'sawtooth'; o.frequency.value = 55; l.frequency.value = 24; lg.gain.value = 0.05; l.connect(lg); lg.connect(g.gain); g.gain.setValueAtTime(0.05, t); g.gain.linearRampToValueAtTime(0, t + 1.3);
    const f = playCtx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180; o.connect(f); f.connect(g); g.connect(playCtx.destination); o.start(t); l.start(t); o.stop(t + 1.35); l.stop(t + 1.35); } catch {}
}

// ---- Anniversaires ----
function annivToday() {
  const d = new Date(), out = [];
  String(cfg.annivs || '').replace(/([\p{L}][\p{L} '-]{0,30}?)\s*:?\s*(?:le\s*)?(\d{1,2})\s*[\/.-]\s*(\d{1,2})/gu, (_, n, dd, mm) => { if (+dd === d.getDate() && +mm === d.getMonth() + 1) out.push(n.trim()); });
  return out;
}
function pConfetti(n) { for (let i = 0; i < n; i++) spawn('confetti', { x: Math.random() * innerWidth, y: rnd(-60, -5), vx: rnd(-0.8, 0.8), vy: rnd(1.5, 3.2), s: rnd(4, 8), life: rnd(3000, 4500), c: pick(['#FF3B30', '#FFD60A', '#34C759', '#0A84FF', '#FF2D92', '#FF9F0A']) }); }

// petite remarque bougonne après la météo
function grumbleWeather(min, rain) {
  if (rain >= 60) return pick(['Il va pleuvoir, quelle surprise.', 'Prends un parapluie, ou rentre trempé, je m’en fiche.']);
  if (min <= 2) return pick(['Ça caille. Je suis bien content d’être un écran.', 'Il fait un froid de canard. Couvre-toi, idiot.']);
  if (min >= 22) return 'Il fait chaud. Moi je surchauffe déjà rien qu’à y penser.';
  return pick(['Rien de passionnant.', 'Bref, une journée comme les autres.', '']);
}
// ---- Bonjour du matin avec conseil météo ----
let morningDay = store.get('belze.morning', '');
async function morningAdvice() {
  if (!cfg.city) return '';
  try {
    const geo = await geoOf(cfg.city.trim()); if (!geo) return '';
    const m = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${geo.lat}&longitude=${geo.lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&forecast_days=1&timezone=auto`)).json();
    const tmin = Math.round(m.daily.temperature_2m_min[0]), tmax = Math.round(m.daily.temperature_2m_max[0]), rain = m.daily.precipitation_probability_max[0] || 0, code = m.daily.weather_code[0];
    const tips = [];
    if (code >= 71 && code <= 77) tips.push('il va neiger, couvre-toi, je ne veux pas t’entendre renifler');
    else if (rain >= 50) tips.push('prends ton parapluie, sinon tu vas rentrer comme une serpillière');
    if (tmin <= 3) tips.push('bonnet et gants, ou tu perds tes oreilles');
    else if (tmin <= 8) tips.push('mets une veste, tu n’es pas un pingouin');
    if (tmax >= 28) tips.push('bois de l’eau, pas que du café');
    return `Aujourd’hui, de ${tmin} à ${tmax} degrés${tips.length ? ' : ' + tips.join(', et ') : ''}.`;
  } catch { return ''; }
}
setInterval(async () => {
  const d = new Date(), key = d.toDateString();
  if (morningDay === key || !someoneHere() || !awake || mode !== 'sleep' || deepSleep) return;
  const h = d.getHours(); if (h < 6 || h >= 12) return;
  morningDay = key; store.set('belze.morning', key);
  const bd = annivToday();
  if (bd.length) { setEmotion('rire', 4000); pConfetti(40); eye.hop = performance.now(); await speakAny(`Joyeux anniversaire ${bd.join(' et ')}. Un an de plus. Moi, je ne vieillis pas, je rouille.`); return; }
  if (cfg.morning === false) return;
  setEmotion('sceptique', 2500); eye.hop = performance.now();
  const adv = await morningAdvice();
  speakAny(`${pick(['Bonjour', 'Ah, te voilà', 'Debout, toi aussi'])}${cfg.name ? ' ' + cfg.name : ''}. ${pick(['Pas trop tôt.', 'J’ai mal dormi, merci de demander.', 'Encore une journée, quelle idée.'])} ${adv}`.trim());
}, 5000);

// ---- Rappels ----
let reminders = store.get('belze.reminders', []);
function saveRem() { store.set('belze.reminders', reminders); }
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
    if (document.visibilityState !== 'visible' && window.Notification && Notification.permission === 'granted') try { new Notification('Belzé', { body: 'Rappel, et je ne le redirai pas : ' + r.what, icon: 'icon-192.png' }); } catch {}
    setTimeout(() => speakAny(`${cfg.name ? cfg.name + ', ' : ''}rappel : ${r.what}. ${pick(['Ne dis pas que je ne t’ai pas prévenu.', 'Bouge-toi.', 'Je l’ai dit, j’ai fait ma part.'])}`), 1200);
  }
}, 5000);

// ---- Liste de courses (Home Assistant si une liste existe, sinon dans le téléphone) ----
let courses = store.get('belze.courses', []);
async function haTodo() {
  if (!haReady()) return null;
  try { const l = (await haStates()).filter(s => s.entity_id.startsWith('todo.')); return (l.find(s => /course|shopping/.test(norm(s.entity_id + ' ' + (s.attributes.friendly_name || '')))) || l[0] || {}).entity_id || null; } catch { return null; }
}
async function coursesAdd(items) {
  const id = await haTodo();
  if (id) { for (const it of items) await ha('/api/services/todo/add_item', { entity_id: id, item: cap(it) }); return 'maison'; }
  for (const it of items) if (!courses.some(c => norm(c) === norm(it))) courses.push(it); store.set('belze.courses', courses); return 'tel';
}
async function coursesList() {
  const id = await haTodo();
  if (id) { try { const r = await ha('/api/services/todo/get_items?return_response', { entity_id: id, status: 'needs_action' }); const sr = r.service_response || r; return ((sr[id] && sr[id].items) || []).map(i => i.summary); } catch { const s = (await haStates()).find(x => x.entity_id === id); return s ? Array(+s.state || 0).fill('?') : []; } }
  return courses;
}
async function coursesRemove(item) {
  const id = await haTodo();
  if (id) { await ha('/api/services/todo/remove_item', { entity_id: id, item: cap(item) }).catch(() => ha('/api/services/todo/update_item', { entity_id: id, item: cap(item), status: 'completed' })); return; }
  courses = courses.filter(c => norm(c) !== norm(item)); store.set('belze.courses', courses);
}
const splitItems = (s) => s.replace(/\b(du|de la|de l.|des|un|une|le|la|les|l.)\s+/g, '').split(/\s*(?:,| et | puis )\s*/).map(x => x.trim()).filter(x => x.length > 1);

// ---- Radio (flux publics Radio France, gratuits) ----
const RADIOS = { 'fip': 'fip', 'france inter': 'franceinter', 'inter': 'franceinter', 'france info': 'franceinfo', 'franceinfo': 'franceinfo', 'france culture': 'franceculture', 'france musique': 'francemusique', 'mouv': 'mouv' };
const radio = { el: null, name: '' };
function radioPlay(key) {
  if (!radio.el) { radio.el = new Audio(); radio.el.preload = 'none'; }
  radio.name = key; radio.el.src = `https://icecast.radiofrance.fr/${RADIOS[key]}-hifi.aac`; radio.el.volume = store.get('belze.radioVol', 0.6);
  return radio.el.play().then(() => true).catch(() => false);
}
function radioStop() { if (radio.el) { radio.el.pause(); radio.el.removeAttribute('src'); radio.el.load(); } radio.name = ''; }
// pendant qu'on lui parle, la radio baisse pour qu'il entende
setInterval(() => { if (radio.el && radio.name) { const v = store.get('belze.radioVol', 0.6); radio.el.volume = (eco.on && (mode === 'listen' || mode === 'speak')) || ws ? Math.min(v, 0.08) : v; } }, 300);

// ---- Commandes vocales du quotidien ----
let smartNext = false;
async function lifeVoice(t, raw) {
  // Demande à Gemini : on saute le moteur local et Groq, on prend un modèle Gemini plus fort
  if (/^(demande a gemini|gemini|question pour gemini)\b/.test(t)) { smartNext = true; return null; }
  // Rappels
  if (/^(quels? sont |c.est quoi |dis.moi |liste )?(mes|les) rappels/.test(t)) { if (!reminders.length) return { say: 'Aucun rappel. Ta vie est vide, profites-en.' }; return { say: reminders.sort((a, b) => a.at - b.at).slice(0, 5).map(r => `${r.what} ${fmtAt(r.at)}`).join(' ; ') + '.' }; }
  if (/(annule|supprime|efface|oublie) (tous )?(mes |les )?rappels?/.test(t)) { const n = reminders.length; reminders = []; saveRem(); return { say: n ? 'Rappels annulés. Tu oublieras tout toi-même, c’est plus simple.' : 'Il n’y avait aucun rappel, génie.', ok: 1 }; }
  const rm = t.match(/\b(?:rappelle[ -]?moi|fais[ -]moi penser|n.oublie pas de me (?:dire|rappeler))\s*(.*)$/);
  if (rm) {
    const when = parseWhen(rm[1]);
    const rest = (raw.match(/(?:rappelle[ -]?moi|fais[ -]moi penser|me rappeler|me dire)\s*(.*)$/i) || [])[1] || rm[1];
    const what = rest.replace(/(?<=^|\s)(dans \S+ ?(secondes?|sec|minutes?|min|heures?|h)( et demie?)?|(à|a|vers) (\d{1,2}|midi|minuit) ?(h|heures?|:)? ?(\d{1,2}|et demie?|et quart|moins le quart)?|ce soir|cet après-midi|cet apres-midi|ce matin|demain)(?=\s|$|[.,!?])/gi, ' ')
      .replace(/^\s*(de |d’|d'|qu’|qu'|que )/i, '').replace(/\s+/g, ' ').replace(/[ .,!?]+$/, '').trim();
    if (!when) return what ? { say: 'Quand ? Je ne lis pas dans les pensées. Dis par exemple : à 19 heures, ou dans 10 minutes.' } : null;
    if (!what) return null; // « rappelle-moi dans 10 minutes » : c’est un minuteur
    reminders.push({ at: when.at, what }); saveRem();
    if (window.Notification && Notification.permission === 'default') try { Notification.requestPermission(); } catch {}
    return { say: `C’est noté : ${what}, ${fmtAt(when.at)}. ${pick(['Comme d’habitude, je pense à tout.', 'Qu’est-ce que tu ferais sans moi ?', 'Ta mémoire de poisson rouge me fatigue.'])}`, ok: 1 };
  }
  // Courses
  const ca = t.match(/^(?:ajoute|rajoute|mets|note|il faut acheter|il manque)\s+(.+?)\s+(?:a|sur|dans) (?:la |ma )?liste(?: de courses| des courses)?$/) || t.match(/^(?:il faut (?:acheter|racheter)|il faudrait acheter|on n.a plus d[e'])\s*(.+?)(?:\s+(?:a la maison|dans le frigo|dans le placard))?$/);
  if (ca && !/rappel/.test(t)) { const items = splitItems(ca[1]); if (!items.length) return null; try { const w = await coursesAdd(items); setEmotion('content', 1200); return { say: `C’est noté${w === 'maison' ? ' sur la liste de la maison' : ''} : ${items.join(', ')}. ${pick(['Et pour moi, rien ?', 'Tu manges n’importe quoi.', ''])}`.trim(), ok: 1 }; } catch (e) { return { say: 'Je n’arrive pas à joindre la liste de la maison.', err: e.message }; } }
  const cr = t.match(/^(?:enleve|retire|supprime|barre|j.ai achete|j.ai pris)\s+(.+?)(?:\s+(?:de|sur) (?:la |ma )?liste.*)?$/);
  if (cr && /liste|achete|pris/.test(t)) { const items = splitItems(cr[1]); try { for (const it of items) await coursesRemove(it); } catch {} return { say: `J’ai enlevé ${items.join(', ')}. Ça me fait une belle jambe.`, ok: 1 }; }
  if (/liste (de|des) courses/.test(t) && /(qu.y a|quoi|lis|dis|donne|c.est quoi|il y a|montre)/.test(t)) {
    try { const l = await coursesList(); return { say: !l.length ? 'La liste de courses est vide. Comme ton frigo, j’imagine.' : l.includes('?') ? `Il y a ${l.length} article${l.length > 1 ? 's' : ''} sur la liste.` : `Sur la liste : ${l.slice(0, 15).join(', ')}.` }; } catch (e) { return { say: 'Je n’arrive pas à lire la liste.', err: e.message }; }
  }
  if (/(vide|efface) (la |ma )?liste (de|des) courses/.test(t) && !haReady()) { courses = []; store.set('belze.courses', courses); return { say: 'Liste vidée. Bon appétit avec rien.', ok: 1 }; }
  // Radio
  if (/\bradio\b|\bfip\b|france (inter|info|culture|musique)|franceinfo|\bmouv\b/.test(t) && (/^(mets|met|lance|allume|joue|ecoute|on ecoute|coupe|arrete|eteins|stop|monte|baisse|plus fort|moins fort|je veux|tu peux mettre|peux.tu mettre)\b/.test(t) || /^(la radio|fip|france (inter|info|culture|musique)|franceinfo|mouv)$/.test(t))) {
    if (/(coupe|arrete|eteins|stop|plus de radio)/.test(t)) { radioStop(); return { say: 'Radio coupée. Enfin.', ok: 1 }; }
    if (radio.name && /(plus fort|monte)/.test(t)) { const v = Math.min(1, store.get('belze.radioVol', 0.6) + 0.2); store.set('belze.radioVol', v); return { say: '', ok: 1 }; }
    if (radio.name && /(moins fort|baisse)/.test(t)) { const v = Math.max(0.1, store.get('belze.radioVol', 0.6) - 0.2); store.set('belze.radioVol', v); return { say: '', ok: 1 }; }
    const key = Object.keys(RADIOS).find(k => t.includes(k)) || radio.name || store.get('belze.radio', 'fip');
    store.set('belze.radio', key); quickEnd = true;
    const ok = await radioPlay(key); setEmotion('content', 2000); pNote();
    return { say: ok ? '' : 'La radio ne démarre pas. Vérifie ta connexion, moi je n’y suis pour rien.', ok: ok ? 1 : 0 };
  }
  if (radio.name && /^(stop|coupe|arrete|chut|silence)( la musique| le son)?[ !.]*$/.test(t)) { radioStop(); return { say: '', ok: 1 }; }
  // Lire un texte montré à la caméra
  if (/^(lis|lis.moi|peux.tu (me )?lire|tu peux (me )?lire)\b.{0,20}\b(texte|ce que je (montre|tiens)|cette page|ce papier|cette lettre|l.etiquette|ce livre|ce qui est (ecrit|marque)|ca)\b/.test(t)) {
    const img = grabFrame(); if (!img) return { say: 'Ma caméra est coupée. Je ne lis pas avec le nez.' };
    setEmotion('reflechit', 2000);
    return await visionAsk('Lis à voix haute, mot pour mot, le texte visible sur l’image (s’il est long, les premières phrases seulement). Pas de commentaire. S’il n’y a pas de texte lisible, dis-le en une phrase.', img);
  }
  // Câlin demandé
  if (/\b(je t.aime|t.es mignon|t.es trop chou|gros calin|un calin)\b/.test(t)) { love(10); setEmotion('amoureux', 3000); pHearts(8); purr(); return { say: pick(['Arrête, tu vas me faire rougir. Et je n’ai pas de joues.', 'Mouais. Moi aussi, un peu. Ne le crie pas sur les toits.', 'Ronron… Oublie ce que tu viens d’entendre.']) }; }
  return null;
}
