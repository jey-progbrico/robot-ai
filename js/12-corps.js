// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Corps (Bluetooth, service UART Nordic) ============
// Programme de l'ESP32 : firmware/louis-corps/louis-corps.ino — protocole texte, une commande par ligne.
const UART = '6e400001-b5a3-f393-e0a9-e50e24dcca9e', RX = '6e400002-b5a3-f393-e0a9-e50e24dcca9e', TXC = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';
let bleDev = null, bleChar = null, bleBuf = '', bleChain = Promise.resolve(), bleRetry = 0, bleUserOff = false;
let following = false, followUntil = 0, lastFollowCmd = 0, bodyLog = [];
const body = { bat: 0, pct: -1, bordG: 0, bordD: 0, ver: '', cfg: {}, at: 0 };
const bodyOn = () => !!bleChar || cfg.bodySim;
function bodyLogAdd(t) { bodyLog.push(new Date().toLocaleTimeString('fr-FR') + '  ' + t); if (bodyLog.length > 8) bodyLog.shift(); const el = $('bLog'); if (el) el.textContent = bodyLog.join('\n'); }
async function bleConnect() {
  if (bleChar) { bleUserOff = true; try { bleDev.gatt.disconnect(); } catch {} return; }
  if (!navigator.bluetooth) { $('bleState').textContent = 'Bluetooth indisponible ici (utilise Chrome)'; return; }
  try {
    bleDev = await navigator.bluetooth.requestDevice({ filters: [{ namePrefix: 'Louis' }], optionalServices: [UART] });
    bleDev.addEventListener('gattserverdisconnected', onBleLost);
    bleUserOff = false; await bleGatt();
  } catch (e) { $('bleState').textContent = /cancel/i.test(e.message) ? 'non connecté' : 'échec : ' + e.message.slice(0, 60); }
}
async function bleGatt() {
  $('bleState').textContent = 'connexion…';
  const srv = await bleDev.gatt.connect(), svc = await srv.getPrimaryService(UART);
  bleChar = await svc.getCharacteristic(RX);
  try { const tx = await svc.getCharacteristic(TXC); tx.addEventListener('characteristicvaluechanged', (e) => bleData(new TextDecoder().decode(e.target.value))); await tx.startNotifications(); } catch {}
  bleRetry = 0; $('bleState').textContent = 'connecté ✓'; bodyLogAdd('connecté à ' + bleDev.name);
  setTimeout(() => { bleSend('CFG?'); bodyLights(true); }, 400);
  refreshSettings();
}
function onBleLost() {
  bleChar = null; refreshSettings(); bodyLogAdd('déconnecté');
  if (bleUserOff || !bleDev) { $('bleState').textContent = 'non connecté'; return; }
  if (bleRetry < 5) { const d = 1500 * ++bleRetry; $('bleState').textContent = 'reconnexion…'; setTimeout(() => { if (!bleChar && !bleUserOff) bleGatt().catch(onBleLost); }, d); }
  else $('bleState').textContent = 'perdu : touche pour reconnecter';
}
function bleData(txt) {
  bleBuf += txt; let i;
  while ((i = bleBuf.indexOf('\n')) >= 0) { const line = bleBuf.slice(0, i).trim(); bleBuf = bleBuf.slice(i + 1); if (line) bodyMsg(line); }
}
let edgeAt = 0, hungryAt = 0;
function bodyMsg(line) {
  const [w, ...rest] = line.split(' '), kv = {}; rest.join(' ').replace(/(\w+)=(\S+)/g, (_, k, v) => kv[k] = v);
  if (w === 'ETAT') {
    Object.assign(body, { bat: +kv.bat || 0, pct: kv.pct !== undefined ? +kv.pct : -1, bordG: +kv.bordG || 0, bordD: +kv.bordD || 0, at: Date.now() });
    paintBody();
    if (body.pct >= 0 && body.pct < 15 && Date.now() - hungryAt > 600000) { hungryAt = Date.now(); setEmotion('fatigue', 3500); if (mode === 'sleep') say('Mes batteries crèvent la dalle. Recharge-moi, bourreau.', 2800); }
    return;
  }
  bodyLogAdd('← ' + line);
  if (w === 'BORD' && Date.now() - edgeAt > 4000) { edgeAt = Date.now(); following = false; setEmotion('surpris', 1500); eye.hop = performance.now(); say('Ouh là ! Le vide ! Tu veux ma mort ?', 2000); }
  if (w === 'LIGNE' && rest[0] === 'fin') { setEmotion('content', 1500); if (mode === 'sleep') say('Fin de la ligne. Passionnant.', 1800); }
  if (w === 'BONJOUR') body.ver = rest[0] || '';
  if (w === 'CFG') { for (const k in kv) body.cfg[k] = kv[k]; if (kv.v) body.ver = kv.v; paintBody(); }
}
function bleSend(cmd) {
  if (bleChar) { bodyLogAdd('→ ' + cmd); bleChain = bleChain.then(() => bleChar && bleChar.writeValueWithoutResponse ? bleChar.writeValueWithoutResponse(new TextEncoder().encode(cmd + '\n')) : bleChar && bleChar.writeValue(new TextEncoder().encode(cmd + '\n'))).catch(() => {}); return true; }
  if (cfg.bodySim) { bodyLogAdd('→ ' + cmd + '   (virtuel)'); simReply(cmd); return true; }
  return false;
}
// Corps virtuel : répond comme le vrai programme, pour tester sans le robot
const simCfg = { max: 75, vit: 70, invG: 0, invD: 0, trimG: 0, trimD: 0, bord: 1, bordInv: 0, lum: 60, servo: 0, pont: 3.128, bat: 1, v: 'virtuel' };
function simReply(cmd) {
  const m = cmd.match(/^CFG (\w+) (\S+)/);
  if (m) { if (m[1] === 'reset') Object.assign(simCfg, { invG: 0, invD: 0, trimG: 0, trimD: 0, vit: 70, bord: 1, bordInv: 0, lum: 60, servo: 0 }); else simCfg[m[1]] = +m[2]; }
  if (/^CFG/.test(cmd)) setTimeout(() => bodyMsg('CFG ' + Object.entries(simCfg).map(([k, v]) => k + '=' + v).join(' ')), 80);
}
setInterval(() => { if (cfg.bodySim && !bleChar) bodyMsg('ETAT bat=7.71 pct=68 bordG=0 bordD=0 mvt=0'); }, 2000);

// ---- Mouvements ----
const turnMs = (deg) => Math.round((cfg.bodyTurnMs || 450) * Math.abs(deg) / 90);
async function bodyMove(action, ms, deg) {
  if (!bodyOn()) return 'corps pas encore connecté : impossible de bouger';
  ms = clamp(+ms || 800, 100, 5000);
  following = false;
  switch (action) {
    case 'avancer': bleSend('AV ' + ms); break;
    case 'reculer': bleSend('AR ' + ms); break;
    case 'tourner_gauche': bleSend('TG ' + turnMs(deg || 90)); break;
    case 'tourner_droite': bleSend('TD ' + turnMs(deg || 90)); break;
    case 'demi_tour': bleSend('TD ' + turnMs(180)); break;
    case 'tour_complet': bleSend('TD ' + turnMs(360)); break;
    case 'danser': bleSend('DA'); break;
    case 'stop': bleSend('ST'); break;
    case 'me_suivre': following = true; followUntil = Date.now() + 60000; return 'je te suis pendant une minute';
    case 'viens_ici': following = true; followUntil = Date.now() + 15000; return 'j’arrive';
    default: return 'mouvement inconnu';
  }
  return 'ok';
}
function followStep() {
  if (!following || !bodyOn() || !lastFace) return;
  if (Date.now() > followUntil && !cfg._followOn) { following = false; bleSend('ST'); return; }
  const now = performance.now(); if (now - lastFollowCmd < 250) return; lastFollowCmd = now;
  const turn = clamp(lastFace.x * 70, -55, 55), fwd = lastFace.size < 0.16 ? 45 : lastFace.size > 0.3 ? -30 : 0;
  if (Math.abs(turn) < 8 && fwd === 0) { if (followUntil - Date.now() < 14000 && !cfg._followOn && lastFace.size > 0.2) { following = false; bleSend('ST'); } return; }
  bleSend(`M ${Math.round(fwd + turn)} ${Math.round(fwd - turn)} 350`);
}
setInterval(() => { if (following && bodyOn() && lastFace && performance.now() - lastFace.t > 2000) bleSend('ST'); }, 1000);

// ---- Émotions : petits mouvements et LED ----
let bodyEmoAt = 0, lastLed = '', lastFx = '';
const EMO_MOVES = {
  content: [[45, -45, 140], [-45, 45, 140]], rire: [[50, -50, 120], [-50, 50, 120], [50, -50, 120], [-50, 50, 120]],
  surpris: [[-60, -60, 180]], triste: [[-35, -35, 400]], colere: [[60, -60, 100], [-60, 60, 100], [60, -60, 100]],
  amoureux: [[40, 40, 250]], etourdi: [[60, -60, 700]], malicieux: [[40, -40, 120]]
};
const EMO_RGB = { amoureux: [255, 70, 150], colere: [255, 50, 30], triste: [80, 140, 255], surpris: [255, 255, 255], fatigue: [120, 90, 40] };
function bodyEmotion(name) {
  if (!bodyOn()) return;
  if (cfg.bodyAuto && EMO_MOVES[name] && !following && Date.now() - bodyEmoAt > 5000) {
    bodyEmoAt = Date.now(); let t = 0;
    for (const [g, d, ms] of EMO_MOVES[name]) { setTimeout(() => bleSend(`M ${g} ${d} ${ms + 40}`), t); t += ms; }
  }
  bodyLights();
}
function bodyLights(force) {
  if (!bodyOn() || !cfg.bodyLeds) return;
  const hex = themeColor().replace('#', ''), th = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
  const rgb = (performance.now() < eye.emoUntil && EMO_RGB[eye.emo]) || th;
  const fx = (!awake || mode === 'off') ? 'eteint' : mode === 'think' || mode === 'connecting' ? 'charge' : mode === 'listen' ? 'fixe' : 'respire';
  const led = 'LED ' + rgb.join(' ');
  if (force || led !== lastLed) { lastLed = led; bleSend(led); }
  if (force || fx !== lastFx) { lastFx = fx; bleSend('LEDFX ' + fx); }
}
setInterval(() => bodyLights(), 700);

// ---- Page Corps des réglages ----
function paintBody() {
  if (!$('bBat')) return;
  const on = bodyOn(), c = body.cfg;
  $('bodyPanel').classList.toggle('off', !on);
  $('bBat').textContent = !on ? '–' : body.pct >= 0 ? `${body.pct} % · ${body.bat.toFixed(2)} V` : 'non mesurée';
  $('bEdge').textContent = !on ? '–' : `gauche : ${body.bordG ? 'vide' : 'table'} · droite : ${body.bordD ? 'vide' : 'table'}`;
  $('bVer').textContent = !on ? '–' : (body.ver || c.v || '…');
  document.querySelectorAll('[data-bcfg]').forEach(el => { if (c[el.dataset.bcfg] !== undefined) el.checked = +c[el.dataset.bcfg] === 1; });
  const tg = +c.trimG || 0, td = +c.trimD || 0, trim = tg < 0 ? tg : td < 0 ? -td : 0;
  if (document.activeElement !== $('bTrim')) $('bTrim').value = trim; $('trimOut').textContent = trim ? `· ${trim > 0 ? '+' : ''}${trim}` : '';
  if (c.vit !== undefined && document.activeElement !== $('bVit')) $('bVit').value = c.vit; $('vitOut').textContent = c.vit ? `· ${c.vit} %` : '';
  if (c.lum !== undefined && document.activeElement !== $('bLum')) $('bLum').value = c.lum;
  $('bTurn').value = cfg.bodyTurnMs || 450; $('turnOut').textContent = `· ${cfg.bodyTurnMs || 450} ms`;
  $('headRow').hidden = +c.servo !== 1;
  $('bFollow').checked = !!cfg._followOn; $('cfgBodySim').checked = !!cfg.bodySim; $('cfgBodyAuto').checked = !!cfg.bodyAuto; $('cfgBodyLeds').checked = !!cfg.bodyLeds;
  $('bleBtn').firstChild.textContent = bleChar ? 'Déconnecter le corps' : 'Connecter le corps';
}
const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
document.querySelectorAll('[data-bcfg]').forEach(el => el.onchange = () => bleSend(`CFG ${el.dataset.bcfg} ${el.checked ? 1 : 0}`));
$('bTrim').oninput = debounce(() => { const v = +$('bTrim').value; bleSend(`CFG trimG ${v < 0 ? v : 0}`); bleSend(`CFG trimD ${v > 0 ? -v : 0}`); });
$('bVit').oninput = debounce(() => bleSend('CFG vit ' + $('bVit').value));
$('bLum').oninput = debounce(() => bleSend('CFG lum ' + $('bLum').value));
$('bHead').oninput = debounce(() => bleSend('TETE ' + $('bHead').value), 120);
$('bTurn').oninput = () => { cfg.bodyTurnMs = +$('bTurn').value; saveCfg(); $('turnOut').textContent = `· ${cfg.bodyTurnMs} ms`; };
$('cfgBodySim').onchange = () => { cfg.bodySim = $('cfgBodySim').checked; saveCfg(); if (cfg.bodySim) { body.ver = 'virtuel'; bleSend('CFG?'); bodyLights(true); } refreshSettings(); };
$('cfgBodyAuto').onchange = () => { cfg.bodyAuto = $('cfgBodyAuto').checked; saveCfg(); };
$('cfgBodyLeds').onchange = () => { cfg.bodyLeds = $('cfgBodyLeds').checked; saveCfg(); if (!cfg.bodyLeds) bleSend('LEDFX eteint'); else bodyLights(true); };
$('bFollow').onchange = () => { cfg._followOn = $('bFollow').checked; following = cfg._followOn; followUntil = Date.now() + 3600000; if (!following) bleSend('ST'); };
$('bReset').onclick = () => bleSend('CFG reset 1');
document.querySelectorAll('[data-act]').forEach(b => b.onclick = () => bodyMove({ quart: 'tourner_droite', tour: 'tour_complet', danse: 'danser' }[b.dataset.act]));
let padTimer = null;
const PAD = { av: [1, 1], ar: [-1, -1], tg: [-1, 1], td: [1, -1] };
document.querySelectorAll('[data-pad]').forEach(b => {
  const go = () => { const p = PAD[b.dataset.pad]; if (!p) { bleSend('ST'); return; } const v = +(body.cfg.vit || 70); bleSend(`M ${p[0] * v} ${p[1] * v} 450`); };
  b.onpointerdown = (e) => { e.preventDefault(); b.classList.add('on'); go(); clearInterval(padTimer); if (b.dataset.pad !== 'st') padTimer = setInterval(go, 300); };
  const end = () => { if (!b.classList.contains('on')) return; b.classList.remove('on'); clearInterval(padTimer); if (b.dataset.pad !== 'st') bleSend('ST'); };
  b.onpointerup = end; b.onpointerleave = end; b.onpointercancel = end;
});
