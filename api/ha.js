// Relais Home Assistant pour les testeurs : la page appelle /api/ha?path=/api/states
// avec l'en-tête X-HA-Base: https://maison.exemple.fr et le jeton de l'utilisateur.
// Le relais ne stocke rien et n'accepte que l'API REST de Home Assistant, en https, vers une adresse publique.
import { lookup } from 'node:dns/promises';
import net from 'node:net';

const PATH_OK = /^\/api\/(|config|states|states\/[a-z_]+\.[\w-]+|services\/[a-z_]+\/[a-z_]+(\?return_response(=true)?)?)$/;

function privateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith('::ffff:')) return privateIp(v.slice(7));
  return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80');
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ message: 'méthode refusée' });
    const path = String(req.query.path || '');
    if (!PATH_OK.test(path)) return res.status(400).json({ message: 'chemin refusé' });
    if (/^\/api\/services\/(lock|alarm_control_panel)\//.test(path)) return res.status(403).json({ message: 'serrures et alarme bloquées' });
    const auth = req.headers.authorization || '';
    if (!/^Bearer [\w.-]{20,}$/.test(auth)) return res.status(401).json({ message: 'jeton manquant' });
    let base;
    try { base = new URL(String(req.headers['x-ha-base'] || '')); } catch { return res.status(400).json({ message: 'adresse invalide' }); }
    if (base.protocol !== 'https:' || base.username || base.password) return res.status(400).json({ message: 'adresse https requise' });
    const host = base.hostname.replace(/^\[|\]$/g, '');
    if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return res.status(400).json({ message: 'adresse locale : Home Assistant doit être accessible depuis Internet' });
    const ips = net.isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
    if (!ips.length || ips.some(x => privateIp(x.address))) return res.status(400).json({ message: 'adresse locale : Home Assistant doit être accessible depuis Internet' });

    const prefix = base.pathname.replace(/\/+$/, '');
    const target = `${base.origin}${prefix}${path}`;
    const r = await fetch(target, {
      method: req.method,
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: req.method === 'POST' ? JSON.stringify(req.body || {}) : undefined,
      redirect: 'manual',
      signal: AbortSignal.timeout(10000)
    });
    const text = await r.text();
    res.status(r.status >= 300 && r.status < 400 ? 502 : r.status);
    res.setHeader('Content-Type', r.headers.get('content-type') || 'application/json');
    return res.send(text.slice(0, 4_000_000));
  } catch (e) {
    return res.status(502).json({ message: 'Home Assistant injoignable : ' + String(e && e.message || e).slice(0, 120) });
  }
}
