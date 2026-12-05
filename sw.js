// Louis : garde l'application et ses bibliothèques sur le téléphone pour démarrer vite et marcher sans Internet.
// La page elle-même : réseau d'abord (pour recevoir les mises à jour), copie gardée si pas de réseau.
// Bibliothèques et modèles (voix, vision) : copie gardée d'abord, ils ne changent jamais à la même adresse.
const PAGE = 'louis-page-v3', LIBS = 'louis-libs-v1';
const LIB_HOSTS = ['cdn.jsdelivr.net', 'esm.run', 'storage.googleapis.com']; // les voix et le cerveau local ont déjà leur propre stockage

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(PAGE).then(c => c.addAll(['./', 'index.html', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png']).catch(() => {})));
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (![PAGE, LIBS, 'louis-voix'].includes(k)) await caches.delete(k); // louis-voix : phrases dites avec la voix naturelle
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // jamais en cache : API, IA, météo, maison, radio
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/ha') || req.destination === 'audio' || /icecast|googleapis\.com\/v1|generativelanguage|groq|open-meteo|wikipedia/.test(url.href)) return;
  if (url.origin === location.origin) {
    if (url.pathname.startsWith('/flash/')) return;
    e.respondWith((async () => {
      try { const r = await fetch(req); if (r.ok) (await caches.open(PAGE)).put(req, r.clone()); return r; }
      catch { return (await caches.match(req, { ignoreSearch: true })) || (await caches.match('index.html')) || Response.error(); }
    })());
    return;
  }
  if (LIB_HOSTS.includes(url.hostname)) {
    e.respondWith((async () => {
      const hit = await caches.match(req); if (hit) return hit;
      const r = await fetch(req);
      if (r.ok && (r.type === 'cors' || r.type === 'basic')) { const c = await caches.open(LIBS); c.put(req, r.clone()).catch(() => {}); }
      return r;
    })());
  }
});
