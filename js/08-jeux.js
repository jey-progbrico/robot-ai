// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Jeux (sans IA sauf le quiz à thème) ============
let game = null, lastBS = null, lastBSAt = 0, lastHand = { name: 'None', t: 0, fingers: -1 }, motionNow = 0, eyeTint = '', eyeTintUntil = 0, gsaying = false;
let scores = store.get('louis.scores', {}), player = '';
const who = () => player || cfg.name || 'toi';
function addStar(n = 1, name = who()) { scores[name] = (scores[name] || 0) + n; store.set('louis.scores', scores); }
const sleepMs = (ms) => new Promise(r => setTimeout(r, ms));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function tint(hex, ms) { eyeTint = hex; eyeTintUntil = performance.now() + ms; }
function gtone(freq, ms = 250, vol = 0.18, type = 'triangle') {
  try { ensurePlay(); const t = playCtx.currentTime, o = playCtx.createOscillator(), g = playCtx.createGain(); o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + ms / 1000); o.connect(g); g.connect(playCtx.destination); o.start(t); o.stop(t + ms / 1000 + 0.02); } catch {}
}
// Louis parle au milieu d'un jeu : on coupe l'écoute, il parle, puis il réécoute
async function gsay(text) {
  if (!text) return;
  if (!eco.on) { say(text, 2600); await sleepMs(Math.min(4000, 400 + text.length * 55)); return; }
  for (let i = 0; i < 80 && (mode === 'speak' || gsaying); i++) await sleepMs(100);
  gsaying = true;
  clearTimeout(ecoSendTimer); ecoSendTimer = null; ecoPending = '';
  if (eco.rec) { const r = eco.rec; eco.rec = null; try { r.abort(); } catch {} }
  louisTxt = text; renderSubs(); lastActivity = Date.now();
  try { await speak(text); } catch {}
  gsaying = false; lastActivity = Date.now();
  if (eco.on && !eco.rec && (mode === 'listen' || mode === 'think')) ecoListen();
}
function endGame(msg) { const g = game; game = null; lastPlay = Date.now(); if (g && g.cleanup) try { g.cleanup(); } catch {} return msg; }
setInterval(() => { if (game) { lastActivity = Date.now(); if (game.tick) game.tick(performance.now()); } }, 100);
const silent = () => ({ say: '', silent: true });
const WORD_NUM = { zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, cent: 100 };
function parseNum(t) { const d = t.match(/-?\d+/); if (d) return +d[0]; const w = t.match(/\b(zero|une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingt|trente|quarante|cinquante|soixante|cent)\b/); return w ? WORD_NUM[w[1]] : null; }
const hasWord = (t, list) => list.some(k => new RegExp('\\b' + norm(k).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(t));
function needCam() { return camStream && (landmarker || detector) ? '' : 'Pour ce jeu, j’ai besoin de ma caméra : active-la dans Réglages, Vision.'; }
function needHands() { if (!camStream) return needCam() || 'Il me faut la caméra.'; if (!gestures) loadExtraVision('hands'); return ''; }
function runGame(g) { game = g; setTimeout(async () => { try { await g.run(); } catch (e) { logEx({ err: 'jeu ' + g.name + ' : ' + e.message }); if (game === g) endGame(); } }, 50); }

// ---- Pierre-feuille-ciseaux (gestes de la main ou à la voix) ----
const PFC = ['pierre', 'feuille', 'ciseaux'], GEST_PFC = { Closed_Fist: 'pierre', Open_Palm: 'feuille', Victory: 'ciseaux' };
function gamePfc() {
  let ys = 0, ms = 0, voice = '';
  const g = { name: 'pfc', hands: true,
    onSpeech(t) { const m = t.match(/\b(pierre|feuille|ciseaux?|caillou|papier)\b/); if (m) voice = { caillou: 'pierre', papier: 'feuille', ciseau: 'ciseaux' }[m[1]] || m[1]; return silent(); },
    async run() {
      for (let round = 1; round <= 3 && game === g; round++) {
        voice = '';
        await gsay(round === 1 ? 'Montre ta main à ma caméra, ou dis ton choix. Pierre, feuille, ciseaux…' : 'Manche suivante. Pierre, feuille, ciseaux…');
        for (const n of [3, 2, 1]) { showSym('n' + n, 600); gtone(600 + n * 80, 140); await sleepMs(600); }
        await sleepMs(300);
        const you = voice || (performance.now() - lastHand.t < 1300 ? GEST_PFC[lastHand.name] : '');
        const mine = pick(PFC); showSym(mine, 2600); gtone(990, 200);
        if (!you) { await gsay(`J’ai fait ${mine}, mais je n’ai pas vu ta main !`); continue; }
        const r = you === mine ? 0 : ((you === 'pierre' && mine === 'ciseaux') || (you === 'feuille' && mine === 'pierre') || (you === 'ciseaux' && mine === 'feuille')) ? 1 : -1;
        if (r > 0) { ys++; setEmotion('triste', 1500); } else if (r < 0) { ms++; setEmotion('malicieux', 1500); } else setEmotion('surpris', 1200);
        await gsay(`${cap(you)} contre ${mine} : ${r > 0 ? 'tu gagnes la manche' : r < 0 ? 'je gagne la manche' : 'égalité'}. ${ys} à ${ms}.`);
      }
      if (game !== g) return;
      endGame();
      if (ys > ms) { addStar(); setEmotion('content', 2500); pSparks(5); await gsay(`Bravo ${who()}, tu as gagné ! Une étoile pour toi.`); }
      else if (ms > ys) { setEmotion('rire', 2500); await gsay('J’ai gagné ! On fait la revanche quand tu veux.'); }
      else await gsay('Match nul ! On est aussi forts l’un que l’autre.');
    } };
  return g;
}

// ---- 1, 2, 3, soleil (détection de mouvement) ----
function gameSoleil() {
  let won = false;
  const g = { name: 'soleil',
    onTap() { if (won) return; won = true; endGame(); addStar(); setEmotion('surpris', 1200); pSparks(6); gsay(`Tu m’as touché ! Bravo ${who()}, tu as gagné !`); },
    onSpeech() { return silent(); },
    async run() {
      await gsay('Mets-toi loin de moi. Quand je dis soleil, tu ne bouges plus. Touche mon écran pour gagner !');
      let caught = 0;
      for (let round = 0; round < 10 && game === g; round++) {
        setEmotion('dort', 6000); await gsay(pick(['Un, deux, trois…', 'Un… deux… trois…', 'Un deux trois…']));
        if (game !== g) return;
        setEmotion('surpris', 700); gtone(880, 120); await gsay('Soleil !');
        let moved = 0; for (let i = 0; i < 10 && game === g; i++) { await sleepMs(250); if (motionNow > 45) moved++; }
        if (game !== g) return;
        if (moved >= 2) { caught++; setEmotion('malicieux', 2000); await gsay(pick(['Je t’ai vu bouger ! Retourne au départ !', 'Hop hop hop, tu as bougé ! Au départ !'])); }
        else { setEmotion('content', 800); gtone(660, 100); }
      }
      if (game === g) { endGame(); await gsay('Je suis fatigué de compter ! Personne ne m’a touché, on refera une partie.'); }
    } };
  return g;
}

// ---- Concours de regard (clignements) ----
function gameRegard() {
  const g = { name: 'regard', noBlink: true, onSpeech() { return silent(); },
    async run() {
      await gsay('Concours de regard ! Le premier qui cligne des yeux a perdu. Regarde-moi bien. Trois, deux, un… partez !');
      const t0 = performance.now(), limit = 9000 + Math.random() * 22000; let frames = 0;
      while (game === g) {
        await sleepMs(100);
        const now = performance.now();
        if (lastBS && now - lastBSAt < 400) { const bl = Math.max(lastBS.eyeBlinkLeft || 0, lastBS.eyeBlinkRight || 0); frames = bl > 0.55 ? frames + 1 : 0; }
        if (frames >= 2) { endGame(); setEmotion('rire', 2500); await gsay(`Tu as cligné ! J’ai gagné, au bout de ${Math.round((now - t0) / 1000)} secondes.`); return; }
        if (now - t0 > limit) { g.noBlink = false; eye.blink = now; eye.nextBlink = now + 3000; endGame(); addStar(); setEmotion('fatigue', 2000); await gsay(`Oh non, j’ai cligné ! Tu as gagné, ${who()} !`); return; }
      }
    } };
  return g;
}

// ---- Concours de grimaces ----
function gameGrimace() {
  const g = { name: 'grimace', onSpeech() { return silent(); },
    async run() {
      await gsay('Concours de grimaces ! Fais ta plus belle grimace dans trois, deux, un… maintenant !');
      let best = 0; const t0 = performance.now();
      while (game === g && performance.now() - t0 < 4000) {
        await sleepMs(100);
        const b = lastBS; if (!b) continue;
        const s = (b.jawOpen || 0) + (b.mouthPucker || 0) + (b.cheekPuff || 0) + (b.browInnerUp || 0) + (b.eyeWideLeft || 0) + (b.eyeWideRight || 0) + (b.mouthFunnel || 0) + Math.abs((b.mouthLeft || 0) - (b.mouthRight || 0)) + (b.tongueOut || 0) + (b.noseSneerLeft || 0) + (b.noseSneerRight || 0) + Math.abs((b.eyeBlinkLeft || 0) - (b.eyeBlinkRight || 0));
        best = Math.max(best, s);
      }
      if (game !== g) return;
      const note = clamp(Math.round(best * 2.6), 1, 10);
      if (note >= 7) { addStar(); setEmotion('rire', 2500); } else setEmotion('content', 2000);
      await gsay(`${note} sur 10 ! ${note >= 9 ? 'Monstrueux, j’ai eu peur !' : note >= 7 ? 'Très réussie, une étoile !' : note >= 4 ? 'Pas mal, mais tu peux faire pire !' : 'C’était une grimace, ça ?'} À mon tour !`);
      setEmotion('etourdi', 2600); eye.wiggle = performance.now(); await sleepMs(1500); setEmotion('colere', 1200); await sleepMs(1200);
      endGame(); await gsay('Alors, qui fait la plus moche ?');
    } };
  return g;
}

// ---- Simon (couleurs dans les yeux, réponse à la voix) ----
const SIMON = { rouge: ['#FF3B30', 330], vert: ['#34C759', 392], bleu: ['#0A84FF', 440], jaune: ['#FFD60A', 523] };
function gameSimon() {
  let expect = false, answer = null;
  const g = { name: 'simon',
    onSpeech(t) { if (!expect) return silent(); const c = t.match(/\b(rouge|vert|bleu|jaune)\b/g); if (c) { answer = c; expect = false; } return silent(); },
    async run() {
      await gsay('Simon ! Regarde la suite de couleurs dans mes yeux, puis dis-les dans l’ordre.');
      const seq = [];
      while (game === g) {
        seq.push(pick(Object.keys(SIMON)));
        await sleepMs(500);
        for (const c of seq) { if (game !== g) return; tint(SIMON[c][0], 550); showSym('plein', 550); gtone(SIMON[c][1], 450); await sleepMs(800); }
        answer = null; expect = true; await gsay('À toi !');
        const t0 = Date.now(); while (game === g && !answer && Date.now() - t0 < 8000 + seq.length * 1500) await sleepMs(150);
        if (game !== g) return;
        const ok = answer && seq.every((c, i) => answer[i] === c);
        if (!ok) { endGame(); const lvl = seq.length - 1; if (lvl >= 4) addStar(); setEmotion(lvl >= 4 ? 'content' : 'malicieux', 2000); await gsay(`${answer ? 'Raté' : 'Trop lent'} ! C’était ${seq.join(', ')}. Tu as retenu ${lvl} couleur${lvl > 1 ? 's' : ''}${lvl >= 4 ? ', bravo, une étoile !' : '.'}`); return; }
        setEmotion('content', 800); gtone(784, 120); await sleepMs(150); gtone(1046, 160);
      }
    } };
  return g;
}

// ---- Patate chaude ----
function gamePatate() {
  const g = { name: 'patate', onSpeech() { return silent(); },
    async run() {
      await gsay('Patate chaude ! Passez-vous le téléphone. Quand j’explose, celui qui me tient a perdu !');
      const total = 10000 + Math.random() * 16000, t0 = Date.now();
      while (game === g && Date.now() - t0 < total) {
        const k = (Date.now() - t0) / total;
        gtone(500 + k * 700, 70, 0.2, 'square'); tint(k > 0.6 ? '#FF3B30' : '#FF9500', 300); setEmotion(k > 0.7 ? 'colere' : 'surpris', 400);
        if (navigator.vibrate) navigator.vibrate(20);
        await sleepMs(900 - k * 760);
      }
      if (game !== g) return;
      endGame(); flashAt = performance.now(); if (navigator.vibrate) navigator.vibrate([300, 80, 500]); gtone(90, 700, 0.35, 'sawtooth');
      setEmotion('etourdi', 3000); await gsay('Boum ! Celui qui me tient a perdu !');
    } };
  return g;
}

// ---- Plus ou moins ----
function gamePlusMoins() {
  const secret = 1 + Math.floor(Math.random() * 100); let tries = 0;
  return { name: 'plusmoins', intro: 'J’ai choisi un nombre entre 1 et 100. Devine !',
    onSpeech(t) {
      const n = parseNum(t); if (n === null) return { say: 'Dis-moi un nombre entre 1 et 100.' };
      tries++;
      if (n < secret) { setEmotion('malicieux', 900); return { say: pick(['Plus grand !', 'C’est plus !', 'Plus haut !']) }; }
      if (n > secret) { setEmotion('malicieux', 900); return { say: pick(['Plus petit !', 'C’est moins !', 'Plus bas !']) }; }
      endGame(); setEmotion('surpris', 1500); pSparks(5); if (tries <= 7) addStar();
      return { say: `Bravo ! C’était ${secret}, trouvé en ${tries} essai${tries > 1 ? 's' : ''}${tries <= 7 ? ' : une étoile !' : '.'}` };
    } };
}

// ---- Ni oui ni non ----
const NION = ['Tu aimes le chocolat ?', 'Tu as faim ?', 'Il fait beau dehors ?', 'Tu es un robot ?', 'Tu sais nager ?', 'Tu aimes les épinards ?', 'C’est bientôt ton anniversaire ?', 'Tu as déjà vu un dinosaure ?', 'Tu es fatigué ?', 'Tu m’aimes bien ?', 'Tu as un animal ?', 'Tu préfères la mer ou la montagne ? Tu es sûr ?', 'Tu as fait tes devoirs ?', 'Tu sais compter jusqu’à mille ?', 'Les poules ont des dents ?', 'Tu as déjà mangé une limace ?', 'Tu es plus fort que moi ?', 'Tu dis toujours la vérité ?', 'Tu as perdu, non ?', 'Tu veux arrêter ?'];
function gameNiOui() {
  const t0 = Date.now(), qs = [...NION].sort(() => Math.random() - 0.5); let i = 0;
  return { name: 'nioui', intro: 'Ni oui ni non ! Tu as une minute sans dire oui ni non. ' + qs[0],
    onSpeech(t) {
      const bad = t.match(/\b(oui|non|ouais|nan|ouai|nope)\b/);
      if (bad) { endGame(); setEmotion('rire', 2500); return { say: `Perdu ! Tu as dit « ${bad[1]} » ! Tu as tenu ${Math.round((Date.now() - t0) / 1000)} secondes.` }; }
      if (Date.now() - t0 > 60000) { endGame(); addStar(); setEmotion('surpris', 2000); return { say: `Une minute ! Tu as gagné, ${who()}, tu es très fort !` }; }
      i = (i + 1) % qs.length; return { say: pick(['Hmm… ', 'D’accord… ', 'Ah bon ? ', '']) + qs[i] };
    } };
}

// ---- Devinettes ----
const RIDDLES = [
  ['Qu’est-ce qui a des dents mais ne mange jamais ?', ['peigne'], 'un peigne'],
  ['Plus j’ai de gardiens, moins je suis gardé. Qui suis-je ?', ['secret'], 'un secret'],
  ['Je suis plein de trous mais je retiens l’eau. Qui suis-je ?', ['eponge'], 'une éponge'],
  ['Qu’est-ce qui monte et ne redescend jamais ?', ['age'], 'l’âge'],
  ['J’ai des aiguilles mais je ne couds pas. Qui suis-je ?', ['montre', 'horloge', 'pendule', 'sapin', 'herisson'], 'une montre'],
  ['Qu’est-ce qui est jaune et qui attend ?', ['jonathan'], 'Jonathan'],
  ['Je cours sans jambes et j’ai un lit sans dormir. Qui suis-je ?', ['riviere', 'fleuve'], 'une rivière'],
  ['Qu’est-ce qui se mouille en séchant ?', ['serviette'], 'une serviette'],
  ['Plus on m’enlève, plus je grandis. Qui suis-je ?', ['trou'], 'un trou'],
  ['Je parle toutes les langues sans en avoir appris aucune. Qui suis-je ?', ['echo'], 'l’écho'],
  ['Qu’est-ce qui a une tête, une queue, mais pas de corps ?', ['piece'], 'une pièce de monnaie'],
  ['Qu’est-ce qui peut remplir une pièce sans prendre de place ?', ['lumiere'], 'la lumière'],
  ['On me prend avant de me donner. Qui suis-je ?', ['parole', 'mot', 'promesse'], 'la parole'],
  ['J’ai des clés mais je n’ouvre aucune porte. Qui suis-je ?', ['piano', 'clavier'], 'un piano'],
  ['Qu’est-ce qui court autour de la maison sans bouger ?', ['cloture', 'barriere', 'mur', 'haie'], 'la clôture'],
  ['Je suis le seul animal qui ne peut pas sauter. Qui suis-je ?', ['elephant'], 'l’éléphant'],
  ['Qu’est-ce qui a quatre pattes le matin, deux le midi et trois le soir ?', ['homme', 'humain'], 'l’homme, avec sa canne le soir'],
  ['Je suis noir quand on m’achète, rouge quand on m’utilise, gris quand on me jette. Qui suis-je ?', ['charbon'], 'le charbon'],
  ['Qu’est-ce qui a un cou mais pas de tête ?', ['bouteille'], 'une bouteille'],
  ['Qu’est-ce qui tombe sans jamais se faire mal ?', ['pluie', 'nuit', 'neige'], 'la pluie']
];
function gameDevinette() {
  let used = store.get('louis.riddleIdx', 0), cur = null, found = 0;
  const next = () => { cur = RIDDLES[used % RIDDLES.length]; used++; store.set('louis.riddleIdx', used); return cur[0]; };
  return { name: 'devinette', intro: 'Une devinette ! ' + next(),
    onSpeech(t) {
      if (/\b(donne ma langue|je (ne )?sais pas|j.?sais pas|aucune idee|la reponse|indice|abandonne)\b/.test(t)) { const r = cur[2]; return { say: `C’était ${r} ! Une autre ? ` + next() }; }
      if (hasWord(t, cur[1])) { found++; if (found % 3 === 0) addStar(); setEmotion('surpris', 1500); pSparks(3); return { say: `Bravo, c’est ${cur[2]} !${found % 3 === 0 ? ' Trois de trouvées, une étoile !' : ''} Une autre : ` + next() }; }
      setEmotion('malicieux', 900); return { say: pick(['Non, essaie encore !', 'Pas du tout ! Encore ?', 'Raté ! Tu donnes ta langue au chat ?']) };
    } };
}

// ---- Quiz (questions intégrées, ou inventées par l'IA sur un thème) ----
const QUIZ = [
  ['Quel est le plus grand animal du monde ?', ['baleine bleue', 'baleine'], 'la baleine bleue'],
  ['Combien de pattes a une araignée ?', ['8', 'huit'], 'huit'],
  ['Quelle est la capitale de l’Italie ?', ['rome'], 'Rome'],
  ['De quelle couleur est une émeraude ?', ['vert', 'verte'], 'verte'],
  ['Quelle planète est la plus proche du Soleil ?', ['mercure'], 'Mercure'],
  ['Combien y a-t-il de jours dans une année bissextile ?', ['366'], '366'],
  ['Quel animal est le roi de la savane ?', ['lion'], 'le lion'],
  ['Comment s’appelle le bébé de la vache ?', ['veau'], 'le veau'],
  ['Quel est le plus long fleuve de France ?', ['loire'], 'la Loire'],
  ['Combien font 7 fois 8 ?', ['56', 'cinquante six', 'cinquante-six'], '56'],
  ['Quel gaz les plantes rejettent-elles le jour ?', ['oxygene'], 'l’oxygène'],
  ['Dans quel pays se trouvent les pyramides de Gizeh ?', ['egypte'], 'l’Égypte'],
  ['Quel est l’animal le plus rapide du monde sur terre ?', ['guepard'], 'le guépard'],
  ['Combien de continents y a-t-il sur Terre ?', ['7', 'sept', '6', 'six', '5', 'cinq'], 'sept, ou cinq selon comment on compte'],
  ['Qui a peint la Joconde ?', ['vinci', 'leonard'], 'Léonard de Vinci'],
  ['Quel est le contraire de « froid » ?', ['chaud'], 'chaud'],
  ['Comment s’appelle la maison de l’abeille ?', ['ruche'], 'la ruche'],
  ['Quelle est la couleur du cheval blanc d’Henri IV ?', ['blanc'], 'blanc, évidemment !'],
  ['Combien de minutes dans une heure ?', ['60', 'soixante'], '60'],
  ['Quel océan borde la côte ouest de la France ?', ['atlantique'], 'l’Atlantique'],
  ['Quel est le plus petit nombre premier ?', ['2', 'deux'], 'deux'],
  ['Quel dinosaure avait de toutes petites pattes avant ?', ['rex', 'tyrannosaure'], 'le tyrannosaure'],
  ['Dans quelle ville se trouve la tour Eiffel ?', ['paris'], 'Paris'],
  ['Quel instrument a 88 touches ?', ['piano'], 'le piano'],
  ['Comment s’appelle le satellite naturel de la Terre ?', ['lune'], 'la Lune'],
  ['Quel animal fait « hi-han » ?', ['ane'], 'l’âne'],
  ['Combien de côtés a un hexagone ?', ['6', 'six'], 'six'],
  ['Quelle est la langue la plus parlée au Brésil ?', ['portugais'], 'le portugais'],
  ['Qu’est-ce qu’une chenille devient ?', ['papillon'], 'un papillon'],
  ['De quoi est fait un igloo ?', ['neige', 'glace'], 'de neige']
];
async function quizFromAI(theme) {
  const body = { contents: [{ role: 'user', parts: [{ text: `Invente 5 questions de quiz en français sur le thème « ${theme} », pour une famille avec enfants (8-12 ans), réponses courtes et vérifiables. Réponds uniquement en JSON : {"questions":[{"q":"…","mots":["mot-clé accepté", "variante"],"reponse":"réponse à annoncer"}]}` }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.8 } };
  try {
    const key = cfg.keyFree || (cfg.apiKey && budgetLeft() > 0 ? cfg.apiKey : ''); if (!key) return null;
    const { j, model } = await geminiKey(key, ECO_MODELS, body);
    if (!cfg.keyFree) addSpend(2, costOf(model, j.usageMetadata));
    const d = JSON.parse(j.candidates[0].content.parts.map(p => p.text || '').join('').replace(/^```(json)?|```$/g, ''));
    return (d.questions || []).filter(x => x.q && x.reponse).map(x => [x.q, (x.mots && x.mots.length ? x.mots : [x.reponse]), x.reponse]).slice(0, 5);
  } catch { return null; }
}
function gameQuiz(list) {
  const qs = list || [...QUIZ].sort(() => Math.random() - 0.5).slice(0, 5); let i = 0, good = 0;
  const ask = () => `Question ${i + 1} : ${qs[i][0]}`;
  return { name: 'quiz', intro: (list ? 'C’est parti ! ' : 'Quiz ! Cinq questions. ') + ask(),
    onSpeech(t) {
      const skip = /\b(je (ne )?sais pas|j.?sais pas|passe|aucune idee|la reponse)\b/.test(t);
      const ok = !skip && hasWord(t, qs[i][1]);
      let msg = ok ? pick(['Bonne réponse !', 'Exact !', 'Bravo !']) : `${skip ? 'La réponse était' : 'Non, c’était'} ${qs[i][2]}.`;
      if (ok) { good++; setEmotion('content', 900); gtone(880, 120); } else setEmotion('triste', 900);
      i++;
      if (i >= qs.length) { endGame(); if (good >= 4) addStar(); return { say: `${msg} Fini ! ${good} sur ${qs.length}${good >= 4 ? ', une étoile pour toi !' : good >= 2 ? ', pas mal !' : ', on révisera !'}` }; }
      return { say: msg + ' ' + ask() };
    } };
}

// ---- Compter avec les doigts ----
function gameDoigts() {
  const g = { name: 'doigts', hands: true, voice: null, onSpeech(t) { const n = parseNum(t); if (n !== null) g.voice = n; return silent(); },
    async run() {
      await gsay('Calcul avec les doigts ! Montre la réponse avec ta main, ou dis-la.');
      let good = 0;
      for (let r = 0; r < 5 && game === g; r++) {
        const a = 1 + Math.floor(Math.random() * 3), b = Math.floor(Math.random() * (6 - a)), ans = a + b; g.voice = null;
        await gsay(`Combien font ${a} plus ${b} ?`);
        const t0 = Date.now(); let held = 0, okk = false;
        while (game === g && Date.now() - t0 < 9000) {
          await sleepMs(150);
          if (g.voice !== null) { okk = g.voice === ans; break; }
          if (performance.now() - lastHand.t < 400 && lastHand.fingers === ans) { if (++held >= 5) { okk = true; break; } } else held = 0;
        }
        if (game !== g) return;
        if (okk) { good++; setEmotion('content', 900); gtone(880, 120); await gsay(pick(['Bravo !', 'Exact !', 'Bien joué !'])); }
        else { setEmotion('triste', 900); await gsay(`C’était ${ans}.`); }
      }
      if (game === g) { endGame(); if (good >= 4) addStar(); await gsay(`${good} sur 5 !${good >= 4 ? ' Une étoile !' : ''}`); }
    } };
  return g;
}

// ---- Tables de multiplication ----
function gameTables(table) {
  const qs = Array.from({ length: 10 }, () => [table || 2 + Math.floor(Math.random() * 8), 1 + Math.floor(Math.random() * 10)]); let i = 0, good = 0;
  const ask = () => `Combien font ${qs[i][0]} fois ${qs[i][1]} ?`;
  return { name: 'tables', intro: `On révise ${table ? 'la table de ' + table : 'les tables'} ! Dix questions. ` + ask(),
    onSpeech(t) {
      const n = parseNum(t), ans = qs[i][0] * qs[i][1];
      if (n === null && !/\b(sais pas|passe)\b/.test(t)) return { say: 'Dis-moi un nombre. ' + ask() };
      const ok = n === ans; if (ok) { good++; gtone(880, 100); setEmotion('content', 700); } else setEmotion('triste', 700);
      const msg = ok ? pick(['Oui !', 'Exact !', 'Bravo !']) : `Non, ${qs[i][0]} fois ${qs[i][1]}, ça fait ${ans}.`;
      i++;
      if (i >= qs.length) { endGame(); if (good >= 8) addStar(); return { say: `${msg} Terminé : ${good} sur 10${good >= 8 ? ', une étoile !' : '.'}` }; }
      return { say: msg + ' ' + ask() };
    } };
}

// ---- Mots d'anglais ----
const ENGLISH = [['chat', 'cat'], ['chien', 'dog'], ['maison', 'house'], ['pomme', 'apple'], ['rouge', 'red'], ['bleu', 'blue'], ['vert', 'green'], ['soleil', 'sun'], ['lune', 'moon'], ['eau', 'water'], ['livre', 'book'], ['école', 'school'], ['voiture', 'car'], ['arbre', 'tree'], ['oiseau', 'bird'], ['poisson', 'fish'], ['cheval', 'horse'], ['main', 'hand'], ['tête', 'head'], ['pied', 'foot'], ['bonjour', 'hello'], ['merci', 'thank you'], ['frère', 'brother'], ['sœur', 'sister'], ['mère', 'mother'], ['père', 'father'], ['pain', 'bread'], ['lait', 'milk'], ['fromage', 'cheese'], ['nuit', 'night'], ['jour', 'day'], ['jaune', 'yellow'], ['noir', 'black'], ['blanc', 'white'], ['grand', 'big'], ['petit', 'small'], ['chaud', 'hot'], ['froid', 'cold'], ['un', 'one'], ['deux', 'two']];
function gameAnglais() {
  const qs = [...ENGLISH].sort(() => Math.random() - 0.5).slice(0, 8); let i = 0, good = 0;
  const ask = () => `Comment on dit « ${qs[i][0]} » en anglais ?`;
  return { name: 'anglais', intro: 'Petit cours d’anglais ! ' + ask(),
    onSpeech(t) {
      const ok = norm(t).includes(norm(qs[i][1])); if (ok) { good++; gtone(880, 100); setEmotion('content', 700); }
      const msg = ok ? pick(['Yes !', 'Very good !', 'Perfect !']) : `C’était « ${qs[i][1]} ».`;
      i++;
      if (i >= qs.length) { endGame(); if (good >= 6) addStar(); return { say: `${msg} Fini : ${good} sur ${qs.length}${good >= 6 ? ', une étoile, well done !' : '.'}` }; }
      return { say: msg + ' ' + ask() };
    } };
}

// ---- Respiration ----
function gameRespire() {
  const g = { name: 'respire', onSpeech() { return silent(); },
    async run() {
      await gsay('On respire ensemble. Suis mes yeux.');
      for (let c = 0; c < 4 && game === g; c++) {
        setEmotion('surpris', 4200); tint('#5AC8FA', 4200); await gsay('Inspire…'); await sleepMs(2800);
        if (game !== g) return;
        setEmotion('fatigue', 4200); tint('#AF52DE', 4200); await gsay('Expire…'); await sleepMs(2800);
      }
      if (game === g) { endGame(); setEmotion('content', 2500); await gsay('Voilà. Tu es tout calme maintenant.'); }
    } };
  return g;
}

// ---- Danse et statue ----
let beatTimer = null;
function beat(on) {
  clearInterval(beatTimer); beatTimer = null; if (!on) return;
  let step = 0;
  beatTimer = setInterval(() => { if (step % 4 === 0) gtone(70, 180, 0.4, 'sine'); if (step % 2 === 1) gtone(3000, 40, 0.05, 'square'); if (step % 8 === 4) gtone(220, 120, 0.15, 'triangle'); if (step % 2 === 0) { eye.hop = performance.now(); setEmotion(pick(['rire', 'content', 'malicieux']), 500); } step++; }, 250);
}
function gameStatue() {
  const g = { name: 'statue', onSpeech() { return silent(); }, cleanup() { beat(false); },
    async run() {
      await gsay('Danse et statue ! Danse quand il y a de la musique, et quand ça s’arrête : statue !');
      let caught = 0;
      for (let r = 0; r < 5 && game === g; r++) {
        beat(true); if (bodyOn() && cfg.bodyAuto) bleSend('DA');
        await sleepMs(4000 + Math.random() * 7000); beat(false);
        if (game !== g) return;
        setEmotion('surpris', 900); await gsay('Statue !');
        let moved = 0; for (let i = 0; i < 12 && game === g; i++) { await sleepMs(250); if (motionNow > 45) moved++; }
        if (game !== g) return;
        if (moved >= 3) { caught++; setEmotion('malicieux', 1500); await gsay('Tu as bougé !'); } else { setEmotion('content', 900); gtone(880, 100); }
      }
      if (game === g) { endGame(); if (!caught) addStar(); await gsay(caught ? `Tu as bougé ${caught} fois. On recommence quand tu veux !` : 'Une vraie statue ! Une étoile pour toi.'); }
    } };
  return g;
}

// ---- Blagues (sans IA) ----
const JOKES = ['Que dit un escargot quand il croise une limace ? Oh, un naturiste !', 'Pourquoi les plongeurs plongent-ils toujours en arrière ? Parce que sinon, ils tombent dans le bateau.', 'Quel est le comble pour un électricien ? De ne pas être au courant.', 'Que fait une fraise sur un cheval ? Tagada, tagada !', 'Pourquoi les poissons détestent l’ordinateur ? À cause du net.', 'Qu’est-ce qu’un crocodile qui surveille la pharmacie ? Un Lacoste garde.', 'Monsieur et madame Térieur ont deux fils : Alain et Alex.', 'Quel est le sport le plus silencieux ? Le para-chuuut.', 'Pourquoi les robots ne sont jamais fatigués ? Parce qu’ils ont toujours la batterie… enfin, presque toujours.', 'Que dit une imprimante dans l’eau ? J’ai papier.', 'Qu’est-ce qui est vert et qui monte et qui descend ? Un petit pois dans un ascenseur.', 'Pourquoi le livre de maths est triste ? Parce qu’il a trop de problèmes.', 'Que dit un robot qui a froid ? J’ai les circuits gelés !', 'Comment appelle-t-on un chat tombé dans un pot de peinture le jour de Noël ? Un chat-peint de Noël.', 'Quel est l’animal le plus heureux ? Le hibou, parce que sa femme est chouette.', 'Qu’est-ce qu’un canif ? Un petit fien.', 'Pourquoi les vaches ferment-elles les yeux pendant la traite ? Pour faire du lait concentré.', 'Que dit un zéro à un huit ? Joli ta ceinture !', 'Quel est le fruit préféré des profs d’histoire ? Les dattes.', 'Pourquoi le robot est allé chez le médecin ? Il avait un virus.'];
function localJoke() { let k = store.get('louis.jokeIdx', Math.floor(Math.random() * JOKES.length)); const j = JOKES[k % JOKES.length]; store.set('louis.jokeIdx', k + 1); setEmotion('rire', 3000); return j; }

// ---- Lancement par la voix ----
const GAME_LIST = 'pierre-feuille-ciseaux, un deux trois soleil, concours de regard, concours de grimaces, Simon, patate chaude, plus ou moins, ni oui ni non, devinettes, quiz, calcul avec les doigts, tables de multiplication, mots d’anglais, danse et statue, cache-cache, danse sur la musique, brossage des dents';
async function gameVoice(t, raw) {
  if (game) {
    if (/^(stop|j.arrete|on arrete|arrete( le jeu| de jouer)?|fin du jeu|j.abandonne|termine|c.est fini)\b/.test(t)) { const n = game.name; endGame(); beat(false); return { say: n === 'soleil' || n === 'patate' ? 'D’accord, on arrête.' : 'D’accord, on arrête de jouer.' }; }
    if (game.onSpeech) { const r = game.onSpeech(t, raw); if (r) return r; }
  }
  const pm = t.match(/c.est (\w+) qui joue|(\w+) joue avec (toi|moi)/); if (pm) { player = cap(pm[1] || pm[2]); return { say: `D’accord, c’est ${player} qui joue !` }; }
  if (/\b(scores?|qui (a|est) (le )?(plus d.etoiles|champion|gagne le plus)|combien (j.ai|on a) d.etoiles)\b/.test(t)) {
    const list = Object.entries(scores).sort((a, b) => b[1] - a[1]); if (!list.length) return { say: 'Personne n’a encore d’étoile. On joue ?' };
    return { say: `${list[0][0]} est en tête avec ${list[0][1]} étoile${list[0][1] > 1 ? 's' : ''}.` + (list.length > 1 ? ' Ensuite : ' + list.slice(1, 4).map(([n, s]) => `${n}, ${s}`).join(' ; ') + '.' : '') };
  }
  if (/\b(raconte|dis|fais|connais|une autre).{0,14}\bblague|^(une )?(autre )?blague[ !?.]*$/.test(t)) return { say: localJoke() };
  const start = (g, intro) => { if (g.run) runGame(g); else game = g; setEmotion('content', 1500); if (cfg.bips) astro('content', 0.6); return { say: intro || g.intro || '', silent: !intro && !g.intro }; };
  if (/(pierre.{0,3}feuille.{0,3}ciseaux?|chifoumi)/.test(t)) { const e = needHands(); return start(gamePfc(), e ? 'Je ne vois pas ta main, alors dis ton choix à voix haute.' : ''); }
  if (/(\b(1|un)\b.{0,4}\b(2|deux)\b.{0,4}\b(3|trois)\b.{0,6}soleil)/.test(t)) { const e = needCam(); if (e) return { say: e }; return start(gameSoleil()); }
  if (/concours de regard|jeu du regard|qui cligne|bataille de regard/.test(t)) { if (!landmarker) return { say: needCam() || 'Ma caméra ne voit pas assez bien tes yeux pour ce jeu.' }; return start(gameRegard()); }
  if (/grimace/.test(t) && /(concours|jeu|on fait|faisons|joue)/.test(t)) { if (!landmarker) return { say: needCam() || 'Ma caméra ne voit pas assez bien ton visage pour ce jeu.' }; return start(gameGrimace()); }
  if (/^(on joue a |jouons a |jouer a |joue a |le jeu de |lance )?simon[ !.]*$|(jeu|jouer|joue).{0,10}\bsimon\b|jeu des couleurs/.test(t)) return start(gameSimon());
  if (/patate chaude/.test(t)) return start(gamePatate());
  if (/(jeu|jouer|joue|jouons).{0,12}plus ou moins|^plus ou moins[ !?.]*$|devine (un|mon|le) nombre|juste prix/.test(t)) return start(gamePlusMoins());
  if (/ni oui ni non/.test(t)) return start(gameNiOui());
  if (/(une|des|autre|pose|dis|fais|jeu de|jouer aux) .{0,8}(devinettes?|charades?|enigmes?)|^(devinettes?|charades?|enigmes?)[ !?.]*$/.test(t)) return start(gameDevinette());
  if (/\bquiz+\b|questionnaire|pose.moi des questions/.test(t)) {
    const th = (t.match(/\b(?:sur|des|du|de la|de l)\s+(?:les |le |la |l.)?([a-z0-9 ' -]{3,40})$/) || [])[1];
    if (th && !/^(questions?|culture)/.test(th)) { const qs = await quizFromAI(th); if (qs && qs.length >= 3) return start(gameQuiz(qs), `Quiz sur ${th} ! Question 1 : ${qs[0][0]}`); }
    return start(gameQuiz());
  }
  if (/(calcul|compter|maths?) avec (mes|les|tes) doigts|jeu des doigts/.test(t)) { const e = needHands(); if (e) return { say: e }; return start(gameDoigts()); }
  const tb = t.match(/table(?:s)? de (\d+|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)|reviser (?:les |mes )?tables|tables? de multiplication/);
  if (tb) return start(gameTables(tb[1] ? parseNum(tb[1]) : 0));
  if (/(mots? d.anglais|apprendre l.anglais|cours d.anglais|jeu.{0,10}anglais)/.test(t)) return start(gameAnglais());
  if (/(exercice de respiration|on respire|respirons|respirer ensemble|respiration[ !.]*$|relaxation|meditation|on se calme)/.test(t)) return start(gameRespire());
  if (/danse.{0,5}statue|jeu de la statue/.test(t)) { const e = needCam(); if (e) return { say: e }; return start(gameStatue()); }
  if (/^(on joue|jouons|joue avec moi|tu veux jouer|on fait un jeu)( avec moi| ensemble)?[ ?!.]*$|a quoi (on )?(peut |pourrait )?jouer|quels? (sont tes )?jeux|t.as des jeux|tu connais (quels|des) jeux/.test(t)) return { say: 'Je connais : ' + GAME_LIST + '. Lequel ?' };
  return null;
}
