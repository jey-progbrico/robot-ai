// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Éléments ============
const $ = (id) => document.getElementById(id);
const canvas = $('eyes'), ctx = canvas.getContext('2d');
const statusEl = $('status'), subsEl = $('subs'), cardEl = $('card'), timerEl = $('timer');
const setStatus = (t) => { statusEl.textContent = t || ''; };
const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
function mix(hex, to, k) { // mélange une couleur vers le blanc (to=255) ou le noir (to=0)
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return `rgb(${Math.round(lerp(r, to, k))},${Math.round(lerp(g, to, k))},${Math.round(lerp(b, to, k))})`;
}

// ============ Le visage ============
// open : ouverture des yeux · happy : yeux en « ^ » · brow : sourcils (+ fâché, − triste) · mouth : sourire (+) / moue (−) · mo : bouche ouverte
const EMO = {
  neutre:    { open: 1.00, happy: 0, brow: 0,    browY: 0,     mouth: 0.15, mo: 0,    pupil: 1.0 },
  content:   { open: 1.00, happy: 1, brow: 0,    browY: -0.08, mouth: 0.75, mo: 0.12, pupil: 1.0 },
  rire:      { open: 1.00, happy: 1, brow: 0,    browY: -0.15, mouth: 0.85, mo: 0.55, pupil: 1.0, blush: 1 },
  triste:    { open: 0.80, happy: 0, brow: -0.6, browY: 0.04,  mouth: -0.55, mo: 0,   pupil: 1.1, color: '#6FA8FF' },
  surpris:   { open: 1.25, happy: 0, brow: 0,    browY: -0.32, mouth: 0,    mo: 0.5,  pupil: 0.6 },
  colere:    { open: 0.72, happy: 0, brow: 0.7,  browY: 0.12,  mouth: -0.45, mo: 0.1, pupil: 0.8, color: '#FF5A4A' },
  fatigue:   { open: 0.30, happy: 0, brow: -0.15, browY: 0.16, mouth: 0,    mo: 0.1,  pupil: 1.0 },
  amoureux:  { open: 1.00, happy: 0, brow: 0,    browY: -0.1,  mouth: 0.8,  mo: 0.1,  pupil: 1.0, color: '#FF4F8B', heart: 1, blush: 1 },
  malicieux: { open: 0.62, happy: 0, brow: 0.35, browY: 0.02,  mouth: 0.5,  mo: 0,    pupil: 0.9, asym: 1, smirk: 1, color: '#C08CFF' },
  reflechit: { open: 0.85, happy: 0, brow: 0.1,  browY: -0.05, mouth: 0.05, mo: 0,    pupil: 0.9, asym: 1, lookUp: 1 },
  etourdi:   { open: 1.00, happy: 0, brow: -0.2, browY: -0.1,  mouth: -0.1, mo: 0.1,  pupil: 1.0, spiral: 1, wavy: 1, color: '#9FF5C8' },
  confus:    { open: 0.90, happy: 0, brow: -0.3, browY: -0.1,  mouth: -0.15, mo: 0,   pupil: 0.8, asym: 1, wavy: 1 },
  sceptique: { open: 0.70, happy: 0, brow: 0.25, browY: 0,     mouth: 0,    mo: 0,    pupil: 0.9, asym: 1, smirk: 1 },
  dort:      { open: 0.02, happy: 0, brow: -0.1, browY: 0.2,   mouth: 0,    mo: 0,    pupil: 1.0, dim: 1 }
};
const NUM = ['open', 'happy', 'brow', 'browY', 'mouth', 'mo', 'pupil'];
let awake = true, lastStim = 0, nextIdle = 0, deepSleep = false;
const eye = { hop: 0, wiggle: 0, jitterUntil: 0, tiltX: 0, tiltY: 0, lookX: 0, lookY: 0, tx: 0, ty: 0, blink: 0, nextBlink: 0, winkUntil: 0, winkSide: 'L',
  sym: '', symUntil: 0, thinkAt: 0, emo: 'dort', emoUntil: 0, cur: { ...EMO.dort }, level: 0, mic: 0, faceSeen: 0, wanderAt: 0, face: { x: 0, y: 0, W: 100, H: 120, gap: 80 } };
let mode = 'off'; // off | sleep | connecting | listen | think | speak
function showSym(name, ms = 1300) { eye.sym = name; eye.symUntil = performance.now() + ms; }
function setEmotion(name, ms = 2500) { if (!EMO[name]) return; eye.emo = name; eye.emoUntil = performance.now() + ms; try { bodyEmotion(name); } catch {} }
function baseEmotion() {
  if (mode === 'off' || (mode === 'sleep' && !awake)) return 'dort';
  if (mode === 'think' || mode === 'connecting') return 'reflechit';
  return 'neutre';
}
function resize() { const r = window.devicePixelRatio || 1; canvas.width = innerWidth * r; canvas.height = innerHeight * r; ctx.setTransform(r, 0, 0, r, 0, 0); }
addEventListener('resize', resize); resize();

function heartPath(x, y, s) {
  ctx.beginPath(); ctx.moveTo(x, y + s * 0.75);
  ctx.bezierCurveTo(x - s * 1.25, y - s * 0.05, x - s * 0.75, y - s * 1.05, x, y - s * 0.45);
  ctx.bezierCurveTo(x + s * 0.75, y - s * 1.05, x + s * 1.25, y - s * 0.05, x, y + s * 0.75); ctx.closePath();
}
function starPath(x, y, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath();
}
function drawEye(x, y, W, H, side, blinkK, color, now) {
  const c = eye.cur, glow = c.dim ? 8 : (mode === 'listen' ? 34 : 20);
  ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = glow;
  if (c.spiral) {
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(3, W * 0.08); ctx.lineCap = 'round'; ctx.beginPath();
    const rot = now / 150 * (side === 'L' ? 1 : -1);
    for (let a = 0; a < Math.PI * 6; a += 0.15) { const r = (a / (Math.PI * 6)) * W * 0.52, px = x + Math.cos(a + rot) * r, py = y + Math.sin(a + rot) * r; a ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke(); ctx.restore(); return;
  }
  if (c.heart) {
    const k = 1 + Math.sin(now / 150) * 0.07;
    const g = ctx.createRadialGradient(x - W * 0.15, y - W * 0.2, 0, x, y, W * 0.8);
    g.addColorStop(0, mix(color, 255, 0.5)); g.addColorStop(1, color);
    ctx.fillStyle = g; heartPath(x, y, W * 0.6 * k * (1 - blinkK * 0.8)); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(x - W * 0.22, y - W * 0.22, W * 0.07, 0, Math.PI * 2); ctx.fill();
    ctx.restore(); return;
  }
  const winking = now < eye.winkUntil && side === eye.winkSide;
  const happy = winking ? 1 : c.happy;
  const open = c.open * (1 - blinkK);
  ctx.strokeStyle = color; ctx.lineCap = 'round';
  if (happy > 0.5) { // yeux qui sourient « ^ »
    ctx.lineWidth = W * 0.16; ctx.beginPath();
    ctx.moveTo(x - W * 0.42, y + H * 0.12); ctx.quadraticCurveTo(x, y - H * 0.5, x + W * 0.42, y + H * 0.12); ctx.stroke();
    ctx.restore(); return;
  }
  if (open < 0.09) { // yeux fermés
    ctx.lineWidth = W * 0.1; ctx.globalAlpha = c.dim ? 0.55 : 1; ctx.beginPath();
    ctx.moveTo(x - W * 0.42, y); ctx.quadraticCurveTo(x, y + H * 0.14, x + W * 0.42, y); ctx.stroke();
    ctx.restore(); return;
  }
  const w = W * (1 + Math.max(0, c.open - 1) * 0.35), h = H * open, r = Math.min(w, h) * 0.44;
  const g = ctx.createRadialGradient(x - w * 0.18, y - h * 0.25, 0, x, y, Math.max(w, h) * 0.75);
  g.addColorStop(0, mix(color, 255, 0.55)); g.addColorStop(0.55, color); g.addColorStop(1, mix(color, 0, 0.25));
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, r); ctx.fill();
  ctx.shadowBlur = 0; ctx.clip();
  // pupille + reflets
  const px = x + eye.lookX * w * 0.2 + (c.lookUp ? w * 0.12 : 0), py = y + eye.lookY * h * 0.16 - (c.lookUp ? h * 0.18 : 0);
  const pr = Math.min(w * 0.3, H * 0.34) * c.pupil;
  ctx.fillStyle = 'rgba(8,12,18,0.82)'; ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.beginPath(); ctx.arc(px - pr * 0.38, py - pr * 0.42, pr * 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(px + pr * 0.36, py + pr * 0.32, pr * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function drawBrow(x, y, W, H, side, color) {
  const c = eye.cur; if (c.heart || c.spiral) return;
  let by = y - H * 0.74 + c.browY * H - Math.max(0, c.open - 1) * H * 0.45, ang = c.brow * 0.42 * (side === 'L' ? 1 : -1);
  if (c.asym && side === 'R') { by -= H * 0.16; ang = -ang * 0.4; }
  ctx.save(); ctx.translate(x, by); ctx.rotate(ang);
  ctx.strokeStyle = color; ctx.globalAlpha = c.dim ? 0.35 : 0.9; ctx.lineWidth = W * 0.085; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-W * 0.36, 0); ctx.lineTo(W * 0.36, 0); ctx.stroke(); ctx.restore();
}
function drawMouth(x, y, W, color, now) {
  const c = eye.cur; if (!cfg.mouth || c.dim) return;
  const mw = W * 0.62, s = c.mouth, mo = clamp(c.mo + eye.level * 0.9, 0, 1.2);
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = W * 0.075; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.shadowColor = color; ctx.shadowBlur = 12;
  const sm = c.smirk ? mw * 0.12 : 0;
  if (c.wavy) {
    ctx.beginPath(); for (let i = 0; i <= 20; i++) { const t = i / 20, px = x - mw / 2 + t * mw, py = y + Math.sin(t * Math.PI * 4 + now / 120) * W * 0.05; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke();
  } else if (mo < 0.06) {
    ctx.beginPath(); ctx.moveTo(x - mw / 2, y - s * mw * 0.12); ctx.quadraticCurveTo(x + sm, y + s * mw * 0.45, x + mw / 2, y - s * mw * 0.12 - sm); ctx.stroke();
  } else {
    const top = y - s * mw * 0.1;
    ctx.beginPath(); ctx.moveTo(x - mw / 2, top); ctx.quadraticCurveTo(x, y + s * mw * 0.3, x + mw / 2, top);
    ctx.quadraticCurveTo(x, y + s * mw * 0.3 + mo * mw * 0.85, x - mw / 2, top); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(x, y + s * mw * 0.2 + mo * mw * 0.25, mw * 0.22, mo * mw * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ============ Yeux en matrice LED (rendu par défaut) ============
// Chaque œil est une grille de LED rondes ; la forme est calculée à partir des mêmes paramètres d'émotion
// (ouverture, sourcils, sourire, cœur, spirale…), donc toutes les expressions et transitions existantes marchent.
const LED_ROWS = 15;
const sdBox = (x, y, hw, hh, r) => { const qx = Math.abs(x) - hw + r, qy = Math.abs(y) - hh + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; };
const segDist = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(px - ax - t * dx, py - ay - t * dy); };
let ledAspect = 1;
const EYE_ICONS = {
  pierre: ['0011100', '0111110', '1111111', '1111111', '1111111', '0111110', '0011100'],
  feuille: ['1111110', '1000011', '1011101', '1000001', '1011101', '1000001', '1111111'],
  ciseaux: ['1100011', '1100110', '0011100', '0001000', '0011100', '1100110', '1100011']
};
function ledSymbol(sym, px, py, now) {
  px *= ledAspect;
  if (sym === 'plein') return Math.hypot(px * 0.9, py) < 1 ? 1 : 0;
  const ic = EYE_ICONS[sym]; if (ic) { const c = Math.floor((px + 1.05) / 2.1 * 7), r = Math.floor((py + 1.05) / 2.1 * 7); return c >= 0 && c < 7 && r >= 0 && r < 7 && ic[r][c] === '1' ? 1 : 0; }
  if (sym[0] === 'n') { const g = LED_FONT[sym[1]]; const col = Math.floor((px + 0.75) / 0.5), row = Math.floor((py + 1.05) / 0.42); return col >= 0 && col < 3 && row >= 0 && row < 5 && g[row * 3 + col] === '1' ? 1 : 0; }
  if (sym === 'ok') return Math.min(segDist(px, py, -0.62, 0.02, -0.18, 0.45), segDist(px, py, -0.18, 0.45, 0.62, -0.5)) < 0.17 ? 1 : 0;
  if (sym === 'erreur') return Math.abs(px) < 0.7 && Math.abs(py) < 0.7 && Math.min(Math.abs(px - py), Math.abs(px + py)) < 0.2 ? 1 : 0;
  if (sym === 'charge') { const r = Math.hypot(px, py); if (r < 0.55 || r > 0.98) return 0; let a = Math.atan2(py, px) - now / 150; a = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); return a < 2.2 ? 1 - a / 3 : 0.18; }
  return 0;
}
function ledEyeValue(px, py, side, blinkK, now) {
  const c = eye.cur, inner = side === 'L' ? 1 : -1;
  const sym = now < eye.symUntil ? eye.sym : (mode === 'think' && eye.thinkAt && now - eye.thinkAt > 900 ? 'charge' : '');
  if (sym) return ledSymbol(sym, px, py, now);
  const winking = now < eye.winkUntil && side === eye.winkSide;
  if (c.heart) { const k = 1 + Math.sin(now / 150) * 0.08, x = px * 1.45 / k, y = -py * 1.45 / k + 0.12; const f = Math.pow(x * x + y * y - 1, 3) - x * x * y * y * y; return f <= 0 ? 1 : clamp(1 - f * 6, 0, 1); }
  if (c.spiral) { const r = Math.hypot(px, py); if (r > 0.95) return 0; const a = Math.atan2(py, px) * inner; const v = Math.sin(a * 2 + r * 11 - now / 120); return v > 0.2 ? 1 : 0; }
  const happy = winking ? 1 : c.happy, open = c.open * (1 - blinkK);
  if (happy > 0.5) { if (Math.abs(px) > 0.85) return 0; const yc = -0.3 + 0.6 * px * px; return clamp(1 - (Math.abs(py - yc) - 0.2) / 0.12, 0, 1); }
  if (open < 0.1) { if (Math.abs(px) > 0.85) return 0; const yc = 0.1 + 0.12 * px * px; return clamp(1 - (Math.abs(py - yc) - 0.07) / 0.1, 0, 1) * (c.dim ? 0.55 : 1); }
  let hh = 0.82 * open, hw = 0.78 * (1 + Math.max(0, c.open - 1) * 0.3);
  if (c.asym && side === 'R') hh *= 0.72;
  let d = sdBox(px, py, hw, hh, Math.min(hw, hh) * 0.55);
  const b = c.brow; // fâché : coin intérieur abaissé ; triste : coin extérieur abaissé
  if (Math.abs(b) > 0.04) { const yt = -hh + Math.abs(b) * 0.75 * (b > 0 ? (1 + inner * px) : (1 - inner * px)) / 2; d = Math.max(d, yt - py); }
  let v = clamp(1 - d / 0.14, 0, 1);
  if (v > 0) { // pupille sombre + reflet
    const ppx = eye.lookX * 0.34 + (c.lookUp ? 0.12 : 0), ppy = eye.lookY * 0.28 - (c.lookUp ? 0.3 : 0), pr = 0.33 * c.pupil * Math.min(1, hh / 0.6 + 0.2);
    const dp = Math.hypot(px - ppx, py - ppy);
    if (dp < pr) { v = Math.hypot(px - ppx + pr * 0.45, py - ppy + pr * 0.45) < pr * 0.36 ? 2 : 0.06; }
  }
  return v * (c.dim ? 0.55 : 1);
}
function drawLedFace(lx, rx, cx, cy, W, H, blinkK, color, now) {
  const s = (H * 1.15) / LED_ROWS, cols = Math.round((W * 1.25) / s) | 1, rows = LED_ROWS, rLed = s * 0.36;
  ledAspect = (cols - 1) / (rows - 1);
  const levels = [[], [], [], [], [], []], white = [], off = new Path2D();
  const browUp = eye.cur.browY < -0.2 && !eye.cur.heart && !eye.cur.spiral && eye.cur.happy < 0.5;
  for (const [ex, side] of [[lx, 'L'], [rx, 'R']]) {
    const x0 = ex - (cols - 1) * s / 2, y0 = cy - (rows - 1) * s / 2;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = x0 + i * s, y = y0 + j * s, px = (i - (cols - 1) / 2) / ((cols - 1) / 2), py = (j - (rows - 1) / 2) / ((rows - 1) / 2);
      const v = ledEyeValue(px, py, side, blinkK, now);
      if (v >= 2) white.push([x, y]); else if (v > 0.05) levels[Math.min(5, Math.floor(v * 5.99))].push([x, y]); else off.moveTo(x + rLed, y), off.arc(x, y, rLed, 0, Math.PI * 2);
    }
    if (browUp) { const yb = y0 - s * 1.6; for (let i = 2; i < cols - 2; i++) levels[3].push([x0 + i * s, yb + Math.abs(i - (cols - 1) / 2) * s * 0.18]); }
  }
  // bouche LED : égaliseur quand il parle, sinon petit sourire
  if (cfg.mouth && !eye.cur.dim) {
    const n = 11, mx0 = cx - (n - 1) * s / 2, my = cy + H * 0.95;
    if (mode === 'think' || mode === 'connecting') {
      for (let k = 0; k < 3; k++) { const ph = Math.sin(now / 160 - k * 0.9); levels[ph > 0.2 ? 5 : 2].push([cx + (k - 1) * s * 2, my - Math.max(0, ph) * s * 0.8]); }
    } else if (eye.level > 0.04 || mode === 'speak') {
      for (let k = 0; k < n; k++) { const h = Math.max(1, Math.round(eye.level * 4 * (0.35 + 0.65 * Math.abs(Math.sin(now / 95 + k * 1.7))) * (1 - Math.abs(k - 5) / 7))); for (let q = 0; q < h; q++) { levels[5].push([mx0 + k * s, my - q * s + (h - 1) * s / 2]); } }
    } else {
      const m = eye.cur.mouth, mo = eye.cur.mo;
      for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) / ((n - 1) / 2); const dy = Math.round(m * 1.6 * (1 - u * u)); if (Math.abs(u) <= 0.8 || Math.abs(m) > 0.3) levels[4].push([mx0 + k * s, my + dy * s]); if (mo > 0.3 && Math.abs(u) < 0.5) levels[2].push([mx0 + k * s, my + (dy + 1) * s]); }
    }
  }
  ctx.save();
  for (let l = 0; l < 6; l++) {
    if (!levels[l].length) continue; const a = (l + 1) / 6;
    const glow = new Path2D(), dot = new Path2D();
    for (const [x, y] of levels[l]) { glow.moveTo(x + rLed * 1.6, y); glow.arc(x, y, rLed * 1.6, 0, Math.PI * 2); dot.moveTo(x + rLed, y); dot.arc(x, y, rLed, 0, Math.PI * 2); }
    ctx.globalAlpha = 0.16 * a; ctx.fillStyle = color; ctx.fill(glow);
    ctx.globalAlpha = 0.25 + 0.75 * a; ctx.fillStyle = mix(color, 255, 0.12 * a); ctx.fill(dot);
  }
  if (white.length) { const p = new Path2D(); for (const [x, y] of white) { p.moveTo(x + rLed, y); p.arc(x, y, rLed, 0, Math.PI * 2); } ctx.globalAlpha = 1; ctx.fillStyle = '#FFFFFF'; ctx.fill(p); }
  ctx.restore();
}

const LED_ICONS = {
  soleil: ['1000001', '0011100', '0111110', '0111110', '0111110', '0011100', '1000001'],
  nuit_claire: ['0011100', '0110000', '1100000', '1100000', '1100000', '0110000', '0011100'],
  nuageux: ['0000101', '0000010', '0011101', '0111100', '1111110', '1111111', '0111110'],
  couvert: ['0000000', '0011000', '0111100', '1111110', '1111111', '0111110', '0000000'],
  pluie: ['0011000', '0111100', '1111110', '1111111', '0000000', '0101010', '1010100'],
  neige: ['0011000', '0111100', '1111110', '1111111', '0000000', '1010101', '0101010'],
  orage: ['0011000', '0111100', '1111110', '1111111', '0001100', '0011000', '0010000'],
  brouillard: ['0000000', '1111110', '0000000', '0111111', '0000000', '1111110', '0000000']
};
function drawLedIcon(name, cx, cy, s, color) {
  const g = LED_ICONS[name] || LED_ICONS.couvert, p = new Path2D(), r = s * 0.38;
  g.forEach((row, j) => [...row].forEach((v, i) => { if (v === '1') { const x = cx + (i - 3) * s, y = cy + (j - 3) * s; p.moveTo(x + r, y); p.arc(x, y, r, 0, Math.PI * 2); } }));
  ctx.save(); ctx.fillStyle = color; ctx.fill(p); ctx.restore();
}
const ledTextCols = (str) => [...str].reduce((a, ch) => a + ((LED_FONT[ch] || LED_FONT[' ']).length === 15 ? 3 : 1) + 1, -1);
const LED_FONT = { '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001001001001', '8': '111101111101111', '9': '111101111001111', ':': '0101', ' ': '00000', '-': '000000111000000', '°': '111101111000000' };
function drawLedText(str, cx, cy, s, color) {
  const glyphs = [...str].map(ch => LED_FONT[ch] || LED_FONT[' ']); const widths = glyphs.map(g => g.length === 15 ? 3 : 1);
  const total = widths.reduce((a, w) => a + w + 1, -1); let x = cx - (total - 1) * s / 2; const p = new Path2D(), r = s * 0.38;
  glyphs.forEach((g, k) => { const w = widths[k];
    for (let row = 0; row < 5; row++) for (let col = 0; col < w; col++) { const on = w === 3 ? g[row * 3 + col] === '1' : (row === 1 || row === 3); if (on) { const px = x + col * s, py = cy + (row - 2) * s; p.moveTo(px + r, py); p.arc(px, py, r, 0, Math.PI * 2); } }
    x += (w + 1) * s; });
  ctx.save(); ctx.fillStyle = color; ctx.fill(p); ctx.restore();
}
// ============ Particules (cœurs, étoiles, zzz, vapeur, bulles…) ============
let parts = [];
function spawn(type, o = {}) { parts.push({ type, born: performance.now(), life: 1500, x: 0, y: 0, vx: 0, vy: 0, s: 1, ...o }); }
function fx() { return eye.face; }
function pHearts(n) { const f = fx(); for (let i = 0; i < n; i++) spawn('heart', { x: f.x + rnd(-f.gap - f.W, f.gap + f.W), y: f.y + f.H * rnd(0.3, 0.9), vx: rnd(-0.4, 0.4), vy: rnd(1.1, 2.4), s: f.W * rnd(0.1, 0.2), life: rnd(1500, 2400) }); }
function pStars(n) { for (let i = 0; i < n; i++) spawn('star', { a: i * Math.PI * 2 / n, life: 2800 }); }
function pSparks(n) { const f = fx(); for (let i = 0; i < n; i++) spawn('spark', { x: f.x + rnd(-f.gap - f.W * 1.2, f.gap + f.W * 1.2), y: f.y + rnd(-f.H, f.H), s: f.W * rnd(0.06, 0.12), life: rnd(500, 900) }); }
function pSteam(n) { const f = fx(); for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1; spawn('steam', { x: f.x + side * (f.gap / 2 + f.W * 1.05), y: f.y - f.H * 0.7, vx: side * rnd(0.3, 0.9), vy: rnd(0.8, 1.6), s: f.W * 0.1, life: rnd(900, 1400), born: performance.now() + i * 120 }); } }
function pZ() { const f = fx(); spawn('z', { x: f.x + f.gap / 2 + f.W * 0.9, y: f.y - f.H * 0.3, vx: 0.35, vy: 0.55, s: f.W * 0.2, life: 2600 }); }
function pNote() { const f = fx(); spawn('note', { x: f.x + f.gap / 2 + f.W, y: f.y + f.H * 0.6, vx: rnd(0.3, 0.8), vy: rnd(0.7, 1.1), s: f.W * 0.22, life: 1800, txt: pick(['♪', '♫']) }); }
function pBang(txt) { const f = fx(); spawn('bang', { x: f.x + f.gap / 2 + f.W * 0.9, y: f.y - f.H * 0.95, s: f.W * 0.5, life: 900, txt }); }
function pTear() { const f = fx(); spawn('drop', { x: f.x - f.gap / 2 - f.W / 2 - f.W * 0.2, y: f.y + f.H * 0.35, vy: 0, s: f.W * 0.08, life: 1100 }); }
function drawHat(f) {
  const cx = f.x + f.gap / 2 + f.W / 2, top = f.y - f.H / 2 - f.H * 0.06, w = f.W * 0.62;
  ctx.save(); ctx.globalAlpha = 0.9;
  ctx.fillStyle = '#D7263D'; ctx.beginPath(); ctx.moveTo(cx - w, top); ctx.quadraticCurveTo(cx, top - f.H * 0.55, cx + w * 1.5, top - f.H * 0.62); ctx.lineTo(cx + w, top); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#F4F4F4'; ctx.fillRect(cx - w * 1.08, top - f.H * 0.06, w * 2.16, f.H * 0.12);
  ctx.beginPath(); ctx.arc(cx + w * 1.5, top - f.H * 0.62, f.W * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function say(txt, ms = 1900) { parts = parts.filter(p => p.type !== 'bubble'); spawn('bubble', { txt, life: ms }); }
function drawParts(now) {
  const f = fx();
  if (festive() && awake && mode !== 'off') drawHat(f);
  parts = parts.filter(p => now - p.born < p.life);
  for (const p of parts) {
    const t = (now - p.born) / p.life; if (t < 0) continue;
    ctx.save();
    switch (p.type) {
      case 'snow': p.y += p.vy; p.x += p.vx + Math.sin(now / 900 + p.s * 3) * 0.4; ctx.globalAlpha = 0.75 * Math.min(1, (1 - t) * 4); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.fill(); break;
      case 'confetti': p.y += p.vy; p.x += p.vx + Math.sin(now / 160 + p.s) * 0.8; ctx.globalAlpha = Math.min(1, (1 - t) * 3); ctx.fillStyle = p.c; ctx.translate(p.x, p.y); ctx.rotate(now / 180 + p.s); ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); break;
      case 'heart': p.y -= p.vy; p.x += p.vx + Math.sin(now / 200 + p.s) * 0.6; ctx.globalAlpha = 1 - t; ctx.fillStyle = '#FF4F8B'; heartPath(p.x, p.y, p.s); ctx.fill(); break;
      case 'star': { const a = p.a + now / 260, rx = f.gap / 2 + f.W * 1.3, x = f.x + Math.cos(a) * rx, y = f.y - f.H * 0.75 + Math.sin(a) * f.H * 0.22;
        ctx.globalAlpha = t > 0.75 ? (1 - t) * 4 : 1; ctx.fillStyle = '#FFE066'; ctx.shadowColor = '#FFE066'; ctx.shadowBlur = 10; starPath(x, y, f.W * 0.13, now / 200); ctx.fill(); break; }
      case 'spark': ctx.globalAlpha = Math.sin(t * Math.PI); ctx.fillStyle = '#FFFFFF'; ctx.shadowColor = '#FFF'; ctx.shadowBlur = 8; starPath(p.x, p.y, p.s * (0.6 + Math.sin(t * Math.PI)), t * 3); ctx.fill(); break;
      case 'steam': p.y -= p.vy; p.x += p.vx; ctx.globalAlpha = 0.55 * (1 - t); ctx.fillStyle = '#B9C2CC'; ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (1 + t * 2.2), 0, Math.PI * 2); ctx.fill(); break;
      case 'z': p.y -= p.vy; p.x += p.vx; ctx.globalAlpha = Math.sin(t * Math.PI) * 0.8; ctx.fillStyle = mix(themeColor(), 0, 0.35); ctx.font = `700 ${Math.round(p.s * (0.7 + t))}px system-ui`; ctx.fillText('z', p.x, p.y); break;
      case 'note': p.y -= p.vy; p.x += p.vx + Math.sin(now / 150) * 0.5; ctx.globalAlpha = 1 - t; ctx.fillStyle = themeColor(); ctx.font = `700 ${Math.round(p.s)}px system-ui`; ctx.fillText(p.txt, p.x, p.y); break;
      case 'drop': p.vy += 0.25; p.y += p.vy; ctx.globalAlpha = 1 - t * 0.7; ctx.fillStyle = '#7FC8FF'; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.moveTo(p.x - p.s, p.y); ctx.lineTo(p.x, p.y - p.s * 2.4); ctx.lineTo(p.x + p.s, p.y); ctx.fill(); break;
      case 'bang': { const k = t < 0.2 ? t / 0.2 : 1; ctx.globalAlpha = t > 0.7 ? (1 - t) / 0.3 : 1; ctx.fillStyle = '#FFE066'; ctx.font = `900 ${Math.round(p.s * k)}px system-ui`; ctx.textAlign = 'center'; ctx.fillText(p.txt, p.x, p.y); break; }
      case 'bubble': {
        const fs = Math.max(15, Math.min(26, f.W * 0.2)); ctx.font = `600 ${fs}px system-ui`;
        const tw = ctx.measureText(p.txt).width, bw = tw + fs * 1.3, bh = fs * 1.9;
        let bx = f.x + f.gap / 2 + f.W * 0.55, by = f.y - f.H * 1.05 - bh;
        bx = clamp(bx, 8, innerWidth - bw - 8); by = clamp(by, 8, innerHeight - bh - 8);
        const k = t < 0.12 ? 0.6 + 0.4 * (t / 0.12) : 1; ctx.globalAlpha = t > 0.85 ? (1 - t) / 0.15 : 1;
        ctx.translate(bx + bw / 2, by + bh / 2); ctx.scale(k, k); ctx.translate(-bw / 2, -bh / 2);
        ctx.fillStyle = 'rgba(245,247,250,0.95)'; ctx.beginPath(); ctx.roundRect(0, 0, bw, bh, bh / 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(bw * 0.18, bh - 2); ctx.lineTo(bw * 0.1, bh + fs * 0.6); ctx.lineTo(bw * 0.32, bh - 2); ctx.fill();
        ctx.fillStyle = '#15191E'; ctx.textBaseline = 'middle'; ctx.fillText(p.txt, fs * 0.65, bh / 2 + 1); break;
      }
    }
    ctx.restore();
  }
}

// ============ Boucle d'animation ============
let zAt = 0;
let lastFrame = 0;

// ============ Œil unique « cyclope » (dessin animé, rond, paupières texturées) ============
const IRIS_COLORS = { turquoise: '#2BB3A3', ambre: '#E59A2B', bleu: '#3557C8', vert: '#4CAF50', violet: '#8E5BD8', rose: '#E0567A', acier: '#6F8496', or: '#D8B43A' };
const LID_COLORS = { olive: '#7F9A4A', anthracite: '#3A3D40', perle: '#B9BEB6', kaki: '#6F7442', bordeaux: '#7A2E3A', sable: '#C8A878', nuit: '#2C3E66', prune: '#5E4A7A' };
const IRIS_NAMES = { turquoise: 'Turquoise', ambre: 'Ambre', bleu: 'Bleu', vert: 'Vert', violet: 'Violet', rose: 'Rose', acier: 'Acier', or: 'Or' };
const LID_NAMES = { olive: 'Olive', anthracite: 'Anthracite', perle: 'Perle', kaki: 'Kaki', bordeaux: 'Bordeaux', sable: 'Sable', nuit: 'Bleu nuit', prune: 'Prune' };
// position des paupières par humeur : up = paupière du haut (0 ouvert → 1 fermé), lo = paupière du bas, sl = biais, hap = bas en sourire
const CYC = {
  neutre: { up: 0.20, lo: 0.06, sl: 0, hap: 0 }, content: { up: 0.22, lo: 0.40, sl: 0, hap: 1 }, rire: { up: 0.30, lo: 0.50, sl: 0, hap: 1 },
  triste: { up: 0.38, lo: 0.08, sl: -0.28, hap: 0 }, surpris: { up: 0.0, lo: 0.0, sl: 0, hap: 0 }, colere: { up: 0.46, lo: 0.16, sl: 0.34, hap: 0 },
  fatigue: { up: 0.62, lo: 0.14, sl: 0, hap: 0 }, amoureux: { up: 0.18, lo: 0.22, sl: 0, hap: 1 }, malicieux: { up: 0.48, lo: 0.32, sl: -0.18, hap: 0.4 },
  reflechit: { up: 0.30, lo: 0.10, sl: 0.1, hap: 0 }, etourdi: { up: 0.16, lo: 0.10, sl: 0, hap: 0 }, confus: { up: 0.30, lo: 0.10, sl: -0.24, hap: 0 },
  sceptique: { up: 0.44, lo: 0.28, sl: 0.14, hap: 0 }, dort: { up: 0.97, lo: 0.04, sl: 0, hap: 0 }
};
const cy0 = { ...CYC.dort };
function lidTexture(x0, y0, x1, y1, col, edgeY, dir) {
  // fines stries parallèles au bord + grain léger : la paupière paraît « peau » et pas plastique
  ctx.save(); ctx.strokeStyle = mix(col, 0, 0.35); ctx.globalAlpha = 0.22; ctx.lineWidth = 1.2;
  for (let k = 1; k < 7; k++) { const y = edgeY - dir * k * (y1 - y0) / 9; ctx.beginPath(); ctx.moveTo(x0, y); ctx.quadraticCurveTo((x0 + x1) / 2, y + dir * (y1 - y0) * 0.08, x1, y); ctx.stroke(); }
  ctx.fillStyle = mix(col, 255, 0.25); ctx.globalAlpha = 0.18;
  for (let k = 0; k < 40; k++) { const px = x0 + ((k * 73) % 100) / 100 * (x1 - x0), py = y0 + ((k * 37) % 100) / 100 * (y1 - y0); ctx.fillRect(px, py, 2, 2); }
  ctx.restore();
}
function drawCyclops(cx, cy, R, blinkK, now) {
  const t = CYC[eye.emo] || CYC.neutre;
  for (const k in cy0) cy0[k] = lerp(cy0[k], t[k], 0.16);
  const c = eye.cur, iris = IRIS_COLORS[cfg.iris] || IRIS_COLORS.turquoise, lid = LID_COLORS[cfg.lid] || LID_COLORS.olive;
  const tint = (now < eyeTintUntil && eyeTint) || (eye.emo === 'colere' ? '#E0463A' : eye.emo === 'amoureux' ? '#E0567A' : '');
  const irisC = tint || iris;
  const up = Math.min(1, cy0.up + blinkK * (1 - cy0.up)), lo = cy0.lo;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
  // blanc de l'œil
  const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R);
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.7, '#F1F2EE'); g.addColorStop(1, '#C9CCC4');
  ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  // iris + pupille (suit le regard)
  const ir = R * 0.5 * (1 + eye.level * 0.04);
  const ix = cx + eye.lookX * R * 0.34 + (c.lookUp ? R * 0.12 : 0), iy = cy + eye.lookY * R * 0.26 - (c.lookUp ? R * 0.2 : 0) + R * 0.04;
  const gi = ctx.createRadialGradient(ix, iy, ir * 0.2, ix, iy, ir);
  gi.addColorStop(0, mix(irisC, 255, 0.35)); gi.addColorStop(0.75, irisC); gi.addColorStop(1, mix(irisC, 0, 0.45));
  ctx.fillStyle = gi; ctx.beginPath(); ctx.arc(ix, iy, ir, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = mix(irisC, 0, 0.35); ctx.globalAlpha = 0.45; ctx.lineWidth = Math.max(1, R * 0.012);
  for (let a = 0; a < 24; a++) { const an = a / 24 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(ix + Math.cos(an) * ir * 0.5, iy + Math.sin(an) * ir * 0.5); ctx.lineTo(ix + Math.cos(an) * ir * 0.92, iy + Math.sin(an) * ir * 0.92); ctx.stroke(); }
  ctx.globalAlpha = 1; ctx.lineWidth = R * 0.04; ctx.strokeStyle = mix(irisC, 0, 0.55); ctx.beginPath(); ctx.arc(ix, iy, ir * 0.97, 0, Math.PI * 2); ctx.stroke();
  const pr = ir * 0.46 * c.pupil;
  ctx.fillStyle = '#0B0C0E';
  if (c.heart) { heartPath(ix, iy, pr * 1.6); ctx.fill(); }
  else if (c.spiral) { ctx.strokeStyle = '#0B0C0E'; ctx.lineWidth = R * 0.05; ctx.beginPath(); for (let a = 0; a < Math.PI * 6; a += 0.15) { const rr = a / (Math.PI * 6) * ir * 0.8, px = ix + Math.cos(a + now / 150) * rr, py = iy + Math.sin(a + now / 150) * rr; a ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
  else { ctx.beginPath(); ctx.arc(ix, iy, pr, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.arc(ix + ir * 0.34, iy - ir * 0.38, ir * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(ix - ir * 0.3, iy + ir * 0.34, ir * 0.08, 0, Math.PI * 2); ctx.fill();
  // paupière du bas (en sourire quand il est content)
  const yb = cy + R - 2 * R * lo, bow = R * 0.7 * cy0.hap;
  ctx.fillStyle = lid; ctx.beginPath(); ctx.moveTo(cx - R, cy + R); ctx.lineTo(cx - R, yb); ctx.quadraticCurveTo(cx, yb - bow, cx + R, yb); ctx.lineTo(cx + R, cy + R); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.clip(); lidTexture(cx - R, yb - bow, cx + R, cy + R, lid, yb, -1); ctx.restore();
  ctx.strokeStyle = mix(lid, 0, 0.6); ctx.lineWidth = R * 0.05; ctx.beginPath(); ctx.moveTo(cx - R, yb); ctx.quadraticCurveTo(cx, yb - bow, cx + R, yb); ctx.stroke();
  // paupière du haut (biais = colère / tristesse)
  const yt = cy - R + 2.04 * R * up, sl = cy0.sl * R, droop = R * 0.22 * (1 - up);
  ctx.fillStyle = lid; ctx.beginPath(); ctx.moveTo(cx - R, cy - R); ctx.lineTo(cx - R, yt - sl); ctx.quadraticCurveTo(cx, yt + droop, cx + R, yt + sl); ctx.lineTo(cx + R, cy - R); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.clip(); lidTexture(cx - R, cy - R, cx + R, yt + Math.abs(sl), lid, yt, 1); ctx.restore();
  ctx.strokeStyle = mix(lid, 0, 0.6); ctx.lineWidth = R * 0.055; ctx.beginPath(); ctx.moveTo(cx - R, yt - sl); ctx.quadraticCurveTo(cx, yt + droop, cx + R, yt + sl); ctx.stroke();
  ctx.restore();
  // contour épais façon dessin animé + petit reflet sur le globe
  ctx.save(); ctx.strokeStyle = '#141414'; ctx.lineWidth = R * 0.07; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  if (up < 0.5) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(cx - R * 0.55, cy - R * 0.08, R * 0.05, R * 0.14, 0.3, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
function draw(now) {
  // endormi ou en veilleuse : 20 images par seconde suffisent (moins de chauffe et de batterie)
  if ((!awake || (typeof veil !== 'undefined' && veil.on)) && now - lastFrame < 48) { requestAnimationFrame(draw); return; }
  lastFrame = now;
  const Wv = innerWidth, Hv = innerHeight;
  ctx.clearRect(0, 0, Wv, Hv);
  if (now > eye.emoUntil) eye.emo = baseEmotion();
  const target = EMO[eye.emo];
  for (const k of NUM) eye.cur[k] = lerp(eye.cur[k], target[k], 0.16);
  for (const k of ['color', 'heart', 'spiral', 'wavy', 'asym', 'smirk', 'lookUp', 'dim', 'blush']) eye.cur[k] = target[k];
  idleTick(now);
  const sleeping = mode === 'off' || (mode === 'sleep' && !awake);
  // regard
  if (now - eye.faceSeen > 1500 && now > eye.wanderAt && !sleeping) { eye.tx = rnd(-0.6, 0.6); eye.ty = rnd(-0.3, 0.3); eye.wanderAt = now + 1200 + Math.random() * 3000; }
  if (sleeping) { eye.tx = 0; eye.ty = 0.2; }
  if (mode === 'think' || mode === 'connecting') { if (!eye.thinkAt) eye.thinkAt = now; eye.tx = 0.5; eye.ty = -0.5; } else eye.thinkAt = 0;
  const noFace = now - eye.faceSeen > 1500;
  eye.lookX = lerp(eye.lookX, clamp(eye.tx + (noFace ? eye.tiltX * 0.6 : 0), -1, 1), 0.14);
  eye.lookY = lerp(eye.lookY, clamp(eye.ty + (noFace ? eye.tiltY * 0.4 : 0), -1, 1), 0.14);
  if (now > eye.nextBlink && !(game && game.noBlink)) { eye.blink = now; eye.nextBlink = now + 2000 + Math.random() * 4000; if (Math.random() < 0.15) eye.nextBlink = now + 260; }
  const bt = (now - eye.blink) / 150, blinkK = sleeping ? 0 : (bt < 1 ? Math.sin(bt * Math.PI) : 0);
  eye.level = lerp(eye.level, mode === 'speak' ? (synthOn ? 0.25 + 0.35 * Math.abs(Math.sin(now / 85)) : speakLevel()) : 0, 0.35);
  // mise en page : grand visage, ou petit visage dans le coin quand l'écran affiche quelque chose
  const weatherOn = weather && now < weather.until, cardOn = cardEl.classList.contains('on'), panel = weatherOn || cardOn, portrait = Hv > Wv;
  let fxp, fyp, W;
  if (panel) { if (portrait) { fxp = Wv / 2; fyp = Hv * 0.1; W = Wv * 0.1; } else { fxp = Wv * 0.14; fyp = Hv * 0.3; W = Math.min(Wv * 0.06, Hv * 0.13); } }
  else { fxp = Wv / 2; fyp = sleeping && cfg.clock ? Hv * (portrait ? 0.24 : 0.26) : Hv * 0.43; W = Math.min(Wv * 0.16, Hv * 0.28); }
  const H = W * 1.2 * (1 + eye.level * 0.08), gap = W * 0.8;
  const hopT = (now - eye.hop) / 520, hopY = hopT < 1 ? Math.sin(hopT * Math.PI) * W * 0.28 : 0;
  const wigT = (now - eye.wiggle) / 900, wigX = wigT < 1 ? Math.sin(wigT * Math.PI * 10) * W * 0.12 * (1 - wigT) : 0;
  const jit = now < eye.jitterUntil ? W * 0.12 : 0;
  const laugh = eye.emo === 'rire' ? Math.sin(now / 55) * W * 0.04 : 0;
  const breathe = Math.sin(now / 1700) * W * 0.025;
  const cx = fxp + eye.lookX * (panel ? W * 0.3 : Wv * 0.05) + wigX + rnd(-jit, jit);
  let cy = fyp + eye.lookY * (panel ? W * 0.2 : Hv * 0.035) - hopY + rnd(-jit, jit) + laugh + breathe;
  eye.face = { x: cx, y: cy, W, H, gap };
  const color = (now < eyeTintUntil && eyeTint) || eye.cur.color || themeColor();
  if (weatherOn) drawWeather(now, Wv, Hv, portrait);
  const lx = cx - gap / 2 - W / 2, rx = cx + gap / 2 + W / 2;
  if (eye.cur.blush) { ctx.save(); ctx.fillStyle = 'rgba(255,90,140,0.32)'; for (const x of [lx - W * 0.1, rx + W * 0.1]) { ctx.beginPath(); ctx.ellipse(x, cy + H * 0.48, W * 0.26, W * 0.11, 0, 0, Math.PI * 2); ctx.fill(); } ctx.restore(); }
  if (cfg.eyes === 'cyclope') {
    const R = panel ? W * 1.1 : Math.min(Hv * 0.38, Wv * 0.3);
    if (!panel && !(sleeping && cfg.clock)) cy += Hv * 0.07;
    eye.face = { x: cx, y: cy, W: R * 0.8, H: R, gap: R * 0.5 };
    drawCyclops(cx, cy, R, blinkK, now);
    if (mode === 'think' || mode === 'connecting') { ctx.save(); ctx.fillStyle = color; for (let k = 0; k < 3; k++) { const ph = Math.sin(now / 160 - k * 0.9); ctx.globalAlpha = ph > 0.2 ? 1 : 0.35; ctx.beginPath(); ctx.arc(cx + (k - 1) * R * 0.14, cy + R * 1.18 - Math.max(0, ph) * R * 0.04, R * 0.04, 0, Math.PI * 2); ctx.fill(); } ctx.restore(); }
  } else if (cfg.eyes === 'classique') {
    drawBrow(lx, cy, W, H, 'L', color); drawBrow(rx, cy, W, H, 'R', color);
    drawEye(lx, cy, W, H, 'L', blinkK, color, now); drawEye(rx, cy, W, H, 'R', blinkK, color, now);
    drawMouth(cx, cy + H * 0.86, W, color, now);
    if (mode === 'think' || mode === 'connecting') { ctx.save(); ctx.fillStyle = color; for (let k = 0; k < 3; k++) { const ph = Math.sin(now / 160 - k * 0.9); ctx.globalAlpha = ph > 0.2 ? 1 : 0.35; ctx.beginPath(); ctx.arc(cx + (k - 1) * W * 0.16, cy + H * 1.25 - Math.max(0, ph) * W * 0.05, W * 0.045, 0, Math.PI * 2); ctx.fill(); } ctx.restore(); }
  } else drawLedFace(lx, rx, cx, cy, W, H, blinkK, color, now);
  if (mode === 'listen') { // petites barres qui montrent qu'il entend
    ctx.save(); ctx.fillStyle = color; ctx.globalAlpha = 0.8;
    const by = cfg.eyes === 'cyclope' && !panel ? cy + Math.min(Hv * 0.4, Wv * 0.3) * 1.16 : cy + H * 1.25;
    for (let i = -1; i <= 1; i++) { const bh = W * (0.06 + eye.mic * 0.35 * (1 - Math.abs(i) * 0.35) + Math.abs(Math.sin(now / 180 + i)) * 0.04); ctx.beginPath(); ctx.roundRect(cx + i * W * 0.14 - W * 0.04, by - bh / 2, W * 0.08, bh, W * 0.04); ctx.fill(); }
    ctx.restore();
  }
  if (sleeping && now > zAt) { pZ(); zAt = now + 1400; }
  drawParts(now);
  if (sleeping && cfg.clock && !panel) {
    const d = new Date(); ctx.save(); ctx.textAlign = 'center'; ctx.fillStyle = mix(themeColor(), 0, 0.3);
    const hm = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }), col = mix(themeColor(), 0, 0.35), wcol = mix(themeColor(), 0, 0.5);
    const wTxt = ambient ? `${ambient.temp}°` : '';
    if (portrait) {
      const s = Math.min(Wv * 0.82 / 17, Hv * 0.13 / 5), cyc = Hv * 0.53;
      if (cfg.eyes !== 'led') { ctx.font = `200 ${Math.round(s * 7)}px system-ui`; ctx.textBaseline = 'middle'; ctx.fillText(hm, Wv / 2, cyc); } else drawLedText(hm, Wv / 2, cyc, s, col);
      if (ambient) { const s2 = s * 0.55, wcols = 7 + 2 + ledTextCols(wTxt), x = Wv / 2 - (wcols - 1) * s2 / 2; drawLedIcon(ambient.cond, x + 3 * s2, Hv * 0.70, s2, wcol); drawLedText(wTxt, x + 9 * s2 + (ledTextCols(wTxt) - 1) * s2 / 2, Hv * 0.70, s2, wcol); }
      ctx.textBaseline = 'alphabetic'; ctx.font = `400 ${Math.round(Math.min(Wv * 0.05, 22))}px system-ui`; ctx.fillStyle = wcol;
      ctx.fillText(d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }), Wv / 2, Hv * 0.82);
    } else {
      const s = Math.min(Wv * 0.42 / 17, Hv * 0.2 / 5), cyc = Hv * 0.62, cx0 = ambient ? Wv * 0.42 : Wv / 2;
      if (cfg.eyes !== 'led') { ctx.font = `200 ${Math.round(s * 7)}px system-ui`; ctx.textBaseline = 'middle'; ctx.fillText(hm, cx0, cyc); } else drawLedText(hm, cx0, cyc, s, col);
      if (ambient) { const s2 = s * 0.6, x = cx0 + 8.5 * s + 2 * s; drawLedIcon(ambient.cond, x + 3 * s2, cyc, s2, wcol); drawLedText(wTxt, x + 9 * s2 + (ledTextCols(wTxt) - 1) * s2 / 2, cyc, s2, wcol); }
      ctx.textBaseline = 'alphabetic'; ctx.font = `400 ${Math.round(Math.min(Hv * 0.05, 22))}px system-ui`; ctx.fillStyle = wcol;
      ctx.fillText(d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }), Wv / 2, Hv * 0.88);
    }
    ctx.restore();
  }
  const ft = (now - flashAt) / 700;
  if (ft >= 0 && ft < 1) {
    ctx.save(); const f = eye.face, R = Math.hypot(Wv, Hv) * (0.25 + ft * 0.9);
    const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, R); const a = Math.pow(1 - ft, 2);
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.35, `rgba(255,248,230,${a * 0.8})`); g.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, Wv, Hv);
    ctx.strokeStyle = `rgba(255,255,255,${a * 0.9})`; ctx.lineWidth = 3;
    for (let k = 0; k < 3; k++) { const r = (ft * 1.6 - k * 0.18) * Math.min(Wv, Hv) * 0.7; if (r > 0) { ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, Math.PI * 2); ctx.stroke(); } }
    ctx.restore();
  }
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
