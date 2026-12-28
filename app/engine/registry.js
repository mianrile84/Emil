'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Registro de rutas: cada ruta dice de qué formatos parte, a qué llega y qué necesita.
const ROUTES = [];
const ORDER = ['Video', 'Audio', 'Animación', 'Imagen', 'Vector', 'PDF', 'Documento', 'Hoja de cálculo', 'Presentación', 'Correo', 'Calendario', 'Contactos', 'Datos', 'Subtítulos', 'Fuente', 'Comprimido', 'Libro', 'Extraer'];

function register(r) {
  if (!r.id || !r.run) throw new Error('ruta incompleta');
  ROUTES.push(Object.assign({ ext: r.id, group: 'Otros', needs: 'js', opts: null, hint: '' }, r));
}

// env: { caps (motor), office: {word, excel, powerpoint, outlook}, libre, tar }
function available(r, env) {
  const n = r.needs;
  if (n === 'ffmpeg') { if (!env.caps || !env.caps.ok) return { ok: false, why: 'Falta el motor de video' }; if (r.cap && !r.cap(env.caps)) return { ok: false, why: 'El motor instalado no lo trae' }; }
  if (n === 'word') if (!(env.office && env.office.word) && !env.libre) return { ok: false, why: 'Necesita Word o LibreOffice en este equipo' };
  if (n === 'word-only') if (!(env.office && env.office.word)) return { ok: false, why: 'Necesita Word en este equipo' };
  if (n === 'excel') if (!(env.office && env.office.excel) && !env.libre) return { ok: false, why: 'Necesita Excel o LibreOffice en este equipo' };
  if (n === 'powerpoint') if (!(env.office && env.office.powerpoint) && !env.libre) return { ok: false, why: 'Necesita PowerPoint o LibreOffice en este equipo' };
  if (n === 'outlook') if (!(env.office && env.office.outlook)) return { ok: false, why: 'Necesita Outlook en este equipo' };
  if (n === 'libre') if (!env.libre) return { ok: false, why: 'Necesita LibreOffice en este equipo' };
  if (n === 'tar') if (!env.tar) return { ok: false, why: 'Necesita Windows 10 o superior' };
  if (r.envOk) { const w = r.envOk(env); if (w) return { ok: false, why: w }; }
  return { ok: true };
}

const TABLES = ['csv', 'tsv', 'xlsx', 'xls', 'ods'];
function targetsFor(fmtId, env, { all = false, hint = null } = {}) {
  const out = [], seen = new Set();
  for (const r of ROUTES) {
    if (!r.from(fmtId)) continue;
    // una tabla solo ofrece calendario o contactos si sus columnas lo parecen
    if (r.want && TABLES.includes(fmtId) && !(hint && hint[r.want])) continue;
    const a = available(r, env);
    if (!a.ok && !all) { if (!r.showWhenMissing) continue; }
    // si hay dos rutas al mismo destino (p. ej. con Word y sin Word), queda la mejor disponible
    const key = r.dest || r.id;
    if (seen.has(key)) { const prev = out.find(x => (x.dest || x.id) === key); if (prev && !prev.ok && a.ok) Object.assign(prev, pack(r, a)); continue; }
    seen.add(key); out.push(pack(r, a));
  }
  // «unir» está disponible si cualquier ruta a ese destino sabe unir (aunque la principal sea Office)
  for (const t of out) if (!t.merge) t.merge = ROUTES.some(r => (r.dest || r.id) === t.dest && r.from(fmtId) && r.runMerged && available(r, env).ok);
  return out.sort((x, y) => ORDER.indexOf(x.group) - ORDER.indexOf(y.group));
}
const pack = (r, a) => ({ id: r.id, dest: r.dest || r.id, label: r.label, ext: r.ext, group: r.group, hint: r.hint, opts: r.opts, ok: a.ok, why: a.why || '', merge: !!r.merge, engine: r.engineLabel || '', folder: !!r.folder });

// Elegir la ruta concreta para un destino: la de mejor calidad que esté disponible
function pick(fmtId, dest, env) {
  const cands = ROUTES.filter(r => (r.dest || r.id) === dest && r.from(fmtId));
  return cands.find(r => available(r, env).ok) || null;
}

function pickMerge(fmtId, dest, env) { return ROUTES.find(r => (r.dest || r.id) === dest && r.from(fmtId) && r.runMerged && available(r, env).ok) || null; }
module.exports = { register, ROUTES, targetsFor, pick, pickMerge, available, ORDER };
