'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Formato de líneas compartido por iCalendar, vCalendar y vCard: desplegar, leer propiedades, escapar.
function unfold(t) { return t.replace(/\r\n?/g, '\n').replace(/=\n/g, m => m).split('\n').reduce((a, l) => { if (/^[ \t]/.test(l) && a.length) a[a.length - 1] += l.slice(1); else a.push(l); return a; }, []); }
// vCard 2.1 parte las líneas quoted-printable con «=» al final: hay que unirlas
function unfoldQP(lines) { const out = []; for (let i = 0; i < lines.length; i++) { let l = lines[i]; if (/ENCODING=QUOTED-PRINTABLE/i.test(l.split(':')[0])) while (l.endsWith('=') && i + 1 < lines.length) l = l.slice(0, -1) + lines[++i]; out.push(l); } return out; }
function prop(line) {
  let i = 0, q = false; for (; i < line.length; i++) { const c = line[i]; if (c === '"') q = !q; else if (c === ':' && !q) break; }
  const head = line.slice(0, i), value = line.slice(i + 1);
  const parts = head.split(/;(?=(?:[^"]*"[^"]*")*[^"]*$)/); let name = parts.shift().toUpperCase(); const group = name.includes('.') ? name.split('.')[0] : ''; if (group) name = name.split('.').pop();
  const params = {}; for (const p of parts) { const k = p.indexOf('='); if (k < 0) (params.TYPE = (params.TYPE ? params.TYPE + ',' : '') + p.toUpperCase()); else { const key = p.slice(0, k).toUpperCase(); const v = p.slice(k + 1).replace(/^"|"$/g, ''); params[key] = params[key] ? params[key] + ',' + v : v; } }
  return { name, params, value, group };
}
function decodeVal(p) {
  let v = p.value; const enc = (p.params.ENCODING || '').toUpperCase();
  if (enc === 'QUOTED-PRINTABLE') { const b = Buffer.from(v.replace(/=([0-9A-F]{2})/gi, (m, h) => String.fromCharCode(parseInt(h, 16))), 'latin1'); v = require('iconv-lite').decode(b, (p.params.CHARSET || 'utf-8').toLowerCase().replace('windows-1252', 'win1252')); }
  else if (p.params.CHARSET && !/utf-?8/i.test(p.params.CHARSET)) v = require('iconv-lite').decode(Buffer.from(v, 'latin1'), p.params.CHARSET.toLowerCase());
  return v;
}
const unesc = v => v.replace(/\\n/gi, '\n').replace(/\\([,;\\:])/g, '$1');
const escT = v => String(v == null ? '' : v).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function fold(line) { const b = Buffer.from(line, 'utf8'); if (b.length <= 75) return line; const out = []; let cur = '', len = 0; for (const ch of line) { const l = Buffer.byteLength(ch); if (len + l > (out.length ? 74 : 75)) { out.push(cur); cur = ''; len = 0; } cur += ch; len += l; } out.push(cur); return out.join('\r\n '); }
const qp = s => Buffer.from(s, 'utf8').toString('latin1').replace(/[^\x20-\x3c\x3e-\x7e]/g, c => '=' + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'));

// tabla (CSV/Excel) → filas con encabezados
function readTable(ctx) {
  const S = require('./sheets'); const wb = S.readBook(ctx); return S.rows(wb.Sheets[wb.SheetNames[0]]);
}
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function col(row, ...names) { const keys = Object.keys(row); for (const n of names) { const k = keys.find(k => norm(k) === norm(n)); if (k && String(row[k]).trim()) return String(row[k]).trim(); } for (const n of names) { const k = keys.find(k => norm(k).includes(norm(n))); if (k && String(row[k]).trim()) return String(row[k]).trim(); } return ''; }

module.exports = { unfold, unfoldQP, prop, decodeVal, unesc, escT, fold, qp, readTable, col, norm };
