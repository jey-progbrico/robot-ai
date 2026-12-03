// Actualité gratuite pour Louis : lit quelques flux RSS de médias français et renvoie les titres.
// Liste fermée de flux (pas d'adresse libre), rien n'est enregistré.
const FEEDS = {
  une: ['https://www.francetvinfo.fr/titres.rss', 'https://www.lemonde.fr/rss/une.xml'],
  sport: ['https://www.francetvinfo.fr/sports.rss', 'https://www.lequipe.fr/rss/actu_rss.xml'],
  monde: ['https://www.francetvinfo.fr/monde.rss', 'https://www.lemonde.fr/international/rss_full.xml'],
  eco: ['https://www.francetvinfo.fr/economie.rss'],
  tech: ['https://www.numerama.com/feed/', 'https://www.francetvinfo.fr/internet.rss'],
  culture: ['https://www.francetvinfo.fr/culture.rss'],
  sciences: ['https://www.francetvinfo.fr/sante.rss', 'https://www.numerama.com/sciences/feed/']
};
const clean = (s) => String(s || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/\s+/g, ' ').trim();
const tag = (block, name) => { const m = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i')); return m ? clean(m[1]) : ''; };

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=1200');
  const cat = FEEDS[req.query.cat] ? req.query.cat : 'une';
  const items = [];
  await Promise.all(FEEDS[cat].map(async (url) => {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Louis-robot (+https://louis-robot.vercel.app)' }, signal: AbortSignal.timeout(6000) });
      const xml = await r.text();
      const source = new URL(url).hostname.replace(/^www\./, '');
      for (const b of xml.split(/<item[\s>]/i).slice(1, 9)) {
        const titre = tag(b, 'title'); if (!titre) continue;
        items.push({ titre, resume: tag(b, 'description').slice(0, 220), date: tag(b, 'pubDate'), source });
      }
    } catch {}
  }));
  items.sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
  res.status(200).json({ cat, items: items.slice(0, 10) });
}
