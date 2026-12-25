// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Corps « La prison » (Bluetooth, service UART Nordic) ============
// Programme de l'ESP32 : firmware/belze-corps/corps.cpp — protocole texte, une commande par ligne.
// Le corps fait les réflexes (moteurs, capteurs, lumières) ; ici, c'est le cerveau : il décide quoi faire des touchers,
// suit le visage, fait bouger la prison avec les émotions et lance les mises à jour par Wi-Fi.
const UART = '6e400001-b5a3-f393-e0a9-e50e24dcca9e', RX = '6e400002-b5a3-f393-e0a9-e50e24dcca9e', TXC = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';
let bleDev = null, bleChar = null, bleSubs = [], bleBuf = '', bleChain = Promise.resolve(), bleRetry = 0, bleUserOff = false, bodyLog = [];
let following = false, followUntil = 0, lastFollowCmd = 0;
const body = { bat: 0, pct: -1, pan: null, incl: null, tel: 0, z: '00000', zero: 0, cal: 0, ver: '', cfg: {}, at: 0, maj: '', wifi: '', diag: '', ota: null };
const bodyOn = () => !!bleChar || cfg.bodySim;
function bodyLogAdd(t) { bodyLog.push(new Date().toLocaleTimeString('fr-FR') + '  ' + t); if (bodyLog.length > 10) bodyLog.shift(); const el = $('bLog'); if (el) el.textContent = bodyLog.join('\n'); }

// ---- Transport : Bluetooth du navigateur (Chrome) ou module natif de l'appli Android ----
const hexOf = (s) => [...new TextEncoder().encode(s)].map(b => b.toString(16).padStart(2, '0')).join('');
const textOfHex = (h) => new TextDecoder().decode(new Uint8Array((String(h).replace(/[^0-9a-f]/gi, '').match(/../g) || []).map(x => parseInt(x, 16))));
const BLE_NAT = () => plug('BluetoothLe');
async function bleConnect() {
  if (bleChar) { bleUserOff = true; try { if (BLE_NAT() && bleDev) await BLE_NAT().disconnect({ deviceId: bleDev.deviceId }); else bleDev.gatt.disconnect(); } catch {} return; }
  try {
    if (BLE_NAT()) {
      const B = BLE_NAT();
      await B.initialize({ androidNeverForLocation: true });
      try { const e = await B.isEnabled(); if (!e.value) { await B.requestEnable().catch(() => {}); } } catch {}
      bleDev = await B.requestDevice({ namePrefix: 'Belze', optionalServices: [UART] });
    } else {
      if (!navigator.bluetooth) { $('bleState').textContent = NATIVE ? 'mets d’abord l’appli à jour (Réglages › Mettre à jour)' : 'Bluetooth indisponible ici (utilise Chrome ou l’appli)'; return; }
      bleDev = await navigator.bluetooth.requestDevice({ filters: [{ namePrefix: 'Belze' }], optionalServices: [UART] });
      bleDev.addEventListener('gattserverdisconnected', onBleLost);
    }
    bleUserOff = false; await bleGatt();
  } catch (e) { $('bleState').textContent = /cancel|annul/i.test(e.message || '') ? 'non connecté' : 'échec : ' + String(e.message || e).slice(0, 60); }
}
async function bleGatt() {
  $('bleState').textContent = 'connexion…';
  if (BLE_NAT()) {
    const B = BLE_NAT(), id = bleDev.deviceId;
    for (const h of bleSubs.splice(0)) { try { h.remove(); } catch {} }      // jamais deux écoutes en double après une reconnexion
    try { bleSubs.push(await B.addListener('disconnected|' + id, () => onBleLost())); } catch {}
    await B.connect({ deviceId: id, timeout: 12000 });
    try { bleSubs.push(await B.addListener(`notification|${id}|${UART}|${TXC}`, (ev) => bleData(textOfHex(ev && ev.value)))); } catch {}
    await B.startNotifications({ deviceId: id, service: UART, characteristic: TXC });
    try { await B.requestConnectionPriority({ deviceId: id, connectionPriority: 1 }); } catch {}
    bleChar = { native: true, id };
  } else {
    const srv = await bleDev.gatt.connect(), svc = await srv.getPrimaryService(UART);
    bleChar = await svc.getCharacteristic(RX);
    try { const tx = await svc.getCharacteristic(TXC); tx.addEventListener('characteristicvaluechanged', (e) => bleData(new TextDecoder().decode(e.target.value))); await tx.startNotifications(); } catch {}
  }
  bleRetry = 0; $('bleState').textContent = 'connecté ✓'; bodyLogAdd('connecté à ' + (bleDev.name || 'Belze-Corps'));
  setTimeout(() => { bleSend('CFG?'); bodyLights(true); checkBodyUpdate(); }, 500);
  refreshSettings();
}
function onBleLost() {
  if (!bleChar && !bleDev) return;
  bleChar = null; refreshSettings(); bodyLogAdd('déconnecté');
  if (bleUserOff || !bleDev) { $('bleState').textContent = 'non connecté'; return; }
  const majEnCours = /^(ok|wifi|telechargement|\d)/.test(body.maj);
  if (bleRetry < (majEnCours ? 12 : 5)) { const d = (majEnCours ? 3000 : 1500) * ++bleRetry; $('bleState').textContent = 'reconnexion…'; setTimeout(() => { if (!bleChar && !bleUserOff) bleGatt().catch(onBleLost); }, d); }
  else $('bleState').textContent = 'perdu : touche pour reconnecter';
}
function bleData(txt) {
  bleBuf += txt; let i;
  while ((i = bleBuf.indexOf('\n')) >= 0) { const line = bleBuf.slice(0, i).trim(); bleBuf = bleBuf.slice(i + 1); if (line) bodyMsg(line); }
}
function bleSend(cmd) {
  if (cfg.bodyLockIncl && /^(MI|INCL)\b/.test(cmd)) return false;
  if (bleChar) {
    if (!/^(LED|LEDFX|AMB|TOURNE|INCL) /.test(cmd) || $('bDiag')?.checked) bodyLogAdd('→ ' + cmd);
    const bytes = new TextEncoder().encode(cmd + '\n');
    const CHUNK = 20;
    bleChain = bleChain.then(async () => {
      if (!bleChar) return;
      for (let i = 0; i < bytes.length; i += CHUNK) {
        if (!bleChar) return;
        const chunk = bytes.slice(i, i + CHUNK);
        if (bleChar.native) {
          const hex = [...chunk].map(b => b.toString(16).padStart(2, '0')).join('');
          await BLE_NAT().writeWithoutResponse({ deviceId: bleChar.id, service: UART, characteristic: RX, value: hex });
        } else if (bleChar.writeValueWithoutResponse) {
          await bleChar.writeValueWithoutResponse(chunk);
        } else {
          await bleChar.writeValue(chunk);
        }
        if (i + CHUNK < bytes.length) await new Promise(r => setTimeout(r, 15));
      }
    }).catch(() => {});
    return true;
  }
  if (cfg.bodySim) { bodyLogAdd('→ ' + cmd + '   (virtuel)'); simReply(cmd); return true; }
  return false;
}

// ---- Messages du corps ----
let hungryAt = 0;
const batHist = [];
function bodyMsg(line) {
  const [w, ...rest] = line.split(' '), kv = {}; rest.join(' ').replace(/(\w+)=(\S+)/g, (_, k, v) => kv[k] = v);
  if (w === 'ETAT') {
    const now = Date.now();
    Object.assign(body, { bat: +kv.bat || 0, pct: kv.pct !== undefined ? +kv.pct : -1, pan: kv.pan === '?' ? null : +kv.pan, incl: kv.incl === '?' ? null : +kv.incl, tel: +kv.tel || 0, z: kv.z || '00000', zero: +kv.zero || 0, cal: +kv.cal || 0, at: now });
    if (body.bat > 0) {
      batHist.push({ t: now, v: body.bat });
      while (batHist.length && now - batHist[0].t > 30000) batHist.shift();
      body.chg = batHist.length >= 2 && (body.bat - batHist[0].v >= 0.08 || body.bat >= 8.35);
    }
    paintBody();
    if (body.pct >= 0 && body.pct < 15 && Date.now() - hungryAt > 600000) { hungryAt = Date.now(); setEmotion('fatigue', 3500); if (mode === 'sleep') speakAny('Ma prison crève la dalle. Recharge-la, bourreau.'); }
    return;
  }
  if (w === 'DIAG') { body.diag = rest.join(' '); const el = $('bDiagOut'); if (el) el.textContent = body.diag.replace(/ /g, '\n'); return; }
  if (!/^(TOUCHE|LACHE)$/.test(w)) bodyLogAdd('← ' + line);
  const n = +rest[0];
  switch (w) {
    case 'BONJOUR': body.ver = rest[0] || ''; if (/^(ok)/.test(body.maj)) { body.maj = 'fini'; } checkBodyUpdate(); break;
    case 'CFG': for (const k in kv) body.cfg[k] = kv[k]; if (kv.v) body.ver = kv.v; break;
    case 'TOUCHE': case 'LACHE': case 'TAPE': case 'DOUBLE': case 'LONG': case 'GLISSE': bodyTouch(w, n, +rest[1]); break;
    case 'TEL': bodyPhone(n === 1); break;
    case 'BLOQUE': if (cooled('bloque', 20000)) { setEmotion('colere', 1800); speakAny(pick(['Aïe. Quelque chose me coince.', 'Je suis bloqué. Même mes chaînes ont des chaînes.'])); } break;
    case 'MAJ': body.maj = rest.join(' '); break;
    case 'WIFI': body.wifi = rest.join(' '); break;
    case 'ZERO': body.zeroMsg = rest.join(' '); break;
    case 'CAL': body.calMsg = rest.join(' '); if (/^touch/i.test(body.calMsg)) body.touchCal = body.calMsg; bleSend('CFG?'); break;
    case 'BAT': setEmotion('fatigue', 3000); break;
  }
  paintBody();
}

// ---- Les zones tactiles : réactions par défaut (un jeu peut les prendre pour lui) ----
// Zones 1 à 5 autour du socle. Un jeu peut définir game.onBody(type, zone) : il reçoit tout et rien d'autre ne se passe.
let lastTouchSay = 0, runeLedUntil = 0;
const RUNE_RGB = [[255, 255, 255], [30, 130, 255], [255, 20, 0], [255, 110, 0], [30, 230, 60]];
function bodyRuneColor(z) {
  const rgb = RUNE_RGB[(+z || 1) - 1];
  if (!rgb || !bodyOn()) return;
  runeLedUntil = performance.now() + 3500;
  lastLed = 'LED ' + rgb.join(' ');
  lastFx = 'fixe';
  bleSend(lastLed);
  bleSend('LEDFX fixe');
}
function bodyTouch(type, zone, zone2) {
  stim();
  if (type === 'TOUCHE' && !awake) wake();
  if (type === 'TOUCHE' || type === 'TAPE') bodyRuneColor(zone);
  if (game && game.onBody) { try { game.onBody(type, zone, zone2); } catch {} return; }
  if (type === 'TOUCHE' || type === 'LACHE') return;
  const canTalk = performance.now() - lastTouchSay > 6000;
  if (type === 'GLISSE' || type === 'LONG') {        // caresse : il se calme
    love(3); purr(); setEmotion('amoureux', 2200);
    if (canTalk && Math.random() < 0.35) { lastTouchSay = performance.now(); speakAny(pick(['Mmh… Ne crois pas que ça m’amadoue.', 'Continue. Enfin, si tu veux. Moi, je m’en fiche.', 'Ça fait cinq cents ans qu’on ne m’a pas gratté comme ça.'])); }
    return;
  }
  if (type === 'DOUBLE') { setEmotion('surpris', 1200); if (bodyOn() && cfg.bodyAuto) bleSend('GESTE colere'); if (canTalk) { lastTouchSay = performance.now(); speakAny(pick(['Deux fois ? Tu frappes à la porte de l’enfer ?', 'Oui, oui, j’ai compris. Je suis là.'])); } return; }
  if (type === 'TAPE') {                              // chatouille : il se tourne vers la zone et râle
    setEmotion(pick(['colere', 'surpris', 'malicieux']), 1500);
    if (bodyOn() && cfg.bodyAuto && body.zero) bleSend('VERS ' + zone);
    if (canTalk && Math.random() < 0.5) { lastTouchSay = performance.now(); speakAny(pick(['Hé ! On ne touche pas les barreaux.', 'Qui me chatouille ?', 'Encore toi.', 'Arrête, ça gratte.'])); }
  }
}
function bodyPhone(on) {
  if (on) { if (!awake) wake(); setEmotion('content', 2000); if (cooled('telPose', 120000)) speakAny(pick(['Ah. Ma prison est complète.', 'Me revoilà dans mon trône.'])); }
  else if (cooled('telOte', 120000)) speakAny(pick(['Hé ! Repose-moi sur mon sceau.', 'On ne déplace pas un démon comme ça.']));
}

// ---- Corps virtuel : répond comme le vrai programme, pour tester sans la prison ----
const simCfg = { lum: 60, panInv: 0, panVit: 70, panMin: 35, panLim: 170, panOff: 0, zone1: 0, zonePas: 72, inclInv: 0, inclK: 0, inclMin: -35, inclMax: 4, inclRepos: -5, inclVeille: -30, telInv: 0, seuil: 12, seuil1: 0, seuil2: 0, seuil3: 0, seuil4: 0, seuil5: 0, dodo: 0, bat: 1, auto: 0, reflexe: 1, v: 'virtuel' };
const sim = { pan: 0, incl: -5 };
function simReply(cmd) {
  const [c, a, b] = cmd.split(' ');
  if (c === 'CFG' && a && a !== '?' && a !== 'reset') simCfg[a] = +b;
  if (c === 'PAN') sim.pan = clamp(+a, -170, 170);
  if (c === 'TOURNE') sim.pan = clamp(sim.pan + +a, -170, 170);
  if (c === 'VERS') sim.pan = ((+a - 1) * 72 + 180) % 360 - 180;
  if (c === 'INCL') sim.incl = clamp(+a, -35, 4);
  if (c === 'CAL' && a === 'TOUCH') setTimeout(() => bodyMsg('CAL touch ok'), 100);
  if (c === 'WIFI' && a === 'TEST') setTimeout(() => bodyMsg('WIFI connecte ip=192.168.1.50 force=-60'), 900);
  else if (c === 'WIFI' && a && a !== 'EFFACE' && a !== '?') setTimeout(() => bodyMsg('WIFI enregistre ' + textOfHex(a)), 100);
  if (c === 'MAJ') { let p = 0; const iv = setInterval(() => { p += 20; bodyMsg(p > 100 ? 'MAJ ok' : 'MAJ ' + p + '%'); if (p > 100) { clearInterval(iv); setTimeout(() => bodyMsg('BONJOUR ' + (body.ota && body.ota.version || 'virtuel') + ' corps=prison'), 1500); } }, 500); }
  if (/^CFG/.test(cmd)) setTimeout(() => bodyMsg('CFG ' + Object.entries(simCfg).map(([k, v]) => k + '=' + v).join(' ')), 80);
}
setInterval(() => { if (cfg.bodySim && !bleChar) bodyMsg(`ETAT bat=7.71 pct=68 pan=${sim.pan} incl=${sim.incl} tel=1 z=00000 mvt=0 zero=1 cal=1`); }, 2000);

// ---- Mouvements (outil de l'IA et commandes vocales) ----
async function bodyMove(action, ms, deg) {
  if (!bodyOn()) return 'corps pas encore connecté : impossible de bouger';
  following = false;
  const d = clamp(Math.abs(+deg || 45), 5, 180);
  switch (action) {
    case 'avancer': case 'reculer': case 'viens_ici': return 'je suis enchaîné dans ma prison : je ne peux que tourner et lever ou baisser mon sceau';
    case 'tourner_gauche': bleSend('TOURNE ' + d); break;
    case 'tourner_droite': bleSend('TOURNE ' + -d); break;
    case 'regarder_face': bleSend('PAN 0'); break;
    case 'demi_tour': bleSend('TOURNE ' + (body.pan > 0 ? -180 : 180)); break;
    case 'tour_complet': case 'chercher': bleSend('GESTE cherche'); break;
    case 'lever': bleSend('INCL ' + (+deg || 4)); break;
    case 'baisser': bleSend('INCL ' + (deg ? -Math.abs(+deg) : -30)); break;
    case 'oui': bleSend('GESTE oui'); break;
    case 'non': bleSend('GESTE non'); break;
    case 'boude': bleSend('GESTE boude'); break;
    case 'danser': bleSend('GESTE danse'); break;
    case 'vers_zone': bleSend('VERS ' + (+deg || 1)); bodyRuneColor(+deg || 1); break;
    case 'stop': bleSend('ST'); break;
    case 'me_suivre': following = true; followUntil = Date.now() + 120000; return 'je te suis du regard pendant deux minutes';
    default: return 'mouvement inconnu';
  }
  return 'ok';
}
// Suivre le visage : la prison tourne vers la personne et lève ou baisse le sceau
function followStep() {
  if (!bodyOn() || !lastFace || body.pan === null) return;
  if (!(following || cfg.bodyFollow)) return;
  if (following && Date.now() > followUntil) following = false;
  const now = performance.now(); if (now - lastFollowCmd < 450) return;
  const sign = cfg.bodyFollowInv ? -1 : 1;
  const dx = lastFace.x * 28 * sign;                       // ≈ demi-champ de la caméra
  const dy = (lastFace.y || 0) * -12;
  if (Math.abs(dx) > 6) { lastFollowCmd = now; bleSend('TOURNE ' + Math.round(dx * 0.7) + ' 55'); }
  else if (body.cal && Math.abs(dy) > 4 && body.incl !== null) { lastFollowCmd = now; bleSend('INCL ' + Math.round(clamp(body.incl + dy * 0.6, -35, 4)) + ' 45'); }
}
// Danse sur la musique : un petit coup à chaque battement
function bodyBeat(side, beats) {
  if (!bodyOn() || !cfg.bodyAuto) return;
  bleSend(beats % 8 < 6 ? 'TOURNE ' + side * 12 + ' 90' : 'INCL ' + (side > 0 ? 0 : -10) + ' 90');
}

// ---- Émotions : petits gestes et lumières ----
let bodyEmoAt = 0, lastLed = '', lastFx = '', lastAmb = '';
const EMO_GESTE = { rire: 'rire', colere: 'colere', triste: 'boude', surpris: 'reveil', content: 'oui' };
const EMO_RGB = { amoureux: [255, 70, 150], colere: [255, 20, 0], triste: [80, 140, 255], surpris: [255, 255, 255], fatigue: [120, 90, 40] };
const EMO_AMB = { colere: [255, 0], triste: [0, 200], amoureux: [200, 120], fatigue: [40, 0] };
function bodyEmotion(name) {
  if (!bodyOn()) return;
  if (cfg.bodyAuto && EMO_GESTE[name] && !following && Date.now() - bodyEmoAt > 8000) { bodyEmoAt = Date.now(); bleSend('GESTE ' + EMO_GESTE[name]); }
  bodyLights();
}
function bodyLights(force) {
  if (!bodyOn() || !cfg.bodyLeds) return;
  if (!force && performance.now() < runeLedUntil) return;
  const hex = themeColor().replace('#', ''), th = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
  const emo = performance.now() < eye.emoUntil ? eye.emo : '';
  const rgb = EMO_RGB[emo] || th;
  const fx = (!awake || mode === 'off') ? 'braise' : (mode === 'think' || mode === 'connecting') ? 'respire' : 'fixe';
  const amb = !awake || mode === 'off' ? [0, 0] : EMO_AMB[emo] || [120, 40];
  const led = 'LED ' + rgb.join(' '), ab = 'AMB ' + amb.join(' ');
  if (force || led !== lastLed) { lastLed = led; bleSend(led); }
  if (force || fx !== lastFx) { lastFx = fx; bleSend('LEDFX ' + fx); }
  if (force || ab !== lastAmb) { lastAmb = ab; bleSend(ab); }
}
setInterval(() => bodyLights(), 700);

// ---- Mise à jour du corps par Wi-Fi ----
// Le site publie flash/ota.json (version, empreinte MD5) à chaque nouvelle version compilée par GitHub.
const verNum = (v) => String(v || '0').split('.').map(n => parseInt(n) || 0).reduce((a, n) => a * 1000 + n, 0);
async function checkBodyUpdate() {
  try { const r = await fetch('/flash/ota.json?t=' + Date.now(), { cache: 'no-store' }); if (r.ok) body.ota = await r.json(); } catch {}
  paintBody();
}
const bodyUpdateReady = () => !!(body.ota && body.ver && body.ver !== 'virtuel' && verNum(body.ota.version) > verNum(body.ver));
async function bodyUpdate() {
  if (!(cfg.bodyWifi && cfg.bodyWifi.ssid)) { body.maj = 'echec entre d’abord le Wi-Fi'; paintBody(); return; }
  body.maj = 'verif'; paintBody();
  await checkBodyUpdate();
  if (!body.ota) { body.maj = 'echec pas de version en ligne'; paintBody(); return; }
  if (!bodyUpdateReady()) { body.maj = 'deja'; paintBody(); return; }
  body.maj = 'demande'; paintBody();
  const url = /belzebuth\.vercel\.app|louis-robot\.vercel\.app/.test(location.host) ? ` ${location.origin}/flash/${body.ota.fichier}` : '';
  bleSend(`MAJ ${body.ota.md5}${url}`);
}
function bodyWifiSend() {
  const ssid = $('bWifiNom').value.trim(), pass = $('bWifiMdp').value;
  if (!ssid) return;
  cfg.bodyWifi = { ssid, pass }; saveCfg();                 // reste sur le téléphone (jamais dans le code)
  body.wifi = 'envoi'; paintBody();
  bleSend(`WIFI ${hexOf(ssid)} ${hexOf(pass)}`);
}
const MAJ_TXT = (m) => !m ? '' : m === 'verif' ? 'vérification…' : m === 'deja' ? `déjà à jour (${body.ver || '–'}) ✓` : m === 'demande' ? 'demande envoyée…' : m === 'wifi' ? 'connexion au Wi-Fi…' : m === 'telechargement' ? 'téléchargement…' : /^\d+%$/.test(m) ? 'téléchargement ' + m : m === 'ok' ? 'installé, il redémarre…' : m === 'fini' ? 'à jour ✓' : /^echec/.test(m) ? 'échec : ' + m.replace(/^echec ?/, '') : m;
const WIFI_TXT = (m) => !m ? '' : m === 'envoi' ? 'envoi…' : m === 'essai' ? 'essai en cours…' : /^connecte/.test(m) ? 'il se connecte ✓' : /^enregistre/.test(m) ? 'enregistré dans le corps ✓' : /^echec/.test(m) ? 'échec : ' + m.replace(/^echec ?/, '') : m === 'efface' ? 'effacé' : m === 'aucun' ? 'aucun Wi-Fi dans le corps' : m;

// ---- Page Corps des réglages ----
const RUNES = ['ᛏ', 'ᛋ', 'ᛉ', 'ᚠ', 'ᛇ'], RUNE_NAMES = ['Flèche', 'Éclair', 'Fourche', 'F', 'Double crochet'];
function paintBody() {
  if (!$('bBat')) return;
  const on = bodyOn(), c = body.cfg;
  $('bodyPanel').classList.toggle('off', !on);
  $('bBat').textContent = !on ? '–' : body.pct >= 0 ? `${body.pct} % · ${body.bat.toFixed(2)} V${body.chg ? ' ⚡' : ''}` : 'non mesurée';
  $('bTel').textContent = !on ? '–' : body.tel ? 'posé sur le sceau' : 'pas posé';
  $('bPan').textContent = !on ? '–' : body.pan === null ? 'repère pas encore trouvé' : `${Math.round(body.pan)}°` + (body.zero === 2 ? ' (de mémoire)' : '');
  $('bIncl').textContent = !on ? '–' : body.incl === null ? 'pas étalonnée' : `${body.incl.toFixed(1)}°`;
  if ($('bPadInfo')) $('bPadInfo').textContent = !on ? '–' : `${body.pct >= 0 ? body.bat.toFixed(2) + ' V' + (body.chg ? ' ⚡' : '') : '–'} · rot ${body.pan === null ? '?' : Math.round(body.pan) + '°'} · incl ${body.incl === null ? '?' : body.incl.toFixed(0) + '°'} · tél ${body.tel ? 'oui' : 'non'}`;
  $('bVer').textContent = !on ? '–' : (body.ver || c.v || '…') + (bodyUpdateReady() ? ` → ${body.ota.version} disponible` : body.ota && body.ver ? ' (à jour)' : '');
  [...document.querySelectorAll('#bZones i')].forEach((el, i) => el.classList.toggle('on', body.z[i] === '1'));
  document.querySelectorAll('[data-bcfg]').forEach(el => { if (c[el.dataset.bcfg] !== undefined) el.checked = +c[el.dataset.bcfg] === 1; });
  if ($('bPanVit') && document.activeElement !== $('bPanVit')) { const v = +(c.panVit || 70); $('bPanVit').value = v; $('bPanVitV').textContent = v + ' %'; }
  if ($('bInclVit') && document.activeElement !== $('bInclVit')) { const v = +(c.inclVit || 100); $('bInclVit').value = v; $('bInclVitV').textContent = v + ' %'; }
  if (c.lum !== undefined && document.activeElement !== $('bLum')) $('bLum').value = c.lum;
  if (c.seuil !== undefined && document.activeElement !== $('bSeuil')) $('bSeuil').value = 44 - c.seuil;   // curseur : à droite = plus sensible
  if ($('bTouchCalState')) $('bTouchCalState').textContent = body.touchCal ? 'recalibrées ✓' : 'ne rien toucher';
  const zBox = $('bSeuilZBox');
  if (zBox) {
    if (!zBox.dataset.ready) {
      zBox.dataset.ready = '1';
      zBox.innerHTML = [1, 2, 3, 4, 5].map(n =>
        `<div class="sx-row"><span class="sx-lbl" style="min-width:118px">${RUNES[n - 1]} ${RUNE_NAMES[n - 1]}</span><input type="range" id="bSeuil${n}" min="0" max="37" step="1"><span class="sx-val" id="bSeuil${n}V" style="min-width:52px;text-align:right">auto</span></div>`
      ).join('') + `<button class="sx-row sx-link" id="bSeuilReset">Tout remettre en auto</button>`;
      for (const n of [1, 2, 3, 4, 5]) {
        const el = $('bSeuil' + n);
        const sendZ = debounce(() => {
          const sv = +el.value;
          bleSend(`CFG seuil${n} ${sv > 0 ? 41 - sv : 0}`);
        });
        el.oninput = () => {
          const sv = +el.value;
          $('bSeuil' + n + 'V').textContent = sv > 0 ? `${41 - sv} %` : 'auto';
          sendZ();
        };
      }
      $('bSeuilReset').onclick = () => { for (const n of [1, 2, 3, 4, 5]) bleSend(`CFG seuil${n} 0`); };
    }
    let customCnt = 0;
    for (const n of [1, 2, 3, 4, 5]) {
      const v = +(c['seuil' + n] || 0);
      if (v > 0) customCnt++;
      const el = $('bSeuil' + n);
      if (el && document.activeElement !== el) {
        el.value = v > 0 ? Math.max(1, Math.min(37, 41 - v)) : 0;
        $('bSeuil' + n + 'V').textContent = v > 0 ? `${v} %` : 'auto';
      }
    }
    if ($('bSeuilZSum')) $('bSeuilZSum').textContent = customCnt ? `${customCnt} réglée${customCnt > 1 ? 's' : ''}` : 'auto';
  }
  $('bFollow').checked = !!cfg.bodyFollow; $('bFollowInv').checked = !!cfg.bodyFollowInv; $('cfgBodySim').checked = !!cfg.bodySim; $('cfgBodyAuto').checked = !!cfg.bodyAuto; $('cfgBodyLeds').checked = !!cfg.bodyLeds;
  for (const k of ['btnVrai', 'btnFaux']) if (document.activeElement !== $(k) || +$(k).value !== cfg[k]) $(k).value = cfg[k];
  if ($('bLockIncl')) $('bLockIncl').checked = !!cfg.bodyLockIncl;
  document.querySelectorAll('[data-pad="h"],[data-pad="b"]').forEach(el => { el.disabled = !!cfg.bodyLockIncl; el.style.opacity = cfg.bodyLockIncl ? '0.3' : ''; });
  if ($('bZoneInv')) $('bZoneInv').checked = +(c.zonePas ?? 72) < 0;
  if ($('bZone1Val') && document.activeElement !== $('bZone1Set')) $('bZone1Val').textContent = c.zone1 !== undefined ? `${c.zone1}°` : '';
  $('bleBtn').firstChild.textContent = bleChar ? 'Déconnecter le corps' : 'Connecter le corps';
  $('bZeroState').textContent = body.zeroMsg ? ({ recherche: 'recherche…', echec: 'pas trouvé : vérifie la fourche' }[body.zeroMsg] || (/^ok/.test(body.zeroMsg) ? 'trouvé ✓' : body.zeroMsg)) : '';
  $('bCalState').textContent = body.calMsg ? body.calMsg.replace(/^bas ok.*/, 'bas noté ✓ — monte-le droit').replace(/^droit ok.*/, 'étalonnée ✓').replace(/^face ok.*/, 'face notée ✓').replace(/^touch ok.*/, 'zones tactiles recalibrées ✓').replace(/^erreur/, 'erreur :') : '';
  $('bCalState').parentElement.hidden = !body.calMsg;
  if (cfg.bodyWifi && document.activeElement !== $('bWifiNom') && !$('bWifiNom').value) $('bWifiNom').value = cfg.bodyWifi.ssid || '';
  $('bWifiState').textContent = WIFI_TXT(body.wifi);
  $('bMajState').textContent = MAJ_TXT(body.maj) || (bodyUpdateReady() ? `version ${body.ota.version} prête à installer` : body.ota ? `dernière version : ${body.ota.version}` : '');
  $('bMajBtn').classList.toggle('hot', bodyUpdateReady());
}
const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
document.querySelectorAll('[data-bcfg]').forEach(el => el.onchange = () => bleSend(`CFG ${el.dataset.bcfg} ${el.checked ? 1 : 0}`));
$('bLum').oninput = debounce(() => bleSend('CFG lum ' + $('bLum').value));
$('bPanVit').oninput = (() => { const send = debounce(() => bleSend('CFG panVit ' + $('bPanVit').value)); return () => { const v = +$('bPanVit').value; body.cfg.panVit = v; $('bPanVitV').textContent = v + ' %'; send(); }; })();
$('bInclVit').oninput = (() => { const send = debounce(() => bleSend('CFG inclVit ' + $('bInclVit').value)); return () => { const v = +$('bInclVit').value; body.cfg.inclVit = v; $('bInclVitV').textContent = v + ' %'; send(); }; })();
$('bSeuil').oninput = debounce(() => bleSend('CFG seuil ' + (44 - $('bSeuil').value)));
$('cfgBodySim').onchange = () => { cfg.bodySim = $('cfgBodySim').checked; saveCfg(); if (cfg.bodySim) { body.ver = 'virtuel'; bleSend('CFG?'); bodyLights(true); checkBodyUpdate(); } refreshSettings(); };
$('cfgBodyAuto').onchange = () => { cfg.bodyAuto = $('cfgBodyAuto').checked; saveCfg(); };
$('cfgBodyLeds').onchange = () => { cfg.bodyLeds = $('cfgBodyLeds').checked; saveCfg(); if (!cfg.bodyLeds) { bleSend('LEDFX braise'); bleSend('AMB 0 0'); } else bodyLights(true); };
$('bFollow').onchange = () => { cfg.bodyFollow = $('bFollow').checked; saveCfg(); };
$('bFollowInv').onchange = () => { cfg.bodyFollowInv = $('bFollowInv').checked; saveCfg(); };
$('bDiag').onchange = () => { bleSend('DIAG ' + ($('bDiag').checked ? 1 : 0)); $('bDiagOut').hidden = !$('bDiag').checked; };
document.querySelectorAll('[data-bsend]').forEach(b => b.onclick = () => { buzz(10); bleSend(b.dataset.bsend); });
// boutons des jeux (Vrai / Faux, joueur 1 / joueur 2) : si on choisit deux fois la même pierre, on les échange
for (const [k, autre] of [['btnVrai', 'btnFaux'], ['btnFaux', 'btnVrai']]) $(k).onchange = () => {
  const z = +$(k).value; if (z === cfg[autre]) cfg[autre] = cfg[k];
  cfg[k] = z; saveCfg(); paintBody(); bleSend(`ZL ${z} 4`);
};
$('bZone1Set').onclick = () => {
  buzz(10);
  if (body.pan === null) { $('bZone1Val').textContent = 'cherche le zéro d’abord'; return; }
  const a = Math.round(body.pan);
  body.cfg.zone1 = a;
  bleSend('CFG zone1 ' + a);
  $('bZone1Val').textContent = a + '° ✓';
};
$('bZoneInv').onchange = () => {
  const pas = $('bZoneInv').checked ? -72 : 72;
  body.cfg.zonePas = pas;
  bleSend('CFG zonePas ' + pas);
};
$('bLockIncl').onchange = () => {
  cfg.bodyLockIncl = $('bLockIncl').checked;
  saveCfg();
  if (cfg.bodyLockIncl) { bleSend('ST'); bleSend('CFG inclK 0'); }
  paintBody();
};
$('bWifiSend').onclick = bodyWifiSend;
$('bWifiTest').onclick = () => { body.wifi = 'essai'; paintBody(); bleSend('WIFI TEST'); };
$('bMajBtn').onclick = bodyUpdate;
// Croix de commande : on garde le doigt appuyé. Sans étalonnage, les moteurs tournent « en direct » (MP / MI).
let padTimer = null;
const PAD = { g: ['MP', 1], d: ['MP', -1], h: ['MI', 1], b: ['MI', -1] };
document.querySelectorAll('[data-pad]').forEach(btn => {
  const go = () => { const p = PAD[btn.dataset.pad]; if (!p) { bleSend('ST'); return; } const pwr = p[0] === 'MP' ? +(body.cfg.panVit || 55) : +(body.cfg.inclVit || 100); bleSend(`${p[0]} ${p[1] * pwr} 350`); };
  btn.onpointerdown = (e) => { e.preventDefault(); btn.classList.add('on'); go(); clearInterval(padTimer); if (btn.dataset.pad !== 'st') padTimer = setInterval(go, 250); };
  const end = () => { if (!btn.classList.contains('on')) return; btn.classList.remove('on'); clearInterval(padTimer); if (btn.dataset.pad !== 'st') bleSend('ST'); };
  btn.onpointerup = end; btn.onpointerleave = end; btn.onpointercancel = end;
});
