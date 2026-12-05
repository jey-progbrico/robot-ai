// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Jeux (sans IA sauf le quiz à thème) ============
let game = null, lastBS = null, lastBSAt = 0, lastHand = { name: 'None', t: 0, fingers: -1 }, motionNow = 0, eyeTint = '', eyeTintUntil = 0, gsaying = false;
let scores = store.get('belze.scores', {}), player = '';
const who = () => player || cfg.name || 'toi';
function addStar(n = 1, name = who()) { scores[name] = (scores[name] || 0) + n; store.set('belze.scores', scores); }
const sleepMs = (ms) => new Promise(r => setTimeout(r, ms));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function tint(hex, ms) { eyeTint = hex; eyeTintUntil = performance.now() + ms; }
function gtone(freq, ms = 250, vol = 0.18, type = 'triangle') {
  try { ensurePlay(); const t = playCtx.currentTime, o = playCtx.createOscillator(), g = playCtx.createGain(); o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + ms / 1000); o.connect(g); g.connect(playCtx.destination); o.start(t); o.stop(t + ms / 1000 + 0.02); } catch {}
}
// Belzé parle au milieu d'un jeu : on coupe l'écoute, il parle, puis il réécoute
async function gsay(text) {
  if (!text) return;
  if (!eco.on) { say(text, 2600); await sleepMs(Math.min(4000, 400 + text.length * 55)); return; }
  for (let i = 0; i < 80 && (mode === 'speak' || gsaying); i++) await sleepMs(100);
  gsaying = true;
  clearTimeout(ecoSendTimer); ecoSendTimer = null; ecoPending = '';
  if (eco.rec) { const r = eco.rec; eco.rec = null; try { r.abort(); } catch {} }
  belzeTxt = text; renderSubs(); lastActivity = Date.now();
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
function needCam() { return camStream && (landmarker || detector) ? '' : 'Pour ce jeu, il me faut ma caméra. Active-la dans Réglages, Vision, je ne joue pas à l’aveugle.'; }
function needHands() { if (!camStream) return needCam() || 'Il me faut la caméra, génie.'; if (!gestures) loadExtraVision('hands'); return ''; }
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
        await gsay(round === 1 ? 'Pierre-feuille-ciseaux. Montre ta main à la caméra, ou dis ton choix. Et ne triche pas, je te vois. Pierre, feuille, ciseaux…' : pick(['Encore. Pierre, feuille, ciseaux…', 'Manche suivante, puisqu’il le faut. Pierre, feuille, ciseaux…']));
        for (const n of [3, 2, 1]) { showSym('n' + n, 600); gtone(600 + n * 80, 140); await sleepMs(600); }
        await sleepMs(300);
        const you = voice || (performance.now() - lastHand.t < 1300 ? GEST_PFC[lastHand.name] : '');
        const mine = pick(PFC); showSym(mine, 2600); gtone(990, 200);
        if (!you) { await gsay(`J’ai fait ${mine}. Toi, rien. Tu dors ou quoi ?`); continue; }
        const r = you === mine ? 0 : ((you === 'pierre' && mine === 'ciseaux') || (you === 'feuille' && mine === 'pierre') || (you === 'ciseaux' && mine === 'feuille')) ? 1 : -1;
        if (r > 0) { ys++; setEmotion('colere', 1500); } else if (r < 0) { ms++; setEmotion('malicieux', 1500); } else setEmotion('sceptique', 1200);
        await gsay(`${cap(you)} contre ${mine}. ${r > 0 ? pick(['Coup de chance.', 'Pff, chance du débutant.']) : r < 0 ? pick(['Évidemment, je gagne.', 'Trop facile.']) : 'Égalité. On se copie, maintenant ?'} ${ys} à ${ms}.`);
      }
      if (game !== g) return;
      endGame();
      if (ys > ms) { addStar(); setEmotion('colere', 2500); await gsay(`Bon. T’as gagné, ${who()}. Une étoile. Je conteste, mais une étoile.`); }
      else if (ms > ys) { setEmotion('rire', 2500); await gsay('J’ai gagné. Comme prévu. Tu peux pleurer, je ne regarde pas.'); }
      else await gsay('Match nul. Aussi nuls l’un que l’autre, donc.');
    } };
  return g;
}

// ---- 1, 2, 3, soleil (détection de mouvement) ----
function gameSoleil() {
  let won = false;
  const g = { name: 'soleil',
    onTap() { if (won) return; won = true; endGame(); addStar(); setEmotion('colere', 1500); pSparks(6); gsay(`Aïe ! Tu m’as touché. Bon, t’as gagné, ${who()}. Mais tu m’as mis des traces de doigts.`); },
    onSpeech() { return silent(); },
    async run() {
      await gsay('Un, deux, trois, soleil. Va te mettre loin. Quand je dis soleil, tu te figes. Si tu touches mon écran, tu gagnes. Et essuie-toi les doigts avant.');
      let caught = 0;
      for (let round = 0; round < 10 && game === g; round++) {
        setEmotion('dort', 6000); await gsay(pick(['Un, deux, trois…', 'Un… deux… trois…', 'Un deux trois…']));
        if (game !== g) return;
        setEmotion('surpris', 700); gtone(880, 120); await gsay('Soleil !');
        let moved = 0; for (let i = 0; i < 10 && game === g; i++) { await sleepMs(250); if (motionNow > 45) moved++; }
        if (game !== g) return;
        if (moved >= 2) { caught++; setEmotion('malicieux', 2000); await gsay(pick(['Je t’ai vu bouger, tricheur. Au départ.', 'Ça bouge, ça bouge. Retour à la case départ, et que ça saute.', 'Tu crois que je suis aveugle ? Au départ !'])); }
        else { setEmotion('sceptique', 800); gtone(660, 100); }
      }
      if (game === g) { endGame(); await gsay('J’en ai marre de compter. Personne ne m’a touché, vous êtes vraiment des escargots.'); }
    } };
  return g;
}

// ---- Concours de regard (clignements) ----
function gameRegard() {
  const g = { name: 'regard', noBlink: true, onSpeech() { return silent(); },
    async run() {
      await gsay('Concours de regard. Le premier qui cligne a perdu. Et je te préviens, j’ai un seul œil, mais il est méchant. Trois, deux, un…');
      const t0 = performance.now(), limit = 9000 + Math.random() * 22000; let frames = 0;
      while (game === g) {
        await sleepMs(100);
        const now = performance.now();
        if (lastBS && now - lastBSAt < 400) { const bl = Math.max(lastBS.eyeBlinkLeft || 0, lastBS.eyeBlinkRight || 0); frames = bl > 0.55 ? frames + 1 : 0; }
        if (frames >= 2) { endGame(); setEmotion('rire', 2500); await gsay(`T’as cligné ! ${Math.round((now - t0) / 1000)} secondes. Une huître ferait mieux.`); return; }
        if (now - t0 > limit) { g.noBlink = false; eye.blink = now; eye.nextBlink = now + 3000; endGame(); addStar(); setEmotion('colere', 2000); await gsay(`Argh, j’ai cligné. Une poussière. C’est truqué. Bon, une étoile pour toi, ${who()}.`); return; }
      }
    } };
  return g;
}

// ---- Concours de grimaces ----
function gameGrimace() {
  const g = { name: 'grimace', onSpeech() { return silent(); },
    async run() {
      await gsay('Concours de grimaces. Remarque, avec ta tête, t’as déjà de l’avance. Trois, deux, un… grimace !');
      let best = 0; const t0 = performance.now();
      while (game === g && performance.now() - t0 < 4000) {
        await sleepMs(100);
        const b = lastBS; if (!b) continue;
        const s = (b.jawOpen || 0) + (b.mouthPucker || 0) + (b.cheekPuff || 0) + (b.browInnerUp || 0) + (b.eyeWideLeft || 0) + (b.eyeWideRight || 0) + (b.mouthFunnel || 0) + Math.abs((b.mouthLeft || 0) - (b.mouthRight || 0)) + (b.tongueOut || 0) + (b.noseSneerLeft || 0) + (b.noseSneerRight || 0) + Math.abs((b.eyeBlinkLeft || 0) - (b.eyeBlinkRight || 0));
        best = Math.max(best, s);
      }
      if (game !== g) return;
      const note = clamp(Math.round(best * 2.6), 1, 10);
      if (note >= 7) { addStar(); setEmotion('rire', 2500); } else setEmotion('sceptique', 2000);
      await gsay(`${note} sur 10. ${note >= 9 ? 'Horrible. Magnifique. J’en ferai des cauchemars.' : note >= 7 ? 'Bien moche. Une étoile.' : note >= 4 ? 'Mouais. On dirait juste ta tête du lundi.' : 'C’était une grimace, ça, ou ton visage normal ?'} Regarde la mienne.`);
      setEmotion('etourdi', 2600); eye.wiggle = performance.now(); await sleepMs(1500); setEmotion('colere', 1200); await sleepMs(1200);
      endGame(); await gsay('Voilà. Ça, c’est du métier.');
    } };
  return g;
}

// ---- Simon (couleurs dans l'œil, réponse à la voix) ----
const SIMON = { rouge: ['#FF3B30', 330], vert: ['#34C759', 392], bleu: ['#0A84FF', 440], jaune: ['#FFD60A', 523] };
function gameSimon() {
  let expect = false, answer = null;
  const g = { name: 'simon',
    onSpeech(t) { if (!expect) return silent(); const c = t.match(/\b(rouge|vert|bleu|jaune)\b/g); if (c) { answer = c; expect = false; } return silent(); },
    async run() {
      await gsay('Simon. Regarde les couleurs dans mon œil et répète-les dans l’ordre. Concentre-toi, pour une fois.');
      const seq = [];
      while (game === g) {
        seq.push(pick(Object.keys(SIMON)));
        await sleepMs(500);
        for (const c of seq) { if (game !== g) return; tint(SIMON[c][0], 550); showSym('plein', 550); gtone(SIMON[c][1], 450); await sleepMs(800); }
        answer = null; expect = true; await gsay(pick(['À toi.', 'Vas-y.', 'Allez, ta mémoire de poisson rouge.']));
        const t0 = Date.now(); while (game === g && !answer && Date.now() - t0 < 8000 + seq.length * 1500) await sleepMs(150);
        if (game !== g) return;
        const ok = answer && seq.every((c, i) => answer[i] === c);
        if (!ok) { endGame(); const lvl = seq.length - 1; if (lvl >= 4) addStar(); setEmotion(lvl >= 4 ? 'sceptique' : 'malicieux', 2000); await gsay(`${answer ? 'Raté' : 'Trop lent, je me suis endormi'}. C’était ${seq.join(', ')}. ${lvl} couleur${lvl > 1 ? 's' : ''} retenue${lvl > 1 ? 's' : ''}${lvl >= 4 ? '. Pas mal pour un humain, une étoile.' : '. Un poisson rouge fait mieux.'}`); return; }
        setEmotion('sceptique', 800); gtone(784, 120); await sleepMs(150); gtone(1046, 160);
      }
    } };
  return g;
}

// ---- Patate chaude ----
function gamePatate() {
  const g = { name: 'patate', onSpeech() { return silent(); },
    async run() {
      await gsay('Patate chaude. Passez-vous le téléphone. Quand j’explose, celui qui me tient a perdu. Et ne me faites pas tomber, bande de manchots.');
      const total = 10000 + Math.random() * 16000, t0 = Date.now();
      while (game === g && Date.now() - t0 < total) {
        const k = (Date.now() - t0) / total;
        gtone(500 + k * 700, 70, 0.2, 'square'); tint(k > 0.6 ? '#FF3B30' : '#FF9500', 300); setEmotion(k > 0.7 ? 'colere' : 'surpris', 400);
        if (navigator.vibrate) navigator.vibrate(20);
        await sleepMs(900 - k * 760);
      }
      if (game !== g) return;
      endGame(); flashAt = performance.now(); if (navigator.vibrate) navigator.vibrate([300, 80, 500]); gtone(90, 700, 0.35, 'sawtooth');
      setEmotion('etourdi', 3000); await gsay('Boum ! Celui qui me tient a perdu. Et pose-moi, tu me tiens comme un sandwich.');
    } };
  return g;
}

// ---- Plus ou moins ----
function gamePlusMoins() {
  const secret = 1 + Math.floor(Math.random() * 100); let tries = 0;
  return { name: 'plusmoins', intro: 'J’ai un nombre entre 1 et 100 dans la tête. Devine. Et ne me fais pas perdre ma journée.',
    onSpeech(t) {
      const n = parseNum(t); if (n === null) return { say: 'Un nombre. Entre 1 et 100. C’est pourtant pas compliqué.' };
      tries++;
      if (n < secret) { setEmotion('malicieux', 900); return { say: pick(['Plus grand.', 'Plus. Voyons, réfléchis.', 'Plus haut. Encore plus haut que ton QI.']) }; }
      if (n > secret) { setEmotion('malicieux', 900); return { say: pick(['Plus petit.', 'Moins. Beaucoup moins, peut-être.', 'Plus bas. Comme mon moral.']) }; }
      endGame(); setEmotion('sceptique', 1500); pSparks(5); if (tries <= 7) addStar();
      return { say: `Bon. C’était ${secret}. ${tries} essai${tries > 1 ? 's' : ''}${tries <= 7 ? '. Pas mal, une étoile.' : '. J’ai cru que j’allais mourir de vieillesse.'}` };
    } };
}

// ---- Ni oui ni non ----
const NION = ['Tu aimes le lundi matin ?', 'Tu as faim ?', 'Tu ronfles ?', 'Tu es plus intelligent que moi ?', 'Tu as déjà chanté sous la douche ?', 'Tu aimes les endives ?', 'Tu as vu l’heure ?', 'Tu as déjà fait semblant de rire à une blague nulle ?', 'Tu es fatigué ?', 'Tu m’aimes bien, avoue ?', 'Tu as rangé ton bureau cette semaine ?', 'Tu te trouves beau, là ?', 'Tu as déjà mangé un truc tombé par terre ?', 'Tu sais faire la cuisine ?', 'Tu dis toujours la vérité ?', 'C’est toi qui as fini le chocolat ?', 'Tu as perdu, non ?', 'Tu veux arrêter ?', 'Tu as déjà parlé à ton grille-pain ?', 'Tu crois que je suis méchant ?'];
function gameNiOui() {
  const t0 = Date.now(), qs = [...NION].sort(() => Math.random() - 0.5); let i = 0;
  return { name: 'nioui', intro: 'Ni oui ni non. Une minute sans dire oui ni non. Je parie que tu tiens dix secondes. ' + qs[0],
    onSpeech(t) {
      const bad = t.match(/\b(oui|non|ouais|nan|ouai|nope)\b/);
      if (bad) { endGame(); setEmotion('rire', 2500); return { say: `Perdu ! Tu as dit « ${bad[1]} ». ${Math.round((Date.now() - t0) / 1000)} secondes. Pathétique, et délicieux.` }; }
      if (Date.now() - t0 > 60000) { endGame(); addStar(); setEmotion('colere', 2000); return { say: `Une minute. Bon. T’as gagné, ${who()}. Tu parles comme un politicien, bravo.` }; }
      i = (i + 1) % qs.length; return { say: pick(['Hmm… ', 'Mouais… ', 'Ah bon ? ', 'Tiens donc. ', '']) + qs[i] };
    } };
}

// ---- Devinettes ----
const RIDDLES = [
  ['Qu’est-ce qui a des dents mais ne mange jamais ?', ['peigne'], 'un peigne'],
  ['Plus j’ai de gardiens, moins je suis gardé. Qui suis-je ?', ['secret'], 'un secret'],
  ['Je suis plein de trous mais je retiens l’eau. Qui suis-je ?', ['eponge'], 'une éponge'],
  ['Qu’est-ce qui monte et ne redescend jamais ?', ['age'], 'l’âge. Comme le tien'],
  ['J’ai des aiguilles mais je ne couds pas. Qui suis-je ?', ['montre', 'horloge', 'pendule', 'sapin', 'herisson'], 'une montre'],
  ['Je cours sans jambes et j’ai un lit sans dormir. Qui suis-je ?', ['riviere', 'fleuve'], 'une rivière'],
  ['Qu’est-ce qui se mouille en séchant ?', ['serviette'], 'une serviette'],
  ['Plus on m’enlève, plus je grandis. Qui suis-je ?', ['trou'], 'un trou'],
  ['Je parle toutes les langues sans en avoir appris aucune. Qui suis-je ?', ['echo'], 'l’écho'],
  ['Qu’est-ce qui a une tête, une queue, mais pas de corps ?', ['piece'], 'une pièce de monnaie'],
  ['Qu’est-ce qui peut remplir une pièce sans prendre de place ?', ['lumiere'], 'la lumière'],
  ['On me prend avant de me donner. Qui suis-je ?', ['parole', 'mot', 'promesse'], 'la parole'],
  ['J’ai des clés mais je n’ouvre aucune porte. Qui suis-je ?', ['piano', 'clavier'], 'un piano'],
  ['Qu’est-ce qui court autour de la maison sans bouger ?', ['cloture', 'barriere', 'mur', 'haie'], 'la clôture'],
  ['Qu’est-ce qui a quatre pattes le matin, deux le midi et trois le soir ?', ['homme', 'humain'], 'l’homme, avec sa canne le soir. Toi bientôt'],
  ['Je suis noir quand on m’achète, rouge quand on m’utilise, gris quand on me jette. Qui suis-je ?', ['charbon'], 'le charbon'],
  ['Qu’est-ce qui a un cou mais pas de tête ?', ['bouteille'], 'une bouteille'],
  ['Qu’est-ce qui tombe sans jamais se faire mal ?', ['pluie', 'nuit', 'neige'], 'la pluie'],
  ['Qu’est-ce qui est plein le matin et vide le soir, tous les jours que tu travailles ?', ['batterie', 'telephone', 'portefeuille', 'motivation'], 'ta motivation'],
  ['Je me lève en même temps que toi, je te suis partout, et je ne dis jamais rien. Qui suis-je ?', ['ombre'], 'ton ombre. Tout mon contraire']
];
function gameDevinette() {
  let used = store.get('belze.riddleIdx', 0), cur = null, found = 0;
  const next = () => { cur = RIDDLES[used % RIDDLES.length]; used++; store.set('belze.riddleIdx', used); return cur[0]; };
  return { name: 'devinette', intro: 'Une devinette. Fais un effort. ' + next(),
    onSpeech(t) {
      if (/\b(donne ma langue|je (ne )?sais pas|j.?sais pas|aucune idee|la reponse|indice|abandonne)\b/.test(t)) { const r = cur[2]; return { say: `C’était ${r}. Franchement. Une autre : ` + next() }; }
      if (hasWord(t, cur[1])) { found++; if (found % 3 === 0) addStar(); setEmotion('sceptique', 1500); pSparks(3); return { say: `${pick(['Oui. Bon. C’est', 'Exact, c’est', 'Mouais, trouvé, c’est'])} ${cur[2]}.${found % 3 === 0 ? ' Trois trouvées, une étoile, tu vas prendre la grosse tête.' : ''} Une autre : ` + next() }; }
      setEmotion('malicieux', 900); return { say: pick(['Non.', 'Pas du tout. Même pas chaud.', 'Raté. Tu donnes ta langue au chat ? Il en voudra pas.']) };
    } };
}

// ---- Quiz (questions intégrées, ou inventées par l'IA sur un thème) ----
const QUIZ = [
  ['Quel est le plus grand animal du monde ?', ['baleine bleue', 'baleine'], 'la baleine bleue'],
  ['Combien de pattes a une araignée ?', ['8', 'huit'], 'huit'],
  ['Quelle est la capitale de l’Australie ?', ['canberra'], 'Canberra, pas Sydney, ignare'],
  ['Quelle planète est la plus proche du Soleil ?', ['mercure'], 'Mercure'],
  ['En quelle année a eu lieu la prise de la Bastille ?', ['1789'], '1789'],
  ['Quel est le plus long fleuve de France ?', ['loire'], 'la Loire'],
  ['Quel gaz les plantes rejettent-elles le jour ?', ['oxygene'], 'l’oxygène'],
  ['Dans quel pays se trouvent les pyramides de Gizeh ?', ['egypte'], 'l’Égypte'],
  ['Quel est l’animal le plus rapide sur terre ?', ['guepard'], 'le guépard'],
  ['Qui a peint la Joconde ?', ['vinci', 'leonard'], 'Léonard de Vinci'],
  ['Quelle est la couleur du cheval blanc d’Henri IV ?', ['blanc'], 'blanc. Tu as vraiment hésité ?'],
  ['Quel océan borde la côte ouest de la France ?', ['atlantique'], 'l’Atlantique'],
  ['Quel est le plus petit nombre premier ?', ['2', 'deux'], 'deux'],
  ['Quel instrument a 88 touches ?', ['piano'], 'le piano'],
  ['Combien de côtés a un hexagone ?', ['6', 'six'], 'six'],
  ['Quelle est la langue la plus parlée au Brésil ?', ['portugais'], 'le portugais'],
  ['Quel est le symbole chimique de l’or ?', ['au'], 'Au'],
  ['Combien d’os compte le corps humain adulte ?', ['206', 'deux cent six'], '206'],
  ['Quel pays a la forme d’une botte ?', ['italie'], 'l’Italie'],
  ['Quel est le fromage qu’on met dans une tartiflette ?', ['reblochon'], 'le reblochon. Évidemment'],
  ['Quelle est la planète la plus grosse du système solaire ?', ['jupiter'], 'Jupiter'],
  ['Qui a écrit Les Misérables ?', ['hugo', 'victor'], 'Victor Hugo'],
  ['Combien de joueurs dans une équipe de rugby à quinze ?', ['15', 'quinze'], 'quinze. C’est dans le nom'],
  ['Quel est le plus haut sommet d’Europe de l’Ouest ?', ['mont blanc', 'blanc'], 'le mont Blanc'],
  ['De quelle couleur est la boîte noire d’un avion ?', ['orange'], 'orange. Oui, je sais, c’est idiot']
];
async function quizFromAI(theme) {
  const body = { contents: [{ role: 'user', parts: [{ text: `Invente 5 questions de quiz en français sur le thème « ${theme} », pour des adultes, culture générale, réponses courtes et vérifiables. Réponds uniquement en JSON : {"questions":[{"q":"…","mots":["mot-clé accepté", "variante"],"reponse":"réponse à annoncer"}]}` }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.8 } };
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
  return { name: 'quiz', intro: (list ? 'Allez, voyons ce que t’as dans le crâne. ' : 'Quiz. Cinq questions. Essaie de ne pas me faire honte. ') + ask(),
    onSpeech(t) {
      const skip = /\b(je (ne )?sais pas|j.?sais pas|passe|aucune idee|la reponse)\b/.test(t);
      const ok = !skip && hasWord(t, qs[i][1]);
      let msg = ok ? pick(['Bonne réponse. Ça arrive.', 'Exact. Je suis presque surpris.', 'Oui. Même une horloge cassée a raison deux fois par jour.']) : `${skip ? 'La réponse, c’était' : 'Non, c’était'} ${qs[i][2]}.`;
      if (ok) { good++; setEmotion('sceptique', 900); gtone(880, 120); } else setEmotion('malicieux', 900);
      i++;
      if (i >= qs.length) { endGame(); if (good >= 4) addStar(); return { say: `${msg} Fini. ${good} sur ${qs.length}${good >= 4 ? '. Bon, une étoile. Ne t’y habitue pas.' : good >= 2 ? '. Moyen. Très moyen.' : '. On va dire que tu étais fatigué.'}` }; }
      return { say: msg + ' ' + ask() };
    } };
}

// ---- Respiration ----
function gameRespire() {
  const g = { name: 'respire', onSpeech() { return silent(); },
    async run() {
      await gsay('On respire. Suis mon œil, et arrête de stresser, tu me stresses.');
      for (let c = 0; c < 4 && game === g; c++) {
        setEmotion('surpris', 4200); tint('#5AC8FA', 4200); await gsay('Inspire…'); await sleepMs(2800);
        if (game !== g) return;
        setEmotion('fatigue', 4200); tint('#AF52DE', 4200); await gsay('Expire…'); await sleepMs(2800);
      }
      if (game === g) { endGame(); setEmotion('content', 2500); await gsay('Voilà. Tu es calme. Moi, toujours grognon, mais toi, calme.'); }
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
      await gsay('Danse et statue. Tu danses quand il y a la musique, et statue quand ça s’arrête. Essaie de ne pas te ridiculiser. Enfin, plus que d’habitude.');
      let caught = 0;
      for (let r = 0; r < 5 && game === g; r++) {
        beat(true); if (bodyOn() && cfg.bodyAuto) bleSend('DA');
        await sleepMs(4000 + Math.random() * 7000); beat(false);
        if (game !== g) return;
        setEmotion('surpris', 900); await gsay('Statue !');
        let moved = 0; for (let i = 0; i < 12 && game === g; i++) { await sleepMs(250); if (motionNow > 45) moved++; }
        if (game !== g) return;
        if (moved >= 3) { caught++; setEmotion('malicieux', 1500); await gsay(pick(['T’as bougé. Une statue en gelée.', 'Ça bouge encore. Tu danses même quand faut pas.'])); } else { setEmotion('sceptique', 900); gtone(880, 100); }
      }
      if (game === g) { endGame(); if (!caught) addStar(); await gsay(caught ? `Tu as bougé ${caught} fois. Une statue de flan.` : 'Pas bougé. Une vraie statue. Aussi expressive que toi le matin. Une étoile.'); }
    } };
  return g;
}

// ============ Jeux spécial grognon ============
// ---- Le pire ou le pire : deux choix affreux, il juge le tien ----
const PIRE = [
  ['passer une semaine sans café', 'passer une semaine sans téléphone'], ['avoir toujours une chaussette mouillée', 'avoir toujours un caillou dans la chaussure'],
  ['entendre une perceuse tous les matins à sept heures', 'entendre ta belle-famille tous les dimanches midi'], ['ne manger que des endives pendant un mois', 'ne boire que de l’eau tiède pendant un mois'],
  ['avoir le hoquet toute une journée', 'éternuer toutes les dix minutes'], ['rester coincé dans un ascenseur avec un fan de karaoké', 'rester coincé dans un bouchon avec la radio bloquée sur la même chanson'],
  ['oublier ton mot de passe tous les jours', 'avoir le Wi-Fi qui coupe toutes les heures'], ['avoir les doigts qui sentent l’ail pour toujours', 'avoir une haleine de chacal le matin pour toujours'],
  ['marcher pieds nus sur un Lego', 'te cogner le petit orteil dans un meuble'], ['faire la vaisselle d’un repas de quinze personnes', 'faire le ménage après un anniversaire d’enfants'],
  ['dire tout ce que tu penses à voix haute', 'ne plus jamais pouvoir râler'], ['avoir un voisin qui joue de la trompette', 'avoir un voisin qui fait des barbecues de sardines tous les soirs'],
  ['vivre sans fromage', 'vivre sans chocolat'], ['te réveiller tous les jours à cinq heures', 'ne jamais pouvoir faire de sieste'],
  ['avoir des miettes dans ton lit toutes les nuits', 'avoir un moustique dans ta chambre toutes les nuits'], ['regarder toutes les pubs en entier', 'lire toutes les conditions générales en entier']
];
function gamePire() {
  const qs = [...PIRE].sort(() => Math.random() - 0.5).slice(0, 5); let i = 0;
  const ask = () => `Tu préfères ${qs[i][0]}, ou ${qs[i][1]} ?`;
  return { name: 'pire', intro: 'Le pire ou le pire. Je te propose deux horreurs, tu choisis la moins pire. ' + ask(),
    onSpeech(t) {
      const a = norm(qs[i][0]), b = norm(qs[i][1]);
      const words = (x) => x.split(/\W+/).filter(w => w.length > 4);
      const sa = words(a).filter(w => t.includes(w)).length, sb = words(b).filter(w => t.includes(w)).length;
      let c = /\b(premier|premiere|le 1|la 1|option a)\b/.test(t) ? 0 : /\b(deuxieme|second|seconde|le 2|la 2|l.autre|option b)\b/.test(t) ? 1 : sa > sb ? 0 : sb > sa ? 1 : -1;
      if (c < 0) return { say: 'Choisis, je n’ai pas que ça à faire. ' + ask() };
      setEmotion(pick(['sceptique', 'malicieux', 'rire']), 1500);
      const msg = pick([`${cap(qs[i][c])} ? Ça en dit long sur toi.`, `Sérieusement ? ${cap(qs[i][c])} ? Moi, j’aurais pris l’autre, évidemment.`, `${cap(qs[i][c])}. Tu es encore plus tordu que moi.`, `Ah, ${qs[i][c]}. Je le savais, t’as des goûts de chaussette.`]);
      i++;
      if (i >= qs.length) { endGame(); addStar(); return { say: `${msg} Fini. Tu as des goûts déplorables, mais tu es cohérent. Une étoile, pour ta souffrance.` }; }
      return { say: msg + ' Suivant : ' + ask() };
    } };
}

// ---- Ce qui m'énerve : il pense à un truc qui l'agace, tu devines avec ses indices ----
const ENERVE = [
  ['le réveil', ['reveil', 'alarme', 'sonnerie'], ['Ça sonne quand tout le monde dort.', 'On l’écrase en grognant.', 'Il dit qu’il est l’heure de se lever.']],
  ['les moustiques', ['moustique'], ['Ça vole la nuit.', 'Ça fait bzzz dans l’oreille.', 'Ça te pique et te laisse des boutons.']],
  ['le lundi matin', ['lundi'], ['Ça revient chaque semaine.', 'Tout le monde fait la tête ce jour-là.', 'C’est le lendemain du dimanche.']],
  ['les embouteillages', ['bouchon', 'embouteillage', 'trafic'], ['On y passe des heures sans avancer.', 'Il y a des klaxons partout.', 'Ça se passe en voiture, sur la route.']],
  ['les files d’attente', ['file', 'queue', 'attente'], ['Il y a toujours quelqu’un qui double.', 'On piétine pendant des heures.', 'Au supermarché, à la poste, partout.']],
  ['les mises à jour', ['mise a jour', 'mises a jour', 'update'], ['Ça arrive toujours au pire moment.', 'Ça dit : ne pas éteindre l’appareil.', 'Ton ordinateur ou ton téléphone te l’impose.']],
  ['les pubs', ['pub', 'publicite'], ['Ça coupe le film au meilleur moment.', 'On te vend des trucs dont tu n’as pas besoin.', 'Il y en a avant les vidéos.']],
  ['le papier toilette fini', ['papier toilette', 'pq', 'rouleau'], ['On le découvre toujours trop tard.', 'C’est dans la petite pièce.', 'Il ne reste que le rouleau en carton.']],
  ['les ronflements', ['ronfle', 'ronflement'], ['Ça arrive la nuit.', 'Ça fait un bruit de tracteur.', 'Ça empêche le voisin de lit de dormir.']],
  ['les miettes', ['miette'], ['C’est tout petit et ça se met partout.', 'Surtout dans le lit et le clavier.', 'Ça vient du pain ou des biscuits.']],
  ['les mots de passe', ['mot de passe', 'mots de passe', 'code'], ['On les oublie tout le temps.', 'Il faut une majuscule, un chiffre et un symbole.', 'Ça sert à se connecter.']],
  ['les chaussettes orphelines', ['chaussette'], ['On en perd une sur deux.', 'Ça se passe dans la machine à laver.', 'Ça se porte aux pieds, par paire. Normalement.']],
  ['les voisins qui percent', ['voisin', 'perceuse', 'travaux'], ['Ça commence toujours le dimanche matin.', 'Ça fait un bruit qui traverse les murs.', 'Ils accrochent un tableau depuis trois semaines.']],
  ['le Wi-Fi qui coupe', ['wifi', 'wi fi', 'internet', 'connexion'], ['Ça marche, et puis plus rien.', 'On redémarre la box en jurant.', 'Sans lui, je suis un œil tout bête.']]
];
function gameEnerve() {
  const pool = [...ENERVE].sort(() => Math.random() - 0.5); let round = 0, clue = 0, pts = 0, cur = pool[0];
  const intro = () => `Indice : ${cur[2][0]}`;
  const nextRound = (msg) => {
    round++; if (round >= 3) { endGame(); if (pts >= 6) addStar(); return { say: `${msg} Fini. ${pts} point${pts > 1 ? 's' : ''} sur 9.${pts >= 6 ? ' Tu me connais trop bien, ça me fait peur. Une étoile.' : ' Tu ne m’écoutes jamais, de toute façon.'}` }; }
    cur = pool[round]; clue = 0; return { say: `${msg} Suivant. ${intro()}` };
  };
  return { name: 'enerve', intro: 'Ce qui m’énerve. Je pense à un truc qui m’agace, tu devines. Moins tu as besoin d’indices, plus tu gagnes de points. ' + intro(),
    onSpeech(t) {
      if (hasWord(t, cur[1])) { const p = 3 - clue; pts += p; setEmotion('colere', 1500); return nextRound(`Oui ! ${cap(cur[0])} ! Rien que d’en parler, ça m’énerve. ${p} point${p > 1 ? 's' : ''}.`); }
      clue++; setEmotion('malicieux', 900);
      if (clue >= 3) return nextRound(`Non. C’était ${cur[0]}. Ça m’énerve encore plus que tu n’aies pas trouvé.`);
      return { say: pick(['Non. ', 'Pas du tout. ', 'Raté. ']) + `Autre indice : ${cur[2][clue]}` };
    } };
}

// ---- Le jeu du silence : tu te tais le plus longtemps possible, il essaie de te faire parler ----
const PROVOC = ['Tu sais que tu as une miette sur le menton ?', 'Allez, dis-moi juste bonjour. Juste un petit bonjour.', 'Je crois que j’ai entendu ton ventre gargouiller.', 'Tu préfères le chocolat noir ou au lait ? Ah, mince, tu ne peux pas répondre.', 'Ce silence est délicieux. Je pourrais m’y habituer.', 'Quelqu’un a sonné ? Non ? Bon.', 'Tu ressembles à un poisson qui boude.', 'Si tu parles, je te raconte une blague nulle. Si tu ne parles pas, je la raconte quand même.', 'Le silence, c’est d’or. Toi, c’est plutôt bronze.', 'Ta chaussette est trouée. Je plaisante. Ou pas.'];
function gameSilence() {
  let lost = false, t0 = 0;
  const g = { name: 'silence',
    onSpeech() { if (lost || !t0) return silent(); lost = true; const sec = Math.round((Date.now() - t0) / 1000); endGame(); setEmotion('rire', 2500); return { say: `Perdu ! Tu as parlé au bout de ${sec} secondes. Je savais que tu ne pouvais pas te taire. Moi non plus, remarque.` }; },
    async run() {
      await gsay('Le jeu du silence. Tu ne dis plus un mot pendant une minute et demie. Moi, je vais tout faire pour te faire parler. Et c’est parti.');
      t0 = Date.now(); const prov = [...PROVOC].sort(() => Math.random() - 0.5); let k = 0;
      while (game === g && !lost && Date.now() - t0 < 90000) {
        await sleepMs(7000 + Math.random() * 5000);
        if (game !== g || lost) return;
        setEmotion(pick(['malicieux', 'sceptique', 'rire']), 1500); await gsay(prov[k++ % prov.length]);
      }
      if (game === g && !lost) { endGame(); addStar(); setEmotion('colere', 2000); await gsay(`Une minute et demie sans un mot. Bravo, ${who()}. Tu as gagné. Et franchement, c’était les plus belles minutes de ma journée.`); }
    } };
  return g;
}

// ---- Clash : on se lance des vannes, il répond avec son moulin à jurons (jamais méchant) ----
const JUR_A = ['Espèce de', 'Sacré', 'Vieux', 'Grand', 'Petit', 'Pauvre'];
const JUR_N = ['moule à gaufres', 'pot de yaourt périmé', 'chaussette orpheline', 'patate mal cuite', 'téléphone à clapet', 'tartiflette tiède', 'parapluie retourné', 'radiateur en panne', 'fond de casserole', 'mollusque', 'trottinette sans roues', 'endive mal lavée', 'sac de nœuds', 'lampadaire enrhumé', 'concombre philosophe', 'crêpe ratée'];
const JUR_C = ['qui sent le fromage de la semaine dernière', 'en solde', 'de compétition', 'trempé dans le vinaigre', 'à deux de tension', 'oublié au fond du frigo', 'monté à l’envers', 'en fin de série', 'sans mode d’emploi', 'qui ronfle même éveillé'];
const juron = () => `${pick(JUR_A)} ${pick(JUR_N)} ${pick(JUR_C)} !`;
function gameClash() {
  let round = 0, you = 0;
  return { name: 'clash', intro: 'Clash. Tu me lances une vanne, je te réponds. Trois manches. Vas-y, je t’écoute, et fais-moi mal.',
    onSpeech(t) {
      const w = t.split(/\s+/).filter(x => x.length > 3).length, score = w >= 7 ? 3 : w >= 4 ? 2 : 1; you += score;
      setEmotion(score >= 3 ? 'colere' : 'malicieux', 1500); round++;
      const judge = score >= 3 ? pick(['Aïe. Pas mal, celle-là.', 'Ouch. Tu as de la ressource.']) : score === 2 ? pick(['Mouais. Tiède.', 'C’est tout ?']) : pick(['C’est ça, ta vanne ? Mon grille-pain fait mieux.', 'Pfff. Même pas mal.']);
      if (round >= 3) { endGame(); const win = you >= 8; if (win) addStar(); return { say: `${judge} Et voilà ma réponse : ${juron()} Fin du clash. ${win ? 'Bon, tu m’as un peu piqué. Une étoile.' : 'J’ai gagné, évidemment. Reviens quand tu auras du vocabulaire.'}` }; }
      return { say: `${judge} Ma réponse : ${juron()} À toi.` };
    } };
}

// ---- Blagues (sans IA) : humour gras, assumé ----
const JOKES = [
  'Pourquoi les plongeurs plongent-ils toujours en arrière ? Parce que sinon, ils tombent dans le bateau. Ne ris pas, je sais qu’elle est nulle.',
  'Quel est le comble pour un électricien ? De ne pas être au courant. Comme toi, à peu près tout le temps.',
  'Que dit un escargot quand il croise une limace ? Oh, un naturiste. Voilà. C’est tout le niveau.',
  'Qu’est-ce qui est jaune et qui attend ? Jonathan. Je te préviens, j’en ai des pires.',
  'Pourquoi les canards ont-ils autant de plumes ? Pour couvrir leur derrière. Oui. C’est du lourd.',
  'Un homme rentre dans un café. Plouf. Voilà, je suis fatigué, je n’en ferai pas plus.',
  'Quelle est la différence entre un pigeon ? Il a les deux pattes de la même longueur, surtout la gauche. Ne cherche pas.',
  'Que fait un crocodile quand il rencontre une superbe femelle ? Il Lacoste. Je sors.',
  'Pourquoi le livre de maths est-il déprimé ? Parce qu’il a trop de problèmes. Comme moi.',
  'Tu connais l’histoire du lit vertical ? C’est une histoire à dormir debout. Allez, dors.',
  'Qu’est-ce qu’un steak qui n’en est pas un ? Une pastèque. Non, je ne t’expliquerai pas.',
  'Pourquoi les poules n’ont pas de seins ? Parce que les coqs n’ont pas de mains. Ça, c’est gras, je te l’accorde.',
  'Deux grains de sable arrivent dans le désert. L’un dit à l’autre : je crois qu’on est suivis. Toi, t’es suivi par la malchance.',
  'Comment appelle-t-on un chat tombé dans un pot de peinture le jour de Noël ? Un chat-peint de Noël. Oui. Ça pique.',
  'Pourquoi les pêcheurs ne sont jamais gros ? Parce qu’ils surveillent leur ligne. Contrairement à certains.',
  'On m’a dit un jour : tu n’écoutes jamais. Enfin, je crois que c’est ce qu’on m’a dit.',
  'J’ai voulu raconter une blague sur les ascenseurs, mais elle ne marche qu’à certains étages.',
  'C’est l’histoire d’un pingouin qui respire par les fesses. Un jour il s’assoit, et il meurt. Elle est grasse, elle est bête, elle est parfaite.'
];
function localJoke() { let k = store.get('belze.jokeIdx', Math.floor(Math.random() * JOKES.length)); const j = JOKES[k % JOKES.length]; store.set('belze.jokeIdx', k + 1); setEmotion('rire', 3000); return j; }

// ---- Lancement par la voix ----
const GAME_LIST = 'les jeux spécial grognon : le pire ou le pire, ce qui m’énerve, le jeu du silence, et le clash. Et les classiques : pierre-feuille-ciseaux, un deux trois soleil, concours de regard, concours de grimaces, Simon, patate chaude, plus ou moins, ni oui ni non, devinettes, quiz, danse et statue, cache-cache, danse sur la musique';
async function gameVoice(t, raw) {
  if (game) {
    if (/^(stop|j.arrete|on arrete|arrete( le jeu| de jouer)?|fin du jeu|j.abandonne|termine|c.est fini)\b/.test(t)) { endGame(); beat(false); return { say: pick(['Bon, on arrête. Tant mieux, j’en avais marre.', 'D’accord, on arrête. Lâcheur.', 'Ça va, on arrête. Mauvais perdant.']) }; }
    if (game.onSpeech) { const r = game.onSpeech(t, raw); if (r) return r; }
  }
  const pm = t.match(/c.est (\w+) qui joue|(\w+) joue avec (toi|moi)/); if (pm) { player = cap(pm[1] || pm[2]); return { say: `Bon, c’est ${player} qui joue. On va voir ce qu’il vaut.` }; }
  if (/\b(scores?|qui (a|est) (le )?(plus d.etoiles|champion|gagne le plus)|combien (j.ai|on a) d.etoiles)\b/.test(t)) {
    const list = Object.entries(scores).sort((a, b) => b[1] - a[1]); if (!list.length) return { say: 'Personne n’a d’étoile. Vous êtes tous nuls. On joue ?' };
    return { say: `${list[0][0]} est en tête avec ${list[0][1]} étoile${list[0][1] > 1 ? 's' : ''}. Ne prends pas la grosse tête.` + (list.length > 1 ? ' Ensuite : ' + list.slice(1, 4).map(([n, s]) => `${n}, ${s}`).join(' ; ') + '.' : '') };
  }
  if (/\b(raconte|dis|fais|connais|une autre).{0,14}\bblague|^(une )?(autre )?blague[ !?.]*$/.test(t)) return { say: localJoke() };
  if (/\b(insulte.moi|traite.moi|dis.moi (un|des) gros mots?|un juron|lache.toi)\b/.test(t)) { setEmotion('malicieux', 1500); return { say: `${juron()} Voilà. Content ?` }; }
  const start = (g, intro) => { if (g.run) runGame(g); else game = g; setEmotion('sceptique', 1500); return { say: intro || g.intro || '', silent: !intro && !g.intro }; };
  if (/(pierre.{0,3}feuille.{0,3}ciseaux?|chifoumi)/.test(t)) { const e = needHands(); return start(gamePfc(), e ? 'Je ne vois pas ta main, alors dis ton choix à voix haute. Fort.' : ''); }
  if (/(\b(1|un)\b.{0,4}\b(2|deux)\b.{0,4}\b(3|trois)\b.{0,6}soleil)/.test(t)) { const e = needCam(); if (e) return { say: e }; return start(gameSoleil()); }
  if (/concours de regard|jeu du regard|qui cligne|bataille de regard/.test(t)) { if (!landmarker) return { say: needCam() || 'Ma caméra ne voit pas tes yeux. Approche, je ne mords pas.' }; return start(gameRegard()); }
  if (/grimace/.test(t) && /(concours|jeu|on fait|faisons|joue)/.test(t)) { if (!landmarker) return { say: needCam() || 'Ma caméra ne voit pas ta tête. Remarque, tant mieux.' }; return start(gameGrimace()); }
  if (/^(on joue a |jouons a |jouer a |joue a |le jeu de |lance )?simon[ !.]*$|(jeu|jouer|joue).{0,10}\bsimon\b|jeu des couleurs/.test(t)) return start(gameSimon());
  if (/patate chaude/.test(t)) return start(gamePatate());
  if (/(jeu|jouer|joue|jouons).{0,12}plus ou moins|^plus ou moins[ !?.]*$|devine (un|mon|le) nombre|juste prix/.test(t)) return start(gamePlusMoins());
  if (/ni oui ni non/.test(t)) return start(gameNiOui());
  if (/le pire ou le pire|pire ou (le )?pire|tu preferes|qu.est.ce que tu preferes/.test(t)) return start(gamePire());
  if (/ce qui (m|t).enerve|qu.est.ce qui t.enerve|jeu de l.enervement/.test(t)) return start(gameEnerve());
  if (/jeu du silence|concours de silence|qui se tait/.test(t)) return start(gameSilence());
  if (/\bclash\b|battle de vannes?|concours de vannes?|on se clash/.test(t)) return start(gameClash());
  if (/(une|des|autre|pose|dis|fais|jeu de|jouer aux) .{0,8}(devinettes?|charades?|enigmes?)|^(devinettes?|charades?|enigmes?)[ !?.]*$/.test(t)) return start(gameDevinette());
  if (/\bquiz+\b|questionnaire|pose.moi des questions/.test(t)) {
    const th = (t.match(/\b(?:sur|des|du|de la|de l)\s+(?:les |le |la |l.)?([a-z0-9 ' -]{3,40})$/) || [])[1];
    if (th && !/^(questions?|culture)/.test(th)) { const qs = await quizFromAI(th); if (qs && qs.length >= 3) return start(gameQuiz(qs), `Quiz sur ${th}. Voyons si tu y connais quelque chose. Question 1 : ${qs[0][0]}`); }
    return start(gameQuiz());
  }
  if (/(exercice de respiration|on respire|respirons|respirer ensemble|respiration[ !.]*$|relaxation|meditation|on se calme)/.test(t)) return start(gameRespire());
  if (/danse.{0,5}statue|jeu de la statue/.test(t)) { const e = needCam(); if (e) return { say: e }; return start(gameStatue()); }
  if (/^(on joue|jouons|joue avec moi|tu veux jouer|on fait un jeu)( avec moi| ensemble)?[ ?!.]*$|a quoi (on )?(peut |pourrait )?jouer|quels? (sont tes )?jeux|t.as des jeux|tu connais (quels|des) jeux/.test(t)) return { say: 'Je connais ' + GAME_LIST + '. Lequel ? Et vite.' };
  return null;
}
