/* System-design visualizations: token bucket, load balancing, consistent hashing. */
(function () {
  const A = window.ATLAS, V = A.vu;

  /* ---- Token bucket rate limiter ---- */
  A.viz.tokenBucket = el => {
    V.title(el, 'Token bucket rate limiter: send bursts and watch tokens drain/refill');
    const cv = V.canvas(el, 680, 230), ctr = V.ctrls(el), note = V.note(el);
    let cap = 10, rate = 2, tokens = 10, last = performance.now(), log = []; // log: {t, ok}
    V.slider(ctr, 'Capacity', 1, 30, 1, cap, v => { cap = v; tokens = Math.min(tokens, cap); });
    V.slider(ctr, 'Refill /s', 0.5, 10, 0.5, rate, v => rate = v);
    const send = n => { for (let k = 0; k < n; k++) { const ok = tokens >= 1; if (ok) tokens -= 1; log.push({ t: performance.now(), ok }); } };
    V.btn(ctr, 'Send 1 request', () => send(1));
    V.btn(ctr, 'Burst ×15', () => send(15), true);
    let auto = false; V.check(ctr, 'Steady 4 req/s', false, c => auto = c);
    let acc = 0;
    V.loop(now => {
      const dt = (now - last) / 1000; last = now;
      tokens = Math.min(cap, tokens + rate * dt);
      if (auto) { acc += dt * 4; while (acc >= 1) { send(1); acc--; } }
      log = log.filter(e => now - e.t < 8000);
      const C = V.colors(), { ctx } = cv; cv.clear();
      // bucket
      const bx = 40, by = 30, bw = 120, bh = 170;
      ctx.strokeStyle = C.text; ctx.lineWidth = 2; ctx.strokeRect(bx, by, bw, bh);
      const fh = bh * tokens / cap; ctx.fillStyle = C.c[0] + '99'; ctx.fillRect(bx + 2, by + bh - fh, bw - 4, fh);
      V.text(ctx, tokens.toFixed(1) + ' / ' + cap + ' tokens', bx + bw / 2, by + bh + 16, C.text, 12, 'center', 'bold');
      V.text(ctx, '+' + rate + ' tokens/s', bx + bw / 2, by - 12, C.muted, 11, 'center');
      // timeline
      const tx = 210, tw = 450;
      V.text(ctx, 'Requests in the last 8 s (green = allowed, red = 429 Too Many Requests)', tx, 22, C.muted, 11);
      V.line(ctx, tx, 130, tx + tw, 130, C.faint, 1);
      log.forEach((e, k) => { const x = tx + tw - (now - e.t) / 8000 * tw; V.dot(ctx, x, e.ok ? 110 : 150, 5, e.ok ? C.good : C.bad); });
      const ok = log.filter(e => e.ok).length;
      note.innerHTML = `Allowed <b>${ok}</b>, rejected <b>${log.length - ok}</b> in the last 8 s. The bucket permits bursts up to <b>capacity</b> while enforcing the long-run average <b>refill rate</b>.`;
    });
  };

  /* ---- Load balancing algorithms ---- */
  A.viz.lbSim = el => {
    V.title(el, 'Load balancer: compare algorithms on servers with different speeds');
    const cv = V.canvas(el, 680, 260), ctr = V.ctrls(el), note = V.note(el);
    let algo = 'rr', rrIdx = 0, served = 0, totalLat = 0;
    const speeds = [1, 1, 0.4, 2]; // relative processing speed per server
    let servers, reqs;
    const reset = () => { servers = speeds.map((s, k) => ({ s, q: [], done: 0, k })); reqs = []; served = 0; totalLat = 0; rrIdx = 0; };
    reset();
    V.select(ctr, 'Algorithm', [['rr', 'Round robin'], ['random', 'Random'], ['least', 'Least connections'], ['p2c', 'Power of two choices']], algo, v => { algo = v; reset(); });
    let rate = 3; V.slider(ctr, 'Arrivals /s', 1, 7, 0.5, rate, v => rate = v);
    V.btn(ctr, 'Reset', reset, true);
    const r = V.rng(7);
    function pick() {
      if (algo === 'rr') return servers[rrIdx++ % servers.length];
      if (algo === 'random') return servers[Math.floor(r() * servers.length)];
      if (algo === 'least') return servers.reduce((a, b) => b.q.length < a.q.length ? b : a);
      const a = servers[Math.floor(r() * 4)], b = servers[Math.floor(r() * 4)]; return a.q.length <= b.q.length ? a : b;
    }
    let last = performance.now(), acc = 0;
    V.loop(now => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      acc += dt * rate;
      while (acc >= 1) { acc--; const s = pick(); s.q.push({ born: now, work: 1 }); }
      servers.forEach(s => {
        if (s.q.length) { s.q[0].work -= dt * s.s; if (s.q[0].work <= 0) { const j = s.q.shift(); s.done++; served++; totalLat += (now - j.born) / 1000; } }
      });
      const C = V.colors(), { ctx } = cv; cv.clear();
      V.text(ctx, 'LB', 60, 130, C.text, 16, 'center', 'bold'); V.dot(ctx, 60, 130, 26, 'transparent', C.accent);
      servers.forEach((s, k) => {
        const y = 40 + k * 60;
        V.line(ctx, 86, 130, 200, y, C.border, 1.2);
        ctx.fillStyle = C.panel; ctx.strokeStyle = C.c[k]; ctx.lineWidth = 2; ctx.fillRect(200, y - 18, 110, 36); ctx.strokeRect(200, y - 18, 110, 36);
        V.text(ctx, `Server ${k + 1}`, 255, y - 5, C.text, 12, 'center', 'bold');
        V.text(ctx, `speed ×${s.s}`, 255, y + 9, C.muted, 10.5, 'center');
        s.q.slice(0, 22).forEach((j, n) => { ctx.fillStyle = n === 0 ? C.c[k] : C.c[k] + '66'; ctx.fillRect(322 + n * 15, y - 8, 12, 16); });
        V.text(ctx, `queue ${s.q.length} · done ${s.done}`, 660, y + 22, C.muted, 10.5, 'right');
      });
      note.innerHTML = `Served <b>${served}</b> · mean latency <b>${served ? (totalLat / served).toFixed(2) : 'n/a'} s</b>. Round robin ignores the slow server (speed ×0.4) so its queue explodes; least-connections and power-of-two-choices adapt to real load.`;
    });
  };

  /* ---- Consistent hashing ring ---- */
  A.viz.consistentHash = el => {
    V.title(el, 'Consistent hashing: add/remove nodes and see how few keys move');
    const cv = V.canvas(el, 680, 330), ctr = V.ctrls(el), note = V.note(el);
    const hash = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
    let nodes = ['A', 'B', 'C'], vnodes = 3, prev = null, moved = 0;
    const keys = Array.from({ length: 60 }, (_, k) => 'key' + k);
    function ring() { const pts = []; nodes.forEach(n => { for (let v = 0; v < vnodes; v++) pts.push({ n, p: hash(n + '#' + v) }); }); return pts.sort((a, b) => a.p - b.p); }
    function owner(pts, kp) { for (const pt of pts) if (pt.p >= kp) return pt.n; return pts[0].n; }
    function draw() {
      const pts = ring(), C = V.colors(), { ctx } = cv; cv.clear();
      const cx = 200, cy = 165, R = 130;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.strokeStyle = C.border; ctx.lineWidth = 3; ctx.stroke();
      const col = n => C.c[n.charCodeAt(0) % 7];
      const ang = p => p * Math.PI * 2 - Math.PI / 2;
      const map = {}; keys.forEach(k => map[k] = owner(pts, hash(k)));
      moved = prev ? keys.filter(k => prev[k] !== map[k]).length : 0;
      keys.forEach(k => { const a = ang(hash(k)); V.dot(ctx, cx + Math.cos(a) * (R - 16), cy + Math.sin(a) * (R - 16), 3.5, col(map[k]), prev && prev[k] !== map[k] ? C.text : null); });
      pts.forEach(pt => { const a = ang(pt.p); V.dot(ctx, cx + Math.cos(a) * R, cy + Math.sin(a) * R, 8, col(pt.n)); V.text(ctx, pt.n, cx + Math.cos(a) * (R + 18), cy + Math.sin(a) * (R + 18), C.text, 12, 'center', 'bold'); });
      const counts = {}; Object.values(map).forEach(n => counts[n] = (counts[n] || 0) + 1);
      nodes.forEach((n, k) => { ctx.fillStyle = col(n); ctx.fillRect(420, 40 + k * 28, (counts[n] || 0) * 6, 18); V.text(ctx, `${n}: ${counts[n] || 0} keys`, 420 + (counts[n] || 0) * 6 + 8, 49 + k * 28, C.text, 12); });
      V.text(ctx, 'Keys per node', 420, 22, C.muted, 11);
      note.innerHTML = prev ? `<b>${moved}</b> of ${keys.length} keys moved (outlined). With naive <code>hash(key) % N</code>, changing N moves ~${Math.round(keys.length * (1 - 1 / Math.max(nodes.length, 2)))} keys.` : 'Each key belongs to the first node clockwise from its hash. Virtual nodes smooth out the distribution.';
      prev = map;
    }
    V.btn(ctr, '+ Add node', () => { const n = String.fromCharCode(65 + nodes.length); if (nodes.length < 7) nodes.push(n); draw(); });
    V.btn(ctr, '− Remove last', () => { if (nodes.length > 1) nodes.pop(); draw(); }, true);
    V.slider(ctr, 'Virtual nodes', 1, 20, 1, vnodes, v => { vnodes = v; prev = null; draw(); });
    draw();
  };

  /* ---- CAP / consistency: replication lag demo ---- */
  A.viz.replication = el => {
    V.title(el, 'Replication lag: why "read your own writes" breaks with async replicas');
    const cv = V.canvas(el, 680, 200), ctr = V.ctrls(el), note = V.note(el);
    let lag = 1.5, mode = 'async', primary = 0, replica = 0, pending = [], reads = [];
    V.slider(ctr, 'Replica lag (s)', 0, 4, 0.25, lag, v => lag = v);
    V.select(ctr, 'Replication', [['async', 'Asynchronous'], ['sync', 'Synchronous (wait for replica)']], mode, v => mode = v);
    V.btn(ctr, 'Write x = x+1', () => { primary++; if (mode === 'sync') replica = primary; else pending.push({ v: primary, at: performance.now() + lag * 1000 }); });
    V.btn(ctr, 'Read from replica', () => reads.push({ t: performance.now(), v: replica, want: primary }), true);
    V.loop(now => {
      pending = pending.filter(p => { if (p.at <= now) { replica = Math.max(replica, p.v); return false; } return true; });
      reads = reads.filter(r => now - r.t < 6000);
      const C = V.colors(), { ctx } = cv; cv.clear();
      [['Primary', primary, 120], ['Replica', replica, 520]].forEach(([n, v, x], k) => {
        ctx.fillStyle = C.panel; ctx.strokeStyle = C.c[k]; ctx.lineWidth = 2; ctx.fillRect(x - 70, 50, 140, 70); ctx.strokeRect(x - 70, 50, 140, 70);
        V.text(ctx, n, x, 70, C.text, 13, 'center', 'bold'); V.text(ctx, 'x = ' + v, x, 98, C.text, 18, 'center');
      });
      pending.forEach(p => { const f = 1 - (p.at - now) / (lag * 1000); V.dot(ctx, 190 + f * 260, 85, 7, C.c[4]); });
      const last = reads[reads.length - 1];
      if (last) note.innerHTML = last.v === last.want ? `Last read returned <b>x=${last.v}</b>: up to date ✓` : `Last read returned <b>x=${last.v}</b> but the primary had <b>x=${last.want}</b>: a <b>stale read</b>. Sync replication fixes it at the cost of write latency/availability (the CAP/PACELC trade-off).`;
      else note.innerHTML = 'Write a few times then immediately read from the replica.';
    });
  };
})();
