# AI Atlas: the interactive AI engineering reference

A free, visual, hands-on reference in the spirit of VisuAlgo, covering:

| Section | Highlights |
|---|---|
| General & System Design | REST, GraphQL, gRPC, JSON-RPC, WebSocket, SSE, webhooks, event-driven, serverless, auth/OAuth, gateways & rate limiting, caching, scaling, CAP, observability, LLM app architecture |
| Databases & Retrieval Stores | Relational, document, key-value, wide-column, graph, time-series, OLAP/lakehouse, search engines/BM25, vector DBs, ANN (HNSW, IVF, PQ), pgvector hybrid SQL, vectorless stores |
| Machine Learning | Regression, logistic regression, k-NN, SVM, Naive Bayes, decision trees, random forest, gradient boosting, clustering, PCA, t-SNE/UMAP, metrics, CV, RL, forecasting, recommenders |
| Deep Learning | MLP playground, backprop, activations, optimizers, CNN, RNN/LSTM, attention, Transformer, VAEs, GANs, diffusion, GNNs, ViT/CLIP, speech, SSMs/Mamba |
| Large Language Models | Tokenization (BPE), embeddings, decoding, context windows, KV cache, scaling laws, pre-training, SFT, RLHF/DPO/GRPO, reasoning models, LoRA, quantization, MoE, tool use, structured output, serving, evals, guardrails |
| RAG | Every type: naive, advanced, modular, hybrid (alpha), RRF, reranking, ColBERT, HyDE, multi-query, parent-child, contextual retrieval, RAPTOR, CRAG, Self-RAG, Adaptive, iterative, agentic, GraphRAG, text-to-SQL, multimodal, vectorless, CAG, speculative, memory; evaluation & production |
| MCP, Agents & Protocols | MCP host/client/server, primitives, transports, classic vs stateless (2026-07-28) message flow, tools, elicitation/MRTR, OAuth, building servers, security; agent patterns, ReAct, planning, multi-agent, memory, context engineering, frameworks, A2A, agent evals |

168 topics, 60+ interactive visualizations, 361 academic references (every topic ends with its key papers, RFCs or specs), zero dependencies, zero build step.

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Publish on GitHub Pages

```bash
git init && git add . && git commit -m "AI Atlas"
git branch -M main
git remote add origin https://github.com/zaian1st/ai-atlas.git
git push -u origin main
```

Then in the repository: **Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / `(root)`**.
The site appears at `https://<your-user>.github.io/ai-atlas/` within a minute or two. The `.nojekyll` file tells Pages to serve the files as-is.

## Project structure

```
index.html              shell (top bar, sidebar, main)
assets/core.js          registry + authoring helpers (v, pc, tbl, code, flow), site owner config
assets/app.js           hash router, sidebar, search, topic rendering, code copy buttons
assets/style.css        light/dark theme
assets/viz-*.js         interactive visualizations (sys, ml, dl, llm, rag), vanilla JS + canvas/SVG
content/0X-*.js         topics per section
content/sequences.js    step-through protocol/flow scripts (REST, OAuth, MCP, CRAG, …)
content/references.js   bibliography (R) and topic-to-reference map (T)
```

## Add or edit a topic

Open the relevant `content/0X-*.js` and add an object to the list:

```js
{ id: 'my-topic', group: 'Retrieval', title: 'My topic',
  tags: ['keyword', 'another'],
  summary: 'One-sentence summary shown in cards and search.',
  related: ['hybrid-search'],
  body: `
${v('hybridAlpha')}            <!-- embed any visualization by name -->
<h2>Section</h2><p>HTML content…</p>
${code('python', `print("code is escaped automatically")`)}
` }
```

To remove a topic, delete its object. To remove a whole section, delete its entry in `assets/core.js` and its `<script>` tag in `index.html`.

## License

Code: MIT. Content: CC BY 4.0. Facts change quickly in this field, corrections welcome via issues/PRs.
