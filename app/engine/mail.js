'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Correo: EML (estándar), MSG (Outlook), MBOX (buzones de Thunderbird, Gmail Takeout, Apple) y EMLX (Apple Mail).
const fs = require('fs'), path = require('path');
const { register } = require('./registry');
const H = require('./html');

// ---------- lectura a un mensaje común ----------
async function parseEml(buf) {
  const PostalMime = require('postal-mime').default;
  const m = await PostalMime.parse(buf, { attachmentEncoding: 'arraybuffer' });
  const ad = a => a ? (a.group ? a.group.map(ad).flat() : [{ name: a.name || '', address: a.address || '' }]) : [];
  return {
    subject: m.subject || '', from: ad(m.from)[0] || { name: '', address: '' }, to: (m.to || []).flatMap(ad), cc: (m.cc || []).flatMap(ad), bcc: (m.bcc || []).flatMap(ad),
    date: m.date ? new Date(m.date) : null, html: m.html || '', text: m.text || '', messageId: m.messageId || '',
    headers: (m.headers || []).map(h => `${h.key}: ${h.value}`).join('\r\n'),
    attachments: (m.attachments || []).map((a, i) => ({ filename: a.filename || ((a.mimeType || '').startsWith('image/') ? `imagen${i + 1}.${(a.mimeType.split('/')[1] || 'png').replace('jpeg', 'jpg').replace(/\W.*$/, '')}` : `adjunto${i + 1}`), mimeType: a.mimeType || 'application/octet-stream', content: Buffer.from(a.content), cid: (a.contentId || '').replace(/^<|>$/g, ''), inline: a.disposition === 'inline' || !!a.related })),
  };
}
function parseMsg(buf) {
  const MsgReader = require('@kenjiuno/msgreader').default;
  const r = new MsgReader(buf); const d = r.getFileData();
  if (d.error) throw new Error('Este MSG está dañado o no es de Outlook.');
  const rec = t => (d.recipients || []).filter(x => (x.recipType || 'to') === t).map(x => ({ name: x.name || '', address: x.smtpAddress || x.email || '' }));
  let html = d.bodyHtml || (d.html ? Buffer.from(d.html).toString('utf8') : '');
  const atts = (d.attachments || []).map(a => { try { const g = r.getAttachment(a); return { filename: g.fileName || a.fileName || 'adjunto', mimeType: a.attachMimeTag || 'application/octet-stream', content: Buffer.from(g.content), cid: a.pidContentId || '', inline: !!a.pidContentId && /cid:/.test(html) }; } catch { return null; } }).filter(Boolean);
  const dt = d.messageDeliveryTime || d.clientSubmitTime || d.creationTime;
  return {
    subject: d.subject || '', from: { name: d.senderName || '', address: d.senderSmtpAddress || d.senderEmail || '' }, to: rec('to'), cc: rec('cc'), bcc: rec('bcc'),
    date: dt ? new Date(dt) : null, html, text: d.body || '', messageId: d.messageId || d.internetMessageId || '', headers: d.headers || '', attachments: atts, kind: d.messageClass || 'IPM.Note',
  };
}
function splitMbox(buf) {
  const t = buf.toString('latin1'); const out = [];
  const re = /(?:^|\n)From [^\n]*\n/g; let m, last = null;
  while ((m = re.exec(t))) { if (last !== null) out.push(t.slice(last, m.index)); last = m.index + m[0].length; }
  if (last !== null) out.push(t.slice(last)); else out.push(t);
  return out.filter(s => s.trim()).map(s => Buffer.from(s.replace(/\n>(>*From )/g, '\n$1'), 'latin1'));
}
function emlxToEml(buf) { const t = buf.toString('latin1'); const nl = t.indexOf('\n'); const n = parseInt(t.slice(0, nl), 10); return Buffer.from(t.slice(nl + 1, nl + 1 + (n || t.length)), 'latin1'); }

async function messages(ctx) {
  const b = fs.readFileSync(ctx.src);
  if (ctx.fmt === 'eml') return [await parseEml(b)];
  if (ctx.fmt === 'emlx') return [await parseEml(emlxToEml(b))];
  if (ctx.fmt === 'msg') return [parseMsg(b)];
  if (ctx.fmt === 'mbox') { const parts = splitMbox(b); const out = []; for (const p of parts) { try { out.push(await parseEml(p)); } catch { } } return out; }
  throw new Error('No es un correo');
}

// ---------- escritura EML (MIME) ----------
const enc = s => /^[\x20-\x7e]*$/.test(s) ? s : '=?UTF-8?B?' + Buffer.from(s, 'utf8').toString('base64') + '?=';
const addr = a => a.address ? (a.name && a.name !== a.address ? `${enc(a.name.replace(/"/g, ''))} <${a.address}>` : a.address) : enc(a.name || '');
const b64 = b => b.toString('base64').replace(/.{76}/g, '$&\r\n');
function rfcDate(d) { return (d || new Date()).toUTCString().replace('GMT', '+0000'); }
function toEml(m) {
  const B = () => '----=_Emil_' + Math.random().toString(36).slice(2, 12);
  const html = m.html || `<pre>${H.esc(m.text)}</pre>`, text = m.text || H.toText(html);
  const inline = m.attachments.filter(a => a.inline && a.cid), files = m.attachments.filter(a => !(a.inline && a.cid));
  const att = a => `Content-Type: ${a.mimeType}; name="${enc(a.filename)}"\r\nContent-Transfer-Encoding: base64\r\n${a.cid ? `Content-ID: <${a.cid}>\r\n` : ''}Content-Disposition: ${a.inline && a.cid ? 'inline' : 'attachment'}; filename="${enc(a.filename)}"\r\n\r\n${b64(a.content)}\r\n`;
  const ba = B(); let body = `Content-Type: multipart/alternative; boundary="${ba}"\r\n\r\n--${ba}\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(Buffer.from(text))}\r\n--${ba}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(Buffer.from(html))}\r\n--${ba}--\r\n`;
  if (inline.length) { const br = B(); body = `Content-Type: multipart/related; boundary="${br}"\r\n\r\n--${br}\r\n${body}${inline.map(a => `--${br}\r\n${att(a)}`).join('')}--${br}--\r\n`; }
  if (files.length) { const bm = B(); body = `Content-Type: multipart/mixed; boundary="${bm}"\r\n\r\n--${bm}\r\n${body}${files.map(a => `--${bm}\r\n${att(a)}`).join('')}--${bm}--\r\n`; }
  const hd = [`From: ${addr(m.from)}`, m.to.length && `To: ${m.to.map(addr).join(', ')}`, m.cc.length && `Cc: ${m.cc.map(addr).join(', ')}`, m.bcc.length && `Bcc: ${m.bcc.map(addr).join(', ')}`, `Subject: ${enc(m.subject)}`, `Date: ${rfcDate(m.date)}`, `Message-ID: ${m.messageId ? (m.messageId.startsWith('<') ? m.messageId : `<${m.messageId}>`) : `<${Date.now()}.${Math.random().toString(36).slice(2)}@emil.local>`}`, 'MIME-Version: 1.0', 'X-Mailer: Emil (the empire)'].filter(Boolean).join('\r\n');
  return Buffer.from(hd + '\r\n' + body, 'utf8');
}

// ---------- escritura MSG (Outlook) sin Outlook ----------
function toMsg(m) {
  const CFB = require('cfb'); const cfb = CFB.utils.cfb_new();
  const PT = { LONG: 0x0003, BOOL: 0x000b, TIME: 0x0040, STR: 0x001f, BIN: 0x0102 };
  const ft = d => { const t = BigInt((d || new Date()).getTime()) * 10000n + 116444736000000000n; const b = Buffer.alloc(8); b.writeBigUInt64LE(t); return b; };
  function propsStream(prefix, header, props) {
    const recs = [header];
    for (const [id, type, val] of props) {
      if (val == null || val === '') continue;
      const e = Buffer.alloc(16); e.writeUInt16LE(type, 0); e.writeUInt16LE(id, 2); e.writeUInt32LE(6, 4);
      if (type === PT.STR || type === PT.BIN) {
        const data = type === PT.STR ? Buffer.from(String(val), 'utf16le') : Buffer.from(val);
        e.writeUInt32LE(data.length + (type === PT.STR ? 2 : 0), 8);
        CFB.utils.cfb_add(cfb, `${prefix}/__substg1.0_${id.toString(16).toUpperCase().padStart(4, '0')}${type.toString(16).toUpperCase().padStart(4, '0')}`, data);
      } else if (type === PT.TIME) val.copy(e, 8);
      else if (type === PT.BOOL) e.writeUInt32LE(val ? 1 : 0, 8);
      else e.writeInt32LE(val | 0, 8);
      recs.push(e);
    }
    CFB.utils.cfb_add(cfb, `${prefix}/__properties_version1.0`, Buffer.concat(recs));
  }
  const recips = [...m.to.map(a => [1, a]), ...m.cc.map(a => [2, a]), ...m.bcc.map(a => [3, a])];
  const atts = m.attachments;
  const html = m.html || `<html><body><pre>${H.esc(m.text)}</pre></body></html>`;
  const head = Buffer.alloc(32); head.writeUInt32LE(recips.length, 8); head.writeUInt32LE(atts.length, 12); head.writeUInt32LE(recips.length, 16); head.writeUInt32LE(atts.length, 20);
  const disp = arr => arr.map(a => a.name || a.address).join('; ');
  propsStream('', head, [
    [0x001a, PT.STR, m.kind && m.kind.startsWith('IPM.Note') ? m.kind : 'IPM.Note'], [0x0037, PT.STR, m.subject], [0x0e1d, PT.STR, m.subject],
    [0x1000, PT.STR, m.text || H.toText(html)], [0x1013, PT.BIN, Buffer.from(html, 'utf8')], [0x3fde, PT.LONG, 65001], [0x3ffd, PT.LONG, 65001],
    [0x0c1a, PT.STR, m.from.name || m.from.address], [0x0c1f, PT.STR, m.from.address], [0x0c1e, PT.STR, 'SMTP'], [0x5d01, PT.STR, m.from.address],
    [0x0042, PT.STR, m.from.name || m.from.address], [0x0065, PT.STR, m.from.address], [0x0064, PT.STR, 'SMTP'], [0x5d02, PT.STR, m.from.address],
    [0x0e04, PT.STR, disp(m.to)], [0x0e03, PT.STR, disp(m.cc)], [0x0e02, PT.STR, disp(m.bcc)],
    [0x0039, PT.TIME, ft(m.date)], [0x0e06, PT.TIME, ft(m.date)], [0x3007, PT.TIME, ft(m.date)], [0x3008, PT.TIME, ft(new Date())],
    [0x0e07, PT.LONG, 1], [0x1035, PT.STR, m.messageId ? (m.messageId.startsWith('<') ? m.messageId : `<${m.messageId}>`) : ''], [0x007d, PT.STR, m.headers || ''],
    [0x0e1b, PT.BOOL, atts.some(a => !a.inline)], [0x340d, PT.LONG, 0x00040000], [0x0017, PT.LONG, 1], [0x0036, PT.LONG, 0], [0x0e08, PT.LONG, html.length],
  ]);
  recips.forEach(([type, a], i) => {
    const p = `/__recip_version1.0_#${i.toString(16).toUpperCase().padStart(8, '0')}`;
    propsStream(p, Buffer.alloc(8), [[0x0c15, PT.LONG, type], [0x3001, PT.STR, a.name || a.address], [0x3003, PT.STR, a.address], [0x3002, PT.STR, 'SMTP'], [0x39fe, PT.STR, a.address], [0x5ff6, PT.STR, a.name || a.address], [0x3000, PT.LONG, i], [0x0ffe, PT.LONG, 6], [0x3900, PT.LONG, 0]]);
  });
  atts.forEach((a, i) => {
    const p = `/__attach_version1.0_#${i.toString(16).toUpperCase().padStart(8, '0')}`;
    const ext = (/\.[^.]+$/.exec(a.filename) || [''])[0];
    propsStream(p, Buffer.alloc(8), [[0x0e21, PT.LONG, i], [0x3705, PT.LONG, 1], [0x3704, PT.STR, a.filename.slice(0, 64)], [0x3707, PT.STR, a.filename], [0x3001, PT.STR, a.filename], [0x3703, PT.STR, ext],
      [0x3701, PT.BIN, a.content], [0x370e, PT.STR, a.mimeType], [0x3712, PT.STR, a.cid || ''], [0x370b, PT.LONG, -1], [0x0ffe, PT.LONG, 7], [0x0e20, PT.LONG, a.content.length], [0x3714, PT.LONG, a.inline && a.cid ? 4 : 0]]);
  });
  // tabla de nombres (obligatoria aunque vaya vacía)
  for (const s of ['00020102', '00030102', '00040102']) CFB.utils.cfb_add(cfb, `/__nameid_version1.0/__substg1.0_${s}`, Buffer.alloc(0));
  try { CFB.utils.cfb_del(cfb, '/\u0001Sh33tJ5'); } catch { }
  cfb.FileIndex[0].clsid = Buffer.from('0B0D020000000000C000000000000046', 'hex');
  return Buffer.from(CFB.write(cfb, { type: 'buffer', fileType: 'cfb' }));
}

// ---------- vista HTML de un mensaje (para PDF, HTML, texto) ----------
function msgHtml(m) {
  let body = m.html ? H.bodyOf(m.html) : `<pre style="white-space:pre-wrap;font:10.5pt Consolas,monospace">${H.esc(m.text)}</pre>`;
  for (const a of m.attachments) if (a.cid) body = body.split('cid:' + a.cid).join(`data:${a.mimeType};base64,${a.content.toString('base64')}`);
  body = body.replace(/<script[\s\S]*?<\/script>/gi, '');
  const who = arr => arr.map(a => H.esc(a.name ? `${a.name} <${a.address}>` : a.address)).join(', ');
  const files = m.attachments.filter(a => !(a.inline && a.cid));
  const row = (k, v) => v ? `<tr><th>${k}</th><td>${v}</td></tr>` : '';
  return `<table class="mailhead" style="border:0;width:100%;margin:0 0 1em;font:10pt 'Segoe UI',Arial,sans-serif"><tbody>${row('De', who([m.from]))}${row('Para', who(m.to))}${row('CC', who(m.cc))}${row('Fecha', m.date ? H.esc(m.date.toLocaleString('es-CO', { dateStyle: 'full', timeStyle: 'short' })) : '')}${row('Asunto', '<b>' + H.esc(m.subject) + '</b>')}${row('Adjuntos', files.map(a => H.esc(a.filename) + ` <span style="color:#888">(${Math.max(1, Math.round(a.content.length / 1024))} KB)</span>`).join(' · '))}</tbody></table><hr>${body}`;
}
const HEADCSS = '.mailhead th{text-align:left;width:5.5em;color:#8a7f72;font-weight:600;border:0;background:none;padding:2px 8px 2px 0}.mailhead td{border:0;padding:2px 0}';

// ---------- rutas ----------
const MAIL_IN = ['eml', 'msg', 'mbox', 'emlx'];
const single = f => ['eml', 'msg', 'emlx'].includes(f);
const name = m => (m.subject || 'sin asunto').replace(/[\\/:*?"<>|\r\n\t]+/g, ' ').trim().slice(0, 70) || 'correo';

register({ id: 'mail-msg', label: 'Outlook (MSG)', ext: 'msg', group: 'Correo', needs: 'js', from: f => ['eml', 'emlx', 'mbox'].includes(f), hint: 'Su homólogo en Outlook', folder: false,
  async run(ctx) { const ms = await messages(ctx); if (ms.length === 1) { const o = ctx.out('msg'); fs.writeFileSync(o, toMsg(ms[0])); return [o]; } const dir = ctx.outDir('correos'); ms.forEach((m, i) => fs.writeFileSync(path.join(dir, `${String(i + 1).padStart(4, '0')} ${name(m)}.msg`), toMsg(m))); return [dir]; } });
register({ id: 'mail-eml', label: 'Correo estándar (EML)', ext: 'eml', group: 'Correo', needs: 'js', from: f => ['msg', 'emlx', 'mbox'].includes(f), hint: 'Lo abre cualquier programa de correo',
  async run(ctx) { const ms = await messages(ctx); if (ms.length === 1 && ctx.fmt !== 'mbox') { const o = ctx.out('eml'); fs.writeFileSync(o, toEml(ms[0])); return [o]; } const dir = ctx.outDir('correos'); const b = fs.readFileSync(ctx.src); const raw = ctx.fmt === 'mbox' ? splitMbox(b) : null; ms.forEach((m, i) => fs.writeFileSync(path.join(dir, `${String(i + 1).padStart(4, '0')} ${name(m)}.eml`), raw ? raw[i] : toEml(m))); return [dir]; } });
register({ id: 'mail-mbox', label: 'Buzón MBOX', ext: 'mbox', group: 'Correo', needs: 'js', merge: true, from: f => single(f), hint: 'Junta varios correos en un buzón',
  async run(ctx) { const o = ctx.out('mbox'); fs.writeFileSync(o, mboxEntry(ctx.fmt === 'eml' ? fs.readFileSync(ctx.src) : ctx.fmt === 'emlx' ? emlxToEml(fs.readFileSync(ctx.src)) : toEml((await messages(ctx))[0]), (await messages(ctx))[0])); return [o]; },
  async runMerged(ctxs, out) { const parts = []; for (const c of ctxs) { const [m] = await messages(c); parts.push(mboxEntry(c.fmt === 'eml' ? fs.readFileSync(c.src) : c.fmt === 'emlx' ? emlxToEml(fs.readFileSync(c.src)) : toEml(m), m)); c.progress(1); } fs.writeFileSync(out, Buffer.concat(parts)); return [out]; } });
function mboxEntry(raw, m) { const s = raw.toString('latin1').replace(/\r\n/g, '\n').replace(/\n(>*From )/g, '\n>$1'); const d = (m.date || new Date()); return Buffer.from(`From ${m.from.address || 'MAILER-DAEMON'} ${d.toUTCString().replace(/^(\w+), (\d+) (\w+) (\d+) ([\d:]+).*/, '$1 $3 $2 $5 $4')}\n${s}${s.endsWith('\n') ? '' : '\n'}\n`, 'latin1'); }

for (const [to, label, hint] of [['pdf', 'PDF', 'Para archivar o imprimir'], ['html', 'Página web (HTML)', ''], ['txt', 'Texto (TXT)', ''], ['md', 'Markdown', ''], ['docx', 'Word (DOCX)', '']]) register({
  id: 'mail-' + to, label, ext: to, group: to === 'pdf' ? 'PDF' : 'Documento', needs: 'js', opts: to === 'pdf' ? 'page' : null, hint, from: f => MAIL_IN.includes(f),
  async run(ctx) {
    const ms = await messages(ctx); const D = require('./docs');
    const one = async (m, c) => D.writeFromHtml(c, to, { html: msgHtml(m), title: m.subject || ctx.baseName, css: HEADCSS });
    if (ms.length === 1) return [await one(ms[0], ctx)];
    const dir = ctx.outDir('correos'); const outs = [];
    for (const [i, m] of ms.entries()) { const c = Object.assign({}, ctx, { out: (ext) => path.join(dir, `${String(i + 1).padStart(4, '0')} ${name(m)}.${ext}`) }); outs.push(await one(m, c)); ctx.progress((i + 1) / ms.length); }
    return [dir];
  },
});
register({ id: 'mail-attach', label: 'Solo los adjuntos', ext: 'carpeta', group: 'Extraer', needs: 'js', folder: true, from: f => MAIL_IN.includes(f), hint: 'Saca los archivos adjuntos',
  async run(ctx) { const ms = await messages(ctx); const files = ms.flatMap(m => m.attachments.filter(a => !(a.inline && a.cid))); if (!files.length) throw new Error('No trae adjuntos.'); const dir = ctx.outDir('adjuntos'); const used = new Set(); for (const a of files) { let n = a.filename.replace(/[\\/:*?"<>|]+/g, '_'); while (used.has(n.toLowerCase())) n = n.replace(/(\.[^.]+)?$/, ' (otro)$1'); used.add(n.toLowerCase()); fs.writeFileSync(path.join(dir, n), a.content); } return [dir]; } });
register({ id: 'mail-csv', label: 'Índice en Excel (XLSX)', ext: 'xlsx', group: 'Hoja de cálculo', needs: 'js', from: f => f === 'mbox', hint: 'Quién, cuándo y asunto de cada correo',
  async run(ctx) { const ms = await messages(ctx); const XL = require('xlsx'); const ws = XL.utils.json_to_sheet(ms.map(m => ({ Fecha: m.date ? m.date.toISOString().replace('T', ' ').slice(0, 16) : '', De: m.from.name ? `${m.from.name} <${m.from.address}>` : m.from.address, Para: m.to.map(a => a.address).join('; '), Asunto: m.subject, Adjuntos: m.attachments.filter(a => !a.inline).map(a => a.filename).join('; ') }))); ws['!cols'] = [{ wch: 17 }, { wch: 36 }, { wch: 36 }, { wch: 60 }, { wch: 40 }]; const wb = XL.utils.book_new(); XL.utils.book_append_sheet(wb, ws, 'Correos'); const o = ctx.out('xlsx'); XL.writeFile(wb, o); return [o]; } });
register({ id: 'mail-json', label: 'JSON', ext: 'json', group: 'Datos', needs: 'js', from: f => MAIL_IN.includes(f),
  async run(ctx) { const ms = await messages(ctx); const o = ctx.out('json'); fs.writeFileSync(o, JSON.stringify(ms.map(m => ({ asunto: m.subject, de: m.from, para: m.to, cc: m.cc, fecha: m.date, texto: m.text || H.toText(m.html), adjuntos: m.attachments.map(a => ({ nombre: a.filename, tipo: a.mimeType, bytes: a.content.length })) })), null, 2)); return [o]; } });

module.exports = { messages, parseEml, parseMsg, toEml, toMsg, msgHtml, HEADCSS, splitMbox };
