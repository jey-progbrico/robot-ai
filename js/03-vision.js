// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Caméra & suivi du visage (sur le téléphone, gratuit) ============
const video = $('cam');
let detector = null, camStream = null, lastFace = null, landmarker = null, gestures = null, objects = null, visionLib = null, visionFiles = null;
const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14', MODELS = 'https://storage.googleapis.com/mediapipe-models';
async function startCamera() {
  if (cfg.camera === false) return;
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 }, audio: false });
    video.srcObject = camStream; await video.play();
    visionLib = await import(MP + '/vision_bundle.mjs');
    visionFiles = await visionLib.FilesetResolver.forVisionTasks(MP + '/wasm');
    try { // visage + expressions (jusqu'à 4 visages)
      for (const delegate of ['GPU', 'CPU']) { try { landmarker = await visionLib.FaceLandmarker.createFromOptions(visionFiles, { baseOptions: { modelAssetPath: MODELS + '/face_landmarker/face_landmarker/float16/1/face_landmarker.task', delegate }, runningMode: 'VIDEO', numFaces: 4, outputFaceBlendshapes: true }); break; } catch (e) { if (delegate === 'CPU') throw e; } }
    } catch (e) {
      detector = await visionLib.FaceDetector.createFromOptions(visionFiles, { baseOptions: { modelAssetPath: MODELS + '/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite', delegate: 'GPU' }, runningMode: 'VIDEO', minDetectionConfidence: 0.5 });
    }
    trackLoop(); loadExtraVision();
  } catch (e) { console.warn('Caméra / suivi indisponible', e); if (NATIVE && !camStream && !startCamera.again) { startCamera.again = true; setTimeout(startCamera, 4000); } } // appli : la première fois, l'autorisation arrive après la demande
}
function stopCamera() { if (camStream) camStream.getTracks().forEach(t => t.stop()); camStream = null; video.srcObject = null; }
async function loadExtraVision(why) {
  if (!visionLib) return;
  const make = async (Cls, urls, opts) => { let err; for (const u of urls) for (const delegate of ['GPU', 'CPU']) { try { return await Cls.createFromOptions(visionFiles, { baseOptions: { modelAssetPath: u, delegate }, runningMode: 'VIDEO', ...opts }); } catch (e) { err = e; } } throw err; };
  if ((cfg.seeGest || why === 'hands') && !gestures) try { gestures = await make(visionLib.GestureRecognizer, [MODELS + '/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task', 'https://storage.googleapis.com/mediapipe-tasks/gesture_recognizer/gesture_recognizer.task'], { numHands: 1, minHandDetectionConfidence: 0.4, minHandPresenceConfidence: 0.4, minTrackingConfidence: 0.4 }); } catch (e) { logEx({ err: 'gestes indisponibles : ' + String(e.message || e).slice(0, 80) }); }
  if (cfg.seeObj && !objects) try { objects = await make(visionLib.ObjectDetector, [MODELS + '/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite', MODELS + '/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite'], { scoreThreshold: 0.55, maxResults: 5 }); } catch (e) { logEx({ err: 'objets indisponibles : ' + String(e.message || e).slice(0, 80) }); }
}
let lastTrack = 0, helloAt = 0, lastGest = 0, lastObj = 0;
const HELLO_AWAY = 20000; // absence avant le « coucou » (ms)
const busy = () => mode === 'speak' || mode === 'think' || mode === 'connecting' || now0() < flashAt + 4000;
const now0 = () => performance.now();
const cool = {}; // temps de repos par réaction
const cooled = (k, ms) => { const t = now0(); if (cool[k] && t - cool[k] < ms) return false; cool[k] = t; return true; };
function trackLoop(now = performance.now()) {
  const sleeping = !awake || mode === 'off', every = deepSleep ? 1200 : sleeping ? 450 : (mode === 'sleep' && now - eye.faceSeen > 60000 ? 250 : 120);
  if ((landmarker || detector) && video.readyState >= 2 && now - lastTrack > every) {
    lastTrack = now;
    let faces = [];
    try {
      if (landmarker) {
        const r = landmarker.detectForVideo(video, now);
        faces = (r.faceLandmarks || []).map((lm, i) => { let x0 = 1, x1 = 0, y0 = 1, y1 = 0; for (const p of lm) { if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
          const bs = {}; ((r.faceBlendshapes && r.faceBlendshapes[i] && r.faceBlendshapes[i].categories) || []).forEach(c => bs[c.categoryName] = c.score);
          return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, bs }; }).sort((a, b) => b.w - a.w);
      } else {
        const r = detector.detectForVideo(video, now);
        faces = (r.detections || []).map(d => { const b = d.boundingBox; return { cx: (b.originX + b.width / 2) / video.videoWidth, cy: (b.originY + b.height / 2) / video.videoHeight, w: b.width / video.videoWidth, bs: null }; });
      }
    } catch {}
    const f = faces[0];
    if (f) {
      eye.tx = clamp((0.5 - f.cx) * 2.2 * (cfg.mirror ? -1 : 1), -1, 1); eye.ty = clamp((f.cy - 0.45) * 2, -1, 1);
      const away = now - eye.faceSeen, back = eye.faceSeen > 0 && away > HELLO_AWAY && now - helloAt > 45000;
      if (back && mode === 'sleep' && !deepSleep) { awake = true; stim(); helloAt = now; setEmotion('content', 1800); eye.hop = now; say(pick(['Ah. Te revoilà.', 'Tiens, le retour du fugitif.', 'Je commençais presque à être bien.']), 2000); }
      else if (!awake && mode === 'sleep') { if (!deepSleep) wake(); }
      else stim();
      if (!eye.faceSince || away > 3000) eye.faceSince = now;
      eye.faceSeen = now; lastFace = { x: eye.tx, y: eye.ty, size: f.w, t: now };
      followStep();
      if (f.bs) noteMouth(f.bs, now);
      if (awake && f.bs && (cfg.seeExpr || game)) reactExpression(f.bs, now);
    }
    if (awake) seePeople(faces.length, now);
    // mains : environ 5 fois par seconde, seulement éveillé
    if (gestures && (cfg.seeGest || (game && game.hands)) && awake && now - lastGest > 200) { lastGest = now; try { reactGesture(gestures.recognizeForVideo(video, now + 1), now); } catch {} }
    // objets et animaux : toutes les 3 s
    if (objects && cfg.seeObj && awake && !busy() && now - lastObj > 3000) { lastObj = now; try { reactObjects(objects.detectForVideo(video, now + 2)); } catch {} }
  }
  requestAnimationFrame(trackLoop);
}
// ---- Expressions du visage (sourire, surprise, bâillement, clin d'œil, sourcils froncés) ----
let jawSince = 0, winkFrames = 0;
// La bouche de la personne bouge-t-elle ? Sert à savoir qu'elle a fini de parler même si la télé parle encore.
let mouthPrev = 0, mouthMovedAt = 0, mouthSeenAt = 0;
function noteMouth(b, now) {
  const m = (b.jawOpen || 0) + (b.mouthFunnel || 0) * 0.5 + (b.mouthPucker || 0) * 0.5 + (b.mouthLowerDownLeft || 0) * 0.5 + (b.mouthLowerDownRight || 0) * 0.5;
  if (Math.abs(m - mouthPrev) > 0.05) mouthMovedAt = now;
  mouthPrev = m; mouthSeenAt = now; lastBS = b; lastBSAt = now;
}
function reactExpression(b, now) {
  lastBS = b; lastBSAt = now; if (game) return;
  if (busy()) return;
  const smile = ((b.mouthSmileLeft || 0) + (b.mouthSmileRight || 0)) / 2, jaw = b.jawOpen || 0, brow = b.browInnerUp || 0;
  const frown = ((b.browDownLeft || 0) + (b.browDownRight || 0)) / 2, bl = b.eyeBlinkLeft || 0, br = b.eyeBlinkRight || 0;
  if (jaw > 0.55) { if (!jawSince) jawSince = now; } else jawSince = 0;
  winkFrames = (Math.abs(bl - br) > 0.45 && Math.max(bl, br) > 0.6) ? winkFrames + 1 : 0;
  if (winkFrames >= 2 && cooled('wink', 4000)) { eye.winkSide = bl > br ? 'L' : 'R'; eye.winkUntil = now + 600; setEmotion('malicieux', 1500); return; }
  if (jawSince && now - jawSince > 1400 && cooled('yawn', 30000)) { jawSince = 0; setEmotion('fatigue', 3500); say(pick(['Arrête de bâiller, c’est contagieux, bon sang.', 'Ferme ta bouche, je vois tes amygdales.']), 2200); return; }
  if (jaw > 0.45 && brow > 0.45 && cooled('surp', 8000)) { setEmotion('surpris', 1500); eye.hop = now; return; }
  if (smile > 0.55 && cooled('smile', 7000)) { setEmotion('content', 2200); if (Math.random() < 0.3) pSparks(3); return; }
  if (frown > 0.55 && cooled('frown', 15000)) { setEmotion('confus', 2200); }
}
// ---- Mains : coucou, pouce, main ouverte, V, poing, doigt levé, « je t'aime » ----
let gestName = '', gestSince = 0, palmX = [];
function countFingers(lm) {
  if (!lm || lm.length < 21) return -1;
  const d = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
  let n = 0; for (const [tip, pip] of [[8, 6], [12, 10], [16, 14], [20, 18]]) if (d(tip, 0) > d(pip, 0) * 1.12) n++;
  if (d(4, 17) > d(3, 17) * 1.08 && d(4, 5) > d(3, 5) && d(4, 9) > d(5, 9) * 0.9) n++;
  return n;
}
let gestSeen = 0;
function reactGesture(r, now) {
  const g = r && r.gestures && r.gestures[0] && r.gestures[0][0], lm = r && r.landmarks && r.landmarks[0];
  // seuil plus bas pour le poing (souvent reconnu avec peu de confiance), et repli : main vue sans aucun doigt tendu = poing
  let name = g && g.score > (g.categoryName === 'Closed_Fist' ? 0.4 : 0.6) ? g.categoryName : 'None';
  const fingers = lm ? countFingers(lm) : -1;
  if (name === 'None' && lm && fingers === 0) name = 'Closed_Fist';
  const wrist = lm && lm[0];
  if (lm) lastHand = { name, t: now, fingers };
  if (game) return;
  // une image ratée au milieu d'un geste ne remet pas le compteur à zéro
  if (name === 'None' && gestName !== 'None' && now - gestSeen < 450) return;
  if (name !== 'None') gestSeen = now;
  if (name !== gestName) { gestName = name; gestSince = now; palmX = []; }
  if (name === 'Open_Palm' && wrist) { palmX.push(wrist.x); if (palmX.length > 12) palmX.shift(); }
  const held = now - gestSince;
  if (name === 'Open_Palm') {
    if (mode === 'speak' && held > 500 && cooled('palm', 2500)) { stopPlayback(); try { speechSynthesis.cancel(); } catch {} setEmotion('surpris', 900); if (eco.on) setTimeout(() => { if (eco.on) ecoListen(); }, 300); return; }
    let turns = 0; for (let i = 2; i < palmX.length; i++) if ((palmX[i] - palmX[i - 1]) * (palmX[i - 1] - palmX[i - 2]) < 0 && Math.abs(palmX[i] - palmX[i - 1]) > 0.015) turns++;
    if (turns >= 2 && !busy() && cooled('wave', 15000)) { palmX = []; setEmotion('content', 2000); eye.hop = now; say(pick(['Oui, oui, je t’ai vu.', 'Coucou, coucou. Voilà, t’es content ?', 'Range ta main, on n’est pas sur un quai de gare.']), 2000); }
    return;
  }
  if (busy() || held < (name === 'Closed_Fist' ? 350 : 600)) return;
  if (name === 'Thumb_Up' && eco.on && mode === 'listen' && held > 400 && cooled('thumbSend', 3000) && ecoSendNow()) return;
  if (name === 'Thumb_Up' && cooled('thumb', 8000)) { setEmotion('content', 2000); showSym('ok', 1200); }
  else if (name === 'Thumb_Down' && cooled('thumbd', 8000)) { setEmotion('triste', 2000); }
  else if (name === 'ILoveYou' && cooled('love', 10000)) { setEmotion('amoureux', 2500); pHearts && pHearts(4); }
  else if (name === 'Closed_Fist' && cooled('fist', 10000)) { setEmotion('surpris', 500); eye.hop = now; setTimeout(() => { setEmotion('malicieux', 1500); say(pick(['Check. Doucement, je suis fragile.', 'Poing contre écran. Quelle intimité.']), 1800); }, 500); }
  else if (name === 'Pointing_Up' && cooled('point', 10000)) { setEmotion('reflechit', 1800); eye.ty = -0.9; }
  else if (name === 'Victory' && held > 1000 && cooled('victory', 25000) && mode === 'sleep') { say('Une photo ? Bon. Essaie d’avoir l’air intelligent.', 2000); takePhoto(); }
}
// ---- Visite, départ ----
let faceCount = 0, faceCountSince = 0, alone = 0, presentSince = 0;
function seePeople(n, now) {
  if (n !== faceCount) { faceCount = n; faceCountSince = now; }
  const stable = now - faceCountSince > 900;
  if (n >= 1 && !presentSince) presentSince = now;
  if (!stable) return;
  if (n <= 1) alone = alone || now;
  if (cfg.seeVisit && n >= 2 && alone && now - alone > 20000 && !busy() && cooled('visit', 180000)) { alone = 0; setEmotion('surpris', 900); eye.hop = now; setTimeout(() => { setEmotion('content', 2000); say(pick(['Super, du monde. Personne ne m’a prévenu.', 'Bonjour la compagnie. Essuyez vos pieds.', 'Encore des gens. Formidable.']), 2200); }, 800); }
  if (n >= 2) alone = 0;
  if (cfg.seeVisit && n === 0 && presentSince && now - presentSince > 15000 && !busy() && cooled('leave', 120000)) { presentSince = 0; setTimeout(() => { if (faceCount === 0 && !busy()) setEmotion('triste', 1800); }, 1500); }
  if (n === 0) presentSince = 0;
}
// ---- Objets et animaux ----
const OBJ_FR = { cat: ['Un chat. Lui au moins, il me comprend.', 'Le chat. Mon seul vrai collègue.'], dog: ['Un chien. Qu’il ne bave pas sur mon écran.', 'Oh non, un toutou plein de poils.'], bird: ['Un oiseau ? Qu’il ne fiente pas sur moi.'], cup: ['Encore un café ? Tu vas trembler comme une feuille.', 'Et moi, on m’offre rien ?'], 'cell phone': ['Un autre téléphone ? Il y a un démon dedans aussi ? Non ? Alors range-le.'], book: ['Tu lis ? Miracle.'], laptop: ['Ah, le travail. Bon courage, moi je regarde.'], 'teddy bear': ['Une peluche ? À ton âge ?'], banana: ['Une banane. Je ne ferai aucune blague. Si, peut-être une.'], apple: ['Une pomme. Que c’est sain, que c’est triste.'], pizza: ['De la pizza, et pas une part pour moi.'], cake: ['Du gâteau ! Et pour ma pomme, que dalle.'], scissors: ['Pose ces ciseaux, tu me fais peur.'], bottle: ['Bois un coup, t’as une tête de cactus.'], 'wine glass': ['Santé. Pas trop, hein, après tu chantes.'], remote: ['La télécommande. Adieu, conversation.'] };
function reactObjects(r) {
  const seen = (r.detections || []).map(d => d.categories && d.categories[0]).filter(c => c && OBJ_FR[c.categoryName]);
  if (!seen.length || !cooled('objAny', 120000)) return;
  const c = seen.find(x => cooled('obj_' + x.categoryName, 600000));
  if (!c) { cool.objAny = 0; return; }
  const animal = ['cat', 'dog', 'bird'].includes(c.categoryName);
  setEmotion(animal ? 'amoureux' : 'surpris', 1800); eye.hop = performance.now(); say(pick(OBJ_FR[c.categoryName]), 1800);
}
// ---- Mouvement et lumière : une vignette de 32 × 24 pixels, 4 fois par seconde (très léger) ----
const tiny = document.createElement('canvas'); tiny.width = 32; tiny.height = 24; const tctx = tiny.getContext('2d', { willReadFrequently: true });
let prevPix = null, lumaHist = [], darkSince = 0, glanceUntil = 0;
setInterval(() => {
  if (!camStream || video.readyState < 2 || document.visibilityState !== 'visible') return;
  tctx.drawImage(video, 0, 0, 32, 24); const px = tctx.getImageData(0, 0, 32, 24).data, now = performance.now();
  let luma = 0, moved = 0, mx = 0; const cur = new Uint8Array(768);
  for (let i = 0, k = 0; i < px.length; i += 4, k++) { const l = (px[i] * 3 + px[i + 1] * 6 + px[i + 2]) / 10; cur[k] = l; luma += l; if (prevPix && Math.abs(l - prevPix[k]) > 28) { moved++; mx += k % 32; } }
  luma /= 768; prevPix = cur; motionNow = moved;
  lumaHist.push(luma); if (lumaHist.length > 12) lumaHist.shift();
  const base = lumaHist[0];
  if (cfg.seeLight) {
    if (luma < 22 && base > 55) darkSince = darkSince || now;
    if (darkSince && luma < 22 && now - darkSince > 1200 && awake && mode === 'sleep' && cooled('dark', 60000)) { darkSince = 0; setEmotion('fatigue', 2500); say('Enfin le noir. Bonne nuit, et pas un bruit.', 2000); setTimeout(() => { if (mode === 'sleep') { awake = false; stim(); } }, 2500); }
    if (luma >= 22) darkSince = 0;
    if (luma > 60 && base < 25 && !awake && !deepSleep && cooled('light', 20000)) { wake(); setEmotion('surpris', 900) }
  }
  if (cfg.seeMove && awake && mode === 'sleep' && now - eye.faceSeen > 1500 && moved > 25 && moved < 500) {
    eye.tx = clamp((0.5 - (mx / moved) / 32) * 2.2 * (cfg.mirror ? -1 : 1), -1, 1); eye.ty = 0; glanceUntil = now + 1200; stim();
  }
}, 250);
// ---- Commentaires spontanés par l'IA (option, désactivée par défaut) ----
let lastAiLook = Date.now();
async function blurt(text) {
  if (mode !== 'sleep' || !awake) return;
  ensurePlay(); await initDroid(); mode = 'speak'; moodFrom(text);
  // en mode direct (celui que Jérémy préfère), ses phrases spontanées prennent la même voix naturelle ; sinon Pierre / Siwis
  if (!cfg.eco && (cfg.keyFree || cfg.apiKey)) { try { await naturalSay(text); if (mode === 'speak') mode = 'sleep'; return; } catch (e) { logEx({ err: 'voix naturelle : ' + e.message }); } }
  try { if (voiceReady()) { playBuf(await piperBuf(text)); await waitSpoken(); } else say(text, 3000); } catch { say(text, 3000); }
  if (mode === 'speak') mode = 'sleep';
}
setInterval(async () => {
  if (!cfg.seeAI || !camStream || mode !== 'sleep' || !awake || deepSleep) return;
  if (Date.now() - lastAiLook < (cfg.seeAIMin || 10) * 60000) return;
  if (performance.now() - eye.faceSeen > 30000) return; // seulement s'il y a quelqu'un
  const h = new Date().getHours(); if (h >= 23 || h < 7) return;
  lastAiLook = Date.now(); const img = grabFrame(); if (!img) return;
  const r = await visionAsk("Fais une remarque spontanée, gentille et curieuse sur ce que tu vois (une seule phrase, 14 mots maximum), comme un démon enfermé dans un téléphone qui observe la pièce. S'il n'y a rien d'intéressant, réponds seulement : RIEN.", img);
  logEx({ heard: '(coup d’œil spontané)', tier: r.tier || 0, who: r.who || 'Téléphone', model: r.model || '', cost: r.cost || 0, err: r.err, reply: r.say });
  if (r.tier) addSpend(r.tier, r.cost || 0);
  if (!r.err && r.say && !/^\W*rien\W*$/i.test(r.say)) blurt(r.say.replace(/\bRIEN\b/g, '').trim());
}, 30000);
// ---- Prendre une photo : compte à rebours dans les yeux, flash, déclic, enregistrement ----
const PHOTO_RE = /\b(prends?|prendre|fais|faire|tire|tirer)[ -](moi |nous |moi en |nous en |en )?(une |la |un |)(photo|selfie|portrait)\b(?! (de|du|des) )|\bsouris(ez)?\b.*photo|\bclic clac\b/;
let flashAt = 0;
function shutter() {
  ensurePlay(); const t = playCtx.currentTime + 0.01, out = playCtx.createGain(); out.gain.value = 0.5; out.connect(playCtx.destination);
  for (const [dt, dur, f] of [[0, 0.035, 3200], [0.085, 0.05, 1800]]) {
    const n = playCtx.createBuffer(1, Math.round(playCtx.sampleRate * dur), playCtx.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const src = playCtx.createBufferSource(), bp = playCtx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 0.8;
    src.buffer = n; src.connect(bp); bp.connect(out); src.start(t + dt);
  }
}
const wait = (ms) => new Promise(r => setTimeout(r, ms));
async function takePhoto() {
  const track = camStream && camStream.getVideoTracks()[0];
  if (!track || track.readyState !== 'live') return false;
  setEmotion('content', 4000);
  for (const n of [3, 2, 1]) { showSym('n' + n, 700); await wait(700); }
  let blob = null;
  try { if ('ImageCapture' in window) blob = await Promise.race([new ImageCapture(track).takePhoto(), wait(2500).then(() => null)]); } catch {}
  if (!blob && video.videoWidth) { const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight; c.getContext('2d').drawImage(video, 0, 0); blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92)); }
  flashAt = performance.now(); shutter(); if (navigator.vibrate) navigator.vibrate(30);
  if (!blob) return false;
  const d = new Date(), p = (x) => String(x).padStart(2, '0');
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `Belze_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.jpg`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  await wait(250); eye.winkSide = 'R'; eye.winkUntil = performance.now() + 650; setEmotion('malicieux', 1600); pSparks(6);
  await wait(700); showSym('ok', 1200);
  return true;
}
function grabFrame() {
  if (!video.videoWidth) return null;
  const c = document.createElement('canvas'); const s = Math.min(1, 640 / video.videoWidth);
  c.width = video.videoWidth * s; c.height = video.videoHeight * s;
  c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.75).split(',')[1];
}
