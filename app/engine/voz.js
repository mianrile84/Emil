'use strict';
// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
//  huella · Emil · hecho a mano por MIGUEL CODE
//           ┌─┬─┬─┐       ____
//           ├─┼─┼─┤     /      \           ┌──────────────────────────────────────────┐
//           ├─┼─┼─┤    |  ◉  ◉  |          │  E M I L                                 │
//           ├─┼─┼─┤    |   ◡    |          │  el boticario: una cosa se vuelve otra   │
//           └─┴─┴─┘     \______/   (◍)     │                                          │
//              \\        /|    |\    |     │  hecho a mano por M I G U E L  C O D E   │
//               \\______/ |    | \___|     │  Miguel Ángel Rincón León · @mianrile    │
//                         |____|           │  the empire Labs · Bogotá · 2026         │
//                         /    \           └──────────────────────────────────────────┘
//                        ⌐      ¬      «dame un archivo y te devuelvo otro»
//  ᓚᘏᗢ huella de MIGUEL CODE · Miguel Ángel Rincón León · @mianrile · mianrile.com · the empire
// ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
// Emil 1.2 · transcripción de voz en el equipo, sin internet.
// Motor: Whisper «small» (OpenAI, licencia MIT) en ONNX cuantizado, con transformers.js y ONNX Runtime.
// El audio se parte en los silencios (trozos de 20 a 28 s) para mostrar el avance, poder cancelar y no cortar palabras.
const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const FF = require('./ffmpeg');
const { register } = require('./registry');
const { AUDIO_IN, VIDEO_IN } = require('./media');

const RATE = 16000;
let ASR = null, LOADING = null;
async function asr() {
  if (ASR) return ASR; if (LOADING) return LOADING;
  LOADING = (async () => {
    const T = await import('@huggingface/transformers');
    T.env.allowRemoteModels = false; T.env.allowLocalModels = true;
    T.env.localModelPath = path.join(__dirname, '..', 'vendor', 'voz') + path.sep;
    T.env.cacheDir = path.join(os.tmpdir(), 'emil-voz');
    T.env.backends.onnx.numThreads = Math.max(1, Math.min(8, os.cpus().length - 1));
    ASR = await T.pipeline('automatic-speech-recognition', 'whisper-small', { dtype: 'q8', device: 'cpu' });
    return ASR;
  })();
  try { return await LOADING; } finally { LOADING = null; }
}

// audio a 16 kHz, mono, números de punto flotante (lo que pide el modelo)
function decode(src, signal, o = {}) {
  const a0 = Math.max(0, +o.start || 0), b0 = +o.end > a0 ? +o.end : 0; // Transmutador 1.4: solo el tramo marcado
  return new Promise((ok, no) => {
    const p = spawn(FF.bin || (FF.locate(path.join(__dirname, '..')), FF.bin), ['-v', 'error', ...(a0 ? ['-ss', String(a0)] : []), '-i', src, ...(b0 ? ['-t', String(b0 - a0)] : []), '-vn', '-ac', '1', '-ar', String(RATE), '-af', 'highpass=f=60', '-f', 'f32le', '-'], { windowsHide: true });
    const parts = []; let err = ''; p.stdout.on('data', d => parts.push(d)); p.stderr.on('data', d => { err += d; });
    const stop = () => { try { p.kill(); } catch { } }; if (signal) signal.addEventListener('abort', stop, { once: true });
    p.on('error', no); p.on('close', code => { if (signal && signal.aborted) return no(Object.assign(new Error('Cancelado'), { cancelled: true })); const b = Buffer.concat(parts); if (!b.length) return no(new Error(code ? 'No se pudo leer el audio: ' + err.slice(-200) : 'El archivo no tiene sonido.')); const a = new Float32Array(b.length >> 2); for (let i = 0; i < a.length; i++) a[i] = b.readFloatLE(i * 4); ok(a); });
  });
}
// cortes en los silencios: busca el punto más callado entre 20 y 28 s de cada trozo
function pieces(pcm) {
  const win = RATE / 50, n = Math.floor(pcm.length / win), rms = new Float32Array(n); // energía cada 20 ms
  for (let i = 0; i < n; i++) { let s = 0; for (let j = i * win; j < (i + 1) * win; j++) s += pcm[j] * pcm[j]; rms[i] = Math.sqrt(s / win); }
  const sorted = Array.from(rms).sort((a, b) => a - b), floor = sorted[Math.floor(n * 0.1)] || 0, loud = sorted[Math.floor(n * 0.9)] || 0;
  const out = []; let a = 0; const minF = 20 * 50, maxF = 28 * 50;
  while (a < n) {
    if (n - a <= maxF) { out.push([a, n]); break; }
    let best = a + maxF, bv = Infinity; for (let i = a + minF; i < a + maxF; i++) { const v = rms[i] + (rms[i - 1] || 0) + (rms[i + 1] || 0); if (v < bv) { bv = v; best = i; } }
    out.push([a, best]); a = best;
  }
  // un trozo casi en silencio no se transcribe: así el modelo no «inventa» frases
  const thr = Math.max(0.004, floor * 2.5, loud * 0.06);
  return out.map(([s, e]) => { let m = 0; for (let i = s; i < e; i++) m = Math.max(m, rms[i]); return { s: s * win, e: Math.min(pcm.length, e * win), speech: m > thr }; });
}
// el propio modelo dice qué idioma oye en los primeros segundos con voz
async function detect(model, pcm) {
  try {
    const T = await import('@huggingface/transformers'), gc = model.model.generation_config || require(path.join(__dirname, '..', 'vendor', 'voz', 'whisper-small', 'generation_config.json'));
    const map = gc.lang_to_id || require(path.join(__dirname, '..', 'vendor', 'voz', 'whisper-small', 'generation_config.json')).lang_to_id;
    const { input_features } = await model.processor(pcm);
    const out = await model.model({ input_features, decoder_input_ids: new T.Tensor('int64', BigInt64Array.from([BigInt(gc.decoder_start_token_id || 50258)]), [1, 1]) });
    const lg = out.logits.data; let best = 'es', bv = -Infinity; for (const [tok, id] of Object.entries(map)) if (lg[id] > bv) { bv = lg[id]; best = tok.replace(/[<|>]/g, ''); }
    return best;
  } catch { return 'es'; }
}
const JUNK = /^(\s*(subt[ií]tulos? (realizados? )?por|amara\.org|gracias por ver(nos)?|thanks for watching|¡?suscr[ií]bete)[^.]*\.?\s*)+$/i;
const LANGS = { auto: null, es: 'es', en: 'en', pt: 'pt', fr: 'fr', it: 'it', de: 'de' };

// si eliges varias salidas del mismo audio (Word + SRT…), se escucha una sola vez
const CACHE = new Map();
async function transcribe(ctx) {
  const o = ctx.opts || {}; let st; try { st = fs.statSync(ctx.src); } catch { }
  const key = [ctx.src, st && st.size, st && st.mtimeMs, o.lang || 'auto', +o.start || 0, +o.end || 0].join('|');
  if (CACHE.has(key)) { const c = CACHE.get(key); const r = await c; ctx.progress(1); return r; }
  const job = (process.versions.electron && !process.env.EMIL_VOZ_INPROC ? viaChild : transcribe0)(ctx); CACHE.set(key, job); job.catch(() => CACHE.delete(key));
  if (CACHE.size > 20) CACHE.delete(CACHE.keys().next().value);
  return job;
}
// En Emil la voz se reconoce en un proceso aparte: la ventana no se traba, la memoria del modelo
// se libera sola y, si algo falla, Emil sigue en pie. Se reusa mientras haya trabajo y se cierra a los 3 minutos sin uso.
let CHILD = null, SEQ = 0; const JOBS = new Map(); let IDLE = null;
function child() {
  if (CHILD && CHILD.connected) return CHILD;
  const env = Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1', EMIL_VOZ_INPROC: '1' });
  if (FF.bin || FF.locate(path.join(__dirname, '..'))) env.EMIL_FFMPEG = FF.bin;
  const c = require('child_process').fork(path.join(__dirname, 'voz-proceso.js'), [], { execPath: process.execPath, env, stdio: ['ignore', 'ignore', 'pipe', 'ipc'], windowsHide: true });
  let err = ''; c.stderr.on('data', d => { err = (err + d).slice(-2000); });
  c.on('message', m => { const j = JOBS.get(m.id); if (!j) return; if (m.p != null) return j.ctx.progress(m.p);
    JOBS.delete(m.id); if (m.ok) j.ok(m.r); else j.no(Object.assign(new Error(m.error), m.code ? { code: m.code } : {}, m.cancelled ? { cancelled: true } : {})); idle(); });
  c.on('exit', code => { if (CHILD === c) CHILD = null; for (const [id, j] of JOBS) { if (j.c !== c) continue; JOBS.delete(id); j.no(j.cancel ? Object.assign(new Error('Cancelado'), { cancelled: true }) : new Error('El motor de voz se cerró de forma inesperada (' + code + '). ' + (err.split('\n').filter(Boolean).pop() || '').slice(0, 200))); } });
  return (CHILD = c);
}
function idle() { clearTimeout(IDLE); if (!JOBS.size) IDLE = setTimeout(() => { if (CHILD && !JOBS.size) { CHILD.kill(); CHILD = null; } }, 180000); }
function viaChild(ctx) {
  return new Promise((ok, no) => {
    clearTimeout(IDLE); const c = child(), id = ++SEQ, j = { ok, no, ctx, c }; JOBS.set(id, j);
    if (ctx.signal) { if (ctx.signal.aborted) { JOBS.delete(id); return no(Object.assign(new Error('Cancelado'), { cancelled: true })); }
      ctx.signal.addEventListener('abort', () => { if (JOBS.has(id)) { j.cancel = true; c.kill(); } }, { once: true }); }
    c.send({ id, src: ctx.src, opts: ctx.opts || {} });
  });
}
async function transcribe0(ctx) {
  const o = ctx.opts || {}, signal = ctx.signal;
  ctx.progress(0.01); const pcm = await decode(ctx.src, signal, o); const dur = pcm.length / RATE, T0 = Math.max(0, +o.start || 0); // los tiempos quedan como en la grabación original
  ctx.progress(0.04); const model = await asr(); if (signal.aborted) throw Object.assign(new Error('Cancelado'), { cancelled: true });
  let lang = LANGS[o.lang || 'auto'] || null; const P0 = pieces(pcm); let detected = null;
  if (!lang) { const first = P0.find(p => p.speech); if (first) { detected = await detect(model, pcm.subarray(first.s, Math.min(first.e, first.s + 30 * RATE))); lang = detected; } }
  const P = P0, total = P.reduce((s, p) => s + (p.speech ? p.e - p.s : 0), 0) || 1; let doneLen = 0;
  const segs = []; let rate = 0.4; // segundos de cálculo por segundo de audio (se ajusta solo)
  for (const p of P) {
    if (signal.aborted) throw Object.assign(new Error('Cancelado'), { cancelled: true });
    if (!p.speech) continue;
    // avance continuo mientras se escucha el trozo: se estima con la velocidad medida en los anteriores
    const base = 0.05 + 0.93 * doneLen / total, span = 0.93 * (p.e - p.s) / total, secs = (p.e - p.s) / RATE, t0 = Date.now();
    const tick = setInterval(() => ctx.progress(base + span * Math.min(0.95, (Date.now() - t0) / 1000 / (secs * rate))), 400);
    let r; try { r = await model(pcm.subarray(p.s, p.e), { language: lang, task: 'transcribe', return_timestamps: true, chunk_length_s: 30 }); } finally { clearInterval(tick); }
    rate = rate * 0.5 + ((Date.now() - t0) / 1000 / secs) * 0.5;
    const off = T0 + p.s / RATE, len = (p.e - p.s) / RATE;
    for (const c of (r.chunks && r.chunks.length ? r.chunks : [{ timestamp: [0, len], text: r.text }])) {
      const t = String(c.text || '').replace(/\s+/g, ' ').trim(); if (!t || JUNK.test(t)) continue;
      const a = off + (c.timestamp[0] || 0), b = off + (c.timestamp[1] == null ? len : Math.min(c.timestamp[1], len)); segs.push({ a, b: Math.max(b, a + 0.3), t });
    }
    doneLen += p.e - p.s; ctx.progress(0.05 + 0.93 * doneLen / total);
  }
  if (!segs.length) throw Object.assign(new Error('No se escuchó voz en este archivo.'), { code: 'NOVOZ' });
  return { segs, dur, from: T0, lang: detected ? detected : (o.lang || 'auto'), detected: !!detected };
}

// ---------- formatos de salida ----------
const hms = (t, ms) => { const s = Math.max(0, t), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = Math.floor(s) % 60, f = Math.round((s - Math.floor(s)) * 1000); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}${ms ? ms + String(f).padStart(3, '0') : ''}`; };
// párrafos: une frases seguidas hasta una pausa larga o unos 45 s
function paragraphs(segs) { const out = []; let cur = null; for (const s of segs) { if (!cur || s.a - cur.b > 1.6 || s.b - cur.a > 35) { cur = { a: s.a, b: s.b, t: s.t }; out.push(cur); } else { cur.b = s.b; cur.t += ' ' + s.t; } } return out; }
// subtítulos: máximo dos líneas de 42 caracteres y 6 s por bloque
function cues(segs) {
  const two = w => { if (w.length <= 42) return w; const mid = w.length / 2; let k = -1, bd = 1e9; for (let i = 0; i < w.length; i++) if (w[i] === ' ' && Math.abs(i - mid) < bd) { bd = Math.abs(i - mid); k = i; } return k > 0 ? w.slice(0, k) + '\n' + w.slice(k + 1) : w; };
  const out = []; for (const s of segs) {
    // primero por frases, luego las frases largas por palabras; el tiempo se reparte según el largo del texto
    const parts = []; for (const f of s.t.split(/(?<=[.!?…])\s+/)) { if (f.length <= 84) { parts.push(f); continue; } const w = f.split(' '), n = Math.ceil(f.length / 80), per = Math.ceil(w.length / n); for (let i = 0; i < n; i++) { const x = w.slice(i * per, (i + 1) * per).join(' '); if (x) parts.push(x); } }
    const tot = parts.reduce((a, p) => a + p.length, 0) || 1; let t = s.a;
    for (const p of parts) { const d = (s.b - s.a) * p.length / tot; out.push({ a: t, b: t + d, t: two(p) }); t += d; }
  } return out;
}
const LNAME = { auto: 'detectado solo', es: 'español', en: 'inglés', pt: 'portugués', fr: 'francés', it: 'italiano', de: 'alemán', ca: 'catalán', gl: 'gallego', eu: 'euskera', nl: 'neerlandés', ja: 'japonés', zh: 'chino', ko: 'coreano', ru: 'ruso', ar: 'árabe' };
async function toDocx(ctx, R) {
  const D = require('docx'), o = ctx.opts || {}, stamps = o.stamps !== 'no', kids = [];
  const gray = '7A7466', ink = '222222';
  kids.push(new D.Paragraph({ heading: D.HeadingLevel.TITLE, children: [new D.TextRun({ text: 'Transcripción · ' + ctx.baseName })] }));
  kids.push(new D.Paragraph({ spacing: { after: 240 }, children: [new D.TextRun({ text: `Duración ${hms(R.dur)}${R.from ? ` (tramo desde ${hms(R.from)})` : ''} · idioma ${LNAME[R.lang] || R.lang}${R.detected ? ' (detectado)' : ''} · transcrito en este equipo con Emil el ${new Date().toLocaleDateString('es-CO', { year: 'numeric', month: 'long', day: 'numeric' })}`, color: gray, size: 18 })] }));
  for (const p of paragraphs(R.segs)) kids.push(new D.Paragraph({ spacing: { after: 160 }, children: [...(stamps ? [new D.TextRun({ text: '[' + hms(p.a) + ']  ', color: 'B07A12', bold: true, font: 'Consolas', size: 19 })] : []), new D.TextRun({ text: p.t, color: ink })] }));
  kids.push(new D.Paragraph({ spacing: { before: 240 }, children: [new D.TextRun({ text: 'Transcripción automática: revisa nombres propios, cifras y términos técnicos antes de usarla.', italics: true, color: gray, size: 17 })] }));
  const doc = new D.Document({ creator: 'Emil · the empire', title: 'Transcripción · ' + ctx.baseName, styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } }, sections: [{ children: kids }] });
  const out = ctx.out('docx', ' - transcripción'); fs.writeFileSync(out, await D.Packer.toBuffer(doc)); return [out];
}
const WITH = { from: f => AUDIO_IN.includes(f) || f === 'aac' || VIDEO_IN.includes(f) };
const routes = [
  ['voz-docx', 'Transcripción en Word (con marcas de tiempo)', 'docx', 'Documento', 'Ideal para grabaciones de reuniones y entrevistas', (ctx, R) => toDocx(ctx, R)],
  ['voz-txt', 'Transcripción en texto (TXT)', 'txt', 'Documento', 'Con o sin marcas de tiempo', (ctx, R) => { const st = (ctx.opts || {}).stamps !== 'no', out = ctx.out('txt', ' - transcripción'); fs.writeFileSync(out, '\ufeff' + paragraphs(R.segs).map(p => (st ? '[' + hms(p.a) + '] ' : '') + p.t).join('\r\n\r\n') + '\r\n'); return [out]; }],
  ['voz-srt', 'Subtítulos desde la voz (SRT)', 'srt', 'Subtítulos', 'Para videos y redes', (ctx, R) => { const out = ctx.out('srt'); fs.writeFileSync(out, cues(R.segs).map((c, i) => `${i + 1}\r\n${hms(c.a, ',')} --> ${hms(c.b, ',')}\r\n${c.t.replace(/\n/g, '\r\n')}\r\n`).join('\r\n')); return [out]; }],
  ['voz-vtt', 'Subtítulos desde la voz (VTT)', 'vtt', 'Subtítulos', 'Para páginas web', (ctx, R) => { const out = ctx.out('vtt'); fs.writeFileSync(out, 'WEBVTT\n\n' + cues(R.segs).map(c => `${hms(c.a, '.')} --> ${hms(c.b, '.')}\n${c.t}\n`).join('\n')); return [out]; }],
];
for (const [id, label, ext, group, hint, write] of routes) register({
  id, label, ext, group, hint, opts: 'voz', needs: 'ffmpeg', from: WITH.from,
  async run(ctx) {
    if (VIDEO_IN.includes(ctx.fmt)) { const info = await FF.probe(ctx.src); if (!info.hasAudio) throw new Error('Este video no tiene sonido.'); }
    const R = await transcribe(ctx); return write(ctx, R);
  },
});

module.exports = { transcribe, transcribe0, pieces, paragraphs, cues, hms, asr };
