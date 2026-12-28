// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Trabajador oculto de Emil: dibuja páginas de PDF y SVG con el motor del navegador.
import * as pdfjs from './vendor/pdfjs/pdf.mjs';
pdfjs.GlobalWorkerOptions.workerSrc = './vendor/pdfjs/pdf.worker.mjs';

const toBuf = (canvas, type, q) => new Promise(r => canvas.toBlob(b => b.arrayBuffer().then(a => r(new Uint8Array(a))), type, q));

async function pdf({ data, fmt, scale, pages }) {
  const doc = await pdfjs.getDocument({ data, cMapUrl: './vendor/pdfjs/cmaps/', cMapPacked: true, standardFontDataUrl: './vendor/pdfjs/standard_fonts/', isEvalSupported: false }).promise;
  const list = pages && pages.length ? pages : Array.from({ length: doc.numPages }, (_, i) => i + 1);
  const out = [];
  for (const [k, n] of list.entries()) {
    const pg = await doc.getPage(n); const vp = pg.getViewport({ scale: Math.min(scale, 6000 / Math.max(pg.view[2], pg.view[3])) });
    const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await pg.render({ canvasContext: ctx, viewport: vp, background: 'white' }).promise;
    out.push(await toBuf(c, fmt === 'jpg' ? 'image/jpeg' : 'image/png', 0.92));
    pg.cleanup(); c.width = c.height = 0;
    this && this.progress && this.progress(k + 1, list.length);
  }
  await doc.destroy();
  return out;
}
async function svg({ svg, width }) {
  const blob = new Blob([svg], { type: 'image/svg+xml' }); const url = URL.createObjectURL(blob);
  try {
    const img = new Image(); img.decoding = 'sync';
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('El SVG tiene errores y no se puede dibujar.')); img.src = url; });
    let w = img.naturalWidth || 1000, h = img.naturalHeight || 1000;
    if (!img.naturalWidth) { const m = /viewBox="[\d.\s-]+?\s([\d.]+)\s([\d.]+)"/.exec(svg); if (m) { w = +m[1]; h = +m[2]; } }
    const target = width || Math.max(w, Math.min(2048, w * 2)); const s = target / w;
    const c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await toBuf(c, 'image/png');
  } finally { URL.revokeObjectURL(url); }
}
window.W.onJob(async (id, kind, payload) => {
  try {
    const ctx = { progress: (i, n) => window.W.progress(id, i, n) };
    const r = kind === 'pdf' ? await pdf.call(ctx, payload) : await svg(payload);
    window.W.done(id, null, r);
  } catch (e) { window.W.done(id, (e && e.message) || String(e)); }
});
