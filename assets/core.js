/* AI Atlas core registry.
   Content files call ATLAS.add(...), keeps content decoupled from rendering,
   so adding a topic never requires touching the app code. */
window.ATLAS = {
  // Site owner shown in the footer: edit freely
  site: { author: 'Abdelrahman Zaian', url: 'https://zaianabdelrahman.com', repo: 'https://github.com/zaian1st' },
  sections: [
    { id: 'general', title: 'General & System Design', icon: '⚙', color: '#4f8cff',
      desc: 'API styles (REST, GraphQL, gRPC, WebSocket, SSE, webhooks, events), serverless, auth, and the system-design building blocks every AI system sits on.' },
    { id: 'db', title: 'Databases & Retrieval Stores', icon: '🗄', color: '#2bb673',
      desc: 'Relational, document, key-value, wide-column, graph, time-series, search engines, vector databases, ANN indexes (HNSW, IVF, PQ) and vectorless stores.' },
    { id: 'ml', title: 'Machine Learning', icon: '📈', color: '#f5a623',
      desc: 'Classical ML: regression, trees, random forest, boosting, SVM, k-NN, clustering, dimensionality reduction, metrics and the bias-variance trade-off.' },
    { id: 'dl', title: 'Deep Learning', icon: '🧠', color: '#e64980',
      desc: 'Neurons to Transformers: backprop, activations, optimizers, CNN, RNN/LSTM, autoencoders, GANs, diffusion, GNNs and training tricks.' },
    { id: 'llm', title: 'Large Language Models', icon: '💬', color: '#b26bff',
      desc: 'Tokenization, embeddings, decoding, KV cache, pre-training to RLHF/DPO, LoRA, quantization, MoE, prompting, tool use, serving and evaluation.' },
    { id: 'rag', title: 'Retrieval-Augmented Generation', icon: '🔎', color: '#00b5d8',
      desc: 'Every RAG flavour: naive, advanced, hybrid (alpha), RRF, reranking, HyDE, CRAG, Self-RAG, Adaptive, Agentic, GraphRAG, RAPTOR, vectorless, CAG and evaluation.' },
    { id: 'mcp', title: 'MCP, Agents & Protocols', icon: '🔌', color: '#ff7a59',
      desc: 'Model Context Protocol (host/client/server, primitives, transports, auth, stateless 2026 spec), agent patterns, memory, multi-agent systems and A2A.' }
  ],
  updated: 'December 2026',
  topics: [],
  byId: {},
  viz: {},     // visualization factories: name -> (el, arg) => void
  seq: {},     // sequence-diagram scripts used by the 'seq' viz
  /* --- authoring helpers used by content files --- */
  v(name, arg) { return `<div class="viz" data-viz="${name}"${arg ? ` data-arg="${arg}"` : ''}></div>`; },
  pc(pros, cons) {
    const li = a => a.map(x => `<li>${x}</li>`).join('');
    return `<div class="procon"><div class="pros"><h4>✓ Strengths</h4><ul>${li(pros)}</ul></div><div class="cons"><h4>✗ Weaknesses</h4><ul>${li(cons)}</ul></div></div>`;
  },
  tbl(head, rows) {
    return `<div class="table-wrap"><table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;
  },
  code(lang, src) { return `<pre><code class="lang-${lang}">${src.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code></pre>`; },
  flow(...items) { return `<div class="diagram">${items.map(i => i === '>' ? '<span class="arr">→</span>' : `<div class="box ${i[2] || ''}">${i[0]}${i[1] ? `<small>${i[1]}</small>` : ''}</div>`).join('')}</div>`; },
  add(section, list) {
    list.forEach(t => {
      t.section = section;
      if (this.byId[t.id]) console.warn('Duplicate topic id', t.id);
      this.byId[t.id] = t;
      this.topics.push(t);
    });
  }
};
