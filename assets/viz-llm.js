/* LLM visualizations: BPE tokenizer, decoding/sampling, VRAM & KV-cache calculator, quantization, LoRA. */
(function () {
  const A = window.ATLAS, V = A.vu;

  /* ---------- Byte-Pair Encoding, step by step ---------- */
  A.viz.bpe = el => {
    V.title(el, 'Byte-Pair Encoding: learn merges from a corpus, one step at a time');
    const ta = V.h('textarea', {}, 'low lower lowest newer newest wider widest low low newest'); el.append(ta);
    const ctr = V.ctrls(el), out = V.h('div'), note = V.note(el); el.append(out, note);
    let words, merges;
    function reset() {
      // Word-level pre-tokenisation then split into characters with an end-of-word marker
      const counts = {}; ta.value.toLowerCase().split(/\s+/).filter(Boolean).forEach(w => counts[w] = (counts[w] || 0) + 1);
      words = Object.entries(counts).map(([w, c]) => ({ syms: [...w.split(''), '</w>'], c })); merges = []; draw();
    }
    function pairCounts() { const pc = {}; words.forEach(w => { for (let i = 0; i < w.syms.length - 1; i++) { const k = w.syms[i] + '\u0001' + w.syms[i + 1]; pc[k] = (pc[k] || 0) + w.c; } }); return pc; }
    function step() {
      const pc = pairCounts(), best = Object.entries(pc).sort((a, b) => b[1] - a[1])[0];
      if (!best) return; const [a, b] = best[0].split('\u0001');
      merges.push({ a, b, n: best[1] });
      words.forEach(w => { const s = []; for (let i = 0; i < w.syms.length; i++) { if (i < w.syms.length - 1 && w.syms[i] === a && w.syms[i + 1] === b) { s.push(a + b); i++; } else s.push(w.syms[i]); } w.syms = s; });
      draw();
    }
    function draw() {
      const C = V.colors(), vocab = new Set(); words.forEach(w => w.syms.forEach(s => vocab.add(s)));
      const col = s => C.c[[...s].reduce((h, ch) => h + ch.charCodeAt(0), 0) % 7];
      out.innerHTML = '<div style="margin:8px 0">' + words.map(w => `<div style="margin:3px 0"><span style="color:${C.faint};font-size:12px;display:inline-block;width:40px">×${w.c}</span>` +
        w.syms.map(s => `<span class="tok" style="border-color:${col(s)};background:${col(s)}22">${V.esc(s)}</span>`).join('') + '</div>').join('') + '</div>' +
        `<div style="font-size:13px"><b>Merge rules learned (in order):</b> ${merges.map((m, i) => `<span class="pill">${i + 1}. ${V.esc(m.a)} + ${V.esc(m.b)} → ${V.esc(m.a + m.b)} (×${m.n})</span>`).join('') || 'none'}</div>`;
      const nTok = words.reduce((s, w) => s + w.syms.length * w.c, 0);
      note.innerHTML = `Corpus length: <b>${nTok}</b> tokens · distinct symbols: <b>${vocab.size}</b>. Each merge picks the most frequent adjacent pair. Real tokenizers (GPT, Llama) run ~30k to 200k merges on raw <b>bytes</b>, so any string (emoji, code, Arabic) is representable.`;
    }
    V.btn(ctr, 'Merge most frequent pair ▶', step);
    V.btn(ctr, '+5 merges', () => { for (let i = 0; i < 5; i++) step(); }, true);
    V.btn(ctr, 'Reset / use my text', reset, true);
    reset();
  };

  /* ---------- Decoding: temperature, top-k, top-p, min-p ---------- */
  A.viz.sampling = el => {
    V.title(el, 'Next-token sampling: temperature, top-k, top-p (nucleus), min-p');
    const ctr = V.ctrls(el), cv = V.canvas(el, 680, 300), out = V.h('div', { class: 'viz-note' }); el.append(out);
    const prompt = 'The best thing about AI is';
    const cand = [['its', 3.1], ['that', 2.9], ['the', 2.4], ['how', 2.1], ['not', 1.2], ['speed', 1.0], ['scale', 0.9], ['everything', 0.5], ['helping', 0.4], ['nothing', -0.2], ['pizza', -1.2], ['🦄', -2.4]];
    let T = 1, k = 0, p = 1, minp = 0, sampled = [];
    function probs() {
      const logits = cand.map(c => c[1]);
      let pr = V.softmax(logits, Math.max(T, 0.01)); // temperature rescales logits before softmax
      const order = pr.map((v, i) => i).sort((a, b) => pr[b] - pr[a]);
      const keep = new Set();
      let cum = 0;
      order.forEach((i, rank) => {
        const inK = !k || rank < k, inP = cum < p, inMin = pr[i] >= minp * pr[order[0]];
        if (inK && inP && inMin) keep.add(i);
        cum += pr[i];
      });
      const z = [...keep].reduce((s, i) => s + pr[i], 0);
      return { pr, keep, final: pr.map((v, i) => keep.has(i) ? v / z : 0) };
    }
    function draw() {
      const C = V.colors(), { pr, keep, final } = probs(); cv.clear();
      V.text(cv.ctx, `"${prompt} ___"`, 10, 16, C.text, 14, 'left', 'bold');
      const bw = 680 / cand.length;
      cand.forEach(([tok], i) => {
        const x = i * bw + 8, h1 = pr[i] * 210, h2 = final[i] * 210;
        cv.ctx.fillStyle = C.border; cv.ctx.fillRect(x, 260 - h1, bw - 16, h1);
        cv.ctx.fillStyle = keep.has(i) ? C.c[0] : C.bad + '55'; cv.ctx.fillRect(x + 6, 260 - h2, bw - 28, h2);
        V.text(cv.ctx, tok, x + (bw - 16) / 2, 276, keep.has(i) ? C.text : C.faint, 12, 'center', keep.has(i) ? 'bold' : '');
        V.text(cv.ctx, (final[i] * 100).toFixed(1) + '%', x + (bw - 16) / 2, 252 - Math.max(h1, h2), C.muted, 10, 'center');
      });
      const H = -final.reduce((s, q) => s + (q > 0 ? q * Math.log2(q) : 0), 0);
      out.innerHTML = `Kept <b>${keep.size}</b>/${cand.length} tokens · entropy <b>${H.toFixed(2)} bits</b> · grey = raw softmax(logits/T), blue = renormalised after filtering.<br>Samples: ${sampled.map(s => `<span class="pill">${s}</span>`).join('') || 'none'}`;
    }
    V.slider(ctr, 'Temperature', 0, 2.5, 0.05, T, v => { T = v; draw(); });
    V.slider(ctr, 'Top-k (0=off)', 0, 12, 1, k, v => { k = v; draw(); });
    V.slider(ctr, 'Top-p', 0.05, 1, 0.01, p, v => { p = v; draw(); });
    V.slider(ctr, 'Min-p', 0, 0.5, 0.01, minp, v => { minp = v; draw(); });
    V.btn(ctr, 'Sample ×10', () => {
      const { final } = probs();
      for (let n = 0; n < 10; n++) { let r = Math.random(), i = 0; while (i < final.length - 1 && (r -= final[i]) > 0) i++; sampled.push(cand[i][0]); }
      sampled = sampled.slice(-30); draw();
    });
    V.btn(ctr, 'Greedy (T→0)', () => { T = 0; ctr.querySelector('input').value = 0; ctr.querySelector('.val').textContent = '0'; draw(); }, true);
    draw();
  };

  /* ---------- VRAM / KV cache calculator ---------- */
  A.viz.kvcache = el => {
    V.title(el, 'GPU memory calculator: weights + KV cache');
    const ctr = V.ctrls(el), cv = V.canvas(el, 680, 120), out = V.h('div', { class: 'viz-note' }); el.append(out);
    const presets = {
      'Llama-3.1-8B (GQA)': { P: 8, L: 32, kv: 8, d: 128 },
      'Llama-3.1-70B (GQA)': { P: 70, L: 80, kv: 8, d: 128 },
      'Mistral-7B (GQA)': { P: 7.2, L: 32, kv: 8, d: 128 },
      'Llama-2-7B (MHA)': { P: 6.7, L: 32, kv: 32, d: 128 },
      'Qwen2.5-32B (GQA)': { P: 32.5, L: 64, kv: 8, d: 128 }
    };
    let m = { ...presets['Llama-3.1-8B (GQA)'] }, wb = 2, kvb = 2, ctx = 8192, batch = 1;
    V.select(ctr, 'Model', Object.keys(presets), 'Llama-3.1-8B (GQA)', v => { m = { ...presets[v] }; draw(); });
    V.select(ctr, 'Weights', [['4', 'FP32'], ['2', 'BF16/FP16'], ['1', 'INT8/FP8'], ['0.5', 'INT4 (GPTQ/AWQ)']], '2', v => { wb = +v; draw(); });
    V.select(ctr, 'KV cache', [['2', 'FP16'], ['1', 'FP8/INT8'], ['0.5', 'INT4']], '2', v => { kvb = +v; draw(); });
    V.slider(ctr, 'Context tokens', 512, 131072, 512, ctx, v => { ctx = v; draw(); }, v => v.toLocaleString());
    V.slider(ctr, 'Batch (concurrent seqs)', 1, 64, 1, batch, v => { batch = v; draw(); });
    function draw() {
      const C = V.colors();
      const wGB = m.P * 1e9 * wb / 1e9;
      // KV bytes = 2 (K and V) × layers × kv_heads × head_dim × tokens × batch × bytes/elem
      const kvGB = 2 * m.L * m.kv * m.d * ctx * batch * kvb / 1e9, ovh = (wGB + kvGB) * 0.1, tot = wGB + kvGB + ovh;
      cv.clear(); const scale = 640 / Math.max(tot, 80);
      [[wGB, C.c[0], 'weights'], [kvGB, C.c[1], 'KV cache'], [ovh, C.c[4], '~10% activations/overhead']].reduce((x, [v, col, n]) => { cv.ctx.fillStyle = col; cv.ctx.fillRect(x, 30, v * scale, 40); if (v * scale > 60) V.text(cv.ctx, n, x + 6, 50, '#fff', 11, 'left', 'bold'); return x + v * scale; }, 20);
      [24, 48, 80].forEach(g => { const x = 20 + g * scale; if (x < 670) { V.line(cv.ctx, x, 20, x, 85, C.text, 1, [3, 3]); V.text(cv.ctx, g + ' GB GPU', x, 100, C.muted, 10, 'center'); } });
      const perTok = 2 * m.L * m.kv * m.d * kvb;
      out.innerHTML = `Weights <b>${wGB.toFixed(1)} GB</b> + KV cache <b>${kvGB.toFixed(2)} GB</b> (${(perTok / 1024).toFixed(0)} KB per token) + overhead ≈ <b>${tot.toFixed(1)} GB</b>.<br>
        KV = 2 × ${m.L} layers × ${m.kv} KV-heads × ${m.d} head-dim × ${ctx.toLocaleString()} tokens × ${batch} seq × ${kvb} B. Compare Llama-2-7B (MHA, 32 KV heads) with Llama-3-8B (GQA, 8 KV heads): <b>4× smaller cache</b>.`;
    }
    draw();
  };

  /* ---------- Quantization ---------- */
  A.viz.quant = el => {
    V.title(el, 'Weight quantization: FP16 → INT8/INT4, per-tensor vs per-group scales');
    const cv = V.canvas(el, 680, 280), ctr = V.ctrls(el), note = V.note(el);
    const r = V.rng(3);
    // Mostly small weights plus a few outliers: the reason per-group scaling matters
    const w = Array.from({ length: 512 }, (_, i) => V.gauss(r) * 0.02 * (i % 64 === 7 ? 8 : 1));
    let bits = 4, group = 64, sym = true;
    function q() {
      const out = [], levels = 2 ** bits;
      for (let g0 = 0; g0 < w.length; g0 += group) {
        const g = w.slice(g0, g0 + group);
        if (sym) { const s = Math.max(...g.map(Math.abs)) / (levels / 2 - 1); g.forEach(v => out.push(Math.round(v / s) * s)); } // absmax symmetric
        else { const mn = Math.min(...g), mx = Math.max(...g), s = (mx - mn) / (levels - 1), z = Math.round(-mn / s); g.forEach(v => out.push((Math.max(0, Math.min(levels - 1, Math.round(v / s) + z)) - z) * s)); } // zero-point
      }
      return out;
    }
    function draw() {
      const C = V.colors(), qw = q(); cv.clear();
      const show = 128, bw = 680 / show;
      for (let i = 0; i < show; i++) {
        const x = i * bw, y0 = 140;
        cv.ctx.fillStyle = C.c[0] + '88'; cv.ctx.fillRect(x, y0, bw - 1, -w[i] * 700);
        V.dot(cv.ctx, x + bw / 2, y0 - qw[i] * 700, 2.2, C.c[1]);
      }
      V.line(cv.ctx, 0, 140, 680, 140, C.faint, 1);
      const mse = w.reduce((s, v, i) => s + (v - qw[i]) ** 2, 0) / w.length, sig = w.reduce((s, v) => s + v * v, 0) / w.length;
      const bitsPer = bits + (16 / group) * (sym ? 1 : 2);
      note.innerHTML = `Bars = original FP weights (first 128), dots = de-quantised values. SQNR <b>${(10 * Math.log10(sig / mse)).toFixed(1)} dB</b> · effective <b>${bitsPer.toFixed(2)} bits/weight</b> (incl. FP16 scales) · memory vs FP16: <b>${(bitsPer / 16 * 100).toFixed(0)}%</b>. One outlier per 64 weights ruins a single per-tensor scale; small groups (GPTQ/AWQ use 128) isolate it.`;
    }
    V.slider(ctr, 'Bits', 2, 8, 1, bits, v => { bits = v; draw(); });
    V.select(ctr, 'Group size', [['512', 'per-tensor (512)'], ['128', '128'], ['64', '64'], ['32', '32']], '64', v => { group = +v; draw(); });
    V.select(ctr, 'Scheme', [['sym', 'Symmetric absmax'], ['asym', 'Asymmetric (zero-point)']], 'sym', v => { sym = v === 'sym'; draw(); });
    draw();
  };

  /* ---------- LoRA parameter counter ---------- */
  A.viz.lora = el => {
    V.title(el, 'LoRA: W′ = W + (α/r)·B·A, train only A and B');
    const ctr = V.ctrls(el), cv = V.canvas(el, 680, 220), out = V.h('div', { class: 'viz-note' }); el.append(out);
    let d = 4096, r = 16, layers = 32, mods = 4;
    function draw() {
      const C = V.colors(); cv.clear();
      const full = d * d, lora = 2 * d * r, S = 160 / d;
      const box = (x, y, w, h, col, label) => { cv.ctx.fillStyle = col + '44'; cv.ctx.strokeStyle = col; cv.ctx.lineWidth = 2; cv.ctx.fillRect(x, y, w, h); cv.ctx.strokeRect(x, y, w, h); V.text(cv.ctx, label, x + w / 2, y + h + 12, C.text, 11, 'center'); };
      box(30, 20, d * S, d * S, C.c[0], `W (frozen) ${d}×${d}`);
      V.text(cv.ctx, '+', 215, 100, C.text, 22, 'center', 'bold');
      const rw = Math.max(3, r * S * 4);
      box(240, 20, rw, d * S, C.c[1], `B ${d}×${r}`);
      V.text(cv.ctx, '×', 255 + rw, 100, C.text, 18, 'center', 'bold');
      box(270 + rw, 80, d * S, rw, C.c[2], `A ${r}×${d}`);
      V.text(cv.ctx, 'B is initialised to zero, so training starts exactly at the base model.', 460, 190, C.muted, 11, 'center');
      const tot = full * layers * mods, tr = lora * layers * mods;
      out.innerHTML = `Per matrix: full fine-tune <b>${full.toLocaleString()}</b> params vs LoRA <b>${lora.toLocaleString()}</b> (${(lora / full * 100).toFixed(2)}%).<br>Across ${layers} layers × ${mods} adapted projections (q,k,v,o): <b>${(tr / 1e6).toFixed(1)}M</b> trainable vs <b>${(tot / 1e9).toFixed(2)}B</b>. Adapter file ≈ <b>${(tr * 2 / 1e6).toFixed(0)} MB</b> in FP16. QLoRA additionally stores W in 4-bit NF4.`;
    }
    V.select(ctr, 'Hidden size d', [['2048', '2048'], ['4096', '4096 (7 to 8B)'], ['8192', '8192 (70B)']], '4096', v => { d = +v; draw(); });
    V.slider(ctr, 'Rank r', 1, 256, 1, r, v => { r = v; draw(); });
    V.slider(ctr, 'Layers', 1, 80, 1, layers, v => { layers = v; draw(); });
    V.slider(ctr, 'Adapted matrices/layer', 1, 7, 1, mods, v => { mods = v; draw(); });
    draw();
  };

  /* ---------- Context window / prompt budget ---------- */
  A.viz.contextBudget = el => {
    V.title(el, 'Context window budget: what fills the window in a RAG/agent call');
    const ctr = V.ctrls(el), cv = V.canvas(el, 680, 90), out = V.h('div', { class: 'viz-note' }); el.append(out);
    let win = 128000, sys = 1500, tools = 4000, hist = 12000, k = 8, chunk = 600, outTok = 2000;
    function draw() {
      const C = V.colors(); cv.clear();
      const parts = [['system', sys, C.c[3]], ['tool defs', tools, C.c[4]], ['history', hist, C.c[0]], ['retrieved', k * chunk, C.c[2]], ['output reserve', outTok, C.c[1]]];
      const used = parts.reduce((s, p) => s + p[1], 0), S = 640 / Math.max(win, used);
      parts.reduce((x, [n, v, col]) => { cv.ctx.fillStyle = col; cv.ctx.fillRect(x, 20, v * S, 36); if (v * S > 50) V.text(cv.ctx, n, x + 4, 38, '#fff', 10.5, 'left', 'bold'); return x + v * S; }, 20);
      V.line(cv.ctx, 20 + win * S, 10, 20 + win * S, 70, C.bad, 2); V.text(cv.ctx, 'window ' + win.toLocaleString(), 20 + win * S - 4, 80, C.bad, 10, 'right');
      out.innerHTML = `Used <b>${used.toLocaleString()}</b> / ${win.toLocaleString()} tokens (${(used / win * 100).toFixed(1)}%). ${used > win ? '<b style="color:var(--bad)">Overflow!</b> ' : ''}Bigger windows are not free: cost and latency scale with input tokens, and recall of facts buried mid-context degrades ("lost in the middle"). Prompt caching makes the stable prefix (system + tools) cheap.`;
    }
    V.select(ctr, 'Window', [['8192', '8K'], ['32000', '32K'], ['128000', '128K'], ['200000', '200K'], ['1000000', '1M']], '128000', v => { win = +v; draw(); });
    V.slider(ctr, 'History', 0, 100000, 1000, hist, v => { hist = v; draw(); }, v => v.toLocaleString());
    V.slider(ctr, 'Top-k chunks', 0, 50, 1, k, v => { k = v; draw(); });
    V.slider(ctr, 'Chunk tokens', 100, 2000, 50, chunk, v => { chunk = v; draw(); });
    V.slider(ctr, 'Tool schema tokens', 0, 30000, 500, tools, v => { tools = v; draw(); }, v => v.toLocaleString());
    draw();
  };
})();
