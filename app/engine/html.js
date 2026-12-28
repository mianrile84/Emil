'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Utilidades de HTML: limpiar, envolver, pasar a texto, a RTF y a ODT. Todo sin depender de Office.
const domino = require('@mixmark-io/domino');

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const CSS = `body{font:11pt/1.55 Georgia,"Times New Roman",serif;color:#1d1a17;max-width:46em;margin:2em auto;padding:0 1.2em}
h1,h2,h3,h4{font-family:"Segoe UI",Arial,sans-serif;line-height:1.25;margin:1.3em 0 .5em}h1{font-size:1.9em}h2{font-size:1.45em}h3{font-size:1.2em}
table{border-collapse:collapse;margin:1em 0;font:10pt/1.4 "Segoe UI",Arial,sans-serif}td,th{border:1px solid #bbb;padding:4px 8px;vertical-align:top}th{background:#f1ece4;text-align:left}
img{max-width:100%;height:auto}pre,code{font:9.5pt Consolas,monospace;background:#f5f2ec}pre{padding:.8em;white-space:pre-wrap}blockquote{border-left:3px solid #c8372d;margin:1em 0;padding:.2em 1em;color:#555}
.pg{page-break-after:always}hr{border:0;border-top:1px solid #ccc}`;

function wrap(body, title = 'Documento', extraCss = '') {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}${extraCss}</style></head><body>${body}</body></html>`;
}
function bodyOf(html) {
  const m = /<body[^>]*>([\s\S]*)<\/body>/i.exec(html); return m ? m[1] : html.replace(/<!DOCTYPE[^>]*>|<\/?html[^>]*>|<head[\s\S]*?<\/head>/gi, '');
}
function titleOf(html, fb) { const m = /<title[^>]*>([^<]*)<\/title>/i.exec(html) || /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html); return m ? m[1].replace(/<[^>]+>/g, '').trim() || fb : fb; }
function dom(html) { return domino.createDocument(/<html/i.test(html) ? html : wrap(html)); }

// HTML → texto legible
function toText(html) {
  const d = dom(html), out = [];
  const BLOCK = /^(P|DIV|H[1-6]|LI|TR|BLOCKQUOTE|PRE|SECTION|ARTICLE|HEADER|FOOTER|TABLE|UL|OL|DL|DT|DD|FIGURE|FIGCAPTION|ADDRESS|HR)$/;
  (function walk(n) {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) out.push(c.nodeValue.replace(/\s+/g, ' '));
      else if (c.nodeType === 1) {
        const t = c.tagName; if (/^(SCRIPT|STYLE|HEAD|TITLE)$/.test(t)) continue;
        if (t === 'BR') { out.push('\n'); continue; }
        if (t === 'LI') out.push('\n• ');
        else if (BLOCK.test(t)) out.push('\n');
        if (t === 'TD' || t === 'TH') out.push('\t');
        if (t === 'PRE') { out.push(c.textContent + '\n'); continue; }
        walk(c);
        if (BLOCK.test(t)) out.push(/^H[1-6]$/.test(t) ? '\n\n' : '\n');
      }
    }
  })(d.body || d);
  return out.join('').replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+(?=\S)/g, m => m.includes('•') ? m : '\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

// texto → HTML
function fromText(txt) {
  return txt.replace(/\r\n?/g, '\n').split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('\n');
}

// ---------- HTML → RTF ----------
function toRtf(html) {
  const d = dom(html);
  const u = s => s.replace(/[\\{}]/g, m => '\\' + m).replace(/[^\x00-\x7f]/g, ch => { const c = ch.charCodeAt(0); return `\\u${c > 32767 ? c - 65536 : c}?`; }).replace(/\n/g, ' ');
  const parts = [];
  const H = { H1: 36, H2: 30, H3: 26, H4: 24, H5: 22, H6: 22 };
  (function walk(n, inList) {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) { parts.push(u(c.nodeValue.replace(/\s+/g, ' '))); continue; }
      if (c.nodeType !== 1) continue;
      const t = c.tagName; if (/^(SCRIPT|STYLE|HEAD)$/.test(t)) continue;
      if (H[t]) { parts.push(`{\\pard\\sb240\\sa120\\b\\fs${H[t]} `); walk(c); parts.push('\\par}\n'); continue; }
      if (t === 'P' || t === 'DIV' || t === 'BLOCKQUOTE' || t === 'PRE') { parts.push(t === 'BLOCKQUOTE' ? '{\\pard\\li720\\sa120 ' : '{\\pard\\sa120 '); walk(c); parts.push('\\par}\n'); continue; }
      if (t === 'LI') { parts.push('{\\pard\\li720\\fi-360\\sa60 \\bullet\\tab '); walk(c, true); parts.push('\\par}\n'); continue; }
      if (t === 'BR') { parts.push('\\line '); continue; }
      if (t === 'B' || t === 'STRONG') { parts.push('{\\b '); walk(c); parts.push('}'); continue; }
      if (t === 'I' || t === 'EM') { parts.push('{\\i '); walk(c); parts.push('}'); continue; }
      if (t === 'U') { parts.push('{\\ul '); walk(c); parts.push('}'); continue; }
      if (t === 'TR') { parts.push('{\\pard '); for (const td of Array.from(c.children)) { walk(td); parts.push('\\tab '); } parts.push('\\par}\n'); continue; }
      if (t === 'HR') { parts.push('{\\pard\\brdrb\\brdrs\\brdrw10\\brsp20 \\par}\n'); continue; }
      walk(c, inList);
    }
  })(d.body || d);
  return `{\\rtf1\\ansi\\ansicpg1252\\deff0\\uc1{\\fonttbl{\\f0\\froman Georgia;}{\\f1\\fswiss Segoe UI;}}\\fs22\n${parts.join('')}}`;
}

// ---------- RTF → HTML (lo esencial: párrafos, negrita, cursiva, subrayado, saltos, caracteres especiales) ----------
function fromRtf(rtf) {
  let i = 0, out = '', st = [{ b: 0, i: 0, u: 0, skip: 0 }], uc = 1, para = '';
  const cur = () => st[st.length - 1];
  const flushRun = (txt) => { if (!txt || cur().skip) return; let s = esc(txt); const c = cur(); if (c.b) s = `<b>${s}</b>`; if (c.i) s = `<i>${s}</i>`; if (c.u) s = `<u>${s}</u>`; para += s; };
  const endPara = () => { out += `<p>${para || '&nbsp;'}</p>\n`; para = ''; };
  const SKIP = /^(fonttbl|colortbl|stylesheet|info|pict|object|header|footer|headerl|headerr|footerl|footerr|listtable|listoverridetable|rsidtbl|generator|xmlnstbl|themedata|colorschememapping|datastore|latentstyles|fldinst|bkmkstart|bkmkend)$/;
  let buf = '';
  const cp1252 = b => Buffer.from([b]).toString('latin1');
  while (i < rtf.length) {
    const ch = rtf[i];
    if (ch === '{') { flushRun(buf); buf = ''; st.push(Object.assign({}, cur())); i++; if (rtf.startsWith('\\*', i)) { cur().skip = 1; } continue; }
    if (ch === '}') { flushRun(buf); buf = ''; st.pop(); if (!st.length) st.push({ b: 0, i: 0, u: 0, skip: 0 }); i++; continue; }
    if (ch === '\\') {
      const m = /^\\([a-zA-Z]+)(-?\d+)? ?/.exec(rtf.slice(i, i + 40));
      if (m) {
        const w = m[1], n = m[2] != null ? +m[2] : null; i += m[0].length;
        if (SKIP.test(w)) { cur().skip = 1; continue; }
        if (w === 'par' || w === 'sect' || w === 'page') { flushRun(buf); buf = ''; if (!cur().skip) endPara(); continue; }
        if (w === 'line') { flushRun(buf); buf = ''; if (!cur().skip) para += '<br>'; continue; }
        if (w === 'tab' || w === 'cell') { buf += '\t'; continue; }
        if (w === 'row') { flushRun(buf); buf = ''; if (!cur().skip) endPara(); continue; }
        if (w === 'b' || w === 'i' || w === 'ul' || w === 'ulnone') { flushRun(buf); buf = ''; const k = w === 'ulnone' ? 'u' : w === 'ul' ? 'u' : w; cur()[k] = w === 'ulnone' ? 0 : (n === 0 ? 0 : 1); continue; }
        if (w === 'plain') { flushRun(buf); buf = ''; Object.assign(cur(), { b: 0, i: 0, u: 0 }); continue; }
        if (w === 'uc') { uc = n || 1; continue; }
        if (w === 'u') { buf += String.fromCharCode(n < 0 ? n + 65536 : n); let k = uc; while (k-- > 0 && i < rtf.length) { if (rtf[i] === '\\' && rtf[i + 1] === "'") i += 4; else i++; } continue; }
        if (w === 'emdash') { buf += '—'; continue; } if (w === 'endash') { buf += '–'; continue; } if (w === 'bullet') { buf += '•'; continue; }
        if (w === 'lquote') { buf += '‘'; continue; } if (w === 'rquote') { buf += '’'; continue; } if (w === 'ldblquote') { buf += '“'; continue; } if (w === 'rdblquote') { buf += '”'; continue; }
        continue;
      }
      const nx = rtf[i + 1];
      if (nx === "'") { buf += cp1252(parseInt(rtf.substr(i + 2, 2), 16)); i += 4; continue; }
      if (nx === '*') { cur().skip = 1; i += 2; continue; }
      if (nx === '~') { buf += '\u00a0'; i += 2; continue; }
      if (nx === '-' || nx === '_') { i += 2; continue; }
      buf += nx || ''; i += 2; continue;
    }
    if (ch === '\r' || ch === '\n') { i++; continue; }
    buf += ch; i++;
  }
  flushRun(buf); if (para) endPara();
  return out;
}

// ---------- HTML → ODT (OpenDocument de texto, sin depender de LibreOffice) ----------
async function toOdt(html, title) {
  const JSZip = require('jszip');
  const d = dom(html), pics = [];
  const x = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const inline = (n, sty = '') => {
    let o = '';
    for (const c of n.childNodes) {
      if (c.nodeType === 3) o += x(c.nodeValue.replace(/\s+/g, ' '));
      else if (c.nodeType === 1) {
        const t = c.tagName; const s = t === 'B' || t === 'STRONG' ? 'B' : t === 'I' || t === 'EM' ? 'I' : t === 'U' ? 'U' : '';
        if (t === 'BR') o += '<text:line-break/>';
        else if (t === 'IMG') { const m = /^data:image\/(png|jpe?g|gif);base64,(.+)$/i.exec(c.getAttribute('src') || ''); if (m) { const name = `Pictures/i${pics.length + 1}.${m[1].replace('jpeg', 'jpg')}`; pics.push([name, Buffer.from(m[2], 'base64')]); o += `<draw:frame draw:name="img${pics.length}" text:anchor-type="as-char" svg:width="12cm" svg:height="8cm"><draw:image xlink:href="${name}" xlink:type="simple" xlink:show="embed" xlink:actuate="onLoad"/></draw:frame>`; } }
        else if (t === 'A') o += `<text:a xlink:type="simple" xlink:href="${x(c.getAttribute('href') || '')}">${inline(c, sty)}</text:a>`;
        else if (s) o += `<text:span text:style-name="T${s}">${inline(c, sty + s)}</text:span>`;
        else o += inline(c, sty);
      }
    }
    return o;
  };
  const block = n => {
    let o = '';
    for (const c of n.childNodes) {
      if (c.nodeType === 3) { if (c.nodeValue.trim()) o += `<text:p text:style-name="Texto">${x(c.nodeValue.trim())}</text:p>`; continue; }
      if (c.nodeType !== 1) continue;
      const t = c.tagName;
      if (/^H[1-6]$/.test(t)) o += `<text:h text:style-name="Titulo${t[1]}" text:outline-level="${t[1]}">${inline(c)}</text:h>`;
      else if (t === 'P' || t === 'PRE' || t === 'BLOCKQUOTE') o += `<text:p text:style-name="${t === 'BLOCKQUOTE' ? 'Cita' : 'Texto'}">${inline(c)}</text:p>`;
      else if (t === 'UL' || t === 'OL') o += `<text:list text:style-name="${t === 'OL' ? 'LNum' : 'LVin'}">${Array.from(c.children).filter(li => li.tagName === 'LI').map(li => `<text:list-item><text:p text:style-name="Texto">${inline(li)}</text:p></text:list-item>`).join('')}</text:list>`;
      else if (t === 'TABLE') {
        const rows = Array.from(c.querySelectorAll('tr')); const cols = Math.max(1, ...rows.map(r => r.children.length));
        o += `<table:table table:name="Tabla${Math.random().toString(36).slice(2, 6)}"><table:table-column table:number-columns-repeated="${cols}"/>${rows.map(r => `<table:table-row>${Array.from(r.children).map(td => `<table:table-cell office:value-type="string"><text:p text:style-name="Texto">${inline(td)}</text:p></table:table-cell>`).join('')}</table:table-row>`).join('')}</table:table>`;
      } else if (t === 'HR') o += '<text:p text:style-name="Texto"/>';
      else if (/^(SCRIPT|STYLE|HEAD)$/.test(t)) continue;
      else if (t === 'IMG' || t === 'SPAN' || t === 'A' || t === 'B' || t === 'I' || t === 'STRONG' || t === 'EM') o += `<text:p text:style-name="Texto">${inline({ childNodes: [c] })}</text:p>`;
      else o += block(c);
    }
    return o;
  };
  const body = block(d.body);
  const NS = 'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0" office:version="1.3"';
  const hs = [1, 2, 3, 4, 5, 6].map(n => `<style:style style:name="Titulo${n}" style:family="paragraph" style:default-outline-level="${n}"><style:paragraph-properties fo:margin-top="0.4cm" fo:margin-bottom="0.2cm" fo:keep-with-next="always"/><style:text-properties fo:font-size="${[0, 20, 16, 14, 12, 11, 11][n]}pt" fo:font-weight="bold" style:font-name="Sans"/></style:style>`).join('');
  const content = `<?xml version="1.0" encoding="UTF-8"?><office:document-content ${NS}><office:font-face-decls><style:font-face style:name="Serif" svg:font-family="Georgia"/><style:font-face style:name="Sans" svg:font-family="'Segoe UI'"/></office:font-face-decls><office:automatic-styles>
<style:style style:name="TB" style:family="text"><style:text-properties fo:font-weight="bold"/></style:style><style:style style:name="TI" style:family="text"><style:text-properties fo:font-style="italic"/></style:style><style:style style:name="TU" style:family="text"><style:text-properties style:text-underline-style="solid" style:text-underline-width="auto" style:text-underline-color="font-color"/></style:style>
<text:list-style style:name="LVin"><text:list-level-style-bullet text:level="1" text:bullet-char="•"><style:list-level-properties text:list-level-position-and-space-mode="label-alignment"><style:list-level-label-alignment text:label-followed-by="listtab" fo:text-indent="-0.5cm" fo:margin-left="1cm"/></style:list-level-properties></text:list-level-style-bullet></text:list-style>
<text:list-style style:name="LNum"><text:list-level-style-number text:level="1" style:num-format="1" style:num-suffix="."><style:list-level-properties text:list-level-position-and-space-mode="label-alignment"><style:list-level-label-alignment text:label-followed-by="listtab" fo:text-indent="-0.5cm" fo:margin-left="1cm"/></style:list-level-properties></text:list-level-style-number></text:list-style>
</office:automatic-styles><office:body><office:text>${body}</office:text></office:body></office:document-content>`;
  const styles = `<?xml version="1.0" encoding="UTF-8"?><office:document-styles ${NS}><office:font-face-decls><style:font-face style:name="Serif" svg:font-family="Georgia"/><style:font-face style:name="Sans" svg:font-family="'Segoe UI'"/></office:font-face-decls><office:styles>
<style:default-style style:family="paragraph"><style:text-properties style:font-name="Serif" fo:font-size="11pt" fo:language="es"/></style:default-style>
<style:style style:name="Texto" style:family="paragraph"><style:paragraph-properties fo:margin-bottom="0.21cm" fo:line-height="140%"/></style:style>
<style:style style:name="Cita" style:family="paragraph" style:parent-style-name="Texto"><style:paragraph-properties fo:margin-left="1cm"/><style:text-properties fo:font-style="italic"/></style:style>${hs}
</office:styles><office:automatic-styles><style:page-layout style:name="pm1"><style:page-layout-properties fo:page-width="21cm" fo:page-height="29.7cm" fo:margin-top="2cm" fo:margin-bottom="2cm" fo:margin-left="2.2cm" fo:margin-right="2.2cm"/></style:page-layout></office:automatic-styles><office:master-styles><style:master-page style:name="Standard" style:page-layout-name="pm1"/></office:master-styles></office:document-styles>`;
  const meta = `<?xml version="1.0" encoding="UTF-8"?><office:document-meta ${NS}><office:meta><dc:title>${x(title || '')}</dc:title><meta:generator>Emil · the empire</meta:generator></office:meta></office:document-meta>`;
  const z = new JSZip();
  z.file('mimetype', 'application/vnd.oasis.opendocument.text', { compression: 'STORE' });
  z.file('META-INF/manifest.xml', `<?xml version="1.0" encoding="UTF-8"?><manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.3"><manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.text"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/><manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/><manifest:file-entry manifest:full-path="meta.xml" manifest:media-type="text/xml"/>${pics.map(([n]) => `<manifest:file-entry manifest:full-path="${n}" manifest:media-type="image/${n.split('.').pop().replace('jpg', 'jpeg')}"/>`).join('')}</manifest:manifest>`);
  z.file('content.xml', content); z.file('styles.xml', styles); z.file('meta.xml', meta);
  for (const [n, b] of pics) z.file(n, b);
  return z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', mimeType: 'application/vnd.oasis.opendocument.text' });
}

// ---------- ODT/ODP → HTML (texto, títulos, listas, tablas e imágenes) ----------
async function fromOdf(buf) {
  const JSZip = require('jszip'); const z = await JSZip.loadAsync(buf);
  const xml = await z.file('content.xml').async('string');
  const imgs = {};
  for (const n of Object.keys(z.files)) if (/^Pictures\//.test(n)) imgs[n] = 'data:image/' + n.split('.').pop().replace('jpg', 'jpeg').replace('svm', 'png') + ';base64,' + (await z.file(n).async('base64'));
  // estilos automáticos con negrita/cursiva
  const bold = new Set(), ital = new Set();
  for (const m of xml.matchAll(/<style:style style:name="([^"]+)"[^>]*>([\s\S]*?)<\/style:style>/g)) { if (/fo:font-weight="bold"/.test(m[2])) bold.add(m[1]); if (/fo:font-style="italic"/.test(m[2])) ital.add(m[1]); }
  const d = domino.createDocument('<x>' + xml.replace(/<\?xml[^>]*>/, '').replace(/<(\/?)([a-z]+):([a-z-]+)/g, '<$1$2-$3') + '</x>');
  const conv = n => {
    let o = '';
    for (const c of n.childNodes) {
      if (c.nodeType === 3) { o += esc(c.nodeValue); continue; }
      if (c.nodeType !== 1) continue;
      const t = c.tagName.toLowerCase(), sty = c.getAttribute('text:style-name') || c.getAttribute('text-style-name');
      if (t === 'text-h') o += `<h${c.getAttribute('text:outline-level') || 2}>${conv(c)}</h${c.getAttribute('text:outline-level') || 2}>`;
      else if (t === 'text-p') o += `<p>${conv(c)}</p>`;
      else if (t === 'text-span') { let s = conv(c); if (bold.has(sty)) s = `<b>${s}</b>`; if (ital.has(sty)) s = `<i>${s}</i>`; o += s; }
      else if (t === 'text-list') o += `<ul>${conv(c)}</ul>`;
      else if (t === 'text-list-item') o += `<li>${conv(c).replace(/^<p>|<\/p>$/g, '')}</li>`;
      else if (t === 'text-line-break') o += '<br>';
      else if (t === 'text-tab') o += '\t';
      else if (t === 'text-s') o += ' '.repeat(+(c.getAttribute('text:c') || 1));
      else if (t === 'text-a') o += `<a href="${esc(c.getAttribute('xlink:href') || '')}">${conv(c)}</a>`;
      else if (t === 'table-table') o += `<table>${conv(c)}</table>`;
      else if (t === 'table-table-row') o += `<tr>${conv(c)}</tr>`;
      else if (t === 'table-table-cell') o += `<td>${conv(c)}</td>`;
      else if (t === 'draw-image') { const h = c.getAttribute('xlink:href'); if (imgs[h]) o += `<img src="${imgs[h]}">`; }
      else if (t === 'draw-page') o += `<section class="pg"><h2>${esc(c.getAttribute('draw:name') || '')}</h2>${conv(c)}</section>`;
      else if (/^(office-automatic-styles|office-font-face-decls|office-scripts|text-sequence-decls|presentation-notes|office-forms)$/.test(t)) continue;
      else o += conv(c);
    }
    return o;
  };
  return conv(d.querySelector('x') || d.body);
}

module.exports = { esc, wrap, bodyOf, titleOf, dom, toText, fromText, toRtf, fromRtf, toOdt, fromOdf, CSS };
