'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Documentos, PDF y libros: todo pasa por HTML limpio como puente.
const fs = require('fs'), path = require('path');
const H = require('./html');
const { register } = require('./registry');

// ---------- lectura de texto con su codificación ----------
function readText(file) {
  const b = fs.readFileSync(file);
  if (b[0] === 0xff && b[1] === 0xfe) return b.slice(2).toString('utf16le');
  if (b[0] === 0xfe && b[1] === 0xff) { const s = Buffer.from(b.slice(2)); s.swap16(); return s.toString('utf16le'); }
  const t = b.toString('utf8').replace(/^﻿/, '');
  if (!t.includes('�')) return t;
  return require('iconv-lite').decode(b, 'win1252');
}

// ---------- PDF: texto por página (sin dibujar) ----------
let pdfjs = null;
async function pdfLib() { if (!pdfjs) pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs'); return pdfjs; }
async function pdfPages(file) {
  const lib = await pdfLib();
  const doc = await lib.getDocument({ data: new Uint8Array(fs.readFileSync(file)), useSystemFonts: true, disableFontFace: true, isEvalSupported: false, verbosity: 0 }).promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const pg = await doc.getPage(p); const tc = await pg.getTextContent();
    // reconstruir líneas y párrafos por posición
    const lines = []; let cur = null;
    for (const it of tc.items) {
      if (!('str' in it)) continue;
      const y = Math.round(it.transform[5]), x = it.transform[4], h = Math.abs(it.transform[3]) || 10;
      if (!cur || Math.abs(cur.y - y) > h * 0.5) { cur = { y, h, parts: [] }; lines.push(cur); }
      cur.parts.push({ x, s: it.str, w: it.width });
      if (it.hasEOL) cur = null;
    }
    const txt = lines.map(l => ({ y: l.y, h: l.h, s: l.parts.sort((a, b) => a.x - b.x).reduce((acc, p, i, arr) => acc + (i && p.x - (arr[i - 1].x + arr[i - 1].w) > 2 && !/\s$/.test(acc) ? ' ' : '') + p.s, '').trim() })).filter(l => l.s);
    const paras = []; let buf = [], prev = null;
    for (const l of txt) { if (prev && (prev.y - l.y > prev.h * 1.8)) { paras.push(buf); buf = []; } buf.push(l); prev = l; }
    if (buf.length) paras.push(buf);
    const bodyH = txt.length ? txt.map(l => l.h).sort((a, b) => a - b)[Math.floor(txt.length / 2)] : 10;
    pages.push(paras.map(ls => ({ text: ls.map(l => l.s).join(' ').replace(/(\w)- (\w)/g, '$1$2'), big: ls[0].h > bodyH * 1.35 })));
    pg.cleanup();
  }
  await doc.destroy();
  return pages;
}
async function pdfToHtml(file) {
  const pages = await pdfPages(file);
  return pages.map((ps, i) => `<section${i < pages.length - 1 ? ' class="pg"' : ''}>${ps.map(p => p.big && p.text.length < 140 ? `<h2>${H.esc(p.text)}</h2>` : `<p>${H.esc(p.text)}</p>`).join('\n')}</section>`).join('\n');
}

// ---------- EPUB ----------
async function epubToHtml(buf) {
  const JSZip = require('jszip'); const z = await JSZip.loadAsync(buf);
  const cont = await z.file('META-INF/container.xml').async('string');
  const opfPath = /full-path="([^"]+)"/.exec(cont)[1]; const base = opfPath.includes('/') ? opfPath.replace(/[^/]+$/, '') : '';
  const opf = await z.file(opfPath).async('string');
  const items = {}; for (const m of opf.matchAll(/<item\b[^>]*>/g)) { const id = /id="([^"]+)"/.exec(m[0]), href = /href="([^"]+)"/.exec(m[0]), mt = /media-type="([^"]+)"/.exec(m[0]); if (id && href) items[id[1]] = { href: decodeURIComponent(href[1]), mt: mt && mt[1] }; }
  const spine = [...opf.matchAll(/<itemref\b[^>]*idref="([^"]+)"/g)].map(m => items[m[1]]).filter(Boolean);
  const title = (/<dc:title[^>]*>([^<]*)</.exec(opf) || [])[1] || 'Libro';
  const author = (/<dc:creator[^>]*>([^<]*)</.exec(opf) || [])[1] || '';
  const norm = p => { const out = []; for (const s of p.split('/')) { if (s === '..') out.pop(); else if (s && s !== '.') out.push(s); } return out.join('/'); };
  let html = '';
  for (const it of spine) {
    const p = norm(base + it.href); const f = z.file(p); if (!f) continue;
    let b = H.bodyOf(await f.async('string'));
    const dir = p.replace(/[^/]+$/, '');
    for (const m of [...b.matchAll(/(<img[^>]+(?:src|xlink:href)=")([^"]+)"/g), ...b.matchAll(/(<image[^>]+xlink:href=")([^"]+)"/g)]) {
      const ip = norm(dir + decodeURIComponent(m[2])); const imf = z.file(ip); if (!imf) continue;
      const ext = ip.split('.').pop().toLowerCase(); const data = `data:image/${ext === 'jpg' ? 'jpeg' : ext === 'svg' ? 'svg+xml' : ext};base64,${await imf.async('base64')}`;
      b = b.split(m[2]).join(data);
    }
    b = b.replace(/<image\b[^>]*xlink:href="(data:[^"]+)"[^>]*\/?>/g, '<img src="$1">').replace(/<\/?svg[^>]*>/g, '');
    html += `<section class="pg">${b}</section>\n`;
  }
  return { html, title, author };
}
async function htmlToEpub(html, title, author) {
  const JSZip = require('jszip'); const z = new JSZip();
  const d = H.dom(html); const imgs = [];
  for (const im of Array.from(d.querySelectorAll('img'))) { const m = /^data:image\/([a-z+]+);base64,(.+)$/i.exec(im.getAttribute('src') || ''); if (!m) { im.remove(); continue; } const ext = m[1].replace('jpeg', 'jpg').replace('svg+xml', 'svg'); const n = `img${imgs.length + 1}.${ext}`; imgs.push([n, Buffer.from(m[2], 'base64'), 'image/' + m[1]]); im.setAttribute('src', 'img/' + n); if (!im.getAttribute('alt')) im.setAttribute('alt', ''); }
  // capítulos por h1 (o h2 si no hay h1)
  const body = d.body; const tag = body.querySelector('h1') ? 'H1' : body.querySelector('h2') ? 'H2' : null;
  const chapters = []; let cur = { title: title, nodes: [] };
  for (const n of Array.from(body.childNodes)) { if (tag && n.nodeType === 1 && (n.tagName === tag || (n.tagName === 'SECTION' && n.firstElementChild && n.firstElementChild.tagName === tag))) { if (cur.nodes.length) chapters.push(cur); cur = { title: (n.tagName === tag ? n : n.firstElementChild).textContent.trim() || title, nodes: [] }; } cur.nodes.push(n); }
  if (cur.nodes.length) chapters.push(cur);
  const xs = n => { const ser = n.nodeType === 1 ? n.outerHTML : H.esc(n.nodeValue); return ser.replace(/<(img|br|hr|meta|input|col)([^>]*?)\s*\/?>/gi, '<$1$2/>').replace(/&nbsp;/g, '&#160;'); };
  const uid = 'urn:uuid:' + require('crypto').randomUUID();
  z.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  z.file('META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
  const css = 'body{font-family:serif;line-height:1.5}img{max-width:100%}h1,h2,h3{font-family:sans-serif}';
  z.file('OEBPS/estilo.css', css);
  chapters.forEach((c, i) => z.file(`OEBPS/cap${i + 1}.xhtml`, `<?xml version="1.0" encoding="utf-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="es" xml:lang="es"><head><title>${H.esc(c.title)}</title><link rel="stylesheet" href="estilo.css"/></head><body>${c.nodes.map(xs).join('')}</body></html>`));
  z.file('OEBPS/nav.xhtml', `<?xml version="1.0" encoding="utf-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="es"><head><title>Índice</title></head><body><nav epub:type="toc"><h1>Índice</h1><ol>${chapters.map((c, i) => `<li><a href="cap${i + 1}.xhtml">${H.esc(c.title)}</a></li>`).join('')}</ol></nav></body></html>`);
  for (const [n, b] of imgs) z.file('OEBPS/img/' + n, b);
  z.file('OEBPS/content.opf', `<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid" xml:lang="es"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">${uid}</dc:identifier><dc:title>${H.esc(title)}</dc:title>${author ? `<dc:creator>${H.esc(author)}</dc:creator>` : ''}<dc:language>es</dc:language><meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="css" href="estilo.css" media-type="text/css"/>${chapters.map((c, i) => `<item id="c${i + 1}" href="cap${i + 1}.xhtml" media-type="application/xhtml+xml"/>`).join('')}${imgs.map(([n, , mt], i) => `<item id="i${i + 1}" href="img/${n}" media-type="${mt}"/>`).join('')}</manifest><spine>${chapters.map((c, i) => `<itemref idref="c${i + 1}"/>`).join('')}</spine></package>`);
  return z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', mimeType: 'application/epub+zip' });
}

// ---------- FB2 ----------
function fb2ToHtml(xml) {
  const bins = {}; for (const m of xml.matchAll(/<binary[^>]*id="([^"]+)"[^>]*content-type="([^"]+)"[^>]*>([\s\S]*?)<\/binary>/g)) bins[m[1]] = `data:${m[2]};base64,${m[3].replace(/\s+/g, '')}`;
  const title = (/<book-title>([^<]*)</.exec(xml) || [])[1] || 'Libro';
  let b = (/<body[^>]*>([\s\S]*?)<\/body>/.exec(xml) || [, ''])[1];
  b = b.replace(/<title>([\s\S]*?)<\/title>/g, (m, t) => `<h2>${t.replace(/<\/?p>/g, ' ').trim()}</h2>`).replace(/<\/?section[^>]*>/g, '').replace(/<emphasis>/g, '<i>').replace(/<\/emphasis>/g, '</i>').replace(/<strong>/g, '<b>').replace(/<\/strong>/g, '</b>')
    .replace(/<empty-line\/>/g, '<br>').replace(/<image[^>]*href="#([^"]+)"[^>]*\/>/g, (m, id) => bins[id] ? `<img src="${bins[id]}">` : '').replace(/<\/?(epigraph|cite|poem|stanza|annotation|text-author)[^>]*>/g, '').replace(/<v>/g, '<p>').replace(/<\/v>/g, '</p>');
  return { html: b, title };
}

// ---------- MHT ----------
function mhtToHtml(raw) {
  const bnd = /boundary="?([^";\r\n]+)"?/i.exec(raw); if (!bnd) return raw;
  const parts = raw.split('--' + bnd[1]).slice(1);
  let html = '', res = {};
  for (const p of parts) {
    const i = p.search(/\r?\n\r?\n/); if (i < 0) continue;
    const head = p.slice(0, i), body = p.slice(i).replace(/^\r?\n\r?\n/, '');
    const ct = (/Content-Type:\s*([^;\r\n]+)/i.exec(head) || [])[1] || '', enc = ((/Content-Transfer-Encoding:\s*(\S+)/i.exec(head) || [])[1] || '').toLowerCase();
    const loc = (/Content-Location:\s*(\S+)/i.exec(head) || [])[1], cid = (/Content-ID:\s*<([^>]+)>/i.exec(head) || [])[1];
    let data;
    if (enc === 'base64') data = Buffer.from(body.replace(/\s+/g, ''), 'base64');
    else if (enc === 'quoted-printable') data = Buffer.from(body.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (m, h) => String.fromCharCode(parseInt(h, 16))), 'latin1');
    else data = Buffer.from(body, 'latin1');
    if (/text\/html/i.test(ct) && !html) { const cs = (/charset="?([\w-]+)/i.exec(head) || [])[1] || 'utf-8'; html = require('iconv-lite').decode(data, cs); }
    else { const uri = `data:${ct};base64,${data.toString('base64')}`; if (loc) res[loc] = uri; if (cid) res['cid:' + cid] = uri; }
  }
  for (const [k, v] of Object.entries(res)) html = html.split(k).join(v);
  return html;
}

// ---------- LaTeX básico ----------
function texToHtml(t) {
  const body = (/\\begin\{document\}([\s\S]*?)\\end\{document\}/.exec(t) || [, t])[1];
  return H.fromText(body.replace(/%.*$/gm, ''))
    .replace(/\\(section|chapter)\*?\{([^}]*)\}/g, '</p><h2>$2</h2><p>').replace(/\\subsection\*?\{([^}]*)\}/g, '</p><h3>$1</h3><p>')
    .replace(/\\(textbf|bf)\{([^}]*)\}/g, '<b>$2</b>').replace(/\\(textit|emph|it)\{([^}]*)\}/g, '<i>$2</i>').replace(/\\underline\{([^}]*)\}/g, '<u>$1</u>')
    .replace(/\\begin\{(itemize|enumerate)\}/g, '<ul>').replace(/\\end\{(itemize|enumerate)\}/g, '</ul>').replace(/\\item\s*/g, '<li>')
    .replace(/\\title\{([^}]*)\}/g, '<h1>$1</h1>').replace(/\\(maketitle|tableofcontents|newpage|clearpage|noindent)/g, '').replace(/\\\\/g, '<br>').replace(/\\[a-zA-Z]+\*?(\[[^\]]*\])?(\{([^}]*)\})?/g, '$3').replace(/<p>\s*<\/p>/g, '');
}

// ---------- lector universal: cualquier documento → { html, title } ----------
async function toHtml(ctx) {
  const f = ctx.fmt, src = ctx.src, base = path.basename(src).replace(/\.[^.]+$/, '');
  switch (f) {
    case 'docx': { const r = await require('mammoth').convertToHtml({ path: src }, { styleMap: ['p[style-name=\'Title\'] => h1:fresh', 'p[style-name=\'Título\'] => h1:fresh'] }); return { html: r.value, title: base }; }
    case 'md': return { html: require('marked').marked.parse(readText(src), { gfm: true }), title: base };
    case 'txt': return { html: H.fromText(readText(src)), title: base };
    case 'html': { const t = readText(src); return { html: H.bodyOf(t), title: H.titleOf(t, base) }; }
    case 'mht': { const t = mhtToHtml(fs.readFileSync(src, 'latin1')); return { html: H.bodyOf(t), title: H.titleOf(t, base) }; }
    case 'rtf': return { html: H.fromRtf(fs.readFileSync(src, 'latin1')), title: base };
    case 'odt': case 'odp': return { html: await H.fromOdf(fs.readFileSync(src)), title: base };
    case 'epub': { const r = await epubToHtml(fs.readFileSync(src)); return { html: r.html, title: r.title, author: r.author }; }
    case 'fb2': { const r = fb2ToHtml(readText(src)); return r; }
    case 'tex': return { html: texToHtml(readText(src)), title: base };
    case 'pdf': case 'ai': return { html: await pdfToHtml(src), title: base };
    case 'pptx': return { html: await require('./office-files').pptxToHtml(fs.readFileSync(src)), title: base };
  }
  // correos y demás módulos que saben dar HTML
  if (ctx.asHtml) return ctx.asHtml();
  throw new Error('No sé leer este documento sin Office.');
}

// ---------- escritores desde HTML ----------
async function writeFromHtml(ctx, to, doc) {
  const full = H.wrap(doc.html, doc.title, doc.css || '');
  switch (to) {
    case 'html': { const o = ctx.out('html'); fs.writeFileSync(o, full); return o; }
    case 'txt': { const o = ctx.out('txt'); fs.writeFileSync(o, '﻿' + H.toText(full).replace(/\n/g, '\r\n')); return o; }
    case 'md': { const T = require('turndown'); const td = new T({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-' }); td.remove(['script', 'style']); td.addRule('img64', { filter: n => n.nodeName === 'IMG' && /^data:/.test(n.getAttribute('src') || ''), replacement: () => '' }); const o = ctx.out('md'); fs.writeFileSync(o, td.turndown(doc.html)); return o; }
    case 'pdf': { const o = ctx.out('pdf'); fs.writeFileSync(o, await ctx.helpers.htmlToPdf(full, { pageSize: ctx.opts.page || 'A4', landscape: ctx.opts.orient === 'horizontal' })); return o; }
    case 'docx': { const HD = require('html-to-docx'); const b = await HD(full, null, { title: doc.title, creator: 'Emil · the empire', table: { row: { cantSplit: true } }, font: 'Georgia', fontSize: 22, lang: 'es-ES', margins: { top: 1134, bottom: 1134, left: 1247, right: 1247 } }); const o = ctx.out('docx'); fs.writeFileSync(o, b); return o; }
    case 'odt': { const o = ctx.out('odt'); fs.writeFileSync(o, await H.toOdt(doc.html, doc.title)); return o; }
    case 'rtf': { const o = ctx.out('rtf'); fs.writeFileSync(o, H.toRtf(full), 'latin1'); return o; }
    case 'epub': { const o = ctx.out('epub'); fs.writeFileSync(o, await htmlToEpub(doc.html, doc.title, doc.author)); return o; }
  }
  throw new Error('Destino desconocido');
}

// ---------- rutas ----------
const DOC_IN = ['docx', 'md', 'txt', 'html', 'mht', 'rtf', 'odt', 'epub', 'fb2', 'tex'];
const DOC_OUT = { pdf: ['PDF', 'Documento', 'Para compartir e imprimir'], docx: ['Word (DOCX)', 'Documento', 'Para seguir editando'], odt: ['OpenDocument (ODT)', 'Documento', ''], rtf: ['Texto enriquecido (RTF)', 'Documento', ''], html: ['Página web (HTML)', 'Documento', ''], md: ['Markdown', 'Documento', ''], txt: ['Texto plano (TXT)', 'Documento', 'Solo el texto'], epub: ['Libro electrónico (EPUB)', 'Libro', 'Para lectores de libros'] };

for (const [to, [label, group, hint]] of Object.entries(DOC_OUT)) {
  register({
    id: 'doc-' + to, dest: 'doc-' + to, label, ext: to, group, hint, opts: to === 'pdf' ? 'page' : null, needs: 'js',
    from: f => (DOC_IN.includes(f) && f !== to && !(f === 'html' && to === 'html')) || (['pdf', 'ai'].includes(f) && ['txt', 'html', 'md', 'docx', 'odt', 'rtf', 'epub'].includes(to)) || (f === 'pptx' && ['txt', 'md', 'html', 'docx'].includes(to)),
    engineLabel: 'Emil',
    async run(ctx) { const doc = await toHtml(ctx); if (!doc.html || !H.toText(doc.html).trim()) { if (ctx.fmt === 'pdf') throw new Error('Este PDF no tiene texto: parece escaneado (son imágenes). Prueba «Páginas en JPG/PNG».'); } return [await writeFromHtml(ctx, to, doc)]; },
  });
}

// Apple Pages / Numbers / Keynote: traen una vista previa adentro
register({
  id: 'apple-preview', label: 'PDF (vista previa que trae)', ext: 'pdf', group: 'PDF', needs: 'js', from: f => ['pages', 'numbers', 'key'].includes(f), hint: 'Lo que guardó la app de Apple',
  async run(ctx) {
    const z = await require('jszip').loadAsync(fs.readFileSync(ctx.src));
    const pdf = Object.keys(z.files).find(n => /QuickLook\/Preview\.pdf$/i.test(n) || /preview\.pdf$/i.test(n));
    if (pdf) { const o = ctx.out('pdf'); fs.writeFileSync(o, await z.file(pdf).async('nodebuffer')); return [o]; }
    const jpg = Object.keys(z.files).filter(n => /preview.*\.(jpe?g|png)$/i.test(n)).sort((a, b) => z.files[b]._data.uncompressedSize - z.files[a]._data.uncompressedSize)[0];
    if (!jpg) throw new Error('Este archivo de Apple no trae vista previa. Ábrelo en la app de Apple y expórtalo.');
    const tmp = path.join(ctx.tmp, 'prev.' + jpg.split('.').pop()); fs.writeFileSync(tmp, await z.file(jpg).async('nodebuffer'));
    const o = ctx.out('pdf'); fs.writeFileSync(o, await require('./pdfimg').imagesToPdf([tmp], ctx.opts)); return [o];
  },
});

module.exports = { toHtml, writeFromHtml, readText, pdfPages, pdfToHtml, htmlToEpub, epubToHtml, DOC_IN };
