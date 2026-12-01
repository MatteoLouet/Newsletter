// Newsletter — client
const REFRESH_MS = 60_000;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

const state = {
  categories: [],
  cat: store.get('cat', 'bourse'), // catégorie (page) affichée
  watchlist: [],
  quotes: {},
  articles: [],
  sourceCount: 0,
  updatedAt: null,
  filter: null, // id d'un élément suivi
  tone: 'all',
  q: '',
  market: false,
  seen: new Set(store.get('seen', [])),
  fresh: new Set(),
  firstLoad: true,
  reqId: 0, // ignore les réponses arrivées après un changement de catégorie
};

const category = () => state.categories.find((c) => c.id === state.cat) || state.categories[0];
const isFinance = () => category()?.kind === 'finance';
const catQS = () => `cat=${encodeURIComponent(state.cat)}`;

const api = async (url, opts = {}) => {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
};

const labelOf = (item) => (item.type === 'ticker' ? item.symbol : item.query);
const fmtPx = (q) => (q?.price == null ? '' : q.price.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + (q.currency === 'EUR' ? ' €' : q.currency === 'USD' ? ' $' : ' ' + (q.currency || '')));
const fmtChg = (q) => (q?.change == null ? '' : `${q.change >= 0 ? '+' : ''}${q.change.toFixed(2).replace('.', ',')} %`);

function ago(iso) {
  const s = Math.round((Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return "à l'instant";
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}
function dayLabel(iso) {
  const d = new Date(iso);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = Math.round((today - new Date(d).setHours(0, 0, 0, 0)) / 86400000);
  if (diff <= 0) return "Aujourd'hui";
  if (diff === 1) return 'Hier';
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}

// ---------- Navigation ----------
function route() {
  const tab = location.hash === '#suivi' ? 'suivi' : 'accueil';
  document.querySelectorAll('.tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
  $('#view-accueil').hidden = tab !== 'accueil';
  $('#view-suivi').hidden = tab !== 'suivi';
  if (tab === 'suivi') setTimeout(() => $('#add').focus(), 0);
}
window.addEventListener('hashchange', route);

// ---------- Chargement ----------
async function loadWatchlist() {
  const cat = state.cat;
  const list = await api(`/api/watchlist?${catQS()}`);
  if (cat !== state.cat) return;
  state.watchlist = list;
  renderChips();
  renderLists();
}

async function loadQuotes() {
  if (!state.watchlist.some((x) => x.type === 'ticker')) return;
  const cat = state.cat;
  try { const q = await api(`/api/quotes?${catQS()}`); if (cat === state.cat) state.quotes = q; } catch {}
  renderChips();
  renderLists();
}

async function loadNews() {
  const live = $('#live');
  live.classList.add('loading');
  $('#live-text').textContent = 'Mise à jour…';
  const req = ++state.reqId;
  try {
    const data = await api(`/api/news?${catQS()}&market=${state.market ? 1 : 0}`);
    if (req !== state.reqId) return;
    if (!state.firstLoad) for (const a of data.articles) if (!state.seen.has(a.id)) state.fresh.add(a.id);
    state.articles = data.articles;
    state.sourceCount = data.sourceCount;
    state.updatedAt = data.updatedAt;
    for (const a of data.articles) state.seen.add(a.id);
    store.set('seen', [...state.seen].slice(-3000));
    state.firstLoad = false;
    renderFeed();
  } catch (e) {
    $('#live-text').textContent = 'Hors ligne';
  } finally {
    live.classList.remove('loading');
    tickLive();
  }
}

function tickLive() {
  if (!state.updatedAt) return;
  const s = Math.round((Date.now() - Date.parse(state.updatedAt)) / 1000);
  $('#live-text').textContent = `En direct · maj ${s < 10 ? "à l'instant" : s < 60 ? `il y a ${s} s` : `il y a ${Math.floor(s / 60)} min`}`;
}

// ---------- Rendu Accueil ----------
function renderChips() {
  const el = $('#chips');
  if (!state.watchlist.length) { el.innerHTML = ''; return; }
  const chip = (id, inner) => `<button class="chip${state.filter === id ? ' on' : ''}" data-id="${id ?? ''}">${inner}</button>`;
  el.innerHTML =
    chip(null, '<span>Tout</span>') +
    state.watchlist.map((it) => {
      if (it.type !== 'ticker') return chip(it.id, `<span>${esc(it.query)}</span>`);
      const q = state.quotes[it.id];
      const cls = q?.change > 0 ? 'up' : q?.change < 0 ? 'down' : '';
      return chip(it.id, `<strong>${esc(it.symbol)}</strong><span class="px">${fmtPx(q)}</span><span class="chg ${cls}">${fmtChg(q)}</span>`);
    }).join('');
}

function renderFeed() {
  const el = $('#feed');
  if (!state.watchlist.length && !state.market) {
    el.innerHTML = `<div class="empty">Vous ne suivez encore rien dans « ${esc(category()?.name)} ».<br/><a href="#suivi">Ajoutez ${isFinance() ? 'des actions ou des mots-clés' : 'des mots-clés'}</a> ou activez « ${isFinance() ? 'Actus marché' : 'Actus générales'} ».</div>`;
    $('#stats').textContent = '';
    return;
  }
  const q = state.q.toLowerCase();
  const list = state.articles.filter((a) =>
    (!state.filter || a.tags.includes(state.filter)) &&
    (state.tone === 'all' || a.sentiment === state.tone) &&
    (!q || `${a.title} ${a.summary} ${a.source}`.toLowerCase().includes(q))
  );

  const byId = Object.fromEntries(state.watchlist.map((x) => [x.id, x]));
  $('#stats').textContent = `${list.length} article${list.length > 1 ? 's' : ''} · ${state.sourceCount} sources · 48 dernières heures · sources gratuites et vérifiées`;

  if (!list.length) { el.innerHTML = `<div class="empty">Aucun article ne correspond.</div>`; return; }

  let html = '';
  let day = '';
  for (const a of list.slice(0, 300)) {
    const d = dayLabel(a.date);
    if (d !== day) { html += `<div class="day">${esc(d)}</div>`; day = d; }
    const tags = a.tags.map((id) => byId[id]).filter(Boolean).map((it) => `<span class="tag">${esc(labelOf(it))}</span>`).join('');
    const tone = a.sentiment === 'pos' ? '<span class="tone pos">▲ positif</span>' : a.sentiment === 'neg' ? '<span class="tone neg">▼ négatif</span>' : '';
    const others = a.sources.length > 1 ? `<span class="more">+${a.sources.length - 1} source${a.sources.length > 2 ? 's' : ''}</span>` : '';
    html += `<a class="art" href="${esc(a.link)}" target="_blank" rel="noopener noreferrer" title="${esc(a.sources.join(', '))}">
      <div class="meta">${state.fresh.has(a.id) ? '<span class="new" title="Nouveau"></span>' : ''}<time datetime="${a.date}">${ago(a.date)}</time><span class="sep">·</span><span>${esc(a.source)}</span>${others}${tags}${tone}</div>
      <h3>${esc(a.title)}</h3>
      ${a.summary ? `<p>${esc(a.summary)}</p>` : ''}
    </a>`;
  }
  el.innerHTML = html;
}

$('#chips').addEventListener('click', (e) => {
  const b = e.target.closest('.chip');
  if (!b) return;
  state.filter = b.dataset.id || null;
  renderChips();
  renderFeed();
});
$('#q').addEventListener('input', (e) => { state.q = e.target.value; renderFeed(); });
$('#tone').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  state.tone = b.dataset.tone;
  document.querySelectorAll('#tone button').forEach((x) => x.classList.toggle('on', x === b));
  renderFeed();
});
$('#market').addEventListener('change', (e) => { state.market = e.target.checked; store.set(`market:${state.cat}`, state.market); showSkeleton(); loadNews(); });

function showSkeleton() { $('#feed').innerHTML = '<div class="skeleton"></div>'.repeat(6); }

// ---------- Rendu Suivi ----------
function renderLists() {
  const tickers = state.watchlist.filter((x) => x.type === 'ticker');
  const kws = state.watchlist.filter((x) => x.type === 'keyword');
  const rm = (id) => `<button class="rm" data-rm="${id}" title="Ne plus suivre" aria-label="Ne plus suivre">×</button>`;
  $('#list-tickers').innerHTML = tickers.length
    ? tickers.map((t) => {
        const q = state.quotes[t.id];
        const cls = q?.change > 0 ? 'up' : q?.change < 0 ? 'down' : '';
        return `<li><span class="sym">${esc(t.symbol)}</span><span class="name">${esc(t.longName || t.name)}</span><span class="px">${fmtPx(q)} <span class="${cls}">${fmtChg(q)}</span></span>${rm(t.id)}</li>`;
      }).join('')
    : '<li class="none">Aucune action suivie.</li>';
  $('#list-keywords').innerHTML = kws.length
    ? kws.map((k) => `<li><span class="name" style="color:var(--text)">${esc(k.query)}</span>${rm(k.id)}</li>`).join('')
    : '<li class="none">Aucun mot-clé suivi.</li>';
}

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-rm]');
  if (!b) return;
  await api(`/api/watchlist/${b.dataset.rm}`, { method: 'DELETE' });
  if (state.filter === b.dataset.rm) state.filter = null;
  state.firstLoad = true;
  await loadWatchlist();
  loadNews();
});

// Ajout avec suggestions
const add = $('#add');
const sug = $('#suggest');
let options = [];
let active = 0;
let timer;

function renderSuggest() {
  if (!options.length) { sug.hidden = true; return; }
  sug.hidden = false;
  sug.innerHTML = options.map((o, i) =>
    o.type === 'keyword'
      ? `<li data-i="${i}" class="${i === active ? 'act' : ''}"><span class="sym">Mot-clé</span><span>« ${esc(o.query)} »</span></li>`
      : `<li data-i="${i}" class="${i === active ? 'act' : ''}"><span class="sym">${esc(o.symbol)}</span><span>${esc(o.name)}</span><span class="ex">${esc(o.exchange)} · ${esc(o.kind)}</span></li>`
  ).join('');
}

add.addEventListener('input', () => {
  const v = add.value.trim();
  clearTimeout(timer);
  if (!v) { options = []; renderSuggest(); return; }
  options = [{ type: 'keyword', query: v }];
  active = 0;
  renderSuggest();
  if (!isFinance()) return; // recherche d'actions uniquement dans les catégories boursières
  timer = setTimeout(async () => {
    try {
      const res = await api(`/api/search?q=${encodeURIComponent(v)}`);
      if (add.value.trim() !== v) return;
      options = [...res.map((r) => ({ ...r, kind: r.type, type: 'ticker' })), { type: 'keyword', query: v }];
      active = 0;
      renderSuggest();
    } catch {}
  }, 250);
});

add.addEventListener('keydown', (e) => {
  if (sug.hidden) return;
  if (e.key === 'ArrowDown') { active = (active + 1) % options.length; highlight(); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { active = (active - 1 + options.length) % options.length; highlight(); e.preventDefault(); }
  else if (e.key === 'Enter') { e.preventDefault(); choose(options[active]); }
  else if (e.key === 'Escape') { sug.hidden = true; }
});
function highlight() { sug.querySelectorAll('li').forEach((li, i) => li.classList.toggle('act', i === active)); }
sug.addEventListener('mousedown', (e) => { const li = e.target.closest('li'); if (li) { e.preventDefault(); choose(options[+li.dataset.i]); } });
add.addEventListener('blur', () => setTimeout(() => (sug.hidden = true), 100));

async function choose(o) {
  if (!o) return;
  const body = o.type === 'keyword' ? { type: 'keyword', query: o.query } : { type: 'ticker', symbol: o.symbol, name: o.name, longName: o.longName };
  try {
    await api('/api/watchlist', { method: 'POST', body: JSON.stringify({ ...body, categoryId: state.cat }) });
  } catch (err) {
    add.setCustomValidity(err.message); add.reportValidity(); setTimeout(() => add.setCustomValidity(''), 1500);
    return;
  }
  add.value = '';
  options = [];
  sug.hidden = true;
  state.firstLoad = true; // la liste change : on ne marque pas tout comme « nouveau »
  await loadWatchlist();
  loadQuotes();
  loadNews();
}

// ---------- Catégories (menu déroulant) ----------
const catBtn = $('#cat-btn');
const catPop = $('#cat-pop');

function applyCategoryUI() {
  const c = category();
  if (!c) return;
  $('#cat-name').textContent = c.name;
  document.title = `Newsletter · ${c.name}`;
  const fin = c.kind === 'finance';
  $('#market-label').textContent = fin ? 'Actus marché' : 'Actus générales';
  $('#market').checked = state.market;
  $('#suivi-title').textContent = `Ce que je veux suivre · ${c.name}`;
  $('#suivi-help').innerHTML = fin
    ? 'Ajoutez une action (nom ou symbole, ex. <em>LVMH</em>, <em>AAPL</em>, <em>MC.PA</em>) ou un mot-clé libre (ex. <em>BCE taux</em>, <em>semi-conducteurs</em>).'
    : `Ajoutez des mots-clés à suivre dans « ${esc(c.name)} » (ex. ${esc(EXAMPLES[c.id] || 'un sujet, une personne, un lieu')}). L'option « Actus générales » de l'accueil affiche toute l'actualité de la catégorie.`;
  $('#add').placeholder = fin ? 'Rechercher une action ou saisir un mot-clé…' : 'Saisir un mot-clé…';
  $('#h-tickers').hidden = !fin;
  $('#list-tickers').hidden = !fin;
  renderCatMenu();
}

const EXAMPLES = {
  politique: '<em>Assemblée nationale</em>, <em>budget 2027</em>',
  monde: '<em>Ukraine</em>, <em>élections américaines</em>',
  culture: '<em>Festival de Cannes</em>, <em>Louvre</em>',
  tech: '<em>OpenAI</em>, <em>iPhone</em>',
  sciences: '<em>climat</em>, <em>espace</em>',
  sport: '<em>PSG</em>, <em>Roland-Garros</em>',
};

function renderCatMenu() {
  catPop.innerHTML = `
    <ul class="cat-list">${state.categories.map((c) => `
      <li class="${c.id === state.cat ? 'on' : ''}">
        <button class="cat-item" data-cat="${esc(c.id)}">${esc(c.name)}${c.kind === 'finance' ? '<span class="cat-kind">cours</span>' : ''}</button>
        ${c.id !== 'bourse' ? `<button class="cat-del" data-del="${esc(c.id)}" title="Supprimer la catégorie" aria-label="Supprimer ${esc(c.name)}">×</button>` : ''}
      </li>`).join('')}
    </ul>
    <form class="cat-new" id="cat-new"><input id="cat-input" type="text" maxlength="30" placeholder="+ Nouvelle catégorie" autocomplete="off" /></form>`;
}

async function loadCategories() {
  state.categories = await api('/api/categories');
  if (!state.categories.some((c) => c.id === state.cat)) state.cat = 'bourse';
}

async function setCategory(id) {
  state.cat = id;
  store.set('cat', id);
  state.market = store.get(`market:${id}`, id !== 'bourse'); // les thèmes affichent l'actu générale par défaut
  state.watchlist = []; state.quotes = {}; state.articles = []; state.filter = null; state.q = '';
  state.firstLoad = true;
  $('#q').value = '';
  applyCategoryUI();
  renderChips(); renderLists(); showSkeleton();
  await loadWatchlist();
  loadNews();
  loadQuotes();
}

catBtn.addEventListener('click', (e) => { e.stopPropagation(); catPop.hidden = !catPop.hidden; catBtn.setAttribute('aria-expanded', String(!catPop.hidden)); });
document.addEventListener('click', (e) => { if (!catPop.hidden && !e.target.closest('.catmenu')) { catPop.hidden = true; catBtn.setAttribute('aria-expanded', 'false'); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') catPop.hidden = true; });

catPop.addEventListener('click', async (e) => {
  const del = e.target.closest('[data-del]');
  if (del) {
    e.stopPropagation();
    const c = state.categories.find((x) => x.id === del.dataset.del);
    if (!confirm(`Supprimer la catégorie « ${c.name} » et ce que vous y suivez ?`)) return;
    await api(`/api/categories/${encodeURIComponent(c.id)}`, { method: 'DELETE' });
    await loadCategories();
    if (state.cat === c.id || !state.categories.some((x) => x.id === state.cat)) await setCategory('bourse');
    else renderCatMenu();
    return;
  }
  const item = e.target.closest('[data-cat]');
  if (item) {
    catPop.hidden = true;
    if (item.dataset.cat !== state.cat) await setCategory(item.dataset.cat);
  }
});

catPop.addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = $('#cat-input');
  const name = input.value.trim();
  if (!name) return;
  try {
    const c = await api('/api/categories', { method: 'POST', body: JSON.stringify({ name }) });
    await loadCategories();
    catPop.hidden = true;
    await setCategory(c.id);
    location.hash = '#suivi';
  } catch (err) {
    input.setCustomValidity(err.message); input.reportValidity(); setTimeout(() => input.setCustomValidity(''), 1500);
  }
});

// ---------- Démarrage ----------
if (new URLSearchParams(location.search).has('app')) document.documentElement.classList.add('in-app');
(async function init() {
  route();
  showSkeleton();
  await loadCategories();
  state.market = store.get(`market:${state.cat}`, state.cat !== 'bourse');
  applyCategoryUI();
  await loadWatchlist();
  await Promise.all([loadNews(), loadQuotes()]);
  setInterval(() => { loadNews(); loadQuotes(); }, REFRESH_MS);
  setInterval(tickLive, 5000);
  setInterval(() => document.querySelectorAll('.art time').forEach((t) => (t.textContent = ago(t.getAttribute('datetime')))), 30000);
})();
