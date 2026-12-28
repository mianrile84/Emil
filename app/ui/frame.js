'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Transmutador 1.4 · encuadre de imágenes, dentro de los ajustes:
//   En bruto      → la transformación tal cual, sin tocar la imagen
//   Recortar      → un rectángulo sobre la vista previa (libre o con proporción fija)
//   Reencuadrar   → otra proporción con la imagen completa adentro y un relleno alrededor
// El rectángulo se guarda en fracciones (0 a 1) para que sirva igual en todo el lote.
(() => {
  const fileURL = p => 'file:///' + encodeURI(String(p).replace(/\\/g, '/').replace(/^\/+/, '')).replace(/#/g, '%23').replace(/\?/g, '%3F');
  const e = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const RATIOS = [['libre', 'Libre'], ['1:1', '1:1'], ['4:5', '4:5'], ['3:4', '3:4'], ['2:3', '2:3'], ['9:16', '9:16'], ['16:9', '16:9'], ['3:2', '3:2'], ['4:3', '4:3'], ['21:9', '21:9']];
  const FILLS = [['transparente', 'Transparente'], ['blanco', 'Blanco'], ['negro', 'Negro'], ['desenfoque', 'Desenfocado'], ['color', 'Color']];
  const ratioOf = r => /^\d+(\.\d+)?:\d+(\.\d+)?$/.test(r || '') ? +r.split(':')[0] / +r.split(':')[1] : 0;
  const ALPHA = new Set(['img-png', 'img-webp', 'img-avif', 'img-tiff', 'img-gif', 'img-tga', 'img-jxl', 'img-qoi']);
  const F = { path: '', src: '', nw: 0, nh: 0, tried: false };
  const getCrop = c => { try { return JSON.parse(c.opts.crop || 'null'); } catch { return null; } };

  function block(t, c, g, f) {
    const fr = c.opts.frame || '';
    if (F.path !== f.path) { F.path = f.path; F.src = fileURL(f.path); F.nw = F.nh = 0; F.tried = false; }
    setTimeout(() => wire(t, c, g, f), 0);
    let h = `<div class="frbox"><span class="why" style="font-weight:600">Encuadre</span>
      <div class="seg" id="frMode" role="group" aria-label="Encuadre">${[['', 'En bruto'], ['recortar', 'Recortar'], ['reencuadrar', 'Reencuadrar']].map(([v, l]) => `<button data-fr="${v}" class="${fr === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    if (!fr) h += `<p class="why">La imagen se transforma tal cual, completa. Elige «Recortar» para quitar bordes o «Reencuadrar» para llevarla a otra proporción sin cortarla.</p>`;
    if (fr === 'recortar') {
      const r = c.opts.ratio || 'libre';
      h += `<div class="ratios" id="frRatios">${RATIOS.map(([v, l]) => `<button data-ratio="${v}" class="${r === v ? 'on' : ''}">${l}</button>`).join('')}</div>
        <div class="frstage" id="frStage"><img id="frImg" src="${F.src}" alt="Vista previa para recortar"><div class="frcrop" id="frCrop" hidden>${['nw', 'ne', 'sw', 'se'].concat(r === 'libre' ? ['n', 's', 'w', 'e'] : []).map(k => `<i data-h="${k}"></i>`).join('')}</div></div>
        <div class="frinfo" id="frInfo"></div>
        <div class="cutbar sm"><button class="btn ghost" id="frAll">Toda la imagen</button><button class="btn ghost" id="frCenter">Centrar</button></div>
        <p class="why">Arrastra el recuadro para moverlo y las esquinas para cambiar su tamaño.${g.items.length > 1 ? ` Se aplica a las ${g.items.length} imágenes en la misma zona${r !== 'libre' ? ', siempre con la proporción ' + r : ''}.` : ''}</p>`;
    }
    if (fr === 'reencuadrar') {
      const r = c.opts.ratio && c.opts.ratio !== 'libre' ? c.opts.ratio : '1:1', fill = c.opts.fill || 'transparente', R = ratioOf(r) || 1;
      h += `<div class="ratios" id="frRatios">${RATIOS.slice(1).map(([v, l]) => `<button data-ratio="${v}" class="${r === v ? 'on' : ''}">${l}</button>`).join('')}</div>
        <span class="why" style="font-weight:600">Relleno alrededor</span>
        <div class="ratios" id="frFills">${FILLS.map(([v, l]) => `<button data-fill="${v}" class="${fill === v ? 'on' : ''}">${l}</button>`).join('')}${fill === 'color' ? `<input type="color" id="frColor" value="${e(c.opts.fillColor || '#ffffff')}" aria-label="Color del relleno" style="height:26px;width:40px;padding:0;border:0;background:none">` : ''}</div>
        <div class="frpad ${fill}" id="frPad" style="width:min(100%,${Math.round(260 * R)}px);aspect-ratio:${R};${fill === 'blanco' ? 'background:#fff' : fill === 'negro' ? 'background:#000' : fill === 'color' ? 'background:' + e(c.opts.fillColor || '#ffffff') : ''}">${fill === 'desenfoque' ? `<img class="bgb" src="${F.src}" alt="">` : ''}<img class="fg" id="frImg" src="${F.src}" alt="Vista previa del reencuadre"></div>
        <div class="frinfo" id="frInfo"></div>
        <p class="why">La imagen queda completa, centrada en la proporción ${r}.${fill === 'transparente' && !ALPHA.has(c.dest) ? ' Este formato no guarda transparencia: el relleno sale con el «Fondo donde hay transparencia».' : ''}</p>`;
    }
    return h + '</div>';
  }

  function setOpt(c, g, k, v) { if (v == null || v === '') delete c.opts[k]; else c.opts[k] = v; if (window.touched) touched(g); }
  function rerender() { if (typeof renderSide === 'function') renderSide(); }

  function wire(t, c, g, f) {
    const box = document.querySelector('.frbox'); if (!box) return;
    box.querySelectorAll('[data-fr]').forEach(b => b.onclick = ev => {
      ev.stopPropagation(); const v = b.dataset.fr; setOpt(c, g, 'frame', v);
      if (v === 'reencuadrar' && (!c.opts.ratio || c.opts.ratio === 'libre')) c.opts.ratio = '1:1';
      if (v === 'recortar' && !getCrop(c)) delete c.opts.crop;
      rerender();
    });
    box.querySelectorAll('[data-ratio]').forEach(b => b.onclick = ev => { ev.stopPropagation(); c.opts.ratio = b.dataset.ratio; if (c.opts.frame === 'recortar') resetCrop(c, true); setOpt(c, g, 'ratio', c.opts.ratio); rerender(); });
    box.querySelectorAll('[data-fill]').forEach(b => b.onclick = ev => { ev.stopPropagation(); setOpt(c, g, 'fill', b.dataset.fill); rerender(); });
    const col = box.querySelector('#frColor'); if (col) col.oninput = ev => { ev.stopPropagation(); c.opts.fillColor = col.value; const p = box.querySelector('#frPad'); if (p) p.style.background = col.value; }, col.onchange = ev => { ev.stopPropagation(); setOpt(c, g, 'fillColor', col.value); };
    const img = box.querySelector('#frImg'); if (!img) return;
    const ready = () => {
      F.nw = img.naturalWidth; F.nh = img.naturalHeight;
      box.querySelectorAll('img.bgb').forEach(x => { if (x.src !== img.src) x.src = img.src; });
      if (c.opts.frame === 'recortar') { if (!getCrop(c)) resetCrop(c, false); paintCrop(c); dragCrop(c, g); }
      info(c);
    };
    img.onerror = async () => { // formatos que la ventana no muestra (HEIC, TIFF, PSD…): una vista armada por el motor
      if (F.tried) { const s = box.querySelector('#frInfo'); if (s) s.textContent = 'No se puede mostrar esta imagen aquí: el encuadre se aplica igual, centrado.'; return; }
      F.tried = true; const u = await window.emil.videoFrame(f.path, 0, 640); if (typeof u === 'string') { F.src = u; img.src = u; box.querySelectorAll('img.bgb').forEach(x => x.src = u); } else img.onerror();
    };
    if (img.complete && img.naturalWidth) ready(); else img.onload = ready;
    const all = box.querySelector('#frAll'); if (all) all.onclick = ev => { ev.stopPropagation(); resetCrop(c, true, 1); paintCrop(c); info(c); if (window.touched) touched(g); };
    const cen = box.querySelector('#frCenter'); if (cen) cen.onclick = ev => { ev.stopPropagation(); const k = getCrop(c); if (k) { k.x = (1 - k.w) / 2; k.y = (1 - k.h) / 2; c.opts.crop = JSON.stringify(round(k)); paintCrop(c); info(c); if (window.touched) touched(g); } };
  }

  // rectángulo inicial: con proporción, el más grande que cabe (un poco adentro); libre, con un margen
  function resetCrop(c, force, scale) {
    if (!force && getCrop(c)) return; const A = F.nw && F.nh ? F.nw / F.nh : 1, R = ratioOf(c.opts.ratio), s = scale || 0.9;
    let w, h; if (R) { if (A > R) { h = 1; w = R / A; } else { w = 1; h = A / R; } w *= s; h *= s; } else { w = s; h = s; }
    c.opts.crop = JSON.stringify(round({ x: (1 - w) / 2, y: (1 - h) / 2, w, h, z: s }));
  }
  // se guarda también la medida de la imagen vista: así el motor corta exactamente lo marcado (1.4.1)
  const round = k => Object.assign(Object.fromEntries(Object.entries(k).filter(([a]) => 'xywhz'.includes(a)).map(([a, v]) => [a, +(+v).toFixed(5)])), F.nw ? { nw: F.nw, nh: F.nh } : {});
  function paintCrop(c) {
    const el = document.getElementById('frCrop'), k = getCrop(c); if (!el || !k) return;
    el.hidden = false; Object.assign(el.style, { left: k.x * 100 + '%', top: k.y * 100 + '%', width: k.w * 100 + '%', height: k.h * 100 + '%' });
  }
  // qué se agarró: esquinas y bordes con un margen cómodo de 12 px; el resto del recuadro lo mueve
  function hit(ev, el, edges) {
    const b = el.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top, M = 12;
    const l = x < M, r = x > b.width - M, t = y < M, bo = y > b.height - M;
    if ((t || bo) && (l || r)) return (t ? 'n' : 's') + (l ? 'w' : 'e');
    if (edges) { if (l) return 'w'; if (r) return 'e'; if (t) return 'n'; if (bo) return 's'; }
    return 'm';
  }
  function dragCrop(c, g) {
    const st = document.getElementById('frStage'), el = document.getElementById('frCrop'); if (!st || !el) return;
    el.onpointerdown = ev => {
      ev.preventDefault(); ev.stopPropagation(); const r = st.getBoundingClientRect(), W = r.width, H = r.height, k0 = getCrop(c); if (!k0 || !W) return;
      const hnd = hit(ev, el, !ratioOf(c.opts.ratio)); const R = ratioOf(c.opts.ratio), Rd = R ? R * (F.nh / F.nw) * (W / H) : 0; // proporción en la pantalla
      const b0 = { x: k0.x * W, y: k0.y * H, w: k0.w * W, h: k0.h * H }, px0 = ev.clientX, py0 = ev.clientY, MIN = 16;
      const mv = m => {
        const dx = m.clientX - px0, dy = m.clientY - py0; let b = Object.assign({}, b0);
        if (hnd === 'm') { b.x = Math.max(0, Math.min(W - b.w, b0.x + dx)); b.y = Math.max(0, Math.min(H - b.h, b0.y + dy)); }
        else if (hnd.length === 2) { // esquina: el punto opuesto queda quieto
          const sx = hnd[1] === 'e' ? 1 : -1, sy = hnd[0] === 's' ? 1 : -1, ax = sx > 0 ? b0.x : b0.x + b0.w, ay = sy > 0 ? b0.y : b0.y + b0.h;
          const px = Math.max(0, Math.min(W, (sx > 0 ? b0.x + b0.w : b0.x) + dx)), py = Math.max(0, Math.min(H, (sy > 0 ? b0.y + b0.h : b0.y) + dy));
          let w = Math.max(MIN, (px - ax) * sx), h = Math.max(MIN, (py - ay) * sy);
          const mw = sx > 0 ? W - ax : ax, mh = sy > 0 ? H - ay : ay;
          if (Rd) { w = Math.max(w, h * Rd); h = w / Rd; if (w > mw) { w = mw; h = w / Rd; } if (h > mh) { h = mh; w = h * Rd; } } else { w = Math.min(w, mw); h = Math.min(h, mh); }
          b = { x: sx > 0 ? ax : ax - w, y: sy > 0 ? ay : ay - h, w, h };
        } else { // borde (solo en libre)
          if (hnd === 'e') b.w = Math.max(MIN, Math.min(W - b0.x, b0.w + dx));
          if (hnd === 'w') { const x = Math.max(0, Math.min(b0.x + b0.w - MIN, b0.x + dx)); b.w = b0.x + b0.w - x; b.x = x; }
          if (hnd === 's') b.h = Math.max(MIN, Math.min(H - b0.y, b0.h + dy));
          if (hnd === 'n') { const y = Math.max(0, Math.min(b0.y + b0.h - MIN, b0.y + dy)); b.h = b0.y + b0.h - y; b.y = y; }
        }
        const k = { x: b.x / W, y: b.y / H, w: b.w / W, h: b.h / H };
        if (R) { const A = F.nw / F.nh, mw = A > R ? R / A : 1; k.z = Math.min(1, k.w / mw); }
        c.opts.crop = JSON.stringify(round(k)); paintCrop(c); info(c);
      };
      // se escucha en toda la ventana: soltar fuera del recuadro también termina el arrastre
      const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); if (window.touched) touched(g); };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    };
  }
  // cuánto va a medir lo que sale (antes de «Tamaño»)
  function info(c) {
    const s = document.getElementById('frInfo'); if (!s || !F.nw) return;
    if (c.opts.frame === 'recortar') { const k = getCrop(c); if (k) s.textContent = `Sale de ${Math.round(k.w * F.nw)} × ${Math.round(k.h * F.nh)} px (la original mide ${F.nw} × ${F.nh})`; }
    if (c.opts.frame === 'reencuadrar') { const R = ratioOf(c.opts.ratio) || 1; let W = Math.max(F.nw, Math.round(F.nh * R)), H = Math.max(F.nh, Math.round(F.nw / R)); if (Math.abs(W / H - R) > 0.002) { if (W / H > R) H = Math.round(W / R); else W = Math.round(H * R); } s.textContent = `Sale de ${W} × ${H} px (la original mide ${F.nw} × ${F.nh})`; }
  }
  window.EmilFrame = { block, F };
})();
