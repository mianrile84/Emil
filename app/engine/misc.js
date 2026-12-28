'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Subtítulos, fuentes y comprimidos.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { register } = require('./registry');
const { readText } = require('./docs');

// ================= SUBTÍTULOS =================
const ms = (h, m, s, f) => ((+h * 60 + +m) * 60 + +s) * 1000 + +f;
function parseSubs(t, fmt) {
  t = t.replace(/\r\n?/g, '\n').replace(/^\ufeff/, ''); const cues = [];
  if (fmt === 'srt' || fmt === 'vtt') {
    for (const b of t.split(/\n{2,}/)) { const m = /(?:(\d+):)?(\d{1,2}):(\d{2})[,.](\d{3})\s*-->\s*(?:(\d+):)?(\d{1,2}):(\d{2})[,.](\d{3})/.exec(b); if (!m) continue; const lines = b.split('\n'); const i = lines.findIndex(l => l.includes('-->')); cues.push({ a: ms(m[1] || 0, m[2], m[3], m[4]), b: ms(m[5] || 0, m[6], m[7], m[8]), t: lines.slice(i + 1).join('\n').replace(/<\/?[^>]+>/g, s => /^<\/?[biu]>$/.test(s) ? s : '').trim() }); }
  } else if (fmt === 'ass') {
    let fields = null; for (const l of t.split('\n')) { if (/^Format:/i.test(l) && fields === null && /Text/.test(l) && /Start/.test(l)) fields = l.slice(7).split(',').map(s => s.trim().toLowerCase()); const m = /^Dialogue:\s*(.*)$/i.exec(l); if (!m) continue; const f = fields || ['layer', 'start', 'end', 'style', 'name', 'marginl', 'marginr', 'marginv', 'effect', 'text']; const parts = m[1].split(','); const vals = parts.slice(0, f.length - 1).concat(parts.slice(f.length - 1).join(',')); const g = k => vals[f.indexOf(k)] || ''; const tm = s => { const x = /(\d+):(\d+):(\d+)[.:](\d+)/.exec(s); return x ? ms(x[1], x[2], x[3], (x[4] + '0').slice(0, 3)) : 0; }; cues.push({ a: tm(g('start')), b: tm(g('end')), t: g('text').replace(/\\N/gi, '\n').replace(/\{[^}]*\}/g, '').trim() }); }
  } else if (fmt === 'sbv') {
    for (const b of t.split(/\n{2,}/)) { const m = /^(\d+):(\d+):(\d+)\.(\d{3}),(\d+):(\d+):(\d+)\.(\d{3})/.exec(b); if (m) cues.push({ a: ms(m[1], m[2], m[3], m[4]), b: ms(m[5], m[6], m[7], m[8]), t: b.split('\n').slice(1).join('\n').trim() }); }
  } else if (fmt === 'lrc') {
    const ls = []; for (const l of t.split('\n')) { const tags = [...l.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)]; const txt = l.replace(/\[[^\]]*\]/g, '').trim(); for (const g of tags) ls.push({ a: Math.round((+g[1] * 60 + +g[2]) * 1000), t: txt }); }
    ls.sort((x, y) => x.a - y.a).forEach((c, i, arr) => { if (c.t) cues.push({ a: c.a, b: arr[i + 1] ? arr[i + 1].a : c.a + 4000, t: c.t }); });
  } else if (fmt === 'sub') {
    const fps = 23.976; for (const l of t.split('\n')) { const m = /^\{(\d+)\}\{(\d+)\}(.*)$/.exec(l); if (m) cues.push({ a: Math.round(+m[1] / fps * 1000), b: Math.round(+m[2] / fps * 1000), t: m[3].replace(/\|/g, '\n').replace(/\{[^}]*\}/g, '') }); }
  }
  return cues;
}
const T = (x, sep = ',', hours = true) => { const h = Math.floor(x / 3600000), m = Math.floor(x / 60000) % 60, s = Math.floor(x / 1000) % 60, f = x % 1000; return `${hours ? String(h).padStart(2, '0') + ':' : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}${sep}${String(f).padStart(3, '0')}`; };
function writeSubs(cues, to, o = {}) {
  const sh = +o.shift || 0; cues = cues.map(c => ({ ...c, a: Math.max(0, c.a + sh), b: Math.max(0, c.b + sh) }));
  switch (to) {
    case 'srt': return cues.map((c, i) => `${i + 1}\r\n${T(c.a)} --> ${T(c.b)}\r\n${c.t.replace(/\n/g, '\r\n')}\r\n`).join('\r\n');
    case 'vtt': return 'WEBVTT\n\n' + cues.map(c => `${T(c.a, '.')} --> ${T(c.b, '.')}\n${c.t}\n`).join('\n');
    case 'sbv': return cues.map(c => `${T(c.a, '.').replace(/^0/, '')},${T(c.b, '.').replace(/^0/, '')}\n${c.t}\n`).join('\n');
    case 'ass': { const t = x => { const h = Math.floor(x / 3600000), m = Math.floor(x / 60000) % 60, s = Math.floor(x / 1000) % 60, cs = Math.floor(x % 1000 / 10); return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`; }; return `[Script Info]\nTitle: Emil\nScriptType: v4.00+\nPlayResX: 1920\nPlayResY: 1080\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Default,Arial,64,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,3,1,2,60,60,60,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n` + cues.map(c => `Dialogue: 0,${t(c.a)},${t(c.b)},Default,,0,0,0,,${c.t.replace(/<\/?[biu]>/g, '').replace(/\n/g, '\\N')}`).join('\n') + '\n'; }
    case 'lrc': return cues.map(c => `[${String(Math.floor(c.a / 60000)).padStart(2, '0')}:${(c.a % 60000 / 1000).toFixed(2).padStart(5, '0')}]${c.t.replace(/\n/g, ' ')}`).join('\n') + '\n';
    case 'txt': return cues.map(c => c.t.replace(/<\/?[biu]>/g, '')).join('\n').replace(/\n{2,}/g, '\n') + '\n';
  }
}
const SUB_IN = ['srt', 'vtt', 'ass', 'sbv', 'lrc', 'sub'];
for (const [to, label, hint] of [['srt', 'SubRip (SRT)', 'El más compatible'], ['vtt', 'WebVTT', 'Para la web y YouTube'], ['ass', 'ASS (con estilo)', ''], ['sbv', 'YouTube (SBV)', ''], ['lrc', 'Letras sincronizadas (LRC)', ''], ['txt', 'Transcripción (TXT)', 'Solo el texto, sin tiempos']]) register({
  id: 'sub-' + to, label, ext: to, group: to === 'txt' ? 'Documento' : 'Subtítulos', needs: 'js', opts: to === 'txt' ? null : 'subs', hint, from: f => SUB_IN.includes(f) && f !== to,
  async run(ctx) { const cues = parseSubs(readText(ctx.src), ctx.fmt); if (!cues.length) throw new Error('No encontré subtítulos con tiempos en este archivo.'); const o = ctx.out(to); fs.writeFileSync(o, (to === 'srt' || to === 'txt' ? '\ufeff' : '') + writeSubs(cues, to, ctx.opts)); return [o]; },
});

// ================= FUENTES =================
function sfntToWoff(b) {
  const n = b.readUInt16BE(4); const flavor = b.readUInt32BE(0); const tabs = [];
  for (let i = 0; i < n; i++) { const o = 12 + i * 16; tabs.push({ tag: b.readUInt32BE(o), sum: b.readUInt32BE(o + 4), off: b.readUInt32BE(o + 8), len: b.readUInt32BE(o + 12) }); }
  const comp = tabs.map(t => { const raw = b.slice(t.off, t.off + t.len); const z = zlib.deflateSync(raw, { level: 9 }); return z.length < raw.length ? z : raw; });
  let size = 44 + 20 * n; const offs = comp.map(c => { const o = size; size += (c.length + 3) & ~3; return o; });
  const out = Buffer.alloc(size); out.write('wOFF', 0, 'latin1'); out.writeUInt32BE(flavor, 4); out.writeUInt32BE(size, 8); out.writeUInt16BE(n, 12); out.writeUInt32BE(b.length, 16); out.writeUInt16BE(1, 20);
  tabs.forEach((t, i) => { const o = 44 + i * 20; out.writeUInt32BE(t.tag, o); out.writeUInt32BE(offs[i], o + 4); out.writeUInt32BE(comp[i].length, o + 8); out.writeUInt32BE(t.len, o + 12); out.writeUInt32BE(t.sum, o + 16); comp[i].copy(out, offs[i]); });
  return out;
}
function woffToSfnt(b) {
  const flavor = b.readUInt32BE(4), n = b.readUInt16BE(12); const tabs = [];
  for (let i = 0; i < n; i++) { const o = 44 + i * 20; const t = { tag: b.readUInt32BE(o), off: b.readUInt32BE(o + 4), clen: b.readUInt32BE(o + 8), len: b.readUInt32BE(o + 12), sum: b.readUInt32BE(o + 16) }; const raw = b.slice(t.off, t.off + t.clen); t.data = t.clen < t.len ? zlib.inflateSync(raw) : raw; tabs.push(t); }
  let es = 0; while (1 << (es + 1) <= n) es++; const sr = (1 << es) * 16;
  let size = 12 + 16 * n; const offs = tabs.map(t => { const o = size; size += (t.len + 3) & ~3; return o; });
  const out = Buffer.alloc(size); out.writeUInt32BE(flavor, 0); out.writeUInt16BE(n, 4); out.writeUInt16BE(sr, 6); out.writeUInt16BE(es, 8); out.writeUInt16BE(n * 16 - sr, 10);
  tabs.sort((a, b) => a.tag - b.tag).forEach((t, i) => { const o = 12 + i * 16; out.writeUInt32BE(t.tag, o); out.writeUInt32BE(t.sum, o + 4); out.writeUInt32BE(offs[i], o + 8); out.writeUInt32BE(t.len, o + 12); t.data.copy(out, offs[i]); });
  return out;
}
async function toSfnt(ctx) { const b = fs.readFileSync(ctx.src); if (ctx.fmt === 'woff') return woffToSfnt(b); if (ctx.fmt === 'woff2') { const w = require('wawoff2'); return Buffer.from(await w.decompress(b)); } return b; }
const isCff = b => b.slice(0, 4).toString('latin1') === 'OTTO';
const FONT_IN = ['ttf', 'otf', 'woff', 'woff2'];
register({ id: 'font-woff2', label: 'WOFF2 (web, la más liviana)', ext: 'woff2', group: 'Fuente', needs: 'js', from: f => FONT_IN.includes(f) && f !== 'woff2', async run(ctx) { const o = ctx.out('woff2'); fs.writeFileSync(o, Buffer.from(await require('wawoff2').compress(await toSfnt(ctx)))); return [o]; } });
register({ id: 'font-woff', label: 'WOFF (web)', ext: 'woff', group: 'Fuente', needs: 'js', from: f => FONT_IN.includes(f) && f !== 'woff', async run(ctx) { const o = ctx.out('woff'); fs.writeFileSync(o, sfntToWoff(await toSfnt(ctx))); return [o]; } });
register({ id: 'font-desk', label: 'Fuente para instalar (TTF/OTF)', ext: 'ttf', group: 'Fuente', needs: 'js', from: f => f === 'woff' || f === 'woff2', hint: 'Para usarla en Windows', async run(ctx) { const b = await toSfnt(ctx); const o = ctx.out(isCff(b) ? 'otf' : 'ttf'); fs.writeFileSync(o, b); return [o]; } });

// ================= COMPRIMIDOS =================
async function listEntries(ctx) {
  const b = () => fs.readFileSync(ctx.src); const out = [];
  if (ctx.fmt === 'zip' && ctx.opts && ctx.opts.pass) return require('./tools').extractAll(ctx);
  if (ctx.fmt === 'zip') { let z; try { z = await require('jszip').loadAsync(b(), { decodeFileName: bytes => { const s = Buffer.from(bytes).toString('utf8'); return s.includes('\ufffd') ? require('iconv-lite').decode(Buffer.from(bytes), 'cp437') : s; } }); } catch (e) { if (/encrypt/i.test(e.message)) return require('./tools').extractAll(ctx); throw e; } if (Object.values(z.files).some(f => f._data && f._data.compressedSize != null && (f.options || {}).encrypted)) return require('./tools').extractAll(ctx); for (const [n, f] of Object.entries(z.files)) if (!f.dir) out.push({ name: n, data: () => f.async('nodebuffer'), date: f.date }); return out; }
  if (ctx.fmt === 'gz') { const name = path.basename(ctx.src).replace(/\.gz$/i, '') || 'archivo'; return [{ name, data: async () => zlib.gunzipSync(b()) }]; }
  if (ctx.fmt === 'tar' || ctx.fmt === 'tgz') {
    const buf = ctx.fmt === 'tgz' ? zlib.gunzipSync(b()) : b(); let o = 0; let longName = null;
    while (o + 512 <= buf.length) { const h = buf.slice(o, o + 512); if (h.every(x => x === 0)) break; let name = h.slice(0, 100).toString('utf8').replace(/\0.*$/s, ''); const prefix = h.slice(345, 500).toString('utf8').replace(/\0.*$/s, ''); if (prefix) name = prefix + '/' + name; const size = parseInt(h.slice(124, 136).toString().replace(/\0/g, '').trim() || '0', 8); const type = String.fromCharCode(h[156] || 48); const data = buf.slice(o + 512, o + 512 + size);
      if (type === 'L') longName = data.toString('utf8').replace(/\0.*$/s, ''); else if (type === '0' || type === '\0') { out.push({ name: longName || name, data: async () => data }); longName = null; } else if (type !== 'x' && type !== 'g') longName = null;
      o += 512 + Math.ceil(size / 512) * 512; }
    return out;
  }
  // 7z, rar, xz, bz2, cab, iso: los abre 7-Zip (incluido); si no puede, el «tar» que trae Windows
  try { return await require('./tools').extractAll(ctx); } catch (e) { if (e.code === 'PASS' || !ctx.env.tar) throw e; }
  const dir = fs.mkdtempSync(path.join(ctx.tmp, 'x-'));
  await new Promise((res, rej) => require('child_process').execFile(ctx.env.tar, ['-xf', ctx.src, '-C', dir], { windowsHide: true, maxBuffer: 8 << 20 }, (e, o, er) => e ? rej(new Error(/Unrecognized|not supported|Error opening/i.test(er) ? 'Windows no sabe abrir este comprimido (si es RAR5 o 7z con clave, ábrelo con 7-Zip).' : String(er || e.message).split('\n')[0])) : res()));
  (function walk(d, rel) { for (const n of fs.readdirSync(d)) { const p = path.join(d, n), r = rel ? rel + '/' + n : n; if (fs.statSync(p).isDirectory()) walk(p, r); else out.push({ name: r, data: async () => fs.readFileSync(p) }); } })(dir, '');
  return out;
}
const ARC_IN = ['zip', 'tar', 'tgz', 'gz', '7z', 'rar', 'bz2', 'xz', 'cab', 'iso'];
const NATIVE = ['zip', 'tar', 'tgz', 'gz'];
const arcEnv = env => null;
function tarBuf(entries) { const parts = []; for (const e of entries) { const nb = Buffer.from(e.name, 'utf8'); const h = Buffer.alloc(512); let name = e.name; if (nb.length > 100) { const L = Buffer.alloc(512); L.write('././@LongLink', 0); L.write('0000644\0', 100); L.write('0000000\0', 108); L.write('0000000\0', 116); L.write((nb.length + 1).toString(8).padStart(11, '0') + '\0', 124); L.write('00000000000\0', 136); L[156] = 76; L.write('ustar\0', 257); L.write('00', 263); L.fill(32, 148, 156); let s = 0; for (const x of L) s += x; L.write(s.toString(8).padStart(6, '0') + '\0 ', 148); parts.push(L, nb, Buffer.alloc(Math.ceil((nb.length + 1) / 512) * 512 - nb.length)); name = name.slice(-99); }
  h.write(name, 0, 100, 'utf8'); h.write('0000644\0', 100); h.write('0000000\0', 108); h.write('0000000\0', 116); h.write(e.data.length.toString(8).padStart(11, '0') + '\0', 124); h.write(Math.floor(Date.now() / 1000).toString(8).padStart(11, '0') + '\0', 136); h[156] = 48; h.write('ustar\0', 257); h.write('00', 263); h.fill(32, 148, 156); let s = 0; for (const x of h) s += x; h.write(s.toString(8).padStart(6, '0') + '\0 ', 148);
  parts.push(h, e.data, Buffer.alloc((512 - e.data.length % 512) % 512)); } parts.push(Buffer.alloc(1024)); return Buffer.concat(parts); }
async function materialize(ctx) { const es = await listEntries(ctx); const out = []; for (const [i, e] of es.entries()) { out.push({ name: e.name.replace(/^\/+/, '').replace(/\.\.(\/|\\)/g, ''), data: await e.data() }); ctx.progress((i + 1) / es.length * 0.7); } return out; }
for (const [to, label, hint] of [['zip', 'ZIP', 'Lo abre cualquier equipo'], ['tgz', 'TAR.GZ', 'Linux y Mac'], ['tar', 'TAR (sin comprimir)', '']]) register({
  id: 'arc-' + to, label, ext: to === 'tgz' ? 'tar.gz' : to, group: 'Comprimido', needs: 'js', opts: 'unarc', from: f => ARC_IN.includes(f) && f !== to, hint, envOk: env => null,
  async run(ctx) { const es = await materialize(ctx); const o = ctx.out(to === 'tgz' ? 'tar.gz' : to);
    if (to === 'zip') { const z = new (require('jszip'))(); for (const e of es) z.file(e.name, e.data, { date: new Date() }); fs.writeFileSync(o, await z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } })); }
    else { const t = tarBuf(es); fs.writeFileSync(o, to === 'tgz' ? zlib.gzipSync(t, { level: 6 }) : t); } return [o]; },
});
register({ id: 'arc-folder', label: 'Carpeta (descomprimir)', ext: 'carpeta', group: 'Extraer', needs: 'js', opts: 'unarc', folder: true, from: f => ARC_IN.includes(f), hint: 'Saca todo a una carpeta',
  async run(ctx) { const es = await materialize(ctx); const dir = ctx.outDir(''); for (const e of es) { const p = path.join(dir, ...e.name.split('/')); if (!path.resolve(p).startsWith(path.resolve(dir))) continue; fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, e.data); } return [dir]; } });

module.exports = { parseSubs, writeSubs, sfntToWoff, woffToSfnt };
