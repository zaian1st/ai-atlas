/* Retrieval & RAG visualizations: chunking, BM25, hybrid alpha / RRF, vector similarity, HNSW, IVF, MMR. */
(function () {
  const A = window.ATLAS, V = A.vu;
  const tokenize = s => s.toLowerCase().match(/[a-z0-9\-]+/g) || [];
  const STOP = new Set('a an the of to and or in on for is are be how do i my with it this that by from at as'.split(' '));

  /* ---------- BM25 engine (shared) ---------- */
  function bm25(docs, query, k1 = 1.2, b = 0.75) {
    const D = docs.map(d => tokenize(d)), N = D.length, avgdl = D.reduce((s, d) => s + d.length, 0) / N;
    const q = [...new Set(tokenize(query).filter(t => !STOP.has(t)))];
    // IDF with the +1 inside the log (Lucene variant) keeps scores non-negative
    const idf = Object.fromEntries(q.map(t => { const n = D.filter(d => d.includes(t)).length; return [t, Math.log(1 + (N - n + 0.5) / (n + 0.5))]; }));
    const scores = D.map(d => {
      const parts = q.map(t => { const f = d.filter(x => x === t).length; return f ? idf[t] * f * (k1 + 1) / (f + k1 * (1 - b + b * d.length / avgdl)) : 0; });
      return { total: parts.reduce((s, x) => s + x, 0), parts, len: d.length };
    });
    return { q, idf, scores, avgdl };
  }
  A.rag = { bm25, tokenize };

  /* ---------- Shared tiny corpus for hybrid search ---------- */
  const CORPUS = [
    'Error E-1042 means the firmware checksum failed; hold the reset button for 10 seconds to reflash.',
    'If your screen freezes or becomes unresponsive, perform a soft restart by holding power.',
    'The device may hang when the battery is critically low; charge for 30 minutes before restarting.',
    'Reset procedure: open Settings, choose System, then Factory Reset. This erases all data.',
    'Our warranty covers manufacturing defects for 24 months from purchase.',
    'Display flickering is usually caused by an outdated graphics driver; update to version 5.2.',
    'E-1043 indicates a sensor calibration fault and requires a service visit.',
    'To speed up a sluggish tablet, clear the cache and close background apps.'
  ];
  // Dense (embedding) cosine similarities, as a sentence-embedding model would roughly produce.
  const QUERIES = {
    'error E-1042 reset': [0.71, 0.48, 0.41, 0.62, 0.12, 0.30, 0.66, 0.33],
    'my tablet is frozen and won\'t respond': [0.44, 0.86, 0.69, 0.47, 0.10, 0.38, 0.29, 0.61],
    'how long is the guarantee': [0.09, 0.08, 0.12, 0.15, 0.81, 0.10, 0.07, 0.11],
    'screen glitch after update': [0.22, 0.58, 0.24, 0.25, 0.09, 0.74, 0.18, 0.31]
  };

  A.viz.hybridAlpha = el => {
    V.title(el, 'Hybrid search: blend BM25 and vector scores with α, or fuse ranks with RRF');
    const ctr = V.ctrls(el), out = V.h('div'), note = V.note(el); el.append(out, note);
    let qName = Object.keys(QUERIES)[0], alpha = 0.5, mode = 'alpha', k = 60, norm = 'minmax';
    V.select(ctr, 'Query', Object.keys(QUERIES), qName, v => { qName = v; draw(); });
    V.select(ctr, 'Fusion', [['alpha', 'Convex combination (α)'], ['rrf', 'Reciprocal Rank Fusion']], mode, v => { mode = v; draw(); });
    const aS = V.slider(ctr, 'α (0 = keyword, 1 = vector)', 0, 1, 0.05, alpha, v => { alpha = v; draw(); });
    V.slider(ctr, 'RRF k', 1, 100, 1, k, v => { k = v; draw(); });
    V.select(ctr, 'Score normalisation', [['minmax', 'min-max'], ['z', 'z-score'], ['none', 'none (raw BM25!)']], norm, v => { norm = v; draw(); });
    let prevOrder = null;
    function draw() {
      const C = V.colors(), dense = QUERIES[qName], sp = bm25(CORPUS, qName).scores.map(s => s.total);
      const nz = a => { if (norm === 'none') return a; if (norm === 'z') { const m = a.reduce((s, x) => s + x, 0) / a.length, sd = Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length) || 1; return a.map(x => (x - m) / sd); }
        const mn = Math.min(...a), mx = Math.max(...a); return a.map(x => mx > mn ? (x - mn) / (mx - mn) : 0); };
      const dn = nz(dense), sn = nz(sp);
      const rank = a => { const o = a.map((v, i) => i).sort((x, y) => a[y] - a[x]); const r = []; o.forEach((i, n) => r[i] = n + 1); return r; };
      const rd = rank(dense), rs = rank(sp).map((r, i) => sp[i] > 0 ? r : null); // a doc with no keyword match has no keyword rank
      const fused = CORPUS.map((_, i) => mode === 'alpha'
        ? alpha * dn[i] + (1 - alpha) * sn[i]                  // hybrid = α·vector + (1−α)·keyword
        : 1 / (k + rd[i]) + (rs[i] ? 1 / (k + rs[i]) : 0));    // RRF ignores raw scores, uses ranks only
      const order = fused.map((v, i) => i).sort((a, b) => fused[b] - fused[a]);
      const mx = Math.max(...fused.map(Math.abs)) || 1;
      out.innerHTML = `<div class="table-wrap"><table class="rank-table"><tr><th>#</th><th>Document</th><th>BM25 (rank)</th><th>Vector cos (rank)</th><th>${mode === 'alpha' ? 'Hybrid score' : 'RRF score'}</th></tr>` +
        order.map((i, n) => {
          const old = prevOrder ? prevOrder.indexOf(i) : n, mv = old - n;
          return `<tr><td><b>${n + 1}</b>${mv ? ` <span style="color:${mv > 0 ? C.good : C.bad};font-size:11px">${mv > 0 ? '▲' : '▼'}${Math.abs(mv)}</span>` : ''}</td><td style="max-width:360px">${V.esc(CORPUS[i])}</td>
          <td>${sp[i].toFixed(2)} <span style="color:${C.faint}">(${rs[i] || 'none'})</span></td><td>${dense[i].toFixed(2)} <span style="color:${C.faint}">(${rd[i]})</span></td>
          <td><span class="bar" style="width:${Math.max(2, fused[i] / mx * 90)}px;background:${C.c[3]}"></span> ${fused[i].toFixed(mode === 'alpha' ? 3 : 4)}</td></tr>`;
        }).join('') + '</table></div>';
      prevOrder = order;
      aS.input.disabled = mode !== 'alpha';
      note.innerHTML = mode === 'alpha'
        ? `α = <b>${alpha}</b>. Exact identifiers like "E-1042" are a keyword job (BM25 separates E-1042 from E-1043; embeddings barely can). Paraphrases like "frozen" ↔ "freezes/unresponsive/hang" are a vector job. Set normalisation to <i>none</i> to see why raw BM25 (unbounded) must be rescaled before mixing with cosine (0 to 1).`
        : `RRF score = Σ 1/(k + rank). It needs no score normalisation and no tuning beyond k (60 is the classic default); larger k flattens the advantage of top ranks.`;
    }
    draw();
  };

  /* ---------- BM25 explorer ---------- */
  A.viz.bm25 = el => {
    V.title(el, 'BM25 explorer: term frequency saturation (k1) and length normalisation (b)');
    const ta = V.h('textarea', {}, CORPUS.slice(0, 6).join('\n')); el.append(ta);
    const ctr = V.ctrls(el), out = V.h('div'), note = V.note(el); el.append(out, note);
    const qi = V.h('input', { type: 'text', value: 'reset error screen', style: 'width:220px' });
    ctr.append(V.h('label', {}, 'Query', qi));
    let k1 = 1.2, b = 0.75;
    V.slider(ctr, 'k1', 0, 3, 0.1, k1, v => { k1 = v; draw(); });
    V.slider(ctr, 'b', 0, 1, 0.05, b, v => { b = v; draw(); });
    qi.addEventListener('input', draw); ta.addEventListener('input', draw);
    function draw() {
      const C = V.colors(), docs = ta.value.split('\n').filter(s => s.trim()), R = bm25(docs, qi.value, k1, b);
      const order = R.scores.map((s, i) => i).sort((x, y) => R.scores[y].total - R.scores[x].total), mx = Math.max(...R.scores.map(s => s.total), 0.01);
      out.innerHTML = `<div style="font-size:13px;margin:6px 0">IDF: ${R.q.map(t => `<span class="pill">${V.esc(t)} = ${R.idf[t].toFixed(2)}</span>`).join('') || 'none'} · avg doc length ${R.avgdl.toFixed(1)} tokens</div>
        <div class="table-wrap"><table class="rank-table"><tr><th>#</th><th>Doc</th>${R.q.map(t => `<th>${V.esc(t)}</th>`).join('')}<th>len</th><th>BM25</th></tr>` +
        order.map((i, n) => `<tr><td>${n + 1}</td><td style="max-width:320px">${V.esc(docs[i])}</td>${R.scores[i].parts.map(p => `<td>${p ? p.toFixed(2) : '·'}</td>`).join('')}<td>${R.scores[i].len}</td>
          <td><span class="bar" style="width:${R.scores[i].total / mx * 80}px;background:${C.c[2]}"></span> ${R.scores[i].total.toFixed(2)}</td></tr>`).join('') + '</table></div>';
      note.innerHTML = 'score(D,Q) = Σ IDF(t) · f(t,D)(k1+1) / (f(t,D) + k1(1 − b + b·|D|/avgdl)). <b>k1</b> controls how fast repeated terms saturate (0 = presence only). <b>b</b> = 1 fully penalises long documents, 0 ignores length. Rare terms get high IDF.';
    }
    draw();
  };

  /* ---------- Chunking strategies ---------- */
  const SAMPLE = `Retrieval-Augmented Generation (RAG) grounds a language model in external knowledge. Instead of relying only on parameters learned during training, the system retrieves relevant passages at query time and adds them to the prompt.

Chunking decides what a "passage" is. Chunks that are too large dilute the embedding with unrelated topics and waste context tokens. Chunks that are too small lose the surrounding meaning, so a retrieved sentence may be useless on its own.

The warranty section is different. Our devices carry a 24-month warranty covering manufacturing defects. Accidental damage is not covered. Claims require the original receipt.

Overlap repeats a few tokens between neighbouring chunks so that an idea split across a boundary still appears whole in at least one chunk. Typical settings are 10 to 20 percent overlap.
Semantic chunking goes further: it embeds each sentence and starts a new chunk where the similarity between neighbours drops, so chunks follow topic shifts rather than character counts.`;

  A.viz.chunking = el => {
    V.title(el, 'Chunking playground: fixed, sentence, recursive and semantic splitting with overlap');
    const ta = V.h('textarea', { style: 'min-height:120px' }, SAMPLE); el.append(ta);
    const ctr = V.ctrls(el), view = V.h('div', { class: 'chunk-view' }), note = V.note(el); el.append(view, note);
    let strat = 'recursive', size = 300, overlap = 40;
    V.select(ctr, 'Strategy', [['fixed', 'Fixed-size (characters)'], ['words', 'Fixed-size (words ≈ tokens)'], ['sentence', 'Sentence-based'], ['recursive', 'Recursive character'], ['semantic', 'Semantic (topic shift)']], strat, v => { strat = v; draw(); });
    V.slider(ctr, 'Chunk size', 60, 900, 10, size, v => { size = v; draw(); });
    V.slider(ctr, 'Overlap', 0, 200, 5, overlap, v => { overlap = v; draw(); });
    ta.addEventListener('input', draw);

    function spansFixed(t, unitWords) {
      const out = [];
      if (unitWords) { // operate on word boundaries; size/overlap measured in words/6 approximations
        const words = [...t.matchAll(/\S+\s*/g)].map(m => [m.index, m.index + m[0].length]);
        const sz = Math.max(5, Math.round(size / 6)), ov = Math.min(sz - 1, Math.round(overlap / 6));
        for (let i = 0; i < words.length; i += sz - ov) { out.push([words[i][0], words[Math.min(words.length, i + sz) - 1][1]]); if (i + sz >= words.length) break; }
        return out;
      }
      const step = Math.max(10, size - overlap);
      for (let s = 0; s < t.length; s += step) { out.push([s, Math.min(t.length, s + size)]); if (s + size >= t.length) break; }
      return out;
    }
    const sentences = t => [...t.matchAll(/[^.!?\n]+(?:[.!?]+|\n+|$)\s*/g)].filter(m => m[0].trim()).map(m => [m.index, m.index + m[0].length]);
    function packUnits(units) { // greedily pack units into chunks ≤ size, carrying overlap from the previous chunk
      const out = []; let cur = null;
      units.forEach(([a, b]) => {
        if (!cur) cur = [a, b];
        else if (b - cur[0] <= size) cur[1] = b;
        else { out.push(cur); cur = [Math.max(cur[0], Math.min(a, cur[1] - overlap)), b]; }
      });
      if (cur) out.push(cur); return out;
    }
    function recursive(t, a, b, seps) { // LangChain-style: try the coarsest separator first, recurse on pieces still too big
      if (b - a <= size || !seps.length) return [[a, b]];
      const sep = seps[0], pieces = []; let s = a;
      const seg = t.slice(a, b); let idx = 0, pos;
      while ((pos = seg.indexOf(sep, idx)) !== -1) { pieces.push([s, a + pos + sep.length]); s = a + pos + sep.length; idx = pos + sep.length; }
      if (s < b) pieces.push([s, b]);
      if (pieces.length === 1) return recursive(t, a, b, seps.slice(1));
      return pieces.flatMap(([x, y]) => y - x > size ? recursive(t, x, y, seps.slice(1)) : [[x, y]]);
    }
    function semantic(t) { // proxy for embedding similarity: Jaccard overlap of content words between neighbouring sentences
      const S = sentences(t), bag = ([a, b]) => new Set(tokenize(t.slice(a, b)).filter(w => !STOP.has(w) && w.length > 3));
      const out = []; let cur = S[0] ? [...S[0]] : null;
      for (let i = 1; i < S.length; i++) {
        const A1 = bag(S[i - 1]), B1 = bag(S[i]), inter = [...A1].filter(x => B1.has(x)).length, sim = inter / (new Set([...A1, ...B1]).size || 1);
        const para = /\n\s*\n/.test(t.slice(S[i - 1][1] - 2, S[i][0] + 1));
        if ((sim < 0.08 && para) || S[i][1] - cur[0] > size * 1.6) { out.push(cur); cur = [...S[i]]; } else cur[1] = S[i][1];
      }
      if (cur) out.push(cur); return out;
    }
    function draw() {
      const C = V.colors(), t = ta.value;
      let ch = strat === 'fixed' ? spansFixed(t, false) : strat === 'words' ? spansFixed(t, true) : strat === 'sentence' ? packUnits(sentences(t)) : strat === 'semantic' ? semantic(t) : packUnits(recursive(t, 0, t.length, ['\n\n', '\n', '. ', ' ']));
      // paint each character with the colour of its (last) chunk, mark overlaps
      const owner = Array(t.length).fill(-1), cnt = Array(t.length).fill(0);
      ch.forEach(([a, b], i) => { for (let x = a; x < b; x++) { owner[x] = i; cnt[x]++; } });
      let html = '', cur = null, buf = '';
      const flush = () => { if (buf) html += cur === null ? V.esc(buf) : `<span style="background:${C.c[cur.o % 7]}33;${cur.ov ? 'text-decoration:underline wavy ' + C.bad : ''}">${V.esc(buf)}</span>`; buf = ''; };
      for (let x = 0; x < t.length; x++) { const key = owner[x] < 0 ? null : { o: owner[x], ov: cnt[x] > 1 }; if (!cur || !key || cur.o !== key.o || cur.ov !== key.ov) { flush(); cur = key; } buf += t[x]; }
      flush(); view.innerHTML = html;
      const lens = ch.map(([a, b]) => b - a);
      note.innerHTML = `<b>${ch.length}</b> chunks · avg <b>${Math.round(lens.reduce((s, x) => s + x, 0) / (lens.length || 1))}</b> chars (min ${Math.min(...lens)}, max ${Math.max(...lens)}) · wavy underline = overlapping text. Notice how fixed-size cuts mid-word/mid-sentence, while recursive and semantic splitting respect structure (the warranty paragraph stays together).`;
    }
    draw();
  };

  /* ---------- Vector space: cosine vs Euclidean, kNN ---------- */
  const WORDS = [['king', 0.82, 0.70], ['queen', 0.74, 0.80], ['prince', 0.62, 0.5], ['princess', 0.55, 0.6], ['man', 0.42, 0.28], ['woman', 0.36, 0.38], ['boy', 0.3, 0.18], ['girl', 0.26, 0.26],
    ['apple', -0.5, 0.6], ['banana', -0.62, 0.48], ['mango', -0.7, 0.62], ['bread', -0.4, 0.3], ['car', 0.2, -0.65], ['truck', 0.32, -0.8], ['bicycle', 0.06, -0.5], ['train', 0.42, -0.6],
    ['python', -0.3, -0.5], ['java', -0.42, -0.62], ['rust', -0.22, -0.72], ['database', -0.6, -0.4]];
  A.viz.vectorSpace = el => {
    V.title(el, 'Embedding space: drag the query; compare cosine similarity vs Euclidean distance');
    const cv = V.canvas(el, 680, 380), ctr = V.ctrls(el), note = V.note(el);
    let q = [0.5, 0.45], k = 4, metric = 'cos', drag = false;
    const P = ([x, y]) => [340 + x * 300, 190 - y * 220], IP = (px, py) => [(px - 340) / 300, (190 - py) / 220];
    const score = (v) => metric === 'cos' ? (v[0] * q[0] + v[1] * q[1]) / (Math.hypot(...v) * Math.hypot(...q)) : -Math.hypot(v[0] - q[0], v[1] - q[1]);
    function draw() {
      const C = V.colors(); cv.clear();
      V.line(cv.ctx, 40, 190, 640, 190, C.border, 1); V.line(cv.ctx, 340, 10, 340, 370, C.border, 1);
      const ranked = WORDS.map(w => ({ w, s: score([w[1], w[2]]) })).sort((a, b) => b.s - a.s), top = new Set(ranked.slice(0, k).map(r => r.w[0]));
      const [qx, qy] = P(q);
      if (metric === 'cos') { const ang = Math.atan2(-(qy - 190), qx - 340); V.line(cv.ctx, 340, 190, 340 + Math.cos(ang) * 420, 190 - Math.sin(ang) * 420, C.c[1] + '55', 2, [6, 4]); }
      WORDS.forEach(w => {
        const [x, y] = P([w[1], w[2]]), hit = top.has(w[0]);
        if (hit) { if (metric === 'cos') V.line(cv.ctx, 340, 190, x, y, C.c[0] + '66', 1.2); else V.line(cv.ctx, qx, qy, x, y, C.c[0] + '66', 1.2); }
        V.dot(cv.ctx, x, y, hit ? 6 : 4, hit ? C.c[0] : C.faint); V.text(cv.ctx, w[0], x + 8, y, hit ? C.text : C.muted, 12, 'left', hit ? 'bold' : '');
      });
      V.dot(cv.ctx, qx, qy, 9, C.c[1], C.text); V.text(cv.ctx, 'query', qx + 12, qy - 10, C.c[1], 12, 'left', 'bold');
      note.innerHTML = `Top-${k} by <b>${metric === 'cos' ? 'cosine similarity (angle only)' : 'Euclidean distance (position)'}</b>: ${ranked.slice(0, k).map(r => `${r.w[0]} (${r.s.toFixed(2)})`).join(', ')}. Move the query far from the origin along a direction: cosine results stay the same, Euclidean ones change. For unit-normalised embeddings both give the same ranking.`;
    }
    cv.cv.addEventListener('pointerdown', e => { drag = true; const p = cv.pos(e); q = IP(p.x, p.y); draw(); });
    cv.cv.addEventListener('pointermove', e => { if (drag) { const p = cv.pos(e); q = IP(p.x, p.y); draw(); } });
    window.addEventListener('pointerup', () => drag = false);
    V.select(ctr, 'Metric', [['cos', 'Cosine similarity'], ['l2', 'Euclidean (L2)']], metric, v => { metric = v; draw(); });
    V.slider(ctr, 'k', 1, 10, 1, k, v => { k = v; draw(); });
    draw();
  };

  /* ---------- HNSW greedy layered search ---------- */
  A.viz.hnsw = el => {
    V.title(el, 'HNSW: greedy search from the sparse top layer down to the dense bottom layer (click to move the query)');
    const cv = V.canvas(el, 680, 380), ctr = V.ctrls(el), note = V.note(el);
    let M = 4, seed = 2, pts, level, adj, entry, q = [0.8, 0.25], path;
    function build() {
      const r = V.rng(seed); pts = Array.from({ length: 160 }, () => [0.04 + r() * 0.92, 0.04 + r() * 0.92]);
      const mL = 1 / Math.log(M); level = pts.map(() => Math.min(3, Math.floor(-Math.log(r()) * mL))); // exponentially decaying layer assignment
      const maxL = Math.max(...level); entry = level.indexOf(maxL);
      adj = []; for (let l = 0; l <= maxL; l++) {
        const nodes = pts.map((_, i) => i).filter(i => level[i] >= l), m = l === 0 ? M * 2 : M; // layer 0 gets 2M links like the paper
        adj[l] = {}; nodes.forEach(i => { adj[l][i] = nodes.filter(j => j !== i).sort((a, b) => d(i, a) - d(i, b)).slice(0, m); });
        nodes.forEach(i => adj[l][i].forEach(j => { if (!adj[l][j].includes(i)) adj[l][j].push(i); })); // make links bidirectional
      }
      search();
    }
    const d = (i, j) => Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
    const dq = i => Math.hypot(pts[i][0] - q[0], pts[i][1] - q[1]);
    let evals = 0;
    function search() {
      path = []; evals = 0; let cur = entry;
      for (let l = adj.length - 1; l >= 0; l--) {
        let improved = true;
        while (improved) { improved = false; for (const n of adj[l][cur]) { evals++; if (dq(n) < dq(cur)) { path.push([cur, n, l]); cur = n; improved = true; } } }
      }
      const best = pts.map((_, i) => i).sort((a, b) => dq(a) - dq(b))[0];
      path.found = cur; path.exact = best; draw();
    }
    function draw() {
      const C = V.colors(), X = p => 20 + p[0] * 640, Y = p => 10 + p[1] * 360; cv.clear();
      const lc = [C.border, C.c[2] + '99', C.c[4], C.c[5]];
      adj.forEach((layer, l) => Object.entries(layer).forEach(([i, ns]) => ns.forEach(j => { if (+i < j) V.line(cv.ctx, X(pts[i]), Y(pts[i]), X(pts[j]), Y(pts[j]), lc[l], l ? 1.6 : 0.6); })));
      pts.forEach((p, i) => V.dot(cv.ctx, X(p), Y(p), 2.5 + level[i] * 2, lc[level[i]] === C.border ? C.faint : lc[level[i]]));
      path.forEach(([a, b, l]) => V.line(cv.ctx, X(pts[a]), Y(pts[a]), X(pts[b]), Y(pts[b]), C.c[1], 3));
      V.dot(cv.ctx, X(pts[entry]), Y(pts[entry]), 9, 'transparent', C.c[5]); V.text(cv.ctx, 'entry', X(pts[entry]) + 10, Y(pts[entry]) - 8, C.c[5], 11, 'left', 'bold');
      V.dot(cv.ctx, X(q), Y(q), 8, C.c[1], C.text);
      V.dot(cv.ctx, X(pts[path.found]), Y(pts[path.found]), 10, 'transparent', C.good);
      leg.innerHTML = ['layer 0 (all nodes)', 'layer 1', 'layer 2', 'layer 3'].map((n, l) => `<span><i style="background:${lc[l]}"></i>${n}: ${level.filter(x => x >= l).length} nodes</span>`).join('');
      note.innerHTML = `Distance evaluations: <b>${evals}</b> vs <b>${pts.length}</b> for brute force. Found ${path.found === path.exact ? '<b style="color:var(--good)">the true nearest neighbour ✓</b>' : '<b style="color:var(--bad)">an approximate neighbour</b> (pure greedy, ef=1, real HNSW keeps a candidate list of size efSearch to raise recall)'}.`;
    }
    cv.cv.addEventListener('pointerdown', e => { const p = cv.pos(e); q = [(p.x - 20) / 640, (p.y - 10) / 360]; search(); });
    V.slider(ctr, 'M (links per node)', 2, 10, 1, M, v => { M = v; build(); });
    V.btn(ctr, 'New graph', () => { seed++; build(); }, true);
    const leg = V.h('div', { class: 'legend' }); el.append(leg, note);
    build();
  };

  /* ---------- IVF (inverted file) partitioned search ---------- */
  A.viz.ivf = el => {
    V.title(el, 'IVF: cluster vectors into cells, search only the nprobe nearest cells (click to move query)');
    const cv = V.canvas(el, 680, 360), ctr = V.ctrls(el), note = V.note(el);
    const r = V.rng(12), pts = Array.from({ length: 500 }, () => [r(), r()]);
    let nlist = 16, nprobe = 2, q = [0.42, 0.57], cents, assign;
    function train() {
      cents = pts.slice(0, nlist).map(p => p.slice());
      for (let it = 0; it < 12; it++) {
        assign = pts.map(p => { let b = 0, bd = 9; cents.forEach((c, k) => { const dd = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2; if (dd < bd) { bd = dd; b = k; } }); return b; });
        cents = cents.map((c, k) => { const m = pts.filter((_, i) => assign[i] === k); return m.length ? [m.reduce((s, p) => s + p[0], 0) / m.length, m.reduce((s, p) => s + p[1], 0) / m.length] : c; });
      }
      draw();
    }
    function draw() {
      const C = V.colors(), X = p => 10 + p[0] * 660, Y = p => 10 + p[1] * 340; cv.clear();
      const dq = p => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
      const probe = new Set(cents.map((c, k) => k).sort((a, b) => dq(cents[a]) - dq(cents[b])).slice(0, nprobe));
      // Voronoi-ish background
      for (let px = 0; px < 680; px += 8) for (let py = 0; py < 360; py += 8) { const p = [(px - 10) / 660, (py - 10) / 340]; let b = 0, bd = 9; cents.forEach((c, k) => { const dd = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2; if (dd < bd) { bd = dd; b = k; } }); cv.ctx.fillStyle = probe.has(b) ? C.c[2] + '30' : (b % 2 ? C.panel2 : 'transparent'); cv.ctx.fillRect(px, py, 8, 8); }
      const cand = pts.map((p, i) => i).filter(i => probe.has(assign[i]));
      const kk = 5, approx = cand.sort((a, b) => dq(pts[a]) - dq(pts[b])).slice(0, kk), exact = pts.map((_, i) => i).sort((a, b) => dq(pts[a]) - dq(pts[b])).slice(0, kk);
      const recall = approx.filter(i => exact.includes(i)).length / kk;
      pts.forEach((p, i) => V.dot(cv.ctx, X(p), Y(p), approx.includes(i) ? 5 : 2.2, approx.includes(i) ? C.c[0] : exact.includes(i) ? C.bad : probe.has(assign[i]) ? C.c[2] : C.faint));
      cents.forEach(c => { cv.ctx.fillStyle = C.text; cv.ctx.fillRect(X(c) - 3, Y(c) - 3, 6, 6); });
      V.dot(cv.ctx, X(q), Y(q), 8, C.c[1], C.text);
      note.innerHTML = `Scanned <b>${cand.length}</b>/${pts.length} vectors (${(cand.length / pts.length * 100).toFixed(0)}%) · recall@5 = <b>${(recall * 100).toFixed(0)}%</b>${recall < 1 ? ', red dots are true neighbours missed in un-probed cells' : ''}. Raising nprobe trades speed for recall. IVF-PQ additionally compresses each vector with product quantisation.`;
    }
    cv.cv.addEventListener('pointerdown', e => { const p = cv.pos(e); q = [(p.x - 10) / 660, (p.y - 10) / 340]; draw(); });
    V.slider(ctr, 'nlist (cells)', 4, 40, 1, nlist, v => { nlist = v; nprobe = Math.min(nprobe, v); train(); });
    V.slider(ctr, 'nprobe', 1, 12, 1, nprobe, v => { nprobe = v; draw(); });
    train();
  };

  /* ---------- MMR diversity ---------- */
  A.viz.mmr = el => {
    V.title(el, 'Maximal Marginal Relevance: trade relevance for diversity with λ');
    const cv = V.canvas(el, 680, 320), ctr = V.ctrls(el), note = V.note(el);
    const r = V.rng(31), q = [0.5, 0.5];
    // a tight cluster of near-duplicates close to the query + diverse relevant docs around
    const docs = [...Array.from({ length: 7 }, () => [0.62 + V.gauss(r) * 0.02, 0.55 + V.gauss(r) * 0.02]), ...Array.from({ length: 18 }, () => { const a = r() * 7, rad = 0.12 + r() * 0.3; return [0.5 + Math.cos(a) * rad, 0.5 + Math.sin(a) * rad * 0.8]; })];
    let lambda = 0.5, k = 5;
    const sim = (a, b) => 1 - Math.hypot(a[0] - b[0], a[1] - b[1]);
    function draw() {
      const C = V.colors(), X = p => p[0] * 680, Y = p => p[1] * 320; cv.clear();
      const sel = [], rest = docs.map((_, i) => i);
      while (sel.length < k && rest.length) {
        // MMR = λ·sim(q,d) − (1−λ)·max_{s∈S} sim(d,s)
        let best = null, bs = -1e9;
        rest.forEach(i => { const red = sel.length ? Math.max(...sel.map(j => sim(docs[i], docs[j]))) : 0, s = lambda * sim(q, docs[i]) - (1 - lambda) * red; if (s > bs) { bs = s; best = i; } });
        sel.push(best); rest.splice(rest.indexOf(best), 1);
      }
      docs.forEach((d0, i) => V.dot(cv.ctx, X(d0), Y(d0), 5, sel.includes(i) ? C.c[0] : C.faint));
      sel.forEach((i, n) => V.text(cv.ctx, String(n + 1), X(docs[i]) + 8, Y(docs[i]) - 6, C.text, 12, 'left', 'bold'));
      V.dot(cv.ctx, X(q), Y(q), 8, C.c[1], C.text); V.text(cv.ctx, 'query', X(q) - 12, Y(q) + 16, C.c[1], 11, 'center', 'bold');
      const dup = sel.filter(i => i < 7).length;
      note.innerHTML = `λ = <b>${lambda}</b>: ${dup} of ${k} picks come from the near-duplicate cluster. λ = 1 is pure relevance (returns the duplicates); lower λ spreads picks to cover more distinct information, valuable when chunks overlap or documents repeat.`;
    }
    V.slider(ctr, 'λ', 0, 1, 0.05, lambda, v => { lambda = v; draw(); });
    V.slider(ctr, 'k', 1, 10, 1, k, v => { k = v; draw(); });
    draw();
  };

  /* ---------- Retrieval metrics calculator ---------- */
  A.viz.retrievalMetrics = el => {
    V.title(el, 'Retrieval metrics: click results to toggle relevant/irrelevant');
    const ctr = V.ctrls(el), out = V.h('div'), note = V.note(el); el.append(out, note);
    let rel = [1, 0, 1, 0, 0, 1, 0, 0, 0, 0], totalRel = 4, K = 5;
    V.slider(ctr, 'K', 1, 10, 1, K, v => { K = v; draw(); });
    V.slider(ctr, 'Relevant docs in corpus', 1, 10, 1, totalRel, v => { totalRel = v; draw(); });
    function draw() {
      const C = V.colors(), top = rel.slice(0, K), hits = top.reduce((s, x) => s + x, 0);
      const prec = hits / K, rec = Math.min(1, hits / totalRel), first = rel.indexOf(1), mrr = first >= 0 && first < K ? 1 / (first + 1) : 0;
      let ap = 0, h = 0; top.forEach((x, i) => { if (x) { h++; ap += h / (i + 1); } }); ap /= Math.min(totalRel, K) || 1;
      const dcg = top.reduce((s, x, i) => s + x / Math.log2(i + 2), 0), idcg = Array.from({ length: Math.min(totalRel, K) }, (_, i) => 1 / Math.log2(i + 2)).reduce((s, x) => s + x, 0);
      out.innerHTML = '<div style="margin:8px 0">' + rel.map((x, i) => `<span class="tok" data-i="${i}" style="cursor:pointer;opacity:${i < K ? 1 : .35};background:${x ? C.good + '44' : C.bad + '22'};border-color:${x ? C.good : C.border}">#${i + 1} ${x ? '✓' : '✗'}</span>`).join('') + '</div>';
      out.querySelectorAll('[data-i]').forEach(s => s.onclick = () => { rel[+s.dataset.i] ^= 1; draw(); });
      note.innerHTML = `Precision@${K} <b>${prec.toFixed(2)}</b> · Recall@${K} <b>${rec.toFixed(2)}</b> · Hit@${K} <b>${hits ? 1 : 0}</b> · MRR <b>${mrr.toFixed(2)}</b> · AP@${K} <b>${ap.toFixed(2)}</b> · nDCG@${K} <b>${(idcg ? dcg / idcg : 0).toFixed(2)}</b>. Order-aware metrics (MRR, nDCG, AP) reward putting relevant chunks first, which matters because LLMs read the top of the context most reliably.`;
    }
    draw();
  };
})();
