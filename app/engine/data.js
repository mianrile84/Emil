'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Datos estructurados: JSON, YAML, XML, TOML, INI, PLIST, .env/.properties, NDJSON ↔ entre sí y a tablas.
const fs = require('fs');
const { register } = require('./registry');
const { readText } = require('./docs');

function parseIni(t) { const o = {}; let sec = o; for (const raw of t.split(/\r?\n/)) { const l = raw.trim(); if (!l || /^[;#]/.test(l)) continue; const s = /^\[(.+)\]$/.exec(l); if (s) { sec = o[s[1].trim()] = o[s[1].trim()] || {}; continue; } const i = l.indexOf('='); if (i < 0) continue; sec[l.slice(0, i).trim()] = auto(l.slice(i + 1).trim().replace(/^"(.*)"$/, '$1')); } return o; }
function parseEnv(t) { const o = {}; for (const raw of t.split(/\r?\n/)) { const l = raw.trim(); if (!l || /^[#!]/.test(l)) continue; const m = /^(?:export\s+)?([^=:\s]+)\s*[=:]\s*(.*)$/.exec(l); if (m) o[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2'); } return o; }
const auto = v => /^(true|false)$/i.test(v) ? /true/i.test(v) : /^-?\d+(\.\d+)?$/.test(v) && v.length < 16 ? +v : v;
function parsePlist(t) {
  if (t.startsWith('bplist')) throw new Error('Este PLIST es binario; por ahora Emil lee el PLIST en XML.');
  const { XMLParser } = require('fast-xml-parser'); const p = new XMLParser({ preserveOrder: true, ignoreAttributes: true, parseTagValue: false, trimValues: true });
  const tree = p.parse(t); const root = tree.find(n => n.plist).plist;
  const val = n => { const k = Object.keys(n).find(x => x !== ':@'); const c = n[k];
    if (k === 'dict') { const o = {}; for (let i = 0; i < c.length; i += 2) o[(c[i].key[0] || {})['#text'] || ''] = val(c[i + 1]); return o; }
    if (k === 'array') return c.map(val); const txt = (c[0] || {})['#text'] ?? '';
    if (k === 'integer' || k === 'real') return +txt; if (k === 'true') return true; if (k === 'false') return false; if (k === 'date') return txt; if (k === 'data') return '(binario) ' + String(txt).replace(/\s+/g, ''); return String(txt); };
  return val(root.find(n => Object.keys(n).some(k => k !== ':@')));
}
function writePlist(v) {
  const x = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const w = (v, ind) => { const p = '\t'.repeat(ind);
    if (Array.isArray(v)) return `${p}<array>\n${v.map(e => w(e, ind + 1)).join('')}${p}</array>\n`;
    if (v && typeof v === 'object') return `${p}<dict>\n${Object.entries(v).map(([k, e]) => `${p}\t<key>${x(k)}</key>\n${w(e, ind + 1)}`).join('')}${p}</dict>\n`;
    if (typeof v === 'boolean') return `${p}<${v}/>\n`; if (typeof v === 'number') return `${p}<${Number.isInteger(v) ? 'integer' : 'real'}>${v}</${Number.isInteger(v) ? 'integer' : 'real'}>\n`;
    return `${p}<string>${x(v == null ? '' : v)}</string>\n`; };
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n${w(v, 0)}</plist>\n`;
}
function flat(o, pre = '', out = {}) { if (o && typeof o === 'object' && !Array.isArray(o)) { for (const [k, v] of Object.entries(o)) flat(v, pre ? pre + '.' + k : k, out); } else if (Array.isArray(o) && o.some(x => x && typeof x === 'object')) o.forEach((v, i) => flat(v, `${pre}[${i}]`, out)); else out[pre || 'valor'] = Array.isArray(o) ? o.join(', ') : o; return out; }

async function readData(ctx) {
  const t = readText(ctx.src);
  switch (ctx.fmt) {
    case 'json': try { return JSON.parse(t); } catch { return JSON.parse(t.replace(/\/\*[\s\S]*?\*\/|(^|[^:"'])\/\/.*$/gm, '$1').replace(/,\s*([}\]])/g, '$1')); }
    case 'ndjson': return t.split(/\r?\n/).filter(l => l.trim()).map(l => JSON.parse(l));
    case 'yaml': { const docs = require('js-yaml').loadAll(t); return docs.length === 1 ? docs[0] : docs; }
    case 'xml': { const { XMLParser } = require('fast-xml-parser'); return new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#texto', parseAttributeValue: true, ignoreDeclaration: true, ignorePiTags: true }).parse(t); }
    case 'toml': return require('smol-toml').parse(t);
    case 'ini': return parseIni(t);
    case 'plist': return parsePlist(t);
    case 'env': return parseEnv(t);
  }
  throw new Error('No es un archivo de datos');
}
// la «tabla» más natural dentro de un dato: el primer arreglo de objetos que aparezca
function tableOf(v) {
  if (Array.isArray(v)) return v.map(x => x && typeof x === 'object' ? flat(x) : { valor: x });
  if (v && typeof v === 'object') { for (const x of Object.values(v)) { if (Array.isArray(x) && x.length && typeof x[0] === 'object') return tableOf(x); } for (const x of Object.values(v)) if (x && typeof x === 'object' && !Array.isArray(x)) { const t = tableOf(x); if (t.length > 1) return t; } return [flat(v)]; }
  return [{ valor: v }];
}
function write(v, to) {
  switch (to) {
    case 'json': return JSON.stringify(v, null, 2) + '\n';
    case 'yaml': return require('js-yaml').dump(v, { lineWidth: 160, noRefs: true });
    case 'xml': { const { XMLBuilder } = require('fast-xml-parser'); const root = v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 1 ? v : { datos: Array.isArray(v) ? { elemento: v } : v }; return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLBuilder({ ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#texto', format: true, indentBy: '  ', suppressEmptyNode: true }).build(root); }
    case 'toml': return require('smol-toml').stringify(Array.isArray(v) ? { elementos: v } : v && typeof v === 'object' ? JSON.parse(JSON.stringify(v, (k, x) => x === null ? '' : x)) : { valor: v });
    case 'ini': { const top = [], secs = []; for (const [k, x] of Object.entries(v && typeof v === 'object' ? v : { valor: v })) { if (x && typeof x === 'object' && !Array.isArray(x)) secs.push(`[${k}]\n` + Object.entries(flat(x)).map(([a, b]) => `${a}=${b}`).join('\n')); else top.push(`${k}=${Array.isArray(x) ? x.join(',') : x}`); } return [top.join('\n'), ...secs].filter(Boolean).join('\n\n') + '\n'; }
    case 'plist': return writePlist(v);
    case 'env': return Object.entries(flat(v && typeof v === 'object' ? v : { valor: v })).map(([k, x]) => `${k.toUpperCase().replace(/[^A-Z0-9]+/g, '_')}=${/[\s#"']/.test(String(x)) ? JSON.stringify(String(x)) : x}`).join('\n') + '\n';
    case 'ndjson': return (Array.isArray(v) ? v : [v]).map(x => JSON.stringify(x)).join('\n') + '\n';
  }
}

const DATA_IN = ['json', 'yaml', 'xml', 'toml', 'ini', 'plist', 'env', 'ndjson'];
const LABEL = { json: 'JSON', yaml: 'YAML', xml: 'XML', toml: 'TOML', ini: 'INI', plist: 'PLIST (Apple)', env: 'Variables (.env)', ndjson: 'NDJSON (JSON por líneas)' };
for (const to of Object.keys(LABEL)) register({
  id: 'data-' + to, label: LABEL[to], ext: to === 'env' ? 'env' : to, group: 'Datos', needs: 'js', from: f => DATA_IN.includes(f) && f !== to,
  async run(ctx) { const o = ctx.out(to === 'env' ? 'env' : to); fs.writeFileSync(o, write(await readData(ctx), to)); return [o]; },
});
for (const to of ['xlsx', 'csv']) register({
  id: 'data-' + to, label: to === 'xlsx' ? 'Excel (XLSX)' : 'CSV', ext: to, group: 'Hoja de cálculo', needs: 'js', from: f => DATA_IN.includes(f), hint: to === 'xlsx' ? 'Como tabla' : '',
  async run(ctx) { const XL = require('xlsx'); const ws = XL.utils.json_to_sheet(tableOf(await readData(ctx))); const o = ctx.out(to); if (to === 'csv') fs.writeFileSync(o, '﻿' + XL.utils.sheet_to_csv(ws)); else { const wb = XL.utils.book_new(); XL.utils.book_append_sheet(wb, ws, 'Datos'); XL.writeFile(wb, o); } return [o]; },
});

module.exports = { readData, write, tableOf };
