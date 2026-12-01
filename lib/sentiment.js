// Indicateur de tonalité très simple (lexique FR/EN) — purement indicatif.

const POS = [
  'hausse', 'bondit', 'bond', 'grimpe', 'flambe', 'envol', 'record', 'progresse', 'progression', 'rebond', 'rebondit',
  'relève', 'relevé', 'dépasse', 'surperforme', 'achat', 'acheter', 'surpondérer', 'optimis', 'croissance', 'bénéfice en hausse',
  'rachat d\'actions', 'dividende en hausse', 'accord', 'contrat', 'succès', 'solide', 'meilleur que prévu', 'supérieur aux attentes',
  'surge', 'soar', 'jump', 'rally', 'rallies', 'gain', 'gains', 'beat', 'beats', 'tops', 'upgrade', 'upgraded', 'outperform',
  'record high', 'raises guidance', 'raises outlook', 'bullish', 'buy rating', 'strong', 'growth', 'buyback', 'approval', 'wins', 'rises', 'climbs',
];
const NEG = [
  'baisse', 'chute', 'plonge', 'dégringole', 'recule', 'recul', 'effondre', 'krach', 'perte', 'pertes', 'abaisse', 'avertissement',
  'dégrade', 'dégradation', 'vente', 'vendre', 'sous-pondérer', 'inquiét', 'crainte', 'menace', 'enquête', 'amende', 'licenciement',
  'plan social', 'faillite', 'déçoit', 'décevant', 'inférieur aux attentes', 'moins bien que prévu', 'sanction', 'procès', 'grève',
  'plunge', 'plunges', 'tumble', 'slump', 'drop', 'drops', 'falls', 'fall', 'sinks', 'slides', 'miss', 'misses', 'downgrade', 'downgraded',
  'underperform', 'cuts guidance', 'lowers outlook', 'warning', 'bearish', 'sell rating', 'lawsuit', 'probe', 'investigation', 'layoffs',
  'recall', 'loss', 'losses', 'weak', 'bankruptcy', 'fine', 'fined', 'selloff', 'sell-off', 'tariff',
];

const norm = (s) => ' ' + s.toLowerCase().replace(/[^\p{L}\p{N}'\- ]+/gu, ' ') + ' ';
const hits = (text, words) => words.reduce((n, w) => n + (w.length <= 5 ? text.includes(` ${w} `) : text.includes(w)), 0);

export function sentiment(title, summary = '') {
  const t = norm(title);
  const s = norm(summary);
  const score = 2 * (hits(t, POS) - hits(t, NEG)) + (hits(s, POS) - hits(s, NEG));
  if (score >= 2) return 'pos';
  if (score <= -2) return 'neg';
  return 'neutral';
}
