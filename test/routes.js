// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Prueba todas las rutas posibles para cada muestra. En Node puro, lo que necesita el motor de páginas se marca «omitido».
const fs = require('fs'), path = require('path');
const A = []; void process.argv.filter(a => !a.startsWith('-') && a.startsWith('/tmp/emil')); const FX = process.env.FX || A[0] || path.join(require('os').tmpdir(), 'emil-fx'), OUT = process.env.OUT || A[1] || path.join(require('os').tmpdir(), 'emil-out');
module.exports = async function runAll(core, helpers, { only, log = console.log } = {}) {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  await core.init(path.join(__dirname, '..', 'app'), helpers);
  const items = core.inspect(fs.readdirSync(FX).map(n => path.join(FX, n)).filter(p => !only || only.test(path.basename(p))));
  const res = { ok: 0, fail: 0, skip: 0, fails: [], perFmt: {} };
  for (const it of items) {
    if (!it.fmt) { log('?? sin reconocer', it.name); res.fail++; res.fails.push([it.name, '-', 'no reconocido']); continue; }
    res.perFmt[it.fmt] = (it.targets || []).length;
    for (const t of it.targets) {
      if (!t.ok) continue;
      const id = it.name + '→' + t.dest; const dir = path.join(OUT, it.name.replace(/\./g, '_'), t.dest); fs.mkdirSync(dir, { recursive: true });
      const r = await new Promise(resolve => { let done = null; core.start({ items: [{ id, path: it.path, fmt: it.fmt, dest: t.dest, opts: t.opts === 'pass' ? { pass: 'prueba-emil' } : {} }], all: [], merges: [], o: { dest: 'carpeta', folder: dir, parallel: 1 } }, (ev, d) => { if (ev === 'done') done = d; if (ev === 'end') resolve(done); }); });
      if (r && r.ok) { const outs = r.outs.filter(o => o.dir ? o.size > 0 : o.size > 0); if (outs.length) { res.ok++; continue; } res.fail++; res.fails.push([it.name, t.dest, 'salida vacía']); log('VACÍO', id); continue; }
      if (r && /ELECTRON/.test(r.error)) { res.skip++; continue; }
      res.fail++; res.fails.push([it.name, t.dest, r ? r.error : 'sin respuesta']); log('FALLA', id, '·', r && r.error);
    }
  }
  return res;
};
if (require.main === module) {
  const core = require('../app/engine/core');
  const stub = { htmlToPdf: async () => { throw new Error('ELECTRON'); }, svgToPng: async () => { throw new Error('ELECTRON'); }, svgToPdf: async () => { throw new Error('ELECTRON'); }, pdfToImages: async () => { throw new Error('ELECTRON'); } };
  module.exports(core, stub, { only: process.argv[4] ? new RegExp(process.argv[4]) : null }).then(r => { console.log(`OK ${r.ok} · FALLAS ${r.fail} · OMITIDAS ${r.skip}`); console.log(JSON.stringify(r.perFmt)); process.exit(0); });
}
