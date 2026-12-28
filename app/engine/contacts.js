'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Contactos: vCard 2.1 / 3.0 / 4.0, CSV de Google y de Outlook, LDIF, Excel, JSON y directorio imprimible.
const fs = require('fs'), path = require('path');
const { register } = require('./registry');
const P = require('./pim');
const H = require('./html');

const TYPEMAP = t => { t = (t || '').toUpperCase(); if (/CELL|MOBILE|MÓVIL|MOVIL|CELULAR/.test(t)) return 'celular'; if (/WORK|TRABAJO|BUSINESS/.test(t)) return 'trabajo'; if (/HOME|CASA|PERSONAL/.test(t)) return 'casa'; if (/FAX/.test(t)) return 'fax'; return 'otro'; };

function parseVcf(text) {
  const lines = P.unfoldQP(P.unfold(text)); const out = []; let c = null;
  for (const l of lines) {
    if (!l.trim()) continue; const p = P.prop(l);
    if (p.name === 'BEGIN' && /VCARD/i.test(p.value)) { c = { emails: [], tels: [], adrs: [], urls: [], n: {} }; continue; }
    if (p.name === 'END' && /VCARD/i.test(p.value)) { if (c) out.push(c); c = null; continue; }
    if (!c) continue;
    const v = P.decodeVal(p), type = TYPEMAP((p.params.TYPE || '') + (p.params.LABEL || ''));
    switch (p.name) {
      case 'FN': c.fn = P.unesc(v); break;
      case 'N': { const [family, given, middle, prefix, suffix] = v.split(/(?<!\\);/).map(P.unesc); c.n = { family, given, middle, prefix, suffix }; break; }
      case 'NICKNAME': c.nick = P.unesc(v); break; case 'ORG': c.org = P.unesc(v.split(/(?<!\\);/)[0]); c.dept = P.unesc(v.split(/(?<!\\);/)[1] || ''); break; case 'TITLE': c.title = P.unesc(v); break;
      case 'EMAIL': c.emails.push({ v: v.trim(), type }); break; case 'TEL': c.tels.push({ v: v.replace(/^tel:/i, '').trim(), type }); break;
      case 'ADR': { const [, ext, street, city, region, postal, country] = v.split(/(?<!\\);/).map(P.unesc); c.adrs.push({ street: [street, ext].filter(Boolean).join(' '), city, region, postal, country, type }); break; }
      case 'URL': c.urls.push(v.trim()); break; case 'BDAY': c.bday = v.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3').slice(0, 10); break; case 'NOTE': c.note = P.unesc(v); break;
      case 'PHOTO': if (/^data:/.test(v)) { const m = /^data:([^;]+);base64,(.*)$/.exec(v); if (m) c.photo = { type: m[1], b64: m[2] }; } else if (/B|BASE64/i.test(p.params.ENCODING || '')) c.photo = { type: 'image/' + ((p.params.TYPE || 'jpeg').toLowerCase().replace('jpg', 'jpeg')), b64: v.replace(/\s+/g, '') }; break;
      case 'CATEGORIES': c.groups = P.unesc(v); break;
    }
  }
  for (const c of out) { if (!c.fn) c.fn = [c.n.prefix, c.n.given, c.n.middle, c.n.family, c.n.suffix].filter(Boolean).join(' ') || c.org || (c.emails[0] || {}).v || ''; if (!c.n.given && !c.n.family && c.fn) { const p = c.fn.split(' '); c.n = { given: p.slice(0, -1).join(' ') || p[0], family: p.length > 1 ? p[p.length - 1] : '' }; } }
  return out;
}

function writeVcf(list, ver = '3.0') {
  const L = [];
  const T = { celular: ver === '4.0' ? 'cell' : 'CELL', trabajo: ver === '4.0' ? 'work' : 'WORK', casa: ver === '4.0' ? 'home' : 'HOME', fax: 'FAX', otro: ver === '4.0' ? 'voice' : 'VOICE' };
  const tx = (name, val, params = '') => { if (val == null || val === '') return; if (ver === '2.1' && !/^[\x20-\x7e]*$/.test(val)) L.push(`${name}${params};CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:${P.qp(val)}`); else L.push(P.fold(`${name}${params}:${val}`)); };
  const e = ver === '2.1' ? s => String(s || '').replace(/;/g, '\\;') : P.escT;
  for (const c of list) {
    L.push('BEGIN:VCARD', 'VERSION:' + ver);
    const n = c.n || {}; tx('N', [n.family, n.given, n.middle, n.prefix, n.suffix].map(x => e(x || '')).join(';')); tx('FN', e(c.fn));
    if (c.nick) tx('NICKNAME', e(c.nick)); if (c.org) tx('ORG', e(c.org) + (c.dept ? ';' + e(c.dept) : '')); if (c.title) tx('TITLE', e(c.title));
    for (const m of c.emails) tx('EMAIL', m.v, ver === '2.1' ? ';INTERNET' + (m.type === 'trabajo' ? ';WORK' : m.type === 'casa' ? ';HOME' : '') : `;TYPE=${ver === '4.0' ? '' : 'INTERNET,'}${T[m.type] === 'VOICE' || T[m.type] === 'voice' ? (ver === '4.0' ? 'home' : 'HOME') : T[m.type]}`);
    for (const t of c.tels) tx('TEL', t.v, ver === '2.1' ? ';' + T[t.type] : `;TYPE=${T[t.type]}`);
    for (const a of c.adrs) tx('ADR', ['', '', a.street, a.city, a.region, a.postal, a.country].map(x => e(x || '')).join(';'), ver === '2.1' ? ';' + (a.type === 'trabajo' ? 'WORK' : 'HOME') : `;TYPE=${a.type === 'trabajo' ? T.trabajo : T.casa}`);
    for (const u of c.urls) tx('URL', u); if (c.bday) tx('BDAY', ver === '2.1' ? c.bday.replace(/-/g, '') : c.bday); if (c.note) tx('NOTE', e(c.note)); if (c.groups) tx('CATEGORIES', c.groups);
    if (c.photo) L.push(P.fold(ver === '4.0' ? `PHOTO:data:${c.photo.type};base64,${c.photo.b64}` : ver === '3.0' ? `PHOTO;ENCODING=b;TYPE=${c.photo.type.split('/')[1].toUpperCase()}:${c.photo.b64}` : `PHOTO;ENCODING=BASE64;TYPE=${c.photo.type.split('/')[1].toUpperCase()}:${c.photo.b64}`));
    L.push('END:VCARD');
  }
  return L.join('\r\n') + '\r\n';
}

// CSV/Excel → contactos (encabezados en inglés o español, de Google, Outlook, Apple o hechos a mano)
function fromTable(rows) {
  const out = [];
  for (const r of rows) {
    const c = { emails: [], tels: [], adrs: [], urls: [], n: {} };
    c.n.given = P.col(r, 'Given Name', 'First Name', 'Nombre', 'Nombres', 'Primer nombre'); c.n.family = P.col(r, 'Family Name', 'Last Name', 'Apellido', 'Apellidos'); c.n.middle = P.col(r, 'Additional Name', 'Middle Name', 'Segundo nombre');
    c.fn = P.col(r, 'Name', 'Display Name', 'Nombre completo', 'Nombre para mostrar') || [c.n.given, c.n.middle, c.n.family].filter(Boolean).join(' ');
    c.org = P.col(r, 'Organization 1 - Name', 'Organization Name', 'Company', 'Empresa', 'Organización', 'Compañía'); c.title = P.col(r, 'Organization 1 - Title', 'Organization Title', 'Job Title', 'Cargo', 'Puesto');
    for (const k of Object.keys(r)) {
      const nk = P.norm(k), v = String(r[k]).trim(); if (!v) continue;
      if (/(e ?mail|correo)/.test(nk) && !/type|label|tipo/.test(nk) && /@/.test(v)) v.split(/\s*:::\s*|;\s*/).forEach(x => /@/.test(x) && c.emails.push({ v: x, type: TYPEMAP(nk) }));
      else if (/(phone|telefono|tel|celular|movil|mobile)/.test(nk) && !/type|label|tipo/.test(nk) && /\d/.test(v)) v.split(/\s*:::\s*/).forEach(x => c.tels.push({ v: x, type: TYPEMAP(nk + ' ' + (r[k.replace(/value|valor/i, 'Label')] || r[k.replace(/value|valor/i, 'Type')] || '')) }));
      else if (/(web|url|sitio)/.test(nk) && !/type|label/.test(nk)) c.urls.push(v);
    }
    const street = P.col(r, 'Address 1 - Street', 'Home Street', 'Business Street', 'Dirección', 'Direccion'), city = P.col(r, 'Address 1 - City', 'Home City', 'Business City', 'Ciudad');
    if (street || city) c.adrs.push({ street, city, region: P.col(r, 'Address 1 - Region', 'Home State', 'Business State', 'Departamento', 'Estado', 'Provincia'), postal: P.col(r, 'Address 1 - Postal Code', 'Home Postal Code', 'Código postal'), country: P.col(r, 'Address 1 - Country', 'Home Country/Region', 'País', 'Pais'), type: /business/i.test(Object.keys(r).join()) && !P.col(r, 'Home Street') ? 'trabajo' : 'casa' });
    c.bday = P.col(r, 'Birthday', 'Cumpleaños', 'Fecha de nacimiento'); c.note = P.col(r, 'Notes', 'Notas', 'Nota');
    if (c.fn || c.emails.length || c.tels.length) out.push(c);
  }
  if (!out.length) throw new Error('Esta tabla no parece una lista de contactos: necesita columnas como «Nombre», «Correo» o «Teléfono».');
  return out;
}
function googleRows(list) {
  return list.map(c => { const r = { 'First Name': c.n.given || '', 'Middle Name': c.n.middle || '', 'Last Name': c.n.family || '', Nickname: c.nick || '', 'Organization Name': c.org || '', 'Organization Title': c.title || '', Birthday: c.bday || '', Notes: c.note || '', Labels: '* myContacts' };
    c.emails.slice(0, 3).forEach((m, i) => { r[`E-mail ${i + 1} - Label`] = { trabajo: 'Work', casa: 'Home' }[m.type] || 'Other'; r[`E-mail ${i + 1} - Value`] = m.v; });
    c.tels.slice(0, 4).forEach((t, i) => { r[`Phone ${i + 1} - Label`] = { celular: 'Mobile', trabajo: 'Work', casa: 'Home', fax: 'Work Fax' }[t.type] || 'Other'; r[`Phone ${i + 1} - Value`] = t.v; });
    c.adrs.slice(0, 2).forEach((a, i) => Object.assign(r, { [`Address ${i + 1} - Label`]: a.type === 'trabajo' ? 'Work' : 'Home', [`Address ${i + 1} - Street`]: a.street || '', [`Address ${i + 1} - City`]: a.city || '', [`Address ${i + 1} - Region`]: a.region || '', [`Address ${i + 1} - Postal Code`]: a.postal || '', [`Address ${i + 1} - Country`]: a.country || '' }));
    if (c.urls[0]) Object.assign(r, { 'Website 1 - Label': 'Website', 'Website 1 - Value': c.urls[0] }); return r; });
}
function outlookRows(list) {
  return list.map(c => { const w = c.adrs.find(a => a.type === 'trabajo') || {}, h = c.adrs.find(a => a.type !== 'trabajo') || {}; const tel = t => (c.tels.find(x => x.type === t) || {}).v || '';
    return { 'First Name': c.n.given || '', 'Middle Name': c.n.middle || '', 'Last Name': c.n.family || '', Title: c.n.prefix || '', Suffix: c.n.suffix || '', Company: c.org || '', Department: c.dept || '', 'Job Title': c.title || '',
      'Business Street': w.street || '', 'Business City': w.city || '', 'Business State': w.region || '', 'Business Postal Code': w.postal || '', 'Business Country/Region': w.country || '',
      'Home Street': h.street || '', 'Home City': h.city || '', 'Home State': h.region || '', 'Home Postal Code': h.postal || '', 'Home Country/Region': h.country || '',
      'Business Phone': tel('trabajo'), 'Home Phone': tel('casa'), 'Mobile Phone': tel('celular') || ((c.tels.find(x => x.type === 'otro') || {}).v || ''), 'Business Fax': tel('fax'),
      'E-mail Address': (c.emails[0] || {}).v || '', 'E-mail Display Name': c.fn || '', 'E-mail 2 Address': (c.emails[1] || {}).v || '', 'E-mail 3 Address': (c.emails[2] || {}).v || '', Notes: c.note || '', 'Web Page': c.urls[0] || '', Birthday: c.bday || '' }; });
}
function parseLdif(t) {
  const recs = t.replace(/\r\n?/g, '\n').replace(/\n /g, '').split(/\n\s*\n/); const out = [];
  for (const r of recs) { const c = { emails: [], tels: [], adrs: [], urls: [], n: {} }; let any = false; const adr = {};
    for (const l of r.split('\n')) { const m = /^([\w-]+)(::?)\s*(.*)$/.exec(l); if (!m) continue; const v = m[2] === '::' ? Buffer.from(m[3], 'base64').toString('utf8') : m[3]; const k = m[1].toLowerCase(); any = true;
      if (k === 'cn') c.fn = v; else if (k === 'givenname') c.n.given = v; else if (k === 'sn') c.n.family = v; else if (k === 'mail') c.emails.push({ v, type: 'otro' }); else if (k === 'mozillasecondemail') c.emails.push({ v, type: 'otro' });
      else if (k === 'telephonenumber') c.tels.push({ v, type: 'trabajo' }); else if (k === 'mobile') c.tels.push({ v, type: 'celular' }); else if (k === 'homephone') c.tels.push({ v, type: 'casa' }); else if (k === 'facsimiletelephonenumber') c.tels.push({ v, type: 'fax' });
      else if (k === 'o') c.org = v; else if (k === 'title') c.title = v; else if (k === 'street' || k === 'postaladdress') adr.street = v; else if (k === 'l') adr.city = v; else if (k === 'st') adr.region = v; else if (k === 'postalcode') adr.postal = v; else if (k === 'c') adr.country = v; else if (k === 'description') c.note = v; else if (/^(labeleduri|mozillaworkurl|mozillahomeurl)$/.test(k)) c.urls.push(v); }
    if (Object.keys(adr).length) c.adrs.push(Object.assign({ type: 'trabajo' }, adr)); if (any && (c.fn || c.emails.length)) { if (!c.fn) c.fn = [c.n.given, c.n.family].filter(Boolean).join(' '); out.push(c); } }
  return out;
}
function writeLdif(list) {
  const v = (k, x) => x ? (/^[\x20-\x7e]*$/.test(x) && !/^[ :<]/.test(x) ? `${k}: ${x}` : `${k}:: ${Buffer.from(x).toString('base64')}`) : null;
  return list.map(c => [v('dn', `cn=${c.fn || (c.emails[0] || {}).v},mail=${(c.emails[0] || {}).v || ''}`), 'objectclass: top', 'objectclass: person', 'objectclass: organizationalPerson', 'objectclass: inetOrgPerson', v('cn', c.fn), v('givenName', c.n.given), v('sn', c.n.family), ...c.emails.map(m => v('mail', m.v)),
    ...c.tels.map(t => v({ celular: 'mobile', casa: 'homePhone', fax: 'facsimileTelephoneNumber' }[t.type] || 'telephoneNumber', t.v)), v('o', c.org), v('title', c.title), ...(c.adrs[0] ? [v('street', c.adrs[0].street), v('l', c.adrs[0].city), v('st', c.adrs[0].region), v('postalCode', c.adrs[0].postal), v('c', c.adrs[0].country)] : []), v('description', c.note)].filter(Boolean).join('\n')).join('\n\n') + '\n';
}

async function readContacts(ctx) {
  if (ctx.fmt === 'vcf') return parseVcf(require('./docs').readText(ctx.src));
  if (ctx.fmt === 'ldif') return parseLdif(require('./docs').readText(ctx.src));
  return fromTable(P.readTable(ctx));
}
function directoryHtml(list, title) {
  const s = [...list].sort((a, b) => (a.n.family || a.fn || '').localeCompare(b.n.family || b.fn || '', 'es'));
  return `<h1>${H.esc(title)}</h1><table style="width:100%"><thead><tr><th>Nombre</th><th>Correo</th><th>Teléfono</th><th>Empresa</th></tr></thead><tbody>${s.map(c => `<tr><td>${c.photo ? `<img src="data:${c.photo.type};base64,${c.photo.b64}" style="width:26px;height:26px;border-radius:50%;object-fit:cover;vertical-align:middle;margin-right:6px">` : ''}<b>${H.esc(c.fn)}</b></td><td>${c.emails.map(m => H.esc(m.v)).join('<br>')}</td><td>${c.tels.map(t => H.esc(t.v) + ` <span style="color:#999">${t.type}</span>`).join('<br>')}</td><td>${H.esc([c.title, c.org].filter(Boolean).join(' · '))}</td></tr>`).join('')}</tbody></table>`;
}

const CON_IN = ['vcf', 'ldif'], TBL = ['csv', 'xlsx', 'xls', 'ods'];
const reg = (id, label, ext, group, from, fn, extra = {}) => register(Object.assign({ id, label, ext, group, needs: 'js', from, run: fn }, extra));
const mergeVcf = ver => async (ctxs, out) => { const all = []; for (const c of ctxs) { all.push(...await readContacts(c)); c.progress(1); } fs.writeFileSync(out, writeVcf(all, ver)); return [out]; };
reg('vcf-30', 'vCard 3.0 (VCF)', 'vcf', 'Contactos', f => f === 'vcf' || f === 'ldif' || TBL.includes(f), async ctx => { const o = ctx.out('vcf', ctx.fmt === 'vcf' ? ' (vCard 3.0)' : ''); fs.writeFileSync(o, writeVcf(await readContacts(ctx), '3.0')); return [o]; }, { hint: 'iPhone, Android, Google, Outlook', merge: true, want: 'contacts', runMerged: mergeVcf('3.0') });
reg('vcf-21', 'vCard 2.1 (VCF)', 'vcf', 'Contactos', f => f === 'vcf' || f === 'ldif' || TBL.includes(f), async ctx => { const o = ctx.out('vcf', ' (vCard 2.1)'); fs.writeFileSync(o, writeVcf(await readContacts(ctx), '2.1')); return [o]; }, { hint: 'Celulares viejos y Outlook clásico', merge: true, want: 'contacts', runMerged: mergeVcf('2.1') });
reg('vcf-40', 'vCard 4.0 (VCF)', 'vcf', 'Contactos', f => f === 'vcf' || f === 'ldif' || TBL.includes(f), async ctx => { const o = ctx.out('vcf', ' (vCard 4.0)'); fs.writeFileSync(o, writeVcf(await readContacts(ctx), '4.0')); return [o]; }, { merge: true, want: 'contacts', runMerged: mergeVcf('4.0') });
reg('vcf-split', 'Un VCF por contacto', 'vcf', 'Contactos', f => f === 'vcf', async ctx => { const l = await readContacts(ctx); const dir = ctx.outDir('contactos'); const used = new Set(); for (const c of l) { let n = (c.fn || 'contacto').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60); while (used.has(n.toLowerCase())) n += ' (2)'; used.add(n.toLowerCase()); fs.writeFileSync(path.join(dir, n + '.vcf'), writeVcf([c], '3.0')); } return [dir]; }, { folder: true });
reg('con-google', 'CSV para Google Contactos', 'csv', 'Contactos', f => CON_IN.includes(f), async ctx => { const XL = require('xlsx'); const o = ctx.out('csv', ' (Google)'); fs.writeFileSync(o, XL.utils.sheet_to_csv(XL.utils.json_to_sheet(googleRows(await readContacts(ctx))))); return [o]; });
reg('con-outlook', 'CSV para Outlook', 'csv', 'Contactos', f => CON_IN.includes(f), async ctx => { const XL = require('xlsx'); const o = ctx.out('csv', ' (Outlook)'); fs.writeFileSync(o, '﻿' + XL.utils.sheet_to_csv(XL.utils.json_to_sheet(outlookRows(await readContacts(ctx))))); return [o]; });
reg('con-ldif', 'LDIF (Thunderbird y directorios)', 'ldif', 'Contactos', f => f === 'vcf' || TBL.includes(f), async ctx => { const o = ctx.out('ldif'); fs.writeFileSync(o, writeLdif(await readContacts(ctx))); return [o]; }, { want: 'contacts' });
reg('con-xlsx', 'Excel (XLSX)', 'xlsx', 'Hoja de cálculo', f => CON_IN.includes(f), async ctx => { const l = await readContacts(ctx); const XL = require('xlsx'); const ws = XL.utils.json_to_sheet(l.map(c => ({ Nombre: c.fn, Nombres: c.n.given || '', Apellidos: c.n.family || '', Correo: c.emails.map(m => m.v).join('; '), Teléfono: c.tels.map(t => t.v).join('; '), Empresa: c.org || '', Cargo: c.title || '', Dirección: c.adrs.map(a => [a.street, a.city, a.region, a.country].filter(Boolean).join(', ')).join(' | '), Cumpleaños: c.bday || '', Notas: c.note || '' }))); ws['!cols'] = [{ wch: 28 }, { wch: 16 }, { wch: 16 }, { wch: 32 }, { wch: 22 }, { wch: 24 }, { wch: 20 }, { wch: 40 }, { wch: 11 }, { wch: 40 }]; const wb = XL.utils.book_new(); XL.utils.book_append_sheet(wb, ws, 'Contactos'); const o = ctx.out('xlsx'); XL.writeFile(wb, o); return [o]; });
reg('con-json', 'JSON', 'json', 'Datos', f => CON_IN.includes(f), async ctx => { const o = ctx.out('json'); fs.writeFileSync(o, JSON.stringify((await readContacts(ctx)).map(c => ({ ...c, photo: c.photo ? '(foto incluida)' : undefined })), null, 2)); return [o]; });
for (const [to, label] of [['pdf', 'Directorio en PDF'], ['html', 'Directorio (HTML)']]) reg('con-' + to, label, to, to === 'pdf' ? 'PDF' : 'Documento', f => CON_IN.includes(f), async ctx => [await require('./docs').writeFromHtml(ctx, to, { html: directoryHtml(await readContacts(ctx), ctx.baseName), title: ctx.baseName })], { opts: to === 'pdf' ? 'page' : null });

module.exports = { parseVcf, writeVcf, readContacts };
