// Newsletter — application de bureau (Electron) : démarre le serveur local et l'affiche dans sa propre fenêtre.
import { app, BrowserWindow, shell, Menu } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

// Emplacement du projet, écrit dans config.json par build-app.sh au moment de la construction.
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROJECT = JSON.parse(fs.readFileSync(path.join(HERE, 'config.json'), 'utf8')).projectDir;
const PORT = 4780; // port dédié à l'app (évite les conflits avec les serveurs de dev)
const URL = `http://127.0.0.1:${PORT}`;

app.setName('Newsletter');
app.commandLine.appendSwitch('lang', 'fr-FR');

// Une seule instance : relancer l'app remet la fenêtre existante au premier plan.
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => {
  const [win] = BrowserWindow.getAllWindows();
  if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
});

async function serverUp() {
  try { const r = await fetch(`${URL}/api/watchlist`); return r.ok; } catch { return false; }
}
async function ensureServer() {
  if (await serverUp()) return;
  process.env.PORT = String(PORT);
  process.env.HOST = '127.0.0.1';
  await import(pathToFileURL(path.join(PROJECT, 'server.js')).href);
  for (let i = 0; i < 40 && !(await serverUp()); i++) await new Promise((r) => setTimeout(r, 150));
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1100, height: 900, minWidth: 420, minHeight: 500,
    title: 'Newsletter',
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#0c0c0d',
    webPreferences: { contextIsolation: true },
  });
  // Les articles s'ouvrent dans le navigateur par défaut.
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(URL)) { e.preventDefault(); shell.openExternal(url); } });
  win.loadURL(`${URL}/?app=1`);
}

app.whenReady().then(async () => {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Newsletter', submenu: [{ role: 'about', label: 'À propos de Newsletter' }, { type: 'separator' }, { role: 'hide', label: 'Masquer Newsletter' }, { role: 'quit', label: 'Quitter Newsletter' }] },
    { label: 'Édition', submenu: [{ role: 'undo', label: 'Annuler' }, { role: 'redo', label: 'Rétablir' }, { type: 'separator' }, { role: 'cut', label: 'Couper' }, { role: 'copy', label: 'Copier' }, { role: 'paste', label: 'Coller' }, { role: 'selectAll', label: 'Tout sélectionner' }] },
    { label: 'Affichage', submenu: [{ role: 'reload', label: 'Actualiser' }, { role: 'zoomIn', label: 'Zoom avant' }, { role: 'zoomOut', label: 'Zoom arrière' }, { role: 'resetZoom', label: 'Taille réelle' }, { role: 'togglefullscreen', label: 'Plein écran' }] },
    { role: 'windowMenu', label: 'Fenêtre' },
  ]));
  await ensureServer();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => app.quit());
