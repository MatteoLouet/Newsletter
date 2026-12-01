// Liste blanche des sources : médias reconnus, articles lisibles gratuitement en entier.
// Tout article dont le domaine n'est pas ici est écarté (sites payants, peu fiables, fermes à contenu…).

export const TRUSTED = {
  // ---- France / francophone ----
  'boursorama.com': 'Boursorama',
  'bfmtv.com': 'BFM Business',
  'tradingsat.com': 'BFM Bourse',
  'abcbourse.com': 'ABC Bourse',
  'boursier.com': 'Boursier.com',
  'cerclefinance.com': 'Cercle Finance',
  'boursedirect.fr': 'Bourse Direct (AOF)',
  'bourse.fortuneo.fr': 'Fortuneo (Cercle Finance)',
  'fr.investing.com': 'Investing.com',
  'francetvinfo.fr': 'franceinfo',
  'franceinfo.fr': 'franceinfo',
  'france24.com': 'France 24',
  'rfi.fr': 'RFI',
  'tf1info.fr': 'TF1 Info',
  '20minutes.fr': '20 Minutes',
  'journaldunet.com': 'Journal du Net',
  'fr.euronews.com': 'Euronews',
  'amf-france.org': 'AMF',
  'banque-france.fr': 'Banque de France',
  'ecb.europa.eu': 'BCE',
  'insee.fr': 'Insee',
  // ---- International ----
  'reuters.com': 'Reuters',
  'apnews.com': 'AP',
  'cnbc.com': 'CNBC',
  'finance.yahoo.com': 'Yahoo Finance',
  'bbc.com': 'BBC',
  'bbc.co.uk': 'BBC',
  'investing.com': 'Investing.com',
  'euronews.com': 'Euronews',
  'cnn.com': 'CNN',
  'cbsnews.com': 'CBS News',
  'nbcnews.com': 'NBC News',
  'abcnews.go.com': 'ABC News',
  'npr.org': 'NPR',
  'axios.com': 'Axios',
  'aljazeera.com': 'Al Jazeera',
  'foxbusiness.com': 'Fox Business',
  'techcrunch.com': 'TechCrunch',
  'theverge.com': 'The Verge',
  'federalreserve.gov': 'Fed',
  'sec.gov': 'SEC',
  // ---- Politique / institutions ----
  'publicsenat.fr': 'Public Sénat',
  'lcp.fr': 'LCP',
  'vie-publique.fr': 'Vie publique',
  'elysee.fr': 'Élysée',
  'info.gouv.fr': 'Gouvernement',
  'assemblee-nationale.fr': 'Assemblée nationale',
  'senat.fr': 'Sénat',
  'europarl.europa.eu': 'Parlement européen',
  // ---- Radio / TV publiques ----
  'radiofrance.fr': 'Radio France',
  'arte.tv': 'Arte',
  'huffingtonpost.fr': 'HuffPost',
  // ---- Culture ----
  'allocine.fr': 'Allociné',
  // ---- Tech ----
  'numerama.com': 'Numerama',
  'frandroid.com': 'Frandroid',
  '01net.com': '01net',
  'arstechnica.com': 'Ars Technica',
  // ---- Sciences ----
  'futura-sciences.com': 'Futura',
  'cnrs.fr': 'CNRS',
  'inserm.fr': 'Inserm',
  'nasa.gov': 'NASA',
  'esa.int': 'ESA',
  // ---- Communiqués officiels (source primaire) ----
  'businesswire.com': 'Business Wire',
  'prnewswire.com': 'PR Newswire',
  'globenewswire.com': 'GlobeNewswire',
};

// Domaines exclus même s'ils apparaissent sous un domaine parent autorisé.
const BLOCKED_PATHS = [/\/m\/[0-9a-f-]+\//i, /\/video[s]?\//i, /\/replay/i, /\/podcast/i, /\/live\//i, /\/pro\//i, /\/sponsored/i, /\/partenaires?\//i];

export const hostOf = (url) => {
  try { return new URL(url).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; }
};

// Renvoie le nom de la source si le domaine est de confiance, sinon null.
export function trustedName(host) {
  if (!host) return null;
  const parts = host.split('.');
  for (let i = 0; i < parts.length - 1; i++) {
    const d = parts.slice(i).join('.');
    if (TRUSTED[d]) return TRUSTED[d];
  }
  return null;
}

export const blockedPath = (url) => BLOCKED_PATHS.some((re) => re.test(url));

// Contenus qui ne sont pas de l'actualité : listes « actions à acheter », pronostics, publi-rédactionnel…
const NOT_NEWS = [
  /\b(\d+|two|three|four|five|top|best)\s+([\w-]+\s+){0,3}(stocks?|shares|dividend)\b/i,
  /\bstocks? to (buy|watch|own|hold)\b/i,
  /\bshould you (buy|sell)\b/i,
  /\b(is it|is now) (a )?(good )?time to buy\b/i,
  /^prediction\s*:/i,
  /\b(millionaire|retire (early|rich))\b/i,
  /\b(faut-il|doit-on) (acheter|vendre)\b/i,
  /\b\d+\s+actions? (à|a) (acheter|suivre|surveiller)\b/i,
  /\b(sponsoris[ée]|publi-?r[ée]dactionnel|partner content|paid post|advertorial)\b/i,
  /^(podcast|vid[ée]o|replay|en images|quiz)\b/i,
  /\b(horoscope|jeu concours)\b/i,
  // Pages de cotation / données brutes (pas des articles)
  /\bcotation\s+euronext\b/i,
  /\bcours action\b.*\bcotation\b/i,
  /\bcotation bourse\b/i,
  /\b[A-Z]{2}[0-9A-Z]{9}[0-9]\b/, // code ISIN dans le titre
  /^(graphiques|actualites|cours)\s/i,
  /^form\s+\d/i,
  /\bstock price,? news,? quote\b/i,
  /\bquote (and|&) history\b/i,
  /^[^:|]{1,60} - boursorama$/i,
  // Rapports de marché promotionnels, rétrospectives, contenus « faut-il acheter »
  /\bmarket (research )?report\b/i,
  /\bCAGR\b/,
  /\btoday in .{1,40} history\b/i,
  /\b(still )?a (buy|sell) (after|now|right now|today)\b/i,
  /\bhere(?:'s| is) what you should know\b/i,
  /\battracting investor attention\b/i,
  // Bons plans / contenus d'affiliation
  /\b(bon plan|bons plans|code promo|prix cass[ée]|vente flash|soldes|black friday|cyber monday|petits pains|à prix (réduit|mini)|chute de prix|deal of the day|best deals?)\b/i,
  // Titres d'émissions en capitales (replays) : « MIDI ÉCO - … »
  /^[A-ZÀ-Ü0-9']{2,}( [A-ZÀ-Ü0-9']{2,})+\s[-–]\s/,
];
export const isNotNews = (title) => NOT_NEWS.some((re) => re.test(title));
