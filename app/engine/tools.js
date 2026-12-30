'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Emil 1.1 · herramientas nuevas
// Video: recortar con precisión, quemar subtítulos, unir videos. Imagen: cambiar tamaño por lote, quitar EXIF y GPS.
// PDF e imágenes escaneadas: OCR local (español e inglés incluidos) a PDF con texto, Word o TXT.
// Comprimidos: 7z, ZIP con contraseña (AES-256) y 7z con contraseña (también cifra los nombres); abrir 7z, RAR y ZIP con contraseña.
const fs = require('fs'), path = require('path'), os = require('os');
const FF = require('./ffmpeg');
const { register } = require('./registry');
const { VIDEO_IN, AUDIO_IN, IMG_IN, imageSources, imageTo } = require('./media');

const isV = f => VIDEO_IN.includes(f);
const passErr = m => Object.assign(new Error(m || 'Este comprimido tiene contraseña. Escríbela en «Contraseña» y vuelve a transmutar.'), { code: 'PASS' });

// ---------- VIDEO: recorte exacto ----------
register({
  id: 'v-cut', label: 'Recortar (entrada y salida exactas)', ext: 'mp4', group: 'Video', opts: 'cut', needs: 'ffmpeg', hint: 'Marca la entrada y la salida mirando el video',
  from: isV,
  async run(ctx) {
    const o = ctx.opts, info = await FF.probe(ctx.src), a = Math.max(0, +o.start || 0), b = +o.end > a ? Math.min(+o.end, info.dur || +o.end) : info.dur;
    if (!(b > a)) throw new Error('La salida tiene que quedar después de la entrada.');
    const keep = ['mp4', 'mov', 'mkv', 'webm'].includes(ctx.fmt) ? ctx.fmt : 'mp4', out = ctx.out(keep), dur = b - a;
    if (o.mode === 'rapido') { // sin recodificar: instantáneo, empieza en el fotograma clave más cercano
      await FF.exec(['-ss', a.toFixed(3), '-i', ctx.src, '-t', dur.toFixed(3), '-map', '0:v:0', '-map', '0:a?', '-c', 'copy', '-avoid_negative_ts', 'make_zero', ...(keep === 'mp4' || keep === 'mov' ? ['-movflags', '+faststart'] : []), out], { dur, onProgress: ctx.progress, signal: ctx.signal });
      return [out];
    }
    const c = await FF.caps(), plan = FF.videoPlan(c, keep, { q: o.q || 'alta' }, info);
    await FF.exec(['-ss', a.toFixed(3), '-i', ctx.src, '-t', dur.toFixed(3), '-map', '0:v:0', ...(info.hasAudio ? ['-map', '0:a:0?'] : []), ...(plan.vf && plan.vf.length ? ['-vf', plan.vf.join(',')] : []), ...plan.v, ...(info.hasAudio ? plan.a : ['-an']), ...(plan.extra || []), out], { dur, onProgress: ctx.progress, signal: ctx.signal });
    return [out];
  },
});

// ---------- AUDIO: recorte de un tramo, en el mismo formato (Transmutador 1.4) ----------
register({
  id: 'a-cut', label: 'Recortar el tramo (mismo formato)', ext: 'mp3', group: 'Audio', opts: 'cut', needs: 'ffmpeg', hint: 'Marca el inicio y el final mirando la onda',
  from: f => AUDIO_IN.includes(f),
  async run(ctx) {
    const o = ctx.opts, info = await FF.probe(ctx.src); if (!info.hasAudio) throw new Error('Este archivo no tiene sonido.');
    const a = Math.max(0, +o.start || 0), b = +o.end > a ? Math.min(+o.end, info.dur || +o.end) : info.dur;
    if (!(b > a)) throw new Error('El final tiene que quedar después del inicio.');
    if (!a && !(+o.end) ) throw new Error('Marca el inicio o el final del tramo que quieres conservar.');
    const to = FF.AUDIO_OUT[ctx.fmt] ? ctx.fmt : 'mp3', ext = FF.AUDIO_OUT[to] || 'mp3', out = ctx.out(ext, ' - tramo'), dur = b - a;
    const tail = to === 'mp3' ? ['-id3v2_version', '3', '-write_xing', '1'] : [];
    if (o.mode === 'rapido') { // sin recodificar: instantáneo, sin pérdida
      await FF.exec(['-ss', a.toFixed(3), '-i', ctx.src, '-t', dur.toFixed(3), '-map', `0:a:${info.aidx || 0}`, '-vn', '-c:a', 'copy', '-map_metadata', '0', ...tail, out], { dur, onProgress: ctx.progress, signal: ctx.signal });
      return [out];
    }
    const c = await FF.caps(); const enc = FF.audioEnc(c, to, o.q || 'alta');
    await FF.exec(['-ss', a.toFixed(3), '-i', ctx.src, '-t', dur.toFixed(3), '-map', `0:a:${info.aidx || 0}`, '-vn', ...enc, '-map_metadata', '0', ...tail, out], { dur, onProgress: ctx.progress, signal: ctx.signal });
    return [out];
  },
});

// ---------- VIDEO: quemar subtítulos ----------
function findSubs(src, given) {
  if (given && fs.existsSync(given)) return given;
  const d = path.dirname(src), b = path.basename(src).replace(/\.[^.]+$/, '');
  for (const e of ['srt', 'ass', 'ssa', 'vtt']) for (const n of [b + '.' + e, b + '.es.' + e, b + '.spa.' + e]) { const p = path.join(d, n); if (fs.existsSync(p)) return p; }
  return null;
}
register({
  id: 'v-burn', label: 'Quemar subtítulos en el video', ext: 'mp4', group: 'Video', opts: 'burn', needs: 'ffmpeg', hint: 'Los subtítulos quedan dibujados para siempre',
  from: isV, cap: c => c.filters.has('subtitles'),
  async run(ctx) {
    const o = ctx.opts, sp = findSubs(ctx.src, o.subs); if (!sp) throw new Error('No encontré el archivo de subtítulos. Elígelo en «Subtítulos» o ponlo junto al video con el mismo nombre (.srt, .ass o .vtt).');
    const ext = path.extname(sp).toLowerCase(), local = path.join(ctx.tmp, 'subs' + (ext === '.vtt' ? '.vtt' : ext)); fs.copyFileSync(sp, local);
    const esc = p => p.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
    const size = +o.size || 22, style = ext === '.ass' || ext === '.ssa' ? '' : `:force_style='Fontname=Arial,Fontsize=${size},PrimaryColour=&H00FFFFFF,OutlineColour=&H80000000,BorderStyle=${o.box ? 3 : 1},Outline=${o.box ? 6 : 2},Shadow=0,MarginV=${+o.margin || 24}${o.top ? ',Alignment=8' : ''}'`;
    const info = await FF.probe(ctx.src), c = await FF.caps(), plan = FF.videoPlan(c, 'mp4', { q: o.q || 'alta' }, info), out = ctx.out('mp4');
    await FF.exec(['-i', ctx.src, '-map', '0:v:0', ...(info.hasAudio ? ['-map', '0:a:0?'] : []), '-vf', `subtitles='${esc(local)}'${style}`, ...plan.v, ...(info.hasAudio ? ['-c:a', 'copy'] : ['-an']), '-movflags', '+faststart', out], { dur: info.dur, onProgress: ctx.progress, signal: ctx.signal }).catch(async e => {
      if (e.cancelled || !info.hasAudio) throw e; // si el audio no cabe en MP4 tal cual, se transmuta
      await FF.exec(['-i', ctx.src, '-map', '0:v:0', '-map', '0:a:0?', '-vf', `subtitles='${esc(local)}'${style}`, ...plan.v, ...plan.a, '-movflags', '+faststart', out], { dur: info.dur, onProgress: ctx.progress, signal: ctx.signal });
    });
    return [out];
  },
});

// ---------- VIDEO: unir ----------
register({
  id: 'v-join', label: 'Unir videos en uno', ext: 'mp4', group: 'Video', opts: 'join', needs: 'ffmpeg', merge: true, hint: 'Uno detrás de otro, en el orden de la lista',
  from: isV,
  async run(ctx) { const out = ctx.out('mp4'); await FF.exec(['-i', ctx.src, '-map', '0:v:0', '-map', '0:a?', '-c', 'copy', '-movflags', '+faststart', out], { signal: ctx.signal }); return [out]; },
  async runMerged(ctxs, out) {
    const o = ctxs[0].opts || {}, infos = []; for (const c of ctxs) infos.push(await FF.probe(c.src));
    const same = infos.every(i => i.vcodec === infos[0].vcodec && i.w === infos[0].w && i.h === infos[0].h && Math.abs((i.fps || 0) - (infos[0].fps || 0)) < 0.01 && i.hasAudio === infos[0].hasAudio && i.acodec === infos[0].acodec);
    const total = infos.reduce((s, i) => s + (i.dur || 0), 0), prog = ctxs[0].progress, signal = ctxs[0].signal;
    if (o.recode !== true && same && ['h264', 'hevc', 'mpeg4', 'av1'].includes(infos[0].vcodec)) { // sin recodificar: rápido y sin pérdida
      const list = path.join(ctxs[0].tmp, 'lista.txt'); fs.writeFileSync(list, ctxs.map(c => `file '${c.src.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'));
      await FF.exec(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', out], { dur: total, onProgress: prog, signal }); return [out];
    }
    // recodificando: todos al tamaño y cuadros del primero (con bandas si la proporción cambia)
    const W = Math.round((infos[0].w || 1280) / 2) * 2, H = Math.round((infos[0].h || 720) / 2) * 2, fps = Math.round(infos[0].fps || 30) || 30, anyA = infos.some(i => i.hasAudio);
    const args = [], parts = []; ctxs.forEach(c => args.push('-i', c.src));
    let fc = ''; infos.forEach((inf, i) => {
      fc += `[${i}:v:0]scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${fps},format=yuv420p[v${i}];`;
      if (anyA) fc += inf.hasAudio ? `[${i}:a:0]aresample=48000,aformat=channel_layouts=stereo[a${i}];` : `anullsrc=r=48000:cl=stereo,atrim=duration=${(inf.dur || 1).toFixed(3)}[a${i}];`;
      parts.push(`[v${i}]` + (anyA ? `[a${i}]` : ''));
    });
    fc += `${parts.join('')}concat=n=${ctxs.length}:v=1:a=${anyA ? 1 : 0}[v]${anyA ? '[a]' : ''}`;
    const c = await FF.caps(), plan = FF.videoPlan(c, 'mp4', { q: o.q || 'alta' }, infos[0]);
    await FF.exec([...args, '-filter_complex', fc, '-map', '[v]', ...(anyA ? ['-map', '[a]'] : []), ...plan.v, ...(anyA ? ['-c:a', 'aac', '-b:a', '192k'] : ['-an']), '-movflags', '+faststart', out], { dur: total, onProgress: prog, signal });
    return [out];
  },
});

// ---------- IMAGEN: cambiar tamaño por lote ----------
const SAME = f => ['jpg', 'png', 'webp', 'bmp', 'tiff', 'gif', 'avif', 'tga', 'qoi'].includes(f) ? f : 'jpg';
register({
  id: 'img-resize', label: 'Cambiar tamaño (mismo formato)', ext: 'jpg', group: 'Imagen', opts: 'resize', needs: 'ffmpeg', hint: 'Lado mayor, ancho, alto o porcentaje',
  from: f => imageSources(f),
  async run(ctx) {
    const o = ctx.opts, v = +o.value || 1920, mode = o.mode || 'largo', to = SAME(ctx.fmt);
    ctx.opts = Object.assign({}, o, { maxSide: mode === 'largo' ? v : 0, pct: mode === 'pct' ? v : 0, rw: mode === 'ancho' ? v : 0, rh: mode === 'alto' ? v : 0, up: !!o.up });
    if (!v) throw new Error('Escribe la medida nueva.');
    const suffix = o.suffix === false || o.suffix === 'no' ? '' : ' - ' + (mode === 'pct' ? v + '%' : v + 'px');
    const out = ctx.out(to === 'tiff' ? 'tif' : to, suffix); return [await imageTo(ctx, to, null, out)];
  },
});

// ---------- IMAGEN: quitar el fondo (1.4.1) ----------
// La máscara la arma la persona en el editor (cuentagotas + pincel) y llega como PNG en escala de grises por archivo.
// Para los demás archivos del lote se quitan los colores elegidos en toda la imagen.
register({
  id: 'img-nobg', label: 'Quitar el fondo (PNG)', ext: 'png', group: 'Imagen', opts: 'nobg', needs: 'ffmpeg', hint: 'Cuentagotas para elegir el color y pincel para corregir',
  from: f => imageSources(f),
  async run(ctx) {
    const o = ctx.opts || {}, src0 = await ctx.rasterSource();
    const norm = path.join(ctx.tmp, 'nobg-src.png'); await FF.exec(['-i', src0, '-frames:v', '1', '-pix_fmt', 'rgba', '-c:v', 'png', '-update', '1', norm], { signal: ctx.signal });
    const out = ctx.out('png', o.suffix === 'no' ? '' : ' - sin fondo');
    let masks = {}; try { masks = typeof o.masks === 'string' ? JSON.parse(o.masks || '{}') : (o.masks || {}); } catch { }
    const key = Object.keys(masks).find(k => k.toLowerCase() === String(ctx.src).toLowerCase());
    if (key && /^data:image\/png;base64,/.test(masks[key])) {
      const mp = path.join(ctx.tmp, 'mascara.png'); fs.writeFileSync(mp, Buffer.from(masks[key].split(',')[1], 'base64'));
      await FF.exec(['-i', norm, '-i', mp, '-filter_complex', '[1:v]format=gray[m0];[m0][0:v]scale2ref=flags=bicubic[m][c];[c]format=rgba[c2];[c2][m]alphamerge,format=rgba[o]', '-map', '[o]', '-frames:v', '1', '-c:v', 'png', '-update', '1', out], { signal: ctx.signal });
      return [out];
    }
    let colors = []; try { colors = JSON.parse(o.colors || '[]'); } catch { }
    if (!colors.length) throw new Error('Abre el editor de fondo y elige con el cuentagotas el color que quieres quitar.');
    const sim = Math.max(0.01, Math.min(0.9, (+o.tol || 18) / 100)), blend = Math.max(0, Math.min(0.5, (+o.feather || 1) * 0.04));
    const hex = c => '0x' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
    const vf = ['format=rgba', ...colors.map(c => `colorkey=color=${hex(c)}:similarity=${sim.toFixed(3)}:blend=${blend.toFixed(3)}`)].join(',');
    await FF.exec(['-i', norm, '-vf', vf, '-frames:v', '1', '-c:v', 'png', '-update', '1', out], { signal: ctx.signal });
    return [out];
  },
});

// ---------- IMAGEN: quitar EXIF, GPS y demás datos ----------
function cleanJpeg(b, keepOrient) {
  if (b[0] !== 0xff || b[1] !== 0xd8) throw new Error('No es un JPG válido');
  let orient = 1; const parts = [b.slice(0, 2)]; let i = 2;
  while (i < b.length - 4) {
    if (b[i] !== 0xff) break; const mk = b[i + 1]; if (mk === 0xda) { parts.push(b.slice(i)); i = b.length; break; }
    const len = b.readUInt16BE(i + 2), seg = b.slice(i, i + 2 + len);
    if (mk === 0xe1 && seg.slice(4, 10).toString('latin1') === 'Exif\0\0') { const t = seg.slice(10), le = t.toString('latin1', 0, 2) === 'II', u16 = o => le ? t.readUInt16LE(o) : t.readUInt16BE(o), u32 = o => le ? t.readUInt32LE(o) : t.readUInt32BE(o); try { const ifd = u32(4), n = u16(ifd); for (let k = 0; k < n; k++) { const e = ifd + 2 + k * 12; if (u16(e) === 0x0112) orient = u16(e + 8); } } catch { } }
    const drop = (mk >= 0xe1 && mk <= 0xef && mk !== 0xe2) || mk === 0xfe; // EXIF, XMP, IPTC, comentarios… (se queda el perfil de color)
    if (!drop) parts.push(seg); i += 2 + len;
  }
  if (keepOrient && orient > 1 && orient <= 8) { const t = Buffer.alloc(26); t.write('MM\0*', 0, 'latin1'); t.writeUInt32BE(8, 4); t.writeUInt16BE(1, 8); t.writeUInt16BE(0x0112, 10); t.writeUInt16BE(3, 12); t.writeUInt32BE(1, 14); t.writeUInt16BE(orient, 18); t.writeUInt32BE(0, 22); const app1 = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), t]); const h = Buffer.alloc(4); h[0] = 0xff; h[1] = 0xe1; h.writeUInt16BE(app1.length + 2, 2); parts.splice(1, 0, h, app1); }
  return Buffer.concat(parts);
}
function cleanPng(b) {
  const out = [b.slice(0, 8)]; let i = 8;
  while (i < b.length) { const len = b.readUInt32BE(i), type = b.toString('latin1', i + 4, i + 8), all = b.slice(i, i + 12 + len); if (!['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME'].includes(type)) out.push(all); i += 12 + len; if (type === 'IEND') break; }
  return Buffer.concat(out);
}
function cleanWebp(b) {
  if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP') throw new Error('No es un WebP válido');
  const ch = []; let i = 12; while (i + 8 <= b.length) { const id = b.toString('latin1', i, i + 4), len = b.readUInt32LE(i + 4), all = b.slice(i, i + 8 + len + (len & 1)); if (id !== 'EXIF' && id !== 'XMP ') ch.push(Buffer.from(all)); i += 8 + len + (len & 1); }
  const vp8x = ch.find(c => c.toString('latin1', 0, 4) === 'VP8X'); if (vp8x) vp8x[8] &= ~(0x08 | 0x04); // ya no hay EXIF ni XMP
  const body = Buffer.concat(ch), h = Buffer.alloc(12); h.write('RIFF', 0, 'latin1'); h.writeUInt32LE(body.length + 4, 4); h.write('WEBP', 8, 'latin1'); return Buffer.concat([h, body]);
}
register({
  id: 'img-clean', label: 'Quitar datos ocultos (EXIF, GPS, cámara)', ext: 'jpg', group: 'Imagen', opts: 'clean', needs: 'js', hint: 'Sin ubicación ni datos de la cámara, sin perder calidad',
  from: f => ['jpg', 'png', 'webp'].includes(f),
  async run(ctx) {
    const b = fs.readFileSync(ctx.src), o = ctx.opts, data = ctx.fmt === 'jpg' ? cleanJpeg(b, o.orient !== false && o.orient !== 'no') : ctx.fmt === 'png' ? cleanPng(b) : cleanWebp(b);
    const out = ctx.out(ctx.fmt, o.suffix === false || o.suffix === 'no' ? '' : ' - sin datos'); fs.writeFileSync(out, data); return [out];
  },
});

// ---------- OCR local ----------
let TESS = null;
async function ocrWorker(lang) {
  const T = require('tesseract.js'), dir = path.join(__dirname, '..', 'vendor', 'ocr'), cache = path.join(os.tmpdir(), 'emil-ocr');
  fs.mkdirSync(cache, { recursive: true });
  const langs = lang === 'spa' ? ['spa'] : lang === 'eng' ? ['eng'] : ['spa', 'eng'];
  if (TESS && TESS.key === langs.join('+')) return TESS.w;
  if (TESS) { try { await TESS.w.terminate(); } catch { } TESS = null; }
  const w = await T.createWorker(langs, 1, { langPath: dir, gzip: true, cachePath: cache, logger: m => { if (TESS && TESS.onp && m.status === 'recognizing text') TESS.onp(m.progress); } });
  TESS = { w, key: langs.join('+') }; return w;
}
async function ocrPages(ctx) {
  const o = ctx.opts, dpi = +o.dpi || 300;
  const pages = ctx.fmt === 'pdf' ? await ctx.helpers.pdfToImages(ctx.src, { fmt: 'png', scale: dpi / 72, onPage: (i, n) => ctx.progress(i / n * 0.25) }) : [fs.readFileSync(ctx.src)];
  const w = await ocrWorker(o.lang), out = [];
  for (let i = 0; i < pages.length; i++) {
    if (ctx.signal.aborted) throw Object.assign(new Error('Cancelado'), { cancelled: true });
    const base = (ctx.fmt === 'pdf' ? 0.25 : 0) + i / pages.length * (ctx.fmt === 'pdf' ? 0.7 : 0.95); TESS.onp = p => ctx.progress(base + p / pages.length * (ctx.fmt === 'pdf' ? 0.7 : 0.95));
    const r = await w.recognize(pages[i], {}, { text: true, pdf: ctx.want === 'pdf' });
    out.push({ text: r.data.text || '', pdf: r.data.pdf ? Buffer.from(r.data.pdf) : null });
  }
  TESS.onp = null; return out;
}
const OCR_IN = f => f === 'pdf' || ['jpg', 'png', 'tiff', 'bmp', 'webp', 'gif'].includes(f);
register({
  id: 'ocr-pdf', label: 'PDF con texto (reconocer texto)', ext: 'pdf', group: 'PDF', opts: 'ocr', needs: 'js', hint: 'Escaneos y fotos: el texto se puede buscar y copiar', from: OCR_IN, merge: true,
  async run(ctx) { ctx.want = 'pdf'; const pg = await ocrPages(ctx), { PDFDocument } = require('pdf-lib'), doc = await PDFDocument.create();
    for (const p of pg) { const d = await PDFDocument.load(p.pdf); for (const q of await doc.copyPages(d, d.getPageIndices())) doc.addPage(q); }
    doc.setTitle(ctx.baseName); doc.setProducer('Emil · the empire'); const out = ctx.out('pdf', ' - con texto'); fs.writeFileSync(out, await doc.save()); return [out]; },
  async runMerged(ctxs, out) { const { PDFDocument } = require('pdf-lib'), doc = await PDFDocument.create(); for (const c of ctxs) { c.want = 'pdf'; for (const p of await ocrPages(c)) { const d = await PDFDocument.load(p.pdf); for (const q of await doc.copyPages(d, d.getPageIndices())) doc.addPage(q); } } fs.writeFileSync(out, await doc.save()); return [out]; },
});
register({
  id: 'ocr-docx', label: 'Word con el texto reconocido', ext: 'docx', group: 'Documento', opts: 'ocr', needs: 'js', hint: 'Para editar el texto de un escaneo', from: OCR_IN,
  async run(ctx) { const pg = await ocrPages(ctx), D = require('docx'), kids = [];
    pg.forEach((p, i) => { if (i) kids.push(new D.Paragraph({ children: [new D.PageBreak()] })); p.text.split(/\n{2,}/).map(t => t.replace(/\n/g, ' ').trim()).filter(Boolean).forEach(t => kids.push(new D.Paragraph({ children: [new D.TextRun(t)] }))); });
    const doc = new D.Document({ creator: 'Emil', title: ctx.baseName, sections: [{ children: kids.length ? kids : [new D.Paragraph('')] }] }); const out = ctx.out('docx'); fs.writeFileSync(out, await D.Packer.toBuffer(doc)); return [out]; },
});
register({
  id: 'ocr-txt', label: 'Texto reconocido (TXT)', ext: 'txt', group: 'Documento', opts: 'ocr', needs: 'js', from: OCR_IN,
  async run(ctx) { const pg = await ocrPages(ctx), out = ctx.out('txt', ' - texto'); fs.writeFileSync(out, '\ufeff' + pg.map((p, i) => (pg.length > 1 ? `— Página ${i + 1} —\n` : '') + p.text.trim()).join('\n\n')); return [out]; },
});

// ---------- comprimidos con 7-Zip (WebAssembly, sin instalar nada) ----------
// 7z necesita estar parado en la carpeta de entrada: se monta y se usa «.»
// 7-Zip: el 7za oficial (LGPL, sin código de RAR), que va junto a Emil en «engines» y corre como programa aparte
function find7za() {
  const exe = process.platform === 'win32' ? '7za.exe' : '7za', app = path.join(__dirname, '..');
  for (const p of [process.env.EMIL_7ZA, path.join(app, 'engines', exe), path.join(process.resourcesPath || '', '..', 'engines', exe), path.join(app, '..', '..', 'engines', exe), path.join(app, '..', 'engines', exe)]) if (p && fs.existsSync(p)) return p;
  return null;
}
const PASS_RX = /Wrong password|Can ?not open encrypted archive|Data Error in encrypted|Enter password/i;
function szResult(code, log) {
  if (code && PASS_RX.test(log)) throw passErr(/Wrong password|Data Error/i.test(log) ? 'La contraseña no es correcta.' : null);
  if (code > 1) throw new Error((log.split('\n').filter(l => /ERROR|Error/.test(l)).slice(-2).join(' ') || '7-Zip no pudo con este archivo').slice(0, 300));
  return log;
}
async function szIn(args, inDir, outDir) {
  const native = find7za();
  if (native) return new Promise((ok, no) => {
    const real = args.map(a => a.startsWith('/out/') ? path.join(outDir, a.slice(5)) : a.startsWith('-o/out') ? '-o' + outDir : a);
    const p = require('child_process').spawn(native, [...real.slice(0, 1), '-bd', '-bb0', ...real.slice(1)], { cwd: inDir, windowsHide: true }); let log = '';
    p.stdout.on('data', d => { log += d; }); p.stderr.on('data', d => { log += d; }); p.stdin.end();
    p.on('error', no); p.on('close', code => { try { ok(szResult(code, log)); } catch (e) { no(e); } });
  });
  throw new Error('Falta el motor de comprimidos (engines\\7za.exe). Vuelve a instalar Emil.');
}
async function pack(ctxs, out, kind) {
  const o = ctxs[0].opts || {}, pass = String(o.pass || ''); if (kind !== '7z' && !pass) throw new Error('Escribe la contraseña.');
  if (pass && o.pass2 && o.pass2 !== pass) throw new Error('Las dos contraseñas no coinciden.');
  const stage = fs.mkdtempSync(path.join(ctxs[0].tmp, 'pack-')), used = new Set();
  for (const c of ctxs) { let n = c.rel ? c.rel.split(/[\\/]/).join('/') : path.basename(c.src); while (used.has(n.toLowerCase())) n = n.replace(/(\.[^.]+)?$/, ' (2)$1'); used.add(n.toLowerCase()); const p = path.join(stage, ...n.split('/')); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.copyFileSync(c.src, p); }
  const od = fs.mkdtempSync(path.join(ctxs[0].tmp, 'out-')), name = 'salida.' + (kind === 'zip' ? 'zip' : '7z'), lv = o.level === 'max' ? '-mx=9' : o.level === 'rapido' ? '-mx=1' : '-mx=5';
  await szIn(['a', kind === 'zip' ? '-tzip' : '-t7z', lv, ...(pass ? ['-p' + pass] : []), ...(kind === 'zip' && pass ? ['-mem=AES256'] : []), ...(kind === '7z' && pass ? ['-mhe=on'] : []), '/out/' + name, '.'], stage, od);
  fs.copyFileSync(path.join(od, name), out); return [out];
}
for (const [id, label, ext, kind, hint] of [['arc-7z', '7z (comprime más)', '7z', '7z', 'Más liviano que ZIP'], ['arc-zip-pass', 'ZIP con contraseña (AES-256)', 'zip', 'zip', 'Lo abre Windows con 7-Zip o WinRAR'], ['arc-7z-pass', '7z con contraseña (oculta también los nombres)', '7z', '7zp', 'La opción más privada']]) register({
  id, label, ext, group: 'Comprimido', opts: kind === '7z' ? 'arc' : 'pass', needs: 'js', merge: true, hint, from: f => f !== '7z' || id !== 'arc-7z',
  async run(ctx) { return pack([ctx], ctx.out(ext), kind === '7zp' ? '7z' : kind === '7z' ? '7z' : 'zip').then(r => r, e => { throw e; }); },
  async runMerged(ctxs, out) { return pack(ctxs, out, kind === 'zip' ? 'zip' : '7z'); },
});
// para 7z sin contraseña se ignora cualquier clave escrita
const _r = require('./registry').ROUTES.find(r => r.id === 'arc-7z'); if (_r) { const run0 = _r.run, rm0 = _r.runMerged; _r.run = ctx => { ctx.opts = Object.assign({}, ctx.opts, { pass: '' }); return run0(ctx); }; _r.runMerged = (cs, out) => { cs.forEach(c => c.opts = Object.assign({}, c.opts, { pass: '' })); return rm0(cs, out); }; }

// abrir 7z, RAR y ZIP con contraseña: lo usan las rutas de comprimidos de misc.js
async function extractAll(ctx) {
  const od = fs.mkdtempSync(path.join(ctx.tmp, 'x-')), inDir = path.dirname(ctx.src), pass = String((ctx.opts || {}).pass || '');
  await szIn(['x', '-y', '-p' + pass, path.basename(ctx.src), '-o/out'], inDir, od).catch(e => { throw e.code === 'PASS' && !pass ? passErr() : e; });
  const out = []; (function walk(d, rel) { for (const n of fs.readdirSync(d)) { const p = path.join(d, n), r = rel ? rel + '/' + n : n; if (fs.statSync(p).isDirectory()) walk(p, r); else out.push({ name: r, data: async () => fs.readFileSync(p) }); } })(od, '');
  return out;
}

module.exports = { cleanJpeg, cleanPng, cleanWebp, findSubs, extractAll, ocrWorker, pack };
