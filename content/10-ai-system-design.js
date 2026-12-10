/* Milestone 8: AI system design (serving, latency, cost, routing, context).
   llm-system-design, llm-serving and semantic-cache (cost playbook) are relocated here (see core.js). */
(function () {
const { v, pc, tbl, code, flow } = ATLAS;
ATLAS.add('aisys', [

/* ---------------- Architecture & routing ---------------- */
{ id: 'model-routing', group: 'Architecture & Routing', title: 'Model routing', after: 'llm-system-design',
  tags: ['model routing', 'router', 'llm router', 'cascade', 'routellm', 'frugalgpt', 'cost quality trade-off', 'classifier router'],
  summary: 'Send each request to the cheapest model that can handle it well: small models for easy traffic, frontier models for the hard part.',
  related: ['model-fallbacks', 'token-pricing', 'adaptive-rag', 'open-vs-closed'],
  body: `
${flow(['Request', '', 'a'], '>', ['Router', 'rules, classifier or embedding match', 'b'], '>', ['Small model', '~80% of traffic', 'c'], '>', ['Frontier model', 'hard or high-stakes requests', 'd'])}
${tbl(['Router type', 'How it decides', 'Trade-off'], [
  ['Rules', 'Feature, user tier, input length, keywords', 'Transparent; brittle'],
  ['Classifier', 'Small model predicts "needs strong model?" from labelled examples', 'Cheap at runtime; needs training data'],
  ['Embedding similarity', 'Nearest labelled examples vote', 'Easy to update with new examples'],
  ['LLM router', 'A small LLM reads the request and picks', 'Flexible; adds latency and cost'],
  ['Cascade', 'Try the small model, verify, escalate on low confidence', 'Pays twice on escalations; great when most succeed'],
])}
<p>Research such as FrugalGPT and RouteLLM reports large cost cuts at similar quality by routing or cascading. The catch is measuring "similar quality": evaluate every route on the golden set and keep per-route metrics in production.</p>
`},

{ id: 'model-fallbacks', group: 'Architecture & Routing', title: 'Model fallbacks', after: 'model-routing',
  tags: ['fallback', 'failover', 'model fallback', 'provider outage', 'circuit breaker', 'llm gateway', 'litellm', 'openrouter', 'resilience'],
  summary: 'When a model or provider fails, times out or is rate limited, switch automatically to a backup model, region or provider.',
  related: ['idempotency-retries', 'provider-rate-limits', 'model-routing', 'health-checks'],
  body: `
${code('python', `CHAIN = [
    ("anthropic", "claude-sonnet-4-5"),        # primary
    ("bedrock",   "claude-sonnet-4-5"),        # same model, different provider / region
    ("openai",    "gpt-4.1"),                  # different model family, prompt adapted
]

def complete(messages):
    for provider, model in CHAIN:
        if breaker[provider].open:             # skip providers that are failing right now
            continue
        try:
            return call(provider, model, messages, timeout=30)
        except (Timeout, RateLimited, ServerError) as e:
            breaker[provider].record_failure(e)
    return cached_or_degraded_answer(messages)  # last resort: say so honestly`)}
${tbl(['Design point', 'Advice'], [
  ['Order', 'Same model on another provider or region first, then a different model'],
  ['Prompts', 'Keep a tested prompt per model; do not assume one prompt fits all'],
  ['Retries vs fallback', 'Retry briefly on 429/5xx, fall back after a deadline, not after many retries'],
  ['Circuit breaker', 'Stop sending traffic to a failing provider for a cool-down period'],
  ['Observability', 'Log which model actually served each request; quality differs'],
  ['Gateways', 'LiteLLM, OpenRouter, Portkey or cloud gateways implement chains and keys centrally'],
])}
`},

{ id: 'multi-tenant-ai', group: 'Architecture & Routing', title: 'Multi-tenant AI design', after: 'model-fallbacks',
  tags: ['multi-tenant', 'multi-tenancy', 'tenant isolation', 'noisy neighbour', 'per-tenant quotas', 'namespaces', 'row level security', 'cost attribution', 'saas'],
  summary: 'Serve many customers from one platform without leaking data between them, letting one tenant starve the others, or losing track of who costs what.',
  related: ['metadata-filtering', 'rag-access-control', 'provider-rate-limits', 'secrets-management'],
  body: `
${tbl(['Layer', 'Shared (cheapest)', 'Partitioned', 'Dedicated (strongest isolation)'], [
  ['Vector index', 'One index + tenant_id filter', 'Namespace or collection per tenant', 'Separate index or cluster'],
  ['Database', 'Row-level security on tenant_id', 'Schema per tenant', 'Database per tenant'],
  ['Model access', 'Shared API keys, per-tenant quotas', 'Key per tenant', 'Dedicated deployment or fine-tuned model'],
  ['Prompts and config', 'Global defaults', 'Per-tenant overrides', 'Fully custom'],
])}
<h2>Non-negotiables</h2>
<ul><li><b>Tenant id from the auth token</b>, never from the request body or the model's output, and applied as a mandatory filter in every query.</li>
<li><b>Quotas and rate limits per tenant</b> so one heavy customer cannot exhaust the shared provider limit.</li>
<li><b>Caches keyed by tenant</b>: a semantic cache shared across tenants leaks answers.</li>
<li><b>Cost attribution</b>: tag every trace and token count with the tenant for billing and margins.</li>
<li><b>Tests for leakage</b>: automated checks that tenant A can never retrieve tenant B's documents.</li></ul>
`},

{ id: 'rag-vs-finetuning', group: 'Architecture & Routing', title: 'RAG vs fine-tuning', after: 'multi-tenant-ai',
  tags: ['rag vs fine-tuning', 'fine-tuning', 'rag', 'knowledge', 'behaviour', 'style', 'raft', 'decision', 'prompting first'],
  summary: 'RAG gives a model knowledge it can cite and update; fine-tuning changes how it behaves. Most products need prompting and RAG first, fine-tuning later if at all.',
  related: ['naive-rag', 'fine-tuning-llm', 'peft-lora', 'distillation'],
  body: `
${tbl(['Need', 'Best fit', 'Why'], [
  ['Answer from company documents that change', 'RAG', 'Update the index, not the weights; citations and access control'],
  ['A consistent format, tone or domain jargon', 'Fine-tuning (or strong prompting)', 'Behaviour is learned, not looked up'],
  ['Teach a narrow task cheaply at high volume', 'Fine-tune or distil a small model', 'Lower cost and latency per call'],
  ['Facts that must be verifiable', 'RAG', 'Fine-tuned facts cannot be cited and may be hallucinated'],
  ['Per-user or per-tenant knowledge', 'RAG', 'Filters by user; one model serves everyone'],
  ['Both domain behaviour and fresh knowledge', 'Both (for example RAFT)', 'Fine-tune the model to use retrieved context well'],
])}
${flow(['1. Prompting', 'cheapest, fastest to iterate', 'a'], '>', ['2. + RAG', 'adds knowledge', 'b'], '>', ['3. + fine-tuning', 'only for remaining behaviour gaps', 'c'])}
<div class="callout"><b>Interview phrasing</b>"RAG for what the model should know, fine-tuning for how it should act, and evals to prove either one helped."</div>
`},

/* ---------------- Latency ---------------- */
{ id: 'ttft-throughput', group: 'Latency & Throughput', title: 'Time to first token, and throughput vs latency',
  tags: ['ttft', 'time to first token', 'tpot', 'inter-token latency', 'throughput', 'latency', 'prefill', 'decode', 'tokens per second', 'goodput'],
  summary: 'LLM latency has two phases: prefill (read the prompt, sets TTFT) and decode (one token at a time, sets speed). Bigger batches raise throughput but slow each user.',
  related: ['latency-percentiles', 'continuous-batching', 'kv-cache', 'sse'],
  body: `
${code('text', `total latency  ≈  TTFT  +  (output tokens − 1) × TPOT

TTFT  (time to first token)   queueing + prefill of the whole prompt
TPOT  (time per output token)  one decode step; 1 / TPOT = tokens per second for that user`)}
${tbl(['Phase', 'Bound by', 'Grows with', 'Levers'], [
  ['Prefill', 'Compute (big matrix multiplies)', 'Prompt length', 'Prompt caching, shorter prompts, faster GPUs, chunked prefill'],
  ['Decode', 'Memory bandwidth (reading weights and KV cache per token)', 'Output length, batch size', 'Quantization, speculative decoding, smaller models, fewer output tokens'],
])}
<h2>The core trade-off</h2>
<p>Batching more users together reuses each weight read for more tokens, so <b>throughput</b> (total tokens per second per GPU, which sets cost) rises, but every user waits a little longer per token, so <b>latency</b> rises too. Serving systems pick an operating point under a latency target: maximise "goodput", the throughput of requests that still meet the SLO.</p>
<div class="callout"><b>Streaming changes perception</b>With streaming, users judge speed by TTFT and reading pace (about 5 to 10 tokens per second is faster than people read). Without streaming they wait for the full total.</div>
`},

/* ---------------- Serving ---------------- */
{ id: 'continuous-batching', group: 'Inference Serving', title: 'Continuous batching', after: 'llm-serving',
  tags: ['continuous batching', 'in-flight batching', 'iteration-level scheduling', 'orca', 'static batching', 'dynamic batching', 'gpu utilization'],
  summary: 'Schedule at every decode step instead of per batch: finished requests leave and new ones join immediately, so the GPU never waits for the longest answer.',
  related: ['llm-serving', 'paged-attention', 'ttft-throughput', 'batch-inference'],
  body: `
<p>With <b>static batching</b>, a batch of requests starts together and the GPU slots of short answers sit idle until the longest one finishes. <b>Continuous batching</b> (introduced by Orca, 2022, as iteration-level scheduling) re-forms the batch every decode step. Compare the two below.</p>
${v('batching')}
${tbl(['', 'Static batching', 'Continuous batching'], [
  ['Batch changes', 'Only when all requests finish', 'Every decode iteration'],
  ['Idle slots', 'Many when lengths vary (they always do)', 'Few'],
  ['Throughput', 'Baseline', 'Often several times higher'],
  ['Implemented in', 'Naive servers', 'vLLM, TGI, TensorRT-LLM, SGLang'],
])}
`},

{ id: 'paged-attention', group: 'Inference Serving', title: 'PagedAttention', after: 'continuous-batching',
  tags: ['pagedattention', 'paged attention', 'vllm', 'kv cache', 'memory fragmentation', 'block table', 'prefix sharing', 'copy on write'],
  summary: 'Store the KV cache in small fixed-size blocks, like virtual memory pages, so memory is not wasted on reservations and can be shared between requests.',
  related: ['kv-cache', 'llm-serving', 'continuous-batching', 'prompt-caching'],
  body: `
<p>Before vLLM, servers reserved one contiguous KV-cache region per request sized for the maximum possible length. Most of it stayed empty, and fragmentation wasted more: the vLLM paper measured that existing systems used only about 20 to 40% of KV memory for actual tokens.</p>
${flow(['Logical KV blocks', 'per request, in order', 'a'], '>', ['Block table', 'maps logical to physical blocks', 'b'], '>', ['Physical blocks', 'anywhere in GPU memory, 16 tokens each', 'c'])}
${tbl(['Benefit', 'Why'], [
  ['Near-zero waste', 'Allocate a new block only when the previous one fills (under 4% waste reported)'],
  ['Bigger batches', 'Freed memory holds more concurrent requests, which raises throughput 2 to 4 times in the paper'],
  ['Sharing', 'Requests with the same prefix (system prompt, parallel samples, beam search) point to the same blocks, with copy-on-write'],
])}
<p>PagedAttention is the core of <b>vLLM</b> (Kwon et al., SOSP 2023) and the basis of automatic prefix caching.</p>
`},

{ id: 'speculative-decoding', group: 'Inference Serving', title: 'Speculative decoding and Medusa heads', after: 'paged-attention',
  tags: ['speculative decoding', 'draft model', 'verification', 'medusa', 'medusa heads', 'eagle', 'lookahead', 'acceptance rate', 'lossless'],
  summary: 'A cheap drafter guesses several tokens; the big model checks them all in one pass and keeps the longest correct prefix. Same output distribution, fewer slow steps.',
  related: ['ttft-throughput', 'llm-serving', 'decoding', 'kv-cache'],
  body: `
${flow(['Draft', 'small model proposes 4 tokens', 'a'], '>', ['Verify', 'target model scores all 4 in ONE forward pass', 'b'], '>', ['Accept prefix', 'keep matches, resample first mismatch', 'c'])}
<p>Decoding is memory-bound: checking 5 tokens costs about the same as generating 1. If the draft is usually right, you get several tokens per expensive step. With the rejection-sampling rule of Leviathan et al. (2023) the output distribution is <b>exactly</b> the target model's, so quality is unchanged.</p>
${tbl(['Drafter', 'Idea'], [
  ['Separate small model', 'Same tokenizer, same family (for example 1B drafting for 70B)'],
  ['Medusa heads', 'Extra decoding heads on the big model predict tokens t+2, t+3, ...; candidates verified with tree attention. No second model to serve'],
  ['EAGLE', 'A light head predicts the next hidden features, then tokens; high acceptance rates'],
  ['N-gram / prompt lookup', 'Copy likely continuations from the prompt; great for code edits and RAG quoting'],
])}
<div class="callout"><b>When it helps</b>Typical speed-ups are 2 to 3 times at low batch sizes. At very high batch sizes the GPU is already busy and gains shrink. Acceptance rate is the metric to watch.</div>
`},

/* ---------------- Caching & context ---------------- */
{ id: 'prompt-caching', group: 'Caching & Context', title: 'Prompt caching and prefix caching',
  tags: ['prompt caching', 'prefix caching', 'context caching', 'cache_control', 'kv cache reuse', 'radixattention', 'automatic prefix caching', 'cache hit rate'],
  summary: 'Reuse the computed KV cache for a prompt prefix you have sent before. Cached input tokens are much cheaper and the time to first token drops.',
  related: ['kv-cache', 'paged-attention', 'token-pricing', 'semantic-cache'],
  body: `
${code('text', `[ tools ][ system prompt ][ long document ][ earlier turns ] | [ new user message ]
 └──────────── stable prefix: cached after the first call ──────────┘   └─ new each call ┘`)}
<p>Caches match on an <b>exact prefix</b>. Put stable content first and anything that changes (timestamps, user names, the new question) last, or every call misses.</p>
${tbl(['Where', 'How it works'], [
  ['Anthropic API', 'Mark cache breakpoints with <code>cache_control</code>; a short default lifetime with a longer option; cache reads billed at a small fraction of input price'],
  ['OpenAI API', 'Automatic for long prompts (from about 1,024 tokens); cached tokens discounted'],
  ['Gemini API', 'Implicit caching plus explicit context caches you create and reference'],
  ['Self-hosted', 'vLLM automatic prefix caching, SGLang RadixAttention (prefix tree of KV blocks)'],
])}
${code('python', `client.messages.create(
    model="claude-sonnet-4-5", max_tokens=500,
    system=[{"type": "text", "text": LONG_POLICY_MANUAL,
             "cache_control": {"type": "ephemeral"}}],      # cache everything up to here
    messages=[{"role": "user", "content": question}])
# resp.usage reports cache_creation_input_tokens and cache_read_input_tokens`)}
<div class="callout"><b>Prompt cache vs semantic cache</b>Prompt caching reuses computation for an identical prefix and still generates a fresh answer. A <a href="#/t/caching">semantic cache</a> skips the model entirely by returning a stored answer for a similar question, which is faster but riskier.</div>
`},

{ id: 'context-management', group: 'Caching & Context', title: 'Context window management and compaction', after: 'prompt-caching',
  tags: ['context window management', 'context compaction', 'summarization', 'truncation', 'sliding window', 'context rot', 'lost in the middle', 'memory', 'auto compact'],
  summary: 'Decide what earns a place in the context on every call: budget it, trim or summarise old turns, offload detail to memory or files, and compact long agent runs.',
  related: ['context-engineering', 'context-window', 'agent-memory', 'token-budgets'],
  body: `
${tbl(['Strategy', 'How', 'Risk'], [
  ['Budget by section', 'Fixed shares for system, tools, retrieved context, history, output', 'Needs tuning per feature'],
  ['Truncate', 'Drop the oldest turns or tool results', 'Loses facts the user stated early'],
  ['Summarise / compact', 'Replace old turns with a running summary when usage passes a threshold (for example 80%)', 'Summaries drop details; keep decisions, open tasks and IDs verbatim'],
  ['Offload', 'Write notes, plans and large tool outputs to files or memory; keep a pointer in context', 'Agent must remember to look things up'],
  ['Clear stale tool results', 'Remove bulky tool outputs that have been used', 'Little; usually the cheapest win'],
  ['Retrieve on demand', 'Only bring documents in when needed (RAG, just-in-time file reads)', 'Retrieval quality matters'],
])}
<p>More context is not always better. Models attend unevenly (the "lost in the middle" effect) and quality degrades as irrelevant tokens pile up, sometimes called <b>context rot</b>. Smaller, high-signal contexts are faster, cheaper and usually more accurate.</p>
<div class="callout"><b>Compaction in agents</b>Long-running coding and research agents summarise their own history when the window fills, keep a short task list and key facts, and continue in a fresh context. Test that the summary preserves what the next steps need.</div>
`},

{ id: 'token-budgets', group: 'Caching & Context', title: 'Token budgets', after: 'context-management',
  tags: ['token budget', 'max_tokens', 'thinking budget', 'reasoning effort', 'quotas', 'per-user limits', 'cost control', 'context budget'],
  summary: 'Explicit limits on tokens per call, per step, per user and per day keep latency, cost and runaway agents under control.',
  related: ['token-pricing', 'stop-conditions', 'provider-rate-limits', 'context-management'],
  body: `
${tbl(['Budget', 'Set with', 'Protects against'], [
  ['Output per call', '<code>max_tokens</code>', 'Rambling answers, latency spikes, cost'],
  ['Reasoning per call', 'Thinking budget or reasoning effort parameter', 'Paying for deep thinking on easy questions'],
  ['Input per call', 'Context budget per section (history, RAG chunks, tool output)', 'Context overflow and slow prefill'],
  ['Per agent run', 'Running token and dollar counters', 'Infinite loops and expensive tasks'],
  ['Per user / tenant / day', 'Quotas in the gateway', 'Abuse and surprise bills (OWASP "unbounded consumption")'],
])}
${code('python', `BUDGET = {"system": 1500, "history": 3000, "retrieved": 4000, "tool_output": 2000}

def fit(section: str, text: str) -> str:
    # keep the most recent / most relevant part that fits; count with the model's tokenizer
    return truncate_to_tokens(text, BUDGET[section])`)}
<div class="callout"><b>Fail gracefully</b>When a budget is hit, say so and return what you have ("Here is a partial summary; ask me to continue") instead of failing silently.</div>
`},

/* ---------------- Cost & capacity ---------------- */
{ id: 'gpu-vs-api', group: 'Cost & Capacity', title: 'GPU vs API cost', after: 'semantic-cache',
  tags: ['gpu vs api', 'self-hosting cost', 'break-even', 'utilization', 'tco', 'cost per million tokens', 'reserved instances', 'build vs buy'],
  summary: 'APIs charge per token with zero idle cost; your own GPUs charge per hour whether busy or not. Self-hosting wins only at high, steady utilization.',
  related: ['gpu-instances', 'open-vs-closed', 'token-pricing', 'autoscaling'],
  body: `
${code('text', `self-hosted cost per 1M tokens = GPU $/hour ÷ (tokens/second × 3600 × utilization) × 1,000,000`)}
<p>Play with the numbers (all inputs are illustrative; plug in your real quotes and measured throughput):</p>
${v('breakeven')}
${tbl(['Hidden cost of self-hosting', 'Hidden cost of APIs'], [
  ['Engineers to run serving, upgrades, on-call', 'Price changes and model deprecations'],
  ['Idle GPUs at night and weekends', 'Rate limits at peak'],
  ['Capacity planning, reserved commitments', 'Data residency and compliance reviews'],
  ['Usually a smaller or older model than the frontier', 'Less control over latency and versions'],
])}
<div class="callout"><b>Rule of thumb</b>Start on APIs. Consider self-hosting when volume is large and steady, a smaller open model meets the quality bar on your evals, or data must stay on your infrastructure.</div>
`},

{ id: 'batch-inference', group: 'Cost & Capacity', title: 'Batch inference', after: 'gpu-vs-api',
  tags: ['batch inference', 'batch api', 'offline inference', 'message batches', 'bulk processing', 'discount', 'throughput', 'jsonl'],
  summary: 'Work that does not need an instant answer (classification, enrichment, evals, embeddings) runs as a batch: cheaper, higher throughput, results within hours.',
  related: ['background-jobs', 'continuous-batching', 'provider-rate-limits', 'gpu-vs-api'],
  body: `
${flow(['JSONL of requests', 'one per line with a custom_id', 'a'], '>', ['Batch API / offline engine', 'processed when capacity is free', 'b'], '>', ['Results file', 'matched back by custom_id', 'c'])}
${tbl(['Option', 'Typical deal'], [
  ['OpenAI Batch API, Anthropic Message Batches, Gemini batch mode', 'About 50% cheaper than real-time calls; results within 24 hours (often much sooner); separate rate limits'],
  ['Self-hosted (vLLM offline mode)', 'Large batch sizes at full GPU utilization; cheapest per token at scale'],
  ['Cloud batch jobs (Bedrock, Vertex AI)', 'Run over files in object storage'],
])}
<h2>Good candidates</h2>
<ul><li>Tagging or summarising a document backlog, enriching CRM records</li><li>Nightly evals over the golden set</li><li>Generating synthetic data or distillation targets</li><li>Re-embedding a corpus after changing the embedding model</li></ul>
<div class="callout"><b>Combine with caching</b>Batch discounts and prompt-cache discounts can stack on some providers when many requests share a long prefix.</div>
`},

{ id: 'provider-rate-limits', group: 'Cost & Capacity', title: 'Provider rate limits', after: 'batch-inference',
  tags: ['rate limits', 'rpm', 'tpm', 'tokens per minute', 'requests per minute', '429', 'retry-after', 'token bucket', 'quota', 'usage tiers'],
  summary: 'LLM providers cap requests and tokens per minute per account and model. Design for 429s: client-side limiting, queues, backoff, priorities and spillover.',
  related: ['idempotency-retries', 'model-fallbacks', 'api-gateway', 'token-budgets'],
  body: `
${tbl(['Limit', 'Meaning'], [
  ['RPM', 'Requests per minute'],
  ['TPM (ITPM / OTPM)', 'Tokens per minute, sometimes split into input and output'],
  ['Concurrency', 'Simultaneous in-flight requests (some providers)'],
  ['Daily / monthly spend caps', 'Hard stops at the account level'],
  ['Usage tiers', 'Limits rise with account history and spend; enterprise contracts can reserve capacity'],
])}
${code('python', `# Token-bucket limiter shared by all workers (for example in Redis):
# refill TPM/60 tokens per second; each request reserves its estimated tokens before calling.
async def acquire(estimated_tokens: int):
    while not await bucket.try_take(estimated_tokens):
        await asyncio.sleep(0.2)`)}
${tbl(['Pattern', 'Why'], [
  ['Client-side limiter below the provider limit', 'Avoid 429s instead of reacting to them'],
  ['Priority queues', 'Interactive users before background jobs'],
  ['Honour retry-after + jittered backoff', 'Recover without stampedes'],
  ['Spillover', 'Extra keys, regions or a second provider when saturated'],
  ['Batch API for bulk work', 'Separate limits; keeps real-time capacity free'],
])}
`},
]);
})();
