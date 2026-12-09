/* Deep-learning visualizations: activations, optimizers, MLP playground, convolution, attention, diffusion. */
(function () {
  const A = window.ATLAS, V = A.vu;

  /* ---------- Activation functions ---------- */
  const ACT = {
    sigmoid: [x => 1 / (1 + Math.exp(-x)), x => { const s = 1 / (1 + Math.exp(-x)); return s * (1 - s); }],
    tanh: [Math.tanh, x => 1 - Math.tanh(x) ** 2],
    relu: [x => Math.max(0, x), x => x > 0 ? 1 : 0],
    'leaky relu': [x => x > 0 ? x : 0.1 * x, x => x > 0 ? 1 : 0.1],
    gelu: [x => 0.5 * x * (1 + Math.tanh(0.7978845608 * (x + 0.044715 * x ** 3))), null],
    silu: [x => x / (1 + Math.exp(-x)), null],
    softplus: [x => Math.log(1 + Math.exp(x)), x => 1 / (1 + Math.exp(-x))],
    elu: [x => x > 0 ? x : Math.exp(x) - 1, x => x > 0 ? 1 : Math.exp(x)]
  };
  A.viz.activations = el => {
    V.title(el, 'Activation functions and their derivatives');
    const cv = V.canvas(el, 680, 300), ctr = V.ctrls(el), note = V.note(el);
    let on = new Set(['sigmoid', 'relu', 'gelu']), deriv = false;
    function draw() {
      const C = V.colors(); cv.clear();
      const ax = V.axes(cv, [-5, 5], [-1.5, 3], 30);
      V.line(cv.ctx, ax.X(-5), ax.Y(0), ax.X(5), ax.Y(0), C.border, 1); V.line(cv.ctx, ax.X(0), ax.Y(-1.5), ax.X(0), ax.Y(3), C.border, 1);
      Object.keys(ACT).forEach((k, i) => {
        if (!on.has(k)) return;
        const [f, d0] = ACT[k], d = d0 || (x => (f(x + 1e-4) - f(x - 1e-4)) / 2e-4), fn = deriv ? d : f;
        cv.ctx.beginPath(); for (let s = 0; s <= 400; s++) { const x = -5 + s / 40; const y = fn(x); s ? cv.ctx.lineTo(ax.X(x), ax.Y(y)) : cv.ctx.moveTo(ax.X(x), ax.Y(y)); }
        cv.ctx.strokeStyle = C.c[i % 7]; cv.ctx.lineWidth = 2.4; cv.ctx.stroke();
      });
      leg.innerHTML = Object.keys(ACT).map((k, i) => on.has(k) ? `<span><i style="background:${C.c[i % 7]}"></i>${k}</span>` : '').join('');
      note.innerHTML = deriv ? 'Derivatives: sigmoid/tanh peak at 0.25/1 and vanish for large |x| → <b>vanishing gradients</b> in deep nets. ReLU passes gradient 1 for x>0 but 0 for x<0 (<b>dying ReLU</b>).' : 'GELU and SiLU (Swish) are smooth ReLU-like curves used in Transformers (GELU: BERT/GPT-2; SiLU inside SwiGLU: Llama, Mistral).';
    }
    Object.keys(ACT).forEach(k => V.check(ctr, k, on.has(k), c => { c ? on.add(k) : on.delete(k); draw(); }));
    V.check(ctr, '⇒ show derivative', false, c => { deriv = c; draw(); });
    const leg = V.h('div', { class: 'legend' }); el.append(leg);
    draw();
  };

  /* ---------- Optimizers on a 2-D loss surface ---------- */
  A.viz.optimizers = el => {
    V.title(el, 'Optimizers race on a 2-D loss surface: SGD vs Momentum vs RMSProp vs Adam');
    const cv = V.canvas(el, 680, 360), ctr = V.ctrls(el), note = V.note(el);
    let surf = 'ravine', lr = 0.02;
    const S = {
      ravine: { f: (x, y) => 0.1 * x * x + 2 * y * y, r: [-5, 5, -2.5, 2.5], s: [-4.5, 1.8] },
      rosenbrock: { f: (x, y) => (1 - x) ** 2 + 5 * (y - x * x) ** 2, r: [-2, 2, -1, 3], s: [-1.6, 2.6] },
      saddle: { f: (x, y) => x * x - y * y + 0.1 * y ** 4, r: [-3, 3, -3.5, 3.5], s: [-2.5, 0.05] }
    };
    const grad = (f, x, y) => [(f(x + 1e-4, y) - f(x - 1e-4, y)) / 2e-4, (f(x, y + 1e-4) - f(x, y - 1e-4)) / 2e-4];
    let paths, states, bg;
    const opts = ['SGD', 'Momentum', 'RMSProp', 'Adam'];
    function reset() {
      const s = S[surf]; paths = opts.map(() => [s.s.slice()]);
      states = opts.map(() => ({ m: [0, 0], v: [0, 0], t: 0 })); bg = null;
    }
    function step() {
      const f = S[surf].f;
      paths.forEach((p, k) => {
        const [x, y] = p[p.length - 1], g = grad(f, x, y), st = states[k]; st.t++;
        let d;
        if (k === 0) d = g.map(gi => lr * gi);                                            // θ ← θ − η∇L
        else if (k === 1) { st.m = st.m.map((m, i) => 0.9 * m + g[i]); d = st.m.map(m => lr * m); } // velocity accumulates
        else if (k === 2) { st.v = st.v.map((v, i) => 0.9 * v + 0.1 * g[i] ** 2); d = g.map((gi, i) => lr * 10 * gi / (Math.sqrt(st.v[i]) + 1e-8)); }
        else { st.m = st.m.map((m, i) => 0.9 * m + 0.1 * g[i]); st.v = st.v.map((v, i) => 0.999 * v + 0.001 * g[i] ** 2);
          const mh = st.m.map(m => m / (1 - 0.9 ** st.t)), vh = st.v.map(v => v / (1 - 0.999 ** st.t)); d = mh.map((m, i) => lr * 10 * m / (Math.sqrt(vh[i]) + 1e-8)); }
        const nx = Math.max(-50, Math.min(50, x - d[0])), ny = Math.max(-50, Math.min(50, y - d[1]));
        if (p.length < 600) p.push([nx, ny]);
      });
    }
    function draw() {
      const C = V.colors(), s = S[surf], [x0, x1, y0, y1] = s.r, { ctx, w, h } = cv;
      const X = x => (x - x0) / (x1 - x0) * w, Y = y => h - (y - y0) / (y1 - y0) * h;
      if (!bg) { // contour-ish heatmap of log loss, cached
        let raw = [];
        for (let py = 0; py < h; py += 4) for (let px = 0; px < w; px += 4) raw.push(s.f(x0 + px / w * (x1 - x0), y0 + (h - py) / h * (y1 - y0)));
        const lo = Math.min(...raw), vals = raw.map(v => Math.log(1 + v - lo)); // shift so log is defined for negative losses
        const mn = Math.min(...vals), mx = Math.max(...vals); bg = { vals, mn, mx };
      }
      cv.clear(); let k = 0;
      for (let py = 0; py < h; py += 4) for (let px = 0; px < w; px += 4) {
        const t = (bg.vals[k++] - bg.mn) / (bg.mx - bg.mn); ctx.fillStyle = V.mix(C.panel2, C.c[3], Math.min(1, t)); ctx.globalAlpha = 0.25 + 0.75 * ((Math.floor(t * 14) % 2) ? 0.6 : 1); ctx.fillRect(px, py, 4, 4);
      }
      ctx.globalAlpha = 1;
      paths.forEach((p, k2) => {
        ctx.beginPath(); p.forEach(([x, y], i) => i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)));
        ctx.strokeStyle = C.c[[0, 1, 2, 5][k2]]; ctx.lineWidth = 2.2; ctx.stroke();
        const [lx, ly] = p[p.length - 1]; V.dot(ctx, X(lx), Y(ly), 5, C.c[[0, 1, 2, 5][k2]], C.text);
      });
      leg.innerHTML = opts.map((o, k2) => { const [x, y] = paths[k2][paths[k2].length - 1]; return `<span><i style="background:${C.c[[0, 1, 2, 5][k2]]}"></i>${o}: loss ${s.f(x, y).toFixed(4)}</span>`; }).join('');
    }
    V.select(ctr, 'Surface', [['ravine', 'Elongated ravine'], ['rosenbrock', 'Rosenbrock banana'], ['saddle', 'Saddle point']], surf, v => { surf = v; reset(); draw(); });
    V.slider(ctr, 'Learning rate', 0.001, 0.1, 0.001, lr, v => { lr = v; reset(); draw(); }, v => v.toFixed(3));
    let run = true; const pb = V.btn(ctr, '❚❚ Pause', () => { run = !run; pb.textContent = run ? '❚❚ Pause' : '▶ Run'; }, true);
    V.btn(ctr, 'Restart', () => { reset(); draw(); }, true);
    const leg = V.h('div', { class: 'legend' }); el.append(leg);
    note.innerHTML = 'On the ravine, plain SGD zig-zags across the steep axis while crawling along the shallow one; momentum builds speed along consistent directions; RMSProp/Adam rescale each coordinate by its gradient magnitude. On the saddle, SGD starting near y=0 stalls.';
    el.append(note);
    reset();
    let t0 = 0; V.loop(t => { if (run && t - t0 > 30) { t0 = t; step(); draw(); } });
  };

  /* ---------- MLP playground (TensorFlow-Playground style, written from scratch) ---------- */
  A.viz.mlp = el => {
    V.title(el, 'Neural network playground: train a tiny MLP live with backpropagation');
    const flex = V.h('div', { class: 'flex' }); el.append(flex);
    const a = V.h('div'), b = V.h('div'); flex.append(a, b);
    const net = V.canvas(a, 330, 300), cv = V.canvas(b, 340, 300), ctr = V.ctrls(el), note = V.note(el);
    let kind = 'circles', data = A.ml.dataset(kind, 200, 5, 0.06), layers = [6, 6], act = 'tanh', lr = 0.1, W, B, epoch = 0, run = true, lossHist = [];
    const f = { tanh: [Math.tanh, y => 1 - y * y], relu: [x => Math.max(0, x), y => y > 0 ? 1 : 0], sigmoid: [x => 1 / (1 + Math.exp(-x)), y => y * (1 - y)] };
    function init() {
      const sizes = [2, ...layers, 1], r = V.rng(13);
      // Xavier/Glorot-style init keeps activations in a sane range
      W = sizes.slice(1).map((n, l) => Array.from({ length: n }, () => Array.from({ length: sizes[l] }, () => V.gauss(r) * Math.sqrt(1 / sizes[l]))));
      B = sizes.slice(1).map(n => Array(n).fill(0)); epoch = 0; lossHist = [];
    }
    function forward(x) {
      const outs = [x.map(v => (v - 0.5) * 2)];
      W.forEach((Wl, l) => {
        const last = l === W.length - 1, prev = outs[outs.length - 1];
        outs.push(Wl.map((row, j) => { const z = row.reduce((s, w, i) => s + w * prev[i], B[l][j]); return last ? 1 / (1 + Math.exp(-z)) : f[act][0](z); }));
      });
      return outs;
    }
    function trainEpoch() {
      let loss = 0;
      const r = V.rng(epoch + 1), idx = data.map((_, i) => i).sort(() => r() - 0.5);
      for (let bStart = 0; bStart < idx.length; bStart += 10) { // mini-batches of 10
        const gW = W.map(Wl => Wl.map(row => row.map(() => 0))), gB = B.map(b => b.map(() => 0));
        const batch = idx.slice(bStart, bStart + 10);
        batch.forEach(i => {
          const p = data[i], outs = forward(p.x), yhat = outs[outs.length - 1][0];
          loss += -(p.y * Math.log(yhat + 1e-9) + (1 - p.y) * Math.log(1 - yhat + 1e-9));
          let delta = [yhat - p.y]; // dL/dz for sigmoid + BCE simplifies to (ŷ − y)
          for (let l = W.length - 1; l >= 0; l--) {
            const prev = outs[l];
            delta.forEach((d, j) => { gB[l][j] += d; prev.forEach((pv, k) => gW[l][j][k] += d * pv); });
            if (l > 0) delta = prev.map((pv, k) => W[l].reduce((s, row, j) => s + row[k] * delta[j], 0) * f[act][1](pv)); // chain rule
          }
        });
        W.forEach((Wl, l) => Wl.forEach((row, j) => { row.forEach((_, k) => row[k] -= lr * gW[l][j][k] / batch.length); B[l][j] -= lr * gB[l][j] / batch.length; }));
      }
      epoch++; lossHist.push(loss / data.length);
    }
    function drawNet() {
      const C = V.colors(), sizes = [2, ...layers, 1], { ctx } = net; net.clear();
      const pos = sizes.map((n, l) => Array.from({ length: n }, (_, j) => [30 + l * (270 / (sizes.length - 1)), 150 + (j - (n - 1) / 2) * Math.min(40, 260 / n)]));
      W.forEach((Wl, l) => Wl.forEach((row, j) => row.forEach((w, k) => {
        const [x1, y1] = pos[l][k], [x2, y2] = pos[l + 1][j];
        V.line(ctx, x1, y1, x2, y2, w > 0 ? C.c[0] : C.c[1], Math.min(4, Math.abs(w) * 1.5) + 0.2);
      })));
      pos.forEach((col, l) => col.forEach(([x, y]) => V.dot(ctx, x, y, 8, C.panel, C.text)));
      V.text(ctx, 'blue = positive weight, orange = negative; thickness = |w|', 165, 292, C.muted, 10, 'center');
    }
    function draw() {
      cv.clear();
      const C = V.colors(), { ctx, w, h } = cv, cell = 8;
      for (let px = 0; px < w; px += cell) for (let py = 0; py < h; py += cell) {
        const o = forward([(px + 4) / w, 1 - (py + 4) / h]); const p = o[o.length - 1][0];
        ctx.fillStyle = V.mix(C.c[0], C.c[1], p); ctx.globalAlpha = 0.25 + Math.abs(p - 0.5) * 0.6; ctx.fillRect(px, py, cell, cell);
      }
      ctx.globalAlpha = 1;
      data.forEach(p => V.dot(ctx, p.x[0] * w, (1 - p.x[1]) * h, 3.6, C.c[p.y], '#fff'));
      drawNet();
      const acc = data.filter(p => { const o = forward(p.x); return (o[o.length - 1][0] > 0.5 ? 1 : 0) === p.y; }).length / data.length;
      note.innerHTML = `Epoch <b>${epoch}</b> · loss (BCE) <b>${(lossHist[lossHist.length - 1] || 0).toFixed(4)}</b> · accuracy <b>${(acc * 100).toFixed(1)}%</b> · params ${W.reduce((s, Wl) => s + Wl.length * Wl[0].length + Wl.length, 0)}. Try "xor" with 0 hidden layers (a linear model can't solve it), then add a layer.`;
    }
    V.select(ctr, 'Data', ['circles', 'moons', 'xor', 'blobs'], kind, v => { kind = v; data = A.ml.dataset(v, 200, 5, 0.06); init(); });
    V.select(ctr, 'Hidden layers', [['', 'none (logistic reg.)'], ['4', '[4]'], ['6,6', '[6, 6]'], ['8,8,8', '[8, 8, 8]'], ['3', '[3]']], '6,6', v => { layers = v ? v.split(',').map(Number) : []; init(); });
    V.select(ctr, 'Activation', ['tanh', 'relu', 'sigmoid'], act, v => { act = v; init(); });
    V.slider(ctr, 'Learning rate', 0.01, 1, 0.01, lr, v => lr = v);
    const pb = V.btn(ctr, '❚❚ Pause', () => { run = !run; pb.textContent = run ? '❚❚ Pause' : '▶ Train'; }, true);
    V.btn(ctr, 'Re-initialise', init, true);
    init();
    let t0 = 0; V.loop(t => { if (run && t - t0 > 70 && epoch < 3000) { t0 = t; trainEpoch(); draw(); } });
    draw();
  };

  /* ---------- 2-D convolution ---------- */
  A.viz.conv = el => {
    V.title(el, 'Convolution: a 3×3 kernel slides over the input (stride, padding, kernel choice)');
    const box = V.h('div', { class: 'flex' }); el.append(box);
    const ctr = V.ctrls(el), note = V.note(el);
    const N = 8;
    const img = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => (i > 1 && i < 6 && j > 1 && j < 6) ? (i === j || i + j === 7 ? 9 : 5) : (i + j) % 3 === 0 ? 1 : 0));
    const K = { 'edge (Laplacian)': [[0, -1, 0], [-1, 4, -1], [0, -1, 0]], 'vertical Sobel': [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]], 'box blur': [[1, 1, 1], [1, 1, 1], [1, 1, 1]].map(r => r.map(v => +(v / 9).toFixed(2))), sharpen: [[0, -1, 0], [-1, 5, -1], [0, -1, 0]], identity: [[0, 0, 0], [0, 1, 0], [0, 0, 0]] };
    let kname = 'vertical Sobel', stride = 1, pad = 0, pos = 0;
    function out() {
      const P = N + 2 * pad, O = Math.floor((P - 3) / stride) + 1, k = K[kname];
      const get = (i, j) => (i < pad || j < pad || i >= N + pad || j >= N + pad) ? 0 : img[i - pad][j - pad];
      const o = Array.from({ length: O }, (_, i) => Array.from({ length: O }, (_, j) => { let s = 0; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) s += get(i * stride + a, j * stride + b) * k[a][b]; return +s.toFixed(1); }));
      return { P, O, o, get };
    }
    function draw() {
      const C = V.colors(), { P, O, o, get } = out(); pos = pos % (O * O);
      const oi = Math.floor(pos / O), oj = pos % O, si = oi * stride, sj = oj * stride;
      const mx = Math.max(...o.flat().map(Math.abs), 1);
      let h1 = `<div><b style="font-size:13px">Input ${N}×${N}${pad ? ` + padding ${pad}` : ''}</b><table class="matrix">`;
      for (let i = 0; i < P; i++) { h1 += '<tr>'; for (let j = 0; j < P; j++) { const inK = i >= si && i < si + 3 && j >= sj && j < sj + 3, isPad = i < pad || j < pad || i >= N + pad || j >= N + pad; h1 += `<td style="background:${inK ? C.c[1] + '55' : isPad ? C.panel2 : V.mix(C.panel, C.c[0], get(i, j) / 9)};${inK ? 'outline:2px solid ' + C.c[1] : ''}">${isPad ? '<span style="opacity:.4">0</span>' : get(i, j)}</td>`; } h1 += '</tr>'; }
      h1 += '</table></div>';
      let h2 = `<div><b style="font-size:13px">Kernel 3×3</b><table class="matrix">${K[kname].map(r => '<tr>' + r.map(v => `<td style="background:${C.c[1]}22">${v}</td>`).join('') + '</tr>').join('')}</table>`;
      h2 += `<b style="font-size:13px">Output ${O}×${O}</b><table class="matrix">`;
      o.forEach((r, i) => { h2 += '<tr>' + r.map((v, j) => { const cur = i === oi && j === oj, seen = i * O + j <= pos; return `<td style="background:${seen ? V.mix(C.panel, v >= 0 ? C.c[2] : C.c[5], Math.abs(v) / mx) : C.panel2};${cur ? 'outline:2px solid ' + C.c[1] : ''}">${seen ? v : ''}</td>`; }).join('') + '</tr>'; });
      box.innerHTML = h1 + h2 + '</table></div>';
      let terms = []; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) terms.push(`${get(si + a, sj + b)}·${K[kname][a][b]}`);
      note.innerHTML = `Output[${oi},${oj}] = Σ ${terms.join(' + ')} = <b>${o[oi][oj]}</b>. Output size = ⌊(N + 2p − k)/s⌋ + 1 = ⌊(${N} + ${2 * pad} − 3)/${stride}⌋ + 1 = <b>${O}</b>. The same 9 weights are reused at every position (weight sharing).`;
    }
    V.select(ctr, 'Kernel', Object.keys(K), kname, v => { kname = v; pos = 0; draw(); });
    V.slider(ctr, 'Stride', 1, 3, 1, stride, v => { stride = v; pos = 0; draw(); });
    V.slider(ctr, 'Padding', 0, 2, 1, pad, v => { pad = v; pos = 0; draw(); });
    V.btn(ctr, 'Next position ▶', () => { pos++; draw(); });
    let run = false; const pb = V.btn(ctr, '▶ Animate', () => { run = !run; pb.textContent = run ? '❚❚ Pause' : '▶ Animate'; }, true);
    let t0 = 0; V.loop(t => { if (run && t - t0 > 450) { t0 = t; pos++; draw(); } });
    draw();
  };

  /* ---------- Self-attention heatmap ---------- */
  A.viz.attention = el => {
    V.title(el, 'Scaled dot-product attention: softmax(QKᵀ/√d) with causal masking');
    const ctr = V.ctrls(el), box = V.h('div'), note = V.note(el); el.append(box, note);
    const inp = V.h('input', { type: 'text', value: 'the cat sat on the mat because it was tired', style: 'width:100%;max-width:520px' });
    ctr.append(V.h('label', {}, 'Sentence', inp));
    let causal = true, T = 1, head = 0;
    // Hand-crafted toy features so the pattern is interpretable: [is-noun, is-verb, position, is-function-word, pronoun]
    const lex = { cat: [1, 0, 0, 0, 0], mat: [1, 0, 0, 0, 0], dog: [1, 0, 0, 0, 0], sat: [0, 1, 0, 0, 0], was: [0, 1, 0, 0, 0], tired: [0.3, 0.6, 0, 0, 0], it: [0.6, 0, 0, 0, 1], he: [0.6, 0, 0, 0, 1], she: [0.6, 0, 0, 0, 1] };
    const feat = (w, i) => { const b = lex[w] || [0, 0, 0, 1, 0]; return [b[0], b[1], i / 10, b[3], b[4]]; };
    const heads = [
      { name: 'Head 1: pronoun → noun (coreference-like)', q: f => [f[4] * 3 + f[1], f[0] * 0.5, 0, 0, 0], k: f => [f[0] * 2, f[1], 0, 0, 0] },
      { name: 'Head 2: previous-token / local', q: f => [f[2] * 10, 1, 0, 0, 0], k: f => [f[2] * 10, -f[2] * 50, 0, 0, 0] },
      { name: 'Head 3: verb → subject noun', q: f => [f[1] * 3, 0, 0, 0, 0], k: f => [f[0] * 2 - f[3], 0, 0, 0, 0] }
    ];
    V.select(ctr, 'Head', heads.map((h, i) => [String(i), h.name]), '0', v => { head = +v; draw(); });
    V.check(ctr, 'Causal mask (decoder)', true, c => { causal = c; draw(); });
    V.slider(ctr, 'Softmax temperature', 0.2, 3, 0.1, T, v => { T = v; draw(); });
    inp.addEventListener('input', draw);
    function draw() {
      const C = V.colors(), toks = inp.value.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 14), H = heads[head];
      const F = toks.map(feat), Q = F.map(H.q), Kk = F.map(H.k), d = 5;
      const rows = Q.map((q, i) => {
        let s = Kk.map((k, j) => (causal && j > i) ? -Infinity : q.reduce((a, qv, m) => a + qv * k[m], 0) / Math.sqrt(d) * 4);
        if (H === heads[1]) s = s.map((v, j) => (causal && j > i) ? -Infinity : -Math.abs(i - 1 - j) * 3 + (j === i ? -1 : 0));
        const fin = s.filter(isFinite), m = Math.max(...fin), e = s.map(v => isFinite(v) ? Math.exp((v - m) / T) : 0), z = e.reduce((a, b) => a + b, 0);
        return e.map(v => v / z);
      });
      let h = `<div class="table-wrap"><table class="matrix"><tr><td style="font-size:10px">query↓ key→</td>${toks.map(t => `<td style="font-size:11px;writing-mode:vertical-rl;height:60px">${V.esc(t)}</td>`).join('')}</tr>`;
      rows.forEach((r, i) => { h += `<tr><td style="font-size:11px;text-align:right;padding-right:6px;width:auto">${V.esc(toks[i])}</td>${r.map((v, j) => `<td title="${v.toFixed(3)}" style="background:${(causal && j > i) ? C.panel2 : V.mix(C.panel, C.c[3], Math.sqrt(v))};color:${v > 0.45 ? '#fff' : C.muted}">${(causal && j > i) ? '' : v.toFixed(2).replace(/^0/, '')}</td>`).join('')}</tr>`; });
      box.innerHTML = h + '</table></div>';
      note.innerHTML = 'Each row is a probability distribution (sums to 1): how much that query token reads from each key token. Grey cells are masked: a decoder may not look at future tokens. Higher temperature → flatter attention. Real models learn Q, K, V projections; these heads use toy hand-made features so the patterns are readable.';
    }
    draw();
  };

  /* ---------- Diffusion forward process ---------- */
  A.viz.diffusion = el => {
    V.title(el, 'Diffusion forward process: data dissolves into Gaussian noise (and the model learns to reverse it)');
    const cv = V.canvas(el, 680, 300), ctr = V.ctrls(el), note = V.note(el);
    const r = V.rng(4), Tm = 1000;
    const x0 = Array.from({ length: 500 }, (_, i) => { const t = (i / 500) * 4 * Math.PI + 0.5; return [0.11 * t * Math.cos(t), 0.11 * t * Math.sin(t)]; });
    const eps = x0.map(() => [V.gauss(r), V.gauss(r)]);
    let t = 0, sched = 'cosine';
    const abar = tt => sched === 'linear' ? (() => { let p = 1; for (let s = 1; s <= tt; s++) p *= 1 - (1e-4 + (0.02 - 1e-4) * s / Tm); return p; })() : Math.cos(((tt / Tm) + 0.008) / 1.008 * Math.PI / 2) ** 2 / Math.cos(0.008 / 1.008 * Math.PI / 2) ** 2;
    function draw() {
      const C = V.colors(), a = abar(t); cv.clear();
      // x_t = √ᾱ_t · x_0 + √(1−ᾱ_t) · ε
      x0.forEach((p, i) => { const x = Math.sqrt(a) * p[0] + Math.sqrt(1 - a) * eps[i][0], y = Math.sqrt(a) * p[1] + Math.sqrt(1 - a) * eps[i][1]; V.dot(cv.ctx, 340 + x * 80, 150 - y * 80, 2.4, C.c[4]); });
      // signal/noise bar
      cv.ctx.fillStyle = C.c[2]; cv.ctx.fillRect(20, 280, 200 * Math.sqrt(a), 10); cv.ctx.fillStyle = C.c[1]; cv.ctx.fillRect(20 + 200 * Math.sqrt(a), 280, 200 * (1 - Math.sqrt(a)), 10);
      V.text(cv.ctx, 'signal √ᾱ vs noise', 20, 268, C.muted, 11);
      note.innerHTML = `t = <b>${t}</b>/${Tm} · ᾱ<sub>t</sub> = <b>${a.toFixed(4)}</b>. Training: pick random t, add noise ε, train a network ε<sub>θ</sub>(x<sub>t</sub>, t) to predict ε (MSE). Sampling runs the chain backwards from pure noise, denoising step by step.`;
    }
    V.slider(ctr, 'Timestep t', 0, Tm, 5, t, v => { t = v; draw(); });
    V.select(ctr, 'Noise schedule', [['cosine', 'Cosine (Nichol & Dhariwal)'], ['linear', 'Linear β (DDPM)']], sched, v => { sched = v; draw(); });
    let run = false; const pb = V.btn(ctr, '▶ Animate', () => { run = !run; pb.textContent = run ? '❚❚ Pause' : '▶ Animate'; }, true);
    let dir = 1, t0 = 0; V.loop(tt => { if (run && tt - t0 > 30) { t0 = tt; t += dir * 10; if (t >= Tm || t <= 0) { dir = -dir; t = Math.max(0, Math.min(Tm, t)); } draw(); } });
    draw();
  };

  /* ---------- RNN unrolled / vanishing gradient ---------- */
  A.viz.vanishing = el => {
    V.title(el, 'Vanishing & exploding gradients through time (or depth)');
    const cv = V.canvas(el, 680, 240), ctr = V.ctrls(el), note = V.note(el);
    let w = 0.9, steps = 30, gated = false;
    function draw() {
      const C = V.colors(); cv.clear();
      const g = []; let v = 1; for (let k = 0; k < steps; k++) { g.push(v); v *= gated ? 0.98 + 0.02 * w : w; }
      const ax = V.axes(cv, [0, steps], [0, Math.min(5, Math.max(1.2, ...g))], 34, { x: 'steps back in time', y: '|∂L/∂h|' });
      g.forEach((val, k) => { const x = ax.X(k), y = ax.Y(Math.min(val, 5)); cv.ctx.fillStyle = val > 1.5 ? C.bad : val < 0.05 ? C.faint : C.c[0]; cv.ctx.fillRect(x - 4, y, 8, ax.Y(0) - y); });
      note.innerHTML = gated ? 'With an <b>LSTM/GRU cell state</b> (additive updates, forget gate ≈ 1) the gradient path is nearly the identity, so signal survives many steps.' : `Plain RNN: gradient ≈ ∏ W·σ'(…) ≈ <b>${w}<sup>${steps}</sup> = ${(w ** steps).toExponential(2)}</b>. |w| < 1 → vanishes, |w| > 1 → explodes (fix: gradient clipping).`;
    }
    V.slider(ctr, 'Recurrent weight × σ′', 0.5, 1.2, 0.01, w, v => { w = v; draw(); });
    V.slider(ctr, 'Sequence length', 5, 60, 1, steps, v => { steps = v; draw(); });
    V.check(ctr, 'Gated cell (LSTM)', false, c => { gated = c; draw(); });
    draw();
  };
})();
