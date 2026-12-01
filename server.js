import http from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { feedsForItem, generalFeedsFor, fetchFeed } from './lib/feeds.js';
import { DEFAULT_CATEGORIES, slugify } from './lib/categories.js';
import { sentiment } from './lib/sentiment.js';
import { trustedName, hostOf, blockedPath, isNotNews } from './lib/sources.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, 'public');
// Données personnelles (liste de suivi, catégories) : hors du dépôt git. NEWSLETTER_DATA_DIR permet d'en utiliser un autre (démo).
const DATA_DIR = process.env.NEWSLETTER_DATA_DIR || path.join(ROOT, 'data');
const WATCHLIST_FILE = path.join(DATA_DIR, 'watchlist.json');
const CATEGORIES_FILE = path.join(DATA_DIR, 'categories.json');
const PORT = Number(process.env.PORT) || 3000;
const MAX_AGE_MS = 48 * 3600 * 1000; // 48 h : on ne garde que l'actualité la plus récente
const companySlug = (n) => (n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const UA = 'Mozilla/5.0';

// ---------- Liste de suivi (persistée dans data/watchlist.json) ----------

async function readJson(file, fallback) {
  if (!existsSync(file)) return fallback;
  try { return JSON.parse(await readFile(file, 'utf8')); } catch { return fallback; }
}
async function writeJson(file, data) {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(file, JSON.stringify(data, null, 2));
}
// Les éléments créés avant l'arrivée des catégories appartiennent à « Bourse ».
const loadWatchlist = async () => (await readJson(WATCHLIST_FILE, [])).map((x) => ({ categoryId: 'bourse', ...x }));
const saveWatchlist = (list) => writeJson(WATCHLIST_FILE, list);
const loadCategories = async () => readJson(CATEGORIES_FILE, DEFAULT_CATEGORIES);
const saveCategories = (list) => writeJson(CATEGORIES_FILE, list);

// Nom court d'une société : "Apple Inc." -> "Apple"
const shortName = (n) =>
  (n || '').replace(/\s*[,(].*$/, '').replace(/\b(Inc|Corp|Corporation|Company|Co|Ltd|Limited|plc|PLC|S\.?A|SE|SA|NV|N\.V|AG|Holdings?|Group|Groupe|Class [A-C])\.?$/gi, '').replace(/\s+-\s+.*$/, '').trim();

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Expressions qui doivent apparaître pour qu'un article soit rattaché à un élément suivi.
const wordRe = (w) => new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRe(w)}($|[^\\p{L}\\p{N}])`, 'iu');
function matchersFor(item) {
  if (item.type === 'keyword') {
    // Tous les mots significatifs du mot-clé doivent être présents (dans n'importe quel ordre).
    const words = item.query.replace(/["']/g, ' ').split(/\s+/).filter((w) => w.length >= 2 && !/^(de|du|la|le|les|des|et|en|the|of|and|or)$/i.test(w));
    if (!words.length) return [];
    const res = words.map(wordRe);
    return [{ test: (t) => res.every((re) => re.test(t)) }];
  }
  const out = [];
  if (item.name && item.name.length >= 2) out.push(wordRe(item.name));
  const base = item.symbol.split('.')[0];
  if (base.length >= 3) out.push(new RegExp(`(^|[^A-Za-z])\\$?${escapeRe(base)}([^A-Za-z]|$)`)); // sensible à la casse
  return out;
}

// ---------- Agrégation des actualités ----------

const titleKey = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 90);

async function collectNews(watchlist, category, { includeMarket }) {
  const now = Date.now();
  const byKey = new Map();

  const add = (a, itemIds, kind) => {
    if (!a.date) return;
    const ts = Date.parse(a.date);
    if (now - ts > MAX_AGE_MS || ts - now > 3600e3) return; // uniquement l'actualité récente
    if (isNotNews(a.title) || blockedPath(a.origin)) return;
    // Source de confiance (liste blanche) ou site officiel de la société suivie
    const host = hostOf(a.origin);
    let name = trustedName(host);
    if (!name) {
      const official = itemIds.map((id) => watchlist.find((w) => w.id === id)).find((w) => w?.type === 'ticker' && host && companySlug(w.name).length >= 3 && host.split('.').slice(-2)[0] === companySlug(w.name));
      if (!official) return;
      name = `${official.name} (communiqué officiel)`;
    }
    a = { ...a, source: name, title: a.title.replace(/\s+(By|Par) Investing\.com$/i, '') };
    const key = titleKey(a.title);
    const existing = byKey.get(key);
    if (existing) {
      for (const id of itemIds) if (!existing.tags.includes(id)) existing.tags.push(id);
      if (!existing.sources.includes(a.source)) existing.sources.push(a.source);
      if (!existing.summary && a.summary) existing.summary = a.summary;
      if (kind === 'market' && existing.tags.length === 0) existing.market = true;
      return;
    }
    byKey.set(key, {
      id: crypto.createHash('sha1').update(key).digest('hex').slice(0, 12),
      title: a.title, link: a.link, source: a.source, sources: [a.source], date: a.date, summary: a.summary,
      tags: [...itemIds], market: kind === 'market' && itemIds.length === 0,
    });
  };

  const dedicated = watchlist.flatMap((item) => feedsForItem(item, category).map((f) => ({ f, item })));
  const general = generalFeedsFor(category);
  const [dedicatedRes, generalRes] = await Promise.all([
    Promise.allSettled(dedicated.map(({ f }) => fetchFeed(f))),
    Promise.allSettled(general.map((f) => fetchFeed(f))),
  ]);

  const errors = [];
  const matchers = watchlist.map((item) => ({ id: item.id, res: matchersFor(item) }));
  dedicatedRes.forEach((r, i) => {
    if (r.status !== 'fulfilled') return errors.push(dedicated[i].f.url);
    const { f, item } = dedicated[i];
    // Pertinence : le sujet suivi doit être cité dans le titre (ou le résumé quand le flux en fournit un).
    const res = matchers.find((m) => m.id === item.id).res;
    for (const a of r.value) if (!res.length || res.some((re) => re.test(`${a.title} ${a.summary}`))) add(a, [item.id], 'item');
  });

  // Catégorie personnalisée : ses « actus générales » viennent d'une recherche, on exige le thème dans l'article
  // (racine du mot : « Immobilier » accepte « immobilière »).
  const stems = category.name.split(/\s+/).filter((w) => w.length >= 3).map((w) => (w.length > 6 ? w.slice(0, w.length - 2) : w));
  const topicRe = stems.length ? new RegExp(stems.map((w) => `(^|[^\\p{L}])${escapeRe(w)}`).join('|'), 'iu') : null;
  generalRes.forEach((r, i) => {
    if (r.status !== 'fulfilled') return errors.push(general[i].url);
    for (const a of r.value) {
      const text = `${a.title} ${a.summary}`;
      const ids = matchers.filter((m) => m.res.some((re) => re.test(text))).map((m) => m.id);
      const onTopic = general[i].source || !topicRe || topicRe.test(text);
      if (ids.length || (includeMarket && onTopic)) add(a, ids, 'market');
    }
  });

  const articles = [...byKey.values()]
    .map((a) => ({ ...a, sentiment: sentiment(a.title, a.summary) }))
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, 600);

  const sourceCount = new Set(articles.flatMap((a) => a.sources)).size;
  return { articles, sourceCount, errors: errors.length, updatedAt: new Date().toISOString() };
}

// ---------- Cours (Yahoo Finance) ----------

const quoteCache = new Map();
async function getQuote(symbol) {
  const hit = quoteCache.get(symbol);
  if (hit && Date.now() - hit.at < 60e3) return hit.data;
  const res = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=15m`, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const m = (await res.json()).chart?.result?.[0]?.meta;
  if (!m) throw new Error('no data');
  const prev = m.chartPreviousClose ?? m.previousClose;
  const price = m.regularMarketPrice;
  const data = { symbol, price, currency: m.currency, change: prev ? ((price - prev) / prev) * 100 : null, time: m.regularMarketTime };
  quoteCache.set(symbol, { at: Date.now(), data });
  return data;
}

async function searchSymbols(q) {
  const res = await fetch(`https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=7&newsCount=0&lang=fr-FR`, { headers: { 'User-Agent': UA } });
  if (!res.ok) return [];
  const { quotes = [] } = await res.json();
  return quotes
    .filter((x) => x.symbol && ['EQUITY', 'ETF', 'INDEX', 'CRYPTOCURRENCY', 'MUTUALFUND', 'FUTURE', 'CURRENCY'].includes(x.quoteType))
    .map((x) => ({ symbol: x.symbol, name: x.shortname || x.longname || x.symbol, longName: x.longname || x.shortname, exchange: x.exchDisp || x.exchange, type: x.typeDisp || x.quoteType }));
}

// ---------- HTTP ----------

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };

const send = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
};

const readBody = (req) =>
  new Promise((resolve, reject) => {
    let d = '';
    req.on('data', (c) => { d += c; if (d.length > 1e5) req.destroy(); });
    req.on('end', () => { try { resolve(d ? JSON.parse(d) : {}); } catch (e) { reject(e); } });
    req.on('error', reject);
  });

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = url.pathname;
  try {
    // ----- Catégories -----
    if (p === '/api/categories' && req.method === 'GET') return send(res, 200, await loadCategories());

    if (p === '/api/categories' && req.method === 'POST') {
      const name = String((await readBody(req)).name || '').trim().slice(0, 30);
      if (!name) return send(res, 400, { error: 'Nom requis' });
      const cats = await loadCategories();
      if (cats.some((c) => c.name.toLowerCase() === name.toLowerCase())) return send(res, 409, { error: 'Cette catégorie existe déjà' });
      let id = slugify(name) || crypto.randomUUID().slice(0, 8);
      while (cats.some((c) => c.id === id)) id += '-2';
      const cat = { id, name, kind: 'topic', preset: false };
      cats.push(cat);
      await saveCategories(cats);
      return send(res, 201, cat);
    }

    if (p.startsWith('/api/categories/') && req.method === 'DELETE') {
      const id = decodeURIComponent(p.split('/').pop());
      if (id === 'bourse') return send(res, 400, { error: 'La catégorie Bourse ne peut pas être supprimée' });
      await saveCategories((await loadCategories()).filter((c) => c.id !== id));
      await saveWatchlist((await loadWatchlist()).filter((x) => x.categoryId !== id));
      return send(res, 200, { ok: true });
    }

    // ----- Liste de suivi (par catégorie) -----
    const catId = url.searchParams.get('cat') || 'bourse';

    if (p === '/api/watchlist' && req.method === 'GET') return send(res, 200, (await loadWatchlist()).filter((x) => x.categoryId === catId));

    if (p === '/api/watchlist' && req.method === 'POST') {
      const body = await readBody(req);
      const categoryId = body.categoryId || 'bourse';
      const category = (await loadCategories()).find((c) => c.id === categoryId);
      if (!category) return send(res, 400, { error: 'Catégorie inconnue' });
      const all = await loadWatchlist();
      const list = all.filter((x) => x.categoryId === categoryId);
      let item;
      if (body.type === 'ticker' && body.symbol && category.kind === 'finance') {
        const symbol = String(body.symbol).toUpperCase().trim();
        if (list.some((x) => x.type === 'ticker' && x.symbol === symbol)) return send(res, 409, { error: 'Déjà suivi' });
        item = { id: crypto.randomUUID().slice(0, 8), categoryId, type: 'ticker', symbol, name: shortName(body.name) || symbol, longName: body.longName || body.name || symbol };
      } else if (body.type === 'keyword' && String(body.query || '').trim()) {
        const query = String(body.query).trim().slice(0, 80);
        if (list.some((x) => x.type === 'keyword' && x.query.toLowerCase() === query.toLowerCase())) return send(res, 409, { error: 'Déjà suivi' });
        item = { id: crypto.randomUUID().slice(0, 8), categoryId, type: 'keyword', query };
      } else return send(res, 400, { error: 'Requête invalide' });
      all.push(item);
      await saveWatchlist(all);
      return send(res, 201, item);
    }

    if (p.startsWith('/api/watchlist/') && req.method === 'DELETE') {
      const id = p.split('/').pop();
      await saveWatchlist((await loadWatchlist()).filter((x) => x.id !== id));
      return send(res, 200, { ok: true });
    }

    if (p === '/api/news') {
      const category = (await loadCategories()).find((c) => c.id === catId);
      if (!category) return send(res, 404, { error: 'Catégorie inconnue' });
      const list = (await loadWatchlist()).filter((x) => x.categoryId === catId);
      return send(res, 200, await collectNews(list, category, { includeMarket: url.searchParams.get('market') === '1' }));
    }

    if (p === '/api/quotes') {
      const tickers = (await loadWatchlist()).filter((x) => x.type === 'ticker' && x.categoryId === catId);
      const out = await Promise.allSettled(tickers.map((t) => getQuote(t.symbol)));
      return send(res, 200, Object.fromEntries(out.map((r, i) => [tickers[i].id, r.status === 'fulfilled' ? r.value : null])));
    }

    if (p === '/api/search') {
      const q = (url.searchParams.get('q') || '').trim();
      return send(res, 200, q ? await searchSymbols(q) : []);
    }

    // Fichiers statiques
    const file = path.normalize(path.join(PUBLIC, p === '/' ? 'index.html' : p));
    if (!file.startsWith(PUBLIC) || !existsSync(file)) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(await readFile(file));
  } catch (e) {
    console.error(e);
    send(res, 500, { error: 'Erreur serveur' });
  }
});

const HOST = process.env.HOST || '127.0.0.1';
server.listen(PORT, HOST, () => console.log(`Newsletter → http://localhost:${PORT}`));
