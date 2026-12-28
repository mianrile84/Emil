'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Calendario: iCalendar (ICS), vCalendar 1.0 (VCS), CSV de Google y de Outlook, Excel, JSON y agenda imprimible.
const fs = require('fs'), path = require('path');
const { register } = require('./registry');
const P = require('./pim');
const H = require('./html');

// fecha de calendario sin perder si es «todo el día», UTC o con zona
function parseDT(v, params = {}) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/.exec(v || ''); if (!m) return null;
  return { y: +m[1], mo: +m[2], d: +m[3], h: m[4] != null ? +m[4] : null, mi: m[5] != null ? +m[5] : 0, s: m[6] != null ? +m[6] : 0, utc: !!m[7], tz: params.TZID || '', allDay: m[4] == null || params.VALUE === 'DATE' };
}
const pad = n => String(n).padStart(2, '0');
function asDate(t) { if (!t) return null; return t.utc ? new Date(Date.UTC(t.y, t.mo - 1, t.d, t.h || 0, t.mi, t.s)) : new Date(t.y, t.mo - 1, t.d, t.h || 0, t.mi, t.s); }
function local(t) { if (!t) return null; if (!t.utc) return t; const d = asDate(t); return { y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), mi: d.getMinutes(), s: d.getSeconds(), utc: false, tz: '', allDay: t.allDay }; }
const icsDT = t => t.allDay ? `${t.y}${pad(t.mo)}${pad(t.d)}` : `${t.y}${pad(t.mo)}${pad(t.d)}T${pad(t.h)}${pad(t.mi)}${pad(t.s)}${t.utc ? 'Z' : ''}`;

function parseIcs(text) {
  const lines = P.unfoldQP(P.unfold(text)); const cal = { name: '', events: [], tz: [], method: '' };
  let cur = null, stack = [], tzBuf = null;
  for (const l of lines) {
    if (!l.trim()) continue;
    if (tzBuf) { tzBuf.push(l); if (/^END:VTIMEZONE/i.test(l)) { cal.tz.push(tzBuf.join('\r\n')); tzBuf = null; } continue; }
    if (/^BEGIN:VTIMEZONE/i.test(l)) { tzBuf = [l]; continue; }
    const p = P.prop(l);
    if (p.name === 'BEGIN') { stack.push(p.value.toUpperCase()); if (/^(VEVENT|VTODO|VJOURNAL)$/i.test(p.value)) cur = { kind: p.value.toUpperCase(), attendees: [], categories: [], alarm: null, extra: [] }; continue; }
    if (p.name === 'END') { const k = stack.pop(); if (cur && k === cur.kind) { cal.events.push(cur); cur = null; } continue; }
    const top = stack[stack.length - 1];
    if (!cur) { if (p.name === 'X-WR-CALNAME') cal.name = P.unesc(P.decodeVal(p)); if (p.name === 'METHOD') cal.method = p.value; continue; }
    if (top === 'VALARM') { if (p.name === 'TRIGGER') { const m = /-?P(?:(\d+)W)?(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/.exec(p.value); if (m) cur.alarm = (+m[1] || 0) * 10080 + (+m[2] || 0) * 1440 + (+m[3] || 0) * 60 + (+m[4] || 0); } continue; }
    const v = P.unesc(P.decodeVal(p));
    switch (p.name) {
      case 'UID': cur.uid = p.value; break; case 'SUMMARY': cur.summary = v; break; case 'DESCRIPTION': cur.description = v; break; case 'LOCATION': cur.location = v; break;
      case 'DTSTART': cur.start = parseDT(p.value, p.params); break; case 'DTEND': case 'DUE': cur.end = parseDT(p.value, p.params); break;
      case 'DURATION': cur.duration = p.value; break; case 'RRULE': cur.rrule = p.value; break; case 'STATUS': cur.status = p.value; break; case 'URL': cur.url = p.value; break;
      case 'ORGANIZER': cur.organizer = { name: p.params.CN || '', email: p.value.replace(/^mailto:/i, '') }; break;
      case 'ATTENDEE': cur.attendees.push({ name: p.params.CN || '', email: p.value.replace(/^mailto:/i, ''), role: p.params.ROLE || '' }); break;
      case 'CATEGORIES': cur.categories.push(...v.split(',').map(s => s.trim()).filter(Boolean)); break;
      case 'CLASS': cur.private = /PRIVATE|CONFIDENTIAL/i.test(p.value); break; case 'PRIORITY': cur.priority = +p.value; break;
      case 'TRANSP': cur.busy = !/TRANSPARENT/i.test(p.value); break;
      case 'AALARM': case 'DALARM': cur.alarm = cur.alarm || 15; break;
      default: if (/^(X-|EXDATE|RDATE|RECURRENCE-ID|SEQUENCE|DTSTAMP|CREATED|LAST-MODIFIED)/.test(p.name)) cur.extra.push(l);
    }
  }
  for (const e of cal.events) {
    if (!e.end && e.start && e.duration) { const m = /P(?:(\d+)W)?(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/.exec(e.duration); const add = ((+m[1] || 0) * 10080 + (+m[2] || 0) * 1440 + (+m[3] || 0) * 60 + (+m[4] || 0)) * 60000; const d = new Date(asDate(e.start).getTime() + add); e.end = e.start.utc ? { ...e.start, y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes() } : { ...e.start, y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), mi: d.getMinutes() }; }
    if (e.start && e.start.h === null) e.start.allDay = true; if (e.end && e.end.h === null) e.end.allDay = true;
  }
  return cal;
}

function writeIcs(cal) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//the empire//Emil//ES', 'CALSCALE:GREGORIAN'];
  if (cal.name) L.push('X-WR-CALNAME:' + P.escT(cal.name));
  L.push(...cal.tz.flatMap(t => t.split(/\r\n/)));
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  for (const e of cal.events) {
    const k = e.kind || 'VEVENT';
    L.push('BEGIN:' + k, 'UID:' + (e.uid || require('crypto').randomUUID() + '@emil'), 'DTSTAMP:' + stamp);
    const dt = (n, t) => t && L.push(`${n}${t.allDay ? ';VALUE=DATE' : t.tz && !t.utc ? ';TZID=' + t.tz : ''}:${icsDT(t)}`);
    dt('DTSTART', e.start); dt(k === 'VTODO' ? 'DUE' : 'DTEND', e.end);
    if (e.summary) L.push('SUMMARY:' + P.escT(e.summary)); if (e.location) L.push('LOCATION:' + P.escT(e.location)); if (e.description) L.push('DESCRIPTION:' + P.escT(e.description));
    if (e.rrule) L.push('RRULE:' + e.rrule); if (e.status) L.push('STATUS:' + e.status); if (e.url) L.push('URL:' + e.url);
    if (e.organizer) L.push(`ORGANIZER${e.organizer.name ? ';CN="' + e.organizer.name.replace(/"/g, '') + '"' : ''}:mailto:${e.organizer.email}`);
    for (const a of e.attendees || []) if (a.email) L.push(`ATTENDEE${a.name ? ';CN="' + a.name.replace(/"/g, '') + '"' : ''}${a.role ? ';ROLE=' + a.role : ''}:mailto:${a.email}`);
    if ((e.categories || []).length) L.push('CATEGORIES:' + e.categories.map(P.escT).join(','));
    if (e.private) L.push('CLASS:PRIVATE'); if (e.priority) L.push('PRIORITY:' + e.priority); if (e.busy === false) L.push('TRANSP:TRANSPARENT');
    for (const x of e.extra || []) if (!/^(DTSTAMP)/.test(x)) L.push(x);
    if (e.alarm != null) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + P.escT(e.summary || 'Recordatorio'), `TRIGGER:-PT${e.alarm}M`, 'END:VALARM');
    L.push('END:' + k);
  }
  L.push('END:VCALENDAR');
  return L.map(P.fold).join('\r\n') + '\r\n';
}
function writeVcs(cal) {
  // vCalendar 1.0: sin zonas horarias (se pasa a UTC) y con texto en quoted-printable si lleva tildes
  const L = ['BEGIN:VCALENDAR', 'VERSION:1.0', 'PRODID:-//the empire//Emil//ES'];
  const t = (s) => /^[\x20-\x7e]*$/.test(s) ? ':' + s.replace(/\n/g, '\\n') : ';CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:' + P.qp(s.replace(/\r?\n/g, '\r\n'));
  const dt = x => { if (x.allDay) return `${x.y}${pad(x.mo)}${pad(x.d)}T000000`; const d = asDate(x); return d.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''); };
  for (const e of cal.events) {
    L.push(e.kind === 'VTODO' ? 'BEGIN:VTODO' : 'BEGIN:VEVENT');
    if (e.start) L.push('DTSTART:' + dt(e.start)); if (e.end) L.push((e.kind === 'VTODO' ? 'DUE:' : 'DTEND:') + dt(e.end));
    if (e.summary) L.push('SUMMARY' + t(e.summary)); if (e.location) L.push('LOCATION' + t(e.location)); if (e.description) L.push('DESCRIPTION' + t(e.description));
    if (e.private) L.push('CLASS:PRIVATE'); if ((e.categories || []).length) L.push('CATEGORIES:' + e.categories.join(';'));
    if (e.alarm != null && e.start) { const d = new Date(asDate(e.start).getTime() - e.alarm * 60000); L.push('AALARM:' + d.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')); }
    L.push(e.kind === 'VTODO' ? 'END:VTODO' : 'END:VEVENT');
  }
  L.push('END:VCALENDAR'); return L.join('\r\n') + '\r\n';
}

// CSV de Google Calendar y de Outlook (los dos importan con estos encabezados)
const us = t => `${pad(t.mo)}/${pad(t.d)}/${t.y}`, ampm = t => { const h = t.h || 0; return `${((h + 11) % 12) + 1}:${pad(t.mi)} ${h < 12 ? 'AM' : 'PM'}`; };
function rowsFor(cal, kind) {
  return cal.events.filter(e => e.start).map(e => {
    const s = local(e.start), en = local(e.end || e.start); const all = !!s.allDay;
    // en ICS el fin de un evento de día completo es el día siguiente; en CSV es el mismo día
    let endD = en; if (all && e.end) { const d = new Date(en.y, en.mo - 1, en.d - 1); endD = { y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate(), h: 0, mi: 0 }; }
    const base = { Subject: e.summary || '', 'Start Date': us(s), 'Start Time': all ? '' : ampm(s), 'End Date': us(endD), 'End Time': all ? '' : ampm(en), 'All Day Event': all ? 'True' : 'False', Description: e.description || '', Location: e.location || '', Private: e.private ? 'True' : 'False' };
    if (kind === 'google') return base;
    return Object.assign(base, { 'Reminder on/off': e.alarm != null ? 'True' : 'False', 'Reminder Date': '', 'Reminder Time': '', 'Meeting Organizer': e.organizer ? e.organizer.email : '', 'Required Attendees': (e.attendees || []).map(a => a.email).join(';'), Categories: (e.categories || []).join(';'), 'Show time as': e.busy === false ? '0' : '2' });
  });
}
function fromTable(rows) {
  const cal = { name: '', events: [], tz: [] };
  const date = (d, t) => {
    if (!d) return null; let y, mo, dd; let m;
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(d))) [y, mo, dd] = [+m[1], +m[2], +m[3]];
    else if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/.exec(d))) { const a = +m[1], b = +m[2]; y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; [mo, dd] = a > 12 ? [b, a] : [a, b]; }
    else { const x = new Date(d); if (isNaN(x)) return null; [y, mo, dd] = [x.getFullYear(), x.getMonth() + 1, x.getDate()]; }
    let h = null, mi = 0; const tm = /(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]\.?\s*m\.?)?/i.exec(t || (/\d:\d\d/.test(d) ? d.split(/[ T]/).slice(1).join(' ') : '')); if (tm) { h = +tm[1] % 12 + (tm[3] && /p/i.test(tm[3]) ? 12 : 0); if (!tm[3]) h = +tm[1]; mi = +tm[2]; }
    return { y, mo, d: dd, h, mi, s: 0, utc: false, tz: '', allDay: h === null };
  };
  for (const r of rows) {
    const subj = P.col(r, 'Subject', 'Asunto', 'Title', 'Título', 'Evento', 'Summary'); const sd = P.col(r, 'Start Date', 'Fecha de comienzo', 'Fecha de inicio', 'Inicio', 'Start', 'Fecha');
    if (!subj && !sd) continue;
    const all = /true|si|sí|yes|verdadero/i.test(P.col(r, 'All Day Event', 'Todo el día', 'Evento de todo el día'));
    const s = date(sd, P.col(r, 'Start Time', 'Hora de comienzo', 'Hora de inicio', 'Comienzo')); if (!s) continue; if (all) { s.allDay = true; s.h = null; }
    let e = date(P.col(r, 'End Date', 'Fecha de finalización', 'Fecha de fin', 'Fin', 'End') || sd, P.col(r, 'End Time', 'Hora de finalización', 'Hora de fin', 'Finalización'));
    if (e && e.allDay) { const d = new Date(e.y, e.mo - 1, e.d + 1); e = { ...e, y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate() }; }
    cal.events.push({ kind: 'VEVENT', summary: subj, start: s, end: e, description: P.col(r, 'Description', 'Descripción', 'Notas'), location: P.col(r, 'Location', 'Ubicación', 'Lugar'), private: /true|si|sí/i.test(P.col(r, 'Private', 'Privado')), attendees: [], categories: P.col(r, 'Categories', 'Categorías').split(/[;,]/).map(x => x.trim()).filter(Boolean) });
  }
  if (!cal.events.length) throw new Error('Esta tabla no parece un calendario: necesita columnas como «Asunto» y «Fecha de inicio».');
  return cal;
}
async function readCal(ctx) {
  if (ctx.fmt === 'ics' || ctx.fmt === 'vcs') return parseIcs(require('./docs').readText(ctx.src));
  return fromTable(P.readTable(ctx));
}
const fmtT = t => { if (!t) return ''; const l = local(t); return `${l.y}-${pad(l.mo)}-${pad(l.d)}${l.allDay ? '' : ` ${pad(l.h)}:${pad(l.mi)}`}`; };
function agendaHtml(cal, title) {
  const ev = cal.events.filter(e => e.start).sort((a, b) => asDate(local(a.start)) - asDate(local(b.start)));
  let last = '', h = `<h1>${H.esc(cal.name || title)}</h1>`;
  for (const e of ev) {
    const s = local(e.start); const day = asDate(s).toLocaleDateString('es-CO', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    if (day !== last) { h += `<h3 style="border-bottom:1px solid #ddd;padding-bottom:3px">${H.esc(day)}</h3>`; last = day; }
    const hora = s.allDay ? 'Todo el día' : `${pad(s.h)}:${pad(s.mi)}${e.end && !e.end.allDay ? '–' + pad(local(e.end).h) + ':' + pad(local(e.end).mi) : ''}`;
    h += `<p><b style="display:inline-block;min-width:7.5em;color:#8a5a12">${hora}</b> <b>${H.esc(e.summary || '(sin título)')}</b>${e.location ? ` · <span style="color:#666">${H.esc(e.location)}</span>` : ''}${e.rrule ? ' <span style="color:#999">↻ se repite</span>' : ''}${e.description ? `<br><span style="color:#555;font-size:.92em;margin-left:7.5em;display:inline-block">${H.esc(e.description).replace(/\n/g, '<br>')}</span>` : ''}</p>`;
  }
  return h;
}

const CAL_IN = ['ics', 'vcs'], TABLE_IN = ['csv', 'xlsx', 'xls', 'ods'];
const reg = (id, label, ext, group, from, fn, extra = {}) => register(Object.assign({ id, label, ext, group, needs: 'js', from, run: fn }, extra));
reg('cal-ics', 'iCalendar (ICS)', 'ics', 'Calendario', f => f === 'vcs' || TABLE_IN.includes(f), async ctx => { const o = ctx.out('ics'); fs.writeFileSync(o, writeIcs(await readCal(ctx))); return [o]; }, { hint: 'Google, Outlook, Apple: todos lo abren', merge: true, want: 'cal',
  async runMerged(ctxs, out) { const all = { name: '', events: [], tz: [] }; for (const c of ctxs) { const k = await readCal(c); all.events.push(...k.events); for (const t of k.tz) if (!all.tz.includes(t)) all.tz.push(t); c.progress(1); } fs.writeFileSync(out, writeIcs(all)); return [out]; } });
reg('cal-ics-merge', 'Unir en un solo calendario (ICS)', 'ics', 'Calendario', f => f === 'ics', async ctx => { const o = ctx.out('ics'); fs.writeFileSync(o, writeIcs(await readCal(ctx))); return [o]; }, { merge: true, mergeOnly: true,
  async runMerged(ctxs, out) { const all = { name: '', events: [], tz: [] }; for (const c of ctxs) { const k = await readCal(c); all.events.push(...k.events); for (const t of k.tz) if (!all.tz.includes(t)) all.tz.push(t); c.progress(1); } fs.writeFileSync(out, writeIcs(all)); return [out]; } });
reg('cal-split', 'Un ICS por evento', 'ics', 'Calendario', f => f === 'ics', async ctx => { const k = await readCal(ctx); const dir = ctx.outDir('eventos'); k.events.forEach((e, i) => fs.writeFileSync(path.join(dir, `${String(i + 1).padStart(3, '0')} ${(e.summary || 'evento').replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 60)}.ics`), writeIcs({ name: '', tz: k.tz, events: [e] }))); return [dir]; }, { folder: true });
reg('cal-vcs', 'vCalendar 1.0 (VCS)', 'vcs', 'Calendario', f => f === 'ics' || TABLE_IN.includes(f), async ctx => { const o = ctx.out('vcs'); fs.writeFileSync(o, writeVcs(await readCal(ctx))); return [o]; }, { hint: 'Celulares y Outlook antiguos', want: 'cal' });
reg('cal-google', 'CSV para Google Calendar', 'csv', 'Calendario', f => CAL_IN.includes(f), async ctx => { const XL = require('xlsx'); const o = ctx.out('csv', ' (Google)'); fs.writeFileSync(o, XL.utils.sheet_to_csv(XL.utils.json_to_sheet(rowsFor(await readCal(ctx), 'google')))); return [o]; });
reg('cal-outlook', 'CSV para Outlook', 'csv', 'Calendario', f => CAL_IN.includes(f), async ctx => { const XL = require('xlsx'); const o = ctx.out('csv', ' (Outlook)'); fs.writeFileSync(o, '\ufeff' + XL.utils.sheet_to_csv(XL.utils.json_to_sheet(rowsFor(await readCal(ctx), 'outlook')))); return [o]; });
reg('cal-xlsx', 'Excel (XLSX)', 'xlsx', 'Hoja de cálculo', f => CAL_IN.includes(f), async ctx => { const k = await readCal(ctx); const XL = require('xlsx'); const ws = XL.utils.json_to_sheet(k.events.map(e => ({ Evento: e.summary || '', Inicio: fmtT(e.start), Fin: fmtT(e.end), 'Todo el día': e.start && e.start.allDay ? 'Sí' : 'No', Lugar: e.location || '', Descripción: e.description || '', Organizador: e.organizer ? e.organizer.email : '', Invitados: (e.attendees || []).map(a => a.email).join('; '), 'Se repite': e.rrule ? 'Sí' : '' }))); ws['!cols'] = [{ wch: 40 }, { wch: 17 }, { wch: 17 }, { wch: 10 }, { wch: 30 }, { wch: 50 }, { wch: 28 }, { wch: 40 }, { wch: 9 }]; const wb = XL.utils.book_new(); XL.utils.book_append_sheet(wb, ws, 'Calendario'); const o = ctx.out('xlsx'); XL.writeFile(wb, o); return [o]; });
reg('cal-json', 'JSON', 'json', 'Datos', f => CAL_IN.includes(f), async ctx => { const k = await readCal(ctx); const o = ctx.out('json'); fs.writeFileSync(o, JSON.stringify({ calendario: k.name, eventos: k.events.map(e => ({ titulo: e.summary, inicio: fmtT(e.start), fin: fmtT(e.end), todoElDia: !!(e.start && e.start.allDay), lugar: e.location, descripcion: e.description, organizador: e.organizer, invitados: e.attendees, repeticion: e.rrule, categorias: e.categories })) }, null, 2)); return [o]; });
for (const [to, label] of [['pdf', 'Agenda en PDF'], ['html', 'Agenda (HTML)'], ['md', 'Agenda en Markdown'], ['txt', 'Agenda en texto']]) reg('cal-' + to, label, to, to === 'pdf' ? 'PDF' : 'Documento', f => CAL_IN.includes(f), async ctx => { const k = await readCal(ctx); return [await require('./docs').writeFromHtml(ctx, to, { html: agendaHtml(k, ctx.baseName), title: k.name || ctx.baseName })]; }, { opts: to === 'pdf' ? 'page' : null, hint: to === 'pdf' ? 'Para imprimir la semana o el mes' : '' });

module.exports = { parseIcs, writeIcs, writeVcs, readCal };
