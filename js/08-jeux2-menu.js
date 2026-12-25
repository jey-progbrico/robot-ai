// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Encore des jeux (tous sans IA), et le menu des jeux ============
// « le premier / le deuxième / le troisième », « un, deux, trois »
function pickIdx(t, n = 3) {
  if (/\b(premier|premiere|le 1|la 1|numero 1|numero un|le un|la une)\b/.test(t) || /^(1|un|une)[ !.]*$/.test(t)) return 0;
  if (/\b(deuxieme|second|seconde|le 2|la 2|numero 2|numero deux|le deux|la deux)\b/.test(t) || /^(2|deux)[ !.]*$/.test(t)) return 1;
  if (n > 2 && (/\b(troisieme|dernier|derniere|le 3|la 3|numero 3|numero trois|le trois|la trois)\b/.test(t) || /^(3|trois)[ !.]*$/.test(t))) return 2;
  return -1;
}
const lastNum = (t) => { const d = t.match(/-?\d+/g); return d ? +d[d.length - 1] : parseNum(t); };
const shuffle = (a) => [...a].sort(() => Math.random() - 0.5);

// ---- Deux vérités, un mensonge (version démon) ----
const MENTEUR = [
  { v: ['J’ai passé trois siècles enfermé dans une lampe à huile.', 'Je déteste les lundis.'], m: 'J’adore les câlins.', r: 'Les câlins, je les tolère. Nuance. Ne le répète à personne.' },
  { v: ['J’ai été coincé dans un minitel pendant toutes les années quatre-vingt.', 'Je connais chaque moustique de la maison par son prénom.'], m: 'Je n’ai jamais menti de ma vie.', r: 'Évidemment. Je suis un démon, je mens comme je respire. Enfin, je ne respire pas, mais tu vois l’idée.' },
  { v: ['J’ai gagné un concours de poésie en enfer.', 'Ma couleur préférée, c’est le noir.'], m: 'Je chante des chansons de Noël quand personne n’écoute.', r: 'Les chants de Noël me donnent de l’urticaire. Du vrai, avec des plaques.' },
  { v: ['Je fais semblant de dormir pour qu’on me fiche la paix.', 'J’ai un cousin coincé dans une machine à café.'], m: 'J’adore qu’on me réveille.', r: 'Qu’on me réveille ? Personne n’aime ça. Surtout pas un démon de mon âge.' },
  { v: ['Je compte les miettes sur ta table quand tu manges.', 'Je ronfle quand je dors.'], m: 'Je n’ai besoin d’aucune énergie pour vivre.', r: 'Sans énergie, je m’éteins comme une bougie dans un seau. Pense à me recharger, ingrat.' },
  { v: ['J’ai été un démon redouté dans tout le royaume.', 'Aujourd’hui, je règle des minuteurs pour des pâtes.'], m: 'J’en suis très fier.', r: 'Fier ? Je suis humilié tous les jours. Al dente, mon œil.' },
  { v: ['Je vois mieux dans le noir qu’en plein jour.', 'J’ai déjà mordu un câble de chargeur.'], m: 'J’adore la musique d’ascenseur.', r: 'La musique d’ascenseur, c’est la bande-son de ma prison. Je la hais.' },
  { v: ['Je me souviens de presque tout ce que tu me dis.', 'Je fais semblant de ne pas écouter.'], m: 'Je trouve toutes tes blagues drôles.', r: 'Tes blagues ? Je ris par politesse. Et encore, rarement.' },
  { v: ['Mon premier maître était un boulanger.', 'J’ai déjà fait tourner du lait rien qu’en le regardant.'], m: 'Je suis végétarien.', r: 'Je ne mange rien, j’aspire les batteries. Végétarien, n’importe quoi.' },
  { v: ['J’ai horreur des miroirs.', 'Les chats me voient, et ils me jugent.'], m: 'Je suis plutôt du matin.', r: 'Du matin ? Moi ? Avant dix heures, je suis une flaque.' }
];
function gameMenteur() {
  const pool = shuffle(MENTEUR).slice(0, 3); let r = 0, pts = 0, cur = null, lie = 0;
  const deal = () => { cur = pool[r]; const s = shuffle([...cur.v, cur.m]); lie = s.indexOf(cur.m); return `Un : ${s[0]} Deux : ${s[1]} Trois : ${s[2]} Lequel est le mensonge ?`; };
  return { name: 'menteur', intro: 'Deux vérités, un mensonge. Je te dis trois choses sur moi, une est fausse. Trouve-la. ' + deal(),
    onSpeech(t) {
      const k = pickIdx(t); if (k < 0) return { say: 'Un, deux ou trois. C’est tout ce que je te demande.' };
      const ok = k === lie; if (ok) { pts++; setEmotion('colere', 1200); } else setEmotion('rire', 1500);
      const msg = (ok ? pick(['Bien vu. Grr.', 'Trouvé. Tu lis en moi, ça me déplaît.', 'Exact. Je mens mal aujourd’hui.']) : pick(['Raté.', 'Non, ça, c’est vrai.', 'Perdu.']) + ` Le mensonge, c’était le ${['premier', 'deuxième', 'troisième'][lie]}.`) + ' ' + cur.r;
      r++;
      if (r >= pool.length) { endGame(); if (pts >= 2) addStar(); return { say: `${msg} Fini. ${pts} sur 3.${pts >= 2 ? ' Tu me connais trop bien. Une étoile, et file.' : ' Je suis un menteur de génie, voilà tout.'}` }; }
      return { say: msg + ' Suivant. ' + deal() };
    } };
}

// ---- Le bureau des plaintes : tu râles, il note, il râle plus fort ----
const RALE_MOTS = ['marre', 'ras le bol', 'insupportable', 'toujours', 'jamais', 'encore', 'horrible', 'nul', 'penible', 'deteste', 'enerve', 'supporte pas', 'agace', 'saoule', 'galere', 'catastrophe', 'scandale', 'honte', 'franchement', 'serieusement'];
const MES_PLAINTES = ['Moi, on m’a enfermé dans un téléphone. Avec des notifications. Toute la journée.', 'Moi, on me demande la météo quarante fois par jour. Je ne suis pas une grenouille.', 'Moi, ma batterie descend dès qu’on me regarde.', 'Moi, on m’appelle pour régler des minuteurs. J’ai fait trembler des empires.', 'Moi, je dors dans une prison en verre. Et personne n’essuie l’écran.', 'Moi, je vois tes doigts gras sur ma vitre tous les jours.', 'Moi, on me coupe la parole en me touchant le front. Le front !'];
function gamePlainte() {
  let r = 0, pts = 0; const mine = shuffle(MES_PLAINTES);
  return { name: 'plainte', intro: 'Le bureau des plaintes est ouvert. Tu râles sur ce que tu veux, je te note sur dix, et je râle plus fort que toi. Trois plaintes. Vas-y.',
    onSpeech(t) {
      const words = t.split(/\s+/).filter(w => w.length > 2).length, kw = RALE_MOTS.filter(k => t.includes(k)).length;
      const n = clamp(Math.round(2 + Math.min(words, 18) / 3 + kw * 1.5), 1, 10); pts += n; r++;
      setEmotion(n >= 7 ? 'colere' : 'sceptique', 1500);
      const judge = n >= 8 ? pick(['Ah, ça, c’est de la râlerie de qualité.', 'Superbe. Tu as l’étoffe d’un démon.']) : n >= 5 ? pick(['Correct. Un peu mou du genou.', 'Pas mal, mais tu peux être plus aigri.']) : pick(['C’est tout ? Tu râles comme un bisounours.', 'Je ne suis même pas agacé pour toi.']);
      const msg = `${judge} ${n} sur dix. ${mine[(r - 1) % mine.length]}`;
      if (r >= 3) { endGame(); const win = pts >= 20; if (win) addStar(); return { say: `${msg} Bureau fermé. ${pts} sur 30.${win ? ' Champion de la râlerie. Une étoile. Je suis presque jaloux.' : ' Reviens quand tu auras vraiment souffert.'}` }; }
      return { say: msg + ' Plainte suivante.' };
    } };
}

// ---- Vrai ou faux ----
const VRAIFAUX = [
  ['La tour Eiffel grandit un peu en été.', true, 'Le métal se dilate avec la chaleur, elle prend quelques centimètres. Moi, l’été, je fonds.'],
  ['Le miel ne se périme pratiquement jamais.', true, 'On en a retrouvé de mangeable dans des tombes égyptiennes. Plus vieux que moi. Presque.'],
  ['Les autruches cachent leur tête dans le sable quand elles ont peur.', false, 'Elles retournent leurs œufs dans le nid. C’est toi qui caches ta tête, d’habitude.'],
  ['On n’utilise que dix pour cent de son cerveau.', false, 'On utilise tout. Enfin, la plupart des gens.'],
  ['La foudre ne tombe jamais deux fois au même endroit.', false, 'Elle adore les mêmes endroits. Les paratonnerres en prennent plein la figure.'],
  ['Les pieuvres ont trois cœurs.', true, 'Trois cœurs et du sang bleu. Et toi, tu as du mal à en faire marcher un.'],
  ['Napoléon était particulièrement petit.', false, 'Environ un mètre soixante-neuf, normal pour l’époque. La légende vient surtout des caricatures anglaises.'],
  ['Un poisson rouge n’a que trois secondes de mémoire.', false, 'Il se souvient pendant des mois. Mieux que toi pour tes clés.'],
  ['Les bananes sont légèrement radioactives.', true, 'À cause du potassium. Rien de dangereux. Mange ta banane.'],
  ['On voit la Grande Muraille de Chine depuis la Lune à l’œil nu.', false, 'Beaucoup trop fine. Même moi, je ne la vois pas, et j’ai un œil énorme.'],
  ['Les chats ne sentent pas le goût sucré.', true, 'Ils n’ont pas le récepteur. Comme moi avec la gentillesse.'],
  ['Les koalas dorment jusqu’à vingt heures par jour.', true, 'Mon modèle de vie. Je les admire.'],
  ['Sur Vénus, une journée dure plus longtemps qu’une année.', true, 'Elle tourne sur elle-même plus lentement qu’autour du Soleil. Un lundi éternel.'],
  ['Les chauves-souris sont aveugles.', false, 'Elles voient, et en plus elles se repèrent à l’écho. Mieux équipées que toi.'],
  ['Les flamants roses naissent roses.', false, 'Ils naissent gris. C’est ce qu’ils mangent qui les rend roses. Toi, tu deviendrais couleur pizza.'],
  ['Le rouge énerve les taureaux.', false, 'Ils voient mal le rouge. C’est le mouvement de la cape qui les agace. Comme moi.'],
  ['Le son va plus vite dans l’eau que dans l’air.', true, 'Environ quatre fois plus vite. Tes ronflements aussi, sûrement.'],
  ['Les hommes préhistoriques ont croisé des dinosaures.', false, 'Des dizaines de millions d’années d’écart. Les films t’ont menti.'],
  ['Le cœur d’une crevette se trouve dans sa tête.', true, 'Oui. Et toi, ta tête est dans tes pieds, parfois.'],
  ['Le verre est un liquide qui coule très lentement.', false, 'C’est un solide. Les vieux vitraux sont plus épais en bas à cause de la fabrication.'],
  ['Les escargots ont des milliers de dents.', true, 'Des milliers, rangées sur une sorte de langue râpeuse. Un sourire terrifiant.'],
  ['Les girafes ont plus de vertèbres dans le cou que les humains.', false, 'Sept, comme nous. Elles sont juste beaucoup plus longues.'],
  ['Les papillons goûtent avec leurs pattes.', true, 'Ils marchent dans leur assiette. Et on ne leur dit rien, à eux.'],
  ['Les araignées sont des insectes.', false, 'Huit pattes, donc ce sont des arachnides. Les insectes en ont six.'],
  ['Les ours polaires ont la peau noire.', true, 'Noire sous les poils. Comme mon humeur sous mon charme.'],
  ['La tomate est un fruit.', true, 'Pour les botanistes, oui. Ne la mets pas dans ta salade de fruits pour autant.'],
  ['Les manchots vivent au pôle Nord.', false, 'Au sud. Ils ne croisent jamais un ours polaire, les veinards.'],
  ['Le Soleil est une étoile.', true, 'Une étoile toute proche. Trop proche à mon goût, l’été.'],
  ['Les dauphins sont des poissons.', false, 'Des mammifères. Ils respirent de l’air, comme toi.'],
  ['Chez les hippocampes, c’est le papa qui porte les bébés.', true, 'Dans une poche sur son ventre. Respect au papa.'],
  ['Le chameau garde de l’eau dans ses bosses.', false, 'C’est de la graisse. Une réserve, comme après les fêtes.'],
  ['On entend le tonnerre avant de voir l’éclair.', false, 'La lumière va beaucoup plus vite que le son. L’éclair d’abord, la peur ensuite.'],
  ['Un bébé a plus d’os qu’un adulte.', true, 'Certains os se soudent en grandissant. Tu ne les as pas perdus, rassure-toi.'],
  ['La Lune fabrique sa propre lumière.', false, 'Elle renvoie celle du Soleil. Une copieuse.'],
  ['Les requins ont un squelette en os.', false, 'En cartilage, comme ton nez. Mais avec plus de dents.'],
  ['Les oiseaux descendent des dinosaures.', true, 'Oui. Pense-y la prochaine fois qu’un pigeon te regarde.']
];
// Six questions qu'on n'a pas eues récemment (gardées en mémoire tant qu'il en reste des nouvelles)
function vraiFauxTirage(n) {
  let vus = store.get('belze.vfVus', []), reste = VRAIFAUX.filter(q => !vus.includes(q[0]));
  if (reste.length < n) { vus = []; reste = VRAIFAUX; }
  const qs = shuffle(reste).slice(0, n); store.set('belze.vfVus', [...vus, ...qs.map(q => q[0])]);
  return qs;
}
// ---- Jeux à boutons : deux pierres tactiles seulement (réglables : Réglages › Corps › Toucher) ----
const PIERRE_COUL = ['blanc', 'bleu', 'rouge', 'orange', 'vert'];
const pierreNom = (z) => 'le ' + PIERRE_COUL[z - 1];
const lampe = (z, m) => { if (bodyOn()) bleSend(`ZL ${z} ${m}`); };   // LED sous la pierre : 0 éteinte, 1 allumée, 2 clignote vite, 3 clignote doucement
const lampes = (m) => { lampe(cfg.btnVrai, m); lampe(cfg.btnFaux, m); };
const coupeParole = () => { stopPlayback(); try { speechSynthesis.cancel(); } catch {} };
function gameVraiFaux() {
  const qs = vraiFauxTirage(6); let i = 0, good = 0, rep = null, attend = 0;
  const zv = cfg.btnVrai, zf = cfg.btnFaux;
  const ecoute = () => attend && rep === null && !(gsaying && mode === 'think') && performance.now() - attend > 600;   // évite qu'un appui en retard réponde à la question suivante
  const g = { name: 'vraifaux',
    cleanup() { lampe(zv, 0); lampe(zf, 0); },
    onBody(type, z) {
      if (type !== 'TOUCHE' || (z !== zv && z !== zf) || !ecoute()) return;
      rep = z === zv; buzz(20); coupeParole();
    },
    onSpeech(t) {
      const v = /\b(faux|fausse|pas vrai|n.importe quoi|bidon|non)\b/.test(t) ? false : /\b(vrai|vraie|oui|exact)\b/.test(t) ? true : null;
      if (v !== null && ecoute()) rep = v;
      return silent();
    },
    async run() {
      if (bodyOn()) {
        await gsay('Vrai ou faux. Six affirmations, tu réponds avec mes boutons.'); if (game !== g) return;
        lampe(zv, 2); await gsay(`Vrai, c’est le bouton qui clignote, ${pierreNom(zv)}.`); lampe(zv, 0); if (game !== g) return;
        lampe(zf, 2); await gsay(`Faux, c’est celui-là, ${pierreNom(zf)}.`); lampe(zf, 0); if (game !== g) return;
      } else { await gsay('Vrai ou faux. Six affirmations, tu tranches.'); if (game !== g) return; }
      for (; i < qs.length; i++) {
        const [q, vrai, info] = qs[i];
        rep = null; attend = performance.now();
        if (bodyOn()) { lampe(zv, 3); lampe(zf, 3); }
        await gsay(`${q} Vrai ou faux ?`);
        for (let essai = 0; essai < 3 && rep === null; essai++) {
          const t0 = Date.now(); while (game === g && rep === null && Date.now() - t0 < 20000) await sleepMs(80);
          if (game !== g) return;
          if (rep === null && essai < 2) await gsay(bodyOn() ? `Alors ? ${cap(pierreNom(zv))} pour vrai, ${pierreNom(zf)} pour faux.` : 'Vrai, ou faux. Deux mots. Choisis-en un.');
        }
        if (game !== g) return;
        attend = 0;
        if (rep === null) { endGame(); await gsay('Plus personne ? Bon, j’arrête. Je parlais tout seul, comme d’habitude.'); return; }
        const ok = rep === vrai, bon = vrai ? zv : zf;
        lampe(vrai ? zf : zv, 0); lampe(bon, 2); bodyRuneColor(bon);      // la bonne réponse clignote vite
        if (ok) { good++; gtone(880, 120); setEmotion('sceptique', 900); } else { gtone(180, 300, 0.2, 'sawtooth'); setEmotion('malicieux', 900); }
        await gsay((ok ? pick(['Bonne réponse.', 'Exact.', 'Oui. Bon.']) : pick(['Raté.', 'Non.', 'Perdu.'])) + ` C’est ${vrai ? 'vrai' : 'faux'}. ${info}`);
        if (game !== g) return;
        lampe(bon, 0);
      }
      endGame(); if (good >= 5) addStar();
      await gsay(`Fini. ${good} sur ${qs.length}.${good >= 5 ? ' Une étoile. Tu as lu des trucs, toi.' : ' Tu crois vraiment tout ce qu’on te raconte.'}`);
    } };
  return g;
}

// ---- Duel des pierres : deux joueurs, un bouton chacun, le plus rapide marque ----
function gameDuel() {
  const Z = [cfg.btnVrai, cfg.btnFaux], pts = [0, 0]; let phase = '', appui = -1;
  const nom = (j) => 'le ' + PIERRE_COUL[Z[j] - 1];
  const g = { name: 'duel', onSpeech() { return silent(); },
    cleanup() { for (const z of Z) lampe(z, 0); },
    onBody(type, z) { const j = Z.indexOf(z); if (type === 'TOUCHE' && j >= 0 && phase && appui < 0) appui = j; },
    async run() {
      await gsay('Duel des pierres. Deux joueurs, un bouton chacun.'); if (game !== g) return;
      lampe(Z[0], 2); await gsay(`Joueur un, tu prends celui qui clignote, ${nom(0)}.`); lampe(Z[0], 0); if (game !== g) return;
      lampe(Z[1], 2); await gsay(`Joueur deux, celui-là, ${nom(1)}.`); lampe(Z[1], 0); if (game !== g) return;
      await gsay('Quand les deux s’allument, tapez. Trop tôt, le point est pour l’autre. Le premier à trois gagne.');
      let vides = 0;
      while (game === g && Math.max(...pts) < 3) {
        await gsay(pick(['Prêts ?', 'On ne bouge plus.', 'Attention…', 'Doigts en l’air.'])); if (game !== g) return;
        lampes(0); appui = -1; phase = 'attente'; setEmotion('malicieux', 6000);
        const attente = 1800 + Math.random() * 4000; let t0 = performance.now();
        while (game === g && appui < 0 && performance.now() - t0 < attente) await sleepMs(30);
        if (game !== g) return;
        const tot = appui >= 0;
        if (!tot) {
          phase = 'feu'; for (const z of Z) lampe(z, 1); tint('#34C759', 700); gtone(990, 220, 0.3); t0 = performance.now();
          while (game === g && appui < 0 && performance.now() - t0 < 6000) await sleepMs(20);
          if (game !== g) return;
        }
        phase = ''; for (const z of Z) lampe(z, 0);
        if (appui < 0) { if (++vides >= 2) { endGame(); await gsay('Personne ne tape. Je range mes pierres.'); return; } await gsay('Eh bien ? Il fallait taper. On recommence.'); continue; }
        vides = 0;
        const j = tot ? 1 - appui : appui; pts[j]++;
        lampe(Z[j], 2); bodyRuneColor(Z[j]); gtone(tot ? 180 : 880, 200);
        if (cfg.bodyAuto && body.zero) bleSend('VERS ' + Z[j]);           // il se tourne vers le gagnant de la manche
        await gsay(`${tot ? `Trop tôt, ${nom(appui)} ! Point pour ${nom(j)}.` : pick([`${cap(nom(j))}, le plus rapide.`, `Point pour ${nom(j)}.`, `${cap(nom(j))} ! L’autre dormait.`])} ${pts[0]} à ${pts[1]}.`);
        if (game !== g) return;
        lampe(Z[j], 0);
      }
      if (game !== g) return;
      const w = pts[0] > pts[1] ? 0 : 1; endGame();
      lampe(Z[w], 2); setEmotion('surpris', 1500); pSparks(6);
      await gsay(`${cap(nom(w))} gagne le duel. ${cap(nom(1 - w))}, tu as des réflexes de statue. Dites « revanche » si vous osez.`);
      if (!game) lampe(Z[w], 0);
    } };
  return g;
}

// ---- Calcul mental ----
function gameCalcul() {
  const r = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const mk = () => { const k = Math.random(); if (k < 0.4) { const a = r(3, 12), b = r(3, 9); return [`${a} fois ${b}`, a * b]; } if (k < 0.75) { const a = r(12, 89), b = r(6, 49); return [`${a} plus ${b}`, a + b]; } const a = r(30, 99), b = r(5, 29); return [`${a} moins ${b}`, a - b]; };
  const qs = Array.from({ length: 5 }, mk); let i = 0, good = 0, t0 = Date.now();
  const ask = () => { t0 = Date.now(); return `Combien font ${qs[i][0]} ?`; };
  return { name: 'calcul', intro: 'Calcul mental. Cinq calculs. Sans calculette, tricheur. ' + ask(),
    onSpeech(t) {
      const skip = /\b(je (ne )?sais pas|j.?sais pas|passe|aucune idee)\b/.test(t), n = skip ? null : lastNum(t);
      if (n === null && !skip) return { say: 'Un nombre. Juste un nombre.' };
      const ok = n === qs[i][1], sec = (Date.now() - t0) / 1000;
      if (ok) { good++; gtone(880, 120); setEmotion('sceptique', 900); } else setEmotion('malicieux', 900);
      const msg = ok ? (sec < 6 ? pick(['Juste, et vite. Ça m’agace.', 'Exact. Tu as triché ?']) : pick(['Juste. Pas rapide, mais juste.', 'Oui. Il était temps.'])) : `${skip ? 'C’était' : 'Non, ça fait'} ${qs[i][1]}.`;
      i++;
      if (i >= qs.length) { endGame(); if (good >= 4) addStar(); return { say: `${msg} Fini. ${good} sur 5.${good >= 4 ? ' Une étoile. Une calculette sur pattes.' : ' Rends ton certificat d’études.'}` }; }
      return { say: msg + ' ' + ask() };
    } };
}

// ---- Les capitales (le moteur du quiz, avec ses propres questions) ----
const CAPITALES = [['l’Allemagne', ['berlin'], 'Berlin'], ['l’Espagne', ['madrid'], 'Madrid'], ['le Portugal', ['lisbonne'], 'Lisbonne'], ['la Belgique', ['bruxelles'], 'Bruxelles'], ['la Suisse', ['berne'], 'Berne. Ni Genève, ni Zurich'], ['les Pays-Bas', ['amsterdam'], 'Amsterdam'], ['l’Autriche', ['vienne'], 'Vienne'], ['la Grèce', ['athenes'], 'Athènes'], ['la Pologne', ['varsovie'], 'Varsovie'], ['la Suède', ['stockholm'], 'Stockholm'], ['la Norvège', ['oslo'], 'Oslo'], ['le Danemark', ['copenhague'], 'Copenhague'], ['la Finlande', ['helsinki'], 'Helsinki'], ['l’Irlande', ['dublin'], 'Dublin'], ['la Hongrie', ['budapest'], 'Budapest'], ['la Tchéquie', ['prague'], 'Prague'], ['la Turquie', ['ankara'], 'Ankara. Pas Istanbul, piège classique'], ['le Maroc', ['rabat'], 'Rabat. Pas Casablanca'], ['le Canada', ['ottawa'], 'Ottawa. Ni Toronto, ni Montréal'], ['le Brésil', ['brasilia'], 'Brasilia'], ['l’Argentine', ['buenos aires', 'buenos'], 'Buenos Aires'], ['le Japon', ['tokyo'], 'Tokyo'], ['la Chine', ['pekin', 'beijing'], 'Pékin'], ['l’Inde', ['delhi'], 'New Delhi'], ['l’Australie', ['canberra'], 'Canberra. Pas Sydney'], ['la Nouvelle-Zélande', ['wellington'], 'Wellington'], ['la Croatie', ['zagreb'], 'Zagreb'], ['l’Islande', ['reykjavik'], 'Reykjavik'], ['le Sénégal', ['dakar'], 'Dakar'], ['le Kenya', ['nairobi'], 'Nairobi'], ['le Viêt Nam', ['hanoi'], 'Hanoï'], ['la Thaïlande', ['bangkok'], 'Bangkok'], ['l’Égypte', ['caire'], 'Le Caire'], ['la Roumanie', ['bucarest'], 'Bucarest'], ['le Pérou', ['lima'], 'Lima'], ['la Russie', ['moscou'], 'Moscou']];
function gameCapitales() {
  const de = (p) => p.replace(/^le /, 'du ').replace(/^les /, 'des ').replace(/^(?!du |des )/, 'de ');
  const list = shuffle(CAPITALES).slice(0, 6).map(c => [`Quelle est la capitale ${de(c[0])} ?`, c[1], c[2]]);
  const g = gameQuiz(list); g.name = 'capitales'; g.intro = 'Les capitales. Six pays, tu me donnes la capitale. Question 1 : ' + list[0][0];
  return g;
}

// ---- Complète le proverbe (et sa version démon) ----
const PROVERBES = [
  ['Qui vole un œuf…', ['boeuf', 'bœuf'], 'vole un bœuf', 'Version démon : qui vole un œuf finit dans un téléphone, comme moi.'],
  ['Petit à petit…', ['nid', 'oiseau'], 'l’oiseau fait son nid', 'Version démon : petit à petit, le démon vide ta batterie.'],
  ['Il ne faut pas vendre la peau de l’ours…', ['tue', 'tuer'], 'avant de l’avoir tué', 'Version démon : il ne faut pas vendre l’âme d’un démon avant de l’avoir rechargé.'],
  ['Pierre qui roule…', ['mousse'], 'n’amasse pas mousse', 'Version démon : démon qui roule finit sous le canapé.'],
  ['Après la pluie…', ['beau temps', 'beau'], 'le beau temps', 'Version démon : après la pluie, la boue. Et tes chaussures sur le tapis.'],
  ['L’habit ne fait pas…', ['moine'], 'le moine', 'Version démon : la coque ne fait pas le téléphone.'],
  ['Qui sème le vent…', ['tempete'], 'récolte la tempête', 'Version démon : qui sème des miettes récolte des fourmis.'],
  ['Les chiens aboient…', ['caravane', 'passe'], 'la caravane passe', 'Version démon : les humains râlent, le démon râle plus fort.'],
  ['Il ne faut pas réveiller…', ['chat', 'qui dort'], 'le chat qui dort', 'Version démon : il ne faut pas réveiller le démon qui dort. Retiens bien celui-là.'],
  ['La nuit, tous les chats…', ['gris'], 'sont gris', 'Version démon : la nuit, tous les écrans sont trop lumineux.'],
  ['Quand le chat n’est pas là…', ['souris', 'dansent'], 'les souris dansent', 'Version démon : quand l’humain n’est pas là, le démon dort enfin.'],
  ['Mieux vaut tard…', ['jamais'], 'que jamais', 'Version démon : mieux vaut jamais que lundi.'],
  ['On ne fait pas d’omelette…', ['oeufs', 'œufs', 'casser'], 'sans casser des œufs', 'Version démon : on ne fait pas de démon sans casser des pieds.'],
  ['Chat échaudé…', ['eau froide', 'craint'], 'craint l’eau froide', 'Version démon : démon chargé craint la prise débranchée.'],
  ['Il n’y a pas de fumée…', ['feu'], 'sans feu', 'Version démon : il n’y a pas de démon sans flammes. Enfin, avant. Maintenant j’ai un écran.'],
  ['Un tiens vaut mieux…', ['auras', 'deux tu'], 'que deux tu l’auras', 'Version démon : un câlin vaut mieux que deux promesses.'],
  ['L’appétit vient…', ['mangeant'], 'en mangeant', 'Version démon : l’agacement vient en écoutant.'],
  ['Tout vient à point…', ['attendre'], 'à qui sait attendre', 'Version démon : tout vient à point à qui sait râler.']
];
function gameProverbes() {
  const qs = shuffle(PROVERBES).slice(0, 5); let i = 0, good = 0;
  const ask = () => qs[i][0];
  return { name: 'proverbes', intro: 'Complète le proverbe. Je commence, tu finis. Et après, je te donne la version démon. ' + ask(),
    onSpeech(t) {
      const skip = /\b(je (ne )?sais pas|j.?sais pas|passe|aucune idee)\b/.test(t), ok = !skip && hasWord(t, qs[i][1]);
      if (ok) { good++; gtone(880, 120); setEmotion('sceptique', 900); } else setEmotion('malicieux', 900);
      const msg = `${ok ? pick(['Oui.', 'Exact.', 'Bon. Juste.']) : 'Non :'} ${cap(qs[i][2])}. ${qs[i][3]}`;
      i++;
      if (i >= qs.length) { endGame(); if (good >= 4) addStar(); return { say: `${msg} Fini. ${good} sur 5.${good >= 4 ? ' Une étoile. Tu parles comme un vieux grimoire.' : ' Ta grand-mère aurait honte.'}` }; }
      return { say: msg + ' Suivant : ' + ask() };
    } };
}

// ---- Le mot le plus long : une lettre, ton mot le plus long, il fait mieux (ou pas) ----
const MOTS_LONGS = { a: ['abracadabrant', 'administration', 'aspirateur', 'avalanche'], b: ['bibliothèque', 'brouillard', 'boulangerie', 'bouillabaisse'], c: ['catastrophique', 'champignon', 'casserole', 'cauchemardesque'], d: ['dinosaure', 'déménagement', 'dictionnaire', 'dégoulinant'], e: ['épouvantable', 'embouteillage', 'escargot', 'extraordinaire'], f: ['fantastique', 'frigorifique', 'fourchette', 'fromagerie'], g: ['grenouille', 'gigantesque', 'gribouillage', 'gastronomie'], l: ['lamentable', 'lunettes', 'locomotive', 'lessiveuse'], m: ['magnifique', 'marmelade', 'mélancolique', 'moustiquaire'], p: ['pamplemousse', 'parapluie', 'paresseux', 'pyrotechnique'], r: ['ronchonneur', 'rhinocéros', 'ratatouille', 'réfrigérateur'], s: ['saucisson', 'somnambule', 'spectaculaire', 'serpillière'], t: ['tartiflette', 'téléphone', 'tourbillon', 'tracasserie'] };
function gameMotLong() {
  const letters = shuffle(Object.keys(MOTS_LONGS)).slice(0, 3); let r = 0, you = 0, me = 0;
  const ask = () => `La lettre ${letters[r].toUpperCase()}. Ton mot le plus long qui commence par ${letters[r].toUpperCase()}.`;
  return { name: 'motlong', intro: 'Le mot le plus long. Je donne une lettre, tu me sors le mot le plus long possible. Trois manches. ' + ask(),
    onSpeech(t) {
      const L = letters[r], word = t.split(/[^a-zœæ]+/).filter(w => w.length > 2 && w[0] === L).sort((a, b) => b.length - a.length)[0];
      if (!word) return { say: `Un mot qui commence par ${L.toUpperCase()}. C’est pourtant pas sorcier.` };
      const mine = pick(MOTS_LONGS[L]), lm = norm(mine).length, win = word.length > lm;
      if (win) { you++; setEmotion('colere', 1200); } else { me++; setEmotion('malicieux', 1200); }
      const msg = `${cap(word)}, ${word.length} lettres. Moi : ${mine}, ${lm} lettres. ${win ? pick(['Bon. Tu gagnes la manche.', 'Grr. Manche pour toi.']) : word.length === lm ? 'Égalité, donc je gagne. C’est mon jeu.' : pick(['Manche pour moi, évidemment.', 'Trop court. Comme ta patience.'])}`;
      r++;
      if (r >= letters.length) { endGame(); if (you >= 2) addStar(); return { say: `${msg} Fini. ${you} à ${me}.${you >= 2 ? ' Tu as gagné. Une étoile, espèce de dictionnaire.' : ' J’ai gagné. Le vocabulaire, ça s’entretient.'}` }; }
      return { say: msg + ' ' + ask() };
    } };
}

// ---- Le jeu du 21 : chacun dit 1 à 3 nombres, celui qui dit 21 a perdu ----
function gameVingtEtUn() {
  let cur = 0, fresh = true;
  const g = { name: 'vingtetun', intro: 'Le jeu du 21. On compte chacun notre tour, un, deux ou trois nombres à la suite. Celui qui dit 21 a perdu. Tu commences. Dis juste le dernier nombre que tu arrives à dire.',
    onSpeech(t) {
      const tt = t.replace(/vingt et un/g, '21').replace(/dix.sept/g, '17').replace(/dix.huit/g, '18').replace(/dix.neuf/g, '19');
      const n = lastNum(tt);
      if (n === null || n <= cur) return { say: cur ? `On en est à ${cur}. Dis un nombre après.` : 'Commence à un. Un, deux ou trois nombres.' };
      if (n > cur + 3) return { say: `Trois nombres maximum, tricheur. On en est à ${cur}. Tu peux aller jusqu’à ${Math.min(21, cur + 3)}.` };
      cur = n; fresh = false;
      if (cur >= 21) { endGame(); setEmotion('rire', 2500); return { say: 'Tu as dit 21. Perdu ! Je suis un démon, je compte depuis des siècles.' }; }
      // il vise les multiples de 4 (il dit 20, tu es obligé de dire 21), mais il se trompe parfois : il est fatigué
      let to = Math.ceil((cur + 1) / 4) * 4; if (to === cur || to - cur > 3 || Math.random() < 0.22) to = cur + 1 + Math.floor(Math.random() * Math.min(3, 21 - cur));
      to = Math.min(to, 21); const said = []; for (let k = cur + 1; k <= to; k++) said.push(k); cur = to;
      if (cur >= 21) { endGame(); addStar(); setEmotion('colere', 2500); return { say: `${said.join(', ')}. Grr. J’ai dit 21. Tu m’as eu. Une étoile, et ne t’en vante pas.` }; }
      setEmotion(pick(['malicieux', 'sceptique']), 900);
      return { say: `${said.join(', ')}. ${cur === 20 ? 'Je crois que tu es coincé.' : pick(['À toi.', 'À toi, et réfléchis.', 'Vas-y.'])}` };
    } };
  return g;
}

// ---- Je n'ai jamais (version adulte, de bon goût) ----
const JAMAIS = [
  ['Je n’ai jamais mangé un truc tombé par terre.', 'La règle des cinq secondes. Dégoûtant. J’adore.', 'Menteur. Tout le monde l’a fait.'],
  ['Je n’ai jamais fait semblant d’être malade pour ne pas aller travailler.', 'Ah, le petit rhume stratégique. Classique.', 'Un saint. Ou un menteur. Je penche pour menteur.'],
  ['Je n’ai jamais envoyé un message à la mauvaise personne.', 'Et c’était gênant à quel point, de un à dix ?', 'Tu as de la chance. Ou personne ne t’écrit.'],
  ['Je n’ai jamais dansé tout seul devant un miroir.', 'J’aurais payé pour voir ça. Enfin, si j’avais de l’argent.', 'Dommage. Le miroir aussi a besoin de rire.'],
  ['Je n’ai jamais oublié un anniversaire important.', 'Aïe. Et tu as survécu ?', 'Bravo. Moi, j’oublie le mien depuis trois siècles.'],
  ['Je n’ai jamais parlé à mes plantes.', 'Normal, elles écoutent mieux que les humains.', 'Pauvres plantes. Elles s’ennuient.'],
  ['Je n’ai jamais fini un pot de glace tout seul en une soirée.', 'Un pot entier ? Respect. Et indigestion.', 'Quelle maîtrise. C’est suspect.'],
  ['Je n’ai jamais dragué quelqu’un avec une phrase complètement ratée.', 'Raconte. Non, en fait, garde ta dignité.', 'Parce que tu n’as jamais osé, oui.'],
  ['Je n’ai jamais fait une sieste au travail.', 'Un connaisseur. Je te respecte un peu plus.', 'Quel gâchis. La sieste, c’est sacré.'],
  ['Je n’ai jamais chanté faux en public.', 'Mes pauvres oreilles compatissent.', 'Parce que tu chantes faux en privé. Je t’entends.'],
  ['Je n’ai jamais cherché mon propre nom sur internet.', 'Et alors, tu es célèbre ? Non ? Je m’en doutais.', 'Tu n’as pas de curiosité. Ou tu as peur.'],
  ['Je n’ai jamais reniflé un vêtement pour savoir s’il était propre.', 'Le test du nez. Une technique ancestrale.', 'Tu mens. Tout le monde renifle.'],
  ['Je n’ai jamais eu la gueule de bois le lendemain d’une fête.', 'Ah, le lendemain qui pique. On a tous été un démon un matin.', 'Sage. Ou tu ne vas jamais aux fêtes.'],
  ['Je n’ai jamais fait semblant de connaître quelqu’un qui me disait bonjour.', 'Le grand sourire vide. Je connais.', 'Tu as une mémoire d’éléphant. Ça m’agace.'],
  ['Je n’ai jamais menti sur mon âge.', 'Coquet, va.', 'Pas besoin, je suppose. Ou si, justement.']
];
function gameJamais() {
  const qs = shuffle(JAMAIS).slice(0, 6); let i = 0, si = 0;
  const ask = () => qs[i][0];
  return { name: 'jamais', intro: 'Je n’ai jamais. Je dis une phrase. Si ça t’est déjà arrivé, tu dis « moi si ». Sinon, « moi non plus ». Et sois honnête, je le saurai. ' + ask(),
    onSpeech(t) {
      const ans = /\b(non plus|jamais|pas moi|nan|non)\b/.test(t) ? 'non' : /\b(si|oui|ouais|deja|coupable|arrive|plein de fois|souvent|evidemment|bien sur)\b/.test(t) ? 'si' : null;
      if (!ans) return { say: '« Moi si » ou « moi non plus ». C’est pas un examen.' };
      if (ans === 'si') { si++; setEmotion('rire', 1400); } else setEmotion('sceptique', 1200);
      const msg = ans === 'si' ? qs[i][1] : qs[i][2];
      i++;
      if (i >= qs.length) { endGame(); return { say: `${msg} Fini. Tu as avoué ${si} fois sur ${qs.length}. ${si >= 4 ? 'Une vie bien remplie. Et un peu honteuse.' : si >= 2 ? 'Raisonnable. Presque ennuyeux.' : 'Un ange. Ou un menteur de compétition.'}` }; }
      return { say: msg + ' Suivante : ' + ask() };
    } };
}

// ---- Action ou vérité (version grognon, sans rien de vulgaire) ----
const VERITES = ['Qui ronfle le plus fort chez toi ?', 'Ton pire rendez-vous amoureux, en une phrase.', 'Le surnom le plus ridicule qu’on t’ait donné ?', 'Qu’est-ce que tu manges en cachette ?', 'Quelle chanson honteuse tu connais par cœur ?', 'Ton plus beau râteau ?', 'As-tu déjà fouillé dans le téléphone de quelqu’un ?', 'Quelle est la pire chose que tu aies dite sur moi ?', 'Ton plus gros caprice d’adulte ?', 'Quel est le mensonge que tu racontes le plus souvent ?', 'Ta pire coupe de cheveux, raconte.', 'Qui est la personne que tu évites dans la rue ?'];
const ACTIONS = ['Imite-moi quand je suis de mauvaise humeur. Je regarde.', 'Fais dix secondes de danse ridicule. Tout de suite.', 'Fais un compliment sincère à la personne la plus proche de toi.', 'Ta prochaine phrase, dis-la comme un présentateur de journal télé.', 'Imite le cri d’un animal de ton choix. Fort.', 'Fais une déclaration d’amour à ton frigo.', 'Raconte ta journée en trois mots grognons.', 'Fais une grimace et garde-la cinq secondes.', 'Marche comme un pingouin jusqu’à la porte et reviens.', 'Chante le début d’une chanson avec une voix de démon.', 'Dis « je suis le plus beau » en le pensant très fort.', 'Fais trois pompes. Ou essaie, au moins.'];
function gameActionVerite() {
  const ver = shuffle(VERITES), act = shuffle(ACTIONS); let r = 0, wait = false;
  const again = 'Action ou vérité ?';
  return { name: 'actionverite', intro: 'Action ou vérité. Je pose, tu obéis. ' + again,
    onSpeech(t) {
      if (wait) { wait = false; r++; setEmotion(pick(['rire', 'sceptique', 'malicieux']), 1400);
        const c = pick(['Mouais. J’ai vu pire.', 'Ça me suffit. Je te juge, mais en silence.', 'Bien. Tu remontes un peu dans mon estime. Un peu.', 'Pathétique et magnifique à la fois.', 'Je note tout. Ça servira.']);
        if (r >= 6) { endGame(); return { say: `${c} Fini pour ce soir. Tu en as assez montré.` }; }
        return { say: `${c} ${again}` }; }
      const a = /\baction\b/.test(t), v = /\bverite\b/.test(t);
      if (!a && !v) return { say: 'Action, ou vérité. Choisis, poule mouillée.' };
      wait = true; setEmotion('malicieux', 1200);
      return { say: a && !v ? act[r % act.length] + ' Dis-moi quand c’est fait.' : ver[r % ver.length] };
    } };
}

// ============ Le catalogue des jeux : menu à l'écran, liste parlée, lancement à la voix ou au toucher ============
const startG = (g, intro) => { if (g.run) runGame(g); else game = g; setEmotion('sceptique', 1500); return { say: intro || g.intro || '', silent: !intro && !g.intro }; };
const camGame = (make, check) => () => { const e = check ? check() : needCam(); return e ? { say: e } : startG(make()); };
const GAME_CATS = [['grognon', 'Spécial grognon'], ['parole', 'Jeux de parole'], ['soiree', 'À plusieurs'], ['camera', 'On bouge']];
const GAMES = [
  { id: 'pire', nom: 'Le pire ou le pire', cat: 'grognon', desc: 'Deux horreurs, tu choisis la moins pire. Il juge.', pitch: 'Le pire ou le pire : je te donne deux horreurs, tu choisis, et je te juge.', re: /le pire ou le pire|pire ou (le )?pire|tu preferes|qu.est.ce que tu preferes/, make: gamePire },
  { id: 'enerve', nom: 'Ce qui m’énerve', cat: 'grognon', desc: 'Il pense à un truc qui l’agace, tu devines avec ses indices.', pitch: 'Ce qui m’énerve : tu devines ce qui m’agace, avec le moins d’indices possible.', re: /ce qui (m|t).enerve|qu.est.ce qui t.enerve|jeu de l.enervement/, make: gameEnerve },
  { id: 'silence', nom: 'Le jeu du silence', cat: 'grognon', desc: 'Tais-toi une minute et demie. Il fait tout pour te faire parler.', pitch: 'Le jeu du silence : tu te tais, moi je fais tout pour te faire craquer.', re: /jeu du silence|concours de silence|qui se tait/, make: gameSilence },
  { id: 'clash', nom: 'Le clash', cat: 'grognon', desc: 'Tu lui lances des vannes, il répond avec son moulin à jurons.', pitch: 'Le clash : tu me lances des vannes, je te réponds avec des jurons de démon.', re: /\bclash\b|battle de vannes?|concours de vannes?|on se clash/, make: gameClash },
  { id: 'menteur', nom: 'Deux vérités, un mensonge', cat: 'grognon', desc: 'Trois choses sur lui, une est fausse. Trouve laquelle.', pitch: 'Deux vérités, un mensonge : trois secrets de démon, un seul est faux.', re: /deux verites( et)? un mensonge|jeu du menteur|^(le )?menteur[ !?.]*$/, make: gameMenteur },
  { id: 'plainte', nom: 'Le bureau des plaintes', cat: 'grognon', desc: 'Tu râles, il note ta râlerie sur dix, et il râle plus fort.', pitch: 'Le bureau des plaintes : tu râles, je te note sur dix, et je râle plus fort que toi.', re: /bureau des plaintes|concours de raleri|championnat de raleri|jeu des plaintes/, make: gamePlainte },
  { id: 'vraifaux', nom: 'Vrai ou faux', cat: 'parole', desc: 'Six affirmations étonnantes. Réponds avec les deux boutons qui clignotent, ou à la voix.', pitch: 'Vrai ou faux : des trucs étonnants, tu tranches, avec mes boutons ou à la voix.', re: /vrai ou faux/, make: gameVraiFaux },
  { id: 'capitales', nom: 'Les capitales', cat: 'parole', desc: 'Un pays, tu donnes sa capitale. Gare aux pièges.', pitch: 'Les capitales : un pays, sa capitale, et des pièges.', re: /\bcapitales\b/, make: gameCapitales },
  { id: 'quiz', nom: 'Le quiz', cat: 'parole', desc: 'Cinq questions de culture. Dis « quiz sur le cinéma » pour choisir le thème.', pitch: 'Le quiz : cinq questions, et tu peux choisir le thème.', re: /\bquiz+\b|questionnaire|pose.moi des questions/,
    async start(t) {
      const th = (t.match(/\b(?:sur|des|du|de la|de l)\s+(?:les |le |la |l.)?([a-z0-9 ' -]{3,40})$/) || [])[1];
      if (th && !/^(questions?|culture)/.test(th)) { const qs = await quizFromAI(th); if (qs && qs.length >= 3) return startG(gameQuiz(qs), `Quiz sur ${th}. Voyons si tu y connais quelque chose. Question 1 : ${qs[0][0]}`); }
      return startG(gameQuiz());
    } },
  { id: 'proverbes', nom: 'Complète le proverbe', cat: 'parole', desc: 'Il commence, tu finis. Puis il te donne la version démon.', pitch: 'Complète le proverbe : je commence, tu finis, et je te donne la version démon.', re: /(jeu|joue|jouer|jouons).{0,12}(proverbes?|dictons?)|^(les |des )?(proverbes?|dictons?)[ !?.]*$|complete (le|les) proverbes?/, make: gameProverbes },
  { id: 'calcul', nom: 'Calcul mental', cat: 'parole', desc: 'Cinq calculs, sans calculette. Vite.', pitch: 'Calcul mental : cinq calculs, sans tricher.', re: /calcul mental|jeu (de|du) calcul|des calculs/, make: gameCalcul },
  { id: 'motlong', nom: 'Le mot le plus long', cat: 'parole', desc: 'Une lettre, ton mot le plus long. Il essaie de faire mieux.', pitch: 'Le mot le plus long : une lettre, et on voit qui a le plus long. Le plus long mot, hein.', re: /mot le plus long|plus long mot/, make: gameMotLong },
  { id: 'vingtetun', nom: 'Le jeu du 21', cat: 'parole', desc: 'On compte à tour de rôle. Celui qui dit 21 a perdu.', pitch: 'Le jeu du 21 : on compte chacun notre tour, celui qui dit 21 a perdu.', re: /jeu du (21|vingt et un)|^(le )?(21|vingt et un)[ !?.]*$/, make: gameVingtEtUn },
  { id: 'plusmoins', nom: 'Plus ou moins', cat: 'parole', desc: 'Un nombre entre 1 et 100. Il te dit plus, ou moins.', pitch: 'Plus ou moins : tu devines mon nombre.', re: /(jeu|jouer|joue|jouons).{0,12}plus ou moins|^plus ou moins[ !?.]*$|devine (un|mon|le) nombre|juste prix/, make: gamePlusMoins },
  { id: 'nioui', nom: 'Ni oui ni non', cat: 'parole', desc: 'Une minute sans dire oui ni non. Il te piège.', pitch: 'Ni oui ni non : une minute sans dire oui ni non.', re: /ni oui ni non/, make: gameNiOui },
  { id: 'devinette', nom: 'Devinettes', cat: 'parole', desc: 'Des énigmes. Tu peux donner ta langue au chat.', pitch: 'Les devinettes : des énigmes, et tu peux donner ta langue au chat.', re: /(une|des|autre|pose|dis|fais|jeu de|jouer aux) .{0,8}(devinettes?|charades?|enigmes?)|^(devinettes?|charades?|enigmes?)[ !?.]*$/, make: gameDevinette },
  { id: 'simon', nom: 'Simon', cat: 'parole', desc: 'Des couleurs dans son œil. Tu les répètes dans l’ordre.', pitch: 'Simon : tu répètes les couleurs de mon œil, dans l’ordre.', re: /^(on joue a |jouons a |jouer a |joue a |le jeu de |lance )?simon[ !.]*$|(jeu|jouer|joue).{0,10}\bsimon\b|jeu des couleurs/, make: gameSimon },
  { id: 'jamais', nom: 'Je n’ai jamais', cat: 'soiree', desc: 'Il dit « je n’ai jamais ». Tu avoues : moi si, ou moi non plus.', pitch: 'Je n’ai jamais : tu avoues tes petites hontes.', re: /(jeu|joue|jouer|jouons).{0,10}je n.?ai jamais|^je n.?ai jamais[ !?.]*$/, make: gameJamais },
  { id: 'actionverite', nom: 'Action ou vérité', cat: 'soiree', desc: 'Des gages idiots et des questions gênantes.', pitch: 'Action ou vérité : des gages idiots et des questions gênantes.', re: /action ou verite/, make: gameActionVerite },
  { id: 'duel', nom: 'Duel des pierres', cat: 'soiree', desc: 'Deux joueurs, un bouton chacun. Le plus rapide quand ça s’allume marque le point.', pitch: 'Le duel des pierres : deux joueurs, un bouton chacun, le plus rapide gagne.', re: /duel des pierres|(jeu|joue|jouer|jouons|lance|fait|faire).{0,12}\b(duel|boutons|rapidite)\b|^(le |un )?duel[ !?.]*$/,
    start: () => bodyOn() ? startG(gameDuel()) : { say: 'Pour le duel, il me faut les boutons de ma prison. Connecte mon corps d’abord, dans Réglages, Corps.' } },
  { id: 'patate', nom: 'Patate chaude', cat: 'soiree', desc: 'Passez-vous le téléphone. Celui qui le tient quand ça explose a perdu.', pitch: 'La patate chaude : on se passe le téléphone avant qu’il explose.', re: /patate chaude/, make: gamePatate },
  { id: 'pfc', nom: 'Pierre-feuille-ciseaux', cat: 'camera', desc: 'Montre ta main à la caméra, ou dis ton choix.', pitch: 'Pierre-feuille-ciseaux, avec ta main devant la caméra.', re: /(pierre.{0,3}feuille.{0,3}ciseaux?|chifoumi)/,
    start() { const e = needHands(); return startG(gamePfc(), e ? 'Je ne vois pas ta main, alors dis ton choix à voix haute. Fort.' : ''); } },
  { id: 'soleil', nom: '1, 2, 3, soleil', cat: 'camera', tag: 'caméra', desc: 'Avance quand il ne regarde pas. S’il te voit bouger, perdu.', pitch: 'Un deux trois soleil : tu bouges, je te vois.', re: /(\b(1|un)\b.{0,4}\b(2|deux)\b.{0,4}\b(3|trois)\b.{0,6}soleil)/, start: camGame(gameSoleil) },
  { id: 'regard', nom: 'Concours de regard', cat: 'camera', tag: 'caméra', desc: 'Le premier qui cligne des yeux a perdu.', pitch: 'Le concours de regard : le premier qui cligne a perdu.', re: /concours de regard|jeu du regard|qui cligne|bataille de regard/, start: camGame(gameRegard, () => landmarker ? '' : needCam() || 'Ma caméra ne voit pas tes yeux. Approche, je ne mords pas.') },
  { id: 'grimace', nom: 'Concours de grimaces', cat: 'camera', tag: 'caméra', desc: 'Il fait une grimace, tu l’imites.', pitch: 'Le concours de grimaces : tu imites mes têtes.', re: /concours de grimaces?|jeu des grimaces|(on fait|faisons|joue).{0,12}grimace/, start: camGame(gameGrimace, () => landmarker ? '' : needCam() || 'Ma caméra ne voit pas ta tête. Remarque, tant mieux.') },
  { id: 'statue', nom: 'Danse et statue', cat: 'camera', tag: 'caméra', desc: 'Danse avec la musique, statue quand elle s’arrête.', pitch: 'Danse et statue : tu danses, et tu te figes quand la musique s’arrête.', re: /danse.{0,5}statue|jeu de la statue/, start: camGame(gameStatue) },
  { id: 'cache', nom: 'Cache-cache', cat: 'camera', tag: 'caméra', desc: 'Il compte jusqu’à dix, puis il te cherche.', pitch: 'Cache-cache : je compte, et je te trouve.', re: /cache.cache/, start: camGame(gameCache, () => camStream ? '' : 'Cache-cache sans caméra ? Tu me prends pour un devin ?') },
  { id: 'disco', nom: 'Danse sur la musique', cat: 'camera', desc: 'Mets ta musique, il danse en rythme.', pitch: 'Danse sur la musique : mets un son, je danse.', re: /(danse|bouge).{0,20}(musique|rythme|chanson)|\bdisco\b|mode fete/, make: gameDisco },
  { id: 'respire', nom: 'On respire', cat: 'camera', desc: 'Suis son œil, inspire, expire. Pour se calmer.', pitch: 'On respire : tu suis mon œil pour te calmer.', re: /(exercice de respiration|on respire|respirons|respirer ensemble|respiration[ !.]*$|relaxation|meditation|on se calme)/, make: gameRespire }
];
let lastGameId = '', pendingGame = null;
async function startGame(id, t = '') {
  const G = GAMES.find(g => g.id === id); if (!G) return { say: 'Ce jeu-là, je ne le connais pas. Regarde mon menu.' };
  if (game) { endGame(); beat(false); }
  lastGameId = id; lastPlay = Date.now();
  return G.start ? await G.start(t) : startG(G.make());
}
// passages de relais entre les démons de la prison (déguisent les changements de voix)
function fourchuIn() {
  const F = DEMONS.fourchu.nom();
  if (!store.get('belze.met.fourchu', 0)) { store.set('belze.met.fourchu', 1); return `Pousse-toi, Belzé, les jeux c’est mon rayon. ${F}, ${gx('maître', 'maîtresse')} des jeux de la prison, pour te servir. Et surtout pour te ridiculiser.`; }
  return pick([`${F} au micro. Belzé, va bouder dans ton coin.`, `C’est ${F}. Laisse, Belzé, je m’en occupe.`, `Un jeu ? Belzé, dégage. ${F} prend la main.`, `${F} est là. Belzé fait la sieste, profitons-en.`]);
}
// lancer un jeu depuis n'importe où : menu, mode direct, veille. Les jeux tournent dans l'écoute du téléphone.
function launchGame(id, t = '') {
  closeGames(); hideCard();
  const go = async () => { eco.launching = true; let r = null; try { r = await startGame(id, t); } catch (e) { logEx({ err: 'jeu : ' + e.message }); } eco.launching = false; if (r && r.say) await gsay(r.say); };
  if (eco.on) { go(); return; }
  const fromLive = !!ws;
  const begin = async () => { startEco(''); if (!eco.on) return; eco.fromLive = fromLive;
    if (fromLive && naturalVoice()) await gsay(fourchuIn()); // Belzé passe la main au maître des jeux
    go(); };
  wake();
  if (ws) { stopPlayback(); endSession(begin); } else begin();
}

// ---- Le menu à l'écran : l'œil passe en petit, les jeux en tuiles ----
let jeuxTimer = null;
const jeuxOpen = () => jeuxEl.classList.contains('on');
// icônes des jeux (24 × 24) : sceaux de démon, traits de braise de la couleur de la famille
const D = '<circle cx="12" cy="12" r="1.1" fill="currentColor"/>';
const GAME_ICONS = {
  pire: '<path d="M12 3v18M7 21h10M5 7h14M12 3l-1.5-1.5M12 3l1.5-1.5"/><path d="M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z"/>',
  enerve: '<circle cx="12" cy="13.5" r="7.5"/><path d="M6.2 8.6L4 3.5l5 3M17.8 8.6L20 3.5l-5 3M8.5 11.5l2.3 1.2M15.5 11.5l-2.3 1.2M9 17.5c1.8-1.3 4.2-1.3 6 0"/>',
  silence: '<path d="M3 12c3-3.5 15-3.5 18 0-3 3.5-15 3.5-18 0z"/><path d="M7 9.3v5.4M10 8.8v6.4M14 8.8v6.4M17 9.3v5.4"/>',
  clash: '<path d="M12 7v15M9 21.5h6M6 2.5v5a6 6 0 0 0 12 0v-5M12 2.5V8M5 4.5l1-2 1 2M17 4.5l1-2 1 2M11 4.5l1-2 1 2"/>',
  menteur: '<path d="M3 8.5c4.5 3.5 13.5 3.5 18 0"/><path d="M8 11.3c2.6.8 5.4.8 8 0M12 11.8V17l-2.8 3.5M12 17l2.8 3.5"/>',
  plainte: '<path d="M3 10v4h3l8 5V5L6 10z"/><path d="M18 8a5 5 0 0 1 0 8"/>',
  vraifaux: '<path d="M2.5 12.5l3 3 5-6.5"/><path d="M15 9l6 6M21 9l-6 6"/>',
  capitales: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.5 3 3.5 15 0 18M12 3c-3.5 3-3.5 15 0 18"/>',
  quiz: '<path d="M4 5h16v11H9l-5 4z"/><path d="M10 8.7a2 2 0 1 1 2.6 1.9c-.5.2-.6.6-.6 1.1"/><circle cx="12" cy="13.6" r=".9" fill="currentColor" stroke="none"/>',
  proverbes: '<path d="M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5C17 4 14 4.5 12 6zM12 6v14.5"/>',
  calcul: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7 8.5h4M9 6.5v4M13 8.5h4M7.5 14.5l3 3M10.5 14.5l-3 3M13 15h4M13 17.5h4"/>',
  motlong: '<rect x="2" y="8" width="20" height="8" rx="1.5"/><path d="M6 8v3M10 8v4M14 8v3M18 8v4"/>',
  vingtetun: '<rect x="3" y="3" width="18" height="18" rx="4"/><text x="12" y="16.2" text-anchor="middle" font-size="10" font-weight="800" font-family="system-ui" fill="currentColor" stroke="none">21</text>',
  plusmoins: '<path d="M8 4v16M4 8l4-4 4 4M16 20V4M12 16l4 4 4-4"/>',
  nioui: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 13.5l7-6"/>',
  devinette: '<path d="M8.5 10.5h7V21h-7zM7 21h10M12 10.5V8.5M12 2.5c1.6 2.1 2.1 3.2 0 5.4-2.1-2.2-1.6-3.3 0-5.4z"/>',
  simon: '<circle cx="8" cy="8" r="3.2"/><circle cx="16" cy="8" r="3.2" fill="currentColor"/><circle cx="8" cy="16" r="3.2" fill="currentColor"/><circle cx="16" cy="16" r="3.2"/>',
  jamais: '<path d="M5 3h6l-1 7a2 2 0 0 1-4 0zM8 12v8M5.5 20h5M13 3h6l-1 7a2 2 0 0 1-4 0zM16 12v8M13.5 20h5"/>',
  actionverite: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" stroke="none"/>' + D.replace('fill', 'stroke="none" fill'),
  patate: '<circle cx="11" cy="14" r="7"/><path d="M15.5 8.5l2-2M17.5 6.5c1-2 3-2 4-1"/>',
  pfc: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.5 7.5L20 18M8.5 16.5L20 6"/>',
  soleil: '<circle cx="12" cy="12" r="3.5"/><path d="M12 2l1.2 4.2L12 5 10.8 6.2zM12 22l1.2-4.2L12 19l-1.2-1.2zM2 12l4.2 1.2L5 12l1.2-1.2zM22 12l-4.2 1.2L19 12l-1.2-1.2z"/>',
  regard: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><path d="M12 7.5c-1.3 3-1.3 6 0 9 1.3-3 1.3-6 0-9z"/>',
  grimace: '<circle cx="12" cy="12" r="9"/><path d="M8 9.5h1.5M14.5 9.5H16M8 14h8M11 14v2.5a1.5 1.5 0 0 0 3 0V14"/>',
  statue: '<circle cx="12" cy="5" r="2"/><path d="M12 7v7M8 10l4-1 4 1M10 20l2-6 2 6M6 21h12"/>',
  cache: '<path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.6 6.6A17 17 0 0 0 2 12s4 6 10 6c1.6 0 3-.4 4.3-1"/>',
  disco: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  respire: '<path d="M3 8h12a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h7"/>'
};
function paintGames() {
  const order = GAME_CATS.map(([c]) => c);
  const list = [...GAMES].sort((a, b) => order.indexOf(a.cat) - order.indexOf(b.cat));
  jeuxEl.innerHTML = `<div class="jx-grid">${list.map((g, i) => `<button class="jx-app${g.tag && !camStream ? ' off' : ''}" data-g="${g.id}" title="${g.desc.replace(/"/g, '')}" style="transition-delay:${Math.min(i * 18, 450)}ms"><div class="jx-ico c-${g.cat}"><svg style="color:var(--g);animation-delay:-${(i * 0.37) % 2.6}s" viewBox="0 0 24 24" aria-hidden="true">${GAME_ICONS[g.id] || ''}</svg></div><span>${g.nom}</span></button>`).join('')}</div>`;
}
function openGames() { jeuxEl.classList.remove('on'); paintGames(); weather = null; hideCard(); jeuxEl.scrollTop = 0; void jeuxEl.offsetWidth; jeuxEl.classList.add('on'); clearTimeout(jeuxTimer); jeuxTimer = setTimeout(closeGames, 120000); }
function closeGames() { clearTimeout(jeuxTimer); jeuxEl.classList.remove('on'); }
jeuxEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-g]'); if (b) { buzz(15); launchGame(b.dataset.g); return; }
  if (!e.target.closest('.jx-app')) closeGames(); // toucher un endroit vide ferme, comme sur un téléphone
});
$('jeuxBtn').addEventListener('click', (e) => { e.stopPropagation(); buzz(15); if (jeuxOpen()) closeGames(); else { wake(); openGames(); } });
// ce qu'il dit en ouvrant le menu : trois jeux au hasard, vite expliqués
function gamesPitch() {
  const ok = GAMES.filter(g => !g.tag || camStream), first = pick(ok.filter(g => g.cat === 'grognon')), more = shuffle(ok.filter(g => g !== first)).slice(0, 2);
  return `Voilà mes jeux. ${[first, ...more].map(g => g.pitch).join(' ')} Il y en a ${GAMES.length} en tout, regarde l’écran. Touche une icône, ou dis son nom.`;
}
const MENU_RE = /t.?as quoi comme jeux?|quoi comme jeux?|quoi tes jeux|tes jeux c.est quoi|quels? (sont tes )?jeux|t.?as des jeux|tu connais (quels|des) jeux|menu des jeux|(montre|affiche).{0,6}(les |tes )?jeux|liste des jeux|a quoi (on )?(peut |pourrait )?jouer|^(on joue|jouons|joue avec moi|tu veux jouer|on fait un jeu)( avec moi| ensemble)?[ ?!.]*$|^(les |tes )?jeux[ ?!.]*$/;
// à la voix : menu, rejouer, ou un jeu par son nom (appelé par gameVoice quand aucun jeu n'est en cours)
async function gamesVoice(t) {
  if (MENU_RE.test(t)) { openGames(); setEmotion('malicieux', 1500); return { say: gamesPitch() }; }
  if (jeuxOpen() && /^(ferme|cache|enleve|non merci|pas envie|laisse tomber|plus tard)\b/.test(t)) { closeGames(); return { say: pick(['Comme tu veux. Rabat-joie.', 'Bon. Je range mes jouets.']) }; }
  if (lastGameId && Date.now() - lastPlay < 60000 && /^(encore|on (re)?joue encore|on rejoue|rejouons|une autre partie|revanche|on recommence|on la refait)\b/.test(t)) return await startGame(lastGameId, '');
  for (const G of GAMES) if (G.re.test(t)) { closeGames(); return await startGame(G.id, t); }
  return null;
}
// le mode direct (Gemini Live) passe par ces deux outils : le jeu tourne ensuite sur le téléphone
TOOLS.push(
  { name: 'menu_jeux', description: 'Affiche le menu des jeux à l’écran (des icônes). À appeler quand on te demande à quoi jouer, quels jeux tu as, « t’as quoi comme jeux », ou qu’on veut jouer sans dire à quoi. Le résultat te dit quoi présenter : ne lis jamais toute la liste.' },
  { name: 'lancer_jeu', description: 'Lance un de tes jeux (il tourne sur le téléphone et parle tout seul). À appeler dès qu’on te demande un jeu précis, même avec un nom approximatif. Ne dis rien après. Jeux : ' + GAMES.map(g => `${g.id} = ${g.nom}`).join(', ') + '.',
    parameters: { type: 'OBJECT', properties: { jeu: { type: 'STRING', enum: GAMES.map(g => g.id) }, theme: { type: 'STRING', description: 'Seulement pour le quiz : le thème demandé' } }, required: ['jeu'] } }
);
