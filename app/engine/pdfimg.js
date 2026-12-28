'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Puentes entre imagen, vector y PDF.
const fs = require('fs'), path = require('path');
const FF = require('./ffmpeg');
const { register } = require('./registry');
const { imageTo, imageSources } = require('./media');

// ---------- fuente rasterizada: cualquier imagen → PNG que el motor entienda ----------
async function rasterSource(ctx) {
  const f = ctx.fmt, src = ctx.src;
  if (f === 'psd') return psdToPng(ctx);
  if (f === 'raw') return rawPreview(ctx);
  if (f === 'svg' || f === 'svgz') { const p = path.join(ctx.tmp, 'svg.png'); fs.writeFileSync(p, await ctx.helpers.svgToPng(svgText(src), { width: +ctx.opts.svgW || 0 })); return p; }
  if (f === 'ai' || f === 'pdf') { const [b] = await ctx.helpers.pdfToImages(src, { fmt: 'png', scale: 2, pages: [1] }); const p = path.join(ctx.tmp, 'p1.png'); fs.writeFileSync(p, b); return p; }
  return src;
}
const svgText = src => { const b = fs.readFileSync(src); return (b[0] === 0x1f && b[1] === 0x8b ? require('zlib').gunzipSync(b) : b).toString('utf8'); };

async function psdToPng(ctx) {
  const AG = require('ag-psd'); const { readPsd } = AG;
  // sin lienzo de navegador: los píxeles se arman a mano
  AG.initializeCanvas(() => { throw new Error('sin lienzo'); }, (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }));
  const psd = readPsd(fs.readFileSync(ctx.src), { useImageData: true, skipLayerImageData: true, skipThumbnail: true });
  const im = psd.imageData; if (!im) throw new Error('Este PSD no guardó la imagen combinada («Maximizar compatibilidad» estaba apagado al guardarlo).');
  const p = path.join(ctx.tmp, 'psd.png');
  await FF.exec(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${im.width}x${im.height}`, '-i', 'pipe:0', '-frames:v', '1', p], { input: Buffer.from(im.data.buffer, im.data.byteOffset, im.data.byteLength) });
  return p;
}

// RAW de cámara: el DNG lo lee el motor; los demás traen adentro un JPG grande (la vista previa de la cámara)
async function rawPreview(ctx) {
  const b = fs.readFileSync(ctx.src);
  let best = null;
  for (let i = 0; i < b.length - 3; i++) {
    if (b[i] === 0xff && b[i + 1] === 0xd8 && b[i + 2] === 0xff) {
      const e = b.indexOf(Buffer.from([0xff, 0xd9]), i + 3);
      // buscar el final más probable: el último FFD9 antes del siguiente JPG
      let end = -1, j = i + 3; while (true) { const k = b.indexOf(Buffer.from([0xff, 0xd9]), j); if (k < 0) break; end = k; const nx = b.indexOf(Buffer.from([0xff, 0xd8, 0xff]), j); if (nx > 0 && nx < k) break; j = k + 2; if (k - i > 60e6) break; }
      if (end > i && (!best || end - i > best[1] - best[0])) best = [i, end + 2];
      if (end > i) i = end;
    }
  }
  if (best && best[1] - best[0] > 200000) { const p = path.join(ctx.tmp, 'raw.jpg'); fs.writeFileSync(p, b.slice(best[0], best[1])); return p; }
  if (/\.dng$/i.test(ctx.src)) return ctx.src;
  throw new Error('Este RAW no trae una vista previa grande. Revélalo primero en Margo y exporta desde ahí.');
}

// ---------- PDF desde imágenes ----------
async function imagesToPdf(files, o = {}) {
  const { PDFDocument } = require('pdf-lib');
  const doc = await PDFDocument.create(); doc.setCreator('Emil · the empire'); doc.setProducer('Emil');
  const PAGE = { A4: [595.28, 841.89], Carta: [612, 792], Oficio: [612, 1008] }[o.page] || null;
  for (const f of files) {
    const b = fs.readFileSync(f); const isJpg = b[0] === 0xff && b[1] === 0xd8; const im = isJpg ? await doc.embedJpg(b) : await doc.embedPng(b);
    let pw = im.width * 0.75, ph = im.height * 0.75;
    if (PAGE) { let [W, Hh] = PAGE; if ((o.orient === 'horizontal') || (o.orient !== 'vertical' && im.width > im.height)) [W, Hh] = [Hh, W]; const m = 28, s = Math.min((W - 2 * m) / pw, (Hh - 2 * m) / ph, 1); const page = doc.addPage([W, Hh]); page.drawImage(im, { x: (W - pw * s) / 2, y: (Hh - ph * s) / 2, width: pw * s, height: ph * s }); }
    else { const page = doc.addPage([pw, ph]); page.drawImage(im, { x: 0, y: 0, width: pw, height: ph }); }
  }
  return Buffer.from(await doc.save());
}
// cualquier imagen → JPG o PNG listo para el PDF
async function toEmbeddable(ctx, src, fmt) {
  if (['jpg', 'png'].includes(fmt) && src === ctx.src) { const b = fs.readFileSync(src); if ((b[0] === 0xff && b[1] === 0xd8) || b.readUInt32BE(0) === 0x89504e47) return src; }
  const p = path.join(ctx.tmp, 'emb' + Math.random().toString(36).slice(2, 7) + '.png');
  await imageTo(Object.assign({}, ctx, { opts: Object.assign({}, ctx.opts, { maxSide: ctx.opts.maxSide }) }), 'png', src, p);
  return p;
}
register({
  id: 'img-pdf', label: 'PDF', ext: 'pdf', group: 'PDF', opts: 'imgpdf', needs: 'ffmpeg', merge: true, hint: 'Una o todas en un PDF',
  from: f => imageSources(f) && !['svg', 'svgz'].includes(f),
  async run(ctx) { const src = await ctx.rasterSource(); const e = await toEmbeddable(ctx, src, src === ctx.src ? ctx.fmt : 'png'); const o = ctx.out('pdf'); fs.writeFileSync(o, await imagesToPdf([e], ctx.opts)); return [o]; },
  async runMerged(ctxs, out) { const files = []; for (const c of ctxs) { const src = await c.rasterSource(); files.push(await toEmbeddable(c, src, src === c.src ? c.fmt : 'png')); c.progress(1); } fs.writeFileSync(out, await imagesToPdf(files, ctxs[0].opts)); return [out]; },
});

// ---------- ICO ----------
async function icoFrom(ctx) {
  const src = await ctx.rasterSource(); const sizes = [16, 24, 32, 48, 64, 128, 256]; const pngs = [];
  for (const s of sizes) { const p = path.join(ctx.tmp, `ico${s}.png`); await FF.exec(['-i', src, '-vf', `scale=${s}:${s}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${s}:${s}:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba`, '-frames:v', '1', p], { signal: ctx.signal }); pngs.push([s, fs.readFileSync(p)]); }
  const head = Buffer.alloc(6 + 16 * pngs.length); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let off = head.length; pngs.forEach(([s, b], i) => { const o = 6 + i * 16; head[o] = s >= 256 ? 0 : s; head[o + 1] = s >= 256 ? 0 : s; head[o + 2] = 0; head[o + 3] = 0; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(b.length, o + 8); head.writeUInt32LE(off, o + 12); off += b.length; });
  const o = ctx.out('ico'); fs.writeFileSync(o, Buffer.concat([head, ...pngs.map(x => x[1])])); return [o];
}
register({ id: 'img-ico', label: 'Ícono de Windows (ICO)', ext: 'ico', group: 'Imagen', needs: 'ffmpeg', from: f => imageSources(f) && f !== 'ico', hint: '7 tamaños, de 16 a 256', run: icoFrom });

// ---------- imagen → SVG (vectorizar) ----------
register({
  id: 'img-svg', label: 'SVG (vectorizado)', ext: 'svg', group: 'Vector', opts: 'trace', needs: 'ffmpeg', from: f => imageSources(f) && !['svg', 'svgz'].includes(f), hint: 'Dibujos y logos',
  async run(ctx) {
    const src = await ctx.rasterSource(); const info = await FF.probe(src); let w = info.w, h = info.h; const m = 1600; if (Math.max(w, h) > m) { const s = m / Math.max(w, h); w = Math.round(w * s); h = Math.round(h * s); }
    const raw = path.join(ctx.tmp, 'trace.rgba'); await FF.exec(['-i', src, '-vf', `scale=${w}:${h}:flags=lanczos,format=rgba`, '-frames:v', '1', '-f', 'rawvideo', raw], { signal: ctx.signal });
    const T = require('imagetracerjs');
    const preset = { colores: { numberofcolors: 16, ltres: 1, qtres: 1, pathomit: 8 }, detalle: { numberofcolors: 32, ltres: 0.5, qtres: 0.5, pathomit: 2 }, logo: { numberofcolors: 6, ltres: 1, qtres: 1, pathomit: 12, blurradius: 2 }, 'blanco y negro': { numberofcolors: 2, colorsampling: 0, pathomit: 8 } }[ctx.opts.trace || 'colores'];
    const svg = T.imagedataToSVG({ width: w, height: h, data: new Uint8ClampedArray(fs.readFileSync(raw)) }, Object.assign({ viewbox: true, strokewidth: 0, linefilter: true, roundcoords: 1 }, preset));
    const o = ctx.out('svg'); fs.writeFileSync(o, svg.replace('<svg ', '<svg xmlns:emil="https://theempire.tech/emil" ')); return [o];
  },
});

// ---------- SVG → imagen y PDF ----------
for (const to of ['png', 'jpg', 'webp']) register({
  id: 'svg-' + to, dest: 'img-' + to, label: to.toUpperCase() === 'JPG' ? 'JPG' : to === 'webp' ? 'WebP' : 'PNG', ext: to, group: 'Imagen', opts: 'svg', needs: 'ffmpeg', from: f => f === 'svg' || f === 'svgz',
  async run(ctx) { const src = await ctx.rasterSource(); if (to === 'png' && !ctx.opts.maxSide && !+ctx.opts.pct && !ctx.opts.frame) { const o = ctx.out('png'); fs.copyFileSync(src, o); return [o]; } return [await imageTo(ctx, to, src)]; },
});
register({ id: 'svg-pdf', label: 'PDF (sigue siendo vector)', ext: 'pdf', group: 'PDF', needs: 'js', from: f => f === 'svg' || f === 'svgz',
  async run(ctx) { const o = ctx.out('pdf'); fs.writeFileSync(o, await ctx.helpers.svgToPdf(svgText(ctx.src))); return [o]; } });
register({ id: 'svgz-svg', label: 'SVG', ext: 'svg', group: 'Vector', needs: 'js', from: f => f === 'svgz', async run(ctx) { const o = ctx.out('svg'); fs.writeFileSync(o, svgText(ctx.src)); return [o]; } });
register({ id: 'svg-svgz', label: 'SVG comprimido (SVGZ)', ext: 'svgz', group: 'Vector', needs: 'js', from: f => f === 'svg', async run(ctx) { const o = ctx.out('svgz'); fs.writeFileSync(o, require('zlib').gzipSync(fs.readFileSync(ctx.src), { level: 9 })); return [o]; } });

// ---------- PDF → páginas en imagen ----------
for (const to of ['png', 'jpg', 'webp']) register({
  id: 'pdf-' + to, label: 'Páginas en ' + (to === 'webp' ? 'WebP' : to.toUpperCase()), ext: to, group: 'Imagen', opts: 'pdfimg', needs: 'js', folder: true, from: f => f === 'pdf' || f === 'ai',
  async run(ctx) {
    const dpi = +ctx.opts.dpi || 150; const imgs = await ctx.helpers.pdfToImages(ctx.src, { fmt: to === 'jpg' ? 'jpg' : 'png', scale: dpi / 72, onPage: (i, n) => ctx.progress(i / n * (to === 'webp' ? 0.6 : 1)) });
    const base = ctx.baseName;
    if (imgs.length === 1) { const o = ctx.out(to); if (to === 'webp') { const t = path.join(ctx.tmp, 'p.png'); fs.writeFileSync(t, imgs[0]); await imageTo(ctx, 'webp', t, o); } else fs.writeFileSync(o, imgs[0]); return [o]; }
    const dir = ctx.outDir('paginas');
    for (let i = 0; i < imgs.length; i++) { const n = path.join(dir, `${base}_pagina_${String(i + 1).padStart(3, '0')}.${to}`); if (to === 'webp') { const t = path.join(ctx.tmp, 'p' + i + '.png'); fs.writeFileSync(t, imgs[i]); await imageTo(ctx, 'webp', t, n); ctx.progress(0.6 + 0.4 * (i + 1) / imgs.length); } else fs.writeFileSync(n, imgs[i]); }
    return [dir];
  },
});
register({ id: 'ai-pdf', label: 'PDF', ext: 'pdf', group: 'PDF', needs: 'js', from: f => f === 'ai', hint: 'El .ai compatible ya es un PDF por dentro', async run(ctx) { const b = fs.readFileSync(ctx.src); if (b.slice(0, 5).toString() !== '%PDF-') throw new Error('Este .ai no se guardó «compatible con PDF». Ábrelo en Vincent o en Illustrator y guárdalo con esa opción.'); const o = ctx.out('pdf'); fs.writeFileSync(o, b); return [o]; } });
register({ id: 'pdf-merge', label: 'Unir en un solo PDF', ext: 'pdf', group: 'PDF', needs: 'js', merge: true, mergeOnly: true, from: f => f === 'pdf', hint: 'Todos los PDF de la lista, en orden',
  async run(ctx) { const o = ctx.out('pdf'); fs.copyFileSync(ctx.src, o); return [o]; },
  async runMerged(ctxs, out) { const { PDFDocument } = require('pdf-lib'); const doc = await PDFDocument.create(); for (const c of ctxs) { const s = await PDFDocument.load(fs.readFileSync(c.src), { ignoreEncryption: true }); for (const p of await doc.copyPages(s, s.getPageIndices())) doc.addPage(p); c.progress(1); } fs.writeFileSync(out, await doc.save()); return [out]; } });

module.exports = { rasterSource, imagesToPdf };
