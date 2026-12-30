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
// Emil — interfaz. Agrupa por familia, ofrece solo destinos coherentes y corre la cola.
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const kb = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB' : n < 1073741824 ? (n / 1048576).toFixed(1) + ' MB' : (n / 1073741824).toFixed(2) + ' GB';
const FAMICON = { video: 'video', audio: 'audio', imagen: 'image', vector: 'vector', documento: 'doc', pdf: 'pdf', hoja: 'sheet', presentacion: 'slides', correo: 'mail', calendario: 'cal', contactos: 'contact', datos: 'data', subtitulos: 'subs', fuente: 'font', comprimido: 'zip', libro: 'book' };

const S = { items: [], seq: 0, sel: null, choice: {}, run: null, cfg: {}, status: null, families: {}, dragDepth: 0 };

// ---------- destinos por defecto (lo más útil para cada caso) ----------
const DEF = {
  video: ['mp4'], audio: ['mp3'], imagen: ['img-jpg', 'img-webp', 'img-png'], vector: ['img-png'], documento: ['doc-pdf'], pdf: ['doc-docx', 'pdf-jpg'], hoja: ['sheet-xlsx', 'sheet-csv'],
  presentacion: ['pres-pdf', 'doc-txt'], correo: ['mail-pdf'], calendario: ['cal-google', 'cal-ics'], contactos: ['vcf-30', 'con-google'], datos: ['data-json', 'data-yaml'], subtitulos: ['sub-srt', 'sub-vtt'],
  fuente: ['font-woff2', 'font-desk'], comprimido: ['arc-folder', 'arc-zip'], libro: ['doc-pdf'],
};
// formato propio de cada archivo: en un grupo mezclado cuenta como «ya está ahí»
const SELF = { xlsx: 'sheet-xlsx', xls: 'sheet-xls', ods: 'sheet-ods', csv: 'sheet-csv', tsv: 'sheet-tsv', ics: 'cal-ics', vcs: 'cal-vcs', vcf: 'vcf-30', eml: 'mail-eml', msg: 'mail-msg', json: 'data-json', yaml: 'data-yaml', xml: 'data-xml', srt: 'sub-srt', vtt: 'sub-vtt', zip: 'arc-zip', docx: 'doc-docx', odt: 'doc-odt', rtf: 'doc-rtf', md: 'doc-md', txt: 'doc-txt', html: 'doc-html', epub: 'doc-epub' };
const SAME = { jpg: 'img-jpg', png: 'img-png', webp: 'img-webp', xlsx: 'sheet-xlsx', csv: 'sheet-csv', json: 'data-json', srt: 'sub-srt', mp3: 'mp3', vcf: 'vcf-30', ics: 'cal-ics', zip: 'arc-zip', woff2: 'font-woff2' };

// ---------- opciones por tipo de destino ----------
const Q3 = [['alta', 'Alta'], ['equilibrada', 'Equilibrada'], ['liviana', 'Liviana']];
const OPTS = {
  video: [{ k: 'q', t: 'Calidad', seg: Q3, d: 'equilibrada' }, { k: 'res', t: 'Tamaño', sel: [['', 'Igual al original'], ['2160', '4K (2160)'], ['1440', '1440'], ['1080', 'Full HD (1080)'], ['720', 'HD (720)'], ['480', '480'], ['360', '360']] }, { k: 'fps', t: 'Cuadros por segundo', sel: [['', 'Igual al original'], ['60', '60'], ['30', '30'], ['25', '25'], ['24', '24'], ['15', '15']] }, { k: 'rotate', t: 'Girar', sel: [['', 'Sin girar'], ['90', '90° derecha'], ['270', '90° izquierda'], ['180', '180°']] }, { k: 'start', t: 'Desde (segundos)', num: 1 }, { k: 'end', t: 'Hasta (segundos)', num: 1 }, { k: 'targetMB', t: 'Que pese como máximo (MB)', num: 1, w: 1, hint: 'Vacío: según la calidad. Útil para WhatsApp o correo.' }, { k: 'vcodec', t: 'Códec', seg: [['', 'H.264 (compatible)'], ['av1', 'AV1 (más liviano)']], only: ['mp4', 'mkv', 'webm'], w: 1 }, { k: 'prores', t: 'ProRes para edición', chk: 1, only: ['mov'] }, { k: 'mute', t: 'Quitar el sonido', chk: 1 }],
  audio: [{ k: 'q', t: 'Calidad', seg: [['alta', 'Alta · 320'], ['equilibrada', 'Media · 192'], ['liviana', 'Liviana · 128']], d: 'equilibrada' }, { k: 'rate', t: 'Frecuencia', sel: [['', 'Igual al original'], ['48000', '48 kHz'], ['44100', '44,1 kHz'], ['22050', '22 kHz']] }, { k: 'ch', t: 'Canales', sel: [['', 'Igual al original'], ['stereo', 'Estéreo'], ['mono', 'Mono']] }, { k: 'start', t: 'Desde (segundos)', num: 1 }, { k: 'end', t: 'Hasta (segundos)', num: 1 }, { k: 'fadeIn', t: 'Entrada suave (s)', num: 1 }, { k: 'fadeOut', t: 'Salida suave (s)', num: 1 }, { k: 'norm', t: 'Igualar el volumen (para podcast y redes)', chk: 1 }, { k: 'trimSilence', t: 'Quitar el silencio del comienzo', chk: 1 }],
  anim: [{ k: 'gw', t: 'Ancho (px)', sel: [['', 'Automático'], ['320', '320'], ['480', '480'], ['640', '640'], ['800', '800'], ['1080', '1080']] }, { k: 'gfps', t: 'Cuadros por segundo', sel: [['', 'Automático'], ['8', '8'], ['10', '10'], ['12', '12'], ['15', '15'], ['24', '24']] }, { k: 'start', t: 'Desde (segundos)', num: 1 }, { k: 'end', t: 'Hasta (segundos)', num: 1 }],
  frames: [{ k: 'every', t: 'Una imagen cada (segundos)', num: 1, d: 1 }, { k: 'allFrames', t: 'Todos los fotogramas (pueden ser miles)', chk: 1 }, { k: 'start', t: 'Desde (segundos)', num: 1 }, { k: 'end', t: 'Hasta (segundos)', num: 1 }],
  poster: [{ k: 'at', t: 'En el segundo', num: 1, hint: 'Vacío: la mitad del video.', w: 1 }],
  image: [{ k: 'maxSide', t: 'Tamaño', sel: [['', 'Igual al original'], ['3840', 'Lado mayor 3840'], ['2560', 'Lado mayor 2560'], ['1920', 'Lado mayor 1920'], ['1280', 'Lado mayor 1280'], ['1024', 'Lado mayor 1024'], ['800', 'Lado mayor 800'], ['512', 'Lado mayor 512']], w: 1 }, { k: 'q', t: 'Calidad', seg: Q3, d: 'equilibrada', w: 1 }, { k: 'bg', t: 'Fondo donde hay transparencia', seg: [['blanco', 'Blanco'], ['negro', 'Negro']], d: 'blanco', w: 1, hint: 'Solo aplica a formatos sin transparencia (JPG, BMP).' }, { k: 'lossless', t: 'Sin pérdida (WebP)', chk: 1, only: ['img-webp'] }],
  imgpdf: [{ k: 'page', t: 'Página', sel: [['', 'Del tamaño de la imagen'], ['A4', 'A4'], ['Carta', 'Carta'], ['Oficio', 'Oficio']] }, { k: 'orient', t: 'Orientación', sel: [['', 'Según la imagen'], ['vertical', 'Vertical'], ['horizontal', 'Horizontal']] }],
  page: [{ k: 'page', t: 'Tamaño de página', sel: [['A4', 'A4'], ['Carta', 'Carta'], ['Oficio', 'Oficio'], ['A3', 'A3'], ['A5', 'A5']] }, { k: 'orient', t: 'Orientación', sel: [['vertical', 'Vertical'], ['horizontal', 'Horizontal']] }],
  pdfimg: [{ k: 'dpi', t: 'Resolución', seg: [['72', 'Pantalla · 72'], ['150', 'Normal · 150'], ['300', 'Impresión · 300']], d: '150', w: 1 }],
  trace: [{ k: 'trace', t: 'Estilo', seg: [['colores', 'Colores'], ['detalle', 'Detalle'], ['logo', 'Logo'], ['blanco y negro', 'B/N']], d: 'colores', w: 1, hint: 'Funciona mejor con logos e ilustraciones que con fotos.' }],
  subs: [{ k: 'shift', t: 'Adelantar o atrasar (milisegundos)', num: 1, w: 1, hint: 'Ejemplo: 500 los atrasa medio segundo; -500 los adelanta.' }],
  csv: [{ k: 'sep', t: 'Separador', seg: [[',', 'Coma'], [';', 'Punto y coma']], d: ',', w: 1, hint: 'Excel en español suele preferir punto y coma.' }],
  svg: [{ k: 'svgW', t: 'Ancho (px)', sel: [['', 'Automático'], ['512', '512'], ['1024', '1024'], ['2048', '2048'], ['4096', '4096']], w: 1 }],
  audiovideo: [{ k: 'formato', t: 'Formato', seg: [['horizontal', 'Horizontal'], ['vertical', 'Vertical'], ['cuadrado', 'Cuadrado']], d: 'horizontal', w: 1 }, { k: 'color', t: 'Color de la onda', color: 1, d: '#d69a22' }, { k: 'start', t: 'Desde (segundos)', num: 1 }, { k: 'end', t: 'Hasta (segundos)', num: 1 }],
};
const BUILTIN = [
  { n: 'Grabación a Word (transcripción con tiempos)', fam: 'audio', dest: 'voz-docx', opts: { lang: 'auto', stamps: 'si' } },
  { n: 'WhatsApp: video liviano', fam: 'video', dest: 'mp4', opts: { q: 'liviana', res: '720', targetMB: '15' } },
  { n: 'Redes: video Full HD', fam: 'video', dest: 'mp4', opts: { q: 'alta', res: '1080' } },
  { n: 'Fotos para la web (WebP 1920)', fam: 'imagen', dest: 'img-webp', opts: { maxSide: '1920', q: 'equilibrada' } },
  { n: 'Fotos del iPhone a JPG', fam: 'imagen', dest: 'img-jpg', opts: { q: 'alta' } },
  { n: 'Audio para podcast (MP3 parejo)', fam: 'audio', dest: 'mp3', opts: { q: 'equilibrada', norm: true, ch: 'mono' } },
  { n: 'Notas de voz a MP3', fam: 'audio', dest: 'mp3', opts: { q: 'liviana' } },
  { n: 'Correos a PDF para archivar', fam: 'correo', dest: 'mail-pdf', opts: { page: 'Carta' } },
  { n: 'Contactos para el celular', fam: 'contactos', dest: 'vcf-30', opts: {} },
  { n: 'Calendario para Google', fam: 'calendario', dest: 'cal-google', opts: {} },
];

// ---------- arranque ----------
(async function boot() {
  const intro = startIntro();
  const r = await window.emil.init();
  S.cfg = r.cfg; S.status = r.status; S.families = r.families;
  applyTheme(S.cfg.theme || 'oscuro'); sideWidth(S.cfg.sideW);
  $('#famList').innerHTML = Object.entries(S.families).map(([k, f]) => `<span>${ICON.svg(FAMICON[k])}${esc(f.plural)}</span>`).join('');
  setDest(S.cfg.dest || 'junto', true); $('#oSub').checked = !!S.cfg.sub; $('#oReplace').checked = S.cfg.exists === 'reemplazar';
  intro.ready(r.status);
  if (r.files && r.files.length) addPaths(r.files);
  renderRecipes();
})();

// ---------- intro ----------
function startIntro() {
  const show = !/[?&]sinintro/.test(location.search) && localStorage.getItem('emil-intro') !== 'no';
  let el = null, done = false, t0 = performance.now(), readyAt = null;
  const close = () => { if (done || !el) return; done = true; el.classList.add('out'); setTimeout(() => el && el.remove(), 480); };
  if (show) {
    el = document.createElement('div'); el.id = 'intro'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Bienvenida de Emil');
    const word = 'EMIL · TRANSMUTADOR ✦ UN COMPLEMENTO DE CORTO SUITE ✦ POWERED BY THE EMPIRE ✦ ';
    const leaves = Array.from({ length: 16 }, (_, i) => `<svg class="leaf" viewBox="0 0 24 24" style="left:${(i * 6.7 + 3) % 100}%;--dx:${(i % 2 ? 1 : -1) * (5 + i % 5 * 4)}vw;animation-duration:${8 + i % 6}s;animation-delay:${(i * 0.61) % 6}s;transform:scale(${.7 + (i % 4) * .18})"><path fill="${i % 5 === 0 ? '#e9a9b2' : i % 3 ? '#d69a22' : '#b8862b'}" d="M12 22v-8c-4 0-8.5-3-9-9 2.5 2 5.5 1.5 9 4 3.5-2.5 6.5-2 9-4-.5 6-5 9-9 9z"/></svg>`).join('');
    el.innerHTML = `<div class="band t"><span>${word.repeat(16)}</span></div><div class="sun"></div>
      <svg class="ensoring" viewBox="0 0 200 200" aria-hidden="true"><path d="M100 12a88 88 0 1 1-72 37" fill="none" stroke="#c8372d" stroke-width="7" stroke-linecap="round" opacity=".85"/></svg>
      <img class="who" src="../img/emil.webp" alt="">${leaves}
      <div class="ttl"><h1>EMIL<i>transmutador</i></h1><p>El boticario que transforma una cosa en otra: video, audio, imagen, documentos, correo, calendario, contactos y más.</p>
      <div class="of">Un complemento de Corto Suite</div>
      <dl><dt>Un producto de</dt><dd>the empire</dd><dt>Concepto</dt><dd>Miguel Rincón</dd><dt>Desarrollo</dt><dd>the empire Labs</dd></dl></div>
      <div class="load" role="status" aria-live="polite"><div class="m"><span id="iMsg">Preparando la botica…</span><span id="iPc">0%</span></div><div class="bar"><i id="iBar"></i></div></div>
      <div class="skip">Clic o cualquier tecla para entrar</div><div class="band b"><span>${word.repeat(16)}</span></div>`;
    document.body.appendChild(el);
    el.addEventListener('click', close); window.addEventListener('keydown', function k(e) { if (e.key === 'F12') return; close(); window.removeEventListener('keydown', k, true); }, true);
    const msgs = ['Preparando la botica…', 'Revisando el motor de video y audio…', 'Buscando Word, Excel, PowerPoint y Outlook…', 'Ordenando los frascos de formatos…', 'Listo'];
    let i = 0; const tick = setInterval(() => { if (done) return clearInterval(tick); const elapsed = performance.now() - t0; const pc = Math.min(readyAt ? 100 : 90, Math.round(elapsed / 28)); $('#iBar').style.width = pc + '%'; $('#iPc').textContent = pc + '%'; const m = msgs[Math.min(msgs.length - 1, Math.floor(pc / 25))]; if ($('#iMsg').textContent !== m) $('#iMsg').textContent = m; if (pc >= 100 && elapsed > 2600) { clearInterval(tick); setTimeout(close, 500); } }, 60);
  }
  return { ready(st) { readyAt = performance.now(); if (st && $('#iMsg')) $('#iMsg').dataset.f = st.formats; if (!show) firstTour(); else setTimeout(firstTour, 3600); } };
}
function firstTour() { if (localStorage.getItem('emil-tour') !== 'visto') { localStorage.setItem('emil-tour', 'visto'); setTimeout(tour, 300); } }

// ---------- ancho del panel derecho (1.4.1): se arrastra su borde izquierdo y se recuerda ----------
function sideWidth(w) { if (!+w) return; const max = Math.max(360, Math.round(window.innerWidth * 0.62)); document.documentElement.style.setProperty('--side', Math.max(300, Math.min(max, +w)) + 'px'); }
(function sideGrip() {
  const side = $('#side'), g = document.createElement('div'); g.id = 'sideGrip'; g.title = 'Arrastra para cambiar el ancho del panel · doble clic: ancho normal'; g.setAttribute('role', 'separator'); g.setAttribute('aria-orientation', 'vertical'); side.prepend(g);
  g.onpointerdown = e => {
    e.preventDefault(); const x0 = e.clientX, w0 = side.getBoundingClientRect().width; document.body.classList.add('resizing');
    const mv = m => sideWidth(w0 + (x0 - m.clientX));
    const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); document.body.classList.remove('resizing'); S.cfg.sideW = Math.round(side.getBoundingClientRect().width); window.emil.cfg({ sideW: S.cfg.sideW }); if (window.EmilTools && EmilTools.changed) { const gg = groups().find(x => x.key === S.sel); if (gg) renderSide(); } };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  };
  g.ondblclick = () => { document.documentElement.style.removeProperty('--side'); S.cfg.sideW = 0; window.emil.cfg({ sideW: 0 }); renderSide(); };
  window.addEventListener('resize', () => sideWidth(S.cfg.sideW));
})();

// ---------- tema ----------
function applyTheme(t) { document.body.className = t === 'claro' ? 'claro' : 'oscuro'; $('#bTheme').innerHTML = ICON.svg(t === 'claro' ? 'moon' : 'sun'); $('#bTheme').title = t === 'claro' ? 'Pasar a modo oscuro (Ctrl+Mayús+L)' : 'Pasar a modo claro (Ctrl+Mayús+L)'; }
$('#bTheme').onclick = () => { const t = document.body.classList.contains('claro') ? 'oscuro' : 'claro'; applyTheme(t); window.emil.cfg({ theme: t }); };

// ---------- ventana ----------
$$('#bar .win button').forEach(b => b.onclick = () => window.emil.win(b.dataset.w));
$('#bar').addEventListener('dblclick', e => { if (!e.target.closest('button')) window.emil.win('max'); });

// ---------- agregar archivos ----------
async function addPaths(paths) {
  if (!paths || !paths.length) return;
  const known = new Set(S.items.map(i => i.path.toLowerCase()));
  const res = await window.emil.inspect(paths);
  let added = 0, unknown = 0;
  for (const r of res) {
    if (known.has(r.path.toLowerCase())) continue; known.add(r.path.toLowerCase());
    if (!r.fmt) { unknown++; continue; }
    // una tabla que en realidad es una libreta de contactos o un calendario va con los suyos
    if (r.hint && r.hint.contacts) r.fam = 'contactos'; else if (r.hint && r.hint.cal) r.fam = 'calendario';
    S.items.push(Object.assign(r, { id: 'i' + (++S.seq), state: 'listo', p: 0, check: true })); added++;
  }
  if (unknown) toast(unknown === 1 ? 'Un archivo no se reconoce como un formato que Emil sepa transformar.' : `${unknown} archivos no se reconocen como formatos que Emil sepa transformar.`);
  if (!S.sel || !groups().find(g => g.key === S.sel)) S.sel = (groups()[0] || {}).key || null;
  render();
}
$('#bPickF').onclick = $('#bAddF').onclick = async () => addPaths(await window.emil.pickFiles());
$('#bPickD').onclick = $('#bAddD').onclick = async () => { const d = await window.emil.pickFolder('Elegir una carpeta para transmutar lo que tiene adentro'); if (d) addPaths([d]); };
$('#bClear').onclick = () => { if (S.run) return; S.items = []; S.sel = null; S.choice = {}; S.view = 'formatos'; render(); };
$('#bClearDone').onclick = () => { if (S.run) return; S.items = S.items.filter(i => i.state !== 'hecho'); render(); };
window.emil.on('open-files', f => addPaths(f));

// soltar
const hasFiles = e => [...(e.dataTransfer && e.dataTransfer.types || [])].includes('Files');
window.addEventListener('dragenter', e => { if (!hasFiles(e)) return; e.preventDefault(); S.dragDepth++; $('#dropov').hidden = false; });
window.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
window.addEventListener('dragleave', e => { if (!hasFiles(e)) return; S.dragDepth = Math.max(0, S.dragDepth - 1); if (!S.dragDepth) $('#dropov').hidden = true; });
window.addEventListener('drop', e => { e.preventDefault(); S.dragDepth = 0; $('#dropov').hidden = true; const ps = [...e.dataTransfer.files].map(f => window.emil.pathOf(f)).filter(Boolean); addPaths(ps); });

// ---------- grupos ----------
function groups() {
  const by = new Map();
  for (const it of S.items) { const k = it.fam; if (!by.has(k)) by.set(k, []); by.get(k).push(it); }
  const out = [];
  for (const [fam, items] of by) {
    const inter = common(items);
    if (inter.length || items.length === 1) out.push({ key: fam, fam, items, targets: inter });
    else { const sub = new Map(); for (const it of items) { if (!sub.has(it.fmt)) sub.set(it.fmt, []); sub.get(it.fmt).push(it); } for (const [fmt, its] of sub) out.push({ key: fam + ':' + fmt, fam, items: its, targets: common(its) }); }
  }
  return out;
}
function common(items) {
  if (!items.length) return [];
  let base = items[0].targets.filter(t => t.ok);
  const all = items.flatMap(i => i.targets.filter(t => t.ok));
  base = [...new Map(all.map(t => [t.dest, t])).values()];
  for (const it of items) { const ids = new Set(it.targets.filter(t => t.ok).map(t => t.dest)); if (SELF[it.fmt]) ids.add(SELF[it.fmt]); base = base.filter(t => ids.has(t.dest)); }
  // los destinos que algún archivo no tiene disponibles (p. ej. necesitan Word) se muestran apagados
  const missing = []; for (const t of items[0].targets.filter(t => !t.ok)) if (!base.find(b => b.dest === t.dest)) missing.push(t);
  return base.concat(missing);
}
function setActive(c, d) { c.dest = d || null; c.opts = d ? (c.optsBy[d] = c.optsBy[d] || {}) : {}; }
function choiceFor(g) {
  let c = S.choice[g.key];
  const ok = g.targets.filter(t => t.ok), okd = new Set(ok.map(t => t.dest));
  if (c) { c.dests = c.dests.filter(d => okd.has(d)); if (!c.dests.includes(c.dest)) setActive(c, c.dests[0]); }
  if (!c || (!c.dests.length && !c.cleared)) {
    const fmt = g.items[0].fmt; const last = (S.cfg.lastDest || {})[fmt];
    const prefs = [last, ...(DEF[g.fam] || [])].filter(Boolean).filter(d => d !== SAME[fmt]);
    const dest = (prefs.map(d => ok.find(t => t.dest === d)).find(Boolean) || ok.find(t => t.dest !== SAME[fmt]) || ok[0] || {}).dest || null;
    // el destino sugerido queda «suave»: si tocas otro, lo reemplaza; desde ahí cada toque suma o quita
    c = S.choice[g.key] = { dests: dest ? [dest] : [], optsBy: {}, merge: false, name: '', auto: !!dest }; setActive(c, dest);
  }
  return c;
}
// cuando cambia lo elegido, lo que ya se había transmutado de ese grupo vuelve a quedar listo para transmutar otra vez
function touched(g) { let n = 0; for (const it of g.items) if (['hecho', 'omitido', 'error'].includes(it.state) && !S.run) { it.state = 'listo'; it.check = true; it.error = ''; it.jobs = null; n++; } if (n) render(); else updateGo(); }
const labelOf = (g, d) => (g.targets.find(t => t.dest === d) || {}).label || d;

// ---------- pintar ----------
function render() {
  const gs = groups(); const has = S.items.length > 0;
  $('#empty').hidden = has; $('#groups').hidden = !has; $('#qbar').hidden = !has;
  const tot = S.items.reduce((a, i) => a + (i.size || 0), 0);
  $('#qCount').innerHTML = has ? `<b>${S.items.length}</b> ${S.items.length === 1 ? 'archivo' : 'archivos'} · ${gs.length} ${gs.length === 1 ? 'tipo' : 'tipos'} · ${kb(tot)}` : '';
  $('#groups').innerHTML = gs.map(g => {
    const c = choiceFor(g); const fam = S.families[g.fam] || { plural: g.fam }; const L = c.dests.map(d => labelOf(g, d));
    const fmts = [...new Set(g.items.map(i => i.fmtName))];
    return `<article class="grp${S.sel === g.key ? ' sel' : ''}" data-g="${esc(g.key)}">
      <header tabindex="0" role="button" aria-label="Elegir a qué transmutar ${esc(fam.plural)}"><span class="fi">${ICON.svg(FAMICON[g.fam])}</span><h3>${esc(g.items.length === 1 ? fam.name : fam.plural)} <small>${esc(fmts.slice(0, 4).join(' · '))}${fmts.length > 4 ? ' …' : ''}</small></h3>
      <span class="to">${L.length ? `<span class="arrow">→</span><b>${esc(L.length > 2 ? L.slice(0, 2).join(' + ') + ` + ${L.length - 2} más` : L.join(' + '))}${c.merge && L.length === 1 && g.items.length > 1 ? ' · unidos' : ''}</b>` : `<span>${g.targets.some(t => t.ok) ? 'elige a qué transmutar' : 'sin destino posible'}</span>`}</span>
      <button class="ib" data-rmg="${esc(g.key)}" title="Quitar este grupo de la lista" aria-label="Quitar grupo">${ICON.svg('x')}</button></header>
      <div class="rows">${g.items.map(rowHtml).join('')}</div></article>`;
  }).join('');
  renderSide();
  updateGo();
}
function rowHtml(it) {
  let st = '';
  if (it.state === 'listo') st = '<span>Listo para transmutar</span>';
  else if (it.state === 'cola') st = '<span>En cola…</span>';
  else if (it.state === 'conv') st = `<span>${convText(it)}</span><div class="bar"><i style="width:${Math.round(it.p * 100)}%"></i></div>`;
  else if (it.state === 'hecho') {
    const o = it.outs[0] || {};
    if (it.into) st = `<span>✓ ${it.outs.length} ${it.outs.length === 1 ? 'formato' : 'formatos'} en la carpeta «${esc(it.into)}»${it.warn ? ` · <em class="warn">${esc(it.warn)}</em>` : ''}</span><div class="lnk"><button data-open="${esc(it.intoPath)}">Abrir la carpeta</button><button data-show="${esc(o.path)}">Ver</button></div>`;
    else st = `<span>✓ ${o.dir ? `${o.size} archivos` : kb(o.size)}${it.outs.length > 1 ? ` · ${it.outs.length} archivos` : ''}</span><div class="lnk"><button data-open="${esc(o.path)}">Abrir</button><button data-show="${esc(o.path)}">Ver en la carpeta</button></div>`;
  }
  else if (it.state === 'error') st = esc(it.error);
  else if (it.state === 'omitido') st = '<span>Ya estaba en ese formato: no hizo falta transmutarlo</span>';
  const cls = it.state === 'hecho' ? 'ok' : it.state === 'error' ? 'err' : '';
  return `<div class="row${it.state === 'hecho' ? ' done' : ''}" data-i="${it.id}"><input class="ck" type="checkbox" ${it.check ? 'checked' : ''} ${S.run ? 'disabled' : ''} aria-label="Incluir ${esc(it.name)}">
    <div class="nm"><div title="${esc(it.path)}">${esc(it.name)}</div><small>${esc(it.rel && it.rel !== it.name ? it.rel : dirOf(it.path))}</small></div>
    <span class="fmt" title="${esc(it.fmtName)}">${esc((it.name.match(/\.([^.]+)$/) || [, it.fmt])[1].toUpperCase().slice(0, 6))}</span><span class="sz">${kb(it.size)}</span>
    <div class="st ${cls}">${st}</div>
    <div class="acts">${it.state === 'conv' || it.state === 'cola' ? `<button class="ib" data-stop="${it.id}" title="Detener este" aria-label="Detener">${ICON.svg('stop')}</button>` : it.state === 'error' && !S.run ? `<button class="ib" data-retry="${it.id}" title="Volver a intentar" aria-label="Reintentar">${ICON.svg('retry')}</button>` : ''}${!S.run ? `<button class="ib" data-rm="${it.id}" title="Quitar de la lista" aria-label="Quitar">${ICON.svg('x')}</button>` : ''}</div></div>`;
}
const dirOf = p => p.replace(/[\\/][^\\/]*$/, '');
function convText(it) {
  const J = it.jobs ? Object.values(it.jobs) : null, pc = Math.round(it.p * 100) + '%';
  if (J && J.length > 1) { const cur = J.find(j => j.state === 'conv'); return `${J.filter(j => j.state === 'hecho' || j.state === 'error').length + 1} de ${J.length}${cur ? ' · ' + esc(cur.label) : ''}… ${pc}`; }
  return `Transmutando${it.engine ? ' · ' + esc(it.engine) : ''}… ${pc}`;
}
function patchRow(it) { const el = document.querySelector(`.row[data-i="${it.id}"]`); if (el) el.outerHTML = rowHtml(it); }

$('#groups').addEventListener('click', e => {
  const t = e.target.closest('button,input,header'); if (!t) return;
  if (t.dataset.open) return window.emil.open(t.dataset.open);
  if (t.dataset.show) return window.emil.show(t.dataset.show);
  if (t.dataset.rm) { S.items = S.items.filter(i => i.id !== t.dataset.rm); return render(); }
  if (t.dataset.rmg) { e.stopPropagation(); const g = groups().find(x => x.key === t.dataset.rmg); if (g) S.items = S.items.filter(i => !g.items.includes(i)); if (S.sel === t.dataset.rmg) S.sel = null; S.sel = S.sel || (groups()[0] || {}).key || null; return render(); }
  if (t.dataset.stop && S.run) return window.emil.cancel(S.run, t.dataset.stop);
  if (t.dataset.retry) { const it = S.items.find(i => i.id === t.dataset.retry); if (it) { it.state = 'listo'; it.error = ''; it.check = true; it.jobs = null; render(); } return; }
  if (t.classList.contains('ck')) { const it = S.items.find(i => i.id === t.closest('.row').dataset.i); if (it) { it.check = t.checked; if (t.checked && ['hecho', 'omitido', 'error'].includes(it.state)) { it.state = 'listo'; it.error = ''; it.jobs = null; patchRow(it); } } return updateGo(); }
  if (t.tagName === 'HEADER') { S.sel = t.closest('.grp').dataset.g; $$('.grp').forEach(g => g.classList.toggle('sel', g.dataset.g === S.sel)); renderSide(); }
});
$('#groups').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.tagName === 'HEADER') { e.preventDefault(); e.target.click(); } });

// ---------- panel de destinos ----------
// El panel se lee de arriba abajo: 1) qué vas a crear (puedes elegir varios), 2) los formatos posibles,
// ordenados por tipo y plegables, 3) los ajustes del formato que tengas marcado arriba.
S.open = S.open || {};
const ADV = new Set(['fps', 'rotate', 'start', 'end', 'vcodec', 'prores', 'mute', 'rate', 'ch', 'fadeIn', 'fadeOut', 'trimSilence']);
function renderSide() {
  const g = groups().find(x => x.key === S.sel);
  $('#recipes').hidden = !g;
  if (!g) { $('#sTitle').textContent = '¿En qué lo transmuto?'; $('#sSub').textContent = S.items.length ? 'Elige un grupo de la lista.' : 'Agrega archivos y Emil te muestra a qué se pueden transformar.'; $('#sBody').innerHTML = `<div class="none">Aquí aparecen los destinos posibles: solo los que tienen sentido para lo que traigas.</div>`; return; }
  const fam = S.families[g.fam]; const c = choiceFor(g);
  const keepScroll = $('#sBody').scrollTop, keepFind = S.find && S.find.key === g.key ? S.find.q : '';
  $('#sTitle').innerHTML = `${ICON.svg(FAMICON[g.fam])} ${esc(g.items.length === 1 ? g.items[0].name : `${g.items.length} ${fam.plural.toLowerCase()}`)}`;
  $('#sSub').textContent = g.items.length === 1 ? `${g.items[0].fmtName} · ${kb(g.items[0].size)}` : `Lo que elijas se aplica a todos los de este grupo.`;
  // 1) lo elegido
  let h = `<section class="pick"><h4>Vas a crear <small>${c.dests.length ? `${c.dests.length} ${c.dests.length === 1 ? 'formato' : 'formatos'}` : ''}</small></h4>`;
  h += c.dests.length ? `<div class="tabs" role="tablist">${c.dests.map(d => `<span class="tab${d === c.dest ? ' cur' : ''}" role="tab" aria-selected="${d === c.dest}"><button data-tab="${esc(d)}" title="Ver los ajustes de ${esc(labelOf(g, d))}">${esc(labelOf(g, d))}</button><button class="x" data-untab="${esc(d)}" title="Quitar ${esc(labelOf(g, d))}" aria-label="Quitar ${esc(labelOf(g, d))}">×</button></span>`).join('')}</div>`
    : `<p class="why">Marca uno o varios formatos abajo.</p>`;
  if (c.auto && c.dests.length) h += `<p class="why">Sugerido por Emil. Toca otro formato para cambiarlo; desde ahí, cada toque suma o quita.</p>`;
  if (c.dests.length > 1) h += `<p class="why">Cada archivo queda con sus ${c.dests.length} formatos juntos en una carpeta «<b>nombre - Emil</b>».</p>`;
  const view = c.dests.length ? (S.view || 'formatos') : 'formatos';
  h += `<div class="seg views" role="tablist"><button data-view="formatos" class="${view === 'formatos' ? 'on' : ''}" role="tab" aria-selected="${view === 'formatos'}">Elegir formatos</button><button data-view="ajustes" class="${view === 'ajustes' ? 'on' : ''}" role="tab" aria-selected="${view === 'ajustes'}" ${c.dests.length ? '' : 'disabled'}>Ajustes${c.dest ? ' · ' + esc(labelOf(g, c.dest)) : ''}</button></div>`;
  h += `</section>`;
  // 2) los formatos posibles, por tipo
  const by = {}; for (const t of g.targets) (by[t.group] = by[t.group] || []).push(t);
  const many = g.targets.length > 9;
  if (view === 'formatos') { h += `<section class="dests">${many ? `<input type="search" id="tFind" placeholder="Buscar formato…" aria-label="Buscar formato" value="${esc(keepFind)}" spellcheck="false">` : ''}`;
  for (const [grp, ts] of Object.entries(by)) {
    const n = ts.filter(t => c.dests.includes(t.dest)).length;
    const key = g.key + '|' + grp, open = keepFind || g.targets.length <= 48 || (S.open[key] != null ? S.open[key] : n > 0 || grp === Object.keys(by)[0]);
    h += `<details class="tgroup" data-grp="${esc(key)}"${open ? ' open' : ''}><summary>${esc(grp)} <small>${ts.length}</small>${n ? `<span class="cnt">${n} ✓</span>` : ''}</summary><div class="chips">${ts.map(t => {
      const on = c.dests.includes(t.dest);
      return `<button class="chip${on ? ' on' : ''}${t.dest === c.dest ? ' cur' : ''}${t.ok ? '' : ' off'}" data-dest="${esc(t.dest)}" data-q="${esc((t.label + ' ' + (t.hint || '') + ' ' + grp).toLowerCase())}" aria-pressed="${on}" ${t.ok ? (t.hint ? `title="${esc(t.hint)}"` : '') : `title="${esc(t.why)}" aria-disabled="true"`}><i class="ck" aria-hidden="true"></i>${t.engine && t.ok && t.engine !== 'Emil' ? `<span class="eng">con ${esc(t.engine)}</span>` : ''}<b>${esc(t.label)}</b>${t.ok ? '' : `<small>${esc(t.why)}</small>`}</button>`;
    }).join('')}</div></details>`;
  }
  h += `</section>`; }
  // 3) ajustes del formato marcado
  const t = g.targets.find(x => x.dest === c.dest);
  if (t && view === 'ajustes') h += optsHtml(t, c, g) || `<section class="opts"><p class="why">${esc(t.label)} no tiene ajustes: sale listo así.</p></section>`;
  $('#sBody').innerHTML = h || '<div class="none">Para este tipo de archivo no hay a qué transmutar en este equipo.</div>';
  if (keepFind) filterChips(keepFind);
  $('#sBody').scrollTop = keepScroll;
}
function filterChips(q) {
  q = (q || '').trim().toLowerCase();
  $$('#sBody .tgroup').forEach(d => { let n = 0; d.querySelectorAll('.chip').forEach(ch => { const v = !q || ch.dataset.q.includes(q); ch.hidden = !v; if (v) n++; }); d.hidden = !n; if (q && n) d.open = true; });
}
function fieldHtml(o, v) {
  const hint = o.hint ? `<span class="why">${esc(o.hint)}</span>` : '';
  if (o.seg) return `<div class="f${o.w ? ' w' : ''}"><span>${esc(o.t)}</span><div class="seg" data-k="${o.k}">${o.seg.map(([val, lab]) => `<button data-v="${esc(val)}" class="${String(v) === val ? 'on' : ''}">${esc(lab)}</button>`).join('')}</div>${hint}</div>`;
  if (o.sel) return `<label class="f${o.w ? ' w' : ''}"><span>${esc(o.t)}</span><select data-k="${o.k}">${o.sel.map(([val, lab]) => `<option value="${esc(val)}" ${String(v) === val ? 'selected' : ''}>${esc(lab)}</option>`).join('')}</select>${hint}</label>`;
  if (o.num) return `<label class="f${o.w ? ' w' : ''}"><span>${esc(o.t)}</span><input type="number" step="any" data-k="${o.k}" value="${esc(v)}" placeholder="—">${hint}</label>`;
  if (o.chk) return `<label class="tg"><input type="checkbox" data-k="${o.k}" ${v ? 'checked' : ''}>${esc(o.t)}</label>`;
  if (o.color) return `<label class="f"><span>${esc(o.t)}</span><input type="color" data-k="${o.k}" value="${esc(v || o.d)}"></label>`;
  if (o.txt || o.pw) return `<label class="f${o.w ? ' w' : ''}"><span>${esc(o.t)}</span><input type="${o.pw ? 'password' : 'text'}" data-k="${o.k}" value="${esc(v)}" placeholder="${esc(o.ph || '')}" autocomplete="off">${hint}</label>`;
  if (o.file) return `<div class="f w"><span>${esc(o.t)}</span><div class="pickrow"><input type="text" data-k="${o.k}" value="${esc(v)}" placeholder="${esc(o.ph || '')}"><button class="btn" data-pick="${o.k}">Elegir…</button></div>${hint}</div>`;
  return '';
}
function optsHtml(t, c, g) {
  let h = '';
  const list = (OPTS[t.opts] || []).filter(o => !o.only || o.only.includes(t.dest));
  if (t.merge && g.items.length > 1 && c.dests.length === 1) h += `<div class="mergebox"><label class="tg"><input type="checkbox" id="oMerge" ${c.merge ? 'checked' : ''}>Unir los ${g.items.length} en un solo archivo</label>${c.merge ? `<div class="f"><span>Nombre del archivo</span><input type="text" id="oMergeName" value="${esc(c.name || mergeDefault(g))}" spellcheck="false"></div>` : ''}</div>`;
  if (window.EmilTools) h += EmilTools.block(t, c, g);
  const val = o => c.opts[o.k] != null ? c.opts[o.k] : (o.d != null ? o.d : '');
  const split = list.length > 3 && !['cut', 'tabla', 'voz', 'pass'].includes(t.opts);
  const basic = split ? list.filter(o => !ADV.has(o.k)) : list, adv = split ? list.filter(o => ADV.has(o.k)) : [];
  if (basic.length) h += basic.map(o => fieldHtml(o, val(o))).join('');
  if (adv.length) { const set = adv.filter(o => c.opts[o.k] != null && c.opts[o.k] !== '' && c.opts[o.k] !== false).length; h += `<details class="more"${S.moreOpen || set ? ' open' : ''}><summary>Más ajustes <small>${adv.length}${set ? ` · ${set} cambiado${set > 1 ? 's' : ''}` : ''}</small></summary><div class="optg">${adv.map(o => fieldHtml(o, val(o))).join('')}</div></details>`; }
  return h ? `<section class="opts"><h4>Ajustes · ${esc(t.label)}${c.dests.length > 1 ? ` <small>(cada formato tiene los suyos)</small>` : ''}</h4>${h}</section>` : '';
}
const mergeDefault = g => g.items[0].name.replace(/\.[^.]+$/, '') + ' y ' + (g.items.length - 1) + ' más';
$('#sBody').addEventListener('click', e => {
  const g = groups().find(x => x.key === S.sel); if (!g) return; const c = choiceFor(g);
  if (window.EmilTools && EmilTools.click(e, c, g)) return;
  const tab = e.target.closest('[data-tab]'); if (tab) { setActive(c, tab.dataset.tab); S.view = 'ajustes'; renderSide(); return; }
  const vw = e.target.closest('[data-view]'); if (vw) { S.view = vw.dataset.view; renderSide(); return; }
  const un = e.target.closest('[data-untab]'); if (un) { toggleDest(g, c, un.dataset.untab, false); return; }
  const chip = e.target.closest('.chip'); if (chip) { if (chip.classList.contains('off')) return toast(chip.title); toggleDest(g, c, chip.dataset.dest, !c.dests.includes(chip.dataset.dest)); return; }
  const sb = e.target.closest('.seg button'); if (sb) { c.opts[sb.parentNode.dataset.k] = sb.dataset.v; sb.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === sb)); touched(g); if (window.EmilTools && EmilTools.changed) EmilTools.changed(c, g); return; }
});
function toggleDest(g, c, d, on) {
  if (on) { if (c.auto) { c.dests = []; c.optsBy = {}; } c.auto = false; if (!c.dests.includes(d)) c.dests.push(d); setActive(c, d); c.cleared = false; S.cfg.lastDest = Object.assign({}, S.cfg.lastDest, { [g.items[0].fmt]: d }); window.emil.cfg({ lastDest: S.cfg.lastDest }); }
  else { c.auto = false; c.dests = c.dests.filter(x => x !== d); delete c.optsBy[d]; if (c.dest === d) setActive(c, c.dests[c.dests.length - 1]); if (!c.dests.length) c.cleared = true; }
  if (c.dests.length > 1) c.merge = false;
  render(); touched(g);
}
$('#sBody').addEventListener('toggle', e => { const d = e.target; if (d.matches && d.matches('details.tgroup') && !(S.find && S.find.q)) S.open[d.dataset.grp] = d.open; if (d.matches && d.matches('details.more')) S.moreOpen = d.open; }, true);
$('#sBody').addEventListener('change', e => {
  const g = groups().find(x => x.key === S.sel); if (!g) return; const c = choiceFor(g); const el = e.target;
  if (el.id === 'oMerge') { c.merge = el.checked; render(); touched(g); return; }
  if (el.id === 'oMergeName') { c.name = el.value; return; }
  if (el.dataset.k) { c.opts[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value; touched(g); if (window.EmilTools && EmilTools.changed) EmilTools.changed(c, g); }
});
$('#sBody').addEventListener('input', e => {
  const g = groups().find(x => x.key === S.sel); if (!g) return; const c = choiceFor(g);
  if (e.target.id === 'tFind') { S.find = { key: g.key, q: e.target.value }; filterChips(e.target.value); return; }
  if (e.target.id === 'oMergeName') c.name = e.target.value; else if (e.target.dataset.k && e.target.type !== 'checkbox') c.opts[e.target.dataset.k] = e.target.value;
});

// ---------- recetas ----------
function renderRecipes() {
  const mine = S.cfg.recipes || [];
  $('#recSel').innerHTML = `<option value="">Recetas de Emil…</option><optgroup label="Listas">${BUILTIN.map((r, i) => `<option value="b${i}">${esc(r.n)}</option>`).join('')}</optgroup>${mine.length ? `<optgroup label="Mis recetas">${mine.map((r, i) => `<option value="m${i}">${esc(r.n)}</option>`).join('')}</optgroup>` : ''}`;
}
$('#recSel').onchange = () => {
  const v = $('#recSel').value; if (!v) return; const r = v[0] === 'b' ? BUILTIN[+v.slice(1)] : (S.cfg.recipes || [])[+v.slice(1)]; $('#recSel').value = '';
  if (!r) return; const g = groups().find(x => x.key === S.sel) || groups().find(x => x.fam === r.fam);
  if (!g || g.fam !== r.fam) return toast(`La receta «${r.n}» es para ${S.families[r.fam].plural.toLowerCase()}. Agrega de esos archivos y elígela de nuevo.`);
  const t = g.targets.find(x => x.dest === r.dest && x.ok); if (!t) return toast('Esa receta no aplica a estos archivos en este equipo.');
  S.sel = g.key; const c = choiceFor(g); const ds = (r.dests || [r.dest]).filter(d => g.targets.some(x => x.dest === d && x.ok));
  c.dests = ds; c.optsBy = {}; for (const d of ds) c.optsBy[d] = Object.assign({}, (r.optsBy || {})[d] || (d === r.dest ? r.opts : {}) || {}); c.cleared = false; c.merge = false; c.auto = false; setActive(c, r.dest && ds.includes(r.dest) ? r.dest : ds[0]);
  render(); touched(g); toast(`Receta aplicada: ${r.n}`);
};
$('#recSave').onclick = async () => {
  const g = groups().find(x => x.key === S.sel); if (!g) return; const c = choiceFor(g); const t = g.targets.find(x => x.dest === c.dest); if (!t) return;
  const n = await ask('Guardar receta', 'Ponle un nombre para encontrarla después.', `${S.families[g.fam].plural} a ${c.dests.map(d => labelOf(g, d)).join(' + ')}`); if (!n) return;
  const rec = { n, fam: g.fam, dest: c.dest, opts: Object.assign({}, c.opts) }; delete rec.opts.masks; delete rec.opts.crop; // lo marcado a mano es de cada imagen, no de la receta if (c.dests.length > 1) { rec.dests = c.dests.slice(); rec.optsBy = JSON.parse(JSON.stringify(c.optsBy)); }
  S.cfg.recipes = (S.cfg.recipes || []).concat(rec); await window.emil.cfg({ recipes: S.cfg.recipes }); renderRecipes(); toast('Receta guardada');
};

// ---------- dónde guardar ----------
function setDest(d, quiet) {
  S.cfg.dest = d; $$('#destSeg button').forEach(b => b.classList.toggle('on', b.dataset.d === d));
  $('#destPath').hidden = d !== 'carpeta' || !S.cfg.folder; $('#destPath').textContent = S.cfg.folder || ''; $('#destPath').title = S.cfg.folder || '';
  if (!quiet) window.emil.cfg({ dest: d });
}
$('#destSeg').onclick = async e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.d === 'carpeta') { const f = await window.emil.pickFolder('¿Dónde guardo lo transmutado?'); if (!f) return; S.cfg.folder = f; await window.emil.cfg({ folder: f }); } setDest(b.dataset.d); };
$('#oSub').onchange = e => window.emil.cfg({ sub: e.target.checked });
$('#oReplace').onchange = async e => { if (e.target.checked && !(await confirm2('¿Reemplazar archivos que ya existan?', 'Si en la carpeta de destino ya hay un archivo con el mismo nombre, Emil lo reemplaza. Lo normal es dejarlo apagado: Emil le pone (2), (3)… al nuevo.', 'Sí, reemplazar'))) { e.target.checked = false; return; } window.emil.cfg({ exists: e.target.checked ? 'reemplazar' : 'renombrar' }); };

// ---------- transmutar ----------
function updateGo() {
  const n = S.items.filter(i => i.check && i.state !== 'hecho' && i.state !== 'conv').length;
  const none = S.items.length && groups().some(g => !choiceFor(g).dests.length && g.items.some(i => i.check && i.state !== 'hecho'));
  $('#bGo').disabled = !!S.run || !n || none;
  $('#goT').textContent = S.run ? 'Transmutando…' : n ? `Transmutar ${n} ${n === 1 ? 'archivo' : 'archivos'}` : 'Transmutar';
}
$('#bGo').onclick = go;
async function go() {
  if (S.run) return;
  const items = [], merges = [];
  const defs = t => Object.fromEntries((OPTS[t && t.opts] || []).filter(o => o.d != null).map(o => [o.k, o.d]));
  for (const g of groups()) {
    const c = choiceFor(g); if (!c.dests.length) continue;
    const sel = g.items.filter(i => i.check && i.state !== 'hecho');
    if (!sel.length) continue;
    const multi = c.dests.length > 1;
    if (!multi && c.merge && sel.length > 1) { const t = g.targets.find(x => x.dest === c.dest); if (t && t.merge) { merges.push({ id: 'm' + (++S.seq), dest: c.dest, ids: sel.map(i => i.id), name: (c.name || mergeDefault(g)).trim(), opts: Object.assign(defs(t), c.opts) }); for (const it of sel) { it.jobs = null; it.into = ''; } continue; } }
    for (const it of sel) {
      it.jobs = {}; it.into = multi ? it.name.replace(/\.(tar\.(gz|bz2|xz)|[^.]+)$/i, '') + ' - Emil' : ''; it.intoPath = ''; it.warn = '';
      for (const d of c.dests) {
        if (SELF[it.fmt] === d && !it.targets.some(x => x.dest === d && x.ok)) continue;
        const t = g.targets.find(x => x.dest === d); let opts = Object.assign(defs(t), c.optsBy[d] || {}); if (it.pass) opts = Object.assign({}, opts, { pass: it.pass });
        const id = multi ? it.id + '#' + d : it.id;
        it.jobs[id] = { label: labelOf(g, d), state: 'cola', p: 0 };
        items.push({ id, path: it.path, fmt: it.fmt, dest: d, opts, root: it.root, rel: it.rel, into: it.into });
      }
      if (!Object.keys(it.jobs).length) { it.state = 'omitido'; it.check = false; it.jobs = null; }
    }
  }
  if (!items.length && !merges.length) return;
  const all = S.items.map(i => ({ id: i.id, path: i.path, fmt: i.fmt, dest: (choiceFor(groups().find(g => g.items.includes(i))) || {}).dest, root: i.root, rel: i.rel }));
  for (const it of S.items) if (it.jobs && Object.keys(it.jobs).length || merges.some(m => m.ids.includes(it.id))) { it.state = 'cola'; it.p = 0; it.error = ''; it.outs = []; }
  S.total = items.length + merges.reduce((a, m) => a + m.ids.length, 0); S.doneN = 0;
  const o = { dest: S.cfg.dest === 'carpeta' && S.cfg.folder ? 'carpeta' : 'junto', folder: S.cfg.folder, keepTree: true, sub: $('#oSub').checked, exists: $('#oReplace').checked ? 'reemplazar' : 'renombrar', parallel: S.cfg.parallel || 0 };
  S.run = 'pend'; render();
  $('#prog').hidden = false; $('#bCancel').hidden = false; setProg();
  S.run = await window.emil.start({ items, merges, all, o });
  render();
}
function setProg() { const act = S.items.filter(i => i.state === 'conv'); const p = S.total ? (S.doneN + act.reduce((a, i) => a + i.p, 0)) / S.total : 0; $('#progBar').style.width = Math.round(p * 100) + '%'; $('#progN').textContent = `${S.doneN} de ${S.total}`; }
$('#bCancel').onclick = async () => { if (!S.run) return; if (await confirm2('¿Detener la transmutación?', 'Lo que ya terminó se queda. Lo que está a medias se descarta.', 'Sí, detener')) window.emil.cancel(S.run); };
window.emil.on('job', (ev, d) => {
  const base = String(d.id || '').split('#')[0];
  const it = S.items.find(i => i.id === base);
  const job = it && it.jobs && it.jobs[d.id];
  const agg = () => { const J = Object.values(it.jobs); it.p = J.reduce((a, j) => a + (j.state === 'hecho' || j.state === 'error' ? 1 : j.p || 0), 0) / J.length; };
  if (ev === 'start' && it) { it.state = 'conv'; it.engine = d.engine === 'motor' ? '' : d.engine === 'Emil' ? '' : d.engine; if (job) { job.state = 'conv'; job.p = 0; agg(); } else it.p = 0; patchRow(it); }
  if (ev === 'progress' && it) {
    if (job) { job.p = d.p; agg(); } else it.p = d.p;
    const el = document.querySelector(`.row[data-i="${it.id}"] .st`); if (el && it.state === 'conv') { const s = el.querySelector('span'); if (s) s.innerHTML = convText(it); const b = el.querySelector('.bar i'); if (b) b.style.width = Math.round(it.p * 100) + '%'; } setProg();
  }
  if (ev === 'done' && it) {
    S.doneN++;
    if (job) {
      job.state = d.ok ? 'hecho' : d.cancelled ? 'cancelado' : 'error'; job.error = d.error; job.outs = d.outs || [];
      if (d.code === 'PASS') it.needPass = true;
      const J = Object.values(it.jobs); agg();
      if (J.every(j => ['hecho', 'error', 'cancelado'].includes(j.state))) {
        const okJ = J.filter(j => j.state === 'hecho'), bad = J.filter(j => j.state === 'error');
        it.outs = okJ.flatMap(j => j.outs);
        if (it.into && it.outs[0]) it.intoPath = dirOf(it.outs[0].path);
        if (okJ.length) { it.state = 'hecho'; it.check = false; it.warn = bad.length ? `falló ${bad.map(j => j.label).join(', ')}: ${bad[0].error}` : J.some(j => j.state === 'cancelado') ? 'algunos se detuvieron' : ''; }
        else if (bad.length) { it.state = 'error'; it.error = J.length > 1 ? bad.map(j => `${j.label}: ${j.error}`).join(' · ') : bad[0].error; }
        else { it.state = 'listo'; it.error = 'Cancelado'; }
        patchRow(it);
      }
    } else { if (d.ok) { it.state = 'hecho'; it.outs = d.outs; it.check = false; } else { it.state = d.cancelled ? 'listo' : 'error'; it.error = d.error; if (d.code === 'PASS') it.needPass = true; } patchRow(it); }
    setProg();
  }
  if (ev === 'end') {
    const ok = S.items.filter(i => i.state === 'hecho').length, bad = S.items.filter(i => i.state === 'error').length;
    S.run = null; $('#prog').hidden = true; $('#bCancel').hidden = true; render();
    if (window.EmilTools) EmilTools.afterRun();
    if (ok || bad) toast(bad ? `Listo: ${ok} bien, ${bad} con problema (revisa el mensaje en cada uno).` : `Listo: ${ok} ${ok === 1 ? 'archivo transmutado' : 'archivos transmutados'}.`);
  }
});

// ---------- diálogos ----------
function dialog({ title, html, buttons = [{ t: 'Entendido', v: true, pri: 1 }], wide }) {
  return new Promise(res => {
    const bg = document.createElement('div'); bg.className = 'dbg';
    bg.innerHTML = `<div class="dlg${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="rib"><img src="../img/emil_badge.png" alt="">Emil · transmutador</div><div class="hd2"><h2>${esc(title)}</h2></div><div class="bd">${html}</div><div class="ft">${buttons.map((b, i) => `<button class="btn${b.pri ? ' pri' : ''}" data-i="${i}">${esc(b.t)}</button>`).join('')}</div></div>`;
    document.body.appendChild(bg);
    const done = v => { window.removeEventListener('keydown', key, true); bg.remove(); res(v); };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } if (e.key === 'Enter' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'TEXTAREA') { const p = buttons.findIndex(b => b.pri); if (p >= 0) { e.preventDefault(); bg.querySelector(`[data-i="${p}"]`).click(); } } };
    window.addEventListener('keydown', key, true);
    bg.querySelectorAll('.ft button').forEach(b => b.onclick = () => { const B = buttons[+b.dataset.i]; done(typeof B.v === 'function' ? B.v(bg) : B.v); });
    bg.addEventListener('mousedown', e => { if (e.target === bg) done(null); });
    setTimeout(() => (bg.querySelector('input') || bg.querySelector('.ft .pri') || bg.querySelector('.ft button')).focus(), 30);
    if (dialog.onOpen) dialog.onOpen(bg);
  });
}
const confirm2 = (t, m, ok) => dialog({ title: t, html: `<p>${esc(m)}</p>`, buttons: [{ t: 'Cancelar', v: false }, { t: ok, v: true, pri: 1 }] });
const ask = (t, m, def) => dialog({ title: t, html: `<p>${esc(m)}</p><input type="text" id="askIn" value="${esc(def || '')}" style="width:100%;height:34px;border-radius:7px;border:1px solid var(--line2);background:var(--bg3);padding:0 9px" spellcheck="false">`, buttons: [{ t: 'Cancelar', v: null }, { t: 'Guardar', v: bg => bg.querySelector('#askIn').value.trim() || null, pri: 1 }] });
function toast(msg) { let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); t.style.cssText = 'position:fixed;left:50%;bottom:calc(var(--foot) + 14px);transform:translateX(-50%);z-index:80;background:#0f0d0b;color:#efe6d3;border-left:3px solid var(--acc);padding:10px 16px;border-radius:8px;box-shadow:var(--shadow);font-size:13px;max-width:70vw;transition:opacity .25s'; document.body.appendChild(t); } t.textContent = msg; t.style.opacity = '1'; clearTimeout(toast.h); toast.h = setTimeout(() => t.style.opacity = '0', 4200); }

// ---------- historial ----------
$('#bHist').onclick = async () => {
  const h = await window.emil.history();
  const rows = h.slice(0, 120).map((x, i) => `<div><time>${new Date(x.t).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' })}</time><span title="${esc(x.src)}">${esc(x.src.split(/[\\/]/).pop())} → ${esc((x.outs[0] || '').split(/[\\/]/).pop())}</span><button class="btn ghost" data-show="${esc(x.outs[0] || '')}">Ver</button></div>`).join('');
  dialog.onOpen = bg => bg.querySelectorAll('[data-show]').forEach(b => b.onclick = () => window.emil.show(b.dataset.show));
  const r = await dialog({ title: 'Lo que ya transmutaste', wide: 1, html: h.length ? `<div class="hist">${rows}</div>` : '<p>Todavía no hay nada. Lo que transmutes aparece aquí.</p>', buttons: h.length ? [{ t: 'Borrar historial', v: 'clear' }, { t: 'Cerrar', v: null, pri: 1 }] : [{ t: 'Cerrar', v: null, pri: 1 }] });
  dialog.onOpen = null;
  if (r === 'clear') { await window.emil.historyClear(); toast('Historial borrado'); }
};

// ---------- ajustes ----------
$('#bCfg').onclick = async () => {
  const st = await window.emil.status(); const ig = await window.emil.integration();
  const on = (b, t) => `<span class="dot${b ? ' on' : ''}"></span>${t}`;
  const html = `<p>Emil trabaja en tu equipo: nada sale a internet. Cuando encuentra Office o LibreOffice, los usa por detrás para que los documentos queden idénticos.</p>
  <dl class="kv"><dt>Motor de video y audio</dt><dd>${on(st.ffmpeg, st.ffmpeg ? 'Listo (versión ' + esc(st.ffmpeg) + ')' : 'No encontrado')}</dd>
  <dt>Word</dt><dd>${on(st.office.word, st.office.word ? 'Instalado: documentos idénticos' : 'No está (Emil usa su propio motor)')}</dd>
  <dt>Excel</dt><dd>${on(st.office.excel, st.office.excel ? 'Instalado' : 'No está')}</dd><dt>PowerPoint</dt><dd>${on(st.office.powerpoint, st.office.powerpoint ? 'Instalado' : 'No está')}</dd><dt>Outlook</dt><dd>${on(st.office.outlook, st.office.outlook ? 'Instalado' : 'No está')}</dd>
  <dt>LibreOffice</dt><dd>${on(st.libre, st.libre ? 'Instalado' : 'No está (opcional y gratis)')}</dd><dt>Comprimidos 7z y RAR</dt><dd>${on(st.tar, st.tar ? 'Los abre Windows' : 'No disponible')}</dd>
  ${ig.win ? `<dt>Clic derecho</dt><dd>${on(ig.menu, ig.menu ? '«Transmutar con Emil» activo' : 'No registrado (reinstala Emil)')}</dd><dt>Barra de Corto Suite</dt><dd>${on(ig.barra, ig.barra ? 'Emil aparece en la barra' : 'No registrado')}</dd>` : ''}
  <dt>Formatos</dt><dd>${st.formats} formatos · ${st.routes} rutas de transmutación</dd></dl>
  <div class="opts" style="grid-template-columns:1fr 1fr;border:0;margin-top:14px;padding:0">
  <label class="f"><span>Transmutaciones a la vez</span><select id="cPar"><option value="0">Automático</option><option value="1">1 (equipo lento)</option><option value="2">2</option><option value="3">3</option><option value="4">4</option></select></label>
  <label class="f"><span>Pantalla de bienvenida</span><select id="cIntro"><option value="si">Mostrar al abrir</option><option value="no">No mostrar</option></select></label></div>`;
  dialog.onOpen = bg => { bg.querySelector('#cPar').value = String(S.cfg.parallel || 0); bg.querySelector('#cIntro').value = localStorage.getItem('emil-intro') === 'no' ? 'no' : 'si'; bg.querySelector('#cPar').onchange = e => { S.cfg.parallel = +e.target.value; window.emil.cfg({ parallel: S.cfg.parallel }); }; bg.querySelector('#cIntro').onchange = e => localStorage.setItem('emil-intro', e.target.value); };
  const r = await dialog({ title: 'Ajustes y motores', wide: 1, html, buttons: [{ t: 'Avisos y licencias', v: 'lic' }, { t: 'Acerca de Emil', v: 'about' }, { t: 'Cerrar', v: null, pri: 1 }] });
  dialog.onOpen = null;
  if (r === 'lic') { const t = await window.emil.licenses(); dialog({ title: 'Avisos y licencias', wide: 1, html: `<pre class="lic">${esc(t || 'Emil usa componentes de código abierto. Ver AVISOS-LICENCIAS.txt en la carpeta de instalación.')}</pre>` }); }
  if (r === 'about') about();
};
function about() {
  dialog({ title: 'Emil, el boticario', html: `<div style="display:flex;gap:16px;align-items:flex-start"><img src="../img/emil_sm.webp" alt="" style="width:120px;flex:none"><div>
  <p>Emil es un boticario de Edo: carga a la espalda su mueble de cajoncitos, frascos con hierbas, pergaminos y un farol. Su oficio es transformar una cosa en otra.</p>
  <p>Es un complemento de <b>Corto Suite</b>: se instala aparte, funciona solo y, si tienes la suite, aparece en su barra flotante junto a los siete.</p>
  <p style="font-size:12px;color:var(--tx3)">Un producto de the empire · concepto: Miguel Rincón · desarrollo: the empire Labs<br>© 2026 Miguel Rincón · the empire · código abierto (AGPL-3.0). Gratis.</p></div></div>` });
}

// ---------- ayuda y recorrido ----------
$('#bHelp').onclick = () => helpMenu();
async function helpMenu() {
  const r = await dialog({ title: 'Ayuda', html: `<p><b>Así funciona:</b> traes archivos (o una carpeta), Emil los agrupa por tipo y te muestra solo los destinos que tienen sentido. Eliges, ajustas si quieres y transmutas.</p>
  <p><b>Dónde queda:</b> por defecto, junto al original, con el mismo nombre y la nueva extensión. Nunca reemplaza nada si no se lo pides.</p>
  <p><b>Desde Windows:</b> clic derecho sobre cualquier archivo › «Transmutar con Emil». En Windows 11 está en «Mostrar más opciones».</p>
  <p><b>Destinos apagados:</b> algunos necesitan Word, Excel, PowerPoint, Outlook o LibreOffice en el equipo. Pasa el mouse para ver qué falta.</p>
  <p><b>Nuevo en 1.4.1:</b> «Quitar el fondo (PNG)»: con el cuentagotas tocas el color del fondo, afinas la tolerancia y corriges con los pinceles «Borrar» y «Restaurar» como si fuera una máscara. El recorte sale exactamente como lo marcas y el panel de la derecha se puede ensanchar arrastrando su borde.</p>
  <p><b>Nuevo en 1.4 · ahora es el transmutador:</b> mientras transmuta, Emil trabaja en su laboratorio (puedes volver a la lista cuando quieras). Con audio, marca el inicio y el final sobre la onda para transmutar, recortar o transcribir solo ese tramo. Con imágenes, en «Ajustes › Encuadre» eliges entre transformarla en bruto, recortarla o reencuadrarla en otra proporción con relleno transparente, de color o desenfocado.</p>
  <p><b>En 1.3:</b> marca varios formatos para el mismo archivo y salen todos juntos en una carpeta «nombre - Emil»; vista previa del video para elegir de dónde sale el GIF, los fotogramas o la portada; puedes volver a transmutar lo que ya transmutaste; audio más limpio (sin chasquidos, sin retraso, sin picos rotos).</p>
  <p><b>En 1.2:</b> transcripción de cualquier audio (o del sonido de un video) a Word con marcas de tiempo, texto, o subtítulos SRT y VTT. Se hace en este equipo, sin internet, y reconoce el idioma solo.</p>
  <p><b>Nuevo en 1.1:</b> recortar video marcando entrada y salida (I y O), quemar subtítulos, unir videos, cambiar tamaño de fotos por lote, quitar EXIF y GPS, reconocer texto de escaneos (PDF con texto, Word o TXT, en español e inglés, sin internet), elegir columnas, filtrar y ordenar tablas con vista previa, 7z y comprimidos con contraseña, y carpetas vigiladas (botón «Vigilar»).</p>
  <p><b>Atajos:</b> Ctrl+O agregar archivos · Ctrl+Enter transmutar · Ctrl+Mayús+L modo claro u oscuro · F1 ayuda.</p>`, buttons: [{ t: 'Escríbenos', v: 'mail' }, { t: 'Acerca de Emil', v: 'about' }, { t: 'Ver el recorrido', v: 'tour', pri: 1 }] });
  if (r === 'tour') tour(); if (r === 'about') about(); if (r === 'mail') window.emil.url('mailto:mrincon@theempire.tech?subject=Emil%20%C2%B7%20comentario');
}
function tour() {
  const steps = [
    { el: S.items.length ? '#queue' : '#empty .zone', t: 'Trae lo que quieras', p: 'Suelta archivos o carpetas completas, o usa los botones. Emil reconoce cada formato por su contenido, aunque la extensión mienta.' },
    { el: '#side', t: 'Elige a qué', p: 'Aquí salen solo los destinos coherentes, ordenados por tipo. Puedes marcar varios a la vez (por ejemplo MP3, un GIF y fotogramas de un mismo video): cada uno tiene sus ajustes en la pestaña «Ajustes» y todo queda junto en una carpeta.' },
    { el: '#destSeg', t: 'Dónde queda', p: 'Junto al original o en otra carpeta. Si el nombre ya existe, Emil le agrega (2) en vez de reemplazar.' },
    { el: '#bGo', t: 'Y listo', p: 'Transmuta varios a la vez. Puedes detener uno o todos. Lo que termines queda en el Historial.' },
  ];
  let i = 0; const box = document.createElement('div'); box.id = 'tour'; box.innerHTML = '<div class="hole"></div><div class="tip" role="dialog" aria-live="polite"></div>'; document.body.appendChild(box);
  const end = () => { box.remove(); window.removeEventListener('keydown', key, true); };
  const key = e => { if (e.key === 'Escape') { e.stopPropagation(); end(); } if (e.key === 'ArrowRight') show(i + 1); if (e.key === 'ArrowLeft') show(i - 1); };
  window.addEventListener('keydown', key, true);
  function show(n) {
    if (n < 0) return; if (n >= steps.length) return end(); i = n; const s = steps[i]; const el = $(s.el); if (!el) return show(n + 1);
    const r = el.getBoundingClientRect(), pad = 6; const hole = box.querySelector('.hole'); Object.assign(hole.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
    const tip = box.querySelector('.tip'); tip.innerHTML = `<img src="../img/emil_badge.png" alt=""><div><h3>${esc(s.t)}</h3><p>${esc(s.p)}</p><div class="nav"><small>${i + 1} de ${steps.length}</small>${i ? '<button class="btn ghost" data-a="-1">Atrás</button>' : '<button class="btn ghost" data-a="x">Saltar</button>'}<button class="btn pri" data-a="1">${i === steps.length - 1 ? 'Entendido' : 'Siguiente'}</button></div></div>`;
    const W = innerWidth, H = innerHeight, tw = 320, th = tip.offsetHeight || 150;
    let x = r.right + 16, y = r.top; if (x + tw > W - 10) x = r.left - tw - 16; if (x < 10) { x = Math.min(W - tw - 10, Math.max(10, r.left)); y = r.bottom + 14; if (y + th > H - 10) y = r.top - th - 14; }
    tip.style.left = x + 'px'; tip.style.top = Math.max(10, Math.min(H - th - 10, y)) + 'px';
    tip.querySelectorAll('button').forEach(b => b.onclick = () => b.dataset.a === 'x' ? end() : show(i + +b.dataset.a));
    tip.querySelector('.pri').focus();
  }
  show(0);
}

// ---------- teclado ----------
window.addEventListener('keydown', e => {
  if (document.querySelector('.dbg,#tour,#intro:not(.out)')) return;
  if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'l') { e.preventDefault(); $('#bTheme').click(); }
  else if (e.ctrlKey && e.key.toLowerCase() === 'o') { e.preventDefault(); $('#bPickF').click(); }
  else if (e.ctrlKey && e.key === 'Enter') { e.preventDefault(); if (!$('#bGo').disabled) go(); }
  else if (e.key === 'F1') { e.preventDefault(); helpMenu(); }
});
window.addEventListener('resize', () => { const t = $('#tour'); if (t) t.remove(); });
