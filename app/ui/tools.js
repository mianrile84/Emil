'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Emil 1.1 · interfaz de las herramientas nuevas: recorte con vista previa, subtítulos, tablas con vista previa,
// contraseñas de comprimidos y carpetas vigiladas.
(() => {
  const fileURL = p => 'file:///' + encodeURI(String(p).replace(/\\/g, '/').replace(/^\/+/, '')).replace(/#/g, '%23').replace(/\?/g, '%3F');
  const Q3b = [['alta', 'Alta'], ['equilibrada', 'Equilibrada'], ['liviana', 'Liviana']];
  Object.assign(OPTS, {
    cut: [{ k: 'start', t: 'Entrada (segundos)', num: 1 }, { k: 'end', t: 'Salida (segundos)', num: 1 }, { k: 'mode', t: 'Corte', seg: [['exacto', 'Exacto (recodifica)'], ['rapido', 'Rápido (sin recodificar)']], d: 'exacto', w: 1, hint: 'Rápido es instantáneo y sin pérdida; en video empieza en el fotograma clave más cercano.' }],
    burn: [{ k: 'subs', t: 'Subtítulos (.srt, .ass o .vtt)', file: 1, ph: 'Vacío: busca uno junto al video con el mismo nombre' }, { k: 'size', t: 'Tamaño de letra', sel: [['18', 'Pequeña'], ['22', 'Normal'], ['28', 'Grande'], ['36', 'Muy grande']], d: '22' }, { k: 'box', t: 'Con fondo oscuro detrás', chk: 1 }, { k: 'top', t: 'Arriba en lugar de abajo', chk: 1 }, { k: 'q', t: 'Calidad', seg: Q3b, d: 'alta', w: 1 }],
    join: [{ k: 'recode', t: 'Recodificar (si los videos tienen distinto tamaño o formato)', chk: 1, hint: 'Sin marcar, Emil los une sin perder calidad cuando son iguales; si no lo son, recodifica solo.' }, { k: 'q', t: 'Calidad al recodificar', seg: Q3b, d: 'alta', w: 1 }],
    resize: [{ k: 'mode', t: 'Medida', seg: [['largo', 'Lado mayor'], ['ancho', 'Ancho'], ['alto', 'Alto'], ['pct', 'Porcentaje']], d: 'largo', w: 1 }, { k: 'value', t: 'Valor (píxeles o %)', num: 1, d: 1920 }, { k: 'up', t: 'Permitir agrandar las pequeñas', chk: 1 }, { k: 'q', t: 'Calidad', seg: Q3b, d: 'alta', w: 1 }],
    clean: [{ k: 'orient', t: 'Conservar el giro de la foto', seg: [['si', 'Sí'], ['no', 'No']], d: 'si', w: 1, hint: 'Se quitan cámara, GPS, fechas, autor y miniaturas. El color no cambia.' }, { k: 'suffix', t: 'Nombre', seg: [['si', 'Agregar «sin datos»'], ['no', 'Mismo nombre']], d: 'si', w: 1 }],
    ocr: [{ k: 'lang', t: 'Idioma del texto', seg: [['spa+eng', 'Español e inglés'], ['spa', 'Español'], ['eng', 'Inglés']], d: 'spa+eng', w: 1 }, { k: 'dpi', t: 'Resolución de lectura (PDF)', seg: [['200', 'Rápida · 200'], ['300', 'Normal · 300'], ['400', 'Fina · 400']], d: '300', w: 1, hint: 'Todo se reconoce en este equipo: nada sale a internet.' }],
    pass: [{ k: 'pass', t: 'Contraseña', pw: 1 }, { k: 'pass2', t: 'Repetir la contraseña', pw: 1 }, { k: 'level', t: 'Compresión', seg: [['rapido', 'Rápida'], ['normal', 'Normal'], ['max', 'Máxima']], d: 'normal', w: 1, hint: 'Si olvidas la contraseña no hay forma de recuperar los archivos.' }],
    arc: [{ k: 'level', t: 'Compresión', seg: [['rapido', 'Rápida'], ['normal', 'Normal'], ['max', 'Máxima']], d: 'normal', w: 1 }],
    unarc: [{ k: 'pass', t: 'Contraseña (si la tiene)', pw: 1, hint: 'Si el comprimido la pide y no la escribiste, Emil te la pregunta.' }],
    voz: [{ k: 'lang', t: 'Idioma de la grabación', seg: [['auto', 'Automático'], ['es', 'Español'], ['en', 'Inglés'], ['pt', 'Portugués'], ['fr', 'Francés']], d: 'auto', w: 1, hint: 'Se transcribe en este equipo, sin internet. Toma más o menos un tercio de lo que dura el audio.' }, { k: 'stamps', t: 'Marcas de tiempo en cada párrafo', seg: [['si', 'Sí'], ['no', 'No']], d: 'si', w: 1, only: ['voz-docx', 'voz-txt'] }],
    // Transmutador 1.4: la transcripción también puede ser solo de un tramo
    tabla: [{ k: 'sep', t: 'Separador', seg: [[',', 'Coma'], [';', 'Punto y coma']], d: ',', w: 1, only: ['sheet-csv'] }, { k: 'page', t: 'Tamaño de página', sel: [['A4', 'A4'], ['Carta', 'Carta'], ['Oficio', 'Oficio'], ['A3', 'A3']], only: ['sheet-pdf'] }, { k: 'orient', t: 'Orientación', sel: [['horizontal', 'Horizontal'], ['vertical', 'Vertical']], only: ['sheet-pdf'] }]
  });
  OPTS.nobg = [{ k: 'suffix', t: 'Nombre', seg: [['si', 'Agregar «sin fondo»'], ['no', 'Mismo nombre']], d: 'si', w: 1 }];
  OPTS.voz = OPTS.voz.concat([{ k: 'start', t: 'Desde (segundos)', num: 1 }, { k: 'end', t: 'Hasta (segundos)', num: 1, hint: 'Las marcas de tiempo quedan como en la grabación original.' }]);

  // ---------- bloques propios dentro de los ajustes ----------
  const PEEK = new Map();
  function block(t, c, g) {
    const f = g.items[0];
    if (VIEW[t.opts] && (g.fam === 'video' || f.fmt === 'gif' || g.fam === 'audio')) return viewer(t, c, g, f);
    if ((t.opts === 'image' || t.opts === 'resize') && g.fam === 'imagen' && window.EmilFrame) return EmilFrame.block(t, c, g, f);
    if (t.opts === 'nobg' && window.EmilFondo) return EmilFondo.block(t, c, g, f);
    if (t.opts === 'tabla') { setTimeout(() => paintTabla(c, f), 0); return `<div class="tabbox" id="tabBox"><p class="why">Cargando la vista previa…</p></div>`; }
    return '';
  }
  // ---------- vista previa de video: de dónde sale el recorte, el GIF, los fotogramas o la portada ----------
  // VIEW dice qué marca cada destino: un tramo (desde/hasta) o un solo momento (portada).
  const VIEW = { cut: 'tramo', anim: 'tramo', frames: 'tramo', poster: 'momento', video: 'tramo', audio: 'tramo', voz: 'tramo', audiovideo: 'tramo' };
  const V = { dur: 0, path: '', src: '', proxyTried: false };
  function viewer(t, c, g, f) {
    const mode = VIEW[t.opts], gif = f.fmt === 'gif', snd = g.fam === 'audio';
    if (V.path !== f.path) { V.path = f.path; V.dur = 0; V.src = fileURL(f.path); V.proxyTried = false; V.peaks = null; window.emil.videoInfo(f.path).then(i => { if (V.path === f.path && i && i.dur) { V.dur = i.dur; paintView(c, g); } });
      if (snd) window.emil.audioPeaks(f.path, 1400).then(r => { if (V.path === f.path && r && r.peaks) { V.peaks = r.peaks; if (!V.dur) V.dur = r.dur; paintView(c, g); } }); }
    setTimeout(() => wireView(c, g, f), 0);
    const big = ['anim', 'frames', 'poster'].includes(t.opts);
    return `<div class="cutbox${big ? '' : ' small'}" data-mode="${mode}">
      ${gif ? `<img id="vStill" alt="Vista del cuadro">` : snd ? `<audio id="cutV" src="${V.src}" controls preload="metadata"></audio>` : `<video id="cutV" src="${V.src}" controls preload="metadata" playsinline></video>`}
      <p class="why" id="vMsg" hidden></p>
      <div class="tl${snd ? ' wave' : ''}" id="vTl" title="${mode === 'tramo' ? 'Toca para ir a ese momento · arrastra para marcar el tramo' : 'Toca para ir a ese momento'}">${snd ? '<canvas id="vWave"></canvas>' : ''}<i class="rng" id="vRng"></i>${mode === 'tramo' ? '<i class="ed" data-ed="s" id="vEdS"></i><i class="ed" data-ed="e" id="vEdE"></i>' : ''}<i class="ph" id="vPh"></i></div>
      ${snd && mode === 'tramo' ? '<p class="why">Escucha y marca «Desde aquí» y «Hasta aquí», o arrastra sobre la onda. Los bordes del tramo también se pueden mover.</p>' : ''}
      ${mode === 'momento'
        ? `<div class="cutbar"><span id="cutInfo">—</span><button class="btn pri" data-cut="at">Usar este cuadro</button></div>`
        : `<div class="cutbar"><button class="btn" data-cut="in" title="Atajo: I">⇤ Desde aquí</button><span id="cutInfo">—</span><button class="btn" data-cut="out" title="Atajo: O">Hasta aquí ⇥</button></div>`}
      <div class="cutbar sm"><button class="btn ghost" data-cut="prev" title="Un cuadro atrás">◀</button>${mode === 'tramo' ? `<button class="btn ghost" data-cut="go-in">Ir al inicio</button><button class="btn ghost" data-cut="play">▶ Ver el tramo</button><button class="btn ghost" data-cut="clear">${snd ? 'Todo el audio' : 'Todo el video'}</button>` : `<button class="btn ghost" data-cut="go-at">Ir al cuadro elegido</button>`}<button class="btn ghost" data-cut="next" title="Un cuadro adelante">▶</button></div>
      ${t.opts === 'frames' || t.opts === 'anim' ? `<div class="strip-h"><b>${t.opts === 'frames' ? 'Las imágenes que van a salir' : 'Así se ve el GIF, de principio a fin'}</b><span id="vSum"></span></div><div class="strip" id="vStrip"></div>` : ''}
      ${g.items.length > 1 ? '<p class="why">La vista previa muestra el primero; las marcas se aplican a todos los de este grupo.</p>' : ''}</div>`;
  }
  const vid = () => document.getElementById('cutV');
  const now = () => { const v = vid(); return v ? v.currentTime : (V.t || 0); };
  function seek(x) { x = Math.max(0, Math.min(V.dur || 1e9, x)); const v = vid(); if (v) v.currentTime = x; V.t = x; const im = document.getElementById('vStill'); if (im) window.emil.videoFrame(V.path, x, 480).then(u => { if (typeof u === 'string') im.src = u; }); paintPh(); }
  function paintPh() { const ph = document.getElementById('vPh'); if (ph && V.dur) ph.style.left = (now() / V.dur * 100) + '%'; }
  function wireView(c, g, f) {
    const v = vid(), tl = document.getElementById('vTl'); if (!tl) return;
    if (v && !v.dataset.wired) {
      v.dataset.wired = 1;
      v.addEventListener('loadedmetadata', () => { if (isFinite(v.duration) && v.duration > 0) V.dur = v.duration; const box = document.querySelector('.cutbox'); const st = box && box.dataset.mode === 'momento' ? (c.opts.at !== '' && c.opts.at != null ? +c.opts.at : V.dur / 2) : +c.opts.start || 0; if (st) v.currentTime = st; paintView(c, g); });
      v.addEventListener('timeupdate', () => { paintPh(); if (V.stopAt && v.currentTime >= V.stopAt) { v.pause(); V.stopAt = 0; } });
      v.addEventListener('error', async () => {
        if (V.proxyTried) return; V.proxyTried = true; const msg = document.getElementById('vMsg');
        if (msg) { msg.hidden = false; msg.textContent = 'La ventana no reproduce este formato: preparando una copia liviana solo para mirar…'; }
        const r = await window.emil.videoProxy(f.path); if (V.path !== f.path) return;
        if (r && r.path) { V.src = fileURL(r.path); const w = vid(); if (w) { w.src = V.src; } if (msg) msg.hidden = true; }
        else if (msg) msg.textContent = snd ? 'No se pudo reproducir este audio aquí. Igual puedes marcar el tramo sobre la onda o escribir los segundos.' : 'No se pudo mostrar este video aquí. Igual puedes escribir los segundos en «Más ajustes».';
      });
    }
    if (!v) { seek(c.opts.at !== '' && c.opts.at != null && document.querySelector('.cutbox[data-mode="momento"]') ? +c.opts.at : +c.opts.start || 0); }
    // toque: ir a ese momento · arrastre: marcar el tramo · bordes: moverlos (Transmutador 1.4)
    tl.onpointerdown = e => {
      if (!V.dur) return; const r = tl.getBoundingClientRect(), at = x => Math.max(0, Math.min(V.dur, (x - r.left) / r.width * V.dur));
      const tramo = !!document.querySelector('.cutbox[data-mode="tramo"]'), x0 = e.clientX, t0 = at(x0), ed = e.target.dataset && e.target.dataset.ed; let moved = false;
      const mv = m => {
        if (!tramo || (!moved && Math.abs(m.clientX - x0) < 4)) return; moved = true; const t1 = at(m.clientX);
        if (ed === 's') { const e1 = +c.opts.end || V.dur; c.opts.start = Math.min(t1, e1 - 0.05).toFixed(3); }
        else if (ed === 'e') { const s1 = +c.opts.start || 0; c.opts.end = Math.max(t1, s1 + 0.05).toFixed(3); }
        else { c.opts.start = Math.min(t0, t1).toFixed(3); c.opts.end = Math.max(t0, t1).toFixed(3); }
        if (+c.opts.start <= 0.001) delete c.opts.start; if (+c.opts.end >= V.dur - 0.001) delete c.opts.end;
        setField('start', c.opts.start || ''); setField('end', c.opts.end || ''); paintView(c, g);
      };
      const up = u => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); if (moved) { seek(+c.opts.start || 0); if (window.touched) touched(g); } else seek(at(u.clientX)); };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
    };
    paintView(c, g);
  }
  // pinta el tramo, el texto y la tira de cuadros
  let stripT = 0;
  function paintView(c, g) {
    const box = document.querySelector('.cutbox'); if (!box) return;
    const mode = box.dataset.mode, D = V.dur || 0, info = document.getElementById('cutInfo'), rng = document.getElementById('vRng');
    const s0 = Math.max(0, +c.opts.start || 0), e0 = +c.opts.end > s0 ? Math.min(+c.opts.end, D || +c.opts.end) : D;
    if (mode === 'momento') { const at = c.opts.at !== '' && c.opts.at != null ? +c.opts.at : D / 2; if (info) info.textContent = `Portada en ${fmtT(at)}${c.opts.at === '' || c.opts.at == null ? ' (la mitad)' : ''}`; if (rng && D) { rng.style.left = (at / D * 100) + '%'; rng.style.width = '3px'; } }
    else { if (info) info.textContent = `${fmtT(s0)} → ${+c.opts.end > s0 ? fmtT(e0) : 'final'}${D ? ` · ${fmtT(e0 - s0)}` : ''}`; if (rng && D) { rng.style.left = (s0 / D * 100) + '%'; rng.style.width = (Math.max(0.3, (e0 - s0) / D * 100)) + '%'; } }
    paintPh(); paintWave(s0, e0, D, mode);
    const es = document.getElementById('vEdS'), ee = document.getElementById('vEdE'); if (es && D) { es.style.left = (s0 / D * 100) + '%'; ee.style.left = (e0 / D * 100) + '%'; }
    const strip = document.getElementById('vStrip'); if (!strip || !D) return;
    const g0 = groups().find(x => x.key === S.sel); const dest = g0 && choiceFor(g0).dest; const t = g0 && g0.targets.find(x => x.dest === dest); if (!t) return;
    let times = [], sum = '';
    if (t.opts === 'frames') {
      const every = c.opts.allFrames ? 0 : Math.max(0.01, +c.opts.every || 1);
      const n = every ? Math.floor((e0 - s0) / every) + 1 : 0;
      if (every) { for (let k = 0; k < Math.min(n, 8); k++) times.push(s0 + k * every); sum = `unas ${n.toLocaleString('es-CO')} ${n === 1 ? 'imagen' : 'imágenes'}, una cada ${every.toLocaleString('es-CO')} s`; }
      else { for (let k = 0; k < 8; k++) times.push(s0 + (e0 - s0) * k / 8); sum = 'todos los cuadros del tramo (pueden ser miles)'; }
      if (n > 8) sum += ` · aquí ves las primeras 8`;
    } else {
      for (let k = 0; k < 8; k++) times.push(s0 + (e0 - s0) * (k + 0.5) / 8);
      const fps = +c.opts.gfps || 12; sum = `${fmtT(e0 - s0)} · ${Math.round((e0 - s0) * fps)} cuadros · ${+c.opts.gw || 'ancho automático'}${+c.opts.gw ? ' px' : ''}`;
    }
    document.getElementById('vSum').textContent = sum;
    clearTimeout(stripT);
    stripT = setTimeout(async () => {
      const key = V.path + '|' + times.map(x => x.toFixed(2)).join(','); if (strip.dataset.key === key) return; strip.dataset.key = key;
      strip.innerHTML = times.map(x => `<button class="fr" data-at="${x}" title="Ir a ${fmtT(x)}"><img alt=""><small>${fmtT(x)}</small></button>`).join('');
      strip.querySelectorAll('.fr').forEach(b => b.onclick = () => seek(+b.dataset.at));
      for (const [k, x] of times.entries()) { const u = await window.emil.videoFrame(V.path, Math.min(x, Math.max(0, D - 0.05)), 160); if (strip.dataset.key !== key) return; const im = strip.querySelectorAll('img')[k]; if (im && typeof u === 'string') im.src = u; }
    }, 250);
  }
  function paintWave(s0, e0, D, mode) {
    const cv = document.getElementById('vWave'); if (!cv) return; const P = V.peaks;
    const w = cv.clientWidth, h = cv.clientHeight, dpr = window.devicePixelRatio || 1; if (!w || !h) return;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); const x = cv.getContext('2d'); x.scale(dpr, dpr); x.clearRect(0, 0, w, h);
    const cs = getComputedStyle(document.body), on = cs.getPropertyValue('--acc').trim() || '#d69a22', off = cs.getPropertyValue('--tx3').trim() || '#857a68';
    if (!P) { x.fillStyle = off; x.font = '12px sans-serif'; x.textAlign = 'center'; x.fillText('Leyendo la onda…', w / 2, h / 2 + 4); return; }
    const n = Math.max(1, Math.floor(w / 2)), mid = h / 2;
    for (let i = 0; i < n; i++) {
      const a = Math.floor(i / n * P.length), b = Math.max(a + 1, Math.floor((i + 1) / n * P.length)); let m = 0; for (let j = a; j < b; j++) if (P[j] > m) m = P[j];
      const t = (i + 0.5) / n * D, inside = mode !== 'tramo' || (t >= s0 && t <= e0), bh = Math.max(1, m * (h - 8));
      x.fillStyle = inside ? on : off; x.globalAlpha = inside ? 0.95 : 0.45; x.fillRect(i * 2, mid - bh / 2, 1.4, bh);
    }
    x.globalAlpha = 1;
  }
  function cutAction(a, c, g) {
    const v = vid(), x = now(), fps = 1 / 30;
    if (a === 'in') { c.opts.start = x.toFixed(3); setField('start', c.opts.start); if (+c.opts.end && +c.opts.end <= x) { delete c.opts.end; setField('end', ''); } }
    if (a === 'out') { if (x <= (+c.opts.start || 0)) { toast('El final tiene que quedar después del inicio'); return; } c.opts.end = x.toFixed(3); setField('end', c.opts.end); }
    if (a === 'at') { c.opts.at = x.toFixed(3); setField('at', c.opts.at); }
    if (a === 'clear') { delete c.opts.start; delete c.opts.end; setField('start', ''); setField('end', ''); }
    if (a === 'go-in') seek(+c.opts.start || 0);
    if (a === 'go-at') seek(c.opts.at !== '' && c.opts.at != null ? +c.opts.at : (V.dur || 0) / 2);
    if (a === 'play' && v) { v.currentTime = +c.opts.start || 0; V.stopAt = +c.opts.end || 0; v.play(); }
    if (a === 'prev') { if (v) v.pause(); seek(x - fps); }
    if (a === 'next') { if (v) v.pause(); seek(x + fps); }
    if (['in', 'out', 'at', 'clear'].includes(a) && window.touched) touched(g);
    paintView(c, g);
  }
  function changed(c, g) { if (document.querySelector('.cutbox')) paintView(c, g); }
  const fmtT = s => { s = Math.max(0, s || 0); const m = Math.floor(s / 60), r = s - m * 60; return `${m}:${r.toFixed(2).padStart(5, '0')}`; };
  function setField(k, v) { const el = document.querySelector(`#sBody [data-k="${k}"]`); if (el) el.value = v; }
  function click(e, c, g) {
    const b = e.target.closest('[data-cut],[data-pick],[data-tb]'); if (!b) return false;
    if (b.dataset.pick) { window.emil.pickFile({ title: 'Elegir subtítulos', filters: [{ name: 'Subtítulos', extensions: ['srt', 'ass', 'ssa', 'vtt'] }] }).then(p => { if (p) { c.opts[b.dataset.pick] = p; setField(b.dataset.pick, p); } }); return true; }
    if (b.dataset.cut) { cutAction(b.dataset.cut, c, g); return true; }
    return false;
  }
  window.addEventListener('keydown', e => { if (!document.getElementById('cutV') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector('.dbg')) return; const k = e.key.toLowerCase(); if (k === 'i' || k === 'o') { e.preventDefault(); const b = document.querySelector(`[data-cut="${k === 'i' ? 'in' : 'out'}"]`); if (b) b.click(); } });

  // ---------- tablas: columnas, filtro, orden y vista previa ----------
  const N = v => { const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return isNaN(n) ? null : n; };
  function apply(P, o) {
    const head = P.head, idx = n => head.indexOf(n); let body = P.rows.slice();
    if (o.fcol && idx(o.fcol) >= 0) { const i = idx(o.fcol), v = String(o.fval || '').toLowerCase(), vn = N(o.fval), op = o.fop || 'contiene'; body = body.filter(r => { const cs = String(r[i] == null ? '' : r[i]).toLowerCase(), cn = N(r[i]); return op === 'contiene' ? cs.includes(v) : op === 'no' ? !cs.includes(v) : op === 'igual' ? cs === v : op === 'distinto' ? cs !== v : op === 'mayor' ? cn != null && vn != null && cn > vn : op === 'menor' ? cn != null && vn != null && cn < vn : op === 'vacio' ? cs.trim() === '' : op === 'lleno' ? cs.trim() !== '' : true; }); }
    if (o.scol && idx(o.scol) >= 0) { const i = idx(o.scol), d = o.sdir === 'desc' ? -1 : 1; body.sort((x, y) => { const p = N(x[i]), q = N(y[i]); return p != null && q != null ? (p - q) * d : String(x[i]).localeCompare(String(y[i]), 'es', { numeric: true }) * d; }); }
    let cols = []; try { cols = o.cols ? JSON.parse(o.cols) : []; } catch { } const keep = cols.length ? cols.map(idx).filter(i => i >= 0) : head.map((_, i) => i);
    return { head: keep.map(i => head[i]), rows: body.map(r => keep.map(i => r[i])), n: body.length };
  }
  async function paintTabla(c, f) {
    const box = document.getElementById('tabBox'); if (!box) return;
    let P = PEEK.get(f.path); if (!P) { P = await window.emil.sheetPeek(f.path, f.fmt); PEEK.set(f.path, P); }
    if (!P || P.error || !P.head.length) { box.innerHTML = `<p class="why">${esc((P && P.error) || 'La tabla está vacía.')}</p>`; return; }
    let cols = []; try { cols = c.opts.cols ? JSON.parse(c.opts.cols) : []; } catch { } const on = n => !cols.length || cols.includes(n);
    const opt = (v, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(v || '—')}</option>`;
    box.innerHTML = `<h4>Columnas <small>(${P.head.length})</small></h4><div class="tcols">${P.head.map((h, i) => `<label class="tg"><input type="checkbox" data-tcol="${i}" ${on(h) ? 'checked' : ''}>${esc(h || '(sin nombre)')}</label>`).join('')}</div>
      <h4>Filtrar filas</h4><div class="trow"><select data-t="fcol" aria-label="Columna para filtrar">${['', ...P.head].map(v => opt(v, c.opts.fcol || '')).join('')}</select><select data-t="fop" aria-label="Condición">${[['contiene', 'contiene'], ['no', 'no contiene'], ['igual', 'es igual a'], ['distinto', 'es distinto de'], ['mayor', 'es mayor que'], ['menor', 'es menor que'], ['lleno', 'no está vacía'], ['vacio', 'está vacía']].map(([v, n]) => `<option value="${v}"${(c.opts.fop || 'contiene') === v ? ' selected' : ''}>${n}</option>`).join('')}</select><input type="text" data-t="fval" value="${esc(c.opts.fval || '')}" placeholder="valor" aria-label="Valor del filtro"></div>
      <h4>Ordenar</h4><div class="trow"><select data-t="scol" aria-label="Columna para ordenar">${['', ...P.head].map(v => opt(v, c.opts.scol || '')).join('')}</select><select data-t="sdir" aria-label="Sentido"><option value="asc"${c.opts.sdir !== 'desc' ? ' selected' : ''}>De menor a mayor (A→Z)</option><option value="desc"${c.opts.sdir === 'desc' ? ' selected' : ''}>De mayor a menor (Z→A)</option></select></div>
      <h4>Vista previa <small id="tN"></small></h4><div class="tprev" id="tPrev"></div>`;
    const prev = () => { const R = apply(P, c.opts); document.getElementById('tN').textContent = `${R.n} de ${P.total} filas${P.total > P.rows.length ? ' (la vista mira las primeras ' + P.rows.length + ')' : ''}`; document.getElementById('tPrev').innerHTML = `<table><thead><tr>${R.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${R.rows.slice(0, 20).map(r => `<tr>${r.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`; };
    box.querySelectorAll('[data-tcol]').forEach(cb => cb.onchange = e => { e.stopPropagation(); const sel = [...box.querySelectorAll('[data-tcol]')].filter(x => x.checked).map(x => P.head[+x.dataset.tcol]); if (!sel.length) { cb.checked = true; return toast('Deja al menos una columna'); } c.opts.cols = sel.length === P.head.length ? '' : JSON.stringify(sel); prev(); });
    box.querySelectorAll('[data-t]').forEach(el => { const h = e => { e.stopPropagation(); c.opts[el.dataset.t] = el.value; prev(); }; el.onchange = h; el.oninput = h; });
    prev();
  }

  // ---------- contraseñas: si un comprimido la pide, se pregunta y se vuelve a intentar ----------
  async function afterRun() {
    const need = S.items.filter(i => i.needPass); if (!need.length) return;
    for (const it of need) {
      it.needPass = false;
      const v = await dialog({ title: 'Este comprimido tiene contraseña', html: `<p>«<b>${esc(it.name)}</b>» ${/correcta/.test(it.error || '') && it.pass ? 'no se abrió: la contraseña no es correcta.' : 'está protegido.'} Escribe la contraseña para abrirlo.</p><input type="password" id="pwIn" style="width:100%;height:34px;border-radius:7px;border:1px solid var(--line);background:var(--bg2);color:var(--ink);padding:0 10px" autocomplete="off">`, buttons: [{ t: 'Cancelar', v: null }, { t: 'Abrir', v: bg => bg.querySelector('#pwIn').value, pri: 1 }] });
      if (v == null || v === '') continue; it.pass = v; it.check = true; it.state = 'listo'; it.error = '';
    }
    render(); if (S.items.some(i => i.pass && i.check && i.state === 'listo')) setTimeout(go, 50);
  }

  // ---------- carpetas vigiladas ----------
  const recipes = () => [...(S.cfg.recipes || []).map(r => Object.assign({ own: true }, r)), ...BUILTIN];
  async function watchDialog() {
    let st = await window.emil.watch.state();
    const draw = bg => {
      const R = recipes();
      bg.querySelector('#wList').innerHTML = st.list.length ? st.list.map(w => `<div class="wrow${w.on ? '' : ' off'}"><div><b>${esc(w.dir.split(/[\\/]/).pop())}</b><small>${esc(w.dir)}</small><small>Receta: ${esc((w.recipe || {}).n || '')}${w.out ? ' · guarda en ' + esc(w.out) : ' · guarda en «Transmutados con Emil»'}</small></div><button class="btn" data-w="${w.id}" data-a="${w.on ? 'off' : 'on'}">${w.on ? 'Pausar' : 'Reanudar'}</button><button class="btn ghost" data-w="${w.id}" data-a="rm" title="Dejar de vigilar">✕</button></div>`).join('') : '<p class="why">Aún no vigilas ninguna carpeta.</p>';
      bg.querySelector('#wLog').innerHTML = st.logs.length ? st.logs.slice(0, 60).map(l => `<li class="${l.kind}"><time>${new Date(l.t).toLocaleTimeString('es-CO')}</time> ${esc(l.msg)}</li>`).join('') : '<li class="why">Aquí aparece lo que va pasando.</li>';
      bg.querySelector('#wPause').textContent = st.paused ? 'Reanudar todo' : 'Pausar todo';
      bg.querySelector('#wRec').innerHTML = R.map((r, i) => `<option value="${i}">${esc(r.n)}${r.own ? ' (tuya)' : ''}</option>`).join('');
      bg.querySelectorAll('[data-w]').forEach(b => b.onclick = async () => { st = b.dataset.a === 'rm' ? await window.emil.watch.remove(b.dataset.w) : await window.emil.watch.set(b.dataset.w, { on: b.dataset.a === 'on' }); draw(bg); });
    };
    let dir = null;
    dialog.onOpen = bg => {
      dialog.onOpen = null; draw(bg);
      bg.querySelector('#wDir').onclick = async () => { const d = await window.emil.pickFolder('Carpeta para vigilar'); if (d) { dir = d; bg.querySelector('#wDirT').textContent = d; } };
      bg.querySelector('#wAdd').onclick = async () => { if (!dir) return toast('Elige la carpeta'); const r = recipes()[+bg.querySelector('#wRec').value]; st = await window.emil.watch.add({ dir, recipe: { n: r.n, dest: r.dest, opts: r.opts || {} }, existing: bg.querySelector('#wEx').checked, afterMove: bg.querySelector('#wMv').checked }); dir = null; bg.querySelector('#wDirT').textContent = 'ninguna'; draw(bg); };
      bg.querySelector('#wPause').onclick = async () => { st = await window.emil.watch.pause(!st.paused); draw(bg); };
      const off = window.emil.on('watch-log', async () => { if (!document.body.contains(bg)) return off(); st = await window.emil.watch.state(); draw(bg); });
    };
    await dialog({ title: 'Carpetas vigiladas', wide: true, html: `<p>Lo que caiga en una carpeta vigilada se transmuta solo con la receta que elijas, aunque cierres la ventana: Emil sigue en la bandeja, junto al reloj.</p>
      <div id="wList" class="wlist"></div>
      <div class="wadd"><h4>Vigilar otra carpeta</h4><div class="trow"><button class="btn" id="wDir">Elegir carpeta…</button><span class="why">Carpeta: <b id="wDirT">ninguna</b></span></div>
      <div class="trow"><label class="f"><span>Receta</span><select id="wRec"></select></label></div>
      <label class="tg"><input type="checkbox" id="wEx">Transmutar también lo que ya está en la carpeta</label><label class="tg"><input type="checkbox" id="wMv">Al terminar, mover el original a «Transmutados con Emil/originales»</label>
      <div class="trow"><button class="btn pri" id="wAdd">Vigilar esta carpeta</button><button class="btn ghost" id="wPause">Pausar todo</button></div></div>
      <h4>Registro</h4><ul id="wLog" class="wlog" aria-live="polite"></ul>`, buttons: [{ t: 'Cerrar', v: true, pri: 1 }] });
  }
  // botón en la barra
  const hb = document.getElementById('bHist'); if (hb) { const b = document.createElement('button'); b.className = 'ib txt'; b.id = 'bWatch'; b.title = 'Transmutar solo lo que cae en una carpeta'; b.innerHTML = '<svg class="i" viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="2.5"/></svg>Vigilar'; b.onclick = watchDialog; hb.parentNode.insertBefore(b, hb); }

  const st = document.createElement('style'); st.textContent = `.cutbox .cutbar:not(.sm){display:grid;grid-template-columns:1fr 1fr;gap:6px}.cutbox .cutbar:not(.sm) #cutInfo{grid-column:1/-1;grid-row:1;text-align:center;font:600 13px/1.3 var(--ui);color:var(--accTx,var(--acc))}.cutbox[data-mode=momento] .cutbar:not(.sm) .btn{grid-column:1/-1}.cutbox{display:grid;gap:8px;margin:0 0 12px;grid-column:1/-1}.cutbox video,.cutbox #vStill{width:100%;max-height:220px;background:#000;border-radius:8px;object-fit:contain;display:block;min-height:120px}.cutbox.small video{max-height:160px}.tl{position:relative;height:14px;border-radius:7px;background:var(--bg3);border:1px solid var(--line2);cursor:pointer}.tl .rng{position:absolute;top:0;bottom:0;background:color-mix(in srgb,var(--acc) 45%,transparent);border-radius:6px}.tl .ph{position:absolute;top:-3px;bottom:-3px;width:2px;background:var(--tx);border-radius:1px;transform:translateX(-1px)}.strip-h{display:flex;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--tx3);align-items:baseline}.strip-h b{color:var(--tx2);font-weight:600}.strip{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}.strip .fr{border:1px solid var(--line2);background:var(--bg3);border-radius:6px;padding:0;overflow:hidden;display:flex;flex-direction:column}.strip .fr img{width:100%;aspect-ratio:16/9;object-fit:cover;background:#000;display:block}.strip .fr small{font-size:10px;color:var(--tx3);padding:2px 0;text-align:center}.strip .fr:hover{border-color:var(--acc)}.cutbar{display:flex;gap:6px;align-items:center;justify-content:space-between}.cutbar.sm .btn{font-size:11px;padding:4px 8px}#cutInfo{font:600 13px Inter,sans-serif;color:var(--ginkgo,#d69a22)}
  .pickrow{display:flex;gap:6px}.pickrow input{flex:1;min-width:0}.tabbox h4{margin:10px 0 4px}.tabbox small{opacity:.65;font-weight:400}.tcols{display:flex;flex-wrap:wrap;gap:4px 12px;max-height:120px;overflow:auto}.trow{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:4px 0}.trow select,.trow input{height:30px}
  .tprev{max-height:220px;overflow:auto;border:1px solid var(--line,#444);border-radius:6px}.tprev table{border-collapse:collapse;font-size:11.5px;width:100%}.tprev th,.tprev td{padding:3px 6px;border-bottom:1px solid var(--line,#444);text-align:left;white-space:nowrap}.tprev th{position:sticky;top:0;background:var(--bg2,#222)}
  .wlist{display:grid;gap:6px;margin:8px 0}.wrow{display:flex;gap:8px;align-items:center;padding:8px;border:1px solid var(--line,#444);border-radius:8px}.wrow>div{flex:1;display:grid}.wrow small{opacity:.7}.wrow.off{opacity:.6}.wadd{border-top:1px solid var(--line,#444);margin-top:8px;padding-top:4px}
  .wlog{max-height:180px;overflow:auto;font-size:12px;padding-left:0;list-style:none}.wlog li{padding:2px 0}.wlog time{opacity:.6;margin-right:6px}.wlog .ok{color:#6fbf73}.wlog .error{color:#e5484d}.wlog .aviso{color:#d69a22}`;
  document.head.appendChild(st);
  window.EmilTools = { block, click, afterRun, watchDialog, apply, PEEK, changed, V };
})();
