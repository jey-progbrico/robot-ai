// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Outils que Gemini peut utiliser ============
const WEB_TOOL = { name: 'chercher_web', description: 'Recherche : actualité (derniers titres de la presse), définitions et personnes connues (Wikipédia), toute info que tu ignores. Renvoie des éléments à résumer.', parameters: { type: 'OBJECT', properties: { question: { type: 'STRING' } }, required: ['question'] } };
const TOOLS = [
  { name: 'afficher_carte', description: "Affiche un grand panneau à l'écran à la place du visage : recette, liste, étapes, chiffres, définition, adresse. Pour une recette : elements = ingrédients, etapes = préparation.",
    parameters: { type: 'OBJECT', properties: { titre: { type: 'STRING' }, sous_titre: { type: 'STRING' }, texte: { type: 'STRING' }, elements: { type: 'ARRAY', items: { type: 'STRING' } }, titre_elements: { type: 'STRING' }, etapes: { type: 'ARRAY', items: { type: 'STRING' } }, duree_secondes: { type: 'INTEGER' } }, required: ['titre'] } },
  { name: 'masquer_carte', description: 'Retire le panneau affiché.' },
  { name: 'meteo', description: 'Météo actuelle et des 3 prochains jours (gratuit). Affiche une météo animée en grand et renvoie le résumé à dire.',
    parameters: { type: 'OBJECT', properties: { ville: { type: 'STRING', description: 'Vide = ville de l’utilisateur' } } } },
  { name: 'minuteur', description: 'Minuteur visible avec alarme.', parameters: { type: 'OBJECT', properties: { secondes: { type: 'INTEGER' }, libelle: { type: 'STRING' } }, required: ['secondes'] } },
  { name: 'retenir', description: "Mémorise un fait durable et utile sur l'utilisateur ou ses proches (phrase courte, sans répéter le prénom de la personne).", parameters: { type: 'OBJECT', properties: { fait: { type: 'STRING' }, categorie: { type: 'STRING', enum: ['famille', 'lieux', 'gouts', 'projets', 'maison', 'habitudes', 'divers'] }, personne: { type: 'STRING', description: 'prénom du proche concerné, vide si c’est l’utilisateur' }, remplace: { type: 'STRING', description: 'texte du souvenir existant que celui-ci met à jour, sinon vide' } }, required: ['fait', 'categorie'] } },
  { name: 'oublier', description: 'Efface un fait mémorisé.', parameters: { type: 'OBJECT', properties: { fait: { type: 'STRING' } }, required: ['fait'] } },
  { name: 'regarder', description: 'Regarder avec la caméra ce qu’il y a devant toi (Belzé) (pour décrire, pas pour enregistrer).' },
  { name: 'prendre_photo', description: 'Prendre une photo et l’enregistrer dans la galerie du téléphone (quand on te dit « prends une photo »).' },
  { name: 'se_deplacer', description: 'Fait bouger ta prison (si on te le demande) : elle tourne sur elle-même et lève ou baisse ton sceau. Elle ne roule pas.',
    parameters: { type: 'OBJECT', properties: { action: { type: 'STRING', enum: ['tourner_gauche','tourner_droite','regarder_face','demi_tour','chercher','lever','baisser','oui','non','boude','danser','stop','me_suivre'] }, angle: { type: 'INTEGER', description: 'pour tourner, en degrés' } }, required: ['action'] } },
  { name: 'dormir', description: "Termine la conversation (au revoir, merci c'est tout, tais-toi, dors)." }
];
let cardTimer = null, timerInt = null, wantSleep = false, quickEnd = false, endAt = 0;
function showCard({ titre, sous_titre, texte, elements, titre_elements, etapes, duree_secondes }) {
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const hasL = elements && elements.length, hasE = etapes && etapes.length;
  const list = hasL ? `<div><h3>${esc(titre_elements || (hasE ? 'Ingrédients' : ''))}</h3><ul>${elements.map(e => `<li>${esc(e)}</li>`).join('')}</ul></div>` : '';
  const steps = hasE ? `<div><h3>${hasL ? 'Préparation' : 'Étapes'}</h3><ol>${etapes.map(e => `<li>${esc(e)}</li>`).join('')}</ol></div>` : '';
  cardEl.innerHTML = `<span class="close">toucher pour fermer</span><h2>${esc(titre)}</h2>${sous_titre ? `<p class="sub">${esc(sous_titre)}</p>` : ''}${texte ? `<p>${esc(texte)}</p>` : ''}${hasL || hasE ? `<div class="cols${hasL && hasE ? '' : ' one'}">${list}${steps}</div>` : ''}`;
  cardEl.scrollTop = 0; weather = null; jeuxEl.classList.remove('on'); cardEl.classList.add('on'); clearTimeout(cardTimer);
  cardTimer = setTimeout(hideCard, clamp(duree_secondes || (hasE ? 240 : 60), 10, 1800) * 1000);
}
function hideCard() { cardEl.classList.remove('on'); }
cardEl.addEventListener('click', hideCard);
function startTimer(sec, label) {
  clearInterval(timerInt); const end = Date.now() + sec * 1000; timerEl.style.display = 'block';
  const tick = () => {
    const left = Math.max(0, Math.round((end - Date.now()) / 1000));
    timerEl.innerHTML = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}${label ? `<small>${label.replace(/</g, '&lt;')}</small>` : ''}`;
    if (left <= 0) { clearInterval(timerInt); beep(); wake(); setEmotion('surpris', 4000); pBang('!'); say('C’est l’heure ! Bouge-toi.', 4000); showCard({ titre: 'C’est l’heure, bouge-toi', texte: label || '', duree_secondes: 60 }); setTimeout(() => { timerEl.style.display = 'none'; }, 8000); }
  };
  tick(); timerInt = setInterval(tick, 500);
}
async function runTool(name, args) {
  switch (name) {
    case 'afficher_carte': showCard(args); return 'affiché';
    case 'masquer_carte': hideCard(); weather = null; return 'ok';
    case 'meteo': return await meteo(args.ville);
    case 'minuteur': quickEnd = true; startTimer(args.secondes, args.libelle); return `minuteur lancé (${args.secondes} s)`;
    case 'retenir': { const r = memRemember(args.fait, args.categorie, args.personne, args.remplace); if (memory.length > 60) store.set('belze.memAutoTidy', 1); return r; }
    case 'oublier': {
      const q = norm(args.fait); const before = memory.length;
      memory = memory.filter(m => !norm(m.fait).includes(q) && !q.includes(norm(m.fait)) && !(m.qui && norm(m.qui) === q)); saveMem();
      return before > memory.length ? 'oublié' : 'rien trouvé';
    }
    case 'prendre_photo': return (await takePhoto()) ? 'photo enregistrée dans la galerie' : 'caméra indisponible';
    case 'regarder': {
      const img = grabFrame(); if (!img) return 'caméra indisponible';
      if (eco.on) { eco.img = img; return 'photo jointe ci-dessous : décris-la'; }
      if (!ws) return 'caméra indisponible dans ce mode';
      ws.send(JSON.stringify({ realtimeInput: { video: { data: img, mimeType: 'image/jpeg' } } }));
      return 'photo envoyée';
    }
    case 'se_deplacer': return await bodyMove(args.action, args.duree_ms, args.angle);
    case 'maison_chercher': return haReady() ? await haSearch(args.texte, args.domaine) : 'Home Assistant non configuré';
    case 'maison_allumes': { if (!haReady()) return 'Home Assistant non configuré'; const l = await haOn(); return l.length ? 'allumé : ' + l.join(', ') : 'rien n’est allumé'; }
    case 'maison_etat': return haReady() ? await haState(args.entity_id) : 'Home Assistant non configuré';
    case 'maison_commander': if (!haReady()) return 'Home Assistant non configuré'; quickEnd = true; return await haCommand(args.entity_id, args.action, args.valeur);
    case 'chercher_web': return await webSearch(args.question);
    case 'menu_jeux': { openGames(); const three = shuffle(GAMES.filter(g => !g.tag || camStream)).slice(0, 3); return `Menu affiché à l’écran (${GAMES.length} jeux en icônes). Ne lis pas la liste. Dis, en deux ou trois phrases courtes et grognonnes, seulement ces trois jeux : ${three.map(g => g.pitch).join(' ')} Puis dis de toucher une icône ou de dire le nom du jeu.`; }
    case 'lancer_jeu': if (!GAMES.some(g => g.id === args.jeu)) return 'jeu inconnu : appelle menu_jeux'; pendingGame = { id: args.jeu, t: args.theme ? 'quiz sur ' + args.theme : '' }; return 'jeu lancé : ne dis rien, le jeu parle tout seul';
    case 'dormir': wantSleep = true; return 'ok, dis au revoir en une phrase';
  }
  return 'outil inconnu';
}

// ============ Personnalité (100 % locale, aucun coût API) ============
const night = () => { const h = new Date().getHours(); return h >= 22 || h < 7; };
function stim() { lastStim = performance.now(); }
function sleepNow() { awake = false; deepSleep = true; stim(); }
function wake() { deepSleep = false; if (!awake) { awake = true; setEmotion('surpris', 700); setTimeout(() => setEmotion('content', 1400), 700); if (Math.random() < 0.5) say(pick(['Hein ? Qui ose réveiller le démon ?', 'Je dormais pas. Je réfléchissais les yeux fermés.', 'Pfff… qu’est-ce qu’il y a encore ?'])); } stim(); }
function idleTick(now) {
  if (mode !== 'sleep') return;
  if (awake && now - lastStim > (night() ? 90000 : 240000)) { awake = false; say('Bon. Personne. Dodo.', 1500); return; }
  if (!awake || now < nextIdle) return;
  nextIdle = now + 5000 + Math.random() * 9000;
  const r = Math.random();
  if (r < (night() ? 0.4 : 0.14)) { setEmotion('fatigue', 1800); if (Math.random() < 0.4) say(pick(['Pfff…', 'Quel ennui…', 'Bâillement réglementaire.']), 1500); }
  else if (r < 0.36) { eye.tx = Math.random() < 0.5 ? -0.95 : 0.95; eye.ty = -0.2; eye.wanderAt = now + 1200; }
  else if (r < 0.48) { eye.winkSide = pick(['L', 'R']); eye.winkUntil = now + 400; }
  else if (r < 0.60) { setEmotion('content', 1800); for (let i = 0; i < 4; i++) setTimeout(pNote, i * 350); }
  else if (r < 0.70) { setEmotion('content', 1500); eye.hop = now; pSparks(3); }
  else if (r < 0.80) { setEmotion('malicieux', 1500); eye.tx = 0.8; eye.wanderAt = now + 1500; }
  else if (r < 0.88) { setEmotion('reflechit', 2000); if (Math.random() < 0.5) pBang('?'); }
  else { setEmotion('surpris', 900); eye.tx = rnd(-1, 1); eye.ty = -0.6; eye.wanderAt = now + 1200; }
}
// Toucher : 1 tape = réaction, 2 tapes = dormir/réveiller, 3 tapes = chatouilles, appui long = parler, glisser = caresse
let pDown = null, longTimer = null, tapTimer = null, taps = 0, lastTapPos = null, caressHearts = 0;
canvas.addEventListener('pointerdown', (e) => {
  pDown = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, dist: 0, long: false, caress: false };
  longTimer = setTimeout(() => {
    if (!pDown || pDown.dist > 20) return; pDown.long = true; clearTimeout(tapTimer); taps = 0; buzz(40);
    if (!ws && !eco.on) { wake(); setEmotion('surpris', 800); pBang('!'); startSession(); }
  }, 650);
});
canvas.addEventListener('pointermove', (e) => {
  if (!pDown) return; pDown.dist += Math.hypot(e.clientX - pDown.x, e.clientY - pDown.y); pDown.x = e.clientX; pDown.y = e.clientY;
  if (pDown.dist > 120 && !pDown.caress) { pDown.caress = true; clearTimeout(longTimer); wake(); setEmotion('amoureux', 3500); pHearts(8); buzz(20); love(15); purr(); caressHearts = 0; if (Math.random() < 0.5) say(pick(['Mmh… ne t’arrête pas. Enfin si. Non, continue.', 'Ça va, je me laisse faire.', 'Ronron… tu n’as rien entendu.'])); }
  else if (pDown.caress && pDown.dist > (caressHearts + 1) * 90) { caressHearts++; pHearts(1); if (caressHearts % 4 === 0) purr(); eye.emoUntil = performance.now() + 2500; }
});
canvas.addEventListener('pointerup', (e) => {
  clearTimeout(longTimer); const p = pDown; pDown = null;
  if (!p || p.long || p.caress || p.dist > 20) return;
  taps++; lastTapPos = { x: e.clientX, y: e.clientY }; clearTimeout(tapTimer);
  tapTimer = setTimeout(() => { const n = taps; taps = 0; stim(); onTaps(n, lastTapPos); }, 300);
});
function onTaps(n, pos) {
  if (game && game.onTap) { game.onTap(); return; }
  love(2);
  const now = performance.now(), f = eye.face;
  if (n === 1) {
    if (weather) { weather = null; return; }
    if (eco.on && mode === 'listen' && ecoSendNow()) return;
    if (ws || eco.on) { if (mode === 'speak') { stopPlayback(); try { speechSynthesis.cancel(); } catch {} } return; }
    if (!awake) { wake(); return; }
    eye.tx = clamp((pos.x / innerWidth - 0.5) * 2.2, -1, 1); eye.ty = clamp((pos.y / innerHeight - 0.5) * 2, -1, 1); eye.wanderAt = now + 1500;
    if (Math.abs(pos.x - f.x) < f.gap && pos.y > f.y + f.H * 0.45 && pos.y < f.y + f.H * 1.5) { setEmotion('surpris', 1000); pSparks(5); say(pick(['Hé ! Pas le nez !', 'Boop. Très mature.']), 1500); buzz(25); return; }
    const r = Math.random();
    if (r < 0.25) { eye.winkSide = pick(['L', 'R']); eye.winkUntil = now + 450; setEmotion('content', 1200); }
    else if (r < 0.5) { setEmotion('surpris', 1100); eye.hop = now; pBang('!'); }
    else if (r < 0.75) { setEmotion('content', 1500); eye.hop = now; pSparks(4); }
    else { setEmotion('malicieux', 1400); eye.wiggle = now; }
    buzz(15);
  } else if (n === 2) {
    if (ws || eco.on) { endSession(); sleepNow(); setEmotion('fatigue', 900); say('Enfin. Bonne nuit.', 1500); }
    else if (awake && mode === 'sleep') { setEmotion('fatigue', 900); say(pick(['Enfin la paix.', 'Je dors. Ne me dérange pas.', 'Rideau.']), 1500); setTimeout(sleepNow, 700); }
    else wake();
    buzz([20, 60, 20]);
  } else {
    wake(); setEmotion('rire', 2400); eye.wiggle = now; eye.hop = now; pSparks(6); say(pick(['Arrête, ça chatouille, espèce de sadique !', 'Hi hi… non ! Je suis de mauvaise humeur, moi !', 'Lâche-moi, j’ai une réputation !'])); buzz([30, 40, 30, 40, 30]);
  }
}
// Mouvements du téléphone : secoué = étourdi puis fâché, pris en main = réveil, penché = regard qui glisse
let prevG = null, shake = 0, shakeCount = 0, lastShake = 0;
addEventListener('devicemotion', (e) => {
  const a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
  const g = { x: a.x, y: a.y, z: a.z || 0 }, now = performance.now();
  if (prevG) {
    const j = Math.abs(g.x - prevG.x) + Math.abs(g.y - prevG.y) + Math.abs(g.z - prevG.z);
    shake = Math.max(0, shake * 0.92 + (j > 16 ? 1 : 0));
    if (j > 16) eye.jitterUntil = now + 250;
    if (shake > 4) {
      shake = 0; wake(); shakeCount = now - lastShake < 12000 ? shakeCount + 1 : 1; lastShake = now;
      if (shakeCount >= 3) { setEmotion('colere', 3200); pSteam(8); say(pick(['Arrête de me secouer, je me cogne contre les murs de ma prison !', 'Ça suffit, bon sang !', 'Grrr… repose-moi, brute.']), 2400); buzz([80, 60, 80]); }
      else { setEmotion('etourdi', 2800); pStars(5); eye.jitterUntil = now + 900; buzz(60); setTimeout(() => say(pick(['Oh là… j’ai le cerveau en compote.', 'Tout tourne… comme après un repas de famille.', 'Je vais vomir de la suie.']), 2200), 900); }
    }
    else if (j > 7 && !awake && !deepSleep && mode === 'sleep') { wake(); pBang('!'); }
  }
  prevG = g;
  const ang = (screen.orientation && screen.orientation.angle) || 0;
  let tx = -g.x / 9.8, ty = g.y / 9.8 - 0.6;
  if (ang === 90) { tx = g.y / 9.8; ty = g.x / 9.8 - 0.6; } else if (ang === 270) { tx = -g.y / 9.8; ty = -g.x / 9.8 - 0.6; }
  eye.tiltX = lerp(eye.tiltX, clamp(tx, -1, 1), 0.1); eye.tiltY = lerp(eye.tiltY, clamp(ty, -1, 1), 0.1);
});

// ============ Météo (Open-Meteo, gratuit, sans clé) ============
let weather = null;
const DAYS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
function wmo(c, day = 1) {
  if (c === 0) return day ? ['soleil', 'Ciel dégagé'] : ['nuit_claire', 'Nuit claire'];
  if (c <= 2) return ['nuageux', 'Éclaircies'];
  if (c === 3) return ['couvert', 'Couvert'];
  if (c === 45 || c === 48) return ['brouillard', 'Brouillard'];
  if (c >= 51 && c <= 57) return ['pluie', 'Bruine'];
  if (c >= 61 && c <= 67) return ['pluie', 'Pluie'];
  if (c >= 71 && c <= 77) return ['neige', 'Neige'];
  if (c >= 80 && c <= 82) return ['pluie', 'Averses'];
  if (c === 85 || c === 86) return ['neige', 'Averses de neige'];
  if (c >= 95) return ['orage', 'Orage'];
  return ['nuageux', 'Variable'];
}
async function geoOf(name) {
  let geo = store.get('belze.geo.' + norm(name), null);
  if (!geo) {
    const g = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=fr&format=json`)).json();
    if (!g.results || !g.results.length) return null;
    geo = { lat: g.results[0].latitude, lon: g.results[0].longitude, nom: g.results[0].name }; store.set('belze.geo.' + norm(name), geo);
  }
  return geo;
}
// météo discrète affichée à côté de l'œil quand il dort (ville des réglages, toutes les 30 min)
let ambient = null, ambientAt = 0;
async function ambientWeather() {
  if (!cfg.city || Date.now() - ambientAt < 30 * 60000) return; ambientAt = Date.now();
  try { const geo = await geoOf(cfg.city.trim()); if (!geo) return;
    const m = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${geo.lat}&longitude=${geo.lon}&current=temperature_2m,weather_code,is_day&timezone=auto`)).json();
    ambient = { temp: Math.round(m.current.temperature_2m), cond: wmo(m.current.weather_code, m.current.is_day)[0] };
  } catch { ambientAt = Date.now() - 25 * 60000; }
}
setInterval(ambientWeather, 60000);
async function meteo(ville) {
  const name = (ville || cfg.city || 'Paris').trim();
  const geo = await geoOf(name); if (!geo) return `ville introuvable : ${name}`;
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${geo.lat}&longitude=${geo.lon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day&hourly=temperature_2m,weather_code,precipitation_probability,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=7`;
  const m = await (await fetch(u)).json();
  const [cond, desc] = wmo(m.current.weather_code, m.current.is_day);
  const days = m.daily.time.map((d, i) => { const [c, dd] = wmo(m.daily.weather_code[i]); return { nom: i === 0 ? 'auj.' : DAYS[new Date(d + 'T12:00').getDay()], cond: c, desc: dd, min: Math.round(m.daily.temperature_2m_min[i]), max: Math.round(m.daily.temperature_2m_max[i]), pluie: m.daily.precipitation_probability_max[i] }; });
  // créneaux horaires : de l'heure en cours jusqu'à la fin de la journée (au moins 6 créneaux)
  const nowIso = (m.current.time || '').slice(0, 13), i0 = Math.max(0, m.hourly.time.findIndex(t => t.slice(0, 13) === nowIso));
  const left = 24 - new Date(m.hourly.time[i0]).getHours(), step = left > 12 ? 3 : 2, hours = [];
  for (let k = 1; hours.length < 6 && i0 + k * step < m.hourly.time.length; k++) { const i = i0 + k * step, [c] = wmo(m.hourly.weather_code[i], m.hourly.is_day[i]); hours.push({ h: new Date(m.hourly.time[i]).getHours() + 'h', cond: c, temp: Math.round(m.hourly.temperature_2m[i]), pluie: m.hourly.precipitation_probability[i] }); }
  hideCard();
  ambient = { temp: Math.round(m.current.temperature_2m), cond }; if (name === (cfg.city || '').trim()) ambientAt = Date.now();
  weather = { ville: geo.nom, cond, desc, temp: Math.round(m.current.temperature_2m), ressenti: Math.round(m.current.apparent_temperature), vent: Math.round(m.current.wind_speed_10m), days, hours, until: performance.now() + 35000 };
  if (cond === 'soleil') setEmotion('content', 2500); else if (cond === 'pluie' || cond === 'orage') setEmotion('triste', 2000);
  const d = days.slice(1).map(x => `${x.nom} ${x.desc.toLowerCase()} ${x.min}/${x.max}°, pluie ${x.pluie}%`).join(' ; ');
  return `${geo.nom} : ${weather.temp}° (ressenti ${weather.ressenti}°), ${desc.toLowerCase()}, vent ${weather.vent} km/h. Aujourd'hui ${days[0].min}/${days[0].max}°, pluie ${days[0].pluie}%. ${d}. Affiché à l'écran : résume en une ou deux phrases.`;
}
function wIcon(cond, cx, cy, R, t) {
  const sun = (x, y, r) => { ctx.fillStyle = '#FFC93C'; ctx.shadowColor = '#FFC93C'; ctx.shadowBlur = 30; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = '#FFC93C'; ctx.lineWidth = r * 0.13; ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) { const a = t * 0.6 + i * Math.PI / 5; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r * 1.35); ctx.lineTo(x + Math.cos(a) * r * 1.75, y + Math.sin(a) * r * 1.75); ctx.stroke(); } };
  const cloud = (x, y, r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x - r * 0.6, y, r * 0.6, 0, Math.PI * 2); ctx.arc(x, y - r * 0.35, r * 0.8, 0, Math.PI * 2); ctx.arc(x + r * 0.7, y, r * 0.55, 0, Math.PI * 2); ctx.rect(x - r * 0.6, y, r * 1.3, r * 0.55); ctx.fill(); };
  const drops = (color, len, speed, n, flake) => { ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.max(2, R * 0.04); ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) { const x = cx - R * 1.1 + ((i * 37) % (R * 2.2)), y = cy + R * 0.5 + ((t * speed * R / 90 + i * 23) % (R * 0.9));
      if (flake) { ctx.beginPath(); ctx.arc(x + Math.sin(t * 2 + i) * R * 0.06, y, R * 0.05, 0, Math.PI * 2); ctx.fill(); } else { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - R * 0.04, y + len * R / 90); ctx.stroke(); } } };
  ctx.save();
  switch (cond) {
    case 'soleil': sun(cx, cy, R); break;
    case 'nuageux': sun(cx + R * 0.5, cy - R * 0.4, R * 0.6); cloud(cx - R * 0.2 + Math.sin(t * 0.5) * R * 0.1, cy + R * 0.1, R, '#D5DFEA'); break;
    case 'couvert': cloud(cx + R * 0.35 + Math.sin(t * 0.4) * R * 0.08, cy - R * 0.3, R * 0.75, '#7E8D9C'); cloud(cx - R * 0.15, cy + R * 0.1, R, '#B6C3D0'); break;
    case 'pluie': drops('#5FA8FF', 18, 160, 14); cloud(cx, cy, R, '#8FA3B5'); break;
    case 'orage': drops('#5FA8FF', 18, 200, 14); cloud(cx, cy, R, '#5E6E7E');
      if ((t % 3) < 0.15) { ctx.fillStyle = '#FFE066'; ctx.beginPath(); ctx.moveTo(cx, cy + R * 0.4); ctx.lineTo(cx - R * 0.25, cy + R * 1.1); ctx.lineTo(cx, cy + R * 1.0); ctx.lineTo(cx - R * 0.15, cy + R * 1.6); ctx.lineTo(cx + R * 0.3, cy + R * 0.8); ctx.lineTo(cx + R * 0.05, cy + R * 0.85); ctx.closePath(); ctx.fill(); } break;
    case 'neige': drops('#FFFFFF', 0, 50, 16, true); cloud(cx, cy, R, '#C9D6E3'); break;
    case 'brouillard': for (let i = 0; i < 5; i++) { ctx.fillStyle = 'rgba(200,214,227,0.4)'; ctx.beginPath(); ctx.roundRect(cx - R * 1.4 + Math.sin(t + i) * R * 0.2, cy - R + i * R * 0.45, R * 2.8, R * 0.2, R * 0.1); ctx.fill(); } break;
    default:
      ctx.fillStyle = '#E8F0F8'; ctx.beginPath(); ctx.arc(cx, cy, R * 0.8, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(cx + R * 0.35, cy - R * 0.2, R * 0.7, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 8; i++) { ctx.fillStyle = `rgba(255,255,255,${0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + i))})`; ctx.beginPath(); ctx.arc(cx - R * 2 + (i * 53) % (R * 4), cy - R * 1.2 + (i * 31) % (R * 2.4), 2.5, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}
function drawWeather(now, Wv, Hv, portrait) {
  const w = weather, t = now / 1000;
  const x0 = portrait ? Wv * 0.06 : Wv * 0.3, y0 = portrait ? Hv * 0.22 : Hv * 0.06, ww = portrait ? Wv * 0.88 : Wv * 0.66, hh = portrait ? Hv * 0.74 : Hv * 0.88;
  ctx.save();
  ctx.fillStyle = 'rgba(16,21,28,0.97)'; ctx.beginPath(); ctx.roundRect(x0, y0, ww, hh, 24); ctx.fill();
  const R = Math.min(ww * 0.15, hh * 0.18), ix = x0 + ww * 0.22, iy = y0 + hh * 0.3;
  wIcon(w.cond, ix, iy, R, t);
  const tx = x0 + ww * 0.45;
  ctx.textAlign = 'left'; ctx.fillStyle = themeColor(); ctx.font = `600 ${Math.round(R * 0.34)}px system-ui`; ctx.fillText(w.ville, tx, iy - R * 0.8);
  ctx.fillStyle = '#F2F5F8'; ctx.font = `200 ${Math.round(R * 1.5)}px system-ui`; ctx.fillText(`${w.temp}°`, tx, iy + R * 0.45);
  ctx.fillStyle = '#AEB9C4'; ctx.font = `400 ${Math.round(R * 0.26)}px system-ui`;
  if (portrait) { ctx.textAlign = 'center'; ctx.font = `400 ${Math.round(Math.min(R * 0.26, ww / 22))}px system-ui`; ctx.fillText(`${w.desc} · ressenti ${w.ressenti}° · vent ${w.vent} km/h`, x0 + ww / 2, y0 + hh * 0.5); }
  else ctx.fillText(`${w.desc} · ressenti ${w.ressenti}° · vent ${w.vent} km/h`, tx, iy + R * 0.95);
  // aujourd'hui heure par heure, puis demain
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0 + 20, y0 + hh * 0.58); ctx.lineTo(x0 + ww - 20, y0 + hh * 0.58); ctx.stroke();
  const hs = w.hours || [], dm = w.days[1];
  const col = (cx, top, bot, cw, label, cond, temp, pluie, hi) => {
    const fr = Math.min(cw * 0.2, (bot - top) * 0.16), hgt = bot - top;
    ctx.textAlign = 'center'; ctx.fillStyle = hi ? themeColor() : '#AEB9C4'; ctx.font = `600 ${Math.round(fr * 0.8)}px system-ui`; ctx.fillText(label, cx, top + hgt * 0.16);
    wIcon(cond, cx, top + hgt * 0.45, fr * 1.05, t);
    ctx.fillStyle = '#F2F5F8'; ctx.font = `500 ${Math.round(fr * 0.85)}px system-ui`; ctx.fillText(temp, cx, top + hgt * 0.8);
    ctx.fillStyle = '#5FA8FF'; ctx.font = `400 ${Math.round(fr * 0.7)}px system-ui`; ctx.fillText(`${pluie ?? 0} %`, cx, top + hgt * 0.96);
  };
  if (portrait) {
    const top = y0 + hh * 0.6, bot = y0 + hh * 0.8, cw = ww / Math.max(1, hs.length);
    hs.forEach((h, i) => col(x0 + cw * (i + 0.5), top, bot, cw, h.h, h.cond, `${h.temp}°`, h.pluie, i === 0));
    if (dm) { const ty = y0 + hh * 0.9, fr = Math.min(ww * 0.05, hh * 0.035);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.moveTo(x0 + 20, y0 + hh * 0.83); ctx.lineTo(x0 + ww - 20, y0 + hh * 0.83); ctx.stroke();
      wIcon(dm.cond, x0 + ww * 0.14, ty, fr * 1.3, t);
      ctx.textAlign = 'left'; ctx.fillStyle = themeColor(); ctx.font = `600 ${Math.round(fr)}px system-ui`; ctx.fillText('Demain', x0 + ww * 0.27, ty - fr * 0.25);
      ctx.fillStyle = '#AEB9C4'; ctx.font = `400 ${Math.round(fr * 0.8)}px system-ui`; ctx.fillText(dm.desc, x0 + ww * 0.27, ty + fr * 0.9);
      ctx.textAlign = 'right'; ctx.fillStyle = '#F2F5F8'; ctx.font = `500 ${Math.round(fr)}px system-ui`; ctx.fillText(`${dm.min}° / ${dm.max}°`, x0 + ww * 0.94, ty - fr * 0.25);
      ctx.fillStyle = '#5FA8FF'; ctx.font = `400 ${Math.round(fr * 0.8)}px system-ui`; ctx.fillText(`pluie ${dm.pluie ?? 0} %`, x0 + ww * 0.94, ty + fr * 0.9); }
  } else {
    const top = y0 + hh * 0.6, bot = y0 + hh * 0.98, wh = ww * 0.76, cw = wh / Math.max(1, hs.length);
    hs.forEach((h, i) => col(x0 + cw * (i + 0.5), top, bot, cw, h.h, h.cond, `${h.temp}°`, h.pluie, i === 0));
    ctx.beginPath(); ctx.moveTo(x0 + wh, top + 6); ctx.lineTo(x0 + wh, bot - 6); ctx.stroke();
    if (dm) col(x0 + wh + (ww - wh) / 2, top, bot, ww - wh, 'Demain', dm.cond, `${dm.min}° / ${dm.max}°`, dm.pluie, true);
  }
  ctx.restore();
}
