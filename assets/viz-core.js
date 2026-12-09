/* Shared helpers for all visualizations. Zero dependencies. */
(function () {
  const A = window.ATLAS;
  A.vizCleanup = [];
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const V = A.vu = {
    css,
    colors: () => ({
      c: ['--c1', '--c2', '--c3', '--c4', '--c5', '--c6', '--c7'].map(css),
      text: css('--text'), muted: css('--muted'), faint: css('--faint'), border: css('--border'),
      panel: css('--panel'), panel2: css('--panel-2'), accent: css('--accent'), good: css('--good'), bad: css('--bad')
    }),
    h(tag, attrs = {}, ...kids) {
      const e = document.createElement(tag);
      for (const [k, v] of Object.entries(attrs)) {
        if (k === 'style') e.style.cssText = v;
        else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
        else if (k === 'html') e.innerHTML = v;
        else e.setAttribute(k, v);
      }
      kids.flat().forEach(k => e.append(k));
      return e;
    },
    title(el, text) { el.prepend(V.h('div', { class: 'viz-title' }, text)); },
    ctrls(el) { const c = V.h('div', { class: 'ctrls' }); el.append(c); return c; },
    note(el) { const n = V.h('div', { class: 'viz-note' }); el.append(n); return n; },
    /** Labeled range slider; fmt controls the displayed value. */
    slider(parent, label, min, max, step, value, onInput, fmt = v => v) {
      const val = V.h('span', { class: 'val' }, String(fmt(value)));
      const inp = V.h('input', { type: 'range', min, max, step, value });
      inp.addEventListener('input', () => { val.textContent = fmt(+inp.value); onInput(+inp.value); });
      parent.append(V.h('label', {}, label, inp, val));
      return { input: inp, get value() { return +inp.value; }, set(v) { inp.value = v; val.textContent = fmt(v); } };
    },
    select(parent, label, options, value, onChange) {
      const s = V.h('select', {}, ...options.map(o => {
        const [v, t] = Array.isArray(o) ? o : [o, o];
        const op = V.h('option', { value: v }, t); if (v === value) op.selected = true; return op;
      }));
      s.addEventListener('change', () => onChange(s.value));
      parent.append(V.h('label', {}, label, s));
      return s;
    },
    btn(parent, label, onClick, ghost) {
      const b = V.h('button', { class: 'btn' + (ghost ? ' ghost' : ''), type: 'button' }, label);
      b.addEventListener('click', onClick); parent.append(b); return b;
    },
    check(parent, label, checked, onChange) {
      const c = V.h('input', { type: 'checkbox' }); c.checked = checked;
      c.addEventListener('change', () => onChange(c.checked));
      parent.append(V.h('label', {}, c, label)); return c;
    },
    /** HiDPI canvas in logical units w×h, scaled to container width by CSS. */
    canvas(parent, w, h) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cv = V.h('canvas', { width: w * dpr, height: h * dpr });
      cv.style.aspectRatio = w + ' / ' + h;
      parent.append(cv);
      const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
      // Convert a pointer event to logical canvas coordinates
      const pos = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * w / r.width, y: (e.clientY - r.top) * h / r.height }; };
      return { cv, ctx, w, h, pos, clear() { ctx.clearRect(0, 0, w, h); } };
    },
    /** Deterministic RNG so demos look the same on every load. */
    rng(seed = 42) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; },
    gauss(r) { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); },
    /** Animation loop that auto-stops on navigation. */
    loop(fn) {
      let on = true, id;
      const tick = t => { if (!on) return; if (fn(t) === false) { on = false; return; } id = requestAnimationFrame(tick); };
      id = requestAnimationFrame(tick);
      const stop = () => { on = false; cancelAnimationFrame(id); };
      A.vizCleanup.push(stop); return stop;
    },
    interval(fn, ms) { const id = setInterval(fn, ms); const stop = () => clearInterval(id); A.vizCleanup.push(stop); return stop; },
    dot(ctx, x, y, r, fill, stroke) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); } },
    line(ctx, x1, y1, x2, y2, color, w = 1.5, dash) { ctx.beginPath(); ctx.setLineDash(dash || []); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(); ctx.setLineDash([]); },
    text(ctx, s, x, y, color, size = 12, align = 'left', weight = '') { ctx.fillStyle = color; ctx.font = `${weight} ${size}px ui-sans-serif, system-ui, sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); },
    /** Draw axes for a plot area, returns mapping fns. */
    axes(cv, xr, yr, pad = 34, labels = {}) {
      const { ctx, w, h } = cv, C = V.colors();
      const X = x => pad + (x - xr[0]) / (xr[1] - xr[0]) * (w - pad - 12);
      const Y = y => h - pad - (y - yr[0]) / (yr[1] - yr[0]) * (h - pad - 12);
      V.line(ctx, pad, h - pad, w - 8, h - pad, C.faint, 1); V.line(ctx, pad, 8, pad, h - pad, C.faint, 1);
      if (labels.x) V.text(ctx, labels.x, w - 10, h - pad + 18, C.muted, 11, 'right');
      if (labels.y) V.text(ctx, labels.y, pad + 6, 14, C.muted, 11);
      return { X, Y, ix: px => xr[0] + (px - pad) / (w - pad - 12) * (xr[1] - xr[0]), iy: py => yr[0] + (h - pad - py) / (h - pad - 12) * (yr[1] - yr[0]) };
    },
    softmax(a, T = 1) { const m = Math.max(...a.map(x => x / T)); const e = a.map(x => Math.exp(x / T - m)); const s = e.reduce((p, q) => p + q, 0); return e.map(x => x / s); },
    esc(s) { return String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); },
    /** Blend two hex colours, used for heatmaps. */
    mix(hexA, hexB, t) {
      const p = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); };
      const a = p(hexA), b = p(hexB); return 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',') + ')';
    }
  };

  /* ============ Generic sequence-diagram player ============
     Script format (ATLAS.seq[name]):
       { title, actors: ['Client','Server'], steps: [{ from:0, to:1, label:'GET /x', note:'...', payload:{} | 'text', dashed:bool }] }
     Used for REST, GraphQL, gRPC, WebSockets, SSE, webhooks, OAuth, MCP, RAG and agent flows. */
  A.viz.seq = (el, name) => {
    const S = A.seq[name];
    if (!S) { el.textContent = 'Unknown sequence ' + name; return; }
    V.title(el, S.title || 'Step-through sequence');
    const wrap = V.h('div', { class: 'seq-wrap' });
    const left = V.h('div'), right = V.h('div');
    wrap.append(left, right); el.append(wrap);
    const desc = V.h('div', { class: 'seq-desc' }), payload = V.h('pre', { class: 'seq-payload' });
    right.append(desc, payload);
    const ctr = V.ctrls(el);
    let i = -1, timer = null;
    const W = 620, colW = W / S.actors.length, top = 50, rowH = 40;
    const H = top + S.steps.length * rowH + 20;
    const ax = k => colW * k + colW / 2;

    function draw() {
      const C = V.colors();
      let svg = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="ui-sans-serif,system-ui" font-size="13">
        <defs><marker id="ah-${name}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.accent}"/></marker>
        <marker id="ahm-${name}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.faint}"/></marker></defs>`;
      S.actors.forEach((a, k) => {
        const x = ax(k), col = C.c[k % C.c.length];
        svg += `<rect x="${x - colW / 2 + 8}" y="6" width="${colW - 16}" height="30" rx="8" fill="${C.panel2}" stroke="${col}" stroke-width="2"/>
          <text x="${x}" y="25" text-anchor="middle" fill="${C.text}" font-weight="700">${V.esc(a)}</text>
          <line x1="${x}" y1="36" x2="${x}" y2="${H - 6}" stroke="${C.border}" stroke-dasharray="4 4"/>`;
      });
      S.steps.forEach((s, k) => {
        const y = top + k * rowH + 14, done = k <= i, cur = k === i;
        const color = cur ? C.accent : done ? C.muted : C.border;
        const op = done ? 1 : 0.35;
        const x1 = ax(s.from), x2 = ax(s.to);
        if (s.from === s.to) {
          svg += `<path d="M${x1} ${y - 8} h34 v16 h-32" fill="none" stroke="${color}" stroke-width="${cur ? 2.4 : 1.4}" opacity="${op}" marker-end="url(#${cur ? 'ah' : 'ahm'}-${name})"/>
            <text x="${x1 + 40}" y="${y + 4}" fill="${cur ? C.accent : C.text}" opacity="${op}" font-weight="${cur ? 700 : 400}">${V.esc(s.label)}</text>`;
        } else {
          const dir = x2 > x1 ? 1 : -1;
          svg += `<line x1="${x1 + dir * 4}" y1="${y}" x2="${x2 - dir * 4}" y2="${y}" stroke="${color}" stroke-width="${cur ? 2.4 : 1.4}" opacity="${op}" ${s.dashed ? 'stroke-dasharray="6 4"' : ''} marker-end="url(#${cur ? 'ah' : 'ahm'}-${name})"/>
            <text x="${(x1 + x2) / 2}" y="${y - 6}" text-anchor="middle" fill="${cur ? C.accent : C.text}" opacity="${op}" font-weight="${cur ? 700 : 400}">${V.esc(s.label)}</text>`;
        }
        svg += `<text x="6" y="${y + 4}" fill="${C.faint}" font-size="10" opacity="${op}">${k + 1}</text>`;
      });
      left.innerHTML = svg + '</svg>';
      if (i < 0) { desc.innerHTML = S.intro || 'Press <b>Next</b> or <b>Play</b> to step through the exchange.'; payload.textContent = ''; }
      else {
        const s = S.steps[i];
        desc.innerHTML = `<b>Step ${i + 1}/${S.steps.length}: ${V.esc(S.actors[s.from])} → ${V.esc(S.actors[s.to])}</b><br>${s.note || ''}`;
        payload.textContent = s.payload == null ? '(no payload)' : typeof s.payload === 'string' ? s.payload : JSON.stringify(s.payload, null, 2);
      }
      prevB.disabled = i < 0; nextB.disabled = i >= S.steps.length - 1;
    }
    const prevB = V.btn(ctr, '◀ Prev', () => { stop(); i = Math.max(-1, i - 1); draw(); }, true);
    const nextB = V.btn(ctr, 'Next ▶', () => { stop(); i = Math.min(S.steps.length - 1, i + 1); draw(); });
    const playB = V.btn(ctr, '▶ Play', () => {
      if (timer) return stop();
      if (i >= S.steps.length - 1) i = -1;
      playB.textContent = '❚❚ Pause';
      timer = V.interval(() => { i++; draw(); if (i >= S.steps.length - 1) stop(); }, 1700);
    }, true);
    V.btn(ctr, '↺ Reset', () => { stop(); i = -1; draw(); }, true);
    function stop() { if (timer) { timer(); timer = null; } playB.textContent = '▶ Play'; }
    draw();
  };
})();
