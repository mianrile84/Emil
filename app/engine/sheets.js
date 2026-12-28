'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Hojas de cálculo y tablas: XLSX, XLS, ODS, CSV, TSV, Numbers, DBF ↔ entre sí, y a JSON, SQL, HTML, PDF…
const fs = require('fs'), path = require('path');
const { register } = require('./registry');
const H = require('./html');

let X = null; const xlsx = () => X || (X = require('xlsx'));
const SHEET_IN = ['xlsx', 'xls', 'xlsb', 'ods', 'csv', 'tsv', 'numbers', 'dbf'];

function readBook(ctx) {
  const XL = xlsx(); const buf = fs.readFileSync(ctx.src);
  if (ctx.fmt === 'csv' || ctx.fmt === 'tsv') {
    let t = require('./docs').readText(ctx.src);
    const first = t.split('\n')[0] || '';
    const sep = ctx.fmt === 'tsv' ? '\t' : ((first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : (first.match(/\t/g) || []).length > (first.match(/,/g) || []).length ? '\t' : ',');
    return XL.read(t, { type: 'string', FS: sep, cellDates: true, raw: ctx.opts.keepText === true });
  }
  if (ctx.book) return ctx.book;
  return XL.read(buf, { type: 'buffer', cellDates: true, cellStyles: true });
}
// elegir columnas, filtrar filas y ordenar (lo mismo que muestra la vista previa)
function tabla(wb, o) {
  const cols = (() => { try { return o.cols ? JSON.parse(o.cols) : null; } catch { return null; } })();
  if (!(cols && cols.length) && !o.fcol && !o.scol) return wb;
  const XL = xlsx(), N = v => { const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return isNaN(n) ? null : n; };
  for (const name of wb.SheetNames) {
    const a = XL.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '', raw: true }); if (!a.length) continue;
    const head = a[0].map(String), idx = n => head.indexOf(n); let body = a.slice(1);
    if (o.fcol && idx(o.fcol) >= 0) { const i = idx(o.fcol), v = String(o.fval || '').toLowerCase(), vn = N(o.fval), op = o.fop || 'contiene';
      body = body.filter(r => { const c = r[i], cs = String(c == null ? '' : c).toLowerCase(), cn = N(c);
        return op === 'contiene' ? cs.includes(v) : op === 'no' ? !cs.includes(v) : op === 'igual' ? cs === v : op === 'distinto' ? cs !== v : op === 'mayor' ? cn != null && vn != null && cn > vn : op === 'menor' ? cn != null && vn != null && cn < vn : op === 'vacio' ? cs.trim() === '' : op === 'lleno' ? cs.trim() !== '' : true; }); }
    if (o.scol && idx(o.scol) >= 0) { const i = idx(o.scol), d = o.sdir === 'desc' ? -1 : 1; body.sort((x, y) => { const p = N(x[i]), q = N(y[i]); if (p != null && q != null) return (p - q) * d; return String(x[i]).localeCompare(String(y[i]), 'es', { numeric: true }) * d; }); }
    let keep = head.map((_, i) => i); if (cols && cols.length) keep = cols.map(idx).filter(i => i >= 0);
    wb.Sheets[name] = XL.utils.aoa_to_sheet([keep.map(i => head[i]), ...body.map(r => keep.map(i => r[i] == null ? '' : r[i]))]);
  }
  return wb;
}
function peek(file, fmt) { // encabezados y primeras filas para la vista previa
  const b = readBook({ src: file, fmt, opts: {} }), XL = xlsx(), ws = b.Sheets[b.SheetNames[0]], a = XL.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false });
  return { sheets: b.SheetNames, head: (a[0] || []).map(String), rows: a.slice(1, 201), total: Math.max(0, a.length - 1) };
}
const rows = (ws) => xlsx().utils.sheet_to_json(ws, { defval: '', raw: false, dateNF: 'yyyy-mm-dd' });
const aoa = (ws) => xlsx().utils.sheet_to_json(ws, { header: 1, defval: '', raw: false, dateNF: 'yyyy-mm-dd' });
const safe = s => String(s).replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60);

function sheetHtml(wb) {
  const XL = xlsx();
  return wb.SheetNames.map(n => `<section class="pg"><h2>${H.esc(n)}</h2>${XL.utils.sheet_to_html(wb.Sheets[n], { header: '', footer: '' }).replace(/^[\s\S]*?<table/, '<table').replace(/<\/table>[\s\S]*$/, '</table>')}</section>`).join('\n');
}

const OUT = {
  xlsx: ['Excel (XLSX)', 'Hoja de cálculo', 'Para Excel y Google Sheets'], xls: ['Excel 97–2003 (XLS)', 'Hoja de cálculo', ''], ods: ['OpenDocument Hoja (ODS)', 'Hoja de cálculo', ''], xlsb: ['Excel binario (XLSB)', 'Hoja de cálculo', ''],
  csv: ['CSV', 'Hoja de cálculo', 'Una por hoja'], tsv: ['TSV (tabulado)', 'Hoja de cálculo', ''], json: ['JSON', 'Datos', 'Para programadores'], xml: ['XML', 'Datos', ''], yaml: ['YAML', 'Datos', ''], sql: ['SQL (INSERT)', 'Datos', 'Para cargar a una base de datos'],
  html: ['Tabla web (HTML)', 'Documento', ''], md: ['Tabla Markdown', 'Documento', ''], pdf: ['PDF', 'PDF', 'Para imprimir o compartir'], txt: ['Texto alineado (TXT)', 'Documento', ''],
};

async function writeBook(ctx, wb, to) {
  const XL = xlsx(); const multi = wb.SheetNames.length > 1;
  const per = (ext, fn) => wb.SheetNames.map(n => { const o = ctx.out(ext, multi ? ' - ' + safe(n) : ''); fs.writeFileSync(o, fn(wb.Sheets[n], n)); return o; });
  switch (to) {
    case 'xlsx': case 'xls': case 'ods': case 'xlsb': { const o = ctx.out(to); XL.writeFile(wb, o, { bookType: to === 'xls' ? 'biff8' : to, compression: true }); return [o]; }
    case 'csv': return per('csv', ws => '﻿' + XL.utils.sheet_to_csv(ws, { FS: ctx.opts.sep === ';' ? ';' : ',', blankrows: false }));
    case 'tsv': return per('tsv', ws => '﻿' + XL.utils.sheet_to_csv(ws, { FS: '\t', blankrows: false }));
    case 'json': { const o = ctx.out('json'); const data = multi ? Object.fromEntries(wb.SheetNames.map(n => [n, rows(wb.Sheets[n])])) : rows(wb.Sheets[wb.SheetNames[0]]); fs.writeFileSync(o, JSON.stringify(data, null, 2)); return [o]; }
    case 'yaml': { const o = ctx.out('yaml'); const data = multi ? Object.fromEntries(wb.SheetNames.map(n => [n, rows(wb.Sheets[n])])) : rows(wb.Sheets[wb.SheetNames[0]]); fs.writeFileSync(o, require('js-yaml').dump(data, { lineWidth: 200 })); return [o]; }
    case 'xml': {
      const tag = s => (String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '_').replace(/^([^A-Za-z_])/, '_$1') || 'campo');
      const o = ctx.out('xml');
      fs.writeFileSync(o, `<?xml version="1.0" encoding="UTF-8"?>\n<libro>\n${wb.SheetNames.map(n => `  <hoja nombre="${H.esc(n)}">\n${rows(wb.Sheets[n]).map(r => `    <fila>${Object.entries(r).map(([k, v]) => `<${tag(k)}>${H.esc(v)}</${tag(k)}>`).join('')}</fila>`).join('\n')}\n  </hoja>`).join('\n')}\n</libro>\n`); return [o];
    }
    case 'sql': {
      const o = ctx.out('sql'); const id = s => '"' + String(s).replace(/"/g, '""') + '"'; const val = v => v === '' || v == null ? 'NULL' : /^-?\d+(\.\d+)?$/.test(String(v)) ? String(v) : "'" + String(v).replace(/'/g, "''") + "'";
      fs.writeFileSync(o, wb.SheetNames.map(n => { const rs = rows(wb.Sheets[n]); if (!rs.length) return ''; const cols = Object.keys(rs[0]); const t = id(safe(n).replace(/\s+/g, '_').toLowerCase()); return `CREATE TABLE IF NOT EXISTS ${t} (${cols.map(c => id(c) + ' TEXT').join(', ')});\n` + rs.map(r => `INSERT INTO ${t} (${cols.map(id).join(', ')}) VALUES (${cols.map(c => val(r[c])).join(', ')});`).join('\n'); }).join('\n\n') + '\n'); return [o];
    }
    case 'html': { const o = ctx.out('html'); fs.writeFileSync(o, H.wrap(sheetHtml(wb), ctx.baseName, 'body{max-width:none}')); return [o]; }
    case 'md': { const o = ctx.out('md'); fs.writeFileSync(o, wb.SheetNames.map(n => { const a = aoa(wb.Sheets[n]).filter(r => r.some(c => String(c).trim())); if (!a.length) return ''; const w = Math.max(...a.map(r => r.length)); const line = r => '| ' + Array.from({ length: w }, (_, i) => String(r[i] ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ')).join(' | ') + ' |'; return `## ${n}\n\n${line(a[0])}\n|${' --- |'.repeat(w)}\n${a.slice(1).map(line).join('\n')}`; }).join('\n\n') + '\n'); return [o]; }
    case 'txt': { const o = ctx.out('txt'); fs.writeFileSync(o, '﻿' + wb.SheetNames.map(n => { const a = aoa(wb.Sheets[n]); const w = []; a.forEach(r => r.forEach((c, i) => w[i] = Math.min(40, Math.max(w[i] || 0, String(c).length)))); return (multi ? `== ${n} ==\r\n` : '') + a.map(r => r.map((c, i) => String(c).slice(0, 40).padEnd(w[i])).join('  ').trimEnd()).join('\r\n'); }).join('\r\n\r\n')); return [o]; }
    case 'pdf': { const o = ctx.out('pdf'); fs.writeFileSync(o, await ctx.helpers.htmlToPdf(H.wrap(sheetHtml(wb), ctx.baseName, 'body{max-width:none;margin:0}table{font-size:8.5pt}'), { pageSize: ctx.opts.page || 'A4', landscape: ctx.opts.orient !== 'vertical' })); return [o]; }
  }
  throw new Error('Destino desconocido');
}

for (const [to, [label, group, hint]] of Object.entries(OUT)) register({
  id: 'sheet-js-' + to, dest: 'sheet-' + to, label, ext: to, group, hint, needs: 'js', opts: 'tabla', engineLabel: 'Emil', merge: to === 'xlsx' || to === 'ods',
  from: f => SHEET_IN.includes(f) && f !== to && !(f === 'numbers' && false),
  async run(ctx) { return writeBook(ctx, tabla(readBook(ctx), ctx.opts), to); },
  async runMerged(ctxs, out) { // varios archivos → un libro con una hoja por archivo
    const XL = xlsx(); const wb = XL.utils.book_new(); const used = new Set();
    for (const c of ctxs) { const b = readBook(c); for (const n of b.SheetNames) { let name = (b.SheetNames.length > 1 ? c.baseName + ' ' + n : c.baseName).replace(/[\\/?*[\]:]/g, '_').slice(0, 31); let k = 2; while (used.has(name.toLowerCase())) name = name.slice(0, 28) + ' ' + k++; used.add(name.toLowerCase()); XL.utils.book_append_sheet(wb, b.Sheets[n], name); } c.progress(1); }
    XL.writeFile(wb, out, { bookType: to, compression: true }); return [out];
  },
});

// la misma hoja, solo con las columnas, filas y orden elegidos
register({ id: 'sheet-js-same', dest: 'sheet-same', label: 'La misma tabla, filtrada u ordenada', ext: 'csv', group: 'Hoja de cálculo', hint: 'Mismo formato: elige columnas, filtra y ordena', needs: 'js', opts: 'tabla', engineLabel: 'Emil',
  from: f => ['csv', 'tsv', 'xlsx', 'xls', 'ods'].includes(f),
  async run(ctx) { const o = ctx.opts || {}; if (!o.cols && !o.fcol && !o.scol) throw new Error('Elige columnas, un filtro o un orden en la vista previa.'); const fake = Object.assign({}, ctx, { out: (ext, suf) => ctx.out(ext, suf || ' - filtrada') }); return writeBook(fake, tabla(readBook(ctx), o), ctx.fmt); } });
module.exports = { readBook, writeBook, SHEET_IN, rows, tabla, peek };
