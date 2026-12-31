// Morceau de l'application (assemblé dans app.js par outils/assembler.mjs)
// ============ Dans l'application Android (coquille Capacitor) ============
// La page est la même que dans Chrome ; dans l'appli, ce que la « WebView » ne sait pas faire passe par des modules natifs.
const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const plug = (n) => NATIVE && window.Capacitor.Plugins ? window.Capacitor.Plugins[n] : null;

// ---- L'oreille : la WebView n'a pas la reconnaissance vocale de Chrome, on branche celle d'Android à la place ----
// Même mode d'emploi que la reconnaissance du navigateur (lang, interimResults, start, stop, abort, onresult, onend, onerror),
// pour que le réveil et l'écoute éco marchent sans changer leur code.
if (NATIVE && !(window.SpeechRecognition || window.webkitSpeechRecognition) && plug('Ecoute')) {
  const E = plug('Ecoute');
  let actif = null, autorise = null;
  E.addListener('resultat', (d) => { if (actif && d.id === actif._id) actif._resultat(d.textes || [], !!d.final); });
  E.addListener('fin', (d) => { if (actif && d.id === actif._id) actif._fin(d.erreur); });
  class OreilleNative {
    constructor() { this.lang = 'fr-FR'; this.interimResults = false; this.continuous = false; this.maxAlternatives = 1; this.onresult = this.onend = this.onerror = null; this._id = -1; this._fini = false; this._dernier = null; }
    async start() {
      if (actif && actif !== this) actif.abort();
      actif = this; this._fini = false;
      if (autorise === null) { try { autorise = !!(await E.autorisation()).accorde; } catch { autorise = false; } }
      if (!autorise) { autorise = null; this.onerror && this.onerror({ error: 'not-allowed' }); return this._fin('not-allowed', true); }
      try { const r = await E.demarrer({ langue: this.lang, partiel: true, muet: true, alternatives: Math.max(1, this.maxAlternatives) }); this._id = r.id; }
      catch (e) { this.onerror && this.onerror({ error: 'audio-capture' }); this._fin('audio-capture', true); return; }
      clearTimeout(this._garde); this._garde = setTimeout(() => this._fin('no-speech'), 20000); // filet : jamais bloqué
    }
    stop() { if (actif === this) E.arreter().catch(() => {}); }
    abort() { if (actif !== this) return; this._dernier = null; E.annuler().catch(() => {}); this._fin('aborted'); }
    _resultat(textes, final) {
      clearTimeout(this._garde); this._garde = setTimeout(() => this._fin('no-speech'), 20000);
      const res = textes.slice(0, Math.max(1, this.maxAlternatives)).map(t => ({ transcript: t, confidence: 0.9 }));
      res.isFinal = final; this._dernier = final ? null : res;
      this.onresult && this.onresult({ resultIndex: 0, results: [res] });
    }
    _fin(erreur, deja) {
      if (this._fini) return; this._fini = true; clearTimeout(this._garde);
      if (this._dernier && erreur !== 'aborted') { const r = this._dernier; r.isFinal = true; this._dernier = null; this.onresult && this.onresult({ resultIndex: 0, results: [r] }); }
      if (erreur && !deja && erreur !== 'aborted' && this.onerror) this.onerror({ error: erreur });
      if (actif === this) actif = null;
      this.onend && this.onend();
    }
  }
  window.SpeechRecognition = OreilleNative;
}

// ---- Mises à jour ----
// Le code de Belzé vient de belzebuth.vercel.app : il est à jour à chaque ouverture. Seule la coquille (modules natifs)
// demande de télécharger une nouvelle APK, publiée par GitHub dans les « Releases » du dépôt.
const APK_REPO = 'jey-progbrico/belzebuth';
async function appInfo() { try { return await plug('App').getInfo(); } catch { return null; } }
async function latestApk() {
  const r = await fetch(`https://api.github.com/repos/${APK_REPO}/releases?per_page=15`, { headers: { Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error('GitHub ' + r.status);
  for (const rel of await r.json()) {
    const m = /^apk-(\d+)$/.exec(rel.tag_name || ''), a = (rel.assets || []).find(x => /\.apk$/i.test(x.name));
    if (m && a && !rel.draft) return { build: +m[1], url: a.browser_download_url, date: rel.published_at };
  }
  return null;
}
// renvoie { appli, derniere } : la version installée et la dernière publiée (null si on n'est pas dans l'appli)
async function apkStatus() {
  if (!NATIVE) return null;
  const info = await appInfo(), cur = info ? +info.build || 0 : 0;
  let last = null; try { last = await latestApk(); } catch {}
  return { cur, last, nouvelle: !!(last && last.build > cur) };
}
function reloadLatest() {
  (async () => { try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); } catch {} location.reload(); })();
}

// ---- Réveil hors ligne (écran éteint, modèle belze.onnx dans l'appli Android) ----
if (NATIVE && plug('Reveil')) {
  plug('Reveil').addListener('reveil', () => {
    if (typeof wake === 'function') wake();
    setTimeout(() => {
      if ((typeof ws !== 'undefined' && ws) || (typeof eco !== 'undefined' && eco.on)) return;
      if (typeof startSession === 'function') startSession();
    }, 350);
  });
}
async function syncWakeBg(on) {
  if (!NATIVE || !plug('Reveil')) return { ok: false, erreur: 'mets d’abord l’appli à jour' };
  try { return await plug('Reveil').activer({ actif: !!on }); }
  catch (e) { return { ok: false, erreur: String(e && e.message || e).slice(0, 80) }; }
}
