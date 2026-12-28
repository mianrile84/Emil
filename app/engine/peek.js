'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Vista previa de video para elegir de dónde sale un GIF, los fotogramas o la portada:
// cuadros sueltos (sirve con cualquier formato que lea el motor) y, si la ventana no puede
// reproducir el original (AVI, WMV, MKV raros…), una copia liviana solo para mirar.
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { spawn } = require('child_process');
const FF = require('./ffmpeg');
const bin = () => FF.bin || (FF.locate(path.join(__dirname, '..')), FF.bin);

function run(args, { buffer = false, timeout = 60000 } = {}) {
  return new Promise((ok, no) => {
    const p = spawn(bin(), ['-hide_banner', '-loglevel', 'error', ...args], { windowsHide: true });
    const out = [], err = []; let t = setTimeout(() => { p.kill(); no(new Error('La vista previa tardó demasiado.')); }, timeout);
    p.stdout.on('data', d => buffer && out.push(d)); p.stderr.on('data', d => err.push(d));
    p.on('error', e => { clearTimeout(t); no(e); });
    p.on('close', c => { clearTimeout(t); if (c === 0) ok(Buffer.concat(out)); else no(new Error(String(Buffer.concat(err)).trim().split('\n').pop() || 'No se pudo leer el video.')); });
  });
}

// un cuadro del segundo «t», como imagen JPEG lista para mostrar
const CACHE = new Map();
async function frameAt(src, t, w) {
  const key = `${src}|${(+t || 0).toFixed(2)}|${w}`; if (CACHE.has(key)) return CACHE.get(key);
  const buf = await run(['-ss', String(Math.max(0, +t || 0)), '-i', src, '-frames:v', '1', '-an', '-sn', '-vf', `scale=${Math.max(32, Math.min(640, +w || 160))}:-2`, '-q:v', '5', '-f', 'image2pipe', '-c:v', 'mjpeg', '-'], { buffer: true, timeout: 20000 });
  if (!buf.length) throw new Error('Ese momento del video no tiene imagen.');
  const url = 'data:image/jpeg;base64,' + buf.toString('base64');
  if (CACHE.size > 300) CACHE.clear(); CACHE.set(key, url); return url;
}

// copia liviana (360p, H.264) para reproducir en la ventana; se guarda en la carpeta temporal y se reusa
async function proxy(src) {
  const st = fs.statSync(src);
  const id = crypto.createHash('sha1').update(src + '|' + st.size + '|' + st.mtimeMs).digest('hex').slice(0, 16);
  const dir = path.join(os.tmpdir(), 'emil-vista'); fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, id + '.mp4');
  if (fs.existsSync(out) && fs.statSync(out).size > 0) return { path: out };
  const tmp = out + '.part.mp4';
  const caps = await FF.caps(); const venc = caps.enc.has('libx264') ? ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '30'] : caps.enc.has('libopenh264') ? ['-c:v', 'libopenh264', '-b:v', '700k'] : ['-c:v', 'mpeg4', '-q:v', '6'];
  const info = await FF.probe(src).catch(() => ({}));
  if (info && info.hasVideo === false) await run(['-y', '-i', src, '-map', '0:a:0', '-vn', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', tmp], { timeout: 15 * 60000 }); // solo sonido
  else await run(['-y', '-i', src, '-map', '0:v:0', '-map', '0:a:0?', '-vf', 'scale=-2:360,format=yuv420p', ...venc, '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', tmp], { timeout: 15 * 60000 });
  fs.renameSync(tmp, out); return { path: out };
}

// Transmutador 1.4 · la forma de la onda para marcar el tramo de un audio: «n» picos de 0 a 1
const PEAKS = new Map();
async function peaks(src, n) {
  n = Math.max(100, Math.min(4000, +n || 1200)); let st; try { st = fs.statSync(src); } catch { }
  const key = [src, st && st.size, st && st.mtimeMs, n].join('|'); if (PEAKS.has(key)) return PEAKS.get(key);
  const RATE = 4000, buf = await run(['-i', src, '-vn', '-sn', '-ac', '1', '-ar', String(RATE), '-f', 's16le', '-'], { buffer: true, timeout: 5 * 60000 });
  const len = buf.length >> 1; if (!len) throw new Error('Este archivo no tiene sonido.');
  const out = new Array(n).fill(0), per = len / n; let top = 1;
  for (let i = 0; i < n; i++) { let m = 0; const a = Math.floor(i * per), b = Math.min(len, Math.floor((i + 1) * per)); for (let j = a; j < b; j++) { const v = Math.abs(buf.readInt16LE(j * 2)); if (v > m) m = v; } out[i] = m; if (m > top) top = m; }
  const r = { dur: len / RATE, peaks: out.map(v => +(v / top).toFixed(3)) };
  if (PEAKS.size > 40) PEAKS.clear(); PEAKS.set(key, r); return r;
}

// 1.4.1 · la imagen para el editor de fondo, derecha (giro EXIF aplicado) y con su transparencia, como PNG
async function pixels(src, max) {
  max = Math.max(256, Math.min(4096, +max || 2400));
  const buf = await run(['-i', src, '-frames:v', '1', '-an', '-sn', '-vf', `scale='min(${max},iw)':'min(${max},ih)':force_original_aspect_ratio=decrease:flags=lanczos,format=rgba`, '-f', 'image2pipe', '-c:v', 'png', '-'], { buffer: true, timeout: 60000 });
  if (!buf.length) throw new Error('No se pudo leer la imagen.');
  return 'data:image/png;base64,' + buf.toString('base64');
}

module.exports = { frameAt, proxy, peaks, pixels };
