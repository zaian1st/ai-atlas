# AI Atlas: the interactive AI engineering reference

A free, visual, hands-on reference in the spirit of VisuAlgo, organised as ten milestones and ten concept decks, with XP, levels, streaks, badges and a 100-question final test drawn from a 172-question bank.

| Milestone | Highlights |
|---|---|
| 1. General & System Design | REST, GraphQL, gRPC, JSON-RPC, WebSocket, SSE, webhooks, event-driven, serverless, auth/OAuth, gateways & rate limiting; backend essentials (HTTP status codes, async/await, Pydantic, background jobs, idempotency and retries, S3 uploads); caching, scaling, CAP, observability |
| 2. Machine Learning | Regression, logistic regression, k-NN, SVM, Naive Bayes, decision trees, random forest, gradient boosting, clustering, PCA, t-SNE/UMAP, metrics, CV, RL, forecasting, recommenders |
| 3. Deep Learning | MLP playground, backprop, activations, optimizers, CNN, RNN/LSTM, attention, Transformer, GNNs, ViT/CLIP, speech, SSMs/Mamba |
| 4. Gen AI | VAEs, GANs, diffusion, then LLMs: tokenization, embeddings, decoding, context windows, KV cache, scaling laws, pre-training, SFT, RLHF/DPO/GRPO, reasoning models, LoRA, quantization, distillation, MoE, tokenizer bias, logit bias, RoPE scaling, attention sinks, ring attention, token pricing, open vs closed models, tool use, structured output |
| 5. Databases, Retrieval & RAG | Relational to graph and time-series stores, search engines/BM25, vector DBs, ANN (HNSW, IVF, PQ), pgvector hybrid SQL, then every RAG type: naive, hybrid (alpha), RRF, reranking, ColBERT, HyDE, contextual retrieval, RAPTOR, CRAG, Self-RAG, Adaptive, agentic, GraphRAG, hierarchical, RAG-Fusion, real-time, text-to-SQL, multimodal, vectorless, CAG, citations, retrieval metrics, the cosine similarity trap |
| 6. MCP, Agents & Protocols | MCP host/client/server, primitives, transports, classic vs stateless (2026-07-28) message flow, auth, building servers, security; the agent loop, stop conditions, patterns, ReAct, planning, multi-agent, memory, context engineering, Agent Skills, LangGraph, OpenAI Agents SDK, A2A |
| 7. Evals & Observability | Golden datasets, error analysis, human labeling, synthetic data, LLM-as-a-judge, pairwise and rubric scoring, RAG and agent evals, tool-call accuracy, eval gates in CI, A/B tests, feedback loops, tracing, Langfuse, OpenTelemetry GenAI, P95 latency |
| 8. AI System Design | Reference architecture, model routing and fallbacks, multi-tenancy, RAG vs fine-tuning, TTFT and throughput, vLLM, continuous batching, PagedAttention, speculative decoding and Medusa, prompt and prefix caching, context management, token budgets, GPU vs API cost, batch inference, rate limits |
| 9. AI Security | OWASP Top 10 for LLMs (2026), prompt injection, indirect injection, jailbreaks, poisoning, guardrails, output validation, PII redaction, moderation, red teaming, data leakage, RAG access control, differential privacy, least privilege, sandboxing, agent authorization, secrets, audit logs |
| 10. Deployment & LLMOps | Docker, Compose, Kubernetes, GPU instances, Ollama, autoscaling, CI/CD, GitHub Actions, environment configs, IaC, feature flags, canaries, rollbacks, prompt and model versioning, health checks, alerts |

258 topics, 60+ interactive visualizations, 464 academic and primary references, 172 quiz questions, 10 concept decks (188 concepts), zero dependencies (two Google Fonts), zero build step.

## Gamification

* **XP**: +10 for completing a topic (button at the end of each page), +5 for using its visualization, +2 per correct answer on your best attempt of each quiz.
* **Levels**: Curious Beginner, Apprentice, Practitioner, Engineer, Architect, AI Atlas Master.
* **Badges**: 40 badges for milestones, checkpoints, concept decks, streaks, hands-on use and the final test, shown in a trophy cabinet.
* **Concept decks**: ten interview-style checklists (backend, LLM, RAG, kinds of RAG, agents, evals, AI system design, AI security, deployment, deep cuts). Each concept links to its page and ticks off when that page is completed.
* **Daily streak**: any topic, visualization or quiz answer lights up the day; a 28-day calendar on the progress page.
* **Route map**: the home page shows the ten milestones as a path of stops with progress rings, ending at the final-test trophy.
* **Quiz feel**: a combo meter, per-question progress steps, confetti on a pass, a level-up celebration, and your best attempts listed after each recorded run.
* **Checkpoint quiz** per milestone, and a **final test** of 100 questions drawn at random from the whole bank. Every attempt is a new draw with shuffled order and answer options; 70% passes.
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
assets/viz-*.js         interactive visualizations (sys, ml, dl, llm, rag, ops), vanilla JS + canvas/SVG
content/0X-*.js         topics per section
content/sequences.js    step-through protocol/flow scripts (REST, OAuth, MCP, CRAG, …)
content/references.js   bibliography (R) and topic-to-reference map (T)
content/quiz.js         question bank part 1; quiz-2.js part 2 (option 0 is correct; shuffled at runtime)
content/decks.js        concept decks: [label, topic id] checklists
content/references-2.js references for topics added in the December 2026 update
assets/game.js          milestones, XP, levels, streaks, badges, concept decks, checkpoint quizzes and the final test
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
