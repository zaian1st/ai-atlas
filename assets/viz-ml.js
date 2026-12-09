/* Classical ML visualizations. Every algorithm is implemented from scratch (tiny, readable). */
(function () {
  const A = window.ATLAS, V = A.vu;

  /* ---------- shared 2-D datasets in [0,1]^2 ---------- */
  function dataset(kind, n = 160, seed = 3, noise = 0.08) {
    const r = V.rng(seed), g = () => V.gauss(r) * noise, pts = [];
    for (let i = 0; i < n; i++) {
      const y = i % 2; let x1, x2;
      if (kind === 'blobs') { x1 = (y ? 0.68 : 0.32) + g() * 1.6; x2 = (y ? 0.62 : 0.38) + g() * 1.6; }
      else if (kind === 'moons') { const t = r() * Math.PI; x1 = y ? 0.5 + 0.28 * Math.cos(t) - 0.14 : 0.5 - 0.28 * Math.cos(t) + 0.14; x2 = y ? 0.42 + 0.28 * Math.sin(t) : 0.58 - 0.28 * Math.sin(t); x1 += g(); x2 += g(); }
      else if (kind === 'circles') { const t = r() * 7, rad = y ? 0.14 : 0.36; x1 = 0.5 + rad * Math.cos(t) + g() * 0.7; x2 = 0.5 + rad * Math.sin(t) + g() * 0.7; }
      else { /* xor */ x1 = r(); x2 = r(); const yy = (x1 > 0.5) !== (x2 > 0.5) ? 1 : 0; pts.push({ x: [x1, x2], y: yy }); continue; }
      pts.push({ x: [x1, x2], y });
    }
    return pts;
  }
  A.ml = { dataset };

  /** Paint a probability field p(x)∈[0,1] as a two-colour background. */
  function paintField(cv, prob, cell = 5) {
    const C = V.colors(), { ctx, w, h } = cv;
    for (let px = 0; px < w; px += cell) for (let py = 0; py < h; py += cell) {
      const p = prob([(px + cell / 2) / w, 1 - (py + cell / 2) / h]);
      ctx.fillStyle = V.mix(C.c[0], C.c[1], p); ctx.globalAlpha = 0.28 + Math.abs(p - 0.5) * 0.5;
      ctx.fillRect(px, py, cell, cell);
    }
    ctx.globalAlpha = 1;
  }
  function drawPts(cv, pts, highlight) {
    const C = V.colors();
    pts.forEach((p, i) => V.dot(cv.ctx, p.x[0] * cv.w, (1 - p.x[1]) * cv.h, highlight && highlight.has(i) ? 6 : 4.2, C.c[p.y], C.text === '#e6eaf2' ? '#0d111a' : '#fff'));
  }

  /* ---------- Linear regression via gradient descent ---------- */
  A.viz.linreg = el => {
    V.title(el, 'Linear regression by gradient descent: click to add points');
    const flex = V.h('div', { class: 'flex' }); el.append(flex);
    const a = V.h('div'), b = V.h('div'); flex.append(a, b);
    const cv = V.canvas(a, 420, 300), lc = V.canvas(b, 260, 300);
    const ctr = V.ctrls(el), note = V.note(el);
    const r = V.rng(5);
    let pts = Array.from({ length: 25 }, () => { const x = r(); return [x, 0.2 + 0.6 * x + V.gauss(r) * 0.07]; });
    let w = -0.3, bias = 0.9, lr = 0.5, losses = [], running = false, epoch = 0;
    const loss = () => pts.reduce((s, [x, y]) => s + (w * x + bias - y) ** 2, 0) / pts.length;
    function step() {
      // dL/dw = 2/n Σ (ŷ - y)·x ;  dL/db = 2/n Σ (ŷ - y)
      let gw = 0, gb = 0; pts.forEach(([x, y]) => { const e = w * x + bias - y; gw += 2 * e * x / pts.length; gb += 2 * e / pts.length; });
      w -= lr * gw; bias -= lr * gb; epoch++; losses.push(loss()); if (losses.length > 200) losses.shift();
    }
    function draw() {
      const C = V.colors(); cv.clear(); lc.clear();
      const ax = V.axes(cv, [0, 1], [0, 1.2], 30, { x: 'x', y: 'y' });
      pts.forEach(([x, y]) => { const yh = w * x + bias; V.line(cv.ctx, ax.X(x), ax.Y(y), ax.X(x), ax.Y(yh), C.bad + '88', 1); V.dot(cv.ctx, ax.X(x), ax.Y(y), 4.5, C.c[0]); });
      V.line(cv.ctx, ax.X(0), ax.Y(bias), ax.X(1), ax.Y(w + bias), C.c[1], 2.5);
      const L = V.axes(lc, [0, Math.max(20, losses.length)], [0, Math.max(0.05, ...losses)], 30, { x: 'epoch', y: 'MSE' });
      lc.ctx.beginPath(); losses.forEach((l, k) => k ? lc.ctx.lineTo(L.X(k), L.Y(l)) : lc.ctx.moveTo(L.X(k), L.Y(l)));
      lc.ctx.strokeStyle = C.c[2]; lc.ctx.lineWidth = 2; lc.ctx.stroke();
      note.innerHTML = `ŷ = <b>${w.toFixed(3)}</b>·x + <b>${bias.toFixed(3)}</b> · MSE = <b>${loss().toFixed(4)}</b> · epoch ${epoch}. Red lines are residuals; GD nudges w and b against the gradient of the mean squared error. Try lr ≥ 1.0 to see divergence.`;
    }
    cv.cv.addEventListener('pointerdown', e => { const p = cv.pos(e); pts.push([(p.x - 30) / (cv.w - 42), (cv.h - 30 - p.y) / (cv.h - 42) * 1.2]); draw(); });
    V.slider(ctr, 'Learning rate', 0.01, 1.2, 0.01, lr, v => lr = v);
    V.btn(ctr, 'Step', () => { step(); draw(); });
    const play = V.btn(ctr, '▶ Run', () => { running = !running; play.textContent = running ? '❚❚ Pause' : '▶ Run'; }, true);
    V.btn(ctr, 'Closed form (normal eq.)', () => {
      const n = pts.length, mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n;
      w = pts.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0) / pts.reduce((s, [x]) => s + (x - mx) ** 2, 0); bias = my - w * mx; losses.push(loss()); draw();
    }, true);
    V.btn(ctr, 'Reset', () => { w = -0.3; bias = 0.9; losses = []; epoch = 0; draw(); }, true);
    V.btn(ctr, 'Clear points', () => { pts = []; draw(); }, true);
    let t0 = 0; V.loop(t => { if (running && t - t0 > 60 && pts.length) { t0 = t; step(); draw(); } });
    draw();
  };

  /* ---------- Polynomial fit: under/overfitting ---------- */
  A.viz.polyfit = el => {
    V.title(el, 'Bias-variance: polynomial degree vs train/test error');
    const cv = V.canvas(el, 680, 300), ctr = V.ctrls(el), note = V.note(el);
    const r = V.rng(11), f = x => Math.sin(2 * Math.PI * x) * 0.4 + 0.5;
    const mk = n => Array.from({ length: n }, () => { const x = r(); return [x, f(x) + V.gauss(r) * 0.08]; });
    let train = mk(14), test = mk(40), deg = 3, lambda = 0;
    function fit(d, lam) {
      // Ridge normal equations (XᵀX + λI)θ = Xᵀy solved with Gaussian elimination
      const n = d + 1, M = Array.from({ length: n }, () => Array(n + 1).fill(0));
      train.forEach(([x, y]) => { const p = Array.from({ length: n }, (_, k) => (2 * x - 1) ** k); for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) M[i][j] += p[i] * p[j]; M[i][n] += p[i] * y; } });
      for (let i = 1; i < n; i++) M[i][i] += lam + 1e-9;
      for (let c = 0; c < n; c++) { let piv = c; for (let r2 = c + 1; r2 < n; r2++) if (Math.abs(M[r2][c]) > Math.abs(M[piv][c])) piv = r2; [M[c], M[piv]] = [M[piv], M[c]];
        for (let r2 = 0; r2 < n; r2++) if (r2 !== c) { const k = M[r2][c] / M[c][c]; for (let j = c; j <= n; j++) M[r2][j] -= k * M[c][j]; } }
      const th = M.map((row, i) => row[n] / row[i]);
      return x => th.reduce((s, t, k) => s + t * (2 * x - 1) ** k, 0);
    }
    function draw() {
      const C = V.colors(), g = fit(deg, lambda); cv.clear();
      const ax = V.axes(cv, [0, 1], [-0.1, 1.1], 30);
      cv.ctx.beginPath(); for (let k = 0; k <= 200; k++) { const x = k / 200; k ? cv.ctx.lineTo(ax.X(x), ax.Y(f(x))) : cv.ctx.moveTo(ax.X(x), ax.Y(f(x))); }
      cv.ctx.strokeStyle = C.faint; cv.ctx.setLineDash([5, 5]); cv.ctx.lineWidth = 1.5; cv.ctx.stroke(); cv.ctx.setLineDash([]);
      cv.ctx.save(); cv.ctx.beginPath(); cv.ctx.rect(30, 0, cv.w, cv.h - 30); cv.ctx.clip(); cv.ctx.beginPath();
      for (let k = 0; k <= 300; k++) { const x = k / 300; k ? cv.ctx.lineTo(ax.X(x), ax.Y(g(x))) : cv.ctx.moveTo(ax.X(x), ax.Y(g(x))); }
      cv.ctx.strokeStyle = C.c[1]; cv.ctx.lineWidth = 2.5; cv.ctx.stroke(); cv.ctx.restore();
      test.forEach(([x, y]) => V.dot(cv.ctx, ax.X(x), ax.Y(y), 3, C.c[2] + 'aa'));
      train.forEach(([x, y]) => V.dot(cv.ctx, ax.X(x), ax.Y(y), 5, C.c[0]));
      const mse = s => s.reduce((a, [x, y]) => a + (g(x) - y) ** 2, 0) / s.length;
      const tr = mse(train), te = mse(test);
      note.innerHTML = `Train MSE <b>${tr.toFixed(4)}</b> · Test MSE <b>${te.toFixed(4)}</b>: ${deg <= 1 ? '<b>underfitting</b> (high bias)' : te > tr * 3 && te > 0.012 ? '<b>overfitting</b> (high variance); try λ > 0' : 'good balance'}. Blue = train, green = held-out test, dashed = true function.`;
    }
    V.slider(ctr, 'Degree', 0, 13, 1, deg, v => { deg = v; draw(); });
    V.slider(ctr, 'Ridge λ', 0, 1, 0.001, lambda, v => { lambda = v; draw(); }, v => v.toFixed(3));
    V.btn(ctr, 'Resample', () => { train = mk(14); draw(); }, true);
    draw();
  };

  /* ---------- k-NN decision boundary ---------- */
  A.viz.knn = el => {
    V.title(el, 'k-Nearest Neighbours: decision boundary vs k (click to add points, shift-click for class 2)');
    const cv = V.canvas(el, 680, 340), ctr = V.ctrls(el), note = V.note(el);
    let kind = 'moons', pts = dataset(kind, 120, 4, 0.1), k = 5, metric = 'euclid';
    function prob(x) {
      const d = pts.map(p => ({ y: p.y, d: metric === 'euclid' ? Math.hypot(p.x[0] - x[0], p.x[1] - x[1]) : Math.abs(p.x[0] - x[0]) + Math.abs(p.x[1] - x[1]) }));
      d.sort((a, b) => a.d - b.d); let s = 0; for (let i = 0; i < Math.min(k, d.length); i++) s += d[i].y; return s / Math.min(k, d.length);
    }
    function draw() {
      cv.clear(); paintField(cv, prob, 6); drawPts(cv, pts);
      const acc = pts.filter(p => (prob(p.x) > 0.5 ? 1 : 0) === p.y).length / pts.length;
      note.innerHTML = `k = <b>${k}</b> · training accuracy <b>${(acc * 100).toFixed(1)}%</b>. k=1 memorises every point (jagged boundary, overfits); large k smooths toward the majority class (underfits).`;
    }
    V.slider(ctr, 'k', 1, 51, 2, k, v => { k = v; draw(); });
    V.select(ctr, 'Distance', [['euclid', 'Euclidean (L2)'], ['manhattan', 'Manhattan (L1)']], metric, v => { metric = v; draw(); });
    V.select(ctr, 'Data', ['moons', 'circles', 'blobs', 'xor'], kind, v => { kind = v; pts = dataset(v, 120, 4, 0.1); draw(); });
    cv.cv.addEventListener('pointerdown', e => { const p = cv.pos(e); pts.push({ x: [p.x / cv.w, 1 - p.y / cv.h], y: e.shiftKey ? 1 : 0 }); draw(); });
    draw();
  };

  /* ---------- k-means ---------- */
  A.viz.kmeans = el => {
    V.title(el, 'k-means clustering: step through assign / update');
    const cv = V.canvas(el, 680, 340), ctr = V.ctrls(el), note = V.note(el);
    let K = 4, seed = 1, pts, cents, assign, phase, iter;
    function init() {
      const r = V.rng(seed); pts = [];
      const centers = Array.from({ length: 5 }, () => [0.15 + r() * 0.7, 0.15 + r() * 0.7]);
      for (let i = 0; i < 220; i++) { const c = centers[i % 5]; pts.push([c[0] + V.gauss(r) * 0.06, c[1] + V.gauss(r) * 0.06]); }
      // k-means++ seeding: pick next centroid with prob ∝ D(x)²
      cents = [pts[Math.floor(r() * pts.length)].slice()];
      while (cents.length < K) {
        const d = pts.map(p => Math.min(...cents.map(c => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2)));
        let t = r() * d.reduce((a, b) => a + b, 0), i = 0; while ((t -= d[i]) > 0) i++; cents.push(pts[i].slice());
      }
      assign = pts.map(() => -1); phase = 'assign'; iter = 0; draw();
    }
    const inertia = () => pts.reduce((s, p, i) => assign[i] < 0 ? s : s + (p[0] - cents[assign[i]][0]) ** 2 + (p[1] - cents[assign[i]][1]) ** 2, 0);
    function step() {
      if (phase === 'assign') { assign = pts.map(p => { let b = 0, bd = 9; cents.forEach((c, k) => { const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2; if (d < bd) { bd = d; b = k; } }); return b; }); phase = 'update'; }
      else { cents = cents.map((c, k) => { const m = pts.filter((_, i) => assign[i] === k); return m.length ? [m.reduce((s, p) => s + p[0], 0) / m.length, m.reduce((s, p) => s + p[1], 0) / m.length] : c; }); phase = 'assign'; iter++; }
      draw();
    }
    function draw() {
      const C = V.colors(); cv.clear();
      pts.forEach((p, i) => V.dot(cv.ctx, p[0] * cv.w, (1 - p[1]) * cv.h, 3.6, assign[i] < 0 ? C.faint : C.c[assign[i] % 7]));
      cents.forEach((c, k) => { const x = c[0] * cv.w, y = (1 - c[1]) * cv.h; cv.ctx.fillStyle = C.c[k % 7]; cv.ctx.strokeStyle = C.text; cv.ctx.lineWidth = 2; cv.ctx.beginPath(); cv.ctx.rect(x - 8, y - 8, 16, 16); cv.ctx.fill(); cv.ctx.stroke(); });
      note.innerHTML = `Iteration <b>${iter}</b> · next: <b>${phase === 'assign' ? 'assign each point to nearest centroid' : 'move each centroid to the mean of its points'}</b> · inertia (WCSS) = <b>${inertia().toFixed(3)}</b>. Seeded with k-means++.`;
    }
    V.slider(ctr, 'k', 2, 7, 1, K, v => { K = v; init(); });
    V.btn(ctr, 'Step', step);
    V.btn(ctr, 'Run 10', () => { for (let i = 0; i < 20; i++) step(); }, true);
    V.btn(ctr, 'New data', () => { seed++; init(); }, true);
    init();
  };

  /* ---------- Decision tree / Random forest (CART, Gini) ---------- */
  function buildTree(pts, depth, maxDepth, minLeaf, r, featSub) {
    const n = pts.length, p1 = pts.reduce((s, p) => s + p.y, 0) / (n || 1);
    if (depth >= maxDepth || n <= minLeaf || p1 === 0 || p1 === 1) return { leaf: true, p: p1, n };
    let best = null;
    const feats = featSub ? [Math.floor(r() * 2)] : [0, 1]; // random forest: random feature subset per split
    for (const f of feats) {
      const sorted = pts.slice().sort((a, b) => a.x[f] - b.x[f]);
      let l1 = 0, ln = 0; const tot1 = p1 * n;
      for (let i = 0; i < n - 1; i++) {
        l1 += sorted[i].y; ln++;
        if (sorted[i].x[f] === sorted[i + 1].x[f] || ln < minLeaf || n - ln < minLeaf) continue;
        const rn = n - ln, r1 = tot1 - l1;
        const gini = (ln * (1 - (l1 / ln) ** 2 - (1 - l1 / ln) ** 2) + rn * (1 - (r1 / rn) ** 2 - (1 - r1 / rn) ** 2)) / n; // weighted Gini impurity
        if (!best || gini < best.g) best = { g: gini, f, t: (sorted[i].x[f] + sorted[i + 1].x[f]) / 2 };
      }
    }
    if (!best) return { leaf: true, p: p1, n };
    const L = pts.filter(p => p.x[best.f] <= best.t), R = pts.filter(p => p.x[best.f] > best.t);
    return { f: best.f, t: best.t, l: buildTree(L, depth + 1, maxDepth, minLeaf, r, featSub), r: buildTree(R, depth + 1, maxDepth, minLeaf, r, featSub) };
  }
  const predictTree = (node, x) => node.leaf ? node.p : predictTree(x[node.f] <= node.t ? node.l : node.r, x);
  const countLeaves = n => n.leaf ? 1 : countLeaves(n.l) + countLeaves(n.r);

  A.viz.tree = (el, mode) => {
    const forest = mode === 'forest';
    V.title(el, forest ? 'Random forest: bagging + random feature splits smooth the boundary' : 'Decision tree (CART, Gini), axis-aligned splits');
    const cv = V.canvas(el, 680, 340), ctr = V.ctrls(el), note = V.note(el);
    let kind = 'moons', pts = dataset(kind, 200, 9, 0.11), maxDepth = forest ? 8 : 3, minLeaf = 2, nTrees = 25;
    function draw() {
      const r = V.rng(21); let model;
      if (!forest) { const t = buildTree(pts, 0, maxDepth, minLeaf, r, false); model = x => predictTree(t, x); var leaves = countLeaves(t); }
      else {
        const trees = Array.from({ length: nTrees }, () => { const boot = pts.map(() => pts[Math.floor(r() * pts.length)]); return buildTree(boot, 0, maxDepth, minLeaf, r, true); });
        model = x => trees.reduce((s, t) => s + predictTree(t, x), 0) / trees.length;
      }
      cv.clear(); paintField(cv, model, 5); drawPts(cv, pts);
      const test = dataset(kind, 300, 99, 0.11), acc = test.filter(p => (model(p.x) > 0.5 ? 1 : 0) === p.y).length / test.length;
      const trAcc = pts.filter(p => (model(p.x) > 0.5 ? 1 : 0) === p.y).length / pts.length;
      note.innerHTML = forest
        ? `<b>${nTrees}</b> trees, depth ≤ ${maxDepth} · train acc <b>${(trAcc * 100).toFixed(1)}%</b> · test acc <b>${(acc * 100).toFixed(1)}%</b>. Averaging many decorrelated deep trees cuts variance without adding much bias. Colour intensity = vote share.`
        : `depth ≤ <b>${maxDepth}</b>, ${leaves} leaves · train acc <b>${(trAcc * 100).toFixed(1)}%</b> · test acc <b>${(acc * 100).toFixed(1)}%</b>. Deep trees carve tiny boxes around noise → overfitting. Compare with the Random Forest page.`;
    }
    V.slider(ctr, 'Max depth', 1, 14, 1, maxDepth, v => { maxDepth = v; draw(); });
    V.slider(ctr, 'Min samples/leaf', 1, 30, 1, minLeaf, v => { minLeaf = v; draw(); });
    if (forest) V.slider(ctr, 'Trees', 1, 100, 1, nTrees, v => { nTrees = v; draw(); });
    V.select(ctr, 'Data', ['moons', 'circles', 'blobs', 'xor'], kind, v => { kind = v; pts = dataset(v, 200, 9, 0.11); draw(); });
    draw();
  };

  /* ---------- Gradient boosting on 1-D regression with stumps ---------- */
  A.viz.boosting = el => {
    V.title(el, 'Gradient boosting: each new tree fits the residuals of the ensemble so far');
    const flex = V.h('div', { class: 'flex' }); el.append(flex);
    const a = V.h('div'), b = V.h('div'); flex.append(a, b);
    const cv = V.canvas(a, 420, 280), rc = V.canvas(b, 260, 280), ctr = V.ctrls(el), note = V.note(el);
    const r = V.rng(8), f = x => 0.5 + 0.3 * Math.sin(6 * x) * x + 0.1 * (x > 0.6);
    const pts = Array.from({ length: 60 }, () => { const x = r(); return [x, f(x) + V.gauss(r) * 0.03]; }).sort((p, q) => p[0] - q[0]);
    let lr = 0.3, depth = 2, stages = [], base = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    function fitTree(res, d) { // regression tree minimising squared error, depth d
      const build = (idx, dd) => {
        const mean = idx.reduce((s, i) => s + res[i], 0) / idx.length;
        if (dd === 0 || idx.length < 4) return { v: mean };
        let best = null;
        for (let k = 1; k < idx.length; k++) {
          const L = idx.slice(0, k), R = idx.slice(k);
          const sse = s => { const m = s.reduce((a, i) => a + res[i], 0) / s.length; return s.reduce((a, i) => a + (res[i] - m) ** 2, 0); };
          const e = sse(L) + sse(R); if (!best || e < best.e) best = { e, k };
        }
        const t = (pts[idx[best.k - 1]][0] + pts[idx[best.k]][0]) / 2;
        return { t, l: build(idx.slice(0, best.k), dd - 1), r: build(idx.slice(best.k), dd - 1) };
      };
      return build(pts.map((_, i) => i), d);
    }
    const ev = (n, x) => n.v !== undefined ? n.v : ev(x <= n.t ? n.l : n.r, x);
    const F = x => stages.reduce((s, t) => s + lr * ev(t, x), base);
    function draw() {
      const C = V.colors(); cv.clear(); rc.clear();
      const ax = V.axes(cv, [0, 1], [0.1, 1], 30, { y: 'y' });
      pts.forEach(([x, y]) => V.dot(cv.ctx, ax.X(x), ax.Y(y), 3.5, C.c[0]));
      cv.ctx.beginPath(); for (let k = 0; k <= 300; k++) { const x = k / 300; k ? cv.ctx.lineTo(ax.X(x), ax.Y(F(x))) : cv.ctx.moveTo(ax.X(x), ax.Y(F(x))); }
      cv.ctx.strokeStyle = C.c[1]; cv.ctx.lineWidth = 2.5; cv.ctx.stroke();
      const res = pts.map(([x, y]) => y - F(x));
      const R = V.axes(rc, [0, 1], [-0.35, 0.35], 30, { y: 'residual' });
      V.line(rc.ctx, R.X(0), R.Y(0), R.X(1), R.Y(0), C.faint, 1, [4, 4]);
      pts.forEach(([x], i) => V.dot(rc.ctx, R.X(x), R.Y(res[i]), 3, C.c[2]));
      const mse = res.reduce((s, e) => s + e * e, 0) / res.length;
      note.innerHTML = `Stages: <b>${stages.length}</b> · train MSE <b>${mse.toFixed(5)}</b>. F<sub>m</sub>(x) = F<sub>m−1</sub>(x) + η·h<sub>m</sub>(x), where h<sub>m</sub> is fit to the residuals (the negative gradient of squared loss). Right panel: residuals the next tree will fit.`;
    }
    V.btn(ctr, '+ Add tree', () => { const res = pts.map(([x, y]) => y - F(x)); stages.push(fitTree(res, depth)); draw(); });
    V.btn(ctr, '+10 trees', () => { for (let i = 0; i < 10; i++) { const res = pts.map(([x, y]) => y - F(x)); stages.push(fitTree(res, depth)); } draw(); }, true);
    V.slider(ctr, 'Learning rate η', 0.05, 1, 0.05, lr, v => { lr = v; stages = []; draw(); });
    V.slider(ctr, 'Tree depth', 1, 4, 1, depth, v => { depth = v; stages = []; draw(); });
    V.btn(ctr, 'Reset', () => { stages = []; draw(); }, true);
    draw();
  };

  /* ---------- ROC / threshold & confusion matrix ---------- */
  A.viz.roc = el => {
    V.title(el, 'Classification threshold: confusion matrix, precision/recall, ROC');
    const flex = V.h('div', { class: 'flex' }); el.append(flex);
    const a = V.h('div'), b = V.h('div'); flex.append(a, b);
    const cv = V.canvas(a, 400, 260), rc = V.canvas(b, 260, 260), ctr = V.ctrls(el), out = V.h('div'); el.append(out);
    const r = V.rng(2);
    let sep = 1.5, thr = 0.5, scores;
    const gen = () => { scores = []; for (let i = 0; i < 400; i++) { const y = i % 4 === 0 ? 1 : 0; /* 25% positives: imbalanced */ const z = V.gauss(r) + (y ? sep : 0); scores.push({ y, s: 1 / (1 + Math.exp(-(z - sep / 2))) }); } };
    gen();
    function cm(t) { let tp = 0, fp = 0, tn = 0, fn = 0; scores.forEach(({ y, s }) => { const p = s >= t; if (p && y) tp++; else if (p) fp++; else if (y) fn++; else tn++; }); return { tp, fp, tn, fn }; }
    function draw() {
      const C = V.colors(); cv.clear(); rc.clear();
      const ax = V.axes(cv, [0, 1], [0, 1], 26, { x: 'predicted probability' });
      const bins = 25, h0 = Array(bins).fill(0), h1 = Array(bins).fill(0);
      scores.forEach(({ y, s }) => (y ? h1 : h0)[Math.min(bins - 1, Math.floor(s * bins))]++);
      const mx = Math.max(...h0, ...h1);
      for (let k = 0; k < bins; k++) {
        const x = ax.X(k / bins), bw = ax.X(1 / bins) - ax.X(0);
        cv.ctx.fillStyle = C.c[0] + '99'; cv.ctx.fillRect(x, ax.Y(h0[k] / mx), bw - 1, ax.Y(0) - ax.Y(h0[k] / mx));
        cv.ctx.fillStyle = C.c[1] + '99'; cv.ctx.fillRect(x, ax.Y(h1[k] / mx), bw - 1, ax.Y(0) - ax.Y(h1[k] / mx));
      }
      V.line(cv.ctx, ax.X(thr), 8, ax.X(thr), ax.Y(0), C.text, 2, [5, 3]);
      V.text(cv.ctx, 'threshold', ax.X(thr) + 4, 16, C.text, 11);
      const R = V.axes(rc, [0, 1], [0, 1], 26, { x: 'FPR', y: 'TPR' });
      const roc = []; for (let t = 1.001; t >= -0.001; t -= 0.01) { const m = cm(t); roc.push([m.fp / (m.fp + m.tn), m.tp / (m.tp + m.fn)]); }
      let auc = 0; for (let k = 1; k < roc.length; k++) auc += (roc[k][0] - roc[k - 1][0]) * (roc[k][1] + roc[k - 1][1]) / 2;
      rc.ctx.beginPath(); roc.forEach(([x, y], k) => k ? rc.ctx.lineTo(R.X(x), R.Y(y)) : rc.ctx.moveTo(R.X(x), R.Y(y))); rc.ctx.strokeStyle = C.c[2]; rc.ctx.lineWidth = 2.5; rc.ctx.stroke();
      V.line(rc.ctx, R.X(0), R.Y(0), R.X(1), R.Y(1), C.faint, 1, [4, 4]);
      const m = cm(thr), fpr = m.fp / (m.fp + m.tn), tpr = m.tp / (m.tp + m.fn);
      V.dot(rc.ctx, R.X(fpr), R.Y(tpr), 6, C.c[1], C.text); V.text(rc.ctx, 'AUC ' + auc.toFixed(3), R.X(0.55), R.Y(0.12), C.text, 12, 'left', 'bold');
      const prec = m.tp / (m.tp + m.fp || 1), f1 = 2 * prec * tpr / (prec + tpr || 1), acc = (m.tp + m.tn) / scores.length;
      out.innerHTML = `<div class="flex" style="margin-top:8px"><table class="matrix" style="flex:none"><tr><td></td><td><b>Pred +</b></td><td><b>Pred −</b></td></tr>
        <tr><td><b>Actual +</b></td><td style="background:${C.good}33">TP ${m.tp}</td><td style="background:${C.bad}22">FN ${m.fn}</td></tr>
        <tr><td><b>Actual −</b></td><td style="background:${C.bad}22">FP ${m.fp}</td><td style="background:${C.good}33">TN ${m.tn}</td></tr></table>
        <div class="viz-note">Accuracy <b>${(acc * 100).toFixed(1)}%</b> · Precision <b>${(prec * 100).toFixed(1)}%</b> · Recall/TPR <b>${(tpr * 100).toFixed(1)}%</b> · FPR <b>${(fpr * 100).toFixed(1)}%</b> · F1 <b>${f1.toFixed(3)}</b><br>
        Lowering the threshold raises recall but costs precision. With 25% positives, accuracy alone is misleading: "always negative" scores 75%.</div></div>`;
    }
    V.slider(ctr, 'Threshold', 0, 1, 0.01, thr, v => { thr = v; draw(); });
    V.slider(ctr, 'Class separation', 0, 4, 0.1, sep, v => { sep = v; gen(); draw(); });
    draw();
  };

  /* ---------- PCA in 2-D ---------- */
  A.viz.pca = el => {
    V.title(el, 'PCA: principal axes of a correlated cloud (drag the sliders)');
    const cv = V.canvas(el, 680, 320), ctr = V.ctrls(el), note = V.note(el);
    let corr = 0.8, spread = 1, proj = false;
    function draw() {
      const C = V.colors(), r = V.rng(17); cv.clear();
      const pts = Array.from({ length: 200 }, () => { const a = V.gauss(r), b = V.gauss(r); return [a * spread, corr * a * spread + Math.sqrt(1 - corr * corr) * b * 0.6]; });
      const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
      let sxx = 0, syy = 0, sxy = 0; pts.forEach(([x, y]) => { sxx += (x - mx) ** 2; syy += (y - my) ** 2; sxy += (x - mx) * (y - my); });
      sxx /= pts.length; syy /= pts.length; sxy /= pts.length;
      // Eigen-decomposition of the 2×2 covariance matrix (closed form)
      const tr = sxx + syy, det = sxx * syy - sxy * sxy, l1 = tr / 2 + Math.sqrt(tr * tr / 4 - det), l2 = tr / 2 - Math.sqrt(tr * tr / 4 - det);
      const v1 = Math.abs(sxy) > 1e-9 ? [l1 - syy, sxy] : [1, 0], n1 = Math.hypot(...v1), e1 = [v1[0] / n1, v1[1] / n1], e2 = [-e1[1], e1[0]];
      const S = 60, cx = cv.w / 2, cy = cv.h / 2, P = (x, y) => [cx + (x - mx) * S, cy - (y - my) * S];
      pts.forEach(([x, y]) => {
        const [px, py] = P(x, y);
        if (proj) { const t = (x - mx) * e1[0] + (y - my) * e1[1]; const [qx, qy] = P(mx + t * e1[0], my + t * e1[1]); V.line(cv.ctx, px, py, qx, qy, C.faint + '88', 1); V.dot(cv.ctx, qx, qy, 3, C.c[1]); }
        V.dot(cv.ctx, px, py, 3, C.c[0] + 'aa');
      });
      [[e1, l1, C.c[1], 'PC1'], [e2, l2, C.c[2], 'PC2']].forEach(([e, l, col, n]) => {
        const s = Math.sqrt(l) * 2 * S; V.line(cv.ctx, cx - e[0] * s, cy + e[1] * s, cx + e[0] * s, cy - e[1] * s, col, 3);
        V.text(cv.ctx, n, cx + e[0] * s + 8, cy - e[1] * s, col, 13, 'left', 'bold');
      });
      note.innerHTML = `Explained variance: PC1 <b>${(l1 / (l1 + l2) * 100).toFixed(1)}%</b>, PC2 <b>${(l2 / (l1 + l2) * 100).toFixed(1)}%</b>. PCA finds orthogonal directions of maximum variance (eigenvectors of the covariance matrix). Projecting onto PC1 compresses 2-D → 1-D while keeping most of the information.`;
    }
    V.slider(ctr, 'Correlation', -0.99, 0.99, 0.01, corr, v => { corr = v; draw(); });
    V.slider(ctr, 'Spread', 0.3, 1.8, 0.1, spread, v => { spread = v; draw(); });
    V.check(ctr, 'Project onto PC1', false, c => { proj = c; draw(); });
    draw();
  };

  /* ---------- Logistic regression / SVM-ish linear boundary ---------- */
  A.viz.logreg = el => {
    V.title(el, 'Logistic regression: sigmoid probability field trained by gradient descent');
    const cv = V.canvas(el, 680, 320), ctr = V.ctrls(el), note = V.note(el);
    let pts = dataset('blobs', 160, 6, 0.1), w = [0, 0], b = 0, lr = 1, l2 = 0, running = true, epochs = 0;
    const sig = z => 1 / (1 + Math.exp(-z));
    const prob = x => sig(w[0] * (x[0] - 0.5) * 6 + w[1] * (x[1] - 0.5) * 6 + b);
    function step() {
      let g0 = 0, g1 = 0, gb = 0; pts.forEach(p => { const e = prob(p.x) - p.y; g0 += e * (p.x[0] - 0.5) * 6; g1 += e * (p.x[1] - 0.5) * 6; gb += e; });
      const n = pts.length; w[0] -= lr * (g0 / n + l2 * w[0]); w[1] -= lr * (g1 / n + l2 * w[1]); b -= lr * gb / n; epochs++;
    }
    function draw() {
      cv.clear(); paintField(cv, prob, 6); drawPts(cv, pts);
      const ll = -pts.reduce((s, p) => { const q = Math.min(1 - 1e-9, Math.max(1e-9, prob(p.x))); return s + (p.y ? Math.log(q) : Math.log(1 - q)); }, 0) / pts.length;
      note.innerHTML = `epoch ${epochs} · w = [${w[0].toFixed(2)}, ${w[1].toFixed(2)}], b = ${b.toFixed(2)} · log-loss <b>${ll.toFixed(4)}</b>. The boundary is the line where w·x + b = 0 (p = 0.5). L2 regularisation keeps weights small → softer probabilities.`;
    }
    V.slider(ctr, 'Learning rate', 0.05, 3, 0.05, lr, v => lr = v);
    V.slider(ctr, 'L2 λ', 0, 0.2, 0.005, l2, v => l2 = v, v => v.toFixed(3));
    V.select(ctr, 'Data', ['blobs', 'moons', 'circles'], 'blobs', v => { pts = dataset(v, 160, 6, 0.1); w = [0, 0]; b = 0; epochs = 0; });
    V.btn(ctr, 'Reset weights', () => { w = [0, 0]; b = 0; epochs = 0; }, true);
    let t0 = 0; V.loop(t => { if (running && t - t0 > 80 && epochs < 400) { t0 = t; for (let i = 0; i < 3; i++) step(); draw(); } });
    draw();
  };
})();
