(function () {
const { v, pc, tbl, code, flow } = ATLAS;
ATLAS.add('general', [

/* ====================== APIs ====================== */
{ id: 'api-overview', group: 'APIs & Communication', title: 'What is an API? The map of API styles',
  tags: ['api', 'interface', 'rest', 'graphql', 'grpc', 'comparison'],
  summary: 'An API is a contract that lets one piece of software use another without knowing its internals. Here is every major style side by side.',
  related: ['rest', 'graphql', 'grpc', 'websocket', 'sse', 'webhooks', 'event-driven', 'json-rpc'],
  body: `
<h2>Definition</h2>
<p>An <b>Application Programming Interface</b> is a published contract: <i>which operations exist, what inputs they take, what they return, and what errors they raise.</i> The consumer depends on the contract, not the implementation; so the provider can rewrite its internals freely as long as the contract holds.</p>
<ul>
<li><b>Library / SDK APIs</b>: function calls inside one process (<code>numpy.dot</code>, <code>torch.nn.Linear</code>).</li>
<li><b>Operating-system APIs</b>: syscalls, POSIX, Win32.</li>
<li><b>Web / network APIs</b>: calls across a network, the focus of this section. Every LLM provider, vector DB and MCP server is consumed this way.</li>
</ul>
<h2>Two axes that classify every network API</h2>
<dl class="kv">
<dt>Interaction pattern</dt><dd>Request/response · server push (streaming) · bidirectional · fire-and-forget events · callbacks (webhooks)</dd>
<dt>Coupling in time</dt><dd><b>Synchronous</b> (caller waits: REST, gRPC) vs <b>asynchronous</b> (caller moves on: queues, events, webhooks)</dd>
<dt>Contract style</dt><dd>Resource-oriented (REST) · query language (GraphQL) · procedure calls (gRPC, JSON-RPC, SOAP) · message/event schemas (AsyncAPI)</dd>
</dl>
<h2>Comparison table</h2>
${tbl(['Style', 'Transport', 'Format', 'Pattern', 'Best for', 'AI-world example'], [
  ['<a href="#/t/rest">REST</a>', 'HTTP/1.1 to 3', 'JSON', 'request/response', 'Public CRUD APIs, broad compatibility', 'Most LLM provider APIs, vector DB HTTP APIs'],
  ['<a href="#/t/graphql">GraphQL</a>', 'HTTP', 'JSON', 'query/mutation/subscription', 'Frontends needing flexible, nested data', 'GitHub API v4, product backends feeding chat UIs'],
  ['<a href="#/t/grpc">gRPC</a>', 'HTTP/2', 'Protobuf (binary)', 'unary + 3 streaming modes', 'Internal microservices, low latency', 'Model servers (Triton, TF-Serving), Milvus/Qdrant internals'],
  ['<a href="#/t/json-rpc">JSON-RPC 2.0</a>', 'any (HTTP, stdio, WS)', 'JSON', 'procedure call + notifications', 'Simple RPC over any pipe', '<b>MCP</b>, Language Server Protocol, A2A, Ethereum'],
  ['SOAP', 'HTTP/SMTP', 'XML + WSDL', 'RPC', 'Legacy enterprise, banking', 'ERP / SAP integrations'],
  ['<a href="#/t/websocket">WebSocket</a>', 'TCP (via HTTP upgrade)', 'any frames', 'full-duplex', 'Chat, collaboration, realtime voice', 'Realtime speech-to-speech model APIs'],
  ['<a href="#/t/sse">SSE</a>', 'HTTP', 'text/event-stream', 'server → client push', 'Streaming text/progress', 'Token streaming from LLM APIs, MCP Streamable HTTP'],
  ['<a href="#/t/webhooks">Webhooks</a>', 'HTTP POST', 'JSON', 'callback', 'Notifying third parties of events', 'Batch-job / fine-tune completion callbacks'],
  ['<a href="#/t/event-driven">Event streams</a>', 'Kafka, AMQP, NATS', 'Avro/JSON/Protobuf', 'pub/sub, queues', 'Decoupled, scalable pipelines', 'Document-ingestion pipelines for RAG'],
])}
<div class="callout"><b>Rule of thumb</b>Public API → REST (plus OpenAPI spec). Internal high-throughput service-to-service → gRPC. Flexible UI data needs → GraphQL. Live push → SSE (one-way) or WebSocket (two-way). Something happened that others should react to → events or webhooks.</div>
`},

{ id: 'rest', group: 'APIs & Communication', title: 'REST APIs',
  tags: ['rest', 'http', 'crud', 'status codes', 'idempotency', 'fastapi', 'openapi'],
  summary: 'Representational State Transfer: resources identified by URLs, manipulated with standard HTTP verbs, stateless between requests.',
  related: ['api-design', 'api-auth', 'api-gateway', 'graphql'],
  body: `
${v('seq', 'rest')}
<h2>The six REST constraints (Fielding, 2000)</h2>
<ol><li><b>Client-server</b> separation.</li><li><b>Stateless</b>: every request carries all context (auth token, params). This is what lets you put 50 identical replicas behind a load balancer.</li>
<li><b>Cacheable</b>: responses declare whether they can be cached (<code>Cache-Control</code>, <code>ETag</code>).</li><li><b>Uniform interface</b>: resources + verbs + representations + hypermedia (HATEOAS).</li>
<li><b>Layered system</b>: proxies, gateways, CDNs can sit in between transparently.</li><li><b>Code on demand</b> (optional).</li></ol>
<h2>Verbs, safety and idempotency</h2>
${tbl(['Method', 'Use', 'Safe?', 'Idempotent?', 'Typical success'], [
  ['GET', 'Read a resource or collection', '✓', '✓', '200'],
  ['POST', 'Create / trigger an action', '✗', '✗ (use Idempotency-Key)', '201 + Location'],
  ['PUT', 'Replace entire resource', '✗', '✓', '200 / 204'],
  ['PATCH', 'Partial update', '✗', 'not guaranteed', '200'],
  ['DELETE', 'Remove', '✗', '✓', '204'],
  ['HEAD / OPTIONS', 'Headers only / CORS pre-flight', '✓', '✓', '200 / 204'],
])}
<p><b>Idempotent</b> = doing it twice has the same effect as once. This matters because networks time out: a client that never got the response must be able to retry safely.</p>
<h2>Status codes you actually need</h2>
${tbl(['Code', 'Meaning', 'When'], [
  ['200 / 201 / 202 / 204', 'OK / Created / Accepted (async) / No content', '202 is perfect for long LLM jobs: return a job id, poll or webhook later'],
  ['400 / 422', 'Bad request / validation failed', 'Malformed JSON vs. well-formed but invalid fields'],
  ['401 / 403', 'Unauthenticated / forbidden', 'No valid token vs. valid token without permission'],
  ['404 / 409', 'Not found / conflict', 'Version conflict, duplicate create'],
  ['429', 'Too many requests', 'Rate limited, honour <code>Retry-After</code>'],
  ['500 / 502 / 503 / 504', 'Server error / bad gateway / unavailable / gateway timeout', 'Retry with exponential backoff + jitter (5xx & 429 only)'],
])}
<h2>Minimal production-style REST endpoint (FastAPI)</h2>
${code('python', `from fastapi import FastAPI, HTTPException, Header
from pydantic import BaseModel, Field

app = FastAPI(title="Docs API", version="1.0.0")   # OpenAPI spec auto-generated at /openapi.json

class DocIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)   # validation lives in the schema, not in if-statements
    text: str

class DocOut(DocIn):
    id: int

DB: dict[int, DocOut] = {}
SEEN_KEYS: dict[str, int] = {}   # idempotency keys -> created id (use Redis with TTL in prod)

@app.post("/v1/docs", status_code=201, response_model=DocOut)
def create_doc(doc: DocIn, idempotency_key: str | None = Header(default=None)):
    # Retried POST with the same key returns the original result instead of a duplicate
    if idempotency_key and idempotency_key in SEEN_KEYS:
        return DB[SEEN_KEYS[idempotency_key]]
    new = DocOut(id=len(DB) + 1, **doc.model_dump())
    DB[new.id] = new
    if idempotency_key:
        SEEN_KEYS[idempotency_key] = new.id
    return new

@app.get("/v1/docs/{doc_id}", response_model=DocOut)
def get_doc(doc_id: int):
    if doc_id not in DB:
        raise HTTPException(404, detail="doc not found")   # proper status, not 200 + error body
    return DB[doc_id]`)}
${pc(['Universally understood; any language, curl, browser', 'HTTP caching and CDNs for free', 'Stateless → easy horizontal scaling', 'Great tooling: OpenAPI, Postman, gateways'],
     ['Over-/under-fetching (fixed response shapes)', 'Chatty: N calls for nested data', 'No built-in streaming or push', 'Loose typing unless you add OpenAPI + validation'])}
`},

{ id: 'graphql', group: 'APIs & Communication', title: 'GraphQL',
  tags: ['graphql', 'schema', 'resolver', 'n+1', 'dataloader', 'subscription'],
  summary: 'A typed query language for APIs: one endpoint, and the client specifies exactly the shape of data it wants.',
  related: ['rest', 'grpc', 'api-overview'],
  body: `
${v('seq', 'graphql')}
<h2>Core concepts</h2>
<dl class="kv">
<dt>Schema (SDL)</dt><dd>Strongly typed description of types, fields and relations: the contract.</dd>
<dt>Query</dt><dd>Read data; shape of the response mirrors the query.</dd>
<dt>Mutation</dt><dd>Write data; executed serially.</dd>
<dt>Subscription</dt><dd>Server push of events, usually over WebSocket.</dd>
<dt>Resolver</dt><dd>Function that fetches one field. The engine walks the query tree calling resolvers.</dd>
<dt>Introspection</dt><dd>The schema is queryable, which makes GraphQL APIs easy for LLM agents to explore (and for attackers; disable in prod if needed).</dd>
</dl>
${code('graphql', `type User { id: ID!  name: String!  posts(last: Int = 10): [Post!]! }
type Post { id: ID!  title: String!  likes: Int!  author: User! }
type Query { user(id: ID!): User  search(text: String!): [Post!]! }
type Mutation { createPost(title: String!, body: String!): Post! }`)}
<h2>Pitfalls and fixes</h2>
<ul><li><b>N+1 queries</b>: resolving <code>posts</code> for 100 users = 100 DB calls → batch with <b>DataLoader</b>.</li>
<li><b>Abusive queries</b>: deeply nested queries can DoS you → depth limits, cost analysis, persisted queries.</li>
<li><b>Caching</b>: single POST endpoint defeats HTTP caching → persisted queries via GET, or client caches (Apollo, Relay).</li>
<li><b>Errors</b>: partial success returns HTTP 200 with an <code>errors</code> array, monitoring must inspect bodies.</li></ul>
${pc(['No over/under-fetching', 'One round trip for nested data', 'Self-documenting typed schema', 'Federation composes many services into one graph'],
     ['Harder caching and rate limiting (cost-based)', 'Server complexity (resolvers, N+1)', 'File upload & streaming are add-ons', 'Overkill for simple CRUD'])}
`},

{ id: 'grpc', group: 'APIs & Communication', title: 'gRPC & Protocol Buffers',
  tags: ['grpc', 'protobuf', 'http2', 'streaming', 'rpc', 'microservices'],
  summary: 'Google\'s high-performance RPC framework: contracts in .proto files, binary Protobuf messages, HTTP/2 multiplexing and streaming.',
  related: ['rest', 'json-rpc', 'llm-serving'],
  body: `
${v('seq', 'grpc')}
<h2>How it works</h2>
${flow(['.proto contract', 'service + messages', 'a'], '>', ['protoc codegen', 'stubs in Go/Python/Java…', 'b'], '>', ['Client stub', 'looks like a local call', 'c'], '>', ['HTTP/2 stream', 'binary frames', 'd'], '>', ['Server impl', 'your business logic', 'e'])}
${code('protobuf', `syntax = "proto3";
package embed.v1;

service Embedder {
  rpc Embed (EmbedRequest) returns (EmbedResponse);           // unary
  rpc Generate (GenRequest) returns (stream Token);           // server streaming (LLM tokens)
}

message EmbedRequest { repeated string texts = 1; string model = 2; }
message EmbedResponse { repeated Vector vectors = 1; }
message Vector { repeated float values = 1 [packed = true]; }   // field numbers, not names, go on the wire
message GenRequest { string prompt = 1; int32 max_tokens = 2; }
message Token { string text = 1; bool done = 2; }`)}
<h2>Four call types</h2>
${tbl(['Type', 'Shape', 'Example'], [['Unary', '1 request → 1 response', 'Embed a batch of texts'], ['Server streaming', '1 → many', 'Stream generated tokens'], ['Client streaming', 'many → 1', 'Upload audio chunks, get transcript'], ['Bidirectional', 'many ↔ many', 'Realtime voice agent']])}
<h2>Why it is fast</h2>
<ul><li>Protobuf is binary and schema-driven: typically several times smaller and faster to parse than JSON.</li>
<li>HTTP/2 multiplexes many concurrent calls on one connection, with header compression.</li>
<li>Deadlines and cancellation propagate across service hops.</li></ul>
<div class="callout warn"><b>Gotchas</b>Browsers can't speak raw gRPC (use gRPC-Web, Connect, or a REST gateway). L4 load balancers pin long-lived HTTP/2 connections to one backend; use L7/gRPC-aware balancing. Never reuse or renumber a field number.</div>
${pc(['Strict typed contracts + codegen', 'Very low latency & payload size', 'First-class streaming', 'Deadlines, retries, interceptors built in'], ['Not human-readable on the wire', 'Weak browser support', 'Harder debugging (need grpcurl)', 'Schema evolution discipline required'])}
`},

{ id: 'json-rpc', group: 'APIs & Communication', title: 'JSON-RPC, SOAP & RPC styles',
  tags: ['json-rpc', 'soap', 'xml-rpc', 'rpc', 'mcp', 'lsp', 'trpc'],
  summary: 'Remote Procedure Call styles: call a named method with params. JSON-RPC 2.0 is the wire format of MCP, LSP and A2A.',
  related: ['mcp-lifecycle', 'grpc', 'mcp-overview'],
  body: `
<h2>JSON-RPC 2.0 in 30 seconds</h2>
<p>A tiny, transport-agnostic spec. Three message kinds:</p>
${code('json', `// Request: has an id, expects a response
{"jsonrpc": "2.0", "id": 7, "method": "tools/call", "params": {"name": "search", "arguments": {"q": "rag"}}}

// Response: same id, exactly one of result / error
{"jsonrpc": "2.0", "id": 7, "result": {"content": [{"type": "text", "text": "..."}]}}
{"jsonrpc": "2.0", "id": 7, "error": {"code": -32602, "message": "Invalid params"}}

// Notification: no id, no response (fire-and-forget)
{"jsonrpc": "2.0", "method": "notifications/progress", "params": {"progress": 40, "total": 100}}`)}
${tbl(['Error code', 'Meaning'], [['-32700', 'Parse error'], ['-32600', 'Invalid request'], ['-32601', 'Method not found'], ['-32602', 'Invalid params'], ['-32603', 'Internal error'], ['-32000 … -32099', 'Implementation-defined server errors (MCP reserves -32020…-32099 as of 2026-07-28)']])}
<p>Because it does not care about the pipe, JSON-RPC runs over <b>stdio</b> (local MCP servers, LSP), <b>HTTP</b> (remote MCP) or <b>WebSocket</b>. That flexibility is exactly why MCP chose it.</p>
<h2>Other RPC styles</h2>
${tbl(['Style', 'Notes'], [
  ['SOAP', 'XML envelope + WSDL contract + WS-* standards (security, transactions). Verbose but still common in banking, telco, government and SAP integrations.'],
  ['XML-RPC', 'Predecessor of SOAP and JSON-RPC; mostly legacy.'],
  ['gRPC', 'Binary, HTTP/2, codegen; see <a href="#/t/grpc">gRPC</a>.'],
  ['tRPC', 'TypeScript end-to-end type-safe RPC for full-stack TS apps; no schema file, types are shared directly.'],
  ['Apache Thrift / Avro RPC', 'Older cross-language binary RPC frameworks.'],
])}
`},

{ id: 'websocket', group: 'APIs & Communication', title: 'WebSockets',
  tags: ['websocket', 'realtime', 'full duplex', 'chat', 'voice'],
  summary: 'A persistent, full-duplex connection where client and server can both send messages at any time.',
  related: ['sse', 'rest', 'load-balancing'],
  body: `
${v('seq', 'websocket')}
<h2>When to choose WebSocket over SSE</h2>
${tbl(['Need', 'SSE', 'WebSocket'], [['Server → client stream (tokens, progress)', '✓ simplest', '✓'], ['Client → server frequent messages', '✗ separate requests', '✓'], ['Binary (audio frames)', '✗ text only', '✓'], ['Works through proxies/HTTP infra', '✓', 'mostly'], ['Auto reconnect built in', '✓ EventSource', '✗ DIY']])}
${code('python', `# FastAPI WebSocket echo with a simple fan-out room
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
app = FastAPI()
clients: set[WebSocket] = set()

@app.websocket("/ws")
async def ws(sock: WebSocket):
    await sock.accept()
    clients.add(sock)
    try:
        while True:
            msg = await sock.receive_text()
            # Broadcast to every connected client; in prod use Redis pub/sub so this works across replicas
            for c in list(clients):
                await c.send_text(msg)
    except WebSocketDisconnect:
        clients.discard(sock)`)}
<div class="callout warn"><b>Scaling</b>Connections are stateful and long-lived: you need sticky sessions or a shared backplane (Redis pub/sub, NATS), connection limits per pod, heartbeats, and graceful reconnect with resume tokens.</div>
`},

{ id: 'sse', group: 'APIs & Communication', title: 'Server-Sent Events & streaming responses',
  tags: ['sse', 'streaming', 'event-stream', 'llm streaming', 'eventsource'],
  summary: 'One-way server push over plain HTTP. It is how LLM APIs stream tokens and how MCP Streamable HTTP returns progress.',
  related: ['websocket', 'mcp-transports', 'llm-serving'],
  body: `
${v('seq', 'sse')}
<h2>Wire format</h2>
${code('text', `event: message        # optional event type
id: 42                # optional id; browser sends Last-Event-ID on reconnect
retry: 3000           # optional reconnect delay (ms)
data: {"text": "Hel"} # payload line(s)
                      # a blank line terminates the event`)}
<h2>Streaming an LLM response to the browser (FastAPI)</h2>
${code('python', `from fastapi import FastAPI
from fastapi.responses import StreamingResponse
import json, asyncio

app = FastAPI()

async def fake_llm(prompt: str):
    for tok in ["Retrieval", "-augmented", " generation", " grounds", " answers."]:
        await asyncio.sleep(0.05)          # stands in for the model producing a token
        yield tok

@app.get("/chat")
async def chat(q: str):
    async def event_stream():
        async for tok in fake_llm(q):
            yield f"data: {json.dumps({'delta': tok})}\\n\\n"   # one SSE event per token
        yield "event: done\\ndata: {}\\n\\n"
    # Disable proxy buffering or tokens arrive in one lump at the end
    return StreamingResponse(event_stream(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})`)}
<div class="callout"><b>Why streaming matters for LLM UX</b>Total latency is unchanged, but <i>time-to-first-token</i> drops from seconds to ~hundreds of ms, so the app feels responsive.</div>
`},

{ id: 'webhooks', group: 'APIs & Communication', title: 'Webhooks',
  tags: ['webhook', 'callback', 'hmac', 'signature', 'retry'],
  summary: 'Reverse APIs: the provider calls your HTTP endpoint when an event happens, instead of you polling.',
  related: ['event-driven', 'api-auth'],
  body: `
${v('seq', 'webhook')}
<h2>Receiver checklist</h2>
<ol><li><b>Verify the signature</b> (HMAC of raw body + timestamp) with a constant-time compare.</li>
<li><b>Reject stale timestamps</b> (e.g. &gt; 5 min) to block replays.</li>
<li><b>Return 2xx fast</b>; push work to a queue.</li>
<li><b>Be idempotent</b>: dedupe on event id, providers deliver <i>at least once</i>.</li>
<li><b>Don't trust ordering</b>; fetch the latest state from the API if order matters.</li></ol>
${code('python', `import hmac, hashlib, time

def verify(secret: bytes, body: bytes, header_ts: str, header_sig: str) -> bool:
    if abs(time.time() - int(header_ts)) > 300:          # replay window
        return False
    expected = hmac.new(secret, header_ts.encode() + b"." + body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, header_sig)      # constant-time: no timing side channel`)}
`},

{ id: 'event-driven', group: 'APIs & Communication', title: 'Event-driven APIs, queues & streaming platforms',
  tags: ['kafka', 'rabbitmq', 'sqs', 'pubsub', 'event sourcing', 'cqrs', 'saga', 'outbox', 'asyncapi'],
  summary: 'Services communicate by emitting and reacting to events through a broker, decoupling producers from consumers in time and knowledge.',
  related: ['webhooks', 'serverless', 'system-architectures'],
  body: `
${v('seq', 'kafka')}
<h2>Queue vs. pub/sub vs. log</h2>
${tbl(['Model', 'Semantics', 'Tools'], [
  ['Work queue', 'Each message processed by exactly one worker; deleted on ack', 'RabbitMQ, AWS SQS, Celery, Redis queues'],
  ['Pub/sub', 'Each subscriber gets a copy', 'Google Pub/Sub, SNS, NATS, Redis pub/sub'],
  ['Distributed log', 'Durable, ordered, replayable; consumers track offsets', 'Apache Kafka, Redpanda, Kinesis, Pulsar'],
])}
<h2>Delivery guarantees</h2>
<ul><li><b>At-most-once</b>: may lose messages, never duplicates.</li><li><b>At-least-once</b> (default almost everywhere): never loses, may duplicate → consumers must be idempotent.</li><li><b>Exactly-once</b>: only within constrained systems (Kafka transactions), usually emulated by at-least-once + idempotency.</li></ul>
<h2>Essential patterns</h2>
<dl class="kv">
<dt>Transactional outbox</dt><dd>Write the business row and an "outbox" event row in the same DB transaction; a relay publishes it. Avoids "saved to DB but event lost".</dd>
<dt>Saga</dt><dd>A distributed transaction as a sequence of local steps with compensating actions on failure (choreography or orchestration).</dd>
<dt>Event sourcing</dt><dd>Store the events as the source of truth; current state is a fold over them.</dd>
<dt>CQRS</dt><dd>Separate write model from read models (e.g. a search index or vector index kept in sync by events).</dd>
<dt>Dead-letter queue</dt><dd>Messages that keep failing are parked for inspection instead of blocking the queue.</dd>
</dl>
<div class="callout good"><b>In RAG systems</b>Document ingestion is a natural event pipeline: <i>file uploaded → parse → chunk → embed → upsert</i>. Each stage scales independently and failures retry without blocking user queries. <b>AsyncAPI</b> is the OpenAPI-equivalent spec for documenting such event APIs.</div>
`},

{ id: 'serverless', group: 'APIs & Communication', title: 'Serverless & Functions-as-a-Service',
  tags: ['serverless', 'lambda', 'faas', 'cold start', 'cloud functions', 'workers', 'gpu'],
  summary: 'You deploy functions; the platform provisions, scales to zero and bills per invocation. Great for spiky, event-driven work.',
  related: ['event-driven', 'system-architectures', 'llm-serving'],
  body: `
${flow(['Trigger', 'HTTP, queue, cron, S3 upload', 'a'], '>', ['Platform', 'spins up container / isolate', 'b'], '>', ['Your function', 'stateless handler', 'c'], '>', ['Managed services', 'DB, storage, queues', 'd'])}
<h2>Flavours</h2>
${tbl(['Type', 'Examples', 'Notes'], [
  ['Container/VM FaaS', 'AWS Lambda, Google Cloud Run functions, Azure Functions', 'Cold starts 100 ms - seconds; max duration limits (Lambda 15 min)'],
  ['Edge isolates', 'Cloudflare Workers, Vercel Edge, Deno Deploy', 'V8 isolates, ~ms cold start, limited runtime APIs, close to users'],
  ['Serverless containers', 'Cloud Run, AWS Fargate, Azure Container Apps', 'Any container, scale-to-zero, longer requests'],
  ['Serverless GPU / inference', 'Modal, Replicate, RunPod serverless, AWS Bedrock, Vertex AI', 'Pay-per-second GPUs or per-token managed models'],
  ['Serverless data', 'DynamoDB, Aurora Serverless, Neon, Pinecone serverless, Turbopuffer', 'Storage/compute decoupled, pay per use'],
])}
${code('python', `# AWS Lambda handler behind API Gateway: tiny, stateless, scales per request
import json, os, boto3
s3 = boto3.client("s3")                  # created once per container, reused across warm invocations

def handler(event, context):
    body = json.loads(event.get("body") or "{}")
    key = body["key"]
    obj = s3.get_object(Bucket=os.environ["BUCKET"], Key=key)
    n_words = len(obj["Body"].read().decode().split())
    return {"statusCode": 200, "body": json.dumps({"key": key, "words": n_words})}`)}
${pc(['No servers to patch; scale to zero', 'Pay per use, great for spiky traffic', 'Natural fit for event triggers', 'Fast to ship small services'],
     ['Cold starts hurt tail latency', 'Execution time / memory / payload limits', 'Vendor lock-in, harder local testing', 'Expensive at sustained high load; poor for long-lived connections or loading big models'])}
`},

{ id: 'api-auth', group: 'APIs & Communication', title: 'API authentication & authorization',
  tags: ['oauth', 'oidc', 'jwt', 'api key', 'pkce', 'mtls', 'rbac', 'security'],
  summary: 'Authentication proves who is calling; authorization decides what they may do. API keys, JWT, OAuth 2.1 + PKCE, OIDC and mTLS.',
  related: ['mcp-auth', 'api-gateway', 'webhooks'],
  body: `
${v('seq', 'oauth')}
${tbl(['Mechanism', 'How', 'Use when', 'Watch out'], [
  ['API key', 'Static secret in header', 'Server-to-server, LLM provider APIs', 'Never in frontend code; rotate; scope per environment'],
  ['Basic auth', 'base64(user:pass) over TLS', 'Internal tools, legacy', 'Credentials on every request'],
  ['JWT bearer', 'Signed token with claims (sub, aud, exp, scope)', 'Stateless verification at gateways', 'Short expiry; validate aud/iss/alg; revocation is hard'],
  ['OAuth 2.1 + PKCE', 'Delegated access via authorization server', 'Third-party apps acting for a user; <b>remote MCP servers</b>', 'Use auth-code + PKCE, never implicit flow'],
  ['OIDC', 'OAuth + ID token (who the user is)', 'Login / SSO', 'ID token ≠ access token'],
  ['Client credentials', 'Machine gets token with its own id/secret', 'Service accounts, batch jobs', 'Store secrets in a vault'],
  ['mTLS', 'Both sides present certificates', 'Zero-trust service mesh', 'Certificate rotation'],
  ['HMAC signatures', 'Sign request body + timestamp', 'Webhooks, AWS SigV4', 'Clock skew, replay'],
])}
<h2>Authorization models</h2>
<ul><li><b>RBAC</b>: roles grant permissions (admin, editor, viewer).</li><li><b>ABAC</b>: policies over attributes (department = finance AND doc.classification ≤ internal).</li><li><b>ReBAC</b>: relationships (Google Zanzibar, OpenFGA): "can view if member of a group that owns the folder".</li></ul>
<div class="callout warn"><b>For RAG and agents</b>Enforce document-level permissions at retrieval time (metadata filters by user/group), not after generation. An LLM that has seen a forbidden chunk can leak it. Give agents the <i>least privilege</i> scopes they need.</div>
`},

{ id: 'api-gateway', group: 'APIs & Communication', title: 'API gateways & rate limiting',
  tags: ['gateway', 'rate limit', 'token bucket', 'leaky bucket', 'sliding window', 'llm gateway', 'throttling'],
  summary: 'A gateway is the single front door: auth, routing, quotas, caching, observability. Rate limiters protect backends and enforce fair use.',
  related: ['api-auth', 'load-balancing', 'caching', 'llm-system-design'],
  body: `
${v('tokenBucket')}
<h2>Rate-limiting algorithms</h2>
${tbl(['Algorithm', 'Idea', 'Bursts?', 'Notes'], [
  ['Fixed window', 'Count per calendar minute', 'Double burst at window edge', 'Simplest (Redis INCR + EXPIRE)'],
  ['Sliding window log', 'Store every timestamp', 'Accurate', 'Memory-heavy'],
  ['Sliding window counter', 'Weighted mix of current & previous window', 'Smooth', 'Good default'],
  ['Token bucket', 'Tokens refill at rate r, capacity b', 'Allows bursts up to b', 'Used by AWS, Stripe, most LLM APIs'],
  ['Leaky bucket', 'Queue drained at constant rate', 'Smooths output', 'Traffic shaping'],
])}
<h2>What gateways do</h2>
<p>TLS termination · authentication · request routing & versioning · quotas and rate limits · request/response transformation · caching · WAF/bot protection · logging, metrics, tracing. Examples: Kong, NGINX, Envoy, AWS API Gateway, Azure APIM, Apigee, Traefik.</p>
<div class="callout"><b>LLM gateways</b>A specialised gateway in front of model providers (LiteLLM, Portkey, Kong AI Gateway, Cloudflare AI Gateway, Bedrock): one API for many models, <b>token-based</b> rate limits and budgets per team, fallback between providers, semantic caching, PII redaction, prompt/response logging for evaluation.</div>
`},

{ id: 'api-design', group: 'APIs & Communication', title: 'API design best practices',
  tags: ['pagination', 'versioning', 'openapi', 'errors', 'problem details', 'idempotency', 'backoff'],
  summary: 'Pagination, versioning, error formats, idempotency, retries and documentation: the habits that make an API pleasant and robust.',
  related: ['rest', 'api-gateway'],
  body: `
<h2>Pagination</h2>
${tbl(['Style', 'Example', 'Pros', 'Cons'], [
  ['Offset/limit', '<code>?offset=200&limit=50</code>', 'Jump to page N', 'Slow on big tables; items shift when data changes'],
  ['Cursor / keyset', '<code>?after=eyJpZCI6MTAyNH0&limit=50</code>', 'Stable, O(1) with index', 'No random page access'],
])}
<h2>Versioning</h2><p>URL (<code>/v2/…</code>, most common), header (<code>API-Version: 2026-07-01</code>: date-based like Stripe), or media type. Never break a published contract silently: additive changes only, deprecate with a sunset header and a timeline.</p>
<h2>Errors: RFC 9457 Problem Details</h2>
${code('json', `{
  "type": "https://api.example.com/errors/quota-exceeded",
  "title": "Token quota exceeded",
  "status": 429,
  "detail": "Team 'search' used 1,000,000 of 1,000,000 tokens this month.",
  "instance": "/v1/chat/completions/req_8f2c"
}`)}
<h2>Retries done right</h2>
${code('python', `import random, time, httpx

def call_with_retry(req, max_tries=5, base=0.5, cap=20):
    for attempt in range(max_tries):
        r = httpx.send(req)
        if r.status_code < 500 and r.status_code != 429:
            return r                                   # success or a client error retrying won't fix
        retry_after = r.headers.get("Retry-After")
        # Full jitter spreads retries so clients don't stampede in sync
        delay = float(retry_after) if retry_after else random.uniform(0, min(cap, base * 2 ** attempt))
        time.sleep(delay)
    r.raise_for_status()`)}
<h2>Checklist</h2>
<ul><li>Nouns for resources, plural collections, consistent casing.</li><li>Publish an <b>OpenAPI</b> spec; it also becomes tool definitions for LLM agents and MCP servers.</li><li>Validate input at the edge; return 4xx with useful messages.</li><li>Support <code>Idempotency-Key</code> on POST.</li><li>Return request IDs; propagate trace context (<code>traceparent</code>).</li><li>Timeouts on every outbound call.</li></ul>
`},

/* ====================== System design ====================== */
{ id: 'system-architectures', group: 'System Design', title: 'Client-server, monolith, microservices & beyond',
  tags: ['architecture', 'monolith', 'microservices', 'client server', 'modular monolith', 'service mesh'],
  summary: 'How software is split into deployable pieces, and the trade-offs between a single monolith, modular monoliths, microservices and serverless.',
  related: ['load-balancing', 'event-driven', 'serverless', 'llm-system-design'],
  body: `
<h2>The client-server model</h2>
${flow(['Client', 'browser, mobile, CLI, agent', 'a'], '>', ['Network', 'HTTP/TLS', ''], '>', ['Server', 'API + business logic', 'b'], '>', ['Data tier', 'DB, cache, object store', 'c'])}
<p>Classic <b>3-tier</b>: presentation → application → data. The server owns the truth; clients are untrusted.</p>
${tbl(['Architecture', 'What', 'Choose when', 'Cost'], [
  ['Monolith', 'One deployable, one DB', 'Small team, early product', 'Coupling grows; scale everything together'],
  ['Modular monolith', 'One deployable with strict internal module boundaries', 'Most teams: the sensible default', 'Discipline to keep boundaries'],
  ['Microservices', 'Many small services, each owning its data, talking over network', 'Many teams needing independent deploys and scaling', 'Distributed-systems complexity: network failures, tracing, data consistency'],
  ['Serverless', 'Functions + managed services', 'Event-driven, spiky load', 'Cold starts, limits, lock-in'],
  ['Event-driven', 'Services react to events via a broker', 'Decoupled pipelines', 'Eventual consistency, debugging flows'],
])}
<div class="callout"><b>Conway\'s law</b>Systems mirror the communication structure of the organisations that build them. Split services along team and domain boundaries (Domain-Driven Design "bounded contexts"), not along technical layers.</div>
<h2>Cross-cutting building blocks</h2>
<p><a href="#/t/load-balancing">Load balancers</a> · <a href="#/t/caching">caches/CDN</a> · <a href="#/t/event-driven">queues</a> · <a href="#/t/api-gateway">gateways</a> · service discovery · config & secrets · <a href="#/t/observability">observability</a> · containers & orchestration (Docker, Kubernetes).</p>
`},

{ id: 'load-balancing', group: 'System Design', title: 'Load balancing',
  tags: ['load balancer', 'round robin', 'least connections', 'l4', 'l7', 'health check'],
  summary: 'Spreading requests across replicas for throughput and availability. The algorithm matters when servers are not identical.',
  related: ['system-architectures', 'scaling', 'llm-serving'],
  body: `
${v('lbSim')}
${tbl(['Algorithm', 'How', 'Good for'], [
  ['Round robin / weighted RR', 'Rotate through servers', 'Homogeneous servers, short requests'],
  ['Least connections / least outstanding requests', 'Pick server with fewest active requests', 'Variable request cost (LLM generation!)'],
  ['Power of two choices', 'Sample 2 at random, pick less loaded', 'Near-optimal with little coordination'],
  ['IP / consistent hash', 'Same key → same server', 'Session affinity, cache locality, <b>KV/prefix-cache-aware LLM routing</b>'],
  ['Latency-based (EWMA)', 'Track response time', 'Heterogeneous fleets'],
])}
<p><b>L4</b> (TCP) balancers are fast and protocol-blind; <b>L7</b> (HTTP) balancers can route by path/header, terminate TLS, and balance per request (needed for HTTP/2 & gRPC). Always pair with <b>health checks</b> and connection draining.</p>
<div class="callout good"><b>LLM inference twist</b>Request cost varies 100× (10 vs 4,000 output tokens), so round robin is poor. Modern inference routers balance on queue depth/KV-cache usage and route requests with a shared prompt prefix to the same replica to reuse its prefix cache.</div>
`},

{ id: 'caching', group: 'System Design', title: 'Caching (incl. semantic caching for LLMs)',
  tags: ['cache', 'redis', 'cdn', 'lru', 'cache aside', 'write through', 'semantic cache', 'prompt caching'],
  summary: 'Keep frequently used data close and fast. Strategies, eviction policies, invalidation, and caches specific to LLM apps.',
  related: ['api-gateway', 'kv-cache', 'llm-system-design'],
  body: `
${tbl(['Pattern', 'Read path', 'Write path', 'Trade-off'], [
  ['Cache-aside (lazy)', 'App checks cache → on miss read DB, fill cache', 'Write DB, invalidate key', 'Most common; first read is slow'],
  ['Read-through', 'Cache loads from DB itself', 'n/a', 'Simpler app code'],
  ['Write-through', 'n/a', 'Write cache and DB synchronously', 'Consistent, slower writes'],
  ['Write-back / behind', 'n/a', 'Write cache, flush to DB later', 'Fast, risk of loss'],
])}
<p><b>Eviction</b>: LRU (least recently used), LFU (least frequently used), TTL expiry, FIFO. <b>Layers</b>: browser → CDN → gateway → app memory → Redis/Memcached → DB buffer pool.</p>
<div class="callout warn"><b>The two hard things</b>Invalidation (stale data) and stampedes (many misses at once after expiry, fix with request coalescing, jittered TTLs, or early refresh).</div>
<h2>Caches in LLM systems</h2>
${tbl(['Cache', 'Key', 'Saves'], [
  ['Exact response cache', 'hash(model, prompt, params)', 'Whole LLM call on identical requests'],
  ['Semantic cache', 'embedding(query) within similarity threshold', 'LLM call on paraphrased questions, risky if threshold too loose'],
  ['Embedding cache', 'hash(text, model)', 'Re-embedding unchanged chunks during re-indexing'],
  ['Provider prompt caching', 'Stable prompt prefix (system + tools + docs)', 'Up to ~90% input cost and big latency on repeated prefixes'],
  ['<a href="#/t/kv-cache">KV cache</a> / prefix cache', 'Token prefix inside the inference server', 'Recomputing attention keys/values'],
])}
`},

{ id: 'scaling', group: 'System Design', title: 'Scaling, sharding & consistent hashing',
  tags: ['scaling', 'sharding', 'partitioning', 'consistent hashing', 'horizontal', 'vertical'],
  summary: 'Vertical vs horizontal scaling, splitting data across nodes, and why consistent hashing minimises data movement.',
  related: ['replication-cap', 'load-balancing', 'vector-db'],
  body: `
${v('consistentHash')}
<h2>Scaling up vs out</h2>
<ul><li><b>Vertical</b>: bigger machine. Simple; hard ceiling; single point of failure.</li><li><b>Horizontal</b>: more machines. Needs stateless services or partitioned state.</li></ul>
<h2>Sharding strategies</h2>
${tbl(['Strategy', 'How', 'Pro', 'Con'], [
  ['Range', 'user_id 1 to 1M → shard A', 'Range scans', 'Hot spots on recent ranges'],
  ['Hash', 'hash(key) mod N', 'Even spread', 'Resharding moves almost everything'],
  ['Consistent hash', 'Keys & nodes on a ring', 'Adding a node moves ~1/N keys', 'Need virtual nodes for balance'],
  ['Directory / lookup', 'A service maps key → shard', 'Flexible', 'Extra hop, lookup is critical'],
  ['Tenant-based', 'One shard (or namespace) per customer', 'Isolation; easy per-tenant deletion', 'Uneven tenant sizes'],
])}
<p>Consistent hashing powers DynamoDB/Cassandra partitioning, distributed caches, and is used by many vector databases to spread segments or tenants across nodes.</p>
`},

{ id: 'replication-cap', group: 'System Design', title: 'Replication, consistency & the CAP theorem',
  tags: ['replication', 'cap', 'pacelc', 'eventual consistency', 'quorum', 'leader follower'],
  summary: 'Copies of data improve availability and read throughput but force a choice between consistency and availability under partitions.',
  related: ['scaling', 'db-acid-base'],
  body: `
${v('replication')}
<h2>CAP and PACELC</h2>
<p><b>CAP</b>: when a network <b>P</b>artition happens, a distributed store must choose <b>C</b>onsistency (refuse some requests) or <b>A</b>vailability (answer with possibly stale data). <b>PACELC</b> adds: <i>Else</i> (no partition), choose <b>L</b>atency or <b>C</b>onsistency.</p>
${tbl(['Replication', 'How', 'Consistency'], [['Leader-follower (async)', 'Writes to leader, streamed to followers', 'Followers may lag → stale reads'], ['Synchronous', 'Leader waits for followers', 'Strong, slower, less available'], ['Multi-leader', 'Several nodes accept writes', 'Conflicts need resolution (LWW, CRDTs)'], ['Leaderless quorum', 'Write to W nodes, read R nodes, R + W > N', 'Tunable (Cassandra, Dynamo)'], ['Consensus (Raft/Paxos)', 'Majority agrees on a log', 'Linearizable (etcd, CockroachDB, Spanner)']])}
<p>Consistency levels from strongest to weakest: linearizable → sequential → causal → read-your-writes → monotonic reads → eventual.</p>
`},

{ id: 'observability', group: 'System Design', title: 'Observability: logs, metrics, traces (and LLM tracing)',
  tags: ['observability', 'opentelemetry', 'tracing', 'metrics', 'logging', 'langsmith', 'langfuse', 'slo'],
  summary: 'The three pillars plus what LLM apps add: prompt/response traces, token costs, retrieval quality and evaluations.',
  related: ['llm-system-design', 'rag-eval', 'llm-eval'],
  body: `
${tbl(['Pillar', 'Answers', 'Tools'], [
  ['Logs', 'What happened in this request?', 'Structured JSON logs, ELK/OpenSearch, Loki'],
  ['Metrics', 'How is the system trending? (rates, latencies p50/p95/p99, errors)', 'Prometheus, Grafana, Datadog, CloudWatch'],
  ['Traces', 'Where did the time go across services?', 'OpenTelemetry, Jaeger, Tempo, Honeycomb'],
])}
<p><b>RED</b> method for services (Rate, Errors, Duration) and <b>USE</b> for resources (Utilisation, Saturation, Errors). Define <b>SLOs</b> (e.g. 99% of chat requests start streaming within 1.5 s) and alert on error-budget burn.</p>
<h2>What LLM apps must also capture</h2>
<ul><li>Every LLM call: model, prompt (or hash), parameters, input/output tokens, cost, latency, time-to-first-token.</li><li>Retrieval: query, retrieved chunk ids + scores, reranker scores.</li><li>Agent steps: tool calls, arguments, results, errors, loop count.</li><li>User feedback + offline/online evaluation scores.</li></ul>
<p>Tools: LangSmith, Langfuse, Arize Phoenix, Weights & Biases Weave, Helicone, plus OpenTelemetry GenAI semantic conventions. MCP (2026-07-28) documents trace-context propagation in <code>_meta</code> (<code>traceparent</code>, <code>tracestate</code>, <code>baggage</code>).</p>
`},

{ id: 'llm-system-design', group: 'System Design', title: 'Reference architecture of a production LLM application',
  tags: ['architecture', 'llm app', 'guardrails', 'orchestrator', 'production', 'system design'],
  summary: 'How the pieces fit: gateway, orchestrator, retrieval, tools via MCP, model serving, guardrails, caching, evaluation and observability.',
  related: ['naive-rag', 'mcp-overview', 'llm-serving', 'guardrails', 'observability'],
  body: `
<div class="diagram col">
${flow(['Clients', 'web, mobile, Slack, API', 'a'], '>', ['API / LLM gateway', 'auth, quotas, routing, cache', 'b'], '>', ['Orchestrator', 'prompt assembly, agent loop, state (LangGraph, custom)', 'c'])}
${flow(['Input guardrails', 'PII, prompt-injection, policy', 'e'], '>', ['Retrieval', 'hybrid search + rerank over vector/keyword stores', 'c'], '>', ['Tools', 'MCP servers, internal APIs, SQL', 'd'], '>', ['Models', 'hosted APIs or self-served (vLLM)', 'a'], '>', ['Output guardrails', 'grounding, format, safety', 'e'])}
${flow(['Ingestion pipeline', 'parse → chunk → embed → index (event-driven)', 'b'], '>', ['Stores', 'object store, vector DB, search, SQL, cache', 'c'], '>', ['Observability + evals', 'traces, cost, quality, feedback', 'd'])}
</div>
<h2>Design questions to answer early</h2>
<ol><li><b>Latency budget</b>: time-to-first-token target? Streaming? How many sequential LLM calls can you afford?</li>
<li><b>Grounding</b>: what knowledge must come from your data (RAG), live systems (tools), or the model?</li>
<li><b>Permissions</b>: whose data may each user see? Enforce at retrieval and tool level.</li>
<li><b>Cost</b>: tokens × requests × model price. Cache prefixes; route easy queries to small models.</li>
<li><b>Quality</b>: what is the golden test set? How will regressions be caught before deploy?</li>
<li><b>Failure modes</b>: provider outage (fallback model), tool errors, hallucination, prompt injection via retrieved content.</li></ol>
<div class="callout good"><b>Start simple</b>Prompt + retrieval + one model + tracing beats a multi-agent system you cannot debug. Add complexity only when an evaluation shows the simpler design failing.</div>
`},
]);
})();
