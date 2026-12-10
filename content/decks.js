/* Concept decks: checklists of interview-style concepts, each item linked to the topic that covers it.
   Completing every topic in a deck earns that deck's badge. Format: [label, topic id]. */
ATLAS.decks = [
  { id: 'backend', title: 'Backend concepts', color: '#4f8cff', items: [
    ['REST APIs', 'rest'], ['HTTP and status codes', 'http-basics'], ['Async and await', 'async-await'], ['Streaming with SSE', 'sse'],
    ['WebSockets', 'websocket'], ['Authentication with JWT', 'api-auth'], ['OAuth 2.0', 'api-auth'], ['SQL vs NoSQL', 'sql-vs-nosql'],
    ['Database indexing', 'db-indexes'], ['Transactions and ACID', 'db-acid-base'], ['Caching with Redis', 'caching'], ['Message queues', 'event-driven'],
    ['Background jobs', 'background-jobs'], ['Rate limiting', 'api-gateway'], ['Idempotency keys', 'idempotency-retries'], ['Retries with backoff', 'idempotency-retries'],
    ['File uploads to S3', 'file-uploads'], ['Pagination', 'api-design'], ['Input validation with Pydantic', 'pydantic-validation'], ['Logging and monitoring', 'observability']] },
  { id: 'llm', title: 'LLM concepts', color: '#b26bff', items: [
    ['Tokenization', 'tokenization'], ['Transformer architecture', 'transformer'], ['Self-attention', 'attention'], ['Context windows', 'context-window'],
    ['KV cache', 'kv-cache'], ['Temperature and top-p', 'decoding'], ['System prompts', 'prompt-engineering'], ['Few-shot prompting', 'prompting-techniques'],
    ['Chain of thought', 'prompting-techniques'], ['Reasoning models', 'reasoning-models'], ['Structured outputs', 'structured-output'], ['Prompt caching', 'prompt-caching'],
    ['Token pricing', 'token-pricing'], ['Hallucinations', 'hallucination'], ['Multimodal inputs', 'vit-multimodal'], ['Fine-tuning with LoRA', 'peft-lora'],
    ['QLoRA', 'peft-lora'], ['Quantization', 'quantization'], ['Distillation', 'distillation'], ['Open vs closed models', 'open-vs-closed']] },
  { id: 'rag', title: 'RAG concepts', color: '#00b5d8', items: [
    ['Embeddings', 'embeddings'], ['Cosine similarity', 'similarity-metrics'], ['Chunking strategies', 'chunking'], ['Vector databases', 'vector-db'],
    ['pgvector', 'pgvector'], ['HNSW indexes', 'hnsw'], ['Metadata filtering', 'metadata-filtering'], ['BM25 keyword search', 'bm25'],
    ['Hybrid search', 'hybrid-search'], ['Reranking', 'reranking'], ['Query rewriting', 'query-transformation'], ['HyDE', 'hyde'],
    ['Contextual retrieval', 'contextual-retrieval'], ['Parent-child chunking', 'parent-child'], ['Document parsing', 'document-parsing'], ['Citations', 'citations'],
    ['GraphRAG', 'graph-rag'], ['Agentic RAG', 'agentic-rag'], ['Recall@k', 'retrieval-metrics'], ['MRR and nDCG', 'retrieval-metrics']] },
  { id: 'rag-kinds', title: 'Kinds of RAG', color: '#0891b2', items: [
    ['Semantic RAG', 'dense-retrieval'], ['Hybrid RAG', 'hybrid-search'], ['Graph RAG', 'graph-rag'], ['Hierarchical RAG', 'hierarchical-rag'],
    ['Multimodal RAG', 'multimodal-rag'], ['Agentic RAG', 'agentic-rag'], ['Corrective RAG', 'crag'], ['Self-RAG', 'self-rag'],
    ['Adaptive RAG', 'adaptive-rag'], ['RAG-Fusion', 'rag-fusion'], ['Real-time RAG', 'realtime-rag'], ['Speculative RAG', 'speculative-rag']] },
  { id: 'agents', title: 'AI agents concepts', color: '#ff7a59', items: [
    ['Tool calling', 'function-calling'], ['The agent loop', 'agent-loop'], ['ReAct pattern', 'react-agent'], ['Planning', 'plan-execute'],
    ['Reflection', 'reflection'], ['Short-term memory', 'agent-memory'], ['Long-term memory', 'agent-memory'], ['MCP servers', 'mcp-server-types'],
    ['MCP clients', 'mcp-architecture'], ['Agent skills', 'agent-skills'], ['Multi-agent handoffs', 'multi-agent'], ['Orchestrator-worker pattern', 'agent-patterns'],
    ['LangGraph', 'langgraph'], ['OpenAI Agents SDK', 'openai-agents-sdk'], ['State and checkpoints', 'langgraph'], ['Human in the loop', 'human-in-the-loop'],
    ['Context engineering', 'context-engineering'], ['Context compaction', 'context-management'], ['Stop conditions', 'stop-conditions'], ['A2A protocol', 'a2a']] },
  { id: 'evals', title: 'Evals concepts', color: '#16a34a', items: [
    ['Golden datasets', 'golden-datasets'], ['Error analysis', 'error-analysis'], ['LLM as a judge', 'llm-as-judge'], ['Pairwise comparison', 'pairwise-comparison'],
    ['Rubric scoring', 'rubric-scoring'], ['Faithfulness', 'rag-eval'], ['Answer relevance', 'rag-eval'], ['Context precision', 'rag-eval'],
    ['Tool call accuracy', 'tool-call-accuracy'], ['Trajectory evals', 'tool-call-accuracy'], ['Regression evals in CI', 'eval-gates-ci'], ['A/B testing prompts', 'ab-testing-prompts'],
    ['Human labeling', 'human-labeling'], ['Synthetic test data', 'synthetic-test-data'], ['Tracing', 'llm-tracing'], ['Langfuse', 'langfuse'],
    ['OpenTelemetry for LLMs', 'otel-genai'], ['P95 latency', 'latency-percentiles'], ['Cost per request', 'token-pricing'], ['User feedback loops', 'user-feedback']] },
  { id: 'aisys', title: 'AI system design', color: '#2563eb', items: [
    ['Model routing', 'model-routing'], ['Model fallbacks', 'model-fallbacks'], ['Semantic caching', 'caching'], ['Prefix caching', 'prompt-caching'],
    ['Token budgets', 'token-budgets'], ['Streaming responses', 'sse'], ['Time to first token', 'ttft-throughput'], ['Throughput vs latency', 'ttft-throughput'],
    ['Inference serving with vLLM', 'llm-serving'], ['Continuous batching', 'continuous-batching'], ['PagedAttention', 'paged-attention'], ['Speculative decoding', 'speculative-decoding'],
    ['GPU vs API cost', 'gpu-vs-api'], ['Batch inference', 'batch-inference'], ['Async job pipelines', 'background-jobs'], ['Provider rate limits', 'provider-rate-limits'],
    ['Multi-tenant design', 'multi-tenant-ai'], ['RAG vs fine-tuning', 'rag-vs-finetuning'], ['Context window management', 'context-management'], ['Cost optimization', 'semantic-cache']] },
  { id: 'security', title: 'AI security', color: '#dc2626', items: [
    ['Prompt injection', 'prompt-injection'], ['Indirect prompt injection', 'indirect-prompt-injection'], ['Jailbreaks', 'jailbreaks'], ['OWASP Top 10 for LLMs', 'owasp-llm-top10'],
    ['Input guardrails', 'guardrails'], ['Output validation', 'output-validation'], ['PII redaction', 'pii-redaction'], ['Data leakage', 'data-leakage'],
    ['Least-privilege tools', 'least-privilege-tools'], ['Tool sandboxing', 'tool-sandboxing'], ['Secrets management', 'secrets-management'], ['API key rotation', 'secrets-management'],
    ['Authorization for agents', 'agent-authorization'], ['Human approval for actions', 'human-in-the-loop'], ['Content moderation', 'content-moderation'], ['Data poisoning', 'data-poisoning'],
    ['Access control in RAG', 'rag-access-control'], ['MCP server trust', 'mcp-security'], ['Audit logging', 'audit-logging'], ['Red teaming', 'red-teaming']] },
  { id: 'deploy', title: 'Deployment', color: '#0d9488', items: [
    ['Docker', 'docker'], ['Docker Compose', 'docker-compose'], ['Kubernetes basics', 'kubernetes'], ['CI/CD pipelines', 'cicd'],
    ['GitHub Actions', 'github-actions'], ['Eval gates in CI', 'eval-gates-ci'], ['Environment configs', 'env-configs'], ['Infrastructure as code', 'iac'],
    ['Serverless functions', 'serverless'], ['GPU instances', 'gpu-instances'], ['Ollama for local models', 'ollama'], ['Autoscaling', 'autoscaling'],
    ['Load balancing', 'load-balancing'], ['Canary releases', 'canary-releases'], ['Feature flags', 'feature-flags'], ['Prompt versioning', 'prompt-versioning'],
    ['Model versioning', 'model-versioning'], ['Health checks', 'health-checks'], ['Alerts and dashboards', 'alerts-dashboards'], ['Rollbacks', 'rollbacks']] },
  { id: 'goat', title: 'Deep cuts: are you a goat at AI?', color: '#e2a11a', items: [
    ['KV cache', 'kv-cache'], ['Tokenizer bias', 'tokenizer-bias'], ['Temperature sampling', 'decoding'], ['Cosine similarity trap', 'cosine-similarity-trap'],
    ['Prefix caching', 'prompt-caching'], ['Cross-encoder reranking', 'reranking'], ['LoRA', 'peft-lora'], ['Logit bias', 'logit-bias'],
    ['Speculative decoding', 'speculative-decoding'], ['RoPE scaling', 'rope-scaling'], ['Attention sink', 'attention-sinks'], ['Mixture of experts', 'mixture-of-experts'],
    ['Conformal prediction', 'conformal-prediction'], ['Ring attention', 'ring-attention'], ['Medusa heads', 'speculative-decoding'], ['Differential privacy in fine-tuning', 'dp-finetuning']] },
];
