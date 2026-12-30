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
// El corazón de Emil: reconoce archivos, ofrece destinos coherentes y corre la cola.
const fs = require('fs'), path = require('path'), os = require('os');
const FMT = require('./formats');
const R = require('./registry');
const FF = require('./ffmpeg');
const OFF = require('./office');
// el orden importa: las rutas con Office se registran primero para que ganen cuando estén
require('./media'); require('./pdfimg'); require('./office-files'); require('./sheets'); require('./docs');
require('./mail'); require('./calendar'); require('./contacts'); require('./data'); require('./misc'); require('./tools'); require('./voz');

// cualquier archivo se puede guardar en ZIP (y varios, juntos en uno)
R.register({ id: 'any-zip', label: 'Comprimir en ZIP', ext: 'zip', group: 'Comprimido', needs: 'js', merge: true, from: f => !['zip'].includes(f), hint: 'Varios archivos, un solo ZIP',
  async run(ctx) { const z = new (require('jszip'))(); z.file(path.basename(ctx.src), fs.readFileSync(ctx.src)); const o = ctx.out('zip'); fs.writeFileSync(o, await z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })); return [o]; },
  async runMerged(ctxs, out) { const z = new (require('jszip'))(); const used = new Set(); for (const c of ctxs) { let n = c.rel || path.basename(c.src); while (used.has(n.toLowerCase())) n = n.replace(/(\.[^.]+)?$/, ' (2)$1'); used.add(n.toLowerCase()); z.file(n, fs.readFileSync(c.src)); c.progress(1); } fs.writeFileSync(out, await z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })); return [out]; } });

let ENV = { caps: null, office: {}, libre: null, tar: null }, HELPERS = null;
async function init(appDir, helpers) {
  HELPERS = helpers; FF.locate(appDir);
  const [caps, off] = await Promise.all([FF.caps(), OFF.detect()]);
  ENV = { caps, office: { word: off.word, excel: off.excel, powerpoint: off.powerpoint, outlook: off.outlook }, libre: off.libre, tar: off.tar };
  return status();
}
function status() {
  return { ffmpeg: ENV.caps && ENV.caps.ok ? ENV.caps.version : null, office: ENV.office, libre: !!ENV.libre, tar: !!ENV.tar, routes: R.ROUTES.length,
    formats: Object.keys(FMT.F).length, families: Object.keys(FMT.FAM).length };
}

// ---------- reconocer ----------
const SKIP = /^(desktop\.ini|thumbs\.db|\.ds_store)$/i;
function expand(paths, max = 5000) {
  const out = [];
  for (const p of paths) {
    let st; try { st = fs.statSync(p); } catch { continue; }
    if (st.isDirectory()) { const root = p; (function walk(d) { let list; try { list = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of list) { if (out.length >= max) return; const f = path.join(d, e.name); if (e.isDirectory()) { if (!e.name.startsWith('.')) walk(f); } else if (!SKIP.test(e.name) && !e.name.startsWith('~$')) out.push({ path: f, root, rel: path.relative(root, f) }); } })(p); }
    else out.push({ path: p, root: null, rel: path.basename(p) });
  }
  return out;
}
function inspectOne(p) {
  let size = 0, head = Buffer.alloc(0);
  try { const fd = fs.openSync(p, 'r'); size = fs.fstatSync(fd).size; head = Buffer.alloc(Math.min(size, 65536)); fs.readSync(fd, head, 0, head.length, 0); fs.closeSync(fd); } catch (e) { return { path: p, error: 'No se pudo leer' }; }
  const f = FMT.detect(p, head);
  if (!f) return { path: p, name: path.basename(p), size, fmt: null, fam: null, targets: [] };
  const hint = ['csv', 'tsv', 'xlsx', 'xls', 'ods'].includes(f.id) ? tableHint(p, f.id, head) : null;
  return { path: p, name: path.basename(p), size, fmt: f.id, fmtName: f.name, fam: f.fam, famName: FMT.FAM[f.fam].name, hint, targets: R.targetsFor(f.id, ENV, { all: false, hint }) };
}
// ¿la tabla parece un calendario o una lista de contactos? (mira solo los encabezados)
function tableHint(p, fmt, head) {
  let cols = [];
  try {
    if (fmt === 'csv' || fmt === 'tsv') cols = head.toString('utf8').replace(/^\ufeff/, '').split(/\r?\n/)[0].split(/[,;\t]/);
    else { const XL = require('xlsx'); const wb = XL.readFile(p, { sheetRows: 1 }); const ws = wb.Sheets[wb.SheetNames[0]]; cols = (XL.utils.sheet_to_json(ws, { header: 1 })[0] || []).map(String); }
  } catch { }
  const n = cols.map(c => String(c).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/["']/g, '').trim());
  const has = re => n.some(c => re.test(c));
  return { cal: has(/^(subject|asunto|titulo|evento|summary|title)$/) && has(/(start|inicio|comienzo|fecha)/), contacts: has(/(nombre|name|apellido)/) && has(/(e-?mail|correo|phone|telefono|celular|movil|mobile)/) };
}
function inspect(paths) { return expand(paths).map(e => Object.assign(inspectOne(e.path), { root: e.root, rel: e.rel })); }

// ---------- nombres de salida ----------
function uniq(p, mode) {
  if (mode === 'reemplazar' || !fs.existsSync(p)) return p;
  const d = path.dirname(p), ext = /\.tar\.(gz|bz2|xz)$/i.test(p) ? p.match(/\.tar\.\w+$/i)[0] : path.extname(p), b = path.basename(p, ext);
  for (let i = 2; i < 10000; i++) { const q = path.join(d, `${b} (${i})${ext}`); if (!fs.existsSync(q)) return q; }
  return p;
}
function outFolderFor(item, o) {
  let dir = o.dest === 'carpeta' && o.folder ? o.folder : path.dirname(item.path);
  if (o.dest === 'carpeta' && o.folder && o.keepTree && item.root && item.rel) dir = path.join(o.folder, path.basename(item.root), path.dirname(item.rel));
  if (o.sub) dir = path.join(dir, 'Transmutados con Emil');
  // varios formatos de un mismo archivo: todo queda junto en su propia carpeta
  if (item.into) dir = path.join(dir, String(item.into).replace(/[\\/:*?"<>|]+/g, '_'));
  fs.mkdirSync(dir, { recursive: true }); return dir;
}

// ---------- contexto de cada transmutación ----------
function makeCtx(item, route, opts, run, signal) {
  const base = path.basename(item.path).replace(/\.(tar\.(gz|bz2|xz)|[^.]+)$/i, '');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'emil-'));
  run.tmps.push(tmp);
  const dir = outFolderFor(item, run.o);
  const made = [];
  const ctx = {
    src: item.path, fmt: item.fmt, opts: opts || {}, tmp, env: ENV, helpers: HELPERS, signal, baseName: base, rel: item.rel,
    out: (ext, suffix = '') => { const p = uniq(path.join(dir, base + suffix + '.' + ext), run.o.exists); made.push(p); fs.writeFileSync(p, ''); return p; },
    outDir: (suffix) => { const p = uniq(path.join(dir, base + (suffix ? ' - ' + suffix : '')), run.o.exists); fs.mkdirSync(p, { recursive: true }); made.push(p); return p; },
    progress: (x) => run.emit('progress', { id: item.id, p: Math.max(0, Math.min(1, x)) }),
    rasterSource: () => require('./pdfimg').rasterSource(ctx),
    made,
  };
  return ctx;
}

// ---------- la cola ----------
const RUNS = new Map();
function start(batch, emit) {
  // batch: { items:[{id,path,fmt,dest,opts,root,rel}], merges:[{dest, ids, name, opts}], o:{dest,folder,keepTree,sub,exists,parallel} }
  const run = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), emit, o: batch.o || {}, tmps: [], ctrl: new Map(), cancelled: false };
  RUNS.set(run.id, run);
  const par = Math.max(1, Math.min(4, +run.o.parallel || Math.max(1, Math.min(3, os.cpus().length - 1))));
  const queue = run.queue = [...batch.items];
  const merges = batch.merges || [];
  const results = [];
  const doOne = async (it) => {
    const route = R.pick(it.fmt, it.dest, ENV);
    if (!route) { emit('done', { id: it.id, ok: false, error: 'Este destino no está disponible en este equipo.' }); return; }
    const ac = new AbortController(); run.ctrl.set(it.id, ac);
    emit('start', { id: it.id, engine: route.engineLabel || (route.needs === 'ffmpeg' ? 'motor' : 'Emil') });
    let ctx;
    const t0 = Date.now();
    try {
      ctx = makeCtx(it, route, it.opts, run, ac.signal);
      const outs = await route.run(ctx);
      for (const m of ctx.made) if (!outs.includes(m)) { try { const st = fs.statSync(m); if (st.isFile() && st.size === 0) fs.unlinkSync(m); else if (st.isDirectory() && !fs.readdirSync(m).length) fs.rmdirSync(m); } catch { } }
      const info = outs.map(p => { let s = 0, dir = false; try { const st = fs.statSync(p); dir = st.isDirectory(); s = dir ? fs.readdirSync(p).length : st.size; } catch { } return { path: p, size: s, dir }; });
      results.push({ id: it.id, ok: true, outs: info });
      emit('done', { id: it.id, ok: true, outs: info, ms: Date.now() - t0 });
    } catch (e) {
      if (ctx) for (const m of ctx.made) { try { const st = fs.statSync(m); if (st.isDirectory()) fs.rmSync(m, { recursive: true, force: true }); else fs.unlinkSync(m); } catch { } }
      emit('done', { id: it.id, ok: false, code: e.code || null, cancelled: !!e.cancelled || ac.signal.aborted, error: e.cancelled || ac.signal.aborted ? 'Cancelado' : (e.message || String(e)).slice(0, 400) });
      if (process.env.EMIL_DEBUG) console.error(e);
    } finally { run.ctrl.delete(it.id); }
  };
  const doMerge = async (m) => {
    const items = m.ids.map(id => batch.all.find(x => x.id === id)).filter(Boolean);
    // la ruta sale del primer archivo que sí sabe llegar a ese destino (los que ya están en ese formato se suman tal cual)
    const route = items.map(it => R.pickMerge(it.fmt, m.dest, ENV)).find(Boolean);
    const mid = m.id;
    if (!route || !route.runMerged) { for (const it of items) emit('done', { id: it.id, ok: false, error: 'No se pueden unir.' }); return; }
    const ac = new AbortController(); run.ctrl.set(mid, ac); for (const it of items) { run.ctrl.set(it.id, ac); emit('start', { id: it.id, engine: 'unir' }); }
    let out;
    try {
      const ctxs = items.map(it => { const c = makeCtx(it, route, m.opts, run, ac.signal); for (const p of c.made) try { fs.unlinkSync(p); } catch { } return c; });
      const dir = outFolderFor(items[0], run.o); out = uniq(path.join(dir, (m.name || 'Unidos con Emil').replace(/[\\/:*?"<>|]+/g, '_') + '.' + route.ext.replace(/^carpeta$/, 'zip')), run.o.exists);
      const outs = await route.runMerged(ctxs, out);
      const info = outs.map(p => ({ path: p, size: fs.statSync(p).size, dir: false }));
      for (const it of items) emit('done', { id: it.id, ok: true, outs: info, merged: true });
    } catch (e) { if (out) try { fs.unlinkSync(out); } catch { } for (const it of items) emit('done', { id: it.id, ok: false, error: ac.signal.aborted ? 'Cancelado' : e.message }); }
    finally { run.ctrl.delete(mid); for (const it of items) run.ctrl.delete(it.id); }
  };
  const worker = async () => { while (queue.length && !run.cancelled) await doOne(queue.shift()); };
  (async () => {
    for (const m of merges) { if (run.cancelled) break; await doMerge(m); }
    await Promise.all(Array.from({ length: par }, worker));
    for (const it of queue) emit('done', { id: it.id, ok: false, cancelled: true, error: 'Cancelado' });
    for (const t of run.tmps) try { fs.rmSync(t, { recursive: true, force: true }); } catch { }
    RUNS.delete(run.id);
    emit('end', { run: run.id, results });
  })();
  return run.id;
}
function cancel(runId, itemId) {
  const run = RUNS.get(runId); if (!run) return false;
  if (itemId) {
    // un archivo con varios formatos tiene un trabajo por formato («id#destino»): se detienen todos
    const mine = k => k === itemId || String(k).startsWith(itemId + '#');
    for (const [k, c] of run.ctrl) if (mine(k)) c.abort();
    if (run.queue) for (let i = run.queue.length - 1; i >= 0; i--) if (mine(run.queue[i].id)) { const [q] = run.queue.splice(i, 1); run.emit('done', { id: q.id, ok: false, cancelled: true, error: 'Cancelado' }); }
    return true;
  }
  run.cancelled = true; for (const c of run.ctrl.values()) c.abort(); return true;
}

module.exports = { init, status, inspect, start, cancel, ENV: () => ENV, FMT, R };
