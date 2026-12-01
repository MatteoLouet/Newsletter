// Sources d'information et récupération / parsing des flux RSS & Atom.

const UA = 'Mozilla/5.0 (Macintosh) NewsletterApp/1.0';
const FEED_TTL_MS = 3 * 60 * 1000; // un flux est re-téléchargé au plus toutes les 3 min
const TIMEOUT_MS = 10000;

import { PRESET_FEEDS } from './categories.js';

// Google News limité aux 2 derniers jours.
const gnews = (q, lang) =>
  lang === 'fr'
    ? `https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:2d')}&hl=fr&gl=FR&ceid=FR:fr`
    : `https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:2d')}&hl=en-US&gl=US&ceid=US:en`;

// Requêtes ciblées sur les médias de référence pour garantir leur présence dans les résultats.
const SITES = {
  finance: {
    fr: '(site:boursorama.com OR site:bfmtv.com OR site:abcbourse.com OR site:boursier.com OR site:tradingsat.com OR site:francetvinfo.fr OR site:fr.investing.com OR site:boursedirect.fr)',
    en: '(site:reuters.com OR site:apnews.com OR site:cnbc.com OR site:finance.yahoo.com OR site:bbc.com OR site:investing.com OR site:businesswire.com OR site:prnewswire.com)',
  },
  topic: {
    fr: '(site:franceinfo.fr OR site:francetvinfo.fr OR site:france24.com OR site:rfi.fr OR site:radiofrance.fr OR site:20minutes.fr OR site:tf1info.fr OR site:bfmtv.com OR site:publicsenat.fr)',
    en: '(site:reuters.com OR site:apnews.com OR site:bbc.com OR site:npr.org OR site:euronews.com OR site:cnn.com)',
  },
};

// Flux dédiés à un élément suivi (action ou mot-clé) d'une catégorie.
export function feedsForItem(item, category) {
  const sites = SITES[category?.kind === 'finance' ? 'finance' : 'topic'];
  const feeds = [];
  if (item.type === 'ticker') {
    const s = item.symbol;
    const name = item.name || s;
    feeds.push({ source: 'Yahoo Finance', url: `https://feeds.finance.yahoo.com/rss/2.0/headline?s=${encodeURIComponent(s)}&region=US&lang=en-US` });
    feeds.push({ source: null, url: gnews(`"${name}" ${sites.fr}`, 'fr') });
    feeds.push({ source: null, url: gnews(`"${name}" ${sites.en}`, 'en') });
    feeds.push({ source: null, url: gnews(`"${name}" bourse OR action OR résultats`, 'fr') });
    feeds.push({ source: null, url: gnews(`"${name}" stock OR shares OR earnings`, 'en') });
  } else {
    feeds.push({ source: null, url: gnews(`${item.query} ${sites.fr}`, 'fr') });
    feeds.push({ source: null, url: gnews(`${item.query} ${sites.en}`, 'en') });
    feeds.push({ source: null, url: gnews(item.query, 'fr') });
    feeds.push({ source: null, url: gnews(item.query, 'en') });
  }
  return feeds;
}

// « Actus générales » d'une catégorie : flux RSS prédéfinis, sinon recherche du nom de la catégorie.
export function generalFeedsFor(category) {
  if (PRESET_FEEDS[category.id]) return PRESET_FEEDS[category.id];
  const sites = SITES.topic;
  return [
    { source: null, url: gnews(`${category.name} ${sites.fr}`, 'fr') },
    { source: null, url: gnews(category.name, 'fr') },
  ];
  return feeds;
}

// ---------- Téléchargement avec cache ----------

const cache = new Map(); // url -> { at, items, promise }

export async function fetchFeed(feed) {
  const hit = cache.get(feed.url);
  if (hit && Date.now() - hit.at < FEED_TTL_MS) return hit.promise;
  const promise = (async () => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(feed.url, { headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/xml, text/xml, */*' }, signal: ctrl.signal, redirect: 'follow' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const xml = await res.text();
      return parseFeed(xml, feed.source);
    } finally {
      clearTimeout(t);
    }
  })();
  cache.set(feed.url, { at: Date.now(), promise });
  promise.catch(() => cache.delete(feed.url));
  return promise;
}

// ---------- Parsing XML minimaliste (RSS 2.0 + Atom) ----------

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', mdash: '—', ndash: '–', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', ecirc: 'ê' };

function decode(s) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

function clean(s) {
  if (!s) return '';
  s = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  s = decode(s); // les descriptions contiennent souvent du HTML échappé
  s = s.replace(/<[^>]+>/g, ' ');
  return decode(s).replace(/\s+/g, ' ').trim();
}

function tag(block, name) {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
  return m ? m[1] : '';
}

function parseFeed(xml, fixedSource) {
  const out = [];
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  for (const b of blocks) {
    let title = clean(tag(b, 'title'));
    let link = clean(tag(b, 'link'));
    if (!link) {
      const m = b.match(/<link[^>]*href="([^"]+)"/i);
      if (m) link = decode(m[1]);
    }
    if (!link) link = clean(tag(b, 'guid'));
    const dateStr = clean(tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated') || tag(b, 'dc:date'));
    const date = dateStr ? new Date(dateStr) : null;
    if (/<metadata:sponsored>\s*true/i.test(b)) continue;
    let source = fixedSource || clean(tag(b, 'source'));
    const srcUrl = (b.match(/<source[^>]*url="([^"]+)"/i) || [])[1];
    // Google News : "Titre - Source"
    if (!fixedSource && source && title.endsWith(` - ${source}`)) title = title.slice(0, -(source.length + 3));
    let summary = clean(tag(b, 'description') || tag(b, 'summary') || tag(b, 'content'));
    if (!fixedSource) summary = ''; // Google News ne fournit qu'une copie du titre
    if (summary.length > 280) summary = summary.slice(0, 277).replace(/\s+\S*$/, '') + '…';
    if (!title || !link) continue;
    out.push({ title, link, origin: fixedSource ? link : decode(srcUrl || ''), source: source || 'Inconnu', date: date && !isNaN(date) ? date.toISOString() : null, summary });
  }
  return out;
}
