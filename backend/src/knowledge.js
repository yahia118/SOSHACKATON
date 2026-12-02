// Knowledge base of the "3am Khmayes" chatbot: text of the official site sosve.tn
// (built by scripts/crawl-sosve.js into knowledge/sosve.json).
// Pages are cut into passages; a small BM25 search finds the passages that match a question.

const fs = require('node:fs');
const path = require('node:path');

const FILE = path.join(__dirname, '..', 'knowledge', 'sosve.json');
const PASSAGE_CHARS = 1100;

// Arabic + French normalisation so that "الأطفال", "الاطفال" and "اطفال" match, and "été" = "ete".
function normalize(s) {
  return String(s)
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')          // French accents
    .replace(/[ً-ٰٟـ]/g, '')                 // Arabic diacritics + tatweel
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
}

const STOP = new Set(('في من على الى عن مع هل ما ماذا كيف شنو شنية اشنو علاش وين قداش اش هو هي هذا هذه ذلك التي الذي ' +
  'او و ثم ان انا انت احنا نحب نجم يا بش باش كان لا لم لن قد كل اي عند ' +
  'le la les de des du un une et ou en au aux est sont pour par sur dans avec que qui quoi quel quelle comment ' +
  'ce cette ces il elle je tu nous vous ils a the of and is to in what how').split(/\s+/));

function tokens(s) {
  return normalize(s)
    .split(/[^a-z0-9ء-ي]+/)
    .map((t) => (t.length > 4 && t.startsWith('ال') ? t.slice(2) : t)) // drop the Arabic article
    .map((t) => (t.length > 4 && /^(وال|بال|لل|فال)/.test(t) ? t.replace(/^(وال|بال|فال|لل)/, '') : t))
    .filter((t) => t.length > 1 && !STOP.has(t));
}

let index = null;

function load() {
  if (index) return index;
  let pages = [];
  try {
    pages = JSON.parse(fs.readFileSync(FILE, 'utf8')).pages || [];
  } catch {
    pages = [];
  }
  // Short page titles: drop the site name after " - ", " – " or " | ".
  for (const p of pages) p.title = (String(p.title).split(/\s[-–|]\s/)[0] || p.title).trim();
  const passages = [];
  for (const p of pages) {
    let buf = '';
    for (const line of p.text.split('\n')) {
      if (buf && buf.length + line.length > PASSAGE_CHARS) {
        passages.push({ url: p.url, title: p.title, text: buf.trim() });
        buf = '';
      }
      buf += line + '\n';
    }
    if (buf.trim().length > 60) passages.push({ url: p.url, title: p.title, text: buf.trim() });
  }
  const docs = passages.map((ps) => {
    const tf = new Map();
    for (const t of tokens(`${ps.title} ${ps.title} ${ps.text}`)) tf.set(t, (tf.get(t) || 0) + 1);
    let len = 0;
    for (const n of tf.values()) len += n;
    return { ...ps, tf, len };
  });
  const df = new Map();
  for (const d of docs) for (const t of d.tf.keys()) df.set(t, (df.get(t) || 0) + 1);
  const avg = docs.reduce((s, d) => s + d.len, 0) / Math.max(1, docs.length);
  index = { docs, df, avg, pages: pages.length };
  return index;
}

// Returns the best passages for a question (BM25), at most one... three per page.
// Question words also get variants without a verb prefix (Tunisian: "نتبرع" -> "تبرع", "نولي" -> "ولي").
function queryTokens(question) {
  const out = new Set();
  for (const t of tokens(question)) {
    out.add(t);
    if (/^[\u0621-\u064A]{4,}$/.test(t) && /^[نتيبلو]/.test(t)) out.add(t.slice(1));
    if (/^[\u0621-\u064A]{5,}$/.test(t) && /^(مت|ست)/.test(t)) out.add(t.slice(1));
  }
  return [...out];
}

function search(question, limit = 8) {
  const { docs, df, avg } = load();
  const q = queryTokens(question);
  if (!q.length || !docs.length) return [];
  const N = docs.length, k1 = 1.4, b = 0.75;
  const scored = [];
  for (const d of docs) {
    let score = 0;
    for (const t of q) {
      const f = d.tf.get(t);
      if (!f) continue;
      const idf = Math.log(1 + (N - df.get(t) + 0.5) / (df.get(t) + 0.5));
      score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / avg)));
    }
    if (score > 0) scored.push({ score, d });
  }
  scored.sort((x, y) => y.score - x.score);
  const perPage = new Map();
  const out = [];
  for (const { score, d } of scored) {
    const n = perPage.get(d.url) || 0;
    if (n >= 3) continue;
    perPage.set(d.url, n + 1);
    out.push({ url: d.url, title: d.title, text: d.text, score });
    if (out.length >= limit) break;
  }
  return out;
}

// A few pages that answer the most common questions, always given to the bot.
// (the home page passage about the 1 dinar operation, who we are, how to donate, contacts)
const CORE = [
  (d) => d.url === 'https://www.sosve.tn/' && /دينار/.test(d.text),
  (d) => d.url.includes('/notre-association-ar'),
  (d) => d.url.includes('/presentation-don'),
  (d) => d.url.includes('/contact-ar'),
  (d) => d.url.includes('/devenir-benevole'),
];
function corePassages() {
  const { docs } = load();
  const out = [];
  for (const match of CORE) {
    const d = docs.find(match);
    if (d) out.push({ url: d.url, title: d.title, text: d.text });
  }
  return out;
}

module.exports = { search, corePassages, normalize, tokens, stats: () => ({ pages: load().pages, passages: load().docs.length }) };
