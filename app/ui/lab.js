'use strict';
// ᓚᘏᗢ huella de MIGUEL CODE · Emil · Miguel Ángel Rincón León · @mianrile · the empire
// Transmutador 1.4 · el laboratorio: mientras transmuta, Emil trabaja en su caldero.
// Escucha los mismos avisos que la lista ('job'); no cambia cómo se convierte nada.
(() => {
  const PHRASES = ['Calentando el caldero…', 'Mezclando las esencias…', 'Leyendo el grimorio de formatos…', 'Destilando los píxeles…', 'Afinando la fórmula…', 'Vertiendo el elixir…', 'Moliendo en el mortero…', 'Sellando el frasco…'];
  const L = { el: null, run: null, hidden: false, t: 0, ph: 0, showT: 0, phT: 0, endT: 0 };
  const e = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // círculo de transmutación: anillos, triángulos y glifos que giran detrás del boticario
  const glyphs = '☉☽☿♀♂♃♄🜁🜂🜃🜄🜍🜔'.match(/./gu);
  const ring = `<svg class="lab-circle" viewBox="0 0 400 400" aria-hidden="true"><g fill="none" stroke="currentColor">
    <circle cx="200" cy="200" r="190" stroke-width="1.5"/><circle cx="200" cy="200" r="172" stroke-width=".8" stroke-dasharray="2 6"/>
    <circle cx="200" cy="200" r="120" stroke-width="1.2"/><circle cx="200" cy="200" r="60" stroke-width="1"/>
    <path d="M200 30 347 285H53Z" stroke-width="1.2"/><path d="M200 370 53 115h294Z" stroke-width="1.2"/>
    <rect x="115" y="115" width="170" height="170" stroke-width=".8" transform="rotate(45 200 200)"/></g>
    <g fill="currentColor" font-size="18" text-anchor="middle" font-family="Segoe UI Symbol,serif">${glyphs.map((g, i) => { const a = i / glyphs.length * Math.PI * 2; return `<text x="${(200 + Math.cos(a) * 181).toFixed(1)}" y="${(206 + Math.sin(a) * 181).toFixed(1)}">${g}</text>`; }).join('')}</g></svg>`;

  function build() {
    const el = document.createElement('div'); el.id = 'lab'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Emil está transmutando');
    const bubbles = Array.from({ length: 9 }, (_, i) => `<i class="bub" style="--x:${(i * 37) % 100}%;--d:${1.6 + (i % 4) * .45}s;--w:${5 + (i % 3) * 3}px;animation-delay:${(i * .31).toFixed(2)}s"></i>`).join('');
    const sparks = Array.from({ length: 14 }, (_, i) => `<i class="spk" style="--x:${(i * 53) % 100}%;--y:${(i * 29) % 100}%;animation-delay:${(i * .43).toFixed(2)}s"></i>`).join('');
    // 1.4.1 · fondo mágico: bruma que se mueve, chispas que suben, glifos que flotan, rayos de luz y un segundo círculo
    const runes = '☉☽☿♀♂♃♄🜁🜂🜃🜄🜍🜔🜚🜛△▽✦✧'.match(/./gu);
    const embers = Array.from({ length: 46 }, (_, i) => `<i class="emb" style="--x:${(i * 61) % 100}%;--s:${2 + (i % 4)}px;--d:${7 + (i * 7) % 11}s;--dx:${((i % 7) - 3) * 14}px;--c:${['#f0bf5a', '#b6d65a', '#e9a9b2', '#c9a0ff'][i % 4]};animation-delay:-${((i * 1.7) % 12).toFixed(1)}s"></i>`).join('');
    const glyphs2 = Array.from({ length: 16 }, (_, i) => `<b class="rune" style="--x:${(i * 37 + 5) % 100}%;--d:${12 + (i * 5) % 10}s;--r:${(i % 2 ? 1 : -1) * (90 + i * 20)}deg;animation-delay:-${((i * 2.3) % 18).toFixed(1)}s">${runes[i % runes.length]}</b>`).join('');
    const bg = `<div class="lab-bg" aria-hidden="true"><div class="mist m1"></div><div class="mist m2"></div><div class="mist m3"></div><div class="rays"></div><div class="embers">${embers}</div><div class="runes">${glyphs2}</div></div>`;
    el.innerHTML = bg + `<div class="lab-in">
      <div class="lab-art">${ring}${ring.replace('lab-circle', 'lab-circle c2')}<div class="orbit"><i></i><i></i><i></i></div><img src="../img/emil_lab.webp" alt="Emil, el boticario, vierte un elixir en su caldero">
        <span class="glow lantern"></span><span class="glow flame"></span><span class="glow pot"></span><span class="glow still"></span><span class="drip"></span>
        <div class="bubbles">${bubbles}</div><div class="sparks">${sparks}</div></div>
      <div class="lab-txt">
        <div class="lab-k">El laboratorio de Emil</div>
        <h2>Transmutando<span class="dots"><b>.</b><b>.</b><b>.</b></span></h2>
        <p class="lab-ph" id="labPh" aria-live="polite">${PHRASES[0]}</p>
        <div class="lab-now" id="labNow"></div>
        <div class="lab-bar"><i id="labBar"></i></div>
        <div class="lab-n"><span id="labN"></span><span id="labPc"></span></div>
        <div class="lab-btns"><button class="btn" id="labHide">Ver la lista mientras tanto</button><button class="btn ghost" id="labStop">Detener</button></div>
      </div></div>`;
    document.getElementById('app').appendChild(el);
    el.querySelector('#labHide').onclick = () => hide(true);
    el.querySelector('#labStop').onclick = () => { const b = document.getElementById('bCancel'); if (b && !b.hidden) b.click(); };
    return el;
  }
  function show() {
    if (!L.el) L.el = build();
    clearTimeout(L.endT); L.el.classList.remove('fin', 'out'); L.el.hidden = false; L.hidden = false;
    requestAnimationFrame(() => L.el && L.el.classList.add('on'));
    clearInterval(L.phT); L.ph = 0; L.el.querySelector('#labPh').textContent = PHRASES[0];
    L.phT = setInterval(() => { const p = L.el.querySelector('#labPh'); if (!p) return; L.ph = (L.ph + 1) % PHRASES.length; p.classList.add('sw'); setTimeout(() => { p.textContent = PHRASES[L.ph]; p.classList.remove('sw'); }, 220); }, 2600);
    paint();
  }
  function hide(byUser) {
    if (!L.el) return; if (byUser) L.dismissed = L.run;
    clearInterval(L.phT); L.el.classList.add('out'); L.el.classList.remove('on');
    setTimeout(() => { if (L.el && L.el.classList.contains('out')) L.el.hidden = true; }, 380); L.hidden = true;
  }
  // lee el estado que ya lleva la lista (S) para no contar dos veces
  function paint() {
    if (!L.el || L.el.hidden || typeof S === 'undefined') return;
    const act = S.items.filter(i => i.state === 'conv'), tot = S.total || 0, done = S.doneN || 0;
    const p = tot ? (done + act.reduce((a, i) => a + (i.p || 0), 0)) / tot : 0;
    L.el.querySelector('#labBar').style.width = Math.round(p * 100) + '%';
    L.el.querySelector('#labPc').textContent = Math.round(p * 100) + '%';
    L.el.querySelector('#labN').textContent = tot ? `${Math.min(done + (act.length ? 1 : 0), tot)} de ${tot}` : '';
    const it = act[0];
    let lab = ''; if (it && it.jobs) { const j = Object.values(it.jobs).find(x => x.state === 'conv'); lab = j ? j.label : ''; } else if (it && typeof groups === 'function') { const g = groups().find(x => x.items.includes(it)); if (g) { const c = choiceFor(g); lab = labelOf(g, c.dest); } }
    L.el.querySelector('#labNow').innerHTML = it ? `<b>${e(it.name)}</b>${lab ? ` <span>→ ${e(lab)}</span>` : ''}${act.length > 1 ? ` <small>y ${act.length - 1} más al mismo tiempo</small>` : ''}` : '';
  }
  function finish() {
    clearTimeout(L.showT); if (!L.el || L.el.hidden || L.hidden) return;
    const ok = S.items.filter(i => i.state === 'hecho').length, bad = S.items.filter(i => i.state === 'error').length;
    clearInterval(L.phT); L.el.classList.add('fin');
    L.el.querySelector('h2').innerHTML = bad && !ok ? 'La fórmula no cuajó' : 'Transmutación completa';
    L.el.querySelector('#labPh').textContent = bad ? `${ok} ${ok === 1 ? 'listo' : 'listos'} · ${bad} con problema: revisa el mensaje en la lista.` : `${ok} ${ok === 1 ? 'archivo transformado' : 'archivos transformados'}. ✦`;
    L.el.querySelector('#labBar').style.width = '100%'; L.el.querySelector('#labPc').textContent = '100%'; L.el.querySelector('#labNow').innerHTML = '';
    L.endT = setTimeout(() => { hide(false); setTimeout(() => { if (L.el) L.el.querySelector('h2').innerHTML = 'Transmutando<span class="dots"><b>.</b><b>.</b><b>.</b></span>'; }, 420); }, bad ? 2200 : 1300);
  }
  window.emil.on('job', (ev) => {
    if (ev === 'start') {
      if (!L.active) { L.active = true; L.run = (L.run || 0) + 1; L.dismissed = null; }
      // un instante de espera: lo que termina en un parpadeo no alcanza a abrir el laboratorio
      if (L.dismissed !== L.run && (!L.el || L.el.hidden || L.hidden) && !L.showT) L.showT = setTimeout(() => { L.showT = 0; if (S.run) show(); }, 280);
    }
    if (ev === 'progress' || ev === 'start' || ev === 'done') { cancelAnimationFrame(L.t); L.t = requestAnimationFrame(paint); }
    if (ev === 'end') { L.active = false; if (L.showT) { clearTimeout(L.showT); L.showT = 0; } finish(); }
  });
  window.addEventListener('keydown', ev => { if (ev.key === 'Escape' && L.el && !L.el.hidden && !document.querySelector('.dbg')) hide(true); });
  window.EmilLab = { show, hide, paint, finish, L };
})();
