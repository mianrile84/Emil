'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Rutas de video, audio e imagen sobre el motor.
const fs = require('fs'), path = require('path');
const FF = require('./ffmpeg');
const { register } = require('./registry');

const VIDEO_IN = ['mp4', 'mov', 'mkv', 'webm', 'avi', 'wmv', 'flv', 'mpg', 'ts', '3gp', 'ogv', 'mxf'];
const AUDIO_IN = ['mp3', 'wav', 'flac', 'm4a', 'ogg', 'opus', 'wma', 'aiff', 'alac', 'amr', 'ac3', 'mka', 'caf', 'au', 'mod'];
const IMG_IN = ['jpg', 'png', 'webp', 'bmp', 'tiff', 'ico', 'avif', 'heic', 'jxl', 'tga', 'jp2', 'ppm', 'dds', 'pcx', 'exr', 'hdr', 'qoi', 'sgi', 'gif'];
const isV = f => VIDEO_IN.includes(f), isA = f => AUDIO_IN.includes(f);

// ---------- VIDEO → VIDEO ----------
const VOUT = { mp4: 'MP4 (H.264)', mov: 'MOV', mkv: 'MKV', webm: 'WebM', avi: 'AVI', wmv: 'WMV', flv: 'FLV', mpg: 'MPEG-2 (DVD)', ts: 'MPEG-TS', '3gp': '3GP (celulares)', ogv: 'Ogg Video' };
for (const [to, label] of Object.entries(VOUT)) register({
  id: to, label, group: 'Video', opts: 'video', needs: 'ffmpeg',
  from: f => isV(f) || f === 'gif',
  hint: to === 'mp4' ? 'El más compatible' : to === 'webm' ? 'Para la web' : to === 'mov' ? 'Apple y edición' : '',
  async run(ctx) {
    const c = await FF.caps(), info = await FF.probe(ctx.src), o = ctx.opts;
    const plan = FF.videoPlan(c, to, o, info); if (!plan) throw new Error('El motor no trae lo necesario para ' + label + '.');
    const out = ctx.out(plan.ext);
    // remux rápido: cambiar solo el contenedor si los códecs sirven y no se pidió ningún cambio
    const untouched = !o.res && !+o.fps && !+o.rotate && !+o.start && !+o.end && !o.mute && !+o.targetMB && o.q !== 'liviana' && ctx.fmt !== 'gif';
    const copyOK = { mp4: ['h264', 'hevc', 'av1', 'mpeg4'], mov: ['h264', 'hevc', 'prores', 'mpeg4', 'mjpeg'], mkv: null, ts: ['h264', 'hevc', 'mpeg2video'] }[to];
    const aOK = { mp4: ['aac', 'mp3', 'ac3', 'alac', 'opus'], mov: ['aac', 'mp3', 'pcm_s16le', 'alac'], mkv: null, ts: ['aac', 'mp3', 'ac3', 'mp2'] }[to];
    if (o.fast !== false && untouched && to in { mp4: 1, mov: 1, mkv: 1, ts: 1 } && info.vcodec && (!copyOK || copyOK.includes(info.vcodec)) && (!info.hasAudio || !aOK || aOK.includes(info.acodec)) && !o.prores && o.vcodec !== 'av1') {
      try { await FF.exec(['-i', ctx.src, '-map', '0:v:0', ...(info.hasAudio ? ['-map', '0:a?'] : []), '-c', 'copy', ...(to === 'mkv' ? ['-map', '0:s?'] : []), ...(to === 'mp4' || to === 'mov' ? ['-movflags', '+faststart'] : []), out], { dur: info.dur, onProgress: ctx.progress, signal: ctx.signal }); return [out]; }
      catch (e) { if (e.cancelled) throw e; }
    }
    const vf = FF.vfChain(o, info, plan.vf || []);
    const args = [...FF.trimArgs(o), '-i', ctx.src, ...FF.durArgs(o, info), '-map', '0:v:0', ...(info.hasAudio && !o.mute ? ['-map', `0:a:${info.aidx || 0}?`] : []),
      ...(vf.length ? ['-vf', vf.join(',')] : []), ...plan.v, ...plan.a, ...(plan.a[0] !== '-an' ? FF.audioOpts(o) : []), ...(plan.a[0] !== '-an' && FF.audioFilters(o).length ? ['-af', FF.audioFilters(o).join(',')] : []), ...(plan.extra || []).filter(x => !(x === '-c:s' || x === 'copy')), out];
    await FF.exec(args, { dur: FF.effDur(o, info), onProgress: ctx.progress, signal: ctx.signal });
    return [out];
  },
});

// ---------- VIDEO → ANIMACIÓN ----------
register({
  id: 'gif', label: 'GIF animado', group: 'Animación', opts: 'anim', needs: 'ffmpeg', from: f => isV(f) || f === 'webp' && false,
  async run(ctx) {
    const info = await FF.probe(ctx.src), o = ctx.opts, out = ctx.out('gif');
    const fps = +o.gfps || 12, w = +o.gw || Math.min(640, info.w || 640);
    const fc = `fps=${fps},scale=${w}:-1:flags=lanczos,split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=4`;
    await FF.exec([...FF.trimArgs(o), '-i', ctx.src, ...FF.durArgs(o, info), '-filter_complex', fc, '-loop', '0', out], { dur: FF.effDur(o, info), onProgress: ctx.progress, signal: ctx.signal });
    return [out];
  },
});
register({
  id: 'webp-anim', label: 'WebP animado', ext: 'webp', group: 'Animación', opts: 'anim', needs: 'ffmpeg', from: f => isV(f) || f === 'gif', cap: c => c.enc.has('libwebp_anim') || c.enc.has('libwebp'),
  async run(ctx) {
    const info = await FF.probe(ctx.src), o = ctx.opts, out = ctx.out('webp');
    const fps = +o.gfps || 15, w = +o.gw || Math.min(720, info.w || 720);
    await FF.exec([...FF.trimArgs(o), '-i', ctx.src, ...FF.durArgs(o, info), '-vf', `fps=${fps},scale=${w}:-2:flags=lanczos`, '-c:v', (await FF.caps()).enc.has('libwebp_anim') ? 'libwebp_anim' : 'libwebp', '-quality', '80', '-loop', '0', '-an', out], { dur: FF.effDur(o, info), onProgress: ctx.progress, signal: ctx.signal });
    return [out];
  },
});
register({
  id: 'apng', label: 'PNG animado (APNG)', ext: 'png', group: 'Animación', opts: 'anim', needs: 'ffmpeg', from: f => isV(f) || f === 'gif',
  async run(ctx) {
    const info = await FF.probe(ctx.src), o = ctx.opts, out = ctx.out('png');
    const fps = +o.gfps || 12, w = +o.gw || Math.min(480, info.w || 480);
    await FF.exec([...FF.trimArgs(o), '-i', ctx.src, ...FF.durArgs(o, info), '-vf', `fps=${fps},scale=${w}:-2:flags=lanczos`, '-plays', '0', '-f', 'apng', '-an', out], { dur: FF.effDur(o, info), onProgress: ctx.progress, signal: ctx.signal });
    return [out];
  },
});

// ---------- VIDEO/AUDIO → AUDIO ----------
const AOUT = { mp3: 'MP3', m4a: 'AAC / M4A', wav: 'WAV', flac: 'FLAC (sin pérdida)', ogg: 'Ogg Vorbis', opus: 'Opus', aiff: 'AIFF', wma: 'WMA', alac: 'Apple Lossless (ALAC)', ac3: 'Dolby AC-3', amr: 'AMR (nota de voz)' };
const ACAP = { mp3: 'libmp3lame', ogg: 'libvorbis', opus: 'libopus', amr: 'libopencore_amrnb', wma: 'wmav2', alac: 'alac', ac3: 'ac3' };
for (const [to, label] of Object.entries(AOUT)) register({
  id: to === 'alac' ? 'alac' : to, label: (to === 'mp3' ? 'MP3' : label), ext: FF.AUDIO_OUT[to], group: 'Audio', opts: 'audio', needs: 'ffmpeg',
  from: f => isA(f) || isV(f), cap: c => !ACAP[to] || c.enc.has(ACAP[to]) || (to === 'mp3' && c.enc.has('mp3')),
  hint: to === 'mp3' ? 'Suena en todo' : to === 'flac' ? 'Calidad intacta' : '',
  async run(ctx) {
    const c = await FF.caps(), info = await FF.probe(ctx.src), o = ctx.opts;
    if (!info.hasAudio) throw new Error('Este archivo no tiene sonido.');
    const out = ctx.out(FF.AUDIO_OUT[to]);
    const D = FF.effDur(o, info);
    // volumen parejo: primero se mide (la barra avanza hasta un 30 %), luego se convierte con ganancia fija
    let meas = null; if (o.norm) { ctx.progress(0.02); meas = await FF.measureLoud(ctx.src, o, info, ctx.signal); ctx.progress(0.3); }
    const af = FF.audioFilters(Object.assign({ _fmt: to }, o), info, meas);
    // el codificador WMA se come el primer bloque (2048 muestras): se compensa para que no empiece antes ni se corte
    if (to === 'wma') af.unshift('adelay=delays=2048S:all=1');
    if (+o.fadeOut > 0) af.splice(af.length - 1, 0, `afade=t=out:st=${Math.max(0, D - +o.fadeOut)}:d=${+o.fadeOut}`);
    // la portada solo se conserva si el original es un audio con portada (de un video nunca se copia la imagen)
    const keepCover = ['mp3', 'm4a', 'flac'].includes(to) && info.cover && !info.hasVideo;
    const prog = meas ? x => ctx.progress(0.3 + x * 0.7) : ctx.progress;
    // canales: MP3 y WMA llegan hasta estéreo y AMR es mono; el sonido envolvente se mezcla bien en vez de fallar.
    // AAC y Opus con más de 2 canales necesitan más kbps para no sonar con ruido.
    const outCh = o.ch === 'mono' ? 1 : o.ch === 'stereo' ? 2 : info.ach || 2;
    const chFix = !o.ch && outCh > 2 && ['mp3', 'wma'].includes(to) ? ['-ac', '2'] : to === 'amr' && !o.ch ? ['-ac', '1'] : [];
    const enc = FF.audioEnc(c, to, o.q).slice(); const bi = enc.indexOf('-b:a');
    if (bi >= 0 && outCh > 2 && ['m4a', 'opus'].includes(to)) enc[bi + 1] = Math.min(640, Math.round(parseInt(enc[bi + 1]) * outCh / 2)) + 'k';
    await FF.exec([...FF.trimArgs(o), '-i', ctx.src, ...FF.durArgs(o, info), '-map', `0:a:${info.aidx || 0}`, ...(keepCover ? ['-map', '0:v:0', '-c:v', 'copy', '-disposition:v:0', 'attached_pic'] : ['-vn']), '-sn', '-dn',
      ...enc, ...FF.audioOpts(o, to, info), ...chFix, '-af', af.join(','), '-map_metadata', '0', ...(to === 'mp3' ? ['-id3v2_version', '3', '-write_xing', '1'] : []), out], { dur: D, onProgress: prog, signal: ctx.signal });
    return [out];
  },
});

// ---------- AUDIO → VIDEO (para redes) ----------
register({
  id: 'audio-video', label: 'Video con onda de sonido', ext: 'mp4', group: 'Video', opts: 'audiovideo', needs: 'ffmpeg', from: isA,
  hint: 'Para subir audio a redes',
  async run(ctx) {
    const c = await FF.caps(), info = await FF.probe(ctx.src), o = ctx.opts, out = ctx.out('mp4');
    const sz = o.formato === 'vertical' ? '1080x1920' : o.formato === 'cuadrado' ? '1080x1080' : '1920x1080';
    const [W, H] = sz.split('x').map(Number);
    const col = o.color || '#c8372d';
    const fc = `[0:a]showwaves=s=${W}x${Math.round(H / 3)}:mode=cline:colors=${col.replace('#', '0x')}:rate=25,format=yuva420p[w];color=c=0x15120f:s=${sz}:r=25[bg];[bg][w]overlay=0:(H-h)/2:shortest=1,format=yuv420p[v]`;
    await FF.exec([...FF.trimArgs(o), '-i', ctx.src, ...FF.durArgs(o, info), '-filter_complex', fc, '-map', '[v]', '-map', '0:a', ...FF.h264(c, 'equilibrada', c.enc.has('libx264') ? 0 : 2500), '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], { dur: FF.effDur(o, info), onProgress: ctx.progress, signal: ctx.signal });
    return [out];
  },
});

// ---------- VIDEO → FOTOGRAMAS ----------
register({
  id: 'poster', label: 'Imagen de portada (JPG)', ext: 'jpg', group: 'Imagen', opts: 'poster', needs: 'ffmpeg', from: f => isV(f) || f === 'gif',
  async run(ctx) {
    const info = await FF.probe(ctx.src), at = +ctx.opts.at >= 0 && ctx.opts.at !== '' ? +ctx.opts.at : Math.max(0, (info.dur || 0) / 2), out = ctx.out('jpg');
    await FF.exec(['-ss', String(Math.min(at, Math.max(0, (info.dur || 0) - 0.1))), '-i', ctx.src, '-frames:v', '1', '-q:v', '2', out], { signal: ctx.signal });
    return [out];
  },
});
for (const fmt of ['png', 'jpg']) register({
  id: 'frames-' + fmt, label: 'Fotogramas en ' + fmt.toUpperCase(), ext: 'zip', group: 'Imagen', opts: 'frames', needs: 'ffmpeg', from: f => isV(f) || f === 'gif', folder: true,
  hint: 'Una carpeta con las imágenes',
  async run(ctx) {
    const info = await FF.probe(ctx.src), o = ctx.opts, dir = ctx.outDir('fotogramas');
    const every = +o.every || 1; const fps = o.allFrames ? '' : `fps=1/${every}`;
    await FF.exec([...FF.trimArgs(o), '-i', ctx.src, ...FF.durArgs(o, info), ...(fps ? ['-vf', fps] : []), ...(fmt === 'jpg' ? ['-q:v', '2'] : []), path.join(dir, 'fotograma_%05d.' + fmt)], { dur: FF.effDur(o, info), onProgress: ctx.progress, signal: ctx.signal });
    return [dir];
  },
});
register({
  id: 'subs-out', label: 'Subtítulos que trae (SRT)', ext: 'srt', group: 'Subtítulos', opts: null, needs: 'ffmpeg', from: f => ['mkv', 'mp4', 'mov', 'webm', 'ts'].includes(f),
  async run(ctx) {
    const info = await FF.probe(ctx.src); if (!info.subs) throw new Error('Este video no trae subtítulos adentro.');
    const outs = [];
    for (let i = 0; i < info.subs; i++) { const out = ctx.out('srt', info.subs > 1 ? ' pista ' + (i + 1) : ''); await FF.exec(['-i', ctx.src, '-map', `0:s:${i}`, '-c:s', 'srt', out], { signal: ctx.signal }); outs.push(out); }
    return outs;
  },
});

// ---------- IMAGEN → IMAGEN ----------
const IOUT = { jpg: 'JPG', png: 'PNG', webp: 'WebP', avif: 'AVIF', jxl: 'JPEG XL', tiff: 'TIFF', bmp: 'BMP', gif: 'GIF', tga: 'TGA', jp2: 'JPEG 2000', ppm: 'PPM', qoi: 'QOI', pcx: 'PCX' };
const ICAP = { webp: 'libwebp', avif: c => c.enc.has('libaom-av1') || c.enc.has('libsvtav1'), jxl: 'libjxl', jp2: c => c.enc.has('libopenjpeg') || c.enc.has('jpeg2000'), qoi: 'qoi', pcx: 'pcx' };
const imageSources = f => IMG_IN.includes(f) || ['psd', 'raw', 'svg', 'svgz', 'heic'].includes(f);
for (const [to, label] of Object.entries(IOUT)) register({
  id: 'img-' + to, label, ext: to === 'tiff' ? 'tif' : to, group: 'Imagen', opts: 'image', needs: 'ffmpeg',
  from: f => imageSources(f) && f !== to, cap: c => { const k = ICAP[to]; return !k || (typeof k === 'function' ? k(c) : c.enc.has(k)); },
  hint: to === 'webp' ? 'Liviano para la web' : to === 'jpg' ? 'Fotos, el más compatible' : to === 'png' ? 'Con transparencia' : to === 'avif' ? 'El más liviano' : '',
  async run(ctx) { return [await imageTo(ctx, to)]; },
});

async function imageTo(ctx, to, srcOverride, outOverride) {
  const c = await FF.caps(), o = ctx.opts;
  const enc = FF.imageEnc(c, to, o); if (!enc) throw new Error('El motor no trae lo necesario para ' + to.toUpperCase() + '.');
  const src0 = srcOverride || await ctx.rasterSource();
  const animated0 = ctx.fmt === 'gif' && to === 'gif';
  const src = o.frame && !animated0 ? await frameImage(ctx, src0) : src0; // Transmutador 1.4: recortar o reencuadrar antes de transformar
  const out = outOverride || ctx.out(enc.ext);
  const vf = FF.imgScale(o);
  const pre = ['-i', src];
  const animated = ctx.fmt === 'gif' && to === 'gif';
  if (enc.gif && !animated) vf.push('split[s0][s1];[s0]palettegen=reserve_transparent=1[p];[s1][p]paletteuse');
  let args;
  if (enc.flat) {
    const bg = o.bg === 'negro' ? 'black' : 'white';
    const fc = `[0:v]${vf.length ? vf.join(',') + ',' : ''}format=rgba[f];color=c=${bg}[c];[c][f]scale2ref[c2][f2];[c2][f2]overlay=format=auto:shortest=1,format=rgb24[o]`;
    args = [...pre, '-filter_complex', fc, '-map', '[o]', '-frames:v', '1', ...enc.a, out];
  } else args = [...pre, ...(vf.length ? ['-vf', vf.join(',')] : []), ...(animated ? [] : ['-frames:v', '1']), ...enc.a, ...(enc.fmt ? ['-f', enc.fmt] : []), ...(to === 'jpg' || to === 'png' || to === 'bmp' || to === 'tiff' || to === 'tga' || to === 'ppm' || to === 'pcx' || to === 'webp' || to === 'qoi' || to === 'jp2' || to === 'sgi' ? ['-update', '1'] : []), out];
  await FF.exec(args, { signal: ctx.signal });
  return out;
}

// ---------- encuadre: recortar (un rectángulo marcado) o reencuadrar (otra proporción, con relleno) ----------
const RATIOS = { '1:1': 1, '4:5': 4 / 5, '5:4': 5 / 4, '3:4': 3 / 4, '4:3': 4 / 3, '2:3': 2 / 3, '3:2': 3 / 2, '9:16': 9 / 16, '16:9': 16 / 9, '21:9': 21 / 9 };
const ratioOf = r => RATIOS[r] || (/^\d+(\.\d+)?:\d+(\.\d+)?$/.test(r || '') ? +r.split(':')[0] / +r.split(':')[1] : 0);
// el rectángulo se guarda en fracciones de la imagen (0 a 1): sirve igual para imágenes de distinto tamaño
function cropRect(iw, ih, o) {
  let c = {}; try { c = typeof o.crop === 'string' ? JSON.parse(o.crop || '{}') : (o.crop || {}); } catch { }
  const R = ratioOf(o.ratio); let x, y, w, h;
  // 1.4.1: si la imagen es la misma que se vio en la vista previa, se usa el rectángulo marcado tal cual, en píxeles
  const same = +c.nw > 0 && +c.nh > 0 && Math.abs(iw / ih - c.nw / c.nh) < 0.003;
  if (same && c.w != null && c.h != null) { const k = iw / c.nw; x = +c.x * iw; y = +c.y * ih; w = +c.w * iw; h = R ? w / R : +c.h * ih; if (R && Math.abs(h - +c.h * ih) > 2 * k + 2) { h = +c.h * ih; w = h * R; } }
  else if (R) { // proporción fija: centro y zoom, para que cada imagen del lote salga con esa proporción exacta
    const mw = iw / ih > R ? ih * R : iw, mh = mw / R, z = Math.max(0.02, Math.min(1, +c.z || 1));
    w = mw * z; h = mh * z; const cx = (c.x != null ? +c.x + (+c.w || 0) / 2 : 0.5) * iw, cy = (c.y != null ? +c.y + (+c.h || 0) / 2 : 0.5) * ih;
    x = Math.min(Math.max(0, cx - w / 2), iw - w); y = Math.min(Math.max(0, cy - h / 2), ih - h);
  } else { x = (+c.x || 0) * iw; y = (+c.y || 0) * ih; w = (c.w != null ? +c.w : 1) * iw; h = (c.h != null ? +c.h : 1) * ih; }
  w = Math.max(1, Math.round(Math.min(w, iw))); h = Math.max(1, Math.round(Math.min(h, ih))); x = Math.max(0, Math.min(iw - w, Math.round(x))); y = Math.max(0, Math.min(ih - h, Math.round(y)));
  return { x, y, w, h };
}
const hexColor = (v, d) => /^#?[0-9a-f]{6}$/i.test(v || '') ? '0x' + String(v).replace('#', '') : d;
async function frameImage(ctx, src) {
  const o = ctx.opts; if (o.frame !== 'recortar' && o.frame !== 'reencuadrar') return src;
  // primero se endereza (el giro EXIF de las fotos del celular): así las medidas son las que ves en la vista previa
  const norm = path.join(ctx.tmp, 'derecha.png'); await FF.exec(['-i', src, '-frames:v', '1', '-c:v', 'png', '-update', '1', norm], { signal: ctx.signal }); src = norm;
  const info = await FF.probe(src); const iw = info.w, ih = info.h;
  if (!iw || !ih) return src;
  const out = path.join(ctx.tmp, 'encuadre.png'); let args;
  if (o.frame === 'recortar') {
    const r = cropRect(iw, ih, o); if (r.x === 0 && r.y === 0 && r.w === iw && r.h === ih) return src;
    args = ['-i', src, '-vf', `crop=${r.w}:${r.h}:${r.x}:${r.y}`, '-frames:v', '1', '-c:v', 'png', '-update', '1', out];
  } else if (o.frame === 'reencuadrar') {
    const R = ratioOf(o.ratio) || 1; let W = Math.max(iw, Math.round(ih * R)), H = Math.max(ih, Math.round(iw / R));
    if (Math.abs(W / H - R) > 0.002) { if (W / H > R) H = Math.round(W / R); else W = Math.round(H * R); }
    const px = Math.round((W - iw) / 2), py = Math.round((H - ih) / 2), fill = o.fill || 'transparente';
    if (fill === 'desenfoque') {
      const sw = Math.max(2, Math.round(W / 8)), sh = Math.max(2, Math.round(H / 8));
      args = ['-i', src, '-filter_complex', `[0:v]format=rgba,split[a][b];[a]scale=${sw}:${sh}:force_original_aspect_ratio=increase,crop=${sw}:${sh},gblur=sigma=6,scale=${W}:${H}:flags=bicubic,format=rgba[bg];[bg][b]overlay=${px}:${py}:format=auto,format=rgba[o]`, '-map', '[o]', '-frames:v', '1', '-c:v', 'png', '-update', '1', out];
    } else {
      const col = fill === 'blanco' ? 'white' : fill === 'negro' ? 'black' : fill === 'color' ? hexColor(o.fillColor, 'white') : 'black@0';
      args = ['-i', src, '-vf', `format=rgba,pad=${W}:${H}:${px}:${py}:color=${col}`, '-frames:v', '1', '-c:v', 'png', '-update', '1', out];
    }
  } else return src;
  await FF.exec(args, { signal: ctx.signal });
  return out;
}

module.exports = { frameImage, cropRect, ratioOf, imageTo, VIDEO_IN, AUDIO_IN, IMG_IN, imageSources };
