/* Visualizations for backend, evals, system design and security topics. */
(function () {
  const A = window.ATLAS, V = A.vu;
  const money = x => x >= 100 ? '$' + Math.round(x).toLocaleString('en-US') : x >= 1 ? '$' + x.toFixed(2) : '$' + x.toFixed(x >= 0.01 ? 4 : 6);

  /* ---------- Retries: why jitter matters ---------- */
  A.viz.backoff = el => {
    V.title(el, 'Retry storms: 300 clients fail at the same moment and retry 5 times');
    const cv = V.canvas(el, 680, 250), ctr = V.ctrls(el), note = V.note(el);
    let base = 1;
    const T = 24, bins = 96;
    function arrivals(jitter) {
      const r = V.rng(7), counts = new Array(bins).fill(0);
      for (let c = 0; c < 300; c++) {
        let t = 0;
        for (let a = 0; a < 5; a++) {
          const cap = Math.min(16, base * 2 ** a);
          t += jitter ? r() * cap : cap;                          // full jitter: wait uniform(0, cap)
          if (t < T) counts[Math.floor(t / T * bins)]++;
        }
      }
      return counts;
    }
    function draw() {
      const C = V.colors(), plain = arrivals(false), jit = arrivals(true), max = Math.max(...plain, ...jit);
      cv.clear();
      const ax = V.axes(cv, [0, T], [0, max * 1.1], 34, { x: 'seconds after the outage', y: 'retries arriving per 0.25 s' });
      const bar = (counts, col, off) => counts.forEach((n, i) => { if (!n) return; cv.ctx.fillStyle = col; const x0 = ax.X(i * T / bins); cv.ctx.fillRect(x0 + off, ax.Y(n), Math.max(1.5, (ax.X(T / bins) - ax.X(0)) / 2), ax.Y(0) - ax.Y(n)); });
      bar(plain, C.bad, 0); bar(jit, C.good, (ax.X(T / bins) - ax.X(0)) / 2);
      V.dot(cv.ctx, 470, 22, 5, C.bad); V.text(cv.ctx, 'no jitter', 480, 22, C.text, 11);
      V.dot(cv.ctx, 560, 22, 5, C.good); V.text(cv.ctx, 'full jitter', 570, 22, C.text, 11);
      note.innerHTML = `Without jitter all 300 clients retry in the same instant (peak <b>${Math.max(...plain)}</b>), again and again. With full jitter the peak drops to <b>${Math.max(...jit)}</b> and the load is spread, so a recovering server is not knocked over again.`;
    }
    V.slider(ctr, 'Base delay (s)', 0.25, 2, 0.25, base, v => { base = v; draw(); });
    draw();
  };

  /* ---------- Token cost calculator ---------- */
  A.viz.costcalc = el => {
    V.title(el, 'Cost per request calculator (illustrative prices: use your provider\'s current ones)');
    const ctr = V.ctrls(el), out = V.h('div', { class: 'viz-out' }), note = V.note(el); el.append(out, note);
    const s = { inTok: 3000, outTok: 500, cached: 60, pIn: 3, pOut: 15, perDay: 4 };   // perDay is log10(requests per day)
    const reqFmt = v => Math.round(10 ** v).toLocaleString('en-US');
    function draw() {
      const C = V.colors(), cachedTok = s.inTok * s.cached / 100, freshTok = s.inTok - cachedTok;
      const cIn = freshTok * s.pIn / 1e6, cCache = cachedTok * s.pIn * 0.1 / 1e6, cOut = s.outTok * s.pOut / 1e6, per = cIn + cCache + cOut;
      const day = 10 ** s.perDay, pct = x => (x / per * 100).toFixed(0);
      out.innerHTML = `<div style="display:flex;height:22px;border-radius:8px;overflow:hidden;margin:10px 0">
        <div style="width:${pct(cIn)}%;background:${C.c[0]}" title="fresh input"></div><div style="width:${pct(cCache)}%;background:${C.c[2]}" title="cached input"></div><div style="width:${pct(cOut)}%;background:${C.c[1]}" title="output"></div></div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px">
        <div><small style="color:${C.muted}">Per request</small><br><b style="font-size:20px">${money(per)}</b></div>
        <div><small style="color:${C.muted}">Per 1,000 requests</small><br><b style="font-size:20px">${money(per * 1000)}</b></div>
        <div><small style="color:${C.muted}">Per month at ${reqFmt(s.perDay)}/day</small><br><b style="font-size:20px">${money(per * day * 30)}</b></div></div>
        <p style="margin:8px 0 0;font-size:13px"><span style="color:${C.c[0]}">■</span> fresh input ${pct(cIn)}% &nbsp; <span style="color:${C.c[2]}">■</span> cached input ${pct(cCache)}% &nbsp; <span style="color:${C.c[1]}">■</span> output ${pct(cOut)}%</p>`;
      note.textContent = cOut > cIn + cCache ? 'Output dominates: cap max_tokens, ask for shorter answers, or use a smaller model for drafting.' : 'Input dominates: cache the stable prefix, send fewer retrieved chunks, or summarise history.';
    }
    V.slider(ctr, 'Input tokens', 100, 20000, 100, s.inTok, v => { s.inTok = v; draw(); });
    V.slider(ctr, 'Cached share %', 0, 95, 5, s.cached, v => { s.cached = v; draw(); });
    V.slider(ctr, 'Output tokens', 50, 4000, 50, s.outTok, v => { s.outTok = v; draw(); });
    V.slider(ctr, 'Input $ / 1M', 0.1, 15, 0.1, s.pIn, v => { s.pIn = v; draw(); }, v => v.toFixed(1));
    V.slider(ctr, 'Output $ / 1M', 0.4, 75, 0.2, s.pOut, v => { s.pOut = v; draw(); }, v => v.toFixed(1));
    V.slider(ctr, 'Requests / day', 2, 6, 0.1, s.perDay, v => { s.perDay = v; draw(); }, reqFmt);
    draw();
  };

  /* ---------- Latency distribution with percentiles ---------- */
  A.viz.latency = el => {
    V.title(el, 'Latency distribution: mean vs P50, P95, P99');
    const cv = V.canvas(el, 680, 260), ctr = V.ctrls(el), note = V.note(el);
    let sigma = 0.5, slow = 5;
    function draw() {
      const C = V.colors(), r = V.rng(11), xs = [];
      for (let i = 0; i < 4000; i++) {
        let t = 1.6 * Math.exp(V.gauss(r) * sigma);                       // log-normal body
        if (r() * 100 < slow) t += 4 + r() * 10;                           // a slow tail: retries, long outputs, provider queueing
        xs.push(t);
      }
      xs.sort((a, b) => a - b);
      const q = p => xs[Math.min(xs.length - 1, Math.floor(p * xs.length))], mean = xs.reduce((s, x) => s + x, 0) / xs.length;
      const T = 16, bins = 64, counts = new Array(bins).fill(0);
      xs.forEach(x => { if (x < T) counts[Math.floor(x / T * bins)]++; });
      cv.clear();
      const ax = V.axes(cv, [0, T], [0, Math.max(...counts) * 1.15], 34, { x: 'seconds', y: 'requests' });
      counts.forEach((n, i) => { cv.ctx.fillStyle = C.c[0] + 'aa'; const x0 = ax.X(i * T / bins); cv.ctx.fillRect(x0, ax.Y(n), ax.X((i + 1) * T / bins) - x0 - 1, ax.Y(0) - ax.Y(n)); });
      const marks = [['P50', q(0.5), C.good], ['mean', mean, C.muted], ['P95', q(0.95), C.c[1]], ['P99', q(0.99), C.bad]];
      marks.forEach(([lab, x, col], i) => { if (x > T) return; V.line(cv.ctx, ax.X(x), 14, ax.X(x), ax.Y(0), col, 2, lab === 'mean' ? [5, 4] : null); V.text(cv.ctx, `${lab} ${x.toFixed(1)}s`, ax.X(x) + 4, 18 + i * 15, col, 11, 'left', 'bold'); });
      note.innerHTML = `P50 <b>${q(0.5).toFixed(1)} s</b> · mean <b>${mean.toFixed(1)} s</b> · P95 <b>${q(0.95).toFixed(1)} s</b> · P99 <b>${q(0.99).toFixed(1)} s</b>. One request in twenty waits at least the P95.`;
    }
    V.slider(ctr, 'Spread', 0.2, 1.1, 0.05, sigma, v => { sigma = v; draw(); });
    V.slider(ctr, 'Slow requests %', 0, 20, 1, slow, v => { slow = v; draw(); });
    draw();
  };

  /* ---------- Static vs continuous batching ---------- */
  A.viz.batching = el => {
    V.title(el, 'Static vs continuous batching: 4 GPU slots, 12 requests of different lengths');
    const cv = V.canvas(el, 680, 300), ctr = V.ctrls(el), note = V.note(el);
    let seed = 3;
    function schedule(lens, continuous) {
      const slots = [[], [], [], []], free = [0, 0, 0, 0]; let i = 0;
      if (!continuous) {
        let t = 0;
        while (i < lens.length) {                                  // a batch starts together and ends with its longest request
          const batch = lens.slice(i, i + 4), longest = Math.max(...batch);
          batch.forEach((L, k) => slots[k].push([t, L, i + k])); i += batch.length; t += longest;
        }
        return { slots, end: t };
      }
      while (i < lens.length) {                                    // any slot that frees up takes the next waiting request
        const k = free.indexOf(Math.min(...free));
        slots[k].push([free[k], lens[i], i]); free[k] += lens[i]; i++;
      }
      return { slots, end: Math.max(...free) };
    }
    function draw() {
      const C = V.colors(), r = V.rng(seed), lens = Array.from({ length: 12 }, () => 2 + Math.floor(r() * (r() < 0.25 ? 18 : 7)));
      const S = schedule(lens, false), Cc = schedule(lens, true), work = lens.reduce((a, b) => a + b, 0);
      const maxT = Math.max(S.end, Cc.end), X = t => 120 + t / maxT * 545; cv.clear();
      [[S, 'Static', 20], [Cc, 'Continuous', 160]].forEach(([res, label, y0]) => {
        V.text(cv.ctx, label, 10, y0 + 50, C.text, 13, 'left', 'bold');
        V.text(cv.ctx, `done at t=${res.end}`, 10, y0 + 68, C.muted, 11);
        res.slots.forEach((row, k) => {
          const y = y0 + k * 30;
          cv.ctx.fillStyle = C.border; cv.ctx.fillRect(X(0), y, X(res.end) - X(0), 24);            // idle slot time shows through in grey
          row.forEach(([t, L, id]) => { cv.ctx.fillStyle = C.c[id % C.c.length]; cv.ctx.fillRect(X(t) + 1, y + 1, X(t + L) - X(t) - 2, 22); V.text(cv.ctx, 'R' + (id + 1), X(t) + 5, y + 12, '#fff', 10, 'left', 'bold'); });
        });
      });
      const uS = work / (S.end * 4), uC = work / (Cc.end * 4);
      note.innerHTML = `Same 12 requests. Static batching finishes at <b>t=${S.end}</b> with <b>${Math.round(uS * 100)}%</b> slot utilisation (grey = slots waiting for the longest request in their batch). Continuous batching finishes at <b>t=${Cc.end}</b> with <b>${Math.round(uC * 100)}%</b> utilisation.`;
    }
    V.btn(ctr, 'New request lengths', () => { seed++; draw(); });
    draw();
  };

  /* ---------- GPU vs API break-even ---------- */
  A.viz.breakeven = el => {
    V.title(el, 'Self-hosted cost per 1M tokens vs an API price (illustrative)');
    const cv = V.canvas(el, 680, 260), ctr = V.ctrls(el), note = V.note(el);
    const s = { gpu: 4, tps: 2500, api: 2 };
    function draw() {
      const C = V.colors(), cost = u => s.gpu / (s.tps * 3600 * u) * 1e6;
      const yMax = Math.max(s.api * 3, cost(1) * 2);
      cv.clear();
      const ax = V.axes(cv, [0.05, 1], [0, yMax], 40, { x: 'GPU utilisation', y: '$ per 1M tokens' });
      cv.ctx.beginPath(); for (let u = 0.05; u <= 1.0001; u += 0.01) { const y = ax.Y(Math.min(yMax, cost(u))); u === 0.05 ? cv.ctx.moveTo(ax.X(u), y) : cv.ctx.lineTo(ax.X(u), y); }
      cv.ctx.strokeStyle = C.c[0]; cv.ctx.lineWidth = 2.5; cv.ctx.stroke();
      V.line(cv.ctx, ax.X(0.05), ax.Y(s.api), ax.X(1), ax.Y(s.api), C.c[1], 2, [6, 4]);
      V.text(cv.ctx, 'API', ax.X(1) - 4, ax.Y(s.api) - 9, C.c[1], 11, 'right', 'bold');
      V.text(cv.ctx, 'self-hosted', ax.X(0.6), Math.max(20, ax.Y(Math.min(yMax, cost(0.6))) - 12), C.c[0], 11, 'left', 'bold');
      const be = s.gpu / (s.tps * 3600 * s.api) * 1e6;               // utilisation where both cost the same
      if (be <= 1) { V.line(cv.ctx, ax.X(be), ax.Y(0), ax.X(be), ax.Y(s.api), C.good, 1.5, [3, 3]); V.dot(cv.ctx, ax.X(be), ax.Y(s.api), 5, C.good); }
      [0.25, 0.5, 0.75].forEach(u => V.text(cv.ctx, Math.round(u * 100) + '%', ax.X(u), ax.Y(0) + 14, C.muted, 10, 'center'));
      note.innerHTML = be <= 1
        ? `Break-even at <b>${Math.round(be * 100)}%</b> average utilisation. At 100% the GPU costs <b>${money(cost(1))}</b> per 1M tokens; at 20% (nights, weekends, spiky traffic) it costs <b>${money(cost(0.2))}</b>. Add engineering time before deciding.`
        : `Even at 100% utilisation the GPU costs <b>${money(cost(1))}</b> per 1M tokens, more than the API's ${money(s.api)}. The API wins at these numbers.`;
    }
    V.slider(ctr, 'GPU $ / hour', 0.5, 12, 0.1, s.gpu, v => { s.gpu = v; draw(); }, v => v.toFixed(1));
    V.slider(ctr, 'Tokens / s per GPU', 200, 20000, 100, s.tps, v => { s.tps = v; draw(); });
    V.slider(ctr, 'API $ / 1M tokens', 0.1, 20, 0.1, s.api, v => { s.api = v; draw(); }, v => v.toFixed(1));
    draw();
  };

  /* ---------- PII redaction playground ---------- */
  A.viz.pii = el => {
    V.title(el, 'PII redaction: pattern-based detectors (edit the text)');
    const ta = V.h('textarea', { rows: 5, style: 'width:100%;box-sizing:border-box;font:inherit;padding:10px;border-radius:12px;border:1px solid var(--border);background:var(--panel);color:var(--text)' });
    ta.value = 'Hi, I am Sara Haddad. Call me on +965 5555 0123 or email sara.haddad@example.com.\nRefund to IBAN KW81CBKU0000000000001234560101, card 4111 1111 1111 1111.\nLogin came from 203.0.113.42 on 2026-12-01.';
    const ctr = V.ctrls(el), out = V.h('div', { style: 'margin-top:10px;padding:12px;border-radius:12px;background:var(--panel-2);white-space:pre-wrap;line-height:1.7' }), note = V.note(el);
    el.append(ta, out, note);
    // Luhn check keeps random 16-digit numbers from being flagged as cards
    const luhn = d => { let s = 0, alt = false; for (let i = d.length - 1; i >= 0; i--) { let n = +d[i]; if (alt) { n *= 2; if (n > 9) n -= 9; } s += n; alt = !alt; } return s % 10 === 0; };
    const det = {
      EMAIL: { on: true, re: /[\w.+-]+@[\w-]+\.[\w.-]+/g },
      PHONE: { on: true, re: /\+?\d[\d ()-]{7,}\d/g, ok: m => !/^\d{4}-\d{2}-\d{2}$/.test(m) && m.replace(/\D/g, '').length <= 15 && m.replace(/\D/g, '').length >= 8 },   // skip ISO dates
      IBAN: { on: true, re: /\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b/g },
      CARD: { on: true, re: /\b(?:\d[ -]?){13,19}\b/g, ok: m => luhn(m.replace(/\D/g, '')) },
      IP: { on: true, re: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g },
      NAME: { on: true, re: /\b(?:Sara Haddad|Omar Khalil|Lina Saleh)\b/g },   // stand-in for an NER model
    };
    const order = ['EMAIL', 'IBAN', 'CARD', 'IP', 'PHONE', 'NAME'];
    function draw() {
      const C = V.colors(); let text = V.esc(ta.value); const found = {};
      order.forEach(k => {
        const d = det[k]; if (!d.on) return;
        text = text.replace(d.re, m => {
          if (m.includes('<span') || (d.ok && !d.ok(m))) return m;
          found[k] = (found[k] || 0) + 1;
          return `<span style="background:${C.accent}22;color:${C.accent};font-weight:700;border-radius:6px;padding:0 4px">[${k}]</span>`;
        });
      });
      out.innerHTML = text;
      const list = Object.entries(found).map(([k, n]) => `${n} ${k}`).join(', ');
      note.innerHTML = list ? `Redacted: <b>${list}</b>. Patterns catch structured identifiers; names and addresses need an NER model (here a fixed list stands in for one).` : 'Nothing redacted: switch some detectors on.';
    }
    order.forEach(k => V.check(ctr, k, true, c => { det[k].on = c; draw(); }));
    ta.addEventListener('input', draw);
    draw();
  };
})();
