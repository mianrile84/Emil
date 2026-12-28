'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Transmutador 1.4.1 · quitar el fondo, a mano y sin magia:
//   1) cuentagotas: tocas el color que quieres quitar (puedes tocar varios)
//   2) tolerancia y borde suave para afinar
//   3) pincel «Borrar» y «Restaurar» para corregir lo que se llevó o lo que dejó, como una máscara
// Sale un PNG con transparencia. La máscara viaja al motor como PNG en escala de grises.
(() => {
  const e = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const EDIT = new Map(); // por archivo: lo que se hizo en el editor (para volver a abrirlo igual)
  const WORK = 2400;      // lado mayor con el que se trabaja en el editor; el motor la escala al tamaño real
  const getJ = (v, d) => { try { return typeof v === 'string' ? JSON.parse(v || 'null') || d : v || d; } catch { return d; } };

  // ---------- bloque dentro de «Ajustes» ----------
  function block(t, c, g) {
    const masks = getJ(c.opts.masks, {}), colors = getJ(c.opts.colors, []);
    const rows = g.items.map(it => {
      const st = EDIT.get(it.path), has = !!masks[it.path];
      return `<div class="nbrow"><span class="nbth">${st && st.thumb ? `<img src="${st.thumb}" alt="">` : ''}</span><div><b title="${e(it.path)}">${e(it.name)}</b><small>${has ? '✓ fondo listo, con tus correcciones' : colors.length ? 'Se quitan los colores elegidos en toda la imagen' : 'Sin elegir todavía'}</small></div><button class="btn${has ? '' : ' pri'}" data-nbedit="${e(it.id)}">${has ? 'Retocar' : 'Abrir el editor'}</button></div>`;
    }).join('');
    setTimeout(() => wire(c, g), 0);
    return `<div class="nbbox"><span class="why" style="font-weight:600">Quitar el fondo</span>
      <p class="why">Con el cuentagotas tocas el color del fondo y Emil lo quita. Si se llevó algo de más o dejó restos, lo corriges con el pincel. Sale en PNG con transparencia.</p>
      ${colors.length ? `<div class="nbsw">${colors.map(k => `<i style="background:rgb(${k.join(',')})" title="rgb(${k.join(', ')})"></i>`).join('')}<span class="why">tolerancia ${+c.opts.tol || 18} · borde ${c.opts.feather != null ? c.opts.feather : 1}</span></div>` : ''}
      <div class="nblist">${rows}</div>
      ${g.items.length > 1 ? '<p class="why">Las que no abras en el editor usan los mismos colores, quitados en toda la imagen.</p>' : ''}</div>`;
  }
  function wire(c, g) {
    document.querySelectorAll('[data-nbedit]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const it = g.items.find(x => x.id === b.dataset.nbedit); if (it) open(it, c, g); });
  }

  // ---------- editor ----------
  async function open(it, c, g) {
    const prev = EDIT.get(it.path) || {};
    const ov = document.createElement('div'); ov.className = 'dbg nbed'; ov.innerHTML = `<div class="nbwin" role="dialog" aria-modal="true" aria-label="Quitar el fondo">
      <div class="rib"><img src="../img/emil_badge.png" alt="">Emil · quitar el fondo · ${e(it.name)}</div>
      <div class="nbmain">
        <div class="nbtools" role="toolbar" aria-label="Herramientas">
          <button data-tool="pick" class="on" title="Cuentagotas: toca el color que quieres quitar (I)"><svg class="i" viewBox="0 0 24 24"><path d="m14 4 6 6M17 7l-9.5 9.5L4 20l3.5-3.5L17 7zM12 6l6 6"/></svg><span>Cuentagotas</span></button>
          <button data-tool="erase" title="Pincel que borra (E)"><svg class="i" viewBox="0 0 24 24"><path d="M7 21h10M5 15l8-8 5 5-8 8H6z"/></svg><span>Borrar</span></button>
          <button data-tool="restore" title="Pincel que devuelve lo original (R)"><svg class="i" viewBox="0 0 24 24"><path d="M12 19c-3 0-6-2-6-6 0-5 6-10 6-10s6 5 6 10c0 4-3 6-6 6z"/></svg><span>Restaurar</span></button>
          <button data-tool="pan" title="Mover la vista (barra espaciadora)"><svg class="i" viewBox="0 0 24 24"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg><span>Mover</span></button>
          <hr><button data-act="undo" title="Deshacer (Ctrl+Z)"><svg class="i" viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg><span>Deshacer</span></button>
          <button data-act="fit" title="Ver completa (0)"><svg class="i" viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg><span>Ajustar</span></button>
        </div>
        <div class="nbstage" id="nbStage"><canvas id="nbCv"></canvas><div class="nbmsg" id="nbMsg">Preparando la imagen…</div><div class="nbcur" id="nbCur" hidden></div></div>
        <aside class="nbside">
          <h4>Colores que se quitan</h4><div class="nbcolors" id="nbColors"></div>
          <label class="f"><span>Tolerancia <b id="nbTolV"></b></span><input type="range" id="nbTol" min="1" max="70" step="1"></label>
          <label class="f"><span>Borde suave <b id="nbFeaV"></b></span><input type="range" id="nbFea" min="0" max="6" step="1"></label>
          <label class="tg"><input type="checkbox" id="nbConn">Solo lo que toca donde hice clic</label>
          <p class="why" id="nbConnHelp"></p>
          <h4>Pincel</h4>
          <label class="f"><span>Tamaño <b id="nbSizeV"></b></span><input type="range" id="nbSize" min="2" max="200" step="1"></label>
          <label class="f"><span>Dureza</span><div class="seg" id="nbHard"><button data-h="1">Dura</button><button data-h="0">Suave</button></div></label>
          <button class="btn ghost" data-act="clearbrush">Quitar las correcciones del pincel</button>
          <h4>Ver sobre</h4><div class="seg" id="nbView"><button data-v="cuadros">Cuadros</button><button data-v="negro">Negro</button><button data-v="blanco">Blanco</button><button data-v="mascara">Máscara</button></div>
          <p class="why">Rueda del mouse: acercar · barra espaciadora + arrastrar: mover · [ y ]: tamaño del pincel.</p>
        </aside>
      </div>
      <div class="ft"><span class="why" id="nbStat"></span><button class="btn" data-act="cancel">Cancelar</button><button class="btn pri" data-act="ok">Usar este fondo</button></div></div>`;
    document.body.appendChild(ov);
    const $o = s => ov.querySelector(s), cv = $o('#nbCv'), stage = $o('#nbStage'), ctx = cv.getContext('2d');
    const P = { tool: 'pick', picks: (prev.picks || []).map(x => Object.assign({}, x)), tol: prev.tol || +c.opts.tol || 18, fea: prev.fea != null ? prev.fea : (c.opts.feather != null ? +c.opts.feather : 1), conn: prev.conn != null ? prev.conn : true,
      size: prev.size || 30, hard: prev.hard != null ? prev.hard : true, view: prev.view || 'cuadros', zoom: 1, ox: 0, oy: 0, undo: [], W: 0, H: 0, src: null, auto: null, man: null, comp: null, compCtx: null, dirty: true, space: false };

    let raf = 0, tolT = 0;
    // imagen derecha, con transparencia, a un tamaño cómodo para pintar
    const url = await window.emil.imagePixels(it.path, WORK);
    if (!url || url.error) { $o('#nbMsg').textContent = 'No se pudo abrir esta imagen en el editor: ' + ((url && url.error) || ''); }
    else {
      const im = new Image(); im.src = url; await im.decode();
      P.W = im.naturalWidth; P.H = im.naturalHeight;
      const tmp = document.createElement('canvas'); tmp.width = P.W; tmp.height = P.H; const tc = tmp.getContext('2d'); tc.drawImage(im, 0, 0);
      P.src = tc.getImageData(0, 0, P.W, P.H).data; P.auto = new Uint8Array(P.W * P.H).fill(255); P.man = prev.man && prev.man.length === P.W * P.H ? prev.man.slice() : new Uint8Array(P.W * P.H);
      P.comp = document.createElement('canvas'); P.comp.width = P.W; P.comp.height = P.H; P.compCtx = P.comp.getContext('2d'); P.img = P.compCtx.createImageData(P.W, P.H);
      $o('#nbMsg').hidden = true; computeAuto(); fit(); }

    // ---------- cálculo: qué se quita ----------
    function dist(i, k) { const s = P.src, dr = s[i] - k[0], dg = s[i + 1] - k[1], db = s[i + 2] - k[2]; return Math.sqrt(dr * dr + dg * dg + db * db); }
    function computeAuto() {
      if (!P.src) return; const N = P.W * P.H, A = P.auto, cols = P.picks.map(p => p.c); A.fill(255);
      const thr = P.tol / 100 * 441.7, ramp = P.fea * 9;
      const alphaAt = j => { if (P.src[j * 4 + 3] === 0) return 0; let d = 1e9; for (const k of cols) { const x = dist(j * 4, k); if (x < d) d = x; } return d <= thr ? 0 : d < thr + ramp ? Math.round((d - thr) / ramp * 255) : 255; };
      if (cols.length) {
        if (!P.conn) for (let j = 0; j < N; j++) A[j] = Math.min(A[j], alphaAt(j));
        else { // relleno desde cada punto tocado: avanza por lo parecido y suaviza el borde
          const seen = new Uint8Array(N), st = new Int32Array(N); let sp = 0;
          for (const p of P.picks) { const j0 = p.y * P.W + p.x; if (j0 < 0 || j0 >= N || seen[j0]) continue; seen[j0] = 1; st[sp++] = j0;
            while (sp) { const j = st[--sp], a = alphaAt(j); if (a < A[j]) A[j] = a; if (a === 255) continue; if (a > 0) continue; // el borde no sigue propagando
              const x = j % P.W, y = (j - x) / P.W;
              if (x > 0 && !seen[j - 1]) { seen[j - 1] = 1; st[sp++] = j - 1; } if (x < P.W - 1 && !seen[j + 1]) { seen[j + 1] = 1; st[sp++] = j + 1; }
              if (y > 0 && !seen[j - P.W]) { seen[j - P.W] = 1; st[sp++] = j - P.W; } if (y < P.H - 1 && !seen[j + P.W]) { seen[j + P.W] = 1; st[sp++] = j + P.W; } } }
        }
      }
      // lo que ya era transparente en el original sigue transparente
      for (let j = 0; j < N; j++) { const a0 = P.src[j * 4 + 3]; if (a0 < A[j]) A[j] = a0; }
      P.dirty = true; draw(); stat();
    }
    function finalA(j) { return P.man[j] === 1 ? 0 : P.man[j] === 2 ? P.src[j * 4 + 3] : P.auto[j]; }
    function rebuild() {
      const d = P.img.data, s = P.src, N = P.W * P.H, mask = P.view === 'mascara';
      for (let j = 0, i = 0; j < N; j++, i += 4) { const a = finalA(j); if (mask) { d[i] = d[i + 1] = d[i + 2] = a; d[i + 3] = 255; } else { d[i] = s[i]; d[i + 1] = s[i + 1]; d[i + 2] = s[i + 2]; d[i + 3] = a; } }
      P.compCtx.putImageData(P.img, 0, 0); P.dirty = false;
    }
    function draw() { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); }
    function paint() {
      const r = stage.getBoundingClientRect(), dpr = window.devicePixelRatio || 1; cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, r.width, r.height); if (!P.src) return; if (P.dirty) rebuild();
      const x = P.ox, y = P.oy, w = P.W * P.zoom, h = P.H * P.zoom;
      if (P.view === 'cuadros') { const sz = 10; ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = '#eee'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#c4c4c4'; for (let yy = Math.floor(y / sz) * sz; yy < y + h; yy += sz) for (let xx = Math.floor(x / sz) * sz + ((yy / sz) % 2 ? sz : 0); xx < x + w; xx += sz * 2) ctx.fillRect(xx, yy, sz, sz); ctx.restore(); }
      else if (P.view !== 'mascara') { ctx.fillStyle = P.view === 'negro' ? '#000' : '#fff'; ctx.fillRect(x, y, w, h); }
      ctx.imageSmoothingEnabled = P.zoom < 2; ctx.drawImage(P.comp, x, y, w, h);
    }
    function fit() { const r = stage.getBoundingClientRect(); if (!P.W || !r.width) return; P.zoom = Math.min((r.width - 24) / P.W, (r.height - 24) / P.H); P.ox = (r.width - P.W * P.zoom) / 2; P.oy = (r.height - P.H * P.zoom) / 2; draw(); cursor(); }
    function stat() { const N = P.W * P.H; let off = 0; for (let j = 0; j < N; j++) if (finalA(j) < 128) off++; $o('#nbStat').textContent = P.W ? `${Math.round(off / N * 100)} % transparente · ${P.picks.length} ${P.picks.length === 1 ? 'color elegido' : 'colores elegidos'}` : ''; }
    function snap() { P.undo.push({ picks: P.picks.map(x => Object.assign({}, x)), man: P.man.slice() }); if (P.undo.length > 25) P.undo.shift(); }
    function undo() { const u = P.undo.pop(); if (!u) return; P.picks = u.picks; P.man = u.man; side(); computeAuto(); }

    // ---------- panel ----------
    function side() {
      $o('#nbColors').innerHTML = P.picks.length ? P.picks.map((p, i) => `<span class="nbc"><i style="background:rgb(${p.c.join(',')})"></i><small>rgb ${p.c.join(' ')}</small><button data-rmpick="${i}" title="Quitar este color" aria-label="Quitar este color">×</button></span>`).join('') : '<p class="why">Toca con el cuentagotas el color del fondo.</p>';
      $o('#nbTol').value = P.tol; $o('#nbTolV').textContent = P.tol; $o('#nbFea').value = P.fea; $o('#nbFeaV').textContent = P.fea; $o('#nbConn').checked = P.conn; $o('#nbSize').value = P.size; $o('#nbSizeV').textContent = P.size + ' px';
      $o('#nbConnHelp').textContent = P.conn ? 'Quita el color solo en la zona conectada al punto que tocaste (no toca el mismo color dentro del objeto).' : 'Quita ese color en toda la imagen, aunque esté dentro del objeto.';
      ov.querySelectorAll('#nbHard button').forEach(b => b.classList.toggle('on', (b.dataset.h === '1') === P.hard));
      ov.querySelectorAll('#nbView button').forEach(b => b.classList.toggle('on', b.dataset.v === P.view));
      ov.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === P.tool));
    }
    side(); stat();
    $o('#nbTol').oninput = ev => { P.tol = +ev.target.value; $o('#nbTolV').textContent = P.tol; clearTimeout(tolT); tolT = setTimeout(computeAuto, 60); };
    $o('#nbFea').oninput = ev => { P.fea = +ev.target.value; $o('#nbFeaV').textContent = P.fea; clearTimeout(tolT); tolT = setTimeout(computeAuto, 60); };
    $o('#nbConn').onchange = ev => { snap(); P.conn = ev.target.checked; side(); computeAuto(); };
    $o('#nbSize').oninput = ev => { P.size = +ev.target.value; $o('#nbSizeV').textContent = P.size + ' px'; cursor(); };
    ov.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.tool) { P.tool = b.dataset.tool; side(); cursor(); }
      if (b.dataset.h != null) { P.hard = b.dataset.h === '1'; side(); }
      if (b.dataset.v) { P.view = b.dataset.v; P.dirty = true; side(); draw(); }
      if (b.dataset.rmpick != null) { snap(); P.picks.splice(+b.dataset.rmpick, 1); side(); computeAuto(); }
      const a = b.dataset.act;
      if (a === 'undo') undo(); if (a === 'fit') fit();
      if (a === 'clearbrush') { snap(); P.man.fill(0); P.dirty = true; draw(); stat(); }
      if (a === 'cancel') close();
      if (a === 'ok') accept();
    });

    // ---------- lienzo: cuentagotas, pincel, mover, acercar ----------
    const toImg = ev => { const r = stage.getBoundingClientRect(); return { x: (ev.clientX - r.left - P.ox) / P.zoom, y: (ev.clientY - r.top - P.oy) / P.zoom, sx: ev.clientX - r.left, sy: ev.clientY - r.top }; };
    function cursor(ev) {
      const cu = $o('#nbCur'); const brush = P.tool === 'erase' || P.tool === 'restore';
      stage.style.cursor = P.space || P.tool === 'pan' ? 'grab' : P.tool === 'pick' ? 'crosshair' : 'none';
      if (!brush || !ev) { if (!brush) cu.hidden = true; return; } const p = toImg(ev);
      cu.hidden = false; Object.assign(cu.style, { left: p.sx + 'px', top: p.sy + 'px', width: P.size + 'px', height: P.size + 'px' }); cu.classList.toggle('r', P.tool === 'restore');
    }
    function stamp(x, y) { // círculo en la máscara manual
      const rad = P.size / 2 / P.zoom, v = P.tool === 'erase' ? 1 : 2, r2 = rad * rad, inner = P.hard ? r2 : (rad * 0.6) ** 2;
      const x0 = Math.max(0, Math.floor(x - rad)), x1 = Math.min(P.W - 1, Math.ceil(x + rad)), y0 = Math.max(0, Math.floor(y - rad)), y1 = Math.min(P.H - 1, Math.ceil(y + rad));
      for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { const d = (xx - x) ** 2 + (yy - y) ** 2; if (d > r2) continue; if (d > inner && ((xx * 7 + yy * 13) % 3)) continue; P.man[yy * P.W + xx] = v; }
    }
    stage.addEventListener('wheel', ev => { ev.preventDefault(); if (!P.W) return; const p = toImg(ev), z = Math.max(0.05, Math.min(16, P.zoom * (ev.deltaY < 0 ? 1.15 : 1 / 1.15))); P.ox = p.sx - p.x * z; P.oy = p.sy - p.y * z; P.zoom = z; draw(); cursor(ev); }, { passive: false });
    stage.addEventListener('pointermove', ev => cursor(ev));
    stage.addEventListener('pointerleave', () => { $o('#nbCur').hidden = true; });
    stage.addEventListener('pointerdown', ev => {
      if (!P.src) return; ev.preventDefault(); const p0 = toImg(ev);
      if (P.space || P.tool === 'pan' || ev.button === 1) {
        const ox = P.ox, oy = P.oy; const mv = m => { P.ox = ox + (m.clientX - ev.clientX); P.oy = oy + (m.clientY - ev.clientY); draw(); };
        const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); }; window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); return;
      }
      if (P.tool === 'pick') {
        const x = Math.round(p0.x), y = Math.round(p0.y); if (x < 0 || y < 0 || x >= P.W || y >= P.H) return;
        let r = 0, g2 = 0, b = 0, n = 0; for (let yy = Math.max(0, y - 1); yy <= Math.min(P.H - 1, y + 1); yy++) for (let xx = Math.max(0, x - 1); xx <= Math.min(P.W - 1, x + 1); xx++) { const i = (yy * P.W + xx) * 4; r += P.src[i]; g2 += P.src[i + 1]; b += P.src[i + 2]; n++; }
        snap(); P.picks.push({ x, y, c: [Math.round(r / n), Math.round(g2 / n), Math.round(b / n)] }); side(); computeAuto(); return;
      }
      snap(); let last = p0; stamp(p0.x, p0.y); P.dirty = true; draw();
      const mv = m => { const p = toImg(m), steps = Math.max(1, Math.ceil(Math.hypot(p.x - last.x, p.y - last.y) / Math.max(1, P.size / 4 / P.zoom))); for (let k = 1; k <= steps; k++) stamp(last.x + (p.x - last.x) * k / steps, last.y + (p.y - last.y) * k / steps); last = p; P.dirty = true; draw(); cursor(m); };
      const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); stat(); };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
    });
    const key = ev => {
      if (!document.body.contains(ov)) return; if (/INPUT|SELECT/.test(ev.target.tagName) && ev.key !== 'Escape') return;
      if (ev.type === 'keyup') { if (ev.key === ' ') { P.space = false; cursor(); } return; }
      const k = ev.key.toLowerCase(); ev.stopPropagation();
      if (ev.key === 'Escape') { ev.preventDefault(); close(); }
      else if (ev.key === ' ') { ev.preventDefault(); P.space = true; cursor(); }
      else if ((ev.ctrlKey || ev.metaKey) && k === 'z') { ev.preventDefault(); undo(); }
      else if (k === 'i') { P.tool = 'pick'; side(); cursor(); } else if (k === 'e') { P.tool = 'erase'; side(); cursor(); } else if (k === 'r') { P.tool = 'restore'; side(); cursor(); }
      else if (k === '0') fit(); else if (k === '[') { P.size = Math.max(2, P.size - 4); side(); } else if (k === ']') { P.size = Math.min(200, P.size + 4); side(); }
    };
    window.addEventListener('keydown', key, true); window.addEventListener('keyup', key, true);
    const onRes = () => draw(); window.addEventListener('resize', onRes);
    function close() { window.removeEventListener('keydown', key, true); window.removeEventListener('keyup', key, true); window.removeEventListener('resize', onRes); ov.remove(); }

    // ---------- usar: máscara al motor + miniatura para la lista ----------
    function accept() {
      if (!P.src) return close();
      if (!P.picks.length && !P.man.some(v => v)) { toast('Toca con el cuentagotas el color que quieres quitar, o borra con el pincel.'); return; }
      const m = document.createElement('canvas'); m.width = P.W; m.height = P.H; const mc = m.getContext('2d'), md = mc.createImageData(P.W, P.H);
      for (let j = 0, i = 0; j < P.W * P.H; j++, i += 4) { const a = finalA(j); md.data[i] = md.data[i + 1] = md.data[i + 2] = a; md.data[i + 3] = 255; }
      mc.putImageData(md, 0, 0);
      const masks = getJ(c.opts.masks, {}); masks[it.path] = m.toDataURL('image/png'); c.opts.masks = JSON.stringify(masks);
      // los colores (de todas las imágenes) sirven para las que no se abran en el editor
      const cols = getJ(c.opts.colors, []); for (const p of P.picks) if (!cols.some(k => k.join() === p.c.join())) cols.push(p.c);
      c.opts.colors = JSON.stringify(cols); c.opts.tol = P.tol; c.opts.feather = P.fea;
      const th = document.createElement('canvas'), s = 72 / Math.max(P.W, P.H); th.width = Math.max(1, Math.round(P.W * s)); th.height = Math.max(1, Math.round(P.H * s)); th.getContext('2d').drawImage(P.comp, 0, 0, th.width, th.height);
      if (P.view === 'mascara') { P.view = 'cuadros'; rebuild(); th.getContext('2d').clearRect(0, 0, th.width, th.height); th.getContext('2d').drawImage(P.comp, 0, 0, th.width, th.height); }
      EDIT.set(it.path, { picks: P.picks, man: P.man, tol: P.tol, fea: P.fea, conn: P.conn, size: P.size, hard: P.hard, view: P.view, thumb: th.toDataURL('image/png') });
      close(); if (window.touched) touched(g); if (typeof renderSide === 'function') renderSide(); toast('Fondo listo: al transmutar sale en PNG con transparencia.');
    }
  }
  window.EmilFondo = { block, open, EDIT };
})();
