'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Leer por dentro archivos de Office y OpenDocument sin tener Office: texto de diapositivas e imágenes que traen.
const fs = require('fs'), path = require('path');
const { register } = require('./registry');
const H = require('./html');

async function pptxToHtml(buf) {
  const JSZip = require('jszip'); const z = await JSZip.loadAsync(buf);
  const slides = Object.keys(z.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => +a.match(/\d+/)[0] - +b.match(/\d+/)[0]);
  let html = '';
  for (const [i, s] of slides.entries()) {
    const x = await z.file(s).async('string');
    const paras = [...x.matchAll(/<a:p>([\s\S]*?)<\/a:p>/g)].map(m => [...m[1].matchAll(/<a:t>([^<]*)<\/a:t>/g)].map(t => t[1]).join('')).filter(t => t.trim());
    // las notas se ubican por el vínculo de la diapositiva, no por su número
    const rels = z.file(s.replace('slides/', 'slides/_rels/') + '.rels'); const nt = rels ? (/Target="\.\.\/notesSlides\/([^"]+)"/.exec(await rels.async('string')) || [])[1] : null;
    const notesF = nt ? z.file('ppt/notesSlides/' + nt) : null;
    const notes = notesF ? [...(await notesF.async('string')).matchAll(/<a:t>([^<]*)<\/a:t>/g)].map(m => m[1]).filter(t => t.trim() && !/^\d+$/.test(t)) : [];
    const dec = t => t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
    html += `<section class="pg"><h2>Diapositiva ${i + 1}${paras[0] ? ' · ' + H.esc(dec(paras[0])) : ''}</h2>${paras.slice(1).map(p => `<p>${H.esc(dec(p))}</p>`).join('')}${notes.length ? `<blockquote><b>Notas:</b> ${H.esc(dec(notes.join(' ')))}</blockquote>` : ''}</section>\n`;
  }
  return html;
}

const ZIPPED = ['docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp', 'epub', 'pages', 'numbers', 'key'];
register({
  id: 'extract-media', label: 'Imágenes y videos que trae', ext: 'carpeta', group: 'Extraer', needs: 'js', folder: true, from: f => ZIPPED.includes(f), hint: 'Saca las fotos sin pérdida',
  async run(ctx) {
    const z = await require('jszip').loadAsync(fs.readFileSync(ctx.src));
    const media = Object.keys(z.files).filter(n => !z.files[n].dir && /\.(png|jpe?g|gif|bmp|tiff?|svg|webp|emf|wmf|mp4|mov|m4v|wmv|avi|mp3|wav|m4a|heic)$/i.test(n) && !/thumbnail|preview|QuickLook/i.test(n));
    if (!media.length) throw new Error('No trae imágenes ni videos adentro.');
    const dir = ctx.outDir('medios'); const used = new Set();
    for (const n of media) { let b = path.basename(n); while (used.has(b.toLowerCase())) b = '_' + b; used.add(b.toLowerCase()); fs.writeFileSync(path.join(dir, b), await z.file(n).async('nodebuffer')); }
    return [dir];
  },
});

module.exports = { pptxToHtml };
