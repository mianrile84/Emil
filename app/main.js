'use strict';
// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
//  huella · Emil · hecho a mano por MIGUEL CODE
//           ┌─┬─┬─┐       ____
//           ├─┼─┼─┤     /      \           ┌──────────────────────────────────────────┐
//           ├─┼─┼─┤    |  ◉  ◉  |          │  E M I L                                 │
//           ├─┼─┼─┤    |   ◡    |          │  el boticario: una cosa se vuelve otra   │
//           └─┴─┴─┘     \______/   (◍)     │                                          │
//              \\        /|    |\    |     │  hecho a mano por M I G U E L  C O D E   │
//               \\______/ |    | \___|     │  Miguel Ángel Rincón León · @mianrile    │
//                         |____|           │  the empire Labs · Bogotá · 2026         │
//                         /    \           └──────────────────────────────────────────┘
//                        ⌐      ¬      «dame un archivo y te devuelvo otro»
//  ᓚᘏᗢ huella de MIGUEL CODE · Miguel Ángel Rincón León · @mianrile · mianrile.com · the empire
// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
// Emil — transmutador (antes «convertidor»). Complemento de Corto Suite · un producto de the empire.
const { app, BrowserWindow, ipcMain, dialog, shell, nativeTheme, screen, Tray, Menu, nativeImage } = require('electron');
const fs = require('fs'), path = require('path'), os = require('os');

app.setName('Emil');
if (process.platform === 'win32') app.setAppUserModelId('theempire.Emil');
const DATA = path.join(app.getPath('appData'), 'the empire', 'Emil');
try { fs.mkdirSync(DATA, { recursive: true }); app.setPath('userData', DATA); } catch { }

const fileArgs = argv => argv.slice(app.isPackaged ? 1 : 2).filter(a => a && !a.startsWith('-') && !/\.(js|asar)$/i.test(a) && a !== '.' && (() => { try { return fs.existsSync(a) && path.resolve(a) !== path.resolve(__dirname); } catch { return false; } })());
if (!process.env.EMIL_TEST && !app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

let win = null, worker = null, pending = fileArgs(process.argv), ready = false;
app.on('second-instance', (_e, argv) => { const f = fileArgs(argv); if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); if (f.length) win.webContents.send('open-files', f); } });

// ---------- configuración e historial ----------
const CFG = path.join(DATA, 'config.json'), HIST = path.join(DATA, 'historial.json');
const readJ = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const writeJ = (f, v) => { try { fs.writeFileSync(f, JSON.stringify(v, null, 1)); } catch { } };
let cfg = Object.assign({ theme: 'oscuro', intro: true, parallel: 0, dest: 'junto', folder: '', sub: false, exists: 'renombrar', recipes: [], lastDest: {}, bounds: null }, readJ(CFG, {}));
const saveCfg = () => writeJ(CFG, cfg);

// ---------- motor ----------
const core = require('./engine/core');

// trabajador oculto: dibuja páginas de PDF y SVG con el motor del navegador
const wq = new Map(); let wseq = 0;
function workerWin() {
  if (worker && !worker.isDestroyed()) return Promise.resolve(worker);
  return new Promise(res => {
    worker = new BrowserWindow({ show: false, width: 800, height: 600, webPreferences: { preload: path.join(__dirname, 'worker-preload.js'), contextIsolation: true, sandbox: false, spellcheck: false, offscreen: false, backgroundThrottling: false } });
    worker.loadFile(path.join(__dirname, 'worker.html'));
    worker.webContents.once('did-finish-load', () => res(worker));
    worker.on('closed', () => { worker = null; for (const [, p] of wq) p.reject(new Error('El trabajador se cerró')); wq.clear(); });
  });
}
ipcMain.on('w-done', (_e, id, err, data) => { const p = wq.get(id); if (!p) return; wq.delete(id); err ? p.reject(new Error(err)) : p.resolve(data); });
ipcMain.on('w-progress', (_e, id, i, n) => { const p = wq.get(id); if (p && p.onPage) p.onPage(i, n); });
async function wcall(kind, payload, onPage) {
  const w = await workerWin(); const id = ++wseq;
  return new Promise((resolve, reject) => {
    // nunca esperar para siempre: si el trabajador no responde, se reinicia
    const lim = setTimeout(() => { if (!wq.has(id)) return; wq.delete(id); reject(new Error('El archivo tardó demasiado en dibujarse.')); try { worker.destroy(); } catch { } }, 10 * 60 * 1000);
    wq.set(id, { resolve: v => { clearTimeout(lim); resolve(v); }, reject: e => { clearTimeout(lim); reject(e); }, onPage });
    w.webContents.send('w-job', id, kind, payload);
  });
}

async function htmlToPdf(html, o = {}) {
  const tmp = path.join(os.tmpdir(), `emil-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.html`); fs.writeFileSync(tmp, html);
  const w = new BrowserWindow({ show: false, width: 900, height: 1200, webPreferences: { javascript: false, offscreen: false, spellcheck: false } });
  try {
    await w.loadFile(tmp);
    const sizes = { A4: 'A4', Carta: 'Letter', Oficio: 'Legal', A3: 'A3', A5: 'A5' };
    const b = await w.webContents.printToPDF({ pageSize: sizes[o.pageSize] || 'A4', landscape: !!o.landscape, printBackground: true, margins: { top: 0.6, bottom: 0.6, left: 0.6, right: 0.6 }, preferCSSPageSize: false, generateDocumentOutline: true });
    return b;
  } finally { w.destroy(); try { fs.unlinkSync(tmp); } catch { } }
}
async function svgToPdf(svg) {
  const m = /<svg[^>]*?\swidth="([\d.]+)(px|pt|mm|cm|in)?"[^>]*?\sheight="([\d.]+)(px|pt|mm|cm|in)?"/i.exec(svg) || /<svg[^>]*?viewBox="[\d.\s-]+?\s([\d.]+)\s([\d.]+)"/i.exec(svg);
  const unit = { pt: 96 / 72, mm: 96 / 25.4, cm: 96 / 2.54, in: 96, px: 1 };
  let w = 800, h = 600; if (m && m.length === 5) { w = +m[1] * (unit[m[2] || 'px']); h = +m[3] * (unit[m[4] || 'px']); } else if (m) { w = +m[1]; h = +m[2]; }
  const html = `<!DOCTYPE html><html><head><style>@page{size:${w}px ${h}px;margin:0}html,body{margin:0;padding:0}svg{display:block;width:${w}px;height:${h}px}</style></head><body>${svg.replace(/^<\?xml[^>]*>/, '')}</body></html>`;
  const tmp = path.join(os.tmpdir(), `emil-svg-${Date.now()}.html`); fs.writeFileSync(tmp, html);
  const bw = new BrowserWindow({ show: false, webPreferences: { javascript: false, spellcheck: false } });
  try { await bw.loadFile(tmp); return await bw.webContents.printToPDF({ preferCSSPageSize: true, printBackground: true, margins: { marginType: 'none' } }); } finally { bw.destroy(); try { fs.unlinkSync(tmp); } catch { } }
}
const helpers = {
  htmlToPdf,
  svgToPdf,
  svgToPng: async (svg, o = {}) => Buffer.from(await wcall('svg', { svg, width: o.width || 0 })),
  pdfToImages: async (file, o = {}) => (await wcall('pdf', { data: fs.readFileSync(file), fmt: o.fmt || 'png', scale: o.scale || 2, pages: o.pages || null }, o.onPage)).map(b => Buffer.from(b)),
};
let status = null, quitting = false;
const initP = core.init(__dirname, helpers).then(s => (status = s));
// carpetas vigiladas (1.1)
const WATCH = require('./watch')({ core, cfg, saveCfg, app, Tray, Menu, nativeImage, DATA, iconPath: path.join(__dirname, 'img', process.platform === 'win32' ? 'emil.ico' : 'emil_cabeza.png'), getWin: () => win, showWin: () => { if (!win) createWindow(); else { win.show(); if (win.isMinimized()) win.restore(); win.focus(); } }, quit: () => { quitting = true; app.quit(); } });
initP.then(() => WATCH.start());

// ---------- ventana ----------
function createWindow() {
  const wa = screen.getPrimaryDisplay().workAreaSize;
  const b = cfg.bounds && cfg.bounds.width ? cfg.bounds : { width: Math.min(1320, wa.width - 60), height: Math.min(860, wa.height - 60) };
  win = new BrowserWindow({
    ...b, minWidth: 960, minHeight: 620, frame: false, show: false, backgroundColor: cfg.theme === 'claro' ? '#efe6d3' : '#15120f', title: 'Emil — transmutador',
    icon: path.join(__dirname, 'img', 'emil.ico'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: false, spellcheck: false },
  });
  win.loadFile(path.join(__dirname, 'ui', 'index.html'));
  win.once('ready-to-show', () => { if (cfg.bounds && cfg.bounds.max) win.maximize(); win.show(); });
  const keep = () => { if (!win || win.isDestroyed()) return; const max = win.isMaximized(); cfg.bounds = Object.assign(max ? (cfg.bounds || {}) : win.getBounds(), { max }); saveCfg(); };
  win.on('resize', keep); win.on('move', keep);
  win.on('maximize', () => win.webContents.send('win-state', true)); win.on('unmaximize', () => win.webContents.send('win-state', false));
  win.on('close', e => { if (!quitting && WATCH.active() && !process.env.EMIL_TEST) { e.preventDefault(); win.hide(); if (!cfg.trayTold) { cfg.trayTold = true; saveCfg(); try { WATCH.tray && WATCH.tray.displayBalloon({ title: 'Emil sigue vigilando', content: 'Las carpetas vigiladas siguen transmutando. Emil está en la bandeja, junto al reloj.' }); } catch { } } } });
  win.on('closed', () => { win = null; if (worker && !worker.isDestroyed()) worker.destroy(); });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', e => e.preventDefault());
}
// Emil no se conecta a nada: se apaga el corrector ortográfico (Electron bajaría diccionarios de internet)
app.whenReady().then(() => { try { const { session } = require('electron'); session.defaultSession.setSpellCheckerEnabled(false); session.defaultSession.setSpellCheckerLanguages([]); session.defaultSession.setSpellCheckerDictionaryDownloadURL('http://127.0.0.1:9/'); } catch { } createWindow(); });
app.on('window-all-closed', () => { if (!WATCH.active() || quitting || process.env.EMIL_TEST) app.quit(); });
app.on('before-quit', () => { quitting = true; });

// ---------- IPC ----------
ipcMain.handle('init', async () => { await initP; ready = true; const f = pending; pending = []; return { status, cfg, files: f, version: app.getVersion(), platform: process.platform, families: core.FMT.FAM }; });
ipcMain.handle('status', () => core.status());
ipcMain.handle('inspect', async (_e, paths) => { await initP; return core.inspect(paths); });
ipcMain.handle('start', (e, batch) => core.start(batch, (ev, d) => { if (!e.sender.isDestroyed()) e.sender.send('job', ev, d); if (ev === 'done' && d.ok) addHist(batch, d); }));
ipcMain.handle('cancel', (_e, runId, itemId) => core.cancel(runId, itemId));
ipcMain.handle('cfg-set', (_e, patch) => { Object.assign(cfg, patch); saveCfg(); if (patch.theme && win) win.setBackgroundColor(patch.theme === 'claro' ? '#efe6d3' : '#15120f'); return cfg; });
ipcMain.handle('pick-files', async () => { const r = await dialog.showOpenDialog(win, { title: 'Elegir archivos para transmutar', properties: ['openFile', 'multiSelections'] }); return r.canceled ? [] : r.filePaths; });
ipcMain.handle('pick-folder', async (_e, title) => { const r = await dialog.showOpenDialog(win, { title: title || 'Elegir carpeta', properties: ['openDirectory', 'createDirectory'] }); return r.canceled ? null : r.filePaths[0]; });
ipcMain.handle('open-path', (_e, p) => shell.openPath(p));
ipcMain.handle('show-item', (_e, p) => shell.showItemInFolder(p));
ipcMain.handle('open-url', (_e, u) => /^https?:|^mailto:/.test(u) && shell.openExternal(u));
ipcMain.handle('history', () => readJ(HIST, []));
ipcMain.handle('history-clear', () => { writeJ(HIST, []); return []; });
ipcMain.on('win', (_e, a) => { if (!win) return; if (a === 'min') win.minimize(); else if (a === 'max') win.isMaximized() ? win.unmaximize() : win.maximize(); else if (a === 'close') win.close(); });
ipcMain.handle('video-frame', (_e, p, t, w) => require('./engine/peek').frameAt(p, t, w).catch(e => ({ error: e.message })));
ipcMain.handle('video-proxy', (_e, p) => require('./engine/peek').proxy(p).catch(e => ({ error: e.message })));
ipcMain.handle('image-pixels', (_e, p, m) => require('./engine/peek').pixels(p, m).catch(e => ({ error: e.message })));
ipcMain.handle('audio-peaks', (_e, p, n) => require('./engine/peek').peaks(p, n).catch(e => ({ error: e.message })));
ipcMain.handle('video-info', (_e, p) => require('./engine/ffmpeg').probe(p).catch(e => ({ error: e.message })));
ipcMain.handle('sheet-peek', (_e, p, fmt) => { try { return require('./engine/sheets').peek(p, fmt); } catch (e) { return { error: e.message }; } });
ipcMain.handle('pick-file', async (_e, o = {}) => { const r = await dialog.showOpenDialog(win, { title: o.title || 'Elegir archivo', properties: ['openFile'], filters: o.filters || [] }); return r.canceled ? null : r.filePaths[0]; });
ipcMain.handle('watch-state', () => WATCH.state());
ipcMain.handle('watch-add', (_e, w) => WATCH.add(w));
ipcMain.handle('watch-set', (_e, id, patch) => WATCH.set(id, patch));
ipcMain.handle('watch-remove', (_e, id) => WATCH.remove(id));
ipcMain.handle('watch-pause', (_e, v) => { WATCH.setPaused(v); return WATCH.state(); });
ipcMain.handle('licenses', () => { try { return fs.readFileSync(path.join(__dirname, 'AVISOS-LICENCIAS.txt'), 'utf8'); } catch { return ''; } });
ipcMain.handle('integration', () => integration());

let hist = null;
function addHist(batch, d) {
  hist = hist || readJ(HIST, []);
  const it = (batch.items || []).concat(batch.all || []).find(x => x.id === d.id || x.id === String(d.id).split('#')[0]); if (!it) return;
  hist.unshift({ t: Date.now(), src: it.path, dest: it.dest, outs: d.outs.map(o => o.path) });
  if (hist.length > 300) hist.length = 300; writeJ(HIST, hist);
}

// ¿qué dejó el instalador en Windows? (para mostrarlo en Ajustes)
function integration() {
  if (process.platform !== 'win32') return { win: false };
  const { execFileSync } = require('child_process');
  const q = k => { try { execFileSync('reg', ['query', k], { windowsHide: true, stdio: 'ignore' }); return true; } catch { return false; } };
  return { win: true, menu: q('HKCU\\Software\\Classes\\*\\shell\\EmilConvertir') || q('HKLM\\Software\\Classes\\*\\shell\\EmilConvertir'), barra: q('HKLM\\Software\\the empire\\Corto Suite\\Complementos\\emil') || q('HKCU\\Software\\the empire\\Corto Suite\\Complementos\\emil'), olivia: q('HKLM\\Software\\the empire\\Corto Suite\\Complementos\\olivia') || q('HKCU\\Software\\the empire\\Corto Suite\\Complementos\\olivia') };
}
module.exports = { helpers, core, WATCH };
