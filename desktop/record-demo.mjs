// Enregistre une vidéo de démonstration de Newsletter (docs/demo.mp4 + docs/demo.gif).
// L'app est rendue hors écran (rien ne s'affiche) avec un dossier de données temporaire :
// vos propres catégories et listes de suivi ne sont ni lues ni modifiées.
//
// Usage : cd desktop && npm run demo
import { app, BrowserWindow, nativeTheme } from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT = path.join(ROOT, 'docs');
const ffmpeg = createRequire(import.meta.url)('ffmpeg-static');
const W = 1040, H = 740, FPS = 15;
const PORT = 4790;

// ---------- Données de démo isolées ----------
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'newsletter-demo-'));
const dataDir = path.join(tmp, 'data');
const framesDir = path.join(tmp, 'frames');
fs.mkdirSync(dataDir); fs.mkdirSync(framesDir);
fs.writeFileSync(path.join(dataDir, 'watchlist.json'), JSON.stringify([
  { id: 'd1', categoryId: 'bourse', type: 'ticker', symbol: 'MC.PA', name: 'LVMH', longName: 'LVMH Moët Hennessy - Louis Vuitton' },
  { id: 'd2', categoryId: 'bourse', type: 'ticker', symbol: 'AAPL', name: 'Apple', longName: 'Apple Inc.' },
  { id: 'd3', categoryId: 'bourse', type: 'ticker', symbol: 'NVDA', name: 'NVIDIA', longName: 'NVIDIA Corporation' },
  { id: 'd4', categoryId: 'bourse', type: 'keyword', query: 'BCE taux' },
  { id: 'd5', categoryId: 'politique', type: 'keyword', query: 'Assemblée nationale' },
], null, 2));
process.env.NEWSLETTER_DATA_DIR = dataDir;
process.env.PORT = String(PORT);
process.env.HOST = '127.0.0.1';
app.setPath('userData', path.join(tmp, 'profile'));
app.commandLine.appendSwitch('lang', 'fr-FR');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Outils injectés dans la page : curseur animé, légendes, saisie ----------
const DEMO_JS = `
(() => {
  if (window.demo) return;
  const css = document.createElement('style');
  css.textContent = \`
    #demo-cursor { position: fixed; z-index: 99999; width: 22px; height: 22px; margin: -11px 0 0 -11px; border-radius: 50%;
      background: rgba(255,255,255,.22); border: 2px solid #fff; box-shadow: 0 2px 10px rgba(0,0,0,.4); pointer-events: none;
      transition: left .7s cubic-bezier(.4,0,.2,1), top .7s cubic-bezier(.4,0,.2,1), transform .15s; left: 520px; top: 380px; }
    #demo-cursor.press { transform: scale(.7); background: rgba(74,222,128,.5); }
    #demo-caption { position: fixed; z-index: 99998; left: 50%; bottom: 28px; transform: translateX(-50%); max-width: 80%;
      background: rgba(10,10,12,.88); color: #fff; font-family: inherit; font-weight: 600; font-size: 17px; line-height: 1.4; padding: 12px 20px; border-radius: 12px;
      border: 1px solid rgba(255,255,255,.15); box-shadow: 0 8px 30px rgba(0,0,0,.35); opacity: 0; transition: opacity .35s; pointer-events: none; text-align: center; }
    #demo-caption.on { opacity: 1; }\`;
  document.head.appendChild(css);
  const cur = Object.assign(document.createElement('div'), { id: 'demo-cursor' });
  const cap = Object.assign(document.createElement('div'), { id: 'demo-caption' });
  document.body.append(cur, cap);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const el = (s) => { const e = document.querySelector(s); if (!e) throw new Error('introuvable : ' + s); return e; };
  window.demo = {
    async caption(t) { cap.classList.remove('on'); await sleep(250); cap.textContent = t; if (t) cap.classList.add('on'); },
    async move(s) { const e = el(s); e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); await sleep(250);
      const r = e.getBoundingClientRect(); cur.style.left = (r.left + Math.min(r.width / 2, 60)) + 'px'; cur.style.top = (r.top + r.height / 2) + 'px'; await sleep(800); },
    async click(s) { await this.move(s); cur.classList.add('press'); await sleep(150); el(s).click(); cur.classList.remove('press'); await sleep(450); },
    async type(s, text) { await this.click(s); const e = el(s); e.focus();
      for (const ch of text) { e.value += ch; e.dispatchEvent(new Event('input', { bubbles: true })); await sleep(85); } },
    key(s, key) { el(s).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); },
    submit(s) { el(s).requestSubmit(); },
    scroll(y) { window.scrollTo({ top: y, behavior: 'smooth' }); },
    ready() { return !!document.querySelector('#feed .art') && !document.querySelector('#feed .skeleton'); },
  };
})();`;

async function main() {
  nativeTheme.themeSource = 'dark';
  await import(pathToFileURL(path.join(ROOT, 'server.js')).href);

  const win = new BrowserWindow({ width: W, height: H, show: false, webPreferences: { offscreen: true } });
  win.webContents.setFrameRate(30);
  let last = null;
  win.webContents.on('paint', (_e, _dirty, image) => { last = image; });

  const js = (code) => win.webContents.executeJavaScript(code, true);
  const demo = (code) => js(`(async () => { ${DEMO_JS}; ${code} })()`);
  const waitFeed = async (max = 25000) => { const t = Date.now(); while (Date.now() - t < max) { if (await js('window.demo && window.demo.ready()')) return; await sleep(300); } };

  await win.loadURL(`http://127.0.0.1:${PORT}/#accueil`);
  await demo('');
  await waitFeed(40000); // premier chargement des sources (non enregistré)
  await sleep(1500);

  // ---------- Enregistrement ----------
  let n = 0;
  const rec = setInterval(() => {
    if (!last) return;
    fs.writeFileSync(path.join(framesDir, `f_${String(n++).padStart(5, '0')}.jpg`), last.resize({ width: W, height: H }).toJPEG(88));
  }, 1000 / FPS);

  const step = async (code, pause = 0) => { await demo(code); if (pause) await sleep(pause); };

  await step(`await demo.caption("Newsletter : l'actualité de vos actions, en temps réel")`, 2800);
  await step(`await demo.caption("Cours et variation du jour de chaque action suivie")`);
  await step(`await demo.move('.chip:nth-child(2)')`, 1600);
  await step(`await demo.caption("Uniquement des sources gratuites et fiables, des dernières 48 h")`);
  await step(`demo.scroll(700)`, 2200);
  await step(`demo.scroll(0)`, 1000);
  await step(`await demo.caption("Filtrer sur une valeur…")`);
  await step(`await demo.click('.chip:nth-child(2)')`, 2200);
  await step(`await demo.caption("…ou sur la tonalité des articles")`);
  await step(`await demo.click('#tone [data-tone=pos]')`, 2000);
  await step(`await demo.click('#tone [data-tone=all]'); await demo.click('.chip:nth-child(1)')`, 800);

  await step(`await demo.caption("Onglet « Ce que je veux suivre » : ajouter une action")`);
  await step(`await demo.click('a[data-tab=suivi]')`, 900);
  await step(`await demo.type('#add', 'TotalEnergies')`, 2200);
  await step(`demo.key('#add', 'Enter')`, 1800);
  await step(`await demo.caption("Ou n'importe quel mot-clé")`);
  await step(`await demo.type('#add', 'pétrole OPEP'); await new Promise(r => setTimeout(r, 900)); demo.key('#add', 'ArrowUp'); await new Promise(r => setTimeout(r, 400)); demo.key('#add', 'Enter')`, 1800);
  await step(`await demo.click('a[data-tab=accueil]')`);
  await waitFeed(); await sleep(1800);

  await step(`await demo.caption("Un menu pour changer de thème : Politique, Culture, Tech…")`);
  await step(`await demo.click('#cat-btn')`, 1800);
  await step(`await demo.click('[data-cat=politique]')`);
  await waitFeed(); await sleep(800);
  await step(`await demo.caption("Chaque catégorie fonctionne comme la Bourse")`);
  await step(`demo.scroll(600)`, 2400);
  await step(`demo.scroll(0)`, 900);
  await step(`await demo.click('#cat-btn')`, 700);
  await step(`await demo.click('[data-cat=culture]')`);
  await waitFeed(); await sleep(2200);

  await step(`await demo.caption("Créer sa propre catégorie")`);
  await step(`await demo.click('#cat-btn')`, 600);
  await step(`await demo.type('#cat-input', 'Immobilier')`, 700);
  await step(`demo.submit('#cat-new')`, 1500);
  await step(`await demo.type('#add', 'prix immobilier')`, 900);
  await step(`demo.key('#add', 'Enter')`, 1400);
  await step(`await demo.click('a[data-tab=accueil]')`);
  await waitFeed(); await sleep(2600);
  await step(`await demo.caption("Les articles s'ouvrent dans le navigateur · mise à jour chaque minute")`, 3200);
  await step(`await demo.caption('')`, 600);

  clearInterval(rec);
  console.log(`${n} images capturées`);

  // ---------- Encodage ----------
  fs.mkdirSync(OUT, { recursive: true });
  const input = ['-y', '-framerate', String(FPS), '-i', path.join(framesDir, 'f_%05d.jpg')];
  execFileSync(ffmpeg, [...input, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-preset', 'slow', '-movflags', '+faststart', path.join(OUT, 'demo.mp4')], { stdio: 'ignore' });
  execFileSync(ffmpeg, [...input, '-vf', 'fps=8,scale=820:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', path.join(OUT, 'demo.gif')], { stdio: 'ignore' });
  for (const f of ['demo.mp4', 'demo.gif']) console.log(f, (fs.statSync(path.join(OUT, f)).size / 1e6).toFixed(1), 'Mo');
  fs.rmSync(tmp, { recursive: true, force: true });
  app.quit();
}

app.whenReady().then(main).catch((e) => { console.error(e); app.exit(1); });
