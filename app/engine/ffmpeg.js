'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Motor de video, audio e imagen. Pregunta al motor qué codificadores trae y elige el mejor disponible.
const { spawn, execFile } = require('child_process');
const fs = require('fs'), path = require('path');

let BIN = null, PROBE = null, CAPS = null;

function locate(appDir) {
  const exe = process.platform === 'win32' ? '.exe' : '';
  const cands = [process.env.EMIL_FFMPEG, path.join(appDir, 'engines', 'ffmpeg' + exe), path.join(process.resourcesPath || '', '..', 'engines', 'ffmpeg' + exe),
    path.join(appDir, '..', '..', 'engines', 'ffmpeg' + exe), path.join(appDir, '..', 'engines', 'ffmpeg' + exe)].filter(Boolean);
  BIN = cands.find(p => { try { return fs.statSync(p).isFile(); } catch { return false; } }) || null;
  if (BIN) { const pr = path.join(path.dirname(BIN), 'ffprobe' + exe); PROBE = fs.existsSync(pr) && !process.env.EMIL_NO_PROBE ? pr : null; }
  return BIN;
}

const run1 = (args, signal) => new Promise(res => { if (!BIN) return res(''); execFile(BIN, args, { maxBuffer: 32 << 20, windowsHide: true, ...(signal ? { signal } : {}) }, (e, out, err) => res(String(out || '') + String(err || ''))); });

async function caps() {
  if (CAPS) return CAPS;
  if (!BIN) return (CAPS = { ok: false, enc: new Set(), dec: new Set(), mux: new Set(), demux: new Set(), filters: new Set() });
  const [e, d, m, dm, f, v] = await Promise.all([run1(['-hide_banner', '-encoders']), run1(['-hide_banner', '-decoders']), run1(['-hide_banner', '-muxers']), run1(['-hide_banner', '-demuxers']), run1(['-hide_banner', '-filters']), run1(['-hide_banner', '-version'])]);
  const col = (txt, re) => new Set(txt.split('\n').map(l => (re.exec(l) || [])[1]).filter(Boolean));
  CAPS = {
    ok: true, version: (/ffmpeg version (\S+)/.exec(v) || [])[1] || '?',
    enc: col(e, /^\s*[VAS][\w.]{5}\s+(\S+)/), dec: col(d, /^\s*[VAS][\w.]{5}\s+(\S+)/),
    mux: new Set([...col(m, /^\s*E\s+(\S+)/), ...col(m, /^\s*DE\s+(\S+)/)].flatMap(x => x.split(','))),
    demux: new Set([...col(dm, /^\s*D\s+(\S+)/), ...col(dm, /^\s*DE\s+(\S+)/)].flatMap(x => x.split(','))),
    filters: col(f, /^\s*[TSC.]{2,3}\s+(\S+)/),
  };
  return CAPS;
}

// Mejor codificador H.264 disponible y cómo pedirle calidad
function h264(c, q, kbps) {
  if (c.enc.has('libx264')) return ['-c:v', 'libx264', '-preset', 'medium', '-crf', String({ alta: 18, equilibrada: 23, liviana: 28 }[q] || 23), '-pix_fmt', 'yuv420p', ...(kbps ? ['-b:v', kbps + 'k', '-maxrate', Math.round(kbps * 1.3) + 'k', '-bufsize', kbps * 2 + 'k'] : [])];
  if (c.enc.has('h264_mf')) return ['-c:v', 'h264_mf', '-rate_control', kbps ? 'cbr' : 'quality', ...(kbps ? ['-b:v', kbps + 'k'] : ['-quality', String({ alta: 85, equilibrada: 70, liviana: 50 }[q] || 70)]), '-pix_fmt', 'nv12'];
  if (c.enc.has('libopenh264')) return ['-c:v', 'libopenh264', '-b:v', (kbps || 0) + 'k', '-pix_fmt', 'yuv420p'];
  return ['-c:v', 'mpeg4', '-q:v', String({ alta: 2, equilibrada: 4, liviana: 7 }[q] || 4), ...(kbps ? ['-b:v', kbps + 'k'] : [])];
}
// tasa de bits de video sugerida según tamaño y calidad (para los codificadores que la necesitan)
const kbpsFor = (w, h, fps, q) => Math.round((w * h * (fps || 30)) / 1000 * ({ alta: 0.14, equilibrada: 0.085, liviana: 0.05 }[q] || 0.085));

async function probe(file) {
  if (PROBE) {
    const out = await new Promise(res => execFile(PROBE, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], { maxBuffer: 16 << 20, windowsHide: true }, (e, o) => res(String(o || ''))));
    try {
      const j = JSON.parse(out); const v = (j.streams || []).find(s => s.codec_type === 'video' && !(s.disposition || {}).attached_pic); const AS = (j.streams || []).filter(s => s.codec_type === 'audio'); const a = AS.find(s => (s.disposition || {}).default && +s.channels > 0) || AS.slice().sort((x, y) => (+y.channels || 0) - (+x.channels || 0))[0];
      const fr = v && v.avg_frame_rate && v.avg_frame_rate !== '0/0' ? v.avg_frame_rate.split('/').reduce((x, y) => x / y) : 0;
      let w = v ? +v.width : 0, h = v ? +v.height : 0; const rot = v ? Math.abs(+(((v.side_data_list || []).find(s => s.rotation != null) || {}).rotation || (v.tags || {}).rotate || 0)) : 0; if (rot === 90 || rot === 270) [w, h] = [h, w];
      return { dur: +(j.format || {}).duration || +(v || a || {}).duration || 0, w, h, fps: fr || 0, vcodec: v && v.codec_name, acodec: a && a.codec_name, hasAudio: !!a, hasVideo: !!v, aidx: a ? AS.indexOf(a) : 0, arate: a ? +a.sample_rate || 0 : 0, ach: a ? +a.channels || 0 : 0, frames: v ? +v.nb_frames || 0 : 0, subs: (j.streams || []).filter(s => s.codec_type === 'subtitle').length, cover: (j.streams || []).some(s => (s.disposition || {}).attached_pic) };
    } catch { }
  }
  const t = await run1(['-hide_banner', '-i', file]);
  // sin ffprobe: se lee lo que el motor cuenta del archivo (la portada de un MP3 no cuenta como video)
  const vl = t.split('\n').filter(l => /Video:/.test(l) && !/attached pic/.test(l))[0] || '';
  const d = /Duration: (\d+):(\d+):([\d.]+)/.exec(t), v = /Video: ([^,\s]+)[^\n]*?, (\d{2,5})x(\d{2,5})/.exec(vl), f = /([\d.]+) fps/.exec(vl);
  // pistas de audio: se prefiere la marcada «(default)» y si no, la de más canales
  const AL = t.split('\n').filter(l => /Stream #\d+:\d+.*: Audio:/.test(l)).map(l => ({ def: /\(default\)/.test(l), rate: +((/, (\d+) Hz/.exec(l) || [])[1] || 0), ch: /7\.1/.test(l) ? 8 : /5\.1|6 channels/.test(l) ? 6 : /stereo|2 channels/.test(l) ? 2 : /mono|1 channels/.test(l) ? 1 : +((/(\d+) channels/.exec(l) || [])[1] || 0) }));
  const AB = AL.find(x => x.def && x.ch) || AL.slice().sort((x, y) => y.ch - x.ch)[0];
  return { aidx: AB ? AL.indexOf(AB) : 0, arate: AB ? AB.rate : 0, ach: AB ? AB.ch : 0, dur: d ? +d[1] * 3600 + +d[2] * 60 + +d[3] : 0, w: v ? +v[2] : 0, h: v ? +v[3] : 0, fps: f ? +f[1] : 0, vcodec: v && v[1], hasAudio: /Audio:/.test(t), hasVideo: !!v, acodec: (/Audio: (\w+)/.exec(t) || [])[1], subs: (t.match(/Subtitle:/g) || []).length, cover: /\(attached pic\)/.test(t), frames: 0 };
}

// Ejecuta el motor con progreso por tiempo. Devuelve una promesa; signal permite cancelar.
function exec(args, { dur = 0, onProgress, signal, input } = {}) {
  return new Promise((resolve, reject) => {
    if (!BIN) return reject(new Error('No se encontró el motor de video y audio de Emil.'));
    const p = spawn(BIN, ['-hide_banner', '-nostdin', '-y', ...args], { windowsHide: true, stdio: [input ? 'pipe' : 'ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', b => {
      const s = String(b); err = (err + s).slice(-6000);
      const m = /time=(\d+):(\d+):([\d.]+)/.exec(s); if (m && dur && onProgress) onProgress(Math.min(0.99, (+m[1] * 3600 + +m[2] * 60 + +m[3]) / dur));
    });
    const kill = () => { try { p.kill('SIGKILL'); } catch { } };
    if (signal) { if (signal.aborted) kill(); signal.addEventListener('abort', kill, { once: true }); }
    if (input) { p.stdin.on('error', () => { }); p.stdin.end(input); }
    p.on('error', reject);
    p.on('close', code => {
      if (signal && signal.aborted) return reject(Object.assign(new Error('Cancelado'), { cancelled: true }));
      if (code === 0) return resolve(err);
      const line = err.split('\n').map(x => x.trim()).filter(x => x && !/^(frame=|size=|Press|Stream mapping|\s*Stream #)/.test(x)).slice(-3).join(' · ');
      reject(new Error(friendly(line) || 'El motor no pudo transmutar este archivo.'));
    });
  });
}

function friendly(l) {
  if (/Invalid data found|could not find codec|Unknown format|moov atom not found/i.test(l)) return 'El archivo está dañado o no es lo que dice su extensión.';
  if (/No such file|does not exist/i.test(l)) return 'No se encontró el archivo.';
  if (/Permission denied/i.test(l)) return 'Windows no deja escribir en esa carpeta.';
  if (/No space left/i.test(l)) return 'No hay espacio en el disco.';
  if (/does not contain any stream|Output file .* does not contain/i.test(l)) return 'El archivo no tiene lo que se pidió (por ejemplo, un video sin audio para sacar MP3).';
  return l;
}

const has = (c, e) => c.enc.has(e);

// ---------- planes por destino ----------
const RES = { '2160': 2160, '1440': 1440, '1080': 1080, '720': 720, '480': 480, '360': 360 };

function vfChain(o, info, extra = []) {
  const vf = [];
  if (o.rotate && +o.rotate) vf.push({ 90: 'transpose=1', 180: 'transpose=1,transpose=1', 270: 'transpose=2' }[+o.rotate]);
  const H = RES[o.res];
  if (H && info.h && H < info.h) vf.push(`scale=-2:${H}:flags=lanczos`);
  if (o.fps && +o.fps) vf.push(`fps=${+o.fps}`);
  vf.push(...extra);
  return vf;
}
function trimArgs(o) { const a = []; if (+o.start > 0) a.push('-ss', String(+o.start)); return a; }
function durArgs(o, info) { const s = +o.start || 0, e = +o.end || 0; if (e > s) return ['-t', String(e - s)]; return []; }
const effDur = (o, info) => { const s = +o.start || 0, e = +o.end || 0; return e > s ? e - s : Math.max(0.1, (info.dur || 0) - s); };

function audioEnc(c, fmt, q) {
  const br = { alta: 320, equilibrada: 192, liviana: 128 }[q] || 192;
  switch (fmt) {
    case 'mp3': return has(c, 'libmp3lame') ? ['-c:a', 'libmp3lame', '-b:a', br + 'k'] : ['-c:a', 'mp3'];
    case 'm4a': return ['-c:a', 'aac', '-b:a', Math.min(br, 256) + 'k'];
    case 'ogg': return has(c, 'libvorbis') ? ['-c:a', 'libvorbis', '-q:a', String({ alta: 8, equilibrada: 6, liviana: 4 }[q] || 6)] : ['-c:a', 'vorbis', '-strict', '-2'];
    case 'opus': return has(c, 'libopus') ? ['-c:a', 'libopus', '-b:a', Math.min(br, 256) + 'k'] : ['-c:a', 'opus', '-strict', '-2'];
    case 'flac': return ['-c:a', 'flac', '-compression_level', '8'];
    case 'wav': return ['-c:a', q === 'alta' ? 'pcm_s24le' : 'pcm_s16le'];
    case 'aiff': return ['-c:a', q === 'alta' ? 'pcm_s24be' : 'pcm_s16be'];
    case 'wma': return ['-c:a', 'wmav2', '-b:a', Math.min(br, 192) + 'k'];
    case 'alac': return ['-c:a', 'alac'];
    case 'ac3': return ['-c:a', 'ac3', '-b:a', '448k'];
    case 'amr': return ['-c:a', 'libopencore_amrnb', '-ar', '8000', '-ac', '1', '-b:a', '12.2k'];
    case 'mka': return ['-c:a', 'flac'];
    case 'au': return ['-c:a', 'pcm_s16be'];
    case 'caf': return ['-c:a', 'pcm_s16le'];
  }
  return [];
}
const AUDIO_OUT = { mp3: 'mp3', m4a: 'm4a', ogg: 'ogg', opus: 'opus', flac: 'flac', wav: 'wav', aiff: 'aiff', wma: 'wma', alac: 'm4a', ac3: 'ac3', amr: 'amr', mka: 'mka', au: 'au', caf: 'caf' };

// Cadena de audio para cualquier salida de sonido:
//  · aresample async: si el archivo trae saltos o solapes en el tiempo del audio (pasa en videos de
//    celular y grabaciones de pantalla) se rellenan o recortan, en vez de oírse como chasquidos;
//  · el volumen parejo se hace en dos pasadas (se mide primero y luego se aplica una ganancia fija),
//    así no «respira» ni sube el ruido de fondo;
//  · un tope suave evita que los picos que pasan de 0 dB se recorten y suenen rotos.
function audioFilters(o, info, meas) {
  const af = ['aresample=async=1:min_hard_comp=0.100000'];
  if (o.trimSilence) af.push('silenceremove=start_periods=1:start_duration=0.05:start_threshold=-50dB');
  if (o.norm) af.push(meas ? `loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=${meas.input_i}:measured_TP=${meas.input_tp}:measured_LRA=${meas.input_lra}:measured_thresh=${meas.input_thresh}:offset=${meas.target_offset}:linear=true` : 'loudnorm=I=-16:TP=-1.5:LRA=11');
  if (+o.fadeIn > 0) af.push(`afade=t=in:d=${+o.fadeIn}`);
  // con pérdida el decodificador puede pasarse un poco del pico: se deja 1 dB de aire, como piden las plataformas
  af.push(`alimiter=limit=${['wav', 'flac', 'aiff', 'alac'].includes(o._fmt) ? 0.977 : o._fmt === 'm4a' ? 0.84 : 0.89}:attack=5:release=50:level=disabled:latency=1`);
  return af;
}
// primera pasada del volumen parejo: mide el audio y devuelve los valores para la segunda
async function measureLoud(src, o, info, signal) {
  const pre = ['aresample=async=1:min_hard_comp=0.100000']; if (o.trimSilence) pre.push('silenceremove=start_periods=1:start_duration=0.05:start_threshold=-50dB');
  const txt = await run1([...trimArgs(o), '-i', src, ...durArgs(o, info), '-map', `0:a:${info.aidx || 0}`, '-vn', '-sn', '-dn', '-af', pre.concat('loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json').join(','), '-f', 'null', '-'], signal);
  const m = /\{[^{}]*"input_i"[^{}]*\}/.exec(txt); if (!m) return null;
  try { const j = JSON.parse(m[0]); return ['input_i', 'input_tp', 'input_lra', 'input_thresh', 'target_offset'].every(k => isFinite(+j[k])) ? j : null; } catch { return null; }
}
// frecuencias que acepta cada formato; si el original no cabe, la más cercana
const RATES = { mp3: [48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000], opus: [48000, 24000, 16000, 12000, 8000], ogg: null, m4a: [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000], ac3: [48000, 44100, 32000], amr: [8000], wma: [48000, 44100, 32000, 22050, 16000, 11025, 8000] };
function outRate(fmt, o, info) {
  if (fmt === 'amr') return 8000;
  const want = +o.rate || (info && info.arate) || 0, ok = RATES[fmt];
  if (!want) return +o.rate || 0;
  // siempre explícita: así el volumen parejo (que trabaja a 192 kHz por dentro) no cambia la frecuencia del resultado
  return !ok || ok.includes(want) ? want : ok.reduce((b, r) => Math.abs(r - want) < Math.abs(b - want) ? r : b, ok[0]);
}
function audioOpts(o, fmt, info) { const a = []; const r = fmt ? outRate(fmt, o, info) : +o.rate; if (r) a.push('-ar', String(r)); if (o.ch === 'mono') a.push('-ac', '1'); else if (o.ch === 'stereo') a.push('-ac', '2'); return a; }

// destino de video: contenedor + códecs
function videoPlan(c, to, o, info) {
  const q = o.q || 'equilibrada';
  const H = RES[o.res] && info.h ? Math.min(RES[o.res], info.h) : info.h || 720, W = info.w && info.h ? Math.round(info.w * H / info.h) : 1280;
  let kbps = kbpsFor(W, H, +o.fps || info.fps || 30, q);
  const D = effDur(o, info);
  if (+o.targetMB > 0 && D > 0) kbps = Math.max(150, Math.floor(+o.targetMB * 8192 / D - (o.mute ? 0 : 128)));
  const useBr = +o.targetMB > 0 ? kbps : 0;
  const A = o.mute || !info.hasAudio ? ['-an'] : null;
  const codecAV1 = o.vcodec === 'av1' && (has(c, 'libsvtav1') || has(c, 'libaom-av1'));
  const av1 = () => has(c, 'libsvtav1') ? ['-c:v', 'libsvtav1', '-crf', String({ alta: 26, equilibrada: 33, liviana: 42 }[q]), '-preset', '8', '-pix_fmt', 'yuv420p', ...(useBr ? ['-b:v', useBr + 'k'] : [])] : ['-c:v', 'libaom-av1', '-crf', String({ alta: 26, equilibrada: 33, liviana: 42 }[q]), '-cpu-used', '6', '-row-mt', '1', '-b:v', useBr ? useBr + 'k' : '0'];
  const vH = () => codecAV1 ? av1() : h264(c, q, useBr || (has(c, 'libx264') ? 0 : kbps));
  switch (to) {
    case 'mp4': return { ext: 'mp4', v: vH(), a: A || ['-c:a', 'aac', '-b:a', '160k'], extra: ['-movflags', '+faststart'] };
    case 'mov': return o.prores && has(c, 'prores_ks') ? { ext: 'mov', v: ['-c:v', 'prores_ks', '-profile:v', '3', '-pix_fmt', 'yuv422p10le'], a: A || ['-c:a', 'pcm_s16le'] } : { ext: 'mov', v: vH(), a: A || ['-c:a', 'aac', '-b:a', '160k'], extra: ['-movflags', '+faststart'] };
    case 'mkv': return { ext: 'mkv', v: vH(), a: A || ['-c:a', has(c, 'libopus') ? 'libopus' : 'aac', '-b:a', '160k'], extra: ['-c:s', 'copy'] };
    case 'webm': return { ext: 'webm', v: codecAV1 ? av1() : has(c, 'libvpx-vp9') ? ['-c:v', 'libvpx-vp9', '-b:v', useBr ? useBr + 'k' : '0', '-crf', String({ alta: 24, equilibrada: 32, liviana: 40 }[q]), '-row-mt', '1', '-deadline', 'good', '-cpu-used', '4'] : ['-c:v', 'libvpx', '-b:v', kbps + 'k'], a: A || ['-c:a', has(c, 'libopus') ? 'libopus' : 'libvorbis', '-b:a', '128k'] };
    case 'avi': return { ext: 'avi', v: ['-c:v', 'mpeg4', '-vtag', 'xvid', '-q:v', String({ alta: 2, equilibrada: 4, liviana: 7 }[q]), ...(useBr ? ['-b:v', useBr + 'k'] : [])], a: A || (has(c, 'libmp3lame') ? ['-c:a', 'libmp3lame', '-b:a', '192k'] : ['-c:a', 'ac3']) };
    case 'wmv': return { ext: 'wmv', v: ['-c:v', 'wmv2', '-b:v', (useBr || kbps * 1.6 | 0) + 'k'], a: A || ['-c:a', 'wmav2', '-b:a', '160k'] };
    case 'flv': return { ext: 'flv', v: h264(c, q, useBr || (has(c, 'libx264') ? 0 : kbps)), a: A || ['-c:a', 'aac', '-b:a', '128k', '-ar', '44100'] };
    case 'mpg': return { ext: 'mpg', v: ['-c:v', 'mpeg2video', '-q:v', String({ alta: 2, equilibrada: 4, liviana: 7 }[q]), '-maxrate', '15000k', '-bufsize', '2000k'], a: A || ['-c:a', 'mp2', '-b:a', '224k'], extra: ['-f', 'vob'] };
    case 'ts': return { ext: 'ts', v: vH(), a: A || ['-c:a', 'aac', '-b:a', '160k'], extra: ['-f', 'mpegts'] };
    case '3gp': return { ext: '3gp', v: h264(c, q === 'alta' ? 'equilibrada' : 'liviana', Math.min(useBr || kbps, 900)), a: A || ['-c:a', 'aac', '-b:a', '64k', '-ac', '1', '-ar', '22050'], vf: info.h > 480 ? ['scale=-2:480'] : [] };
    case 'ogv': return { ext: 'ogv', v: has(c, 'libtheora') ? ['-c:v', 'libtheora', '-q:v', String({ alta: 9, equilibrada: 7, liviana: 5 }[q])] : ['-c:v', 'libvpx', '-b:v', kbps + 'k'], a: A || ['-c:a', has(c, 'libvorbis') ? 'libvorbis' : 'flac', '-q:a', '5'] };
  }
  return null;
}

// formatos de imagen que el motor escribe
function imageEnc(c, to, o) {
  const q = o.q || 'equilibrada';
  switch (to) {
    case 'jpg': return { ext: 'jpg', a: ['-c:v', 'mjpeg', '-q:v', String({ alta: 2, equilibrada: 4, liviana: 8 }[q]), '-pix_fmt', 'yuvj444p'], flat: true };
    case 'png': return { ext: 'png', a: ['-c:v', 'png', '-pred', 'mixed'] };
    case 'webp': return { ext: 'webp', a: ['-c:v', 'libwebp', ...(o.lossless ? ['-lossless', '1'] : ['-quality', String({ alta: 92, equilibrada: 82, liviana: 65 }[q])]), '-compression_level', '5'] };
    case 'avif': return has(c, 'libaom-av1') ? { ext: 'avif', a: ['-c:v', 'libaom-av1', '-still-picture', '1', '-crf', String({ alta: 18, equilibrada: 28, liviana: 38 }[q]), '-cpu-used', '6', '-pix_fmt', 'yuv444p'], fmt: 'avif' } : has(c, 'libsvtav1') ? { ext: 'avif', a: ['-c:v', 'libsvtav1', '-crf', String({ alta: 20, equilibrada: 30, liviana: 40 }[q]), '-pix_fmt', 'yuv420p'], fmt: 'avif' } : null;
    case 'bmp': return { ext: 'bmp', a: ['-c:v', 'bmp', '-pix_fmt', 'bgr24'], flat: true };
    case 'tiff': return { ext: 'tif', a: ['-c:v', 'tiff', '-compression_algo', 'deflate'] };
    case 'tga': return { ext: 'tga', a: ['-c:v', 'targa'] };
    case 'jxl': return has(c, 'libjxl') ? { ext: 'jxl', a: ['-c:v', 'libjxl', '-distance', String({ alta: 0.5, equilibrada: 1, liviana: 2.5 }[q])] } : null;
    case 'jp2': return has(c, 'libopenjpeg') ? { ext: 'jp2', a: ['-c:v', 'libopenjpeg', '-q:v', String({ alta: 1, equilibrada: 5, liviana: 15 }[q])] } : (has(c, 'jpeg2000') ? { ext: 'jp2', a: ['-c:v', 'jpeg2000'] } : null);
    case 'ppm': return { ext: 'ppm', a: ['-c:v', 'ppm', '-pix_fmt', 'rgb24'], flat: true };
    case 'qoi': return has(c, 'qoi') ? { ext: 'qoi', a: ['-c:v', 'qoi'] } : null;
    case 'gif': return { ext: 'gif', a: [], gif: true };
    case 'pcx': return { ext: 'pcx', a: ['-c:v', 'pcx', '-pix_fmt', 'rgb24'], flat: true };
    case 'sgi': return { ext: 'sgi', a: ['-c:v', 'sgi'] };
    case 'dds': return null;
  }
  return null;
}

function imgScale(o) {
  const vf = [];
  const m = +o.maxSide || 0, pct = +o.pct || 0;
  if (m) vf.push(`scale='if(gte(iw,ih),min(iw,${m}),-1)':'if(gte(iw,ih),-1,min(ih,${m}))':flags=lanczos`);
  else if (pct && pct !== 100) vf.push(`scale=trunc(iw*${pct / 100}/2)*2:-1:flags=lanczos`);
  else if (+o.rw) vf.push(`scale='${o.up ? +o.rw : `min(iw,${+o.rw})`}':-1:flags=lanczos`);
  else if (+o.rh) vf.push(`scale=-1:'${o.up ? +o.rh : `min(ih,${+o.rh})`}':flags=lanczos`);
  return vf;
}
function flatten(bg) { const c = bg === 'negro' ? 'black' : 'white'; return [`split[a][b];[a]drawbox=c=${c}:t=fill[bgc];[bgc][b]overlay=format=auto`]; }

module.exports = { locate, caps, probe, exec, videoPlan, audioEnc, AUDIO_OUT, audioFilters, audioOpts, measureLoud, outRate, vfChain, trimArgs, durArgs, effDur, imageEnc, imgScale, flatten, h264, get bin() { return BIN; }, get probeBin() { return PROBE; } };
