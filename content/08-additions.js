/* Additions to existing milestones (December 2026 concept-deck update):
   backend essentials, extra Gen AI, RAG and agent topics.
   `after` places a topic right after another one inside its group (see ATLAS.finalize). */
(function () {
const { v, pc, tbl, code, flow } = ATLAS;

/* ====================== General: Backend Essentials ====================== */
ATLAS.add('general', [

{ id: 'http-basics', group: 'Backend Essentials', title: 'HTTP and status codes',
  tags: ['http', 'status codes', 'methods', 'headers', '200', '201', '204', '400', '401', '403', '404', '409', '422', '429', '500', '503', 'http/2', 'http/3'],
  summary: 'The request/response protocol under every API: methods, headers, bodies and the status codes that tell a client what to do next.',
  related: ['rest', 'api-design', 'idempotency-retries', 'provider-rate-limits'],
  body: `
<h2>Anatomy of an exchange</h2>
${code('http', `POST /v1/orders HTTP/1.1
Host: api.example.com
Authorization: Bearer eyJhbGciOi...
Content-Type: application/json
Idempotency-Key: 7f3c9a2e

{"sku": "A-17", "qty": 2}

HTTP/1.1 201 Created
Location: /v1/orders/981
Content-Type: application/json

{"id": 981, "status": "pending"}`)}
<p>A request is a <b>method</b>, a <b>path</b>, <b>headers</b> and an optional <b>body</b>. A response is a <b>status code</b>, headers and a body. HTTP/2 multiplexes many requests over one TCP connection; HTTP/3 does the same over QUIC (UDP), which avoids head-of-line blocking when packets are lost.</p>
<h2>Methods</h2>
${tbl(['Method', 'Safe', 'Idempotent', 'Typical use'], [
  ['GET', 'Yes', 'Yes', 'Read a resource or a list'],
  ['POST', 'No', 'No (make it so with an Idempotency-Key)', 'Create, or run an action such as /chat/completions'],
  ['PUT', 'No', 'Yes', 'Replace a resource entirely'],
  ['PATCH', 'No', 'Not guaranteed', 'Partial update'],
  ['DELETE', 'No', 'Yes', 'Remove a resource'],
])}
<h2>Status codes you will actually use</h2>
${tbl(['Code', 'Meaning', 'Client should'], [
  ['200 OK / 201 Created / 204 No Content', 'Success; 201 adds a Location header', 'Use the body (or nothing for 204)'],
  ['400 Bad Request / 422 Unprocessable Content', 'Malformed input / valid JSON that fails validation', 'Fix the request; do not retry as is'],
  ['401 Unauthorized', 'Missing or invalid credentials', 'Refresh the token, then retry once'],
  ['403 Forbidden', 'Authenticated but not allowed', 'Do not retry'],
  ['404 Not Found / 409 Conflict', 'No such resource / state conflict (duplicate, version mismatch)', 'Do not retry blindly'],
  ['429 Too Many Requests', 'Rate limited', 'Wait for Retry-After, then retry with backoff'],
  ['500 / 502 / 503 / 504', 'Server or upstream failure, overload, timeout', 'Retry with exponential backoff and jitter'],
  ['529 (some LLM providers)', 'Provider overloaded (non-standard)', 'Back off, or fail over to another model'],
])}
<div class="callout"><b>Rule of thumb</b>4xx means the client must change something; 5xx and 429 mean the same request may succeed later. Return errors as RFC 9457 <code>application/problem+json</code> so clients can parse them.</div>
`},

{ id: 'async-await', group: 'Backend Essentials', title: 'Async and await',
  tags: ['async', 'await', 'asyncio', 'event loop', 'concurrency', 'gather', 'semaphore', 'fastapi', 'non-blocking', 'i/o bound'],
  summary: 'An event loop runs thousands of waiting I/O tasks on one thread. Perfect for LLM backends, which spend most of their time waiting on the network.',
  related: ['background-jobs', 'sse', 'provider-rate-limits', 'idempotency-retries'],
  body: `
<h2>Why it matters for AI apps</h2>
<p>A single LLM call can take 2 to 30 seconds, and almost all of that is waiting. With blocking code each waiting request ties up a thread. With <code>async</code>/<code>await</code>, a coroutine <i>yields</i> to the event loop at every <code>await</code>, so one process can keep hundreds of model calls, database queries and HTTP requests in flight at once.</p>
${flow(['Coroutine A', 'await llm.call()', 'a'], '>', ['Event loop', 'switches to whoever is ready', 'b'], '>', ['Coroutine B', 'await db.fetch()', 'c'])}
${code('python', `import asyncio
from anthropic import AsyncAnthropic

client = AsyncAnthropic()
limit = asyncio.Semaphore(8)          # cap concurrency below the provider's rate limit

async def summarise(doc: str) -> str:
    async with limit:
        msg = await client.messages.create(
            model="claude-sonnet-4-5", max_tokens=300,
            messages=[{"role": "user", "content": f"Summarise:\\n{doc}"}])
        return msg.content[0].text

async def main(docs):
    # gather runs all coroutines concurrently; total time is close to the slowest call, not the sum
    return await asyncio.gather(*(summarise(d) for d in docs), return_exceptions=True)`)}
${tbl(['Workload', 'Best tool'], [
  ['I/O bound: API calls, DB, files', '<code>asyncio</code> (or threads)'],
  ['CPU bound: parsing PDFs, embeddings on CPU', 'Processes (multiprocessing) or a worker queue'],
  ['Long jobs (minutes)', 'Background job queue, not a request handler'],
])}
<div class="callout"><b>Classic bug</b>Calling a blocking function (requests.get, time.sleep, a sync DB driver) inside an async handler freezes the whole event loop. Use async clients, or push the call to a thread with <code>asyncio.to_thread</code>.</div>
`},

{ id: 'pydantic-validation', group: 'Backend Essentials', title: 'Input validation with Pydantic',
  tags: ['pydantic', 'validation', 'basemodel', 'field', 'fastapi', 'json schema', 'type hints', 'parse dont validate', 'structured output'],
  summary: 'Declare the shape of your data once with type hints; get parsing, validation, helpful errors and a JSON Schema for free.',
  related: ['structured-output', 'output-validation', 'api-design', 'function-calling'],
  body: `
<p>Never trust input: not from users, not from other services, and not from LLMs. Pydantic turns a typed class into a validator. FastAPI uses it to validate request bodies and return 422 with field-level errors automatically.</p>
${code('python', `from pydantic import BaseModel, Field, field_validator
from typing import Literal

class TicketIn(BaseModel):
    title: str = Field(min_length=3, max_length=120)
    priority: Literal["low", "medium", "high"] = "medium"
    email: str
    tags: list[str] = Field(default_factory=list, max_length=10)

    @field_validator("email")
    @classmethod
    def looks_like_email(cls, v: str) -> str:
        if "@" not in v:
            raise ValueError("invalid email")
        return v.lower()

TicketIn.model_validate({"title": "Login broken", "email": "A@B.com"})   # ok, email normalised
TicketIn.model_json_schema()   # the same schema can be sent to an LLM as a tool or response format`)}
<h2>The same model guards both ends of an LLM call</h2>
${flow(['Request body', 'validated on the way in', 'a'], '>', ['LLM', 'asked for JSON matching the schema', 'b'], '>', ['model_validate_json()', 'validated on the way out, retry on failure', 'c'])}
${pc(['One source of truth for types, docs and JSON Schema', 'Fast core written in Rust (v2)', 'Native in FastAPI, OpenAI and Anthropic SDKs, LangChain, Pydantic AI'],
     ['Validation is not authorization: a valid payload can still be malicious', 'Very large nested models cost CPU at high request rates'])}
`},

{ id: 'background-jobs', group: 'Backend Essentials', title: 'Background jobs and async job pipelines',
  tags: ['background jobs', 'task queue', 'celery', 'rq', 'arq', 'temporal', 'workers', 'cron', 'job status', 'polling', 'webhook', 'async pipeline', 'dead letter'],
  summary: 'Anything slower than a couple of seconds (ingestion, batch summarisation, long agent runs) leaves the request path and runs on workers.',
  related: ['event-driven', 'batch-inference', 'webhooks', 'idempotency-retries'],
  body: `
<h2>The pattern</h2>
${flow(['Client', 'POST /jobs', 'a'], '>', ['API', 'enqueue, return 202 + job_id', 'b'], '>', ['Queue', 'Redis, SQS, RabbitMQ', 'c'], '>', ['Workers', 'parse, embed, call LLMs', 'd'], '>', ['Result store', 'status + output', 'e'])}
<p>The client then polls <code>GET /jobs/{id}</code>, listens on SSE/WebSocket, or receives a webhook when the job finishes. This keeps API latency low and lets you scale workers independently, for example GPU workers for embeddings and cheap CPU workers for parsing.</p>
${tbl(['Tool', 'Good for'], [
  ['Celery / RQ / Arq / Dramatiq', 'Simple Python task queues on Redis or RabbitMQ'],
  ['Cloud queues (SQS, Pub/Sub) + functions', 'Serverless fan-out, pay per message'],
  ['Temporal, Inngest, Restate', 'Durable workflows: multi-step jobs that survive crashes and resume at the failed step'],
  ['Cron / schedulers', 'Periodic jobs: nightly re-indexing, eval runs, cache warming'],
])}
<h2>Rules that prevent 3 a.m. pages</h2>
<ul>
<li><b>Idempotent tasks</b>: queues deliver at least once, so the same job can run twice.</li>
<li><b>Retries with backoff</b> and a <b>dead-letter queue</b> for jobs that keep failing.</li>
<li><b>Timeouts and heartbeats</b> so a stuck LLM call does not hold a worker forever.</li>
<li><b>Progress and status</b> stored outside the worker (queued, running, succeeded, failed).</li>
</ul>
`},

{ id: 'idempotency-retries', group: 'Backend Essentials', title: 'Idempotency keys and retries with backoff',
  tags: ['idempotency', 'idempotency key', 'retry', 'exponential backoff', 'jitter', 'retry-after', 'circuit breaker', 'timeouts', 'at least once'],
  summary: 'Networks fail, so clients retry. Backoff with jitter keeps retries from stampeding; idempotency keys keep retries from doing things twice.',
  related: ['http-basics', 'provider-rate-limits', 'model-fallbacks', 'background-jobs'],
  body: `
<h2>Retries with exponential backoff and jitter</h2>
<p>Wait <code>base × 2<sup>attempt</sup></code>, capped, and randomise it. Without jitter, thousands of clients that failed together retry together and knock the server over again (the thundering herd).</p>
${v('backoff')}
${code('python', `import random, time

RETRYABLE = {429, 500, 502, 503, 504, 529}

def call_with_retry(fn, max_attempts=5, base=0.5, cap=20):
    for attempt in range(max_attempts):
        resp = fn()
        if resp.status not in RETRYABLE:
            return resp
        # honour the server's hint first, otherwise "full jitter" backoff
        wait = float(resp.headers.get("retry-after", 0)) or random.uniform(0, min(cap, base * 2 ** attempt))
        time.sleep(wait)
    raise RuntimeError("gave up after retries")`)}
<h2>Idempotency keys</h2>
<p>A timeout does not tell you whether the server did the work. If the client retries a POST that charges a card or sends an email, it may happen twice. The fix: the client generates a unique <code>Idempotency-Key</code> per logical operation; the server stores the key with the first result and returns that same result for any repeat.</p>
${flow(['POST + key K', 'first attempt times out', 'a'], '>', ['Server', 'K not seen: do work, store (K, result)', 'b'], '>', ['Retry with K', 'K seen: return stored result, do nothing', 'c'])}
<div class="callout"><b>Also add</b>timeouts on every call, a retry budget (no more than about 10% extra traffic), and a circuit breaker that stops calling a dependency that is clearly down.</div>
`},

{ id: 'file-uploads', group: 'Backend Essentials', title: 'File uploads to S3: presigned URLs and multipart',
  tags: ['file upload', 's3', 'object storage', 'presigned url', 'multipart upload', 'blob', 'gcs', 'azure blob', 'virus scan', 'content type'],
  summary: 'Let clients upload straight to object storage with a short-lived signed URL, then process the file asynchronously.',
  related: ['background-jobs', 'document-parsing', 'secrets-management'],
  body: `
<h2>Do not stream big files through your API</h2>
${flow(['Client', 'asks for an upload URL', 'a'], '>', ['API', 'checks auth, returns presigned PUT URL (5 to 15 min)', 'b'], '>', ['S3', 'client uploads directly', 'c'], '>', ['Event', 's3:ObjectCreated triggers a worker', 'd'], '>', ['Worker', 'scan, parse, chunk, embed', 'e'])}
${code('python', `import boto3, uuid
s3 = boto3.client("s3")

def create_upload(user_id: str, filename: str, content_type: str):
    key = f"uploads/{user_id}/{uuid.uuid4()}/{filename}"      # never trust the client's path
    url = s3.generate_presigned_url(
        "put_object",
        Params={"Bucket": "docs-raw", "Key": key, "ContentType": content_type},
        ExpiresIn=600)
    return {"upload_url": url, "key": key}`)}
${tbl(['Concern', 'Practice'], [
  ['Large files (over ~100 MB)', 'Multipart upload: parallel parts, resumable, required above 5 GB'],
  ['Security', 'Private bucket, short expiry, size and content-type limits, malware scan before parsing'],
  ['Tenancy', 'Prefix keys per tenant and enforce it in IAM policies'],
  ['Downloads', 'Presigned GET URLs or a CDN with signed cookies'],
  ['Lifecycle', 'Move old raw files to cheaper storage classes; delete on user request'],
])}
`},
]);

/* ====================== Databases: SQL vs NoSQL ====================== */
ATLAS.add('rag', [
{ id: 'sql-vs-nosql', group: 'Database Fundamentals', title: 'SQL vs NoSQL: how to choose', after: 'db-overview',
  tags: ['sql', 'nosql', 'relational', 'document', 'key-value', 'schema', 'joins', 'horizontal scaling', 'postgres', 'mongodb', 'dynamodb'],
  summary: 'Relational databases give you schemas, joins and transactions; NoSQL stores trade some of that for flexible schemas or massive horizontal scale.',
  related: ['relational-db', 'document-db', 'key-value-db', 'db-acid-base'],
  body: `
${tbl(['', 'SQL (relational)', 'NoSQL (document, key-value, wide-column, graph)'], [
  ['Data model', 'Tables, rows, foreign keys', 'Documents, key-value pairs, column families, graphs'],
  ['Schema', 'Declared up front, enforced', 'Flexible, enforced by the application'],
  ['Queries', 'SQL with joins and aggregates', 'Access patterns designed in advance; limited joins'],
  ['Transactions', 'ACID across many rows and tables', 'Often per document or per key; some offer multi-item ACID'],
  ['Scaling', 'Vertical first, then read replicas and sharding', 'Horizontal partitioning built in'],
  ['Examples', 'PostgreSQL, MySQL, SQL Server', 'MongoDB, DynamoDB, Cassandra, Redis, Neo4j'],
])}
<h2>A practical default</h2>
<p>Start with <b>PostgreSQL</b>: it handles relational data, JSONB documents, full-text search and vectors (pgvector) in one system. Add a NoSQL store when a specific need appears: Redis for caching and rate limits, DynamoDB or Cassandra for huge key-based write volumes, a graph database for deep relationship queries.</p>
<div class="callout"><b>Interview answer</b>Choose by access pattern, consistency needs and scale, not by fashion. "NoSQL" is four different families with different strengths.</div>
`},
]);

/* ====================== Gen AI additions ====================== */
ATLAS.add('llm', [

{ id: 'token-pricing', group: 'Using LLMs', title: 'Token pricing and cost per request', after: 'llm-apis',
  tags: ['token pricing', 'cost', 'input tokens', 'output tokens', 'cached tokens', 'cost per request', 'unit economics', 'reasoning tokens', 'budget'],
  summary: 'You pay per million input and output tokens, output costs several times more, and cached input is cheap. Estimate cost per request before you ship.',
  related: ['tokenization', 'prompt-caching', 'semantic-cache', 'gpu-vs-api', 'token-budgets'],
  body: `
<h2>The formula</h2>
${code('text', `cost per request = input_tokens  × input_price
                 + cached_tokens × cached_price      (often about 10% of input price)
                 + output_tokens × output_price      (often 3 to 5 times input price)
                 + reasoning tokens, billed as output on reasoning models`)}
<p>Prices are quoted per million tokens and change often, so read them from the provider's pricing page at build time. What stays stable is the <i>shape</i>: output tokens dominate chatty apps, long system prompts and RAG context dominate retrieval apps, and agents multiply everything by the number of loop steps.</p>
${v('costcalc')}
<h2>Where the money goes</h2>
${tbl(['App type', 'Main cost driver', 'First lever'], [
  ['Chatbot', 'Growing conversation history re-sent every turn', 'Prompt caching, history summarisation'],
  ['RAG', '5 to 20 retrieved chunks per query', 'Rerank and send fewer, better chunks'],
  ['Agent', 'Many calls per task, tool results in context', 'Smaller model for simple steps, step limits'],
  ['Reasoning model', 'Hidden thinking tokens', 'Lower reasoning effort where quality allows'],
])}
<div class="callout"><b>Track it per feature</b>Log input, cached and output tokens on every call (most APIs return them in <code>usage</code>) and compute cost per request, per user and per feature. Averages hide the 1% of requests that cost 50% of the bill.</div>
`},

{ id: 'open-vs-closed', group: 'Using LLMs', title: 'Open vs closed models', after: 'token-pricing',
  tags: ['open weights', 'closed models', 'proprietary', 'llama', 'qwen', 'mistral', 'deepseek', 'gemma', 'license', 'self-hosting', 'data residency'],
  summary: 'Closed API models usually lead on capability and convenience; open-weight models win on control, privacy, customisation and cost at scale.',
  related: ['gpu-vs-api', 'ollama', 'quantization', 'model-routing'],
  body: `
${tbl(['', 'Closed (API)', 'Open weights (self-hosted or via host)'], [
  ['Examples', 'Claude, GPT, Gemini', 'Llama, Qwen, Mistral, DeepSeek, Gemma, gpt-oss'],
  ['Capability', 'Usually at the frontier', 'Typically a few months behind the frontier; excellent for many tasks'],
  ['Setup', 'An API key', 'GPUs, serving stack (vLLM, TGI, Ollama), ops'],
  ['Data control', 'Provider terms, zero-retention options, regional endpoints', 'Data never leaves your infrastructure'],
  ['Customisation', 'Prompting, some hosted fine-tuning', 'Full fine-tuning, LoRA, quantization, distillation'],
  ['Cost shape', 'Pay per token, zero idle cost', 'Pay for GPUs per hour, cheap per token at high steady volume'],
  ['Lock-in risk', 'Model deprecations, price changes', 'You own the weights forever'],
])}
<h2>"Open" is not one thing</h2>
<p><b>Open weights</b> means you can download and run the parameters. <b>Open source</b> in the strict OSI sense also covers training code and data, which few models release. Licenses differ: some are Apache 2.0 or MIT, others add usage restrictions or user-count thresholds. Check the license before shipping a product.</p>
<div class="callout"><b>Common pattern</b>Prototype on the best closed model to learn what quality is possible, then route simple, high-volume traffic to a smaller open model you host, and keep the closed model for the hard cases.</div>
`},

{ id: 'distillation', group: 'LLM Training & Adaptation', title: 'Distillation: training small models from big ones', after: 'peft-lora',
  tags: ['distillation', 'knowledge distillation', 'teacher', 'student', 'soft labels', 'synthetic data', 'logit distillation', 'reasoning distillation'],
  summary: 'A large teacher model generates outputs (or probabilities) and a small student learns to imitate them, keeping much of the quality at a fraction of the cost.',
  related: ['transfer-learning', 'fine-tuning-llm', 'synthetic-test-data', 'open-vs-closed'],
  body: `
${flow(['Teacher', 'large, slow, accurate', 'a'], '>', ['Outputs on your tasks', 'answers, reasoning traces or token probabilities', 'b'], '>', ['Student', 'small, fast, cheap: trained to imitate', 'c'])}
${tbl(['Flavour', 'What the student learns from', 'Notes'], [
  ['Logit (classic) distillation', 'The teacher\'s full probability distribution, softened with a temperature', 'Hinton et al. 2015; needs access to teacher logits'],
  ['Sequence-level / synthetic data', 'Text the teacher generates for your prompts', 'Works with API-only teachers; most common for LLMs'],
  ['Reasoning distillation', 'Long chain-of-thought traces from a reasoning model', 'DeepSeek-R1 distilled reasoning into small Qwen and Llama models'],
  ['On-policy distillation', 'Teacher scores the student\'s own samples', 'Reduces mismatch between training and use'],
])}
<h2>Recipe for a product team</h2>
<ol><li>Collect real prompts for one narrow task.</li><li>Generate high-quality answers with the best model, filter them with checks or a judge.</li><li>Fine-tune a small model (often with LoRA) on the pairs.</li><li>Evaluate against the teacher on a held-out golden set; route to the student when it is good enough.</li></ol>
<div class="callout"><b>Check the terms</b>Some providers forbid using their outputs to train competing models. Read the terms of service before distilling from an API.</div>
`},
]);

/* ====================== RAG additions ====================== */
ATLAS.add('rag', [

{ id: 'rag-fusion', group: 'Retrieval', title: 'RAG-Fusion: multi-query retrieval with rank fusion', after: 'query-transformation',
  tags: ['rag fusion', 'rag-fusion', 'multi-query', 'rrf', 'query variants', 'recall', 'fusion rag'],
  summary: 'Generate several rewrites of the question, retrieve for each, and merge the ranked lists with Reciprocal Rank Fusion.',
  related: ['rrf', 'query-transformation', 'hybrid-search', 'reranking'],
  body: `
${flow(['User question', '', 'a'], '>', ['LLM writes 3 to 5 variants', 'different wording and angles', 'b'], '>', ['Retrieve per variant', 'in parallel', 'c'], '>', ['RRF merge', 'score = Σ 1/(k + rank)', 'd'], '>', ['Top chunks to LLM', '', 'e'])}
<p>Different phrasings hit different documents. A chunk that ranks well for several variants rises to the top after fusion, while lucky one-off matches sink. RAG-Fusion (Rackauckas, 2024) is essentially multi-query retrieval plus RRF.</p>
${pc(['Higher recall on vague or multi-faceted questions', 'No new index needed', 'RRF needs no score calibration'], ['One extra LLM call and N retrievals per query', 'Variants can drift off topic; keep the original query in the set'])}
`},

{ id: 'citations', group: 'RAG Foundations', title: 'Citations and grounded answers', after: 'naive-rag',
  tags: ['citations', 'grounding', 'attribution', 'sources', 'quote', 'citation accuracy', 'faithfulness', 'span citations'],
  summary: 'Make the model point to the exact sources behind each claim, so users can verify answers and you can measure faithfulness.',
  related: ['naive-rag', 'rag-eval', 'hallucination', 'output-validation'],
  body: `
<h2>Three ways to get citations</h2>
${tbl(['Approach', 'How', 'Trade-off'], [
  ['Prompted IDs', 'Number the chunks [1]..[n] and ask the model to cite like [2]', 'Simple; model can cite the wrong chunk'],
  ['Native citations APIs', 'Pass documents as structured inputs; the API returns cited spans with character offsets', 'Precise and verifiable; provider-specific'],
  ['Post-hoc attribution', 'After generation, match each sentence to supporting chunks with an NLI model or a judge', 'Works with any model; extra latency'],
])}
${code('text', `Answer the question using ONLY the sources.
After every sentence, cite the source ids that support it, like [S2].
If the sources do not contain the answer, say you do not know.

[S1] (handbook.pdf, p.4) Refunds are possible within 30 days...
[S2] (policy-2026.md) Digital goods are not refundable...`)}
<h2>Verify, do not trust</h2>
<ul><li><b>Citation precision</b>: does the cited chunk actually support the sentence?</li><li><b>Citation recall</b>: is every factual sentence cited?</li><li>Render citations as links to the exact page or span, and show a "no answer found" state instead of a guess.</li></ul>
`},

{ id: 'realtime-rag', group: 'RAG Architectures', title: 'Real-time (streaming) RAG', after: 'agentic-rag',
  tags: ['real-time rag', 'streaming rag', 'fresh data', 'cdc', 'change data capture', 'incremental indexing', 'live data', 'kafka'],
  summary: 'Keep the index in sync with fast-changing data through change streams, and mix in live API lookups for data that must be up to the second.',
  related: ['event-driven', 'vector-db', 'agentic-rag', 'metadata-filtering'],
  body: `
${flow(['Source systems', 'DB, tickets, docs, prices', 'a'], '>', ['Change data capture', 'Debezium, webhooks, Kafka', 'b'], '>', ['Incremental pipeline', 're-chunk and re-embed only what changed', 'c'], '>', ['Vector + keyword index', 'upserts and deletes in seconds', 'd'])}
<p>Classic RAG re-indexes in nightly batches, so answers can be a day stale. Real-time RAG streams every insert, update and delete into the index. For values that change by the second (stock levels, prices, order status) skip the index entirely and let the model call a live tool or API, which is where real-time RAG blends into agentic RAG.</p>
${tbl(['Freshness need', 'Approach'], [
  ['Hours', 'Scheduled batch re-index'],
  ['Seconds to minutes', 'CDC stream into incremental upserts'],
  ['Now', 'Live tool or API call at query time'],
])}
<div class="callout"><b>Do not forget deletes</b>Deleted or permission-revoked documents must leave the index quickly, or they leak into answers. Add a timestamp filter and show "as of" dates in citations.</div>
`},

{ id: 'retrieval-metrics', group: 'Evaluation & Production', title: 'Retrieval metrics: Recall@k, Precision@k, MRR, nDCG', after: 'rag-production',
  tags: ['recall@k', 'precision@k', 'mrr', 'ndcg', 'hit rate', 'map', 'ranking metrics', 'retrieval evaluation'],
  summary: 'Score the ranked list your retriever returns: did the relevant chunks show up (recall), how high (MRR), and in a good order (nDCG)?',
  related: ['rag-eval', 'golden-datasets', 'reranking', 'hybrid-search'],
  body: `
<p>Evaluate retrieval separately from generation: if the right chunk is not retrieved, no prompt can save the answer. You need queries with labelled relevant chunks (a golden set). Click results below to mark them relevant and watch the metrics change.</p>
${v('retrievalMetrics')}
${tbl(['Metric', 'Formula (one query)', 'Answers'], [
  ['Recall@k', 'relevant in top k ÷ all relevant', 'Did we find the evidence at all?'],
  ['Precision@k', 'relevant in top k ÷ k', 'How much noise do we send to the LLM?'],
  ['Hit rate@k', '1 if any relevant in top k', 'Simplest sanity check'],
  ['MRR', '1 ÷ rank of the first relevant result', 'How soon does the first good result appear?'],
  ['nDCG@k', 'DCG ÷ ideal DCG, DCG = Σ rel / log₂(rank + 1)', 'Is the whole order good, with graded relevance?'],
])}
<div class="callout"><b>Which to watch</b>For RAG, Recall@k at the k you actually send to the model matters most. Use nDCG and MRR to compare rerankers, since they reward putting the best chunk first.</div>
`},
]);

/* The RAG types most often listed in posts and reels, mapped to their pages */
const ro = ATLAS.byId['rag-overview'];
if (ro) ro.body += `
<h2>The RAG types you will hear about most</h2>
${tbl(['Type', 'One-line idea', 'Read'], [
  ['Semantic RAG', 'Embed question and passages, retrieve by meaning', '<a href="#/t/dense-retrieval">Dense retrieval</a>, <a href="#/t/naive-rag">Naive RAG</a>'],
  ['Hybrid RAG', 'Semantic + keyword search, results blended with alpha or RRF', '<a href="#/t/hybrid-search">Hybrid search</a>'],
  ['Graph RAG', 'Follow entity relations across documents; community summaries', '<a href="#/t/graph-rag">GraphRAG</a>'],
  ['Hierarchical RAG', 'Summaries locate the right area, passages answer', '<a href="#/t/hierarchical-rag">Hierarchical RAG</a>'],
  ['Multimodal RAG', 'Retrieve images, audio, video and tables too', '<a href="#/t/multimodal-rag">Multimodal RAG</a>'],
  ['Agentic RAG', 'An agent picks sources, inspects results, searches again', '<a href="#/t/agentic-rag">Agentic RAG</a>'],
  ['Corrective RAG', 'Grade retrieved evidence, refine or search elsewhere when weak', '<a href="#/t/crag">CRAG</a>'],
  ['Self-RAG', 'Reflection tokens: retrieve? relevant? supported?', '<a href="#/t/self-rag">Self-RAG</a>'],
  ['Adaptive RAG', 'Route by query complexity: none, single or multi-step', '<a href="#/t/adaptive-rag">Adaptive RAG</a>'],
  ['RAG-Fusion', 'Several query rewrites, merged with RRF', '<a href="#/t/rag-fusion">RAG-Fusion</a>'],
  ['Real-time RAG', 'Streaming index updates plus live lookups', '<a href="#/t/realtime-rag">Real-time RAG</a>'],
])}
<p>Also common: Modular, Speculative, Memory, Contextual, Cache-Augmented (CAG), Vectorless, HyDE and multi-hop RAG, all covered in this milestone.</p>`;

/* ====================== Agent additions ====================== */
ATLAS.add('mcp', [

{ id: 'agent-loop', group: 'AI Agents', title: 'The agent loop', after: 'agents-overview',
  tags: ['agent loop', 'tool use loop', 'observe', 'think', 'act', 'stop reason', 'tool_use', 'tool_result', 'while loop'],
  summary: 'An agent is an LLM called in a loop: it picks a tool, your code runs it, the result goes back into context, until the model decides it is done.',
  related: ['function-calling', 'react-agent', 'stop-conditions', 'context-engineering'],
  body: `
${flow(['Context', 'system prompt, tools, history', 'a'], '>', ['LLM call', 'returns text or a tool call', 'b'], '>', ['Run tool', 'your code executes it', 'c'], '>', ['Append result', 'tool_result goes back into context', 'd'])}
<p>Repeat until the model answers without requesting a tool, or until a <a href="#/t/stop-conditions">stop condition</a> fires. Everything else in agent frameworks (memory, planning, handoffs, guardrails) is built around this loop.</p>
${code('python', `import anthropic
client = anthropic.Anthropic()
messages = [{"role": "user", "content": "What's the weather in Kuwait City, and should I take a jacket?"}]

for step in range(10):                              # hard step limit: never loop forever
    resp = client.messages.create(model="claude-sonnet-4-5", max_tokens=1024,
                                  tools=TOOLS, messages=messages)
    messages.append({"role": "assistant", "content": resp.content})
    if resp.stop_reason != "tool_use":              # the model is done
        break
    results = []
    for block in resp.content:
        if block.type == "tool_use":
            output = run_tool(block.name, block.input)       # validate + authorise inside
            results.append({"type": "tool_result", "tool_use_id": block.id, "content": output})
    messages.append({"role": "user", "content": results})`)}
<div class="callout"><b>Design questions for every loop</b>Which tools, and with what permissions? What goes into context each step? When must a human approve? When do we stop? How do we trace each step for debugging?</div>
`},

{ id: 'agent-skills', group: 'AI Agents', title: 'Agent Skills (SKILL.md)', after: 'context-engineering',
  tags: ['agent skills', 'skill.md', 'skills', 'progressive disclosure', 'agentskills.io', 'claude skills', 'procedural knowledge', 'frontmatter'],
  summary: 'A skill is a folder with a SKILL.md file: instructions, scripts and resources an agent loads only when the task needs them.',
  related: ['context-engineering', 'mcp-overview', 'agent-frameworks', 'mcp-vs'],
  body: `
${code('text', `pdf-forms/
├── SKILL.md          name + description (always visible) and instructions (loaded on demand)
├── scripts/fill.py   deterministic code the agent can run
└── reference.md      extra detail, read only if needed`)}
${code('markdown', `---
name: pdf-forms
description: Fill in and validate PDF forms. Use when the user asks to complete a PDF form.
---
# Filling PDF forms
1. Run scripts/fill.py --list to see field names.
2. Map the user's data to fields; ask if anything required is missing.
3. Fill, then re-open the PDF and verify every field.`)}
<h2>Progressive disclosure</h2>
${tbl(['Level', 'Loaded when', 'Cost'], [
  ['Name + description', 'At startup, for every installed skill', 'A few dozen tokens each'],
  ['SKILL.md body', 'When the agent decides the skill is relevant', 'Hundreds to a few thousand tokens'],
  ['Scripts and reference files', 'Only if the instructions call for them', 'Scripts run without loading their code into context'],
])}
<p>Anthropic introduced Agent Skills in October 2025 and published the format as an open standard at agentskills.io in December 2025; it is now supported by many agent products. In October 2026 Anthropic announced it would donate the standard to the Agentic AI Foundation, which also hosts MCP.</p>
${tbl(['', 'Skills', 'MCP'], [['Gives the agent', 'Know-how: procedures, conventions, scripts', 'Access: tools and data in other systems'], ['Lives', 'Files next to the agent', 'A server speaking a protocol'], ['Together', 'A skill can teach the agent how to use an MCP server well', '']])}
`},

{ id: 'langgraph', group: 'AI Agents', title: 'LangGraph: state, checkpoints and interrupts', after: 'agent-frameworks',
  tags: ['langgraph', 'stategraph', 'nodes', 'edges', 'conditional edges', 'checkpointer', 'state', 'checkpoints', 'interrupt', 'time travel', 'durable execution'],
  summary: 'Model an agent as a graph of nodes over a shared state; a checkpointer saves the state after every step so runs can pause, resume and be replayed.',
  related: ['agent-frameworks', 'human-in-the-loop', 'openai-agents-sdk', 'agent-loop'],
  body: `
${code('python', `from typing import TypedDict
from langgraph.graph import StateGraph, START, END
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.types import interrupt

class State(TypedDict):
    question: str
    draft: str
    approved: bool

def write(state: State):
    return {"draft": llm.invoke(state["question"]).content}

def review(state: State):
    ok = interrupt({"draft": state["draft"]})      # pause here until a human resumes the run
    return {"approved": ok}

g = StateGraph(State)
g.add_node("write", write)
g.add_node("review", review)
g.add_edge(START, "write")
g.add_edge("write", "review")
g.add_conditional_edges("review", lambda s: END if s["approved"] else "write")
app = g.compile(checkpointer=InMemorySaver())      # use a Postgres saver in production

cfg = {"configurable": {"thread_id": "ticket-42"}}
app.invoke({"question": "Draft a reply to the refund request"}, cfg)`)}
<h2>State and checkpoints</h2>
<ul><li><b>State</b>: one typed object that every node reads and returns partial updates to.</li>
<li><b>Checkpointer</b>: saves the state after each step under a <code>thread_id</code>. That gives short-term memory, crash recovery, human-in-the-loop pauses (<code>interrupt</code>) and "time travel" (replay from an earlier checkpoint).</li>
<li><b>Edges</b>: fixed or conditional; cycles are allowed, which is how loops and retries are built.</li></ul>
${pc(['Explicit control flow you can test and visualise', 'Durable, resumable runs', 'Works with any model provider'], ['More code than a plain loop for simple agents', 'Graph design is a skill of its own'])}
`},

{ id: 'openai-agents-sdk', group: 'AI Agents', title: 'OpenAI Agents SDK: agents, handoffs, guardrails', after: 'langgraph',
  tags: ['openai agents sdk', 'agents sdk', 'handoffs', 'guardrails', 'sessions', 'tracing', 'runner', 'swarm', 'agents as tools'],
  summary: 'A lightweight Python and TypeScript framework where agents delegate to each other through handoffs, with built-in guardrails, sessions and tracing.',
  related: ['multi-agent', 'langgraph', 'agent-frameworks', 'llm-tracing'],
  body: `
${code('python', `from agents import Agent, Runner, function_tool

@function_tool
def order_status(order_id: str) -> str:
    """Look up an order's status."""
    return db.status(order_id)

billing = Agent(name="Billing", instructions="Handle refunds and invoices.")
support = Agent(name="Support",
                instructions="Answer order questions. Hand off billing topics.",
                tools=[order_status], handoffs=[billing])

result = Runner.run_sync(support, "Where is order 981, and can I get a refund?")
print(result.final_output)`)}
${tbl(['Primitive', 'What it does'], [
  ['Agent', 'Instructions + model + tools (+ handoffs, guardrails, output type)'],
  ['Runner', 'Runs the agent loop until a final output'],
  ['Handoffs', 'Transfer the conversation to another agent (the specialist takes over)'],
  ['Agents as tools', 'Call another agent like a function and keep control (manager pattern)'],
  ['Guardrails', 'Input and output checks that run alongside and can stop a run'],
  ['Sessions', 'Automatic conversation history across runs'],
  ['Tracing', 'Spans for every LLM call, tool call and handoff'],
])}
<p>It began as the production successor to the experimental Swarm project (March 2025) and works with non-OpenAI models through adapters.</p>
`},

{ id: 'stop-conditions', group: 'AI Agents', title: 'Stop conditions and loop control', after: 'agent-loop',
  tags: ['stop conditions', 'max steps', 'max turns', 'budget', 'timeout', 'loop detection', 'termination', 'stop_reason', 'runaway agent'],
  summary: 'An agent must know when to stop: on a final answer, and also on step, token, time and cost limits, repeated actions, or a human decision.',
  related: ['agent-loop', 'token-budgets', 'human-in-the-loop', 'agent-eval'],
  body: `
${tbl(['Stop when', 'Implementation'], [
  ['The model gives a final answer', 'stop_reason is end_turn, or a "final_answer" tool is called'],
  ['A structured output validates', 'Output matches the schema and passes checks'],
  ['Step limit reached', 'max_turns / recursion_limit (for example 10 to 25)'],
  ['Budget exhausted', 'Running totals of tokens, dollars and wall-clock time'],
  ['It is looping', 'Same tool with the same arguments N times, or no new information for N steps'],
  ['Risky action next', 'Pause for human approval instead of acting'],
  ['Unrecoverable error', 'Auth failure, policy violation, tool down after retries'],
])}
${code('python', `seen = set()
for step in range(MAX_STEPS):
    if spent_usd() > BUDGET_USD or time.time() - t0 > TIMEOUT_S:
        return finish("budget", partial=True)
    call = agent.next_action()
    if call.is_final:
        return finish("done", call.answer)
    sig = (call.tool, json.dumps(call.args, sort_keys=True))
    if sig in seen:                       # identical call again: likely a loop
        return finish("loop_detected", partial=True)
    seen.add(sig)
    observe(run_tool(call))
return finish("max_steps", partial=True)`)}
<div class="callout"><b>Always return something useful</b>When a limit stops the run, return the partial result and the reason, and log it. "Stopped at step limit" in traces is an evaluation signal, not just an error.</div>
`},
]);

/* ====================== Concepts from the "are you a goat at AI" reel ====================== */
ATLAS.add('llm', [

{ id: 'tokenizer-bias', group: 'LLM Core Concepts', title: 'Tokenizer bias and tokenization quirks', after: 'tokenization',
  tags: ['tokenizer bias', 'token fertility', 'language unfairness', 'glitch tokens', 'solidgoldmagikarp', 'number tokenization', 'token healing', 'strawberry'],
  summary: 'The tokenizer decides how text is cut before the model sees it, and that choice makes some languages more expensive, numbers awkward and spelling hard.',
  related: ['tokenization', 'token-pricing', 'context-window'],
  body: `
${tbl(['Quirk', 'What happens', 'Consequence'], [
  ['Language unfairness', 'Many non-English scripts need several times more tokens for the same meaning', 'Higher cost, slower answers and less effective context for those users'],
  ['Number splitting', 'Numbers break into irregular chunks such as "123" + "45"', 'Arithmetic and digit counting get harder; newer tokenizers split digits one by one'],
  ['Spelling blindness', 'The model sees "straw" + "berry", not letters', 'Counting letters or reversing words fails surprisingly often'],
  ['Glitch tokens', 'Tokens that were in the vocabulary but almost never in training data', 'Odd or broken behaviour when they appear (the "SolidGoldMagikarp" effect)'],
  ['Boundary effects', 'A trailing space or cut-off word changes which token comes next', 'Prompt endings matter; "token healing" fixes partial tokens at the boundary'],
])}
${code('python', `import tiktoken
enc = tiktoken.get_encoding("o200k_base")
for text in ["Where is my order?", "أين طلبي؟", "注文はどこですか？", "1234567"]:
    print(len(enc.encode(text)), text)       # compare token counts across languages and numbers`)}
<div class="callout"><b>Practical impact</b>Measure token counts per language before pricing a multilingual product, and budget context per language. Petrov et al. (2023) found up to roughly 15 times more tokens for some languages than for English with the same content.</div>
`},

{ id: 'logit-bias', group: 'LLM Core Concepts', title: 'Logit bias', after: 'decoding',
  tags: ['logit bias', 'logit_bias', 'token ban', 'force tokens', 'classification', 'sampling control', 'token ids'],
  summary: 'Add a fixed number to the score of chosen tokens before sampling: a large negative value bans a token, a large positive one forces it.',
  related: ['decoding', 'structured-output', 'tokenization'],
  body: `
${flow(['Model logits', 'one score per vocabulary token', 'a'], '>', ['+ bias for chosen token ids', 'for example -100 or +5', 'b'], '>', ['softmax + temperature / top-p', '', 'c'], '>', ['Sampled token', '', 'd'])}
${code('python', `# OpenAI-style API: keys are TOKEN IDS for that model's tokenizer, values in [-100, 100]
ids = enc.encode(" yes") + enc.encode(" no")
resp = client.chat.completions.create(
    model="gpt-4.1-mini",
    messages=[{"role": "user", "content": "Is this review positive? " + review}],
    logit_bias={ids[0]: 100, ids[1]: 100},   # strongly prefer exactly these two tokens
    max_tokens=1)`)}
${tbl(['Use', 'Bias'], [
  ['Ban a word or format (for example a competitor name)', '-100 on each of its token ids'],
  ['Single-token classification', 'Large positive bias on the label tokens, max_tokens = 1'],
  ['Softly discourage', 'Small negative values such as -2 to -5'],
])}
<div class="callout"><b>Limits</b>It works on token ids, so a word with several spellings or tokenizations needs several entries, and it is tokenizer-specific. Not every provider exposes it. For anything structured, prefer <a href="#/t/structured-output">structured outputs</a> or constrained decoding.</div>
`},

{ id: 'rope-scaling', group: 'LLM Core Concepts', title: 'RoPE scaling (extending the context window)', after: 'context-window',
  tags: ['rope', 'rotary position embedding', 'rope scaling', 'position interpolation', 'ntk-aware', 'yarn', 'longrope', 'context extension'],
  summary: 'Rotary embeddings encode position as rotation angles. Scaling those angles lets a model trained on short sequences read much longer ones, with a little extra training.',
  related: ['context-window', 'transformer', 'attention-sinks', 'ring-attention'],
  body: `
<p><b>RoPE</b> (rotary position embedding) rotates each pair of query/key dimensions by an angle proportional to the token position, using many frequencies. Attention then depends on the <i>relative</i> distance between tokens. Positions beyond the training length produce angles the model never saw, so quality collapses, unless you rescale.</p>
${tbl(['Method', 'Idea', 'Note'], [
  ['Position Interpolation (PI)', 'Squeeze new positions into the trained range: divide position by the scale factor', 'Simple; blurs nearby positions; needs short fine-tuning'],
  ['NTK-aware scaling', 'Change the frequency base so high frequencies stay sharp and low ones stretch', 'Works reasonably even without fine-tuning'],
  ['YaRN', 'Scale frequency bands differently and adjust attention temperature', 'Widely used; strong results with little training'],
  ['LongRoPE', 'Search for per-dimension scale factors, extend in stages', 'Pushed context to millions of tokens'],
])}
${code('json', `"rope_scaling": { "rope_type": "yarn", "factor": 4.0, "original_max_position_embeddings": 32768 }`)}
<div class="callout"><b>Long context is not free understanding</b>A model can accept 1M tokens and still miss facts in the middle. Measure with long-context benchmarks (needle tests, RULER) on your own data.</div>
`},

{ id: 'attention-sinks', group: 'LLM Core Concepts', title: 'Attention sinks', after: 'rope-scaling',
  tags: ['attention sink', 'attention sinks', 'streamingllm', 'sliding window', 'first token', 'kv cache eviction', 'softmax'],
  summary: 'LLMs dump a large share of attention on the first few tokens regardless of content. Keep those tokens in the KV cache and streaming with a sliding window stays stable.',
  related: ['kv-cache', 'rope-scaling', 'attention', 'context-management'],
  body: `
<p>Softmax forces each attention head to distribute a total weight of 1. When a head has nothing useful to look at, it parks that weight on tokens visible from every position: the first ones. Xiao et al. (2024) called these <b>attention sinks</b>.</p>
${tbl(['KV cache strategy for very long streams', 'Result'], [
  ['Keep everything', 'Memory grows without bound'],
  ['Sliding window (drop the oldest tokens)', 'Quality collapses as soon as the first tokens are evicted'],
  ['StreamingLLM: keep ~4 sink tokens + a sliding window', 'Stable generation over millions of tokens with fixed memory'],
])}
${flow(['Sink tokens (kept)', 'first 4 positions', 'a'], '>', ['Evicted middle', 'dropped from cache', 'b'], '>', ['Recent window (kept)', 'last N tokens', 'c'])}
<p>Some models now train with a dedicated learnable sink (an extra token or a per-head bias that absorbs spare attention), which also reduces extreme activations that hurt quantization.</p>
<div class="callout"><b>Caveat</b>Sinks keep generation <i>stable</i>; they do not let the model remember evicted content. For recall over long inputs you still need the full context or retrieval.</div>
`},

{ id: 'ring-attention', group: 'LLM Core Concepts', title: 'Ring attention', after: 'attention-sinks',
  tags: ['ring attention', 'context parallelism', 'sequence parallelism', 'blockwise attention', 'long context training', 'flashattention', 'multi gpu'],
  summary: 'Split a very long sequence across GPUs arranged in a ring; each GPU keeps its query block while key/value blocks rotate around the ring, so context length scales with the number of devices.',
  related: ['training-at-scale', 'attention', 'rope-scaling', 'kv-cache'],
  body: `
${flow(['GPU 1', 'queries block 1', 'a'], '>', ['GPU 2', 'queries block 2', 'b'], '>', ['GPU 3', 'queries block 3', 'c'], '>', ['GPU 4', 'queries block 4, passes KV back to GPU 1', 'd'])}
<p>Attention needs every query to see every key. With ring attention (Liu, Zaharia and Abbeel, 2023) each device computes attention between its local queries and the KV block it currently holds, accumulating results blockwise (as FlashAttention does on one GPU), while it sends that KV block to the next device and receives the next one. After N steps every query has seen every key.</p>
${tbl(['Property', 'Value'], [
  ['Memory per GPU', 'Proportional to its block, not the full sequence'],
  ['Max context', 'Grows roughly linearly with the number of devices'],
  ['Communication', 'Overlapped with compute, so it is nearly hidden when blocks are large enough'],
  ['Used for', 'Training and prefill of million-token contexts (often called context parallelism in frameworks)'],
])}
`},
]);

ATLAS.add('ml', [
{ id: 'conformal-prediction', group: 'Foundations', title: 'Conformal prediction', after: 'metrics',
  tags: ['conformal prediction', 'uncertainty', 'prediction sets', 'coverage guarantee', 'calibration set', 'split conformal', 'abstain', 'distribution-free'],
  summary: 'Wrap any model so that it outputs a set (or interval) of answers guaranteed to contain the truth with a chosen probability, such as 90%.',
  related: ['metrics', 'cross-validation', 'hallucination', 'llm-as-judge'],
  body: `
<h2>Split conformal in four steps</h2>
<ol><li>Hold out a <b>calibration set</b> of n labelled examples the model never trained on.</li>
<li>Compute a <b>nonconformity score</b> for each, for example 1 minus the probability the model gave the true class.</li>
<li>Take the quantile q̂ at level ⌈(n+1)(1−α)⌉ / n of those scores.</li>
<li>For a new input, return every label whose score is at most q̂.</li></ol>
${code('python', `import numpy as np
alpha = 0.1                                            # target: 90% coverage
scores = 1 - probs_cal[np.arange(n), y_cal]            # nonconformity on calibration data
q = np.quantile(scores, np.ceil((n + 1) * (1 - alpha)) / n, method="higher")
pred_set = np.where(1 - probs_new <= q)[0]             # all labels that are plausible enough`)}
<p>The guarantee: the set contains the true label with probability at least 1 − α, for <i>any</i> model, as long as calibration and test data are exchangeable. Uncertain inputs get bigger sets, which is a useful signal on its own.</p>
<h2>Why AI engineers care</h2>
<ul><li>Turn a classifier or LLM judge into "answer, or abstain when the set is too large".</li>
<li>Conformal methods for LLMs sample several answers and stop once the set is likely to contain a correct one.</li>
<li>The guarantee is marginal (on average over inputs), not per input, and breaks under distribution shift.</li></ul>
`},
]);

ATLAS.add('rag', [
{ id: 'cosine-similarity-trap', group: 'Vector & Retrieval Stores', title: 'The cosine similarity trap', after: 'similarity-metrics',
  tags: ['cosine similarity', 'similarity threshold', 'anisotropy', 'calibration', 'hubness', 'negation', 'relevance', 'semantic similarity'],
  summary: 'A high cosine score means "close in this embedding space", not "relevant" or "correct". Fixed thresholds, negations and cross-model comparisons are where teams get burned.',
  related: ['similarity-metrics', 'embeddings', 'reranking', 'semantic-cache'],
  body: `
${tbl(['Trap', 'Example', 'Do instead'], [
  ['Scores are not calibrated', '0.82 is great for one model, mediocre for another, and varies by query', 'Tune thresholds per model on labelled pairs; prefer top k + reranking over fixed cut-offs'],
  ['Everything looks similar', 'Many embedding spaces are anisotropic: random sentences already score 0.6 or more', 'Compare relative ranks, not absolute values'],
  ['Similar is not relevant', '"How do I cancel?" retrieves other questions about cancelling, not the answer', 'Embed answers or use asymmetric query/document prefixes; rerank with a cross-encoder'],
  ['Negation and numbers', '"refundable" and "not refundable" sit close together', 'Hybrid search, rerankers, structured filters'],
  ['Hubness', 'A few generic chunks appear in the top k for everything', 'Detect frequent hits, de-duplicate, add metadata filters'],
  ['Wrong metric for the model', 'Using cosine on a model trained for dot product with unnormalised vectors', 'Use the metric the model card specifies'],
])}
<div class="callout"><b>Semantic caching risk</b>A cache that returns a stored answer whenever cosine exceeds 0.9 will eventually answer "Can I cancel my order?" with the reply to "Can I cancel my subscription?". Add filters and verify on real pairs before trusting a threshold.</div>
`},

{ id: 'hierarchical-rag', group: 'Advanced Indexing', title: 'Hierarchical RAG', after: 'contextual-retrieval',
  tags: ['hierarchical rag', 'multi-level index', 'document summary', 'section summary', 'tree index', 'raptor', 'coarse to fine', 'recursive retrieval'],
  summary: 'Index the same corpus at several levels (document summaries, sections, passages); search the broad levels to find the right area, then retrieve detail from inside it.',
  related: ['raptor', 'parent-child', 'contextual-retrieval', 'document-parsing'],
  body: `
${flow(['Document summaries', 'which documents?', 'a'], '>', ['Section summaries', 'which sections?', 'b'], '>', ['Passages', 'exact evidence for the answer', 'c'])}
<p>Flat retrieval over millions of small chunks struggles with broad questions ("What changed in our travel policy this year?") and wastes candidates on near-duplicates across documents. A hierarchy narrows the search coarse to fine and can answer broad questions from summaries directly.</p>
${tbl(['Variant', 'How the hierarchy is built'], [
  ['Document structure', 'Use real headings: document, chapter, section, paragraph (needs good parsing)'],
  ['Summary tree', 'An LLM summarises each document and section; summaries are embedded too'],
  ['RAPTOR', 'Cluster chunks and summarise clusters recursively into a tree, then retrieve across all levels'],
  ['Parent-child', 'Two levels: match small chunks, return their larger parent for context'],
])}
${pc(['Better on broad and multi-section questions', 'Smaller search space at the detailed level', 'Summaries double as navigation for agents'], ['Summaries cost LLM calls to build and must be refreshed', 'A wrong choice at the top level hides the right passage: retrieve a few branches, not one'])}
`},
]);
})();
