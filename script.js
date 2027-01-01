/* ==========================================================================
   Toño Borja · «Cada semana cuenta» — motor de animación (vanilla, sin librerías)
   Un solo bucle rAF. Todo contenido es visible por defecto; la animación solo lo mejora.
   ========================================================================== */
(function () {
  'use strict';

  /* Número de WhatsApp: único lugar donde vive. Vacío = se ocultan botones y formulario. */
  const WHATSAPP_NUMBER = "525540110428";
  const DEFAULT_MSG = "Hola Toño, quiero mi asesoría gratis.";

  const html = document.documentElement;
  const RM = html.classList.contains('rm');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  const waUrl = (msg) => 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(msg || DEFAULT_MSG);

  if (!RM) html.classList.add('pin');

  /* ---------- WhatsApp ---------- */
  if (!WHATSAPP_NUMBER) {
    html.classList.add('no-wa');
    const off = $('.wa-off'); if (off) off.hidden = false;
  } else {
    $$('[data-wa]').forEach((a) => {
      a.href = waUrl(a.dataset.msg);
      a.target = '_blank';
      a.rel = 'noopener';
    });
  }

  /* ---------- Palabras del H1 ---------- */
  $$('.h1 .w').forEach((w, i) => w.firstElementChild && w.firstElementChild.style.setProperty('--i', i));

  /* ---------- Cargador ---------- */
  const loader = $('#loader');
  const ldPct = $('#ldPct');
  const t0 = performance.now();
  let ready = false;
  function finishLoader() {
    if (ready) return;
    ready = true;
    if (loader) loader.classList.add('is-done');
    html.classList.add('is-ready');
    startReveal();
    setTimeout(() => { if (loader) loader.style.display = 'none'; }, 900);
  }
  (function countUp() {
    const p = clamp((performance.now() - t0) / 1800);
    if (ldPct) ldPct.textContent = Math.round(p * 100) + '%';
    if (p < 1 && !ready) requestAnimationFrame(countUp);
  })();
  const onLoad = () => setTimeout(finishLoader, Math.max(0, 1400 - (performance.now() - t0)));
  if (document.readyState === 'complete') onLoad(); else window.addEventListener('load', onLoad, { once: true });
  setTimeout(finishLoader, 2000);

  /* ---------- Revelado con respaldo por geometría ---------- */
  const pending = new Set();
  function reveal(el) { el.classList.add('is-in'); pending.delete(el); }
  function geometryReveal() {
    if (!ready) return;
    pending.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.96 && r.bottom > 0 && r.left < innerWidth && r.right > 0) reveal(el);
    });
  }
  let geoQueued = false;
  function queueGeo() { if (geoQueued) return; geoQueued = true; requestAnimationFrame(() => { geoQueued = false; geometryReveal(); }); }
  function startReveal() {
    const els = $$('[data-reveal], .checks, .hc');
    if (RM || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('is-in')); }
    else {
      els.forEach((e) => pending.add(e));
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => { if (en.isIntersecting) { reveal(en.target); io.unobserve(en.target); } });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
      els.forEach((e) => io.observe(e));
      geometryReveal();
      setTimeout(geometryReveal, 2000);
      setTimeout(geometryReveal, 4000);
    }
  }
  window.addEventListener('scroll', queueGeo, { passive: true });
  window.addEventListener('resize', queueGeo);

  /* ---------- Puntero global ---------- */
  const ptr = { x: -9999, y: -9999, nx: 0, ny: 0 };
  if (fine) {
    window.addEventListener('pointermove', (e) => {
      ptr.x = e.clientX; ptr.y = e.clientY;
      ptr.nx = (e.clientX / innerWidth - 0.5) * 2;
      ptr.ny = (e.clientY / innerHeight - 0.5) * 2;
    }, { passive: true });
  }

  /* ---------- WeekGrid: la malla de semanas ---------- */
  const hash = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  class WeekGrid {
    constructor(cv, o = {}) {
      this.cv = cv; this.ctx = cv.getContext('2d');
      this.mode = o.mode || 'ambient'; this.dark = !!o.dark;
      this.pitch = o.pitch || 22; this.cell = o.cell || 16;
      this.p = RM ? 1 : 0; this.vis = true; this.stamps = []; this.lastStamp = 0;
      this.cols = 0; this.rows = 0; this.W = 0; this.H = 0; this.offX = 0;
      this.resize();
      if ('ResizeObserver' in window) new ResizeObserver(() => { this.resize(); this.draw(performance.now()); }).observe(cv);
      else window.addEventListener('resize', () => { this.resize(); this.draw(performance.now()); });
      if ('IntersectionObserver' in window) new IntersectionObserver((es) => { this.vis = es[0].isIntersecting; }).observe(cv);
    }
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = this.cv.clientWidth, h = this.cv.clientHeight;
      if (!w || !h) return;
      this.W = w; this.H = h;
      this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (this.mode === 'story') {
        this.rows = 18; this.pitch = h / this.rows; this.cell = Math.max(4, this.pitch - 5);
        this.cols = Math.max(4, Math.floor(w / this.pitch)); this.offX = (w - this.cols * this.pitch) / 2;
      } else {
        this.cols = Math.ceil(w / this.pitch) + 1; this.rows = Math.ceil(h / this.pitch) + 1; this.offX = 0;
      }
    }
    rr(x, y, s) { if (this.ctx.roundRect) this.ctx.roundRect(x, y, s, s, 4); else this.ctx.rect(x, y, s, s); }
    draw(t) {
      if (!this.W) return;
      const ctx = this.ctx, { cols, rows, pitch, cell, W, H } = this;
      ctx.clearRect(0, 0, W, H);
      const pad = (pitch - cell) / 2;
      const base = this.dark ? 'rgba(255,255,255,.055)' : 'rgba(14,59,54,.07)';
      if (this.mode === 'story') return this.drawStory(t, base, pad);

      /* Base en un solo trazo */
      ctx.beginPath();
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) this.rr(c * pitch + pad, r * pitch + pad, cell);
      ctx.fillStyle = base; ctx.fill();

      /* Onda diagonal + barrido + puntero */
      const rect = this.cv.getBoundingClientRect();
      const px = ptr.x - rect.left, py = ptr.y - rect.top;
      const sweepX = ((t % 9000) / 9000) * (W + 300) - 150;
      const still = RM;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * pitch + pad, y = r * pitch + pad;
          let a = Math.max(0, Math.sin(c * 0.11 + r * 0.08 + (still ? 1.2 : t * 0.0006))) * 0.28;
          if (!still) {
            const d = Math.abs(x - sweepX); if (d < 90) a += (1 - d / 90) * 0.22;
            const dx = x - px, dy = y - py;
            if (dx < 140 && dx > -140 && dy < 140 && dy > -140) { const dd = Math.hypot(dx, dy); if (dd < 140) a += (1 - dd / 140) * 0.38; }
          }
          if (a > 0.015) {
            ctx.fillStyle = this.dark ? 'rgba(79,165,141,' + Math.min(a, 0.6) + ')' : 'rgba(79,165,141,' + Math.min(a, 0.6) + ')';
            ctx.beginPath(); this.rr(x, y, cell); ctx.fill();
          }
        }
      }
      /* Semanas «contadas»: celdas que se estampan en oro */
      if (!still) {
        if (t - this.lastStamp > 140) {
          this.lastStamp = t;
          this.stamps.push({ c: Math.floor(Math.random() * cols), r: Math.floor(Math.random() * rows), t: t });
        }
        this.stamps = this.stamps.filter((s) => t - s.t < 2400);
        const gold = this.dark ? '230,201,127' : '201,162,75';
        this.stamps.forEach((s) => {
          const k = 1 - (t - s.t) / 2400;
          ctx.fillStyle = 'rgba(' + gold + ',' + (k * k * 0.95).toFixed(3) + ')';
          ctx.beginPath(); this.rr(s.c * pitch + pad, s.r * pitch + pad, cell); ctx.fill();
        });
      }
    }
    drawStory(t, base, pad) {
      const ctx = this.ctx, { cols, rows, pitch, cell } = this;
      const total = cols * rows, p = this.p;
      const fillN = clamp(p / 0.92) * total;
      const corrN = clamp((p - 0.66) / 0.3) * total;
      const pos = (idx) => { const r = Math.floor(idx / cols), k = idx % cols; const c = r % 2 ? cols - 1 - k : k; return [this.offX + c * pitch + pad, r * pitch + pad]; };
      ctx.beginPath();
      for (let i = 0; i < total; i++) { if (i >= fillN) { const q = pos(i); this.rr(q[0], q[1], cell); } }
      ctx.fillStyle = base; ctx.fill();
      ctx.lineWidth = 1.6;
      for (let i = 0; i < total; i++) {
        const q = pos(i), hole = hash(i) < 0.07, filled = i < fillN;
        const corrected = hole && p > 0.66 && i < corrN;
        if (corrected) {
          const pulse = 0.85 + 0.15 * Math.sin(t * 0.004 + i);
          ctx.fillStyle = 'rgba(230,201,127,' + pulse.toFixed(2) + ')';
          ctx.beginPath(); this.rr(q[0], q[1], cell); ctx.fill();
        } else if (hole && (filled || p > 0.05)) {
          if (filled || hash(i + 9) < 0.5) { ctx.strokeStyle = 'rgba(224,160,48,.95)'; ctx.beginPath(); this.rr(q[0], q[1], cell); ctx.stroke(); }
        } else if (filled) {
          const sh = 0.82 + 0.1 * Math.sin(t * 0.002 + i * 0.3);
          ctx.fillStyle = 'rgba(79,165,141,' + sh.toFixed(2) + ')';
          ctx.beginPath(); this.rr(q[0], q[1], cell); ctx.fill();
        }
      }
      /* frente de llenado */
      if (p > 0.01 && p < 0.92) { const q = pos(Math.min(total - 1, Math.floor(fillN))); ctx.fillStyle = 'rgba(230,201,127,.9)'; ctx.beginPath(); this.rr(q[0], q[1], cell); ctx.fill(); }
    }
  }

  const grids = [];
  const heroCv = $('#weeks'), storyCv = $('#storyCv'), closeCv = $('#closeCv');
  let storyGrid = null;
  try {
    if (heroCv) grids.push(new WeekGrid(heroCv, { mode: 'ambient' }));
    if (storyCv) grids.push(storyGrid = new WeekGrid(storyCv, { mode: 'story', dark: true }));
    if (closeCv) grids.push(new WeekGrid(closeCv, { mode: 'ambient', dark: true }));
  } catch (e) { /* si el canvas falla, la página sigue completa */ }
  grids.forEach((g) => g.draw(performance.now()));

  /* ---------- Menú móvil ---------- */
  const burger = $('#burger'), menu = $('#menu');
  function setMenu(open) {
    html.classList.toggle('menu-open', open);
    if (burger) { burger.setAttribute('aria-expanded', String(open)); burger.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú'); }
    if (menu) menu.setAttribute('aria-hidden', String(!open));
  }
  if (burger) burger.addEventListener('click', () => setMenu(!html.classList.contains('menu-open')));
  $$('a', menu || document).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  window.addEventListener('resize', () => { if (innerWidth >= 1024) setMenu(false); });

  /* ---------- Navegación activa ---------- */
  const navLinks = $$('.nav a');
  if ('IntersectionObserver' in window && navLinks.length) {
    const nio = new IntersectionObserver((es) => {
      es.forEach((e) => { if (e.isIntersecting) navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === '#' + e.target.id)); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    navLinks.forEach((a) => { const s = $(a.getAttribute('href')); if (s) nio.observe(s); });
  }

  /* ---------- Controladores de scroll ---------- */
  const hdr = $('#hdr');
  const prog = (el) => { const r = el.getBoundingClientRect(); const tot = r.height - innerHeight; return tot <= 0 ? 0 : clamp(-r.top / tot); };

  const historia = $('#historia');
  const hsTexts = $$('.hs__t'), hsPct = $('#hsPct'), hsCount = $('#hsCount');
  let hsIdx = -1;

  const abre = $('#familia'), abreImg = $('.abre__img');

  const hz = $('#para-quien'), hzTrack = $('.hz__track'), hzBar = $('.hz__bar i');
  let hzDist = 0, hzOn = false;
  function measureHz() {
    if (!hz || !hzTrack) return;
    hzOn = html.classList.contains('pin') && innerWidth >= 900;
    if (!hzOn) { hz.style.removeProperty('--hzh'); hzTrack.style.removeProperty('--tx'); return; }
    hzTrack.style.position = 'relative';
    const last = hzTrack.lastElementChild;
    const L = Math.max(20, (innerWidth - 1240) / 2);
    hzDist = Math.max(0, last.offsetLeft + last.offsetWidth + L + 40 - innerWidth);
    hz.style.setProperty('--hzh', (hzDist + innerHeight) + 'px');
  }
  measureHz();
  window.addEventListener('resize', measureHz);
  window.addEventListener('load', measureHz);

  const panels = $$('.panel');
  const metodo = $('#metodo'), metTl = $('#metTl'), metLine = $('#metLine'), metNum = $('#metNum');
  const steps = $$('.step');

  function scrollControllers() {
    /* progreso de lectura + encabezado */
    const sy = window.scrollY || 0;
    const max = html.scrollHeight - innerHeight;
    html.style.setProperty('--scroll', max > 0 ? (sy / max).toFixed(4) : 0);
    if (hdr) hdr.classList.toggle('is-solid', sy > 40);

    /* historia */
    if (historia && storyGrid) {
      const p = RM ? 1 : prog(historia);
      storyGrid.p = html.classList.contains('pin') ? p : 1;
      if (html.classList.contains('pin')) {
        const idx = p < 0.33 ? 0 : p < 0.66 ? 1 : 2;
        if (idx !== hsIdx) {
          hsIdx = idx;
          hsTexts.forEach((t, i) => t.classList.toggle('is-on', i === idx));
          if (hsCount) hsCount.textContent = '0' + (idx + 1) + '/03';
        }
        if (hsPct) hsPct.textContent = Math.round(p * 100) + '%';
      } else { hsTexts.forEach((t) => t.classList.add('is-on')); if (hsPct) hsPct.textContent = '100%'; }
    }

    /* servicios: pila en móvil + parallax interno */
    panels.forEach((pn, i) => {
      const fig = $('.panel__img', pn);
      if (fig) { const fr = fig.getBoundingClientRect(); fig.style.setProperty('--pp', clamp((innerHeight - fr.top) / (innerHeight + fr.height)).toFixed(3)); }
      const next = panels[i + 1];
      if (next && innerWidth < 1024 && !RM) {
        const r = pn.getBoundingClientRect(), rn = next.getBoundingClientRect();
        const k = clamp(1 - (rn.top - (r.top + 14)) / Math.max(1, r.height));
        pn.style.transform = 'scale(' + (1 - 0.04 * k).toFixed(4) + ')';
        pn.style.opacity = String(1 - 0.25 * k);
      } else { pn.style.transform = ''; pn.style.opacity = ''; }
    });

    /* familia: la imagen se abre */
    if (abre && abreImg && html.classList.contains('pin')) {
      const p = prog(abre);
      const q = clamp(p / 0.6);
      const e = 1 - Math.pow(1 - q, 3);
      abre.style.setProperty('--iy', (20 * (1 - e)).toFixed(2) + '%');
      abre.style.setProperty('--ix', (16 * (1 - e)).toFixed(2) + '%');
      abre.style.setProperty('--r', (48 * (1 - e)).toFixed(1) + 'px');
      abre.style.setProperty('--sc', (1.25 - 0.25 * e).toFixed(4));
      abre.classList.toggle('is-on', p > 0.55);
    }

    /* para quién: scroll horizontal fijado */
    if (hz && hzOn) {
      const p = prog(hz);
      hzTrack.style.setProperty('--tx', (-p * hzDist).toFixed(1) + 'px');
      hz.style.setProperty('--hp', p.toFixed(4));
      hz.style.setProperty('--bgx', (p * innerWidth * 0.45 - 120).toFixed(1));
    }

    /* método: línea que se dibuja + pasos */
    if (metodo && metTl) {
      const r = metTl.getBoundingClientRect();
      if (metLine) metLine.style.setProperty('--lp', clamp((innerHeight * 0.62 - r.top) / r.height).toFixed(4));
      let last = 0;
      steps.forEach((s, i) => {
        const sr = s.getBoundingClientRect();
        s.classList.toggle('is-on', sr.top + 30 < innerHeight * 0.6);
        if (sr.top < innerHeight * 0.88) s.classList.add('is-seen');
        if (sr.top + 30 < innerHeight * 0.6) last = i;
      });
      if (metNum && metNum.textContent !== '0' + (last + 1)) metNum.textContent = '0' + (last + 1);
      const mr = metodo.getBoundingClientRect();
      metodo.style.setProperty('--gy', (clamp(-mr.top / Math.max(1, mr.height - innerHeight)) * 100).toFixed(1) + '%');
    }
  }

  /* ---------- Hero: parallax, tarjeta inclinada ---------- */
  const hv = $('#hv'), hvTilt = $('#hvTilt'), hero = $('#inicio');
  let heroVis = true, sx = 0, sp = 0, cx = 0, cy = 0;
  if ('IntersectionObserver' in window && hero) new IntersectionObserver((es) => { heroVis = es[0].isIntersecting; }).observe(hero);
  function heroFrame() {
    if (!hv || !heroVis || RM) return;
    const sy = window.scrollY || 0;
    sp = lerp(sp, clamp(sy / innerHeight) * 2, 0.08);
    cx = lerp(cx, ptr.nx, 0.08); cy = lerp(cy, ptr.ny, 0.08);
    hv.style.setProperty('--px', cx.toFixed(3));
    hv.style.setProperty('--py', (cy + sp).toFixed(3));
    if (hvTilt && fine) {
      hvTilt.style.setProperty('--ry', (cx * 9).toFixed(2) + 'deg');
      hvTilt.style.setProperty('--rx', (-cy * 7).toFixed(2) + 'deg');
    }
  }

  /* ---------- Franja en movimiento ---------- */
  const franja = $('.franja');
  const rows = $$('.franja__row');
  const offs = rows.map(() => 0);
  let lastSy = window.scrollY || 0, boost = 1, franjaVis = true;
  if (franja && !RM) {
    franja.classList.add('is-js');
    if ('IntersectionObserver' in window) new IntersectionObserver((es) => { franjaVis = es[0].isIntersecting; }).observe(franja);
  }
  function marqueeFrame(dt) {
    if (!franja || RM) return;
    const sy = window.scrollY || 0;
    const v = Math.abs(sy - lastSy); lastSy = sy;
    boost = lerp(boost, 1 + Math.min(v / 6, 6), 0.1);
    if (!franjaVis) return;
    rows.forEach((row, i) => {
      const trk = row.firstElementChild; if (!trk) return;
      const half = trk.scrollWidth / 2; if (!half) return;
      offs[i] = (offs[i] + 40 * boost * dt / 1000) % half;
      trk.style.transform = 'translate3d(' + (i === 0 ? -offs[i] : offs[i] - half).toFixed(1) + 'px,0,0)';
    });
  }

  /* ---------- Bucle principal ---------- */
  let prev = performance.now();
  function frame(t) {
    const dt = Math.min(64, t - prev); prev = t;
    try {
      scrollControllers();
      heroFrame();
      marqueeFrame(dt);
      if (!RM) grids.forEach((g) => { if (g.vis) g.draw(t); });
      else if (storyGrid) storyGrid.draw(t);
    } catch (e) { /* un efecto que falle no debe romper los demás */ }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* ---------- Tiles del bento: foco de luz + inclinación ---------- */
  $$('.tile').forEach((tile) => {
    tile.addEventListener('pointermove', (e) => {
      const r = tile.getBoundingClientRect();
      tile.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      tile.style.setProperty('--my', (e.clientY - r.top) + 'px');
      if (fine && !RM) {
        const ry = ((e.clientX - r.left) / r.width - 0.5) * 8, rx = -((e.clientY - r.top) / r.height - 0.5) * 8;
        tile.style.transition = 'transform .15s ease-out';
        tile.style.transform = 'perspective(900px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)';
      }
    });
    tile.addEventListener('pointerleave', () => {
      if (!fine) return;
      tile.style.transition = 'transform .6s cubic-bezier(.16,1,.3,1)';
      tile.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg)';
    });
  });

  /* ---------- Botones magnéticos ---------- */
  if (fine && !RM) {
    $$('.btn--mag').forEach((b) => {
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        const dx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1, 1) * 10;
        const dy = clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2), -1, 1) * 8;
        b.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
      });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
  }

  /* ---------- Buscador de trámites ---------- */
  const trItems = $$('.tr'), trQ = $('#trQ'), trCount = $('#trCount'), trEmpty = $('#trEmpty');
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let trF = 'all';
  function applyFilter() {
    const q = trQ ? norm(trQ.value.trim()) : '';
    let n = 0;
    trItems.forEach((li) => {
      const ok = (trF === 'all' || li.dataset.cat === trF) && (!q || norm(li.textContent).includes(q));
      if (ok) {
        n++;
        if (li.hidden) { li.hidden = false; void li.offsetWidth; }
        li.classList.remove('is-off');
      } else if (!li.classList.contains('is-off')) {
        li.classList.add('is-off');
        setTimeout(() => { if (li.classList.contains('is-off')) li.hidden = true; }, 360);
      }
    });
    if (trCount) trCount.textContent = n === 1 ? 'Mostrando 1 trámite' : 'Mostrando ' + n + ' trámites';
    if (trEmpty) trEmpty.hidden = n !== 0;
  }
  if (trQ) trQ.addEventListener('input', applyFilter);
  $$('.fchip').forEach((b) => b.addEventListener('click', () => {
    trF = b.dataset.f;
    $$('.fchip').forEach((x) => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', String(on)); });
    applyFilter();
  }));

  /* ---------- FAQ: solo una abierta (respaldo para navegadores sin name) ---------- */
  const dets = $$('details[name="faq"]');
  dets.forEach((d) => d.addEventListener('toggle', () => { if (d.open) dets.forEach((o) => { if (o !== d) o.open = false; }); }));

  /* ---------- Formulario → WhatsApp ---------- */
  const form = $('#form');
  if (form && WHATSAPP_NUMBER) {
    const nombre = $('#fNombre'), eN = $('#eNombre'), btn = $('#fBtn');
    nombre.addEventListener('input', () => { eN.textContent = ''; nombre.closest('.fld').classList.remove('is-bad'); nombre.removeAttribute('aria-invalid'); });
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const n = nombre.value.trim();
      if (!n) {
        eN.textContent = 'Escribe tu nombre para poder saludarte.';
        nombre.closest('.fld').classList.add('is-bad'); nombre.setAttribute('aria-invalid', 'true'); nombre.focus();
        return;
      }
      const ded = $('#fDed').value, nec = $('#fNec').value, msg = $('#fMsg').value.trim();
      let texto = 'Hola Toño, soy ' + n + '.';
      if (ded) texto += ' Me dedico a: ' + ded + '.';
      if (nec) texto += ' Necesito: ' + nec + '.';
      if (msg) texto += ' ' + msg;
      texto += ' Quisiera mi asesoría gratis.';
      btn.classList.add('is-ok');
      setTimeout(() => btn.classList.remove('is-ok'), 2600);
      const w = window.open(waUrl(texto), '_blank', 'noopener');
      if (!w) window.location.href = waUrl(texto);
    });
  }

  /* ---------- WhatsApp flotante: burbuja una sola vez ---------- */
  const bub = $('#waBub'), bubX = $('#waBubX');
  if (bub && WHATSAPP_NUMBER) {
    let closed = false;
    const hide = () => bub.classList.remove('is-show');
    setTimeout(() => { if (!closed) { bub.classList.add('is-show'); setTimeout(hide, 6000); } }, 5000);
    if (bubX) bubX.addEventListener('click', () => { closed = true; hide(); });
  }

  /* ---------- Volver arriba ---------- */
  const toTop = $('#toTop');
  if (toTop) toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' }));
})();
