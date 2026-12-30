'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Emil 1.1 · carpetas vigiladas: lo que cae en la carpeta se transmuta solo con una receta.
// Se puede pausar, deja un registro y vive en la bandeja de Windows mientras haya carpetas vigiladas.
const fs = require('fs'), path = require('path');
module.exports = function (o) {
  const { core, cfg, saveCfg, app, Tray, Menu, nativeImage, getWin, showWin, iconPath, DATA } = o;
  const LOG = path.join(DATA, 'vigiladas.log'), logs = [], seen = new Map(), busy = new Set();
  let tray = null, timer = null, paused = false, listeners = [];
  const list = () => (cfg.watch = Array.isArray(cfg.watch) ? cfg.watch : []);
  const emit = (ev, d) => { const w = getWin(); if (w && !w.isDestroyed()) w.webContents.send(ev, d); listeners.forEach(f => f(ev, d)); };
  function log(w, msg, kind = 'info', file) {
    const e = { t: Date.now(), dir: w ? w.dir : '', msg, kind, file: file || null }; logs.unshift(e); if (logs.length > 300) logs.length = 300;
    try { fs.appendFileSync(LOG, `${new Date(e.t).toISOString()}\t${kind}\t${e.dir}\t${msg}\n`); } catch { }
    emit('watch-log', e); return e;
  }
  const OUTSUB = 'Transmutados con Emil';
  const ignored = n => /^(~\$|\.|desktop\.ini$|thumbs\.db$)|\.(tmp|part|crdownload|download)$/i.test(n);
  function key(p, st) { return p + '|' + st.size + '|' + st.mtimeMs; }
  // primera pasada: lo que ya estaba se da por visto (salvo que se pida procesarlo)
  function prime(w) { try { for (const n of fs.readdirSync(w.dir)) { const p = path.join(w.dir, n); try { const st = fs.statSync(p); if (st.isFile()) seen.set(p, { k: key(p, st), done: !w.existing, size: st.size, n: 2 }); } catch { } } } catch (e) { log(w, 'No se puede leer la carpeta: ' + e.message, 'error'); } }
  async function tick() {
    if (paused) return;
    for (const w of list()) {
      if (!w.on) continue; let names; try { names = fs.readdirSync(w.dir); } catch { continue; }
      for (const n of names) {
        if (ignored(n) || n === OUTSUB) continue; const p = path.join(w.dir, n); let st; try { st = fs.statSync(p); } catch { continue; } if (!st.isFile()) continue;
        const k = key(p, st), s = seen.get(p);
        if (!s || s.k !== k) { seen.set(p, { k, done: false, size: st.size, n: 0 }); continue; } // cambió: se espera a que deje de crecer
        if (s.done || busy.has(p)) continue; if (++s.n < 2) continue; // dos revisiones seguidas sin cambios = terminó de copiarse
        s.done = true; convert(w, p);
      }
    }
  }
  async function convert(w, p) {
    busy.add(p); const r = w.recipe || {};
    try {
      const [it] = core.inspect([p]); if (!it || !it.fmt) { log(w, `«${path.basename(p)}»: Emil no reconoce este archivo`, 'aviso', p); return; }
      // una receta puede traer varios formatos: cada uno sale y todos quedan juntos en la carpeta «nombre - Emil»
      const ds = (r.dests || [r.dest]).filter(d => (it.targets || []).some(x => x.dest === d && x.ok));
      if (!ds.length) { log(w, `«${path.basename(p)}»: la receta «${r.n || r.dest}» no aplica a ${it.fmtName || it.fmt}`, 'aviso', p); return; }
      const t = it.targets.find(x => x.dest === ds[0]);
      log(w, `Transmutando «${path.basename(p)}» con «${r.n || t.label}»…`, 'info', p);
      const into = ds.length > 1 ? path.basename(p).replace(/\.(tar\.(gz|bz2|xz)|[^.]+)$/i, '') + ' - Emil' : '', wid = 'w' + Date.now().toString(36);
      const items = ds.map(d => ({ id: wid + '#' + d, path: p, fmt: it.fmt, dest: d, opts: ((r.optsBy || {})[d]) || (d === r.dest ? r.opts : {}) || {}, into }));
      const all = await new Promise(res => { const got = []; core.start({ items, all: [], merges: [], o: { dest: w.out ? 'carpeta' : 'junto', folder: w.out || '', sub: !w.out, exists: 'renombrar', parallel: 1 } }, (ev, d) => { if (ev === 'done') got.push(d); if (ev === 'end') res(got); }); });
      const okR = all.filter(d => d.ok), res = okR.length ? { ok: true, outs: okR.flatMap(d => d.outs) } : all[0];
      if (res && res.ok) { log(w, `Listo: «${path.basename(p)}» → ${res.outs.map(x => path.basename(x.path)).join(', ')}${okR.length < all.length ? ' (algún formato falló: ' + all.find(d => !d.ok).error + ')' : ''}`, 'ok', res.outs[0] && res.outs[0].path); if (w.afterMove) { try { const done = path.join(w.dir, OUTSUB, 'originales'); fs.mkdirSync(done, { recursive: true }); fs.renameSync(p, path.join(done, path.basename(p))); } catch { } } }
      else log(w, `«${path.basename(p)}»: ${(res && res.error) || 'no se pudo transmutar'}`, 'error', p);
    } catch (e) { log(w, `«${path.basename(p)}»: ${e.message}`, 'error', p); }
    finally { busy.delete(p); updateTray(); }
  }
  function updateTray() {
    const on = list().filter(w => w.on); if (!on.length) { if (tray) { tray.destroy(); tray = null; } return; }
    if (!tray) { try { tray = new Tray(nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 })); tray.on('double-click', showWin); } catch { return; } }
    tray.setToolTip(`Emil · ${paused ? 'en pausa' : 'vigilando ' + on.length + (on.length === 1 ? ' carpeta' : ' carpetas')}${busy.size ? ' · transmutando ' + busy.size : ''}`);
    tray.setContextMenu(Menu.buildFromTemplate([{ label: `Vigilando ${on.length} ${on.length === 1 ? 'carpeta' : 'carpetas'}`, enabled: false }, ...on.map(w => ({ label: '  ' + path.basename(w.dir) + ' → ' + ((w.recipe || {}).n || ''), enabled: false })), { type: 'separator' },
      { label: paused ? 'Reanudar' : 'Pausar todo', click: () => setPaused(!paused) }, { label: 'Abrir Emil', click: showWin }, { type: 'separator' }, { label: 'Salir de Emil', click: () => { o.quit(); } }]));
  }
  function setPaused(v) { paused = !!v; log(null, paused ? 'Vigilancia en pausa' : 'Vigilancia reanudada', 'info'); updateTray(); emit('watch-state', state()); }
  function start() { list().forEach(w => { if (w.on) prime(w); }); clearInterval(timer); timer = setInterval(tick, +process.env.EMIL_WATCH_MS || 2000); updateTray(); }
  function state() { return { list: list(), paused, logs: logs.slice(0, 100), busy: busy.size }; }
  function add(w) { const n = { id: Date.now().toString(36), dir: w.dir, recipe: w.recipe, on: true, existing: !!w.existing, out: w.out || '', afterMove: !!w.afterMove }; list().push(n); saveCfg(); prime(n); log(n, `Vigilando «${n.dir}» con «${(n.recipe || {}).n || ''}»`, 'ok'); updateTray(); emit('watch-state', state()); return state(); }
  function set(id, patch) { const w = list().find(x => x.id === id); if (!w) return state(); Object.assign(w, patch); if (patch.on) prime(w); saveCfg(); updateTray(); emit('watch-state', state()); return state(); }
  function remove(id) { cfg.watch = list().filter(x => x.id !== id); saveCfg(); updateTray(); emit('watch-state', state()); return state(); }
  const active = () => list().some(w => w.on);
  return { start, state, add, set, remove, setPaused, active, log, get tray() { return tray; }, onEvent: f => listeners.push(f), tick };
};
