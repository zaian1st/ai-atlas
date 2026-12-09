/* AI Atlas core registry.
   Content files call ATLAS.add(...), keeps content decoupled from rendering,
   so adding a topic never requires touching the app code. */
window.ATLAS = {
  // Site owner shown in the footer: edit freely
  site: { author: 'Abdelrahman Zaian', url: 'https://zaianabdelrahman.com', repo: 'https://github.com/zaian1st' },
  /* Sections are the learning milestones, in the order they should be studied.
     `groups` fixes the order of sub-groups inside a section (topics keep file order within a group). */
  sections: [
    { id: 'general', title: 'General & System Design', color: '#4f8cff',
      tint: ['#cfe0ff', '#e7efff', '#dcd6ff'],
      groups: ['APIs & Communication', 'System Design'],
      desc: 'API styles (REST, GraphQL, gRPC, WebSocket, SSE, webhooks, events), serverless, auth, and the system-design building blocks every AI system sits on.' },
    { id: 'ml', title: 'Machine Learning', color: '#f5a623',
      tint: ['#ffdcb5', '#fff1d4', '#ffd2c8'],
      groups: ['Foundations', 'Supervised: Linear & Instance-based', 'Trees & Ensembles', 'Unsupervised Learning', 'Other Paradigms'],
      desc: 'Classical ML: regression, trees, random forest, boosting, SVM, k-NN, clustering, dimensionality reduction, metrics and the bias-variance trade-off.' },
    { id: 'dl', title: 'Deep Learning', color: '#e64980',
      tint: ['#ffcddd', '#ffe8ef', '#e6d6ff'],
      groups: ['Foundations', 'Architectures'],
      desc: 'Neurons to Transformers: backprop, activations, optimizers, CNN, RNN/LSTM, attention, GNNs, vision Transformers, speech models and training at scale.' },
    { id: 'llm', title: 'Gen AI', color: '#b26bff',
      tint: ['#e0d2ff', '#f3ecff', '#cde4ff'],
      groups: ['Generative Models', 'LLM Core Concepts', 'LLM Training & Adaptation', 'Using LLMs'],
      desc: 'Generative AI: VAEs, GANs and diffusion models, then large language models: tokenization, embeddings, decoding, KV cache, pre-training to RLHF/DPO, LoRA, quantization, MoE, prompting, tool use, serving and evaluation.' },
    { id: 'rag', title: 'Databases, Retrieval & RAG', color: '#00b5d8',
      tint: ['#c6efe9', '#e4f7f0', '#d3e5ff'],
      groups: ['Database Fundamentals', 'Vector & Retrieval Stores', 'RAG Foundations', 'Retrieval', 'Advanced Indexing', 'RAG Architectures', 'Evaluation & Production'],
      desc: 'From databases and vector stores (relational to graph, HNSW, IVF, PQ, vectorless) to every RAG flavour: naive, hybrid (alpha), RRF, reranking, HyDE, CRAG, Self-RAG, Adaptive, Agentic, GraphRAG, RAPTOR, CAG and evaluation.' },
    { id: 'mcp', title: 'MCP, Agents & Protocols', color: '#ff7a59',
      tint: ['#ffd5c6', '#fff0de', '#ffe5b0'],
      groups: ['Model Context Protocol', 'AI Agents'],
      desc: 'Model Context Protocol (host/client/server, primitives, transports, auth, stateless 2026 spec), agent patterns, memory, multi-agent systems and A2A.' }
  ],
  // Topics that live in a different milestone than the file that defines them: id -> [section, group]
  // Gradient for the final test stop
  finalTint: ['#ffe9a8', '#fff4cf', '#dff0c4'],
  relocate: {
    autoencoders: ['llm', 'Generative Models'],
    gans: ['llm', 'Generative Models'],
    diffusion: ['llm', 'Generative Models']
  },
  /** Apply relocations and order all topics by milestone, then by group order. Called once by the app. */
  finalize() {
    Object.entries(this.relocate).forEach(([id, [sec, group]]) => { const t = this.byId[id]; if (t) { t.section = sec; t.group = group; } });
    const ordered = [];
    this.sections.forEach(s => {
      const inSec = this.topics.filter(t => t.section === s.id);
      const rank = t => { const i = (s.groups || []).indexOf(t.group); return i < 0 ? 99 : i; };
      // stable sort keeps file order inside each group
      inSec.map((t, i) => [t, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).forEach(([t]) => ordered.push(t));
    });
    this.topics = ordered;
  },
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
