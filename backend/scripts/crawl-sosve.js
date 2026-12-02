// Builds the knowledge base of the "3am Khmayes" chatbot from the official site sosve.tn.
// Run:  node scripts/crawl-sosve.js      (writes knowledge/sosve.json)
// It reads the site's sitemaps, downloads each page politely (one at a time), keeps the
// readable text and removes the menus / footers that repeat on every page.

const fs = require('node:fs');
const path = require('node:path');

const SITE = 'https://www.sosve.tn';
const OUT = path.join(__dirname, '..', 'knowledge', 'sosve.json');
const SKIP = /(panier|commande|paiement|mon-compte|wishlist|compare|boutique|formulaire|\/cart|checkout)/i;
const UA = 'SOS-Merci-hackathon-bot/1.0 (student project; builds a FAQ from public pages)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ar,fr' } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', laquo: '«', raquo: '»', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…', ndash: '–', mdash: '—' };
function decode(s) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

function toText(html) {
  const title = decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [, ''])[1]).replace(/\s+/g, ' ').trim();
  const lang = (html.match(/<html[^>]*\blang="([a-z]{2})/i) || [, ''])[1];
  let body = html
    .replace(/<(script|style|noscript|svg|iframe|template|form|select)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(header|footer|nav)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(br|\/p|\/h[1-6]|\/li|\/div|\/section|\/tr|\/td|\/th|\/a)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  body = decode(body);
  const lines = body
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 1);
  return { title, lang, lines };
}

(async () => {
  const urls = [];
  for (const sm of ['page-sitemap.xml', 'post-sitemap.xml']) {
    const xml = await get(`${SITE}/${sm}`);
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) if (!SKIP.test(m[1])) urls.push(m[1]);
  }
  console.log(`${urls.length} pages to read`);

  const pages = [];
  for (const [i, url] of urls.entries()) {
    try {
      const { title, lang, lines } = toText(await get(url));
      pages.push({ url: decodeURI(url), title, lang, lines });
      process.stdout.write(`\r${i + 1}/${urls.length}`);
    } catch (e) {
      console.log(`\nskip ${url}: ${e.message}`);
    }
    await sleep(300);
  }

  // Remove boilerplate: lines that appear on many pages (menus, ticker, footer, buttons).
  const seen = new Map();
  for (const p of pages) for (const l of new Set(p.lines)) seen.set(l, (seen.get(l) || 0) + 1);
  const limit = Math.max(4, Math.floor(pages.length * 0.08));
  const out = pages
    .map((p) => {
      const kept = [];
      for (const l of p.lines) if (seen.get(l) < limit && kept[kept.length - 1] !== l) kept.push(l);
      return { url: p.url, title: (p.title.split(/\s[-–|]\s/)[0] || p.title).trim(), lang: p.lang, text: kept.join('\n') };
    })
    .filter((p) => p.text.length > 120);

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ source: SITE, fetchedAt: new Date().toISOString(), pages: out }, null, 1));
  const chars = out.reduce((s, p) => s + p.text.length, 0);
  console.log(`\nSaved ${out.length} pages, ${chars} characters → ${path.relative(process.cwd(), OUT)}`);
})();
