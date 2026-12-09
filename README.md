# AI Atlas: the interactive AI engineering reference

A free, visual, hands-on reference in the spirit of VisuAlgo, organised as six milestones with XP, levels, badges and a final 100-question knowledge test.

| Milestone | Highlights |
|---|---|
| 1. General & System Design | REST, GraphQL, gRPC, JSON-RPC, WebSocket, SSE, webhooks, event-driven, serverless, auth/OAuth, gateways & rate limiting, caching, scaling, CAP, observability, LLM app architecture |
| 2. Machine Learning | Regression, logistic regression, k-NN, SVM, Naive Bayes, decision trees, random forest, gradient boosting, clustering, PCA, t-SNE/UMAP, metrics, CV, RL, forecasting, recommenders |
| 3. Deep Learning | MLP playground, backprop, activations, optimizers, CNN, RNN/LSTM, attention, Transformer, GNNs, ViT/CLIP, speech, SSMs/Mamba |
| 4. Gen AI | VAEs, GANs, diffusion, then LLMs: tokenization, embeddings, decoding, context windows, KV cache, scaling laws, pre-training, SFT, RLHF/DPO/GRPO, reasoning models, LoRA, quantization, MoE, tool use, structured output, serving, evals, guardrails |
| 5. Databases, Retrieval & RAG | Relational to graph and time-series stores, search engines/BM25, vector DBs, ANN (HNSW, IVF, PQ), pgvector hybrid SQL, then every RAG type: naive, hybrid (alpha), RRF, reranking, ColBERT, HyDE, contextual retrieval, RAPTOR, CRAG, Self-RAG, Adaptive, agentic, GraphRAG, text-to-SQL, multimodal, vectorless, CAG, evaluation |
| 6. MCP, Agents & Protocols | MCP host/client/server, primitives, transports, classic vs stateless (2026-07-28) message flow, auth, building servers, security; agent patterns, ReAct, planning, multi-agent, memory, context engineering, frameworks, A2A, agent evals |

168 topics, 60+ interactive visualizations, 361 academic references, 100 quiz questions, zero dependencies (two Google Fonts), zero build step.

## Gamification

* **XP**: +10 for completing a topic (button at the end of each page), +5 for using its visualization, +2 per correct answer on your best attempt of each quiz.
* **Levels**: Curious Beginner, Apprentice, Practitioner, Engineer, Architect, AI Atlas Master.
* **Badges**: 22 badges for milestones, checkpoints, streaks, hands-on use and the final test, shown in a trophy cabinet.
* **Daily streak**: any topic, visualization or quiz answer lights up the day; a 28-day calendar on the progress page.
* **Route map**: the home page shows the six milestones as a path of stops with progress rings, ending at the final-test trophy.
* **Quiz feel**: a combo meter, per-question progress steps, confetti on a pass, a level-up celebration, and your best attempts listed after each recorded run.
* **Checkpoint quiz** per milestone, and a **final test** of all 100 questions. Question order and answer options are reshuffled on every attempt; 70% passes.
* Progress is stored in the browser (localStorage) only: no accounts, no tracking.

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
assets/core.js          registry, milestone order (sections + groups), topic relocations, authoring helpers
assets/app.js           hash router, sidebar, search, topic rendering, code copy buttons
assets/style.css        light/dark theme
assets/viz-*.js         interactive visualizations (sys, ml, dl, llm, rag), vanilla JS + canvas/SVG
content/0X-*.js         topics per section
content/sequences.js    step-through protocol/flow scripts (REST, OAuth, MCP, CRAG, …)
content/references.js   bibliography (R) and topic-to-reference map (T)
content/quiz.js         100-question bank (option 0 is correct; shuffled at runtime)
assets/game.js          milestones, XP, levels, badges, checkpoint quizzes and the final test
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
