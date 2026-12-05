// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Éléments ============
const $ = (id) => document.getElementById(id);
const canvas = $('eyes'), ctx = canvas.getContext('2d');
const statusEl = $('status'), subsEl = $('subs'), cardEl = $('card'), timerEl = $('timer'), jeuxEl = $('jeux');
const setStatus = (t) => { statusEl.textContent = t || ''; };
const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
function mix(c, to, k) { // mélange une couleur (#rrggbb ou rgb(...)) vers le blanc (to=255) ou le noir (to=0)
  let r, g, b; const m = /^rgb/.test(c) ? c.match(/\d+/g).map(Number) : null;
  if (m) [r, g, b] = m; else { const n = parseInt(c.slice(1), 16); r = n >> 16; g = (n >> 8) & 255; b = n & 255; }
  const h = (v) => Math.round(lerp(v, to, k)).toString(16).padStart(2, '0');
  return '#' + h(r) + h(g) + h(b);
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
let awake = true, lastStim = 0, nextIdle = 0, deepSleep = false, dimmed = false;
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
// au-delà de 2 pixels par point, l'œil n'est pas plus net à l'œil nu, mais le téléphone dessine 2 fois plus (S23 : 3) : on plafonne à 2
const DPR = () => Math.min(window.devicePixelRatio || 1, 2);
function resize() { const r = DPR(); canvas.width = innerWidth * r; canvas.height = innerHeight * r; ctx.setTransform(r, 0, 0, r, 0, 0); }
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
function say(txt, ms = 1900) { parts = parts.filter(p => p.type !== 'bubble'); spawn('bubble', { txt, life: ms }); }
function drawParts(now) {
  const f = fx();
  parts = parts.filter(p => now - p.born < p.life);
  for (const p of parts) {
    const t = (now - p.born) / p.life; if (t < 0) continue;
    ctx.save();
    switch (p.type) {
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
const IRIS_COLORS = { turquoise: '#2BB3A3', ambre: '#E59A2B', bleu: '#3557C8', ciel: '#4FA3E0', vert: '#4CAF50', jade: '#2E8B6E', violet: '#8E5BD8', rose: '#E0567A', rouge: '#C8322B', orange: '#F07A1E', or: '#D8B43A', noisette: '#8A5A2B', acier: '#6F8496', glace: '#A9D6E5', citron: '#C9D42A', nuit: '#1E2A6B' };
const LID_COLORS = { olive: '#7F9A4A', kaki: '#6F7442', mousse: '#4F6B3A', anthracite: '#3A3D40', perle: '#B9BEB6', sable: '#C8A878', cuivre: '#A8623A', brique: '#8E3B2E', bordeaux: '#7A2E3A', prune: '#5E4A7A', nuit: '#2C3E66', petrole: '#245A63', ardoise: '#56606B', rosepeau: '#C98E84', or: '#A98A3C', noir: '#222222' };
const IRIS_NAMES = { turquoise: 'Turquoise', ambre: 'Ambre', bleu: 'Bleu', ciel: 'Ciel', vert: 'Vert', jade: 'Jade', violet: 'Violet', rose: 'Rose', rouge: 'Rouge', orange: 'Orange', or: 'Or', noisette: 'Noisette', acier: 'Acier', glace: 'Glace', citron: 'Citron', nuit: 'Nuit' };
const LID_NAMES = { olive: 'Olive', kaki: 'Kaki', mousse: 'Mousse', anthracite: 'Anthracite', perle: 'Perle', sable: 'Sable', cuivre: 'Cuivre', brique: 'Brique', bordeaux: 'Bordeaux', prune: 'Prune', nuit: 'Bleu nuit', petrole: 'Pétrole', ardoise: 'Ardoise', rosepeau: 'Rose', or: 'Vieil or', noir: 'Noir' };
// position des paupières par humeur : up = paupière du haut (0 ouvert → 1 fermé), lo = paupière du bas, sl = biais, hap = bas en sourire
const CYC = {
  neutre: { up: 0.20, lo: 0.06, sl: 0, hap: 0 }, content: { up: 0.22, lo: 0.40, sl: 0, hap: 1 }, rire: { up: 0.30, lo: 0.50, sl: 0, hap: 1 },
  triste: { up: 0.38, lo: 0.08, sl: -0.28, hap: 0 }, surpris: { up: 0.0, lo: 0.0, sl: 0, hap: 0 }, colere: { up: 0.46, lo: 0.16, sl: 0.34, hap: 0 },
  fatigue: { up: 0.62, lo: 0.14, sl: 0, hap: 0 }, amoureux: { up: 0.18, lo: 0.22, sl: 0, hap: 1 }, malicieux: { up: 0.48, lo: 0.32, sl: -0.18, hap: 0.4 },
  reflechit: { up: 0.30, lo: 0.10, sl: 0.1, hap: 0 }, etourdi: { up: 0.16, lo: 0.10, sl: 0, hap: 0 }, confus: { up: 0.30, lo: 0.10, sl: -0.24, hap: 0 },
  sceptique: { up: 0.44, lo: 0.28, sl: 0.14, hap: 0 }, dort: { up: 0.97, lo: 0.04, sl: 0, hap: 0 }
};
// tirages fixes (mêmes à chaque lancement) pour que les textures ne « grouillent » pas
function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
// ressorts « dessin animé » : la paupière dépasse un peu sa position puis revient (rebond)
const cyc = { t: 0, emo: '', pop: 0, popV: 0, sq: 0, sqV: 0, ix: 0, iy: 0, vix: 0, viy: 0, sp: {} };
for (const k of ['up', 'lo', 'sl', 'hap']) cyc.sp[k] = { x: CYC.dort[k], v: 0 };
function spring(o, target, k, damp) { o.v = (o.v + (target - o.x) * k) * damp; o.x += o.v; }
const cycCache = new Map();
function cacheGet(key, make) { let v = cycCache.get(key); if (!v) { if (cycCache.size > 8) cycCache.clear(); v = make(); cycCache.set(key, v); } return v; }
// peau grainée de la paupière : motif répétable (taches douces + petits grains en relief + pores)
function skinTile(col) {
  return cacheGet('skin' + col, () => {
    const T = 180, r = DPR(), cv = document.createElement('canvas'); cv.width = cv.height = Math.round(T * r);
    const g = cv.getContext('2d'); g.scale(r, r); const rnd2 = seeded(7);
    g.fillStyle = col; g.fillRect(0, 0, T, T);
    const wrap = (x, y, f) => { for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) f(x + dx, y + dy); };
    for (let i = 0; i < 18; i++) { // marbrures
      const x = rnd2() * T, y = rnd2() * T, rr = 18 + rnd2() * 34, dark = rnd2() < 0.55;
      wrap(x, y, (X, Y) => { const gr = g.createRadialGradient(X, Y, 0, X, Y, rr); gr.addColorStop(0, dark ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(X - rr, Y - rr, rr * 2, rr * 2); });
    }
    const sh = mix(col, 0, 0.45), hi = mix(col, 255, 0.3);
    for (let i = 0; i < 520; i++) { // grains en relief : ombre en bas à droite, lumière en haut à gauche
      const x = rnd2() * T, y = rnd2() * T, rr = 1.1 + rnd2() * 2.6;
      wrap(x, y, (X, Y) => {
        if (X < -6 || Y < -6 || X > T + 6 || Y > T + 6) return;
        g.globalAlpha = 0.38; g.fillStyle = sh; g.beginPath(); g.arc(X + rr * 0.35, Y + rr * 0.45, rr, 0, 7); g.fill();
        g.globalAlpha = 0.42; g.fillStyle = hi; g.beginPath(); g.arc(X - rr * 0.25, Y - rr * 0.3, rr * 0.75, 0, 7); g.fill();
      });
    }
    g.globalAlpha = 0.18; g.fillStyle = mix(col, 0, 0.7);
    for (let i = 0; i < 140; i++) { const x = rnd2() * T, y = rnd2() * T; g.fillRect(x, y, 1.2, 1.2); } // pores
    g.globalAlpha = 1;
    return { cv, T, r };
  });
}
function skinFill(col, ox, oy) { // remplissage avec le motif, accroché à la paupière (il bouge AVEC elle)
  const s = skinTile(col), p = ctx.createPattern(s.cv, 'repeat');
  try { p.setTransform(new DOMMatrix([1 / s.r, 0, 0, 1 / s.r, ox, oy])); } catch {}
  return p;
}
// les veines (fines, visibles surtout en colère ou fatigué)
const VEINS = (() => {
  const rr = seeded(11), out = [];
  for (let i = 0; i < 9; i++) {
    let a = rr() * Math.PI * 2, d = 1, pts = [[Math.cos(a), Math.sin(a)]];
    const n = 5 + Math.floor(rr() * 4);
    for (let j = 0; j < n; j++) { a += (rr() - 0.5) * 0.35; d -= 0.06 + rr() * 0.05; pts.push([Math.cos(a) * d, Math.sin(a) * d]); }
    out.push(pts); if (rr() < 0.6) { const b = pts[2 + Math.floor(rr() * 2)], ba = Math.atan2(b[1], b[0]) + (rr() < 0.5 ? 0.4 : -0.4), bd = Math.hypot(b[0], b[1]); out.push([b, [Math.cos(ba) * (bd - 0.1), Math.sin(ba) * (bd - 0.1)], [Math.cos(ba + 0.1) * (bd - 0.18), Math.sin(ba + 0.1) * (bd - 0.18)]]); }
  }
  return out;
})();
// fibres de l'iris (tirées une fois)
const FIBERS = (() => { const rr = seeded(23), o = []; for (let i = 0; i < 64; i++) o.push({ a: i / 64 * Math.PI * 2 + (rr() - 0.5) * 0.06, r0: 0.42 + rr() * 0.12, r1: 0.78 + rr() * 0.17, w: rr(), light: i % 2 === 0 }); return o; })();
const CRYPTS = (() => { const rr = seeded(31), o = []; for (let i = 0; i < 11; i++) o.push({ a: rr() * Math.PI * 2, d: 0.55 + rr() * 0.25, s: 0.03 + rr() * 0.04 }); return o; })();
// le cadre autour de l'œil : un anneau sculpté en plaques, bombé, grainé, cerné d'encre (dessiné une fois puis réutilisé)
function rimSprite(R, lid) {
  const r = DPR(), key = 'rim' + Math.round(R) + lid + r;
  return cacheGet(key, () => {
    const Ro = R * 1.22, pad = R * 0.1, S = (Ro + pad) * 2, cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(S * r);
    const g = cv.getContext('2d'); g.scale(r, r); g.translate(S / 2, S / 2);
    const base = mix(lid, 0, 0.28), rr = seeded(5);
    const ring = () => { g.beginPath(); g.arc(0, 0, Ro, 0, Math.PI * 2); g.arc(0, 0, R * 0.985, 0, Math.PI * 2, true); };
    g.save(); ring(); g.clip();
    g.fillStyle = base; g.fillRect(-Ro, -Ro, Ro * 2, Ro * 2);
    // grain de la même peau que les paupières, un ton plus sombre
    const st = skinTile(base), p = g.createPattern(st.cv, 'repeat'); try { p.setTransform(new DOMMatrix([1 / st.r, 0, 0, 1 / st.r, 0, 0])); } catch {}
    g.globalAlpha = 0.9; g.fillStyle = p; g.fillRect(-Ro, -Ro, Ro * 2, Ro * 2); g.globalAlpha = 1;
    // volume en boudin : sombre au bord intérieur, clair au milieu, sombre au bord extérieur
    const tg = g.createRadialGradient(0, 0, R, 0, 0, Ro);
    tg.addColorStop(0, 'rgba(0,0,0,0.55)'); tg.addColorStop(0.22, 'rgba(0,0,0,0.1)'); tg.addColorStop(0.45, 'rgba(255,255,255,0.16)'); tg.addColorStop(0.7, 'rgba(0,0,0,0)'); tg.addColorStop(1, 'rgba(0,0,0,0.5)');
    g.fillStyle = tg; g.fillRect(-Ro, -Ro, Ro * 2, Ro * 2);
    // lumière venant d'en haut à gauche
    const lg = g.createLinearGradient(-Ro, -Ro, Ro, Ro); lg.addColorStop(0, 'rgba(255,255,255,0.28)'); lg.addColorStop(0.45, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(0,0,0,0.42)');
    g.fillStyle = lg; g.fillRect(-Ro, -Ro, Ro * 2, Ro * 2);
    // peau continue : rides qui suivent le tour de l'œil (coupées, irrégulières), petites rides en éventail au bord intérieur
    g.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const a = rr() * Math.PI * 2, l = 0.12 + rr() * 0.4, d = R * (1.05 + rr() * 0.13), w = R * (0.006 + rr() * 0.01);
      g.strokeStyle = 'rgba(15,10,5,0.28)'; g.lineWidth = w; g.beginPath(); g.arc(0, 0, d, a, a + l); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.13)'; g.lineWidth = w * 0.7; g.beginPath(); g.arc(0, 0, d - w * 1.3, a + 0.01, a + l - 0.01); g.stroke();
    }
    for (let i = 0; i < 90; i++) {
      const a = i / 90 * Math.PI * 2 + (rr() - 0.5) * 0.05, l = R * (0.03 + rr() * 0.05), bend = (rr() - 0.5) * 0.06;
      g.strokeStyle = 'rgba(20,12,8,0.3)'; g.lineWidth = R * 0.006; g.beginPath();
      g.moveTo(Math.cos(a) * R * 1.03, Math.sin(a) * R * 1.03); g.quadraticCurveTo(Math.cos(a + bend) * (R * 1.03 + l * 0.5), Math.sin(a + bend) * (R * 1.03 + l * 0.5), Math.cos(a + bend * 2) * (R * 1.03 + l), Math.sin(a + bend * 2) * (R * 1.03 + l)); g.stroke();
    }
    // pores et petits reflets humides
    for (let i = 0; i < 70; i++) { const a = rr() * Math.PI * 2, d = R * (1.03 + rr() * 0.17); g.fillStyle = rr() < 0.5 ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.22)'; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, R * (0.003 + rr() * 0.005), 0, 7); g.fill(); }
    // liseré humide rosé entre la peau et le blanc de l'œil
    const wl = g.createRadialGradient(0, 0, R * 0.985, 0, 0, R * 1.05);
    wl.addColorStop(0, 'rgba(196,120,110,0.95)'); wl.addColorStop(0.45, 'rgba(170,96,88,0.55)'); wl.addColorStop(1, 'rgba(150,80,70,0)');
    g.fillStyle = wl; g.beginPath(); g.arc(0, 0, R * 1.05, 0, Math.PI * 2); g.arc(0, 0, R * 0.985, 0, Math.PI * 2, true); g.fill('evenodd');
    g.strokeStyle = 'rgba(255,240,235,0.55)'; g.lineWidth = R * 0.008; g.beginPath(); g.arc(0, 0, R * 1.012, Math.PI * 1.05, Math.PI * 1.45); g.stroke();
    g.restore();
    // reflets sur le haut de l'anneau
    g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,0.32)'; g.lineWidth = R * 0.022;
    g.beginPath(); g.arc(0, 0, R * 1.13, Math.PI * 1.08, Math.PI * 1.38); g.stroke();
    g.lineWidth = R * 0.012; g.beginPath(); g.arc(0, 0, R * 1.13, Math.PI * 1.43, Math.PI * 1.5); g.stroke();
    // encre : trait extérieur plus épais en bas à droite (comme un dessin à la plume), trait intérieur net
    g.fillStyle = '#121212';
    g.beginPath(); g.arc(R * 0.018, R * 0.026, Ro + R * 0.055, 0, Math.PI * 2); g.arc(0, 0, Ro, 0, Math.PI * 2, true); g.fill('evenodd');
    g.beginPath(); g.arc(0, 0, R * 1.005, 0, Math.PI * 2); g.arc(-R * 0.006, -R * 0.01, R * 0.965, 0, Math.PI * 2, true); g.fill('evenodd');
    return { cv, S, r };
  });
}
// une paupière : peau grainée accrochée au bord, volume, plis, bord épais et reflet. dir = +1 en haut, −1 en bas
function drawLid(R, lid, edge, dir, now) {
  // edge(x) : hauteur du bord ; on trace la forme de la paupière entre le bord et le haut (ou le bas) de l'œil
  const N = 24, pts = []; for (let i = 0; i <= N; i++) { const x = -R + 2 * R * i / N; pts.push([x, edge(x)]); }
  const ey = edge(0), far = -dir * R * 1.1;
  const shape = () => { ctx.beginPath(); ctx.moveTo(-R, far); for (const [x, y] of pts) ctx.lineTo(x, y); ctx.lineTo(R, far); ctx.closePath(); };
  // ombre portée de la paupière sur le blanc de l'œil
  ctx.save(); ctx.shadowColor = 'rgba(40,30,20,0.55)'; ctx.shadowBlur = R * 0.12; ctx.shadowOffsetY = dir * R * 0.05; ctx.fillStyle = lid; shape(); ctx.fill(); ctx.restore();
  ctx.save(); shape(); ctx.clip();
  ctx.fillStyle = skinFill(lid, 13, ey + (dir > 0 ? 0 : 61)); ctx.fillRect(-R, -R * 1.1, R * 2, R * 2.2);
  // volume : la paupière est bombée (sombre vers le cadre, claire près du bord, puis l'épaisseur du bord)
  const g = ctx.createLinearGradient(0, far, 0, ey);
  g.addColorStop(0, `rgba(0,0,0,${dir > 0 ? 0.42 : 0.3})`); g.addColorStop(0.55, 'rgba(0,0,0,0.05)'); g.addColorStop(0.86, 'rgba(255,255,255,0.20)'); g.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = g; ctx.fillRect(-R, -R * 1.1, R * 2, R * 2.2);
  const sg = ctx.createRadialGradient(0, ey, R * 0.3, 0, ey, R * 1.2); sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = sg; ctx.fillRect(-R, -R * 1.1, R * 2, R * 2.2);
  // plis : traits d'encre effilés, parallèles au bord (ils suivent la paupière, ils ne défilent pas)
  ctx.lineCap = 'round';
  const crease = (off, x0, x1, w, a) => {
    ctx.strokeStyle = `rgba(15,12,10,${a})`; ctx.lineWidth = w;
    ctx.beginPath(); for (let x = x0; x <= x1; x += R / 20) { const k = (x - x0) / (x1 - x0), y = edge(x) - dir * off * (0.75 + 0.25 * Math.sin(k * Math.PI)); x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = w * 0.6;
    ctx.beginPath(); for (let x = x0 + R * 0.05; x <= x1 - R * 0.05; x += R / 20) { const k = (x - x0) / (x1 - x0), y = edge(x) - dir * (off * (0.75 + 0.25 * Math.sin(k * Math.PI)) - w * 1.1); x === x0 + R * 0.05 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
  };
  crease(R * 0.17, -R * 0.62, R * 0.38, R * 0.026, 0.55);
  crease(R * 0.3, -R * 0.2, R * 0.55, R * 0.018, 0.4);
  crease(R * 0.12, R * 0.48, R * 0.78, R * 0.014, 0.35);
  // épaisseur claire juste au-dessus du bord
  ctx.strokeStyle = mix(lid, 255, 0.35); ctx.globalAlpha = 0.7; ctx.lineWidth = R * 0.03;
  ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y - dir * R * 0.04) : ctx.moveTo(x, y - dir * R * 0.04)); ctx.stroke(); ctx.globalAlpha = 1;
  ctx.restore();
  // bord d'encre épais, plus gras au milieu (effet plume)
  ctx.fillStyle = '#141210';
  ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y + dir * R * 0.012) : ctx.moveTo(x, y + dir * R * 0.012));
  for (let i = pts.length - 1; i >= 0; i--) { const [x, y] = pts[i], k = 1 - Math.abs(x / R); ctx.lineTo(x, y - dir * R * (0.03 + 0.035 * k)); }
  ctx.closePath(); ctx.fill();
}
function drawCyclops(cx, cy, R, blinkK, now) {
  if (now < eye.winkUntil) blinkK = Math.max(blinkK, 0.9); // clin d'œil : avec un seul œil, c'est un clignement appuyé
  const dt = Math.min(4, Math.max(0.5, (now - (cyc.t || now)) / 16.7)); cyc.t = now;
  const t = CYC[eye.emo] || CYC.neutre, c = eye.cur;
  // changement d'humeur : petit « pop » (l'œil gonfle puis rebondit), plus fort quand il est surpris
  if (eye.emo !== cyc.emo) { cyc.popV += eye.emo === 'surpris' ? 0.09 : eye.emo === 'dort' ? -0.02 : 0.045; if (eye.emo === 'colere') cyc.sqV -= 0.06; cyc.emo = eye.emo; }
  for (let s = 0; s < dt; s++) {
    spring(cyc.sp.up, t.up, 0.16, 0.74); spring(cyc.sp.lo, t.lo, 0.14, 0.74); spring(cyc.sp.sl, t.sl, 0.12, 0.76); spring(cyc.sp.hap, t.hap, 0.12, 0.76);
    cyc.popV = (cyc.popV - cyc.pop * 0.22) * 0.8; cyc.pop += cyc.popV;
    cyc.sqV = (cyc.sqV - cyc.sq * 0.25) * 0.78; cyc.sq += cyc.sqV;
    cyc.vix = (cyc.vix + (eye.lookX - cyc.ix) * 0.3) * 0.6; cyc.ix += cyc.vix;
    cyc.viy = (cyc.viy + (eye.lookY - cyc.iy) * 0.3) * 0.6; cyc.iy += cyc.viy;
  }
  // clignement : la paupière tombe d'un coup puis se rouvre avec un petit rebond (le ressort part de « fermé »)
  if (blinkK > 0) { const b = Math.min(1, cyc.sp.up.x + blinkK * (1 - cyc.sp.up.x)); if (b > cyc.sp.up.x) { cyc.sp.up.x = b; cyc.sp.up.v = 0; } }
  const up = clamp(cyc.sp.up.x, -0.05, 1.02), lo = clamp(cyc.sp.lo.x + blinkK * 0.12, -0.04, 0.9), sl = cyc.sp.sl.x, hap = cyc.sp.hap.x;
  const iris = /^#/.test(cfg.iris || '') ? cfg.iris : IRIS_COLORS[cfg.iris] || IRIS_COLORS.turquoise, lid = /^#/.test(cfg.lid || '') ? cfg.lid : LID_COLORS[cfg.lid] || LID_COLORS.olive;
  const tint = (now < eyeTintUntil && eyeTint) || (eye.emo === 'colere' ? '#D8402F' : eye.emo === 'amoureux' ? '#E0567A' : '');
  const irisC = tint || iris;
  // écrasement / étirement : il « parle » avec tout l'œil, se tasse quand il cligne, gonfle quand il change d'humeur
  const lv = eye.level, sx = (1 + cyc.pop - cyc.sq * 0.6) * (1 - lv * 0.035) * (1 + blinkK * 0.035), sy = (1 + cyc.pop * 1.25 + cyc.sq) * (1 + lv * 0.06) * (1 - blinkK * 0.05);
  ctx.save(); ctx.translate(cx, cy + R * (1 - sy) * 0.6); ctx.scale(sx, sy);
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.clip();
  // blanc de l'œil, un peu crème sur les bords
  const g = ctx.createRadialGradient(-R * 0.28, -R * 0.32, R * 0.05, 0, 0, R);
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.62, '#F3F1EA'); g.addColorStop(0.9, '#DCD7CA'); g.addColorStop(1, '#BDB6A6');
  ctx.fillStyle = g; ctx.fillRect(-R, -R, R * 2, R * 2);
  // veines
  const vA = eye.emo === 'colere' ? 0.6 : eye.emo === 'fatigue' ? 0.5 : eye.emo === 'etourdi' ? 0.35 : 0.1;
  ctx.strokeStyle = `rgba(200,60,60,${vA})`; ctx.lineCap = 'round';
  for (const v of VEINS) { ctx.lineWidth = R * 0.009; ctx.beginPath(); v.forEach(([x, y], i) => i ? ctx.lineTo(x * R, y * R) : ctx.moveTo(x * R, y * R)); ctx.stroke(); }
  // iris : il suit le regard avec un petit dépassement, et s'aplatit quand il regarde sur le côté
  const ir = R * 0.5 * (1 + lv * 0.03);
  const ix = cyc.ix * R * 0.36 + (c.lookUp ? R * 0.12 : 0), iy = cyc.iy * R * 0.28 - (c.lookUp ? R * 0.2 : 0) + R * 0.04;
  const dist = Math.min(1, Math.hypot(ix, iy) / (R * 0.45)), ang = Math.atan2(iy, ix);
  ctx.save(); ctx.translate(ix, iy); ctx.rotate(ang); ctx.scale(1 - dist * 0.16, 1); ctx.rotate(-ang);
  const gi = ctx.createRadialGradient(0, 0, ir * 0.15, 0, 0, ir);
  gi.addColorStop(0, mix(irisC, 0, 0.35)); gi.addColorStop(0.3, mix(irisC, 255, 0.25)); gi.addColorStop(0.7, irisC); gi.addColorStop(0.9, mix(irisC, 0, 0.35)); gi.addColorStop(1, mix(irisC, 0, 0.7));
  ctx.fillStyle = gi; ctx.beginPath(); ctx.arc(0, 0, ir, 0, Math.PI * 2); ctx.fill();
  // fibres claires et sombres, en deux passes (rapide)
  for (const light of [true, false]) {
    ctx.strokeStyle = light ? mix(irisC, 255, 0.45) : mix(irisC, 0, 0.5); ctx.globalAlpha = light ? 0.55 : 0.5; ctx.lineWidth = Math.max(1, R * (light ? 0.009 : 0.011));
    ctx.beginPath(); for (const f of FIBERS) { if (f.light !== light) continue; const a = f.a, w = (f.w - 0.5) * 0.1; ctx.moveTo(Math.cos(a) * ir * f.r0, Math.sin(a) * ir * f.r0); ctx.quadraticCurveTo(Math.cos(a + w) * ir * 0.65, Math.sin(a + w) * ir * 0.65, Math.cos(a) * ir * f.r1, Math.sin(a) * ir * f.r1); } ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // collerette en zigzag autour de la pupille
  ctx.strokeStyle = mix(irisC, 255, 0.5); ctx.globalAlpha = 0.6; ctx.lineWidth = R * 0.012; ctx.beginPath();
  for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, rr = ir * (0.5 + (i % 2 ? 0.05 : -0.02)); i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.stroke(); ctx.globalAlpha = 1;
  ctx.fillStyle = mix(irisC, 0, 0.6); ctx.globalAlpha = 0.55;
  for (const k of CRYPTS) { ctx.beginPath(); ctx.ellipse(Math.cos(k.a) * ir * k.d, Math.sin(k.a) * ir * k.d, ir * k.s, ir * k.s * 0.6, k.a, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
  // lumière qui traverse la cornée et se pose dans l'iris, du côté opposé au reflet
  const ca = ctx.createRadialGradient(-ir * 0.3, ir * 0.42, 0, -ir * 0.3, ir * 0.42, ir * 0.62);
  ca.addColorStop(0, `rgba(255,255,255,0.28)`); ca.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = ca; ctx.beginPath(); ctx.arc(0, 0, ir, 0, Math.PI * 2); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
  ctx.lineWidth = R * 0.045; ctx.strokeStyle = '#141414'; ctx.beginPath(); ctx.arc(0, 0, ir * 0.985, 0, Math.PI * 2); ctx.stroke();
  // pupille (respire un peu)
  // symbole des jeux (pierre, feuille, ciseaux, chiffres, ok…) : la pupille s'ouvre en grand et le montre
  const sym = now < eye.symUntil ? eye.sym : (mode === 'think' && eye.thinkAt && now - eye.thinkAt > 900 ? 'charge' : '');
  cyc.symK = lerp(cyc.symK || 0, sym && sym !== 'plein' ? 1 : 0, 0.25);
  const pr = lerp(ir * 0.44 * c.pupil * (1 + Math.sin(now / 900) * 0.025), ir * 0.8, cyc.symK);
  ctx.fillStyle = '#08090A';
  if (c.heart) { heartPath(0, 0, pr * 1.6); ctx.fill(); }
  else if (c.spiral) { ctx.strokeStyle = '#08090A'; ctx.lineWidth = R * 0.05; ctx.beginPath(); for (let a = 0; a < Math.PI * 6; a += 0.15) { const rr = a / (Math.PI * 6) * ir * 0.8, px = Math.cos(a + now / 150) * rr, py = Math.sin(a + now / 150) * rr; a ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
  else { const pg = ctx.createRadialGradient(0, 0, pr * 0.6, 0, 0, pr * 1.15); pg.addColorStop(0, '#08090A'); pg.addColorStop(0.85, '#08090A'); pg.addColorStop(1, 'rgba(8,9,10,0)'); ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(0, 0, pr * 1.15, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  if (sym && sym !== 'plein' && cyc.symK > 0.6) {
    ctx.save(); ctx.translate(ix, iy); ctx.globalAlpha = (cyc.symK - 0.6) / 0.4;
    const GLY = { pierre: '✊', feuille: '✋', ciseaux: '✌️', ok: '✓', erreur: '✕' };
    if (sym === 'charge') { ctx.strokeStyle = '#F2EEE4'; ctx.lineWidth = ir * 0.1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, ir * 0.42, now / 160, now / 160 + 4.2); ctx.stroke(); }
    else { const g = GLY[sym] || (sym[0] === 'n' ? sym.slice(1) : ''); ctx.fillStyle = '#F2EEE4'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `${/^\d$/.test(g) || g === '✓' || g === '✕' ? 700 : 400} ${Math.round(ir * (/^\d$/.test(g) ? 1.05 : 0.95))}px system-ui`; ctx.fillText(g, 0, ir * 0.04); }
    ctx.restore();
  }
  // reflets « dessin animé » : une grosse fenêtre, un petit rond, et un trait courbe sur le globe
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.beginPath(); ctx.ellipse(ix + ir * 0.32, iy - ir * 0.36, ir * 0.22, ir * 0.16, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(ix - ir * 0.32, iy + ir * 0.34, ir * 0.07, 0, Math.PI * 2); ctx.fill();
  // reflet humide sur le globe : il glisse un peu à l'opposé du regard (effet de verre bombé)
  const gx = -cyc.ix * R * 0.06, gy = -cyc.iy * R * 0.05;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = R * 0.03; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(gx, gy, R * 0.8, Math.PI * 1.12, Math.PI * 1.32); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = R * 0.015; ctx.beginPath(); ctx.arc(gx, gy, R * 0.8, Math.PI * 1.36, Math.PI * 1.42); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.ellipse(R * 0.52 + gx, R * 0.5 + gy, R * 0.1, R * 0.04, -0.8, 0, Math.PI * 2); ctx.fill();
  // ombre douce au creux de l'orbite
  const ao = ctx.createRadialGradient(0, 0, R * 0.72, 0, 0, R); ao.addColorStop(0, 'rgba(60,45,30,0)'); ao.addColorStop(1, 'rgba(60,45,30,0.42)');
  ctx.fillStyle = ao; ctx.fillRect(-R, -R, R * 2, R * 2);
  // paupière du bas (en sourire quand il est content), puis celle du haut (biais = colère / tristesse)
  const yb = R - 2 * R * lo, bow = R * 0.7 * hap;
  drawLid(R, mix(lid, 0, 0.06), (x) => yb - bow * 0.5 * (1 - (x / R) * (x / R)), -1, now);
  const yt = -R + 2.04 * R * up, slp = sl * R, droop = R * 0.22 * (1 - Math.min(1, up));
  drawLid(R, lid, (x) => yt + slp * (x / R) + droop * 0.5 * (1 - (x / R) * (x / R)), 1, now);
  ctx.restore();
  // le cadre sculpté par-dessus
  const rim = rimSprite(R, lid); ctx.drawImage(rim.cv, -rim.S / 2, -rim.S / 2, rim.S, rim.S);
  ctx.restore();
}
// ============ Heure, météo et date quand il dort : à côté de l'œil, jamais par-dessus ============
function drawClock(now, Wv, Hv, portrait) {
  const d = new Date(), hm = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const date = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }), wTxt = ambient ? `${ambient.temp}°` : '';
  const ink = '#E9E3D3', soft = 'rgba(233,227,211,0.55)';
  let x, yT, yW, yD, big, mid, small;
  if (!portrait) { x = Wv * 0.7; big = Math.min(Hv * 0.3, Wv * 0.13); mid = big * 0.36; small = Math.min(Hv * 0.06, 22); yT = Hv * 0.42; yW = Hv * 0.66; yD = Hv * 0.8; }
  else { x = Wv / 2; big = Math.min(Wv * 0.24, Hv * 0.12); mid = big * 0.38; small = Math.min(Wv * 0.05, 22); yT = Hv * 0.6; yW = Hv * 0.72; yD = Hv * 0.81; }
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = ink; ctx.font = `300 ${Math.round(big)}px system-ui`; ctx.fillText(hm, x, yT);
  if (ambient) {
    ctx.font = `300 ${Math.round(mid)}px system-ui`; const tw = ctx.measureText(wTxt).width, ir = mid * 0.55, gap = mid * 0.35, x0 = x - (ir * 2 + gap + tw) / 2;
    ctx.save(); ctx.globalAlpha = 0.85; wIcon(ambient.cond, x0 + ir, yW, ir, now / 1000); ctx.restore();
    ctx.textAlign = 'left'; ctx.fillStyle = ink; ctx.fillText(wTxt, x0 + ir * 2 + gap, yW); ctx.textAlign = 'center';
  }
  ctx.font = `400 ${Math.round(small)}px system-ui`; ctx.fillStyle = soft; ctx.fillText(date, x, yD);
  ctx.restore();
}
function draw(now) {
  // cadence selon ce qu'il fait (l'écran du S23 tourne à 120 Hz : inutile de dessiner aussi vite)
  // en conversation ou en jeu : 60 images/s ; éveillé sans rien faire : 30 ; endormi : 20 ; personne depuis 10 min : 10, lumière baissée
  const wizOpen = $('wiz').classList.contains('on'), lonely = !wizOpen && mode === 'sleep' && !game && now - eye.faceSeen > 600000 && now - lastStim > 600000;
  const fgap = wizOpen || game || (mode !== 'sleep' && mode !== 'off') ? 15 : lonely ? 95 : !awake ? 48 : 32;
  if (now - lastFrame < fgap) { requestAnimationFrame(draw); return; }
  if (lonely !== dimmed) { dimmed = lonely; canvas.style.transition = 'opacity 2s'; canvas.style.opacity = lonely ? '0.45' : '1'; } // écran OLED : moins de lumière = moins de batterie
  lastFrame = now;
  const Wv = innerWidth, Hv = innerHeight;
  ctx.clearRect(0, 0, Wv, Hv);
  if (now > eye.emoUntil) eye.emo = baseEmotion();
  const target = EMO[eye.emo];
  for (const k of NUM) eye.cur[k] = lerp(eye.cur[k], target[k], 0.16);
  for (const k of ['color', 'heart', 'spiral', 'wavy', 'asym', 'smirk', 'lookUp', 'dim', 'blush']) eye.cur[k] = target[k];
  idleTick(now);
  const wizOn = $('wiz').classList.contains('on'), sleeping = !wizOn && (mode === 'off' || (mode === 'sleep' && !awake));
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
  const weatherOn = weather && now < weather.until, cardOn = cardEl.classList.contains('on') || jeuxEl.classList.contains('on'), panel = weatherOn || cardOn, portrait = Hv > Wv;
  let fxp, fyp, W;
  if (panel) { if (portrait) { fxp = Wv / 2; fyp = Hv * 0.1; W = Wv * 0.1; } else { fxp = Wv * 0.14; fyp = Hv * 0.3; W = Math.min(Wv * 0.06, Hv * 0.13); } }
  else { fxp = Wv / 2; fyp = sleeping && cfg.clock ? Hv * (portrait ? 0.24 : 0.26) : Hv * 0.43; W = Math.min(Wv * 0.16, Hv * 0.28); }
  const H = W * 1.2 * (1 + eye.level * 0.08), gap = W * 0.8;
  const hopT = (now - eye.hop) / 520, hopY = hopT < 1 ? Math.sin(hopT * Math.PI) * W * 0.28 : 0;
  const wigT = (now - eye.wiggle) / 900, wigX = wigT < 1 ? Math.sin(wigT * Math.PI * 10) * W * 0.12 * (1 - wigT) : 0;
  const jit = now < eye.jitterUntil ? W * 0.12 : 0;
  const laugh = eye.emo === 'rire' ? Math.sin(now / 55) * W * 0.04 : 0;
  const breathe = Math.sin(now / 1700) * W * 0.025;
  let cx = fxp + eye.lookX * (panel ? W * 0.3 : Wv * 0.05) + wigX + rnd(-jit, jit);
  let cy = fyp + eye.lookY * (panel ? W * 0.2 : Hv * 0.035) - hopY + rnd(-jit, jit) + laugh + breathe;
  eye.face = { x: cx, y: cy, W, H, gap };
  const color = (now < eyeTintUntil && eyeTint) || eye.cur.color || themeColor();
  if (weatherOn) drawWeather(now, Wv, Hv, portrait);
  {
    // l'œil prend toute la hauteur ; endormi avec l'heure, il se range à gauche (ou en haut) et l'heure se met à côté
    const side = !panel && sleeping && cfg.clock;
    let R;
    if (panel) R = W * 1.1 / 1.22;
    else if (side) { R = (portrait ? Math.min(Wv * 0.34, Hv * 0.2) : Math.min(Hv * 0.4, Wv * 0.24)) / 1.22; cx = portrait ? Wv / 2 + eye.lookX * Wv * 0.03 : Wv * 0.29 + eye.lookX * Wv * 0.02; cy = (portrait ? Hv * 0.27 : Hv * 0.5) + breathe; }
    else { R = Math.min(Hv * 0.445, Wv * (portrait ? 0.44 : 0.36)) / 1.22; cy += Hv * 0.08; }
    eye.face = { x: cx, y: cy, W: R * 0.8, H: R, gap: R * 0.5, R };
    drawCyclops(cx, cy, R, blinkK, now);
    if (mode === 'think' || mode === 'connecting') { ctx.save(); ctx.fillStyle = color; for (let k = 0; k < 3; k++) { const ph = Math.sin(now / 160 - k * 0.9); ctx.globalAlpha = ph > 0.2 ? 1 : 0.35; ctx.beginPath(); ctx.arc(cx + R * 1.45 + k * R * 0.16, cy + R * 0.9 - Math.max(0, ph) * R * 0.04, R * 0.04, 0, Math.PI * 2); ctx.fill(); } ctx.restore(); }
  }
  if (mode === 'listen') { // petites barres qui montrent qu'il entend
    ctx.save(); ctx.fillStyle = color; ctx.globalAlpha = 0.8;
    const cyc1 = !panel, by = cyc1 ? cy + eye.face.R * 0.95 : cy + H * 1.25, bx = cyc1 ? cx + eye.face.R * 1.6 : cx;
    for (let i = -1; i <= 1; i++) { const bh = W * (0.06 + eye.mic * 0.35 * (1 - Math.abs(i) * 0.35) + Math.abs(Math.sin(now / 180 + i)) * 0.04); ctx.beginPath(); ctx.roundRect(bx + i * W * 0.14 - W * 0.04, by - bh / 2, W * 0.08, bh, W * 0.04); ctx.fill(); }
    ctx.restore();
  }
  if (sleeping && now > zAt) { pZ(); zAt = now + 1400; }
  drawParts(now);
  if (sleeping && cfg.clock && !panel) drawClock(now, Wv, Hv, portrait);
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
