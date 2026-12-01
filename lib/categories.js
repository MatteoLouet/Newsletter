// Catégories (pages) : Bourse + thèmes prédéfinis + catégories créées par l'utilisateur.
// Chaque catégorie a sa propre liste de suivi et ses « actus générales ».

export const DEFAULT_CATEGORIES = [
  { id: 'bourse', name: 'Bourse', kind: 'finance', preset: true },
  { id: 'politique', name: 'Politique', kind: 'topic', preset: true },
  { id: 'monde', name: 'International', kind: 'topic', preset: true },
  { id: 'culture', name: 'Culture', kind: 'topic', preset: true },
  { id: 'tech', name: 'Tech', kind: 'topic', preset: true },
  { id: 'sciences', name: 'Sciences', kind: 'topic', preset: true },
  { id: 'sport', name: 'Sport', kind: 'topic', preset: true },
];

// Flux RSS « actus générales » de chaque catégorie prédéfinie (médias gratuits et fiables uniquement).
export const PRESET_FEEDS = {
  bourse: [
    { source: 'CNBC', url: 'https://www.cnbc.com/id/100003114/device/rss/rss.html' },
    { source: 'CNBC', url: 'https://www.cnbc.com/id/10000664/device/rss/rss.html' },
    { source: 'Investing.com', url: 'https://www.investing.com/rss/news.rss' },
    { source: 'Investing.com', url: 'https://fr.investing.com/rss/news.rss' },
    { source: 'BBC', url: 'https://feeds.bbci.co.uk/news/business/rss.xml' },
    { source: 'Euronews', url: 'https://www.euronews.com/rss?level=vertical&name=business' },
    { source: 'BFM Business', url: 'https://www.bfmtv.com/rss/economie/entreprises/' },
    { source: 'ABC Bourse', url: 'https://www.abcbourse.com/rss/displaynewsrss' },
    { source: 'franceinfo', url: 'https://www.francetvinfo.fr/economie/bourse.rss' },
    { source: 'franceinfo', url: 'https://www.francetvinfo.fr/economie.rss' },
    { source: 'France 24', url: 'https://www.france24.com/fr/eco-tech/rss' },
    { source: 'RFI', url: 'https://www.rfi.fr/fr/%C3%A9conomie/rss' },
  ],
  politique: [
    { source: 'franceinfo', url: 'https://www.francetvinfo.fr/politique.rss' },
    { source: 'France 24', url: 'https://www.france24.com/fr/france/rss' },
    { source: 'RFI', url: 'https://www.rfi.fr/fr/france/rss' },
    { source: 'BBC', url: 'https://feeds.bbci.co.uk/news/politics/rss.xml' },
  ],
  monde: [
    { source: 'franceinfo', url: 'https://www.francetvinfo.fr/monde.rss' },
    { source: 'BBC', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
    { source: 'France 24', url: 'https://www.france24.com/fr/rss' },
    { source: 'RFI', url: 'https://www.rfi.fr/fr/monde/rss' },
  ],
  culture: [
    { source: 'franceinfo', url: 'https://www.francetvinfo.fr/culture.rss' },
    { source: 'France 24', url: 'https://www.france24.com/fr/culture/rss' },
    { source: 'RFI', url: 'https://www.rfi.fr/fr/culture/rss' },
    { source: 'France Culture', url: 'https://www.radiofrance.fr/franceculture/rss' },
    { source: 'Allociné', url: 'https://www.allocine.fr/rss/news.xml' },
    { source: 'BBC', url: 'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml' },
  ],
  tech: [
    { source: 'franceinfo', url: 'https://www.francetvinfo.fr/internet.rss' },
    { source: 'Numerama', url: 'https://www.numerama.com/feed/' },
    { source: 'Frandroid', url: 'https://www.frandroid.com/feed' },
    { source: '01net', url: 'https://www.01net.com/actualites/feed/' },
    { source: 'Ars Technica', url: 'https://feeds.arstechnica.com/arstechnica/index' },
    { source: 'TechCrunch', url: 'https://techcrunch.com/feed/' },
    { source: 'The Verge', url: 'https://www.theverge.com/rss/index.xml' },
    { source: 'BBC', url: 'https://feeds.bbci.co.uk/news/technology/rss.xml' },
  ],
  sciences: [
    { source: 'franceinfo', url: 'https://www.francetvinfo.fr/sciences.rss' },
    { source: 'Futura', url: 'https://www.futura-sciences.com/rss/actualites.xml' },
    { source: 'BBC', url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml' },
  ],
  sport: [
    { source: 'franceinfo', url: 'https://www.francetvinfo.fr/sports.rss' },
    { source: 'RMC Sport', url: 'https://rmcsport.bfmtv.com/rss/' },
    { source: 'BBC', url: 'https://feeds.bbci.co.uk/sport/rss.xml' },
  ],
};

export const slugify = (s) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
