/* Step-through sequence scripts rendered by the generic 'seq' visualization.
   Payloads are realistic but trimmed; MCP payloads marked "simplified" omit optional fields. */
(function () {
  const S = window.ATLAS.seq;

  S.rest = { title: 'REST over HTTP: stateless request/response', actors: ['Client', 'API Gateway', 'Orders Service', 'Database'], steps: [
    { from: 0, to: 1, label: 'GET /v1/orders/42', note: 'Resource-oriented URL + HTTP verb. Auth travels in a header; the server keeps no session state between calls.', payload: 'GET /v1/orders/42 HTTP/1.1\nHost: api.shop.com\nAuthorization: Bearer eyJhbGciOi...\nAccept: application/json\nIf-None-Match: "v7"' },
    { from: 1, to: 1, label: 'auth + rate limit', note: 'The gateway validates the JWT, checks the token bucket for this API key, and routes by path.' },
    { from: 1, to: 2, label: 'forward', note: 'Routed to the service that owns the "orders" resource.' },
    { from: 2, to: 3, label: 'SELECT … WHERE id=42', note: 'Service reads from its own datastore.', payload: 'SELECT id, status, total, updated_at FROM orders WHERE id = 42;' },
    { from: 3, to: 2, label: 'row', dashed: true, payload: { id: 42, status: 'shipped', total: 99.5 } },
    { from: 2, to: 0, label: '200 OK + JSON', dashed: true, note: 'Status code carries semantics; ETag enables caching; Cache-Control tells CDNs what they may store.', payload: 'HTTP/1.1 200 OK\nContent-Type: application/json\nETag: "v8"\nCache-Control: private, max-age=60\n\n{"id":42,"status":"shipped","total":99.5,\n "_links":{"self":"/v1/orders/42","customer":"/v1/customers/7"}}' },
    { from: 0, to: 1, label: 'POST /v1/orders (Idempotency-Key)', note: 'Non-idempotent writes should carry an Idempotency-Key so a retried request after a timeout does not create two orders.', payload: 'POST /v1/orders\nIdempotency-Key: 5f2b-...-9a1c\nContent-Type: application/json\n\n{"items":[{"sku":"A1","qty":2}]}' },
    { from: 1, to: 0, label: '201 Created', dashed: true, payload: 'HTTP/1.1 201 Created\nLocation: /v1/orders/43' }
  ] };

  S.graphql = { title: 'GraphQL: one endpoint, client-shaped queries', actors: ['Client', 'GraphQL Server', 'Users svc', 'Posts svc'], steps: [
    { from: 0, to: 1, label: 'POST /graphql', note: 'The client asks for exactly the fields it needs, across several entities, in one round trip.', payload: 'query {\n  user(id: "7") {\n    name\n    posts(last: 2) { title likes }\n  }\n}' },
    { from: 1, to: 1, label: 'parse + validate vs schema', note: 'The query is validated against the typed schema (SDL) before execution. Depth/complexity limits stop abusive queries.' },
    { from: 1, to: 2, label: 'resolve user', note: 'Each field has a resolver function.' },
    { from: 1, to: 3, label: 'resolve posts (DataLoader batch)', note: 'DataLoader batches and caches lookups to avoid the N+1 query problem.' },
    { from: 3, to: 1, label: 'posts', dashed: true },
    { from: 1, to: 0, label: '200 { data }', dashed: true, note: 'Response mirrors the query shape. Errors come back in an "errors" array, often with HTTP 200.', payload: { data: { user: { name: 'Zaid', posts: [{ title: 'RAG tips', likes: 31 }, { title: 'MCP 101', likes: 54 }] } } } }
  ] };

  S.grpc = { title: 'gRPC: HTTP/2, Protobuf, four call types', actors: ['Client stub', 'HTTP/2 channel', 'gRPC Server'], steps: [
    { from: 0, to: 2, label: 'Unary: GetEmbedding(req)', note: 'Methods are defined in a .proto file and code-generated into typed stubs. Messages are binary Protobuf, compact and fast.', payload: 'service Embedder {\n  rpc GetEmbedding (TextRequest) returns (Vector);\n  rpc StreamTokens (Prompt) returns (stream Token);   // server streaming\n  rpc Upload (stream Chunk) returns (Ack);            // client streaming\n  rpc Chat (stream Msg) returns (stream Msg);         // bidirectional\n}' },
    { from: 2, to: 0, label: 'Vector', dashed: true, payload: 'Vector { values: [0.012, -0.33, ...], dim: 768 }' },
    { from: 0, to: 2, label: 'Server-stream: StreamTokens', note: 'One request, many responses over the same HTTP/2 stream, ideal for LLM token streaming between internal services.' },
    { from: 2, to: 0, label: 'Token "Hello"', dashed: true },
    { from: 2, to: 0, label: 'Token " world"', dashed: true },
    { from: 2, to: 0, label: 'status OK (trailers)', dashed: true, note: 'gRPC status codes (OK, UNAVAILABLE, DEADLINE_EXCEEDED…) arrive in HTTP/2 trailers. Deadlines propagate across services.' },
    { from: 0, to: 1, label: 'multiplexed streams', note: 'Many concurrent calls share one TCP connection via HTTP/2 multiplexing. Browsers need gRPC-Web or a proxy.' }
  ] };

  S.websocket = { title: 'WebSocket: full-duplex over one TCP connection', actors: ['Browser', 'Server'], steps: [
    { from: 0, to: 1, label: 'HTTP GET Upgrade: websocket', note: 'Starts life as an HTTP/1.1 request asking to switch protocols.', payload: 'GET /chat HTTP/1.1\nUpgrade: websocket\nConnection: Upgrade\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\nSec-WebSocket-Version: 13' },
    { from: 1, to: 0, label: '101 Switching Protocols', dashed: true, payload: 'HTTP/1.1 101 Switching Protocols\nUpgrade: websocket\nSec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo=' },
    { from: 0, to: 1, label: 'frame: {"type":"join"}', note: 'From now on both sides send frames whenever they like; no request/response pairing.' },
    { from: 1, to: 0, label: 'frame: new message', dashed: true },
    { from: 1, to: 0, label: 'frame: typing indicator', dashed: true },
    { from: 0, to: 1, label: 'ping / pong', note: 'Heartbeats detect dead connections. Stateful connections complicate load balancing (sticky sessions or a pub/sub backplane like Redis).' },
    { from: 0, to: 1, label: 'close frame', note: 'Use for chat, multiplayer, collaborative editing, live dashboards, realtime voice.' }
  ] };

  S.sse = { title: 'Server-Sent Events: one-way server push over HTTP (how LLM APIs stream)', actors: ['Client', 'LLM API'], steps: [
    { from: 0, to: 1, label: 'POST /v1/messages (stream:true)', payload: '{ "model": "…", "stream": true,\n  "messages": [{"role":"user","content":"Explain SSE"}] }' },
    { from: 1, to: 0, label: '200 text/event-stream', dashed: true, note: 'The response stays open; the server writes events as they are produced.', payload: 'HTTP/1.1 200 OK\nContent-Type: text/event-stream\nCache-Control: no-cache' },
    { from: 1, to: 0, label: 'event: content_block_delta', dashed: true, payload: 'event: content_block_delta\ndata: {"delta":{"type":"text_delta","text":"Server-Sent"}}\n\n' },
    { from: 1, to: 0, label: 'event: content_block_delta', dashed: true, payload: 'event: content_block_delta\ndata: {"delta":{"type":"text_delta","text":" Events are"}}\n\n' },
    { from: 1, to: 0, label: 'event: message_stop', dashed: true, note: 'Plain HTTP, works through proxies, auto-reconnect in the browser EventSource API (with Last-Event-ID). One direction only, client → server still uses normal requests.' }
  ] };

  S.webhook = { title: 'Webhooks: "don\'t call us, we\'ll call you"', actors: ['Your app', 'Provider (e.g. Stripe)', 'Your webhook endpoint'], steps: [
    { from: 0, to: 1, label: 'register URL + events', payload: '{ "url": "https://app.example.com/hooks/stripe",\n  "events": ["payment_intent.succeeded"] }' },
    { from: 1, to: 1, label: 'event happens', note: 'Instead of you polling every minute, the provider pushes an HTTP POST when something changes.' },
    { from: 1, to: 2, label: 'POST event + signature', payload: 'POST /hooks/stripe\nStripe-Signature: t=1733740000,v1=5257a8...\n\n{"id":"evt_1","type":"payment_intent.succeeded","data":{...}}' },
    { from: 2, to: 2, label: 'verify HMAC + timestamp', note: 'Recompute HMAC-SHA256(secret, timestamp + body) and compare in constant time; reject old timestamps to stop replay attacks.' },
    { from: 2, to: 1, label: '200 quickly', dashed: true, note: 'Acknowledge fast and process asynchronously (queue). Providers retry with backoff on non-2xx, so handlers must be idempotent (dedupe on event id).' }
  ] };

  S.oauth = { title: 'OAuth 2.1 Authorization Code + PKCE (also what MCP uses)', actors: ['User', 'Client app', 'Authorization Server', 'Resource Server (API)'], steps: [
    { from: 1, to: 1, label: 'make code_verifier + challenge', note: 'PKCE: random code_verifier; code_challenge = BASE64URL(SHA256(verifier)). Protects public clients (SPAs, CLIs, desktop apps) that cannot keep a secret.' },
    { from: 1, to: 2, label: 'redirect /authorize', payload: 'GET /authorize?response_type=code&client_id=abc\n  &redirect_uri=https://app/cb&scope=files.read\n  &state=xyz&code_challenge=E9Mel...&code_challenge_method=S256\n  &resource=https://api.example.com' },
    { from: 0, to: 2, label: 'login + consent', note: 'The user authenticates at the authorization server: the client never sees the password.' },
    { from: 2, to: 1, label: 'redirect ?code=…&state=xyz', dashed: true, note: 'Client checks state matches (CSRF protection).' },
    { from: 1, to: 2, label: 'POST /token (code + verifier)', payload: 'grant_type=authorization_code&code=SplxlOB...\n&redirect_uri=https://app/cb&client_id=abc\n&code_verifier=dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk' },
    { from: 2, to: 1, label: 'access_token + refresh_token', dashed: true, payload: { access_token: 'eyJ…', token_type: 'Bearer', expires_in: 3600, refresh_token: 'def…', scope: 'files.read' } },
    { from: 1, to: 3, label: 'GET /files  Authorization: Bearer …', note: 'The API validates the token (signature, audience/resource, expiry, scopes).' },
    { from: 3, to: 1, label: '200 data', dashed: true }
  ] };

  S.kafka = { title: 'Event-driven architecture: publish/subscribe with Kafka', actors: ['Order svc (producer)', 'Kafka topic "orders"', 'Email svc', 'Analytics svc'], steps: [
    { from: 0, to: 1, label: 'produce OrderPlaced (key=customerId)', note: 'The producer does not know who consumes. Events with the same key land in the same partition → ordered per customer.', payload: { type: 'OrderPlaced', orderId: 43, customerId: 7, total: 99.5, ts: '2026-12-09T09:00:00Z' } },
    { from: 1, to: 2, label: 'consumer group A polls', dashed: true, note: 'Each consumer group gets every event; within a group, partitions are split among instances for horizontal scaling.' },
    { from: 1, to: 3, label: 'consumer group B polls', dashed: true },
    { from: 2, to: 1, label: 'commit offset', note: 'At-least-once delivery: commit after processing; consumers must be idempotent. Exactly-once needs transactions.' },
    { from: 3, to: 3, label: 'replay from offset 0', note: 'The log is durable and replayable: a new service can rebuild state from history (event sourcing).' }
  ] };

  /* ---------------- MCP ---------------- */
  S.mcpClassic = { title: 'MCP (2025-06-18 / 2025-11-25): stateful session lifecycle over Streamable HTTP', actors: ['Host app + LLM', 'MCP Client', 'MCP Server'],
    intro: 'Classic MCP: a stateful JSON-RPC 2.0 session that starts with an initialize handshake. Still widely deployed; the 2026-07-28 revision replaces it (see the next diagram).', steps: [
    { from: 1, to: 2, label: 'initialize', note: 'Client proposes a protocol version and declares its capabilities.', payload: { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: { sampling: {}, elicitation: {}, roots: { listChanged: true } }, clientInfo: { name: 'my-host', version: '1.0.0' } } } },
    { from: 2, to: 1, label: 'InitializeResult (+ Mcp-Session-Id)', dashed: true, note: 'Server picks the version and advertises its capabilities. Over HTTP it may return an Mcp-Session-Id header the client must echo.', payload: { jsonrpc: '2.0', id: 1, result: { protocolVersion: '2025-11-25', capabilities: { tools: { listChanged: true }, resources: { subscribe: true }, prompts: {} }, serverInfo: { name: 'github-mcp', version: '2.3.0' } } } },
    { from: 1, to: 2, label: 'notifications/initialized', note: 'A notification (no id → no response). Session is now operational.', payload: { jsonrpc: '2.0', method: 'notifications/initialized' } },
    { from: 1, to: 2, label: 'tools/list', payload: { jsonrpc: '2.0', id: 2, method: 'tools/list' } },
    { from: 2, to: 1, label: 'tools[] with JSON Schemas', dashed: true, payload: { jsonrpc: '2.0', id: 2, result: { tools: [{ name: 'search_issues', description: 'Search GitHub issues by query', inputSchema: { type: 'object', properties: { query: { type: 'string' }, state: { enum: ['open', 'closed'] } }, required: ['query'] }, annotations: { readOnlyHint: true } }] } } },
    { from: 1, to: 0, label: 'expose tools to model', note: 'The host converts MCP tools into the LLM provider\'s function-calling format.' },
    { from: 0, to: 1, label: 'model wants search_issues', note: 'The LLM emits a tool call; the host may ask the user to approve it.' },
    { from: 1, to: 2, label: 'tools/call', payload: { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'search_issues', arguments: { query: 'memory leak', state: 'open' } } } },
    { from: 2, to: 1, label: 'notifications/progress', dashed: true, note: 'Optional progress updates streamed via SSE on the same POST response.' },
    { from: 2, to: 1, label: 'CallToolResult', dashed: true, payload: { jsonrpc: '2.0', id: 3, result: { content: [{ type: 'text', text: '3 open issues: #812 Leak in cache…' }], structuredContent: { count: 3, ids: [812, 790, 744] }, isError: false } } },
    { from: 1, to: 0, label: 'tool result → model', note: 'The result is appended to the conversation and the model continues.' },
    { from: 2, to: 1, label: 'notifications/tools/list_changed', dashed: true, note: 'Server can tell the client its tool list changed; client re-lists.' }
  ] };

  S.mcpStateless = { title: 'MCP 2026-07-28: stateless requests, server/discover, multi round-trip (simplified)', actors: ['Host app + LLM', 'MCP Client', 'MCP Server (any replica)'],
    intro: 'The 2026-07-28 revision removes the initialize handshake and protocol sessions. Every request is self-describing via _meta, so any server replica behind a load balancer can answer it.', steps: [
    { from: 1, to: 2, label: 'server/discover (optional)', note: 'Servers MUST implement it; clients MAY call it first to pick a protocol version, or use it to probe older stdio servers.', payload: { jsonrpc: '2.0', id: 1, method: 'server/discover' } },
    { from: 2, to: 1, label: 'versions, capabilities, serverInfo, ttlMs', dashed: true, note: 'Discovery and list results are cacheable: ttlMs is a freshness hint and cacheScope says whether shared intermediaries may cache.', payload: '{ "jsonrpc":"2.0", "id":1, "result":{\n  "resultType":"complete",\n  "supportedVersions":["2026-07-28","2025-11-25"],   // illustrative field names\n  "capabilities":{ "tools":{}, "resources":{}, "extensions":{} },\n  "serverInfo":{"name":"github-mcp","version":"3.0.0"},\n  "ttlMs":300000, "cacheScope":"public" } }' },
    { from: 1, to: 2, label: 'tools/list (+ _meta)', note: 'Over HTTP the request also carries Mcp-Method / Mcp-Name headers so gateways can route without parsing the body.', payload: '{ "jsonrpc":"2.0", "id":2, "method":"tools/list",\n  "params":{ "_meta":{\n    "io.modelcontextprotocol/protocolVersion":"2026-07-28",\n    "io.modelcontextprotocol/clientCapabilities":{ ... },\n    "io.modelcontextprotocol/clientInfo":{"name":"my-host","version":"2.0"}\n  } } }' },
    { from: 2, to: 1, label: 'tools (deterministic order)', dashed: true, note: 'Servers SHOULD return tools in a deterministic order; this keeps the LLM prompt prefix stable and improves prompt-cache hit rates.', payload: '{ "result":{ "resultType":"complete", "tools":[ ... ],\n  "ttlMs":60000, "cacheScope":"public" } }' },
    { from: 0, to: 1, label: 'model calls create_issue', note: 'Tool call comes from the model.' },
    { from: 1, to: 2, label: 'tools/call create_issue', payload: '{ "id":3, "method":"tools/call",\n  "params":{ "name":"create_issue",\n    "arguments":{"title":"Fix leak"},\n    "_meta":{ "io.modelcontextprotocol/protocolVersion":"2026-07-28", ... } } }' },
    { from: 2, to: 1, label: 'resultType: input_required', dashed: true, note: 'Multi Round-Trip Request (MRTR): instead of the server sending its own elicitation request, it returns an interim result describing the input it needs.', payload: '{ "id":3, "result":{\n  "resultType":"input_required",\n  "inputRequests":{ "repo": { /* elicitation-style form: which repository? */ } },\n  "requestState":"opaque-server-token" } }' },
    { from: 1, to: 0, label: 'ask user which repo', note: 'The client gathers the answer from the user (form or URL flow).' },
    { from: 1, to: 2, label: 'retry tools/call + inputResponses', note: 'The client re-sends the original request with the answers. No session needed, requestState carries any server context.', payload: '{ "id":4, "method":"tools/call",\n  "params":{ "name":"create_issue", "arguments":{"title":"Fix leak"},\n    "inputResponses":{ "repo":{"action":"accept","content":{"repo":"acme/api"}} },\n    "requestState":"opaque-server-token", "_meta":{ ... } } }' },
    { from: 2, to: 1, label: 'resultType: complete', dashed: true, payload: { result: { resultType: 'complete', content: [{ type: 'text', text: 'Created acme/api#913' }], isError: false } } },
    { from: 1, to: 2, label: 'subscriptions/listen (opt-in)', note: 'Change notifications (toolsListChanged, resourceSubscriptions…) now flow on one long-lived POST response stream the client opts into, replacing the old GET stream and resources/subscribe.' }
  ] };

  S.mcpSampling = { title: 'MCP sampling (classic): the server borrows the client\'s LLM', actors: ['User', 'Host + LLM', 'MCP Client', 'MCP Server'],
    intro: 'Sampling lets a server request an LLM completion through the client, so the server needs no API key of its own. Deprecated in 2026-07-28 (servers should call LLM provider APIs directly), but still common in deployed clients.', steps: [
    { from: 2, to: 3, label: 'tools/call summarize_repo', payload: { method: 'tools/call', params: { name: 'summarize_repo', arguments: { repo: 'acme/api' } } } },
    { from: 3, to: 2, label: 'sampling/createMessage', dashed: true, note: 'Server-initiated request. modelPreferences are hints, not commands: the client chooses the model.', payload: { method: 'sampling/createMessage', params: { messages: [{ role: 'user', content: { type: 'text', text: 'Summarise this README: …' } }], modelPreferences: { hints: [{ name: 'claude' }], intelligencePriority: 0.7, speedPriority: 0.3 }, maxTokens: 400 } } },
    { from: 2, to: 0, label: 'human-in-the-loop review', note: 'The client SHOULD let the user see/edit/deny the prompt and the completion.' },
    { from: 2, to: 1, label: 'run completion', note: 'Host runs the LLM with its own credentials.' },
    { from: 2, to: 3, label: 'CreateMessageResult', payload: { role: 'assistant', content: { type: 'text', text: 'The repo is a FastAPI service…' }, model: 'claude-…', stopReason: 'endTurn' } },
    { from: 3, to: 2, label: 'tool result (summary)', dashed: true }
  ] };

  /* ---------------- RAG & agents ---------------- */
  S.naiveRag = { title: 'Naive RAG: index once, retrieve-then-generate per query', actors: ['User', 'App', 'Embedding model', 'Vector DB', 'LLM'], steps: [
    { from: 1, to: 1, label: 'OFFLINE: load → chunk docs', note: 'Indexing phase: parse documents (PDF, HTML…), split into chunks of e.g. 300 to 800 tokens with overlap.' },
    { from: 1, to: 2, label: 'embed chunks', payload: 'embed(["Our devices carry a 24-month warranty…", ...]) → [[0.01, -0.2, …], …]' },
    { from: 1, to: 3, label: 'upsert vectors + metadata', payload: { id: 'doc12#c3', vector: '[768 floats]', metadata: { source: 'warranty.pdf', page: 4 }, text: 'Our devices carry…' } },
    { from: 0, to: 1, label: '"How long is the warranty?"', note: 'ONLINE phase starts.' },
    { from: 1, to: 2, label: 'embed query' },
    { from: 1, to: 3, label: 'top-k similarity search (k=4)', payload: 'ORDER BY embedding <=> :q LIMIT 4   -- cosine distance' },
    { from: 3, to: 1, label: '4 chunks + scores', dashed: true },
    { from: 1, to: 4, label: 'prompt = instructions + chunks + question', payload: 'Answer using ONLY the context. Cite sources. If unsure, say so.\n\n<context>\n[1] warranty.pdf p4: Our devices carry a 24-month warranty…\n[2] …\n</context>\n\nQuestion: How long is the warranty?' },
    { from: 4, to: 0, label: '"24 months [1]"', dashed: true, note: 'Weak points: one-shot retrieval, no check that chunks are relevant, query/document vocabulary mismatch.' }
  ] };

  S.crag = { title: 'Corrective RAG (CRAG): grade retrieval, fix it before generating', actors: ['User', 'Retriever', 'Evaluator / grader', 'Web search', 'LLM'], steps: [
    { from: 0, to: 1, label: 'question', note: 'Retrieve as usual.' },
    { from: 1, to: 2, label: 'top-k documents', note: 'A lightweight evaluator scores each document\'s relevance to the question.' },
    { from: 2, to: 2, label: 'confidence → Correct / Ambiguous / Incorrect', note: 'Correct: refine the docs (decompose into strips, filter irrelevant strips). Incorrect: discard and go to web search. Ambiguous: do both.' },
    { from: 2, to: 4, label: 'rewrite query for web', note: 'The question is rewritten into a search-engine-friendly query.' },
    { from: 2, to: 3, label: 'web search (Incorrect/Ambiguous)', payload: 'search("product X warranty duration 2026 official")' },
    { from: 3, to: 2, label: 'fresh results', dashed: true },
    { from: 2, to: 2, label: 'decompose-then-recompose', note: 'Keep only knowledge strips that pass the relevance filter.' },
    { from: 2, to: 4, label: 'refined knowledge + question' },
    { from: 4, to: 0, label: 'grounded answer', dashed: true }
  ] };

  S.selfRag = { title: 'Self-RAG: the model decides when to retrieve and critiques itself with reflection tokens', actors: ['User', 'LM (generator + critic)', 'Retriever'], steps: [
    { from: 0, to: 1, label: 'question' },
    { from: 1, to: 1, label: '[Retrieve] = yes / no?', note: 'A trained reflection token decides whether retrieval is needed at all (chit-chat or reasoning may not need it).' },
    { from: 1, to: 2, label: 'retrieve passages' },
    { from: 2, to: 1, label: 'passages d1…dk', dashed: true },
    { from: 1, to: 1, label: '[IsRel] per passage', note: 'Is this passage relevant? Irrelevant ones are dropped.' },
    { from: 1, to: 1, label: 'generate segment per passage (parallel)' },
    { from: 1, to: 1, label: '[IsSup] fully / partially / no', note: 'Is the generated segment supported by its passage? (faithfulness)' },
    { from: 1, to: 1, label: '[IsUse] 1 to 5', note: 'How useful is the segment for the question?' },
    { from: 1, to: 1, label: 'beam-select best segment', note: 'Segments are ranked by a weighted sum of critique token probabilities; weights can be tuned at inference to favour precision or fluency.' },
    { from: 1, to: 0, label: 'answer', dashed: true }
  ] };

  S.adaptiveRag = { title: 'Adaptive RAG: route by query complexity', actors: ['User', 'Router / classifier', 'LLM only', 'Single-step RAG', 'Multi-step / agentic RAG'], steps: [
    { from: 0, to: 1, label: 'query', note: 'A small classifier (or an LLM prompt) predicts the query complexity.' },
    { from: 1, to: 2, label: 'A: simple / parametric', note: '"What is the capital of France?" → answer directly, no retrieval cost.' },
    { from: 1, to: 3, label: 'B: needs one lookup', note: '"What does our refund policy say about opened items?" → standard retrieve-and-generate.' },
    { from: 1, to: 4, label: 'C: multi-hop', note: '"Which of our suppliers in Germany had late deliveries last quarter and what did their contracts say?" → iterative retrieve-reason loops.' },
    { from: 4, to: 4, label: 'retrieve → reason → retrieve…' },
    { from: 4, to: 0, label: 'answer', dashed: true, note: 'Saves latency and money on easy questions while still handling hard ones.' }
  ] };

  S.agenticRag = { title: 'Agentic RAG: an agent plans, picks tools and retrieves iteratively', actors: ['User', 'Agent (LLM)', 'Vector search', 'SQL tool', 'Web / API'], steps: [
    { from: 0, to: 1, label: '"Compare Q3 churn with the support docs\' known issues"' },
    { from: 1, to: 1, label: 'plan: sub-questions', note: 'Decompose: (1) Q3 churn numbers (structured → SQL) (2) known issues (unstructured → vector) (3) relate them.' },
    { from: 1, to: 3, label: 'text-to-SQL', payload: "SELECT month, churn_rate FROM kpis WHERE quarter='2026Q3';" },
    { from: 3, to: 1, label: 'rows', dashed: true },
    { from: 1, to: 2, label: 'search "known issues Q3"', payload: 'hybrid_search(query="known issues released July-September", k=8, filter={"type":"release-notes"})' },
    { from: 2, to: 1, label: 'chunks', dashed: true },
    { from: 1, to: 1, label: 'reflect: enough evidence?', note: 'Not yet, need ticket counts per issue.' },
    { from: 1, to: 4, label: 'call ticketing API' },
    { from: 4, to: 1, label: 'counts', dashed: true },
    { from: 1, to: 0, label: 'synthesised, cited answer', dashed: true, note: 'Power comes with cost: more LLM calls, latency, and failure modes (loops, wrong tool). Add step limits and tracing.' }
  ] };

  S.react = { title: 'ReAct agent loop: Thought → Action → Observation', actors: ['User', 'LLM', 'Tool runtime'], steps: [
    { from: 0, to: 1, label: 'task', payload: 'What is the population density of the capital of the country that won the 2022 World Cup?' },
    { from: 1, to: 1, label: 'Thought', payload: 'I need the 2022 winner first.' },
    { from: 1, to: 2, label: 'Action: search("2022 World Cup winner")' },
    { from: 2, to: 1, label: 'Observation: Argentina', dashed: true },
    { from: 1, to: 1, label: 'Thought', payload: 'Capital is Buenos Aires. Need population and area.' },
    { from: 1, to: 2, label: 'Action: search("Buenos Aires population area")' },
    { from: 2, to: 1, label: 'Observation: 3.1M, 203 km²', dashed: true },
    { from: 1, to: 2, label: 'Action: calculator(3120612/203)', note: 'Using a tool for arithmetic avoids hallucinated math.' },
    { from: 2, to: 1, label: 'Observation: 15372', dashed: true },
    { from: 1, to: 0, label: 'Final answer ≈ 15,400 /km²', dashed: true, note: 'Stop condition: the model emits a final answer instead of an action (or a max-steps guard trips).' }
  ] };

  S.functionCalling = { title: 'LLM function / tool calling: the model proposes, your code executes', actors: ['Your app', 'LLM API', 'Your function'], steps: [
    { from: 0, to: 1, label: 'messages + tools[] (JSON Schema)', payload: { tools: [{ name: 'get_weather', description: 'Current weather for a city', input_schema: { type: 'object', properties: { city: { type: 'string' }, unit: { enum: ['c', 'f'] } }, required: ['city'] } }], messages: [{ role: 'user', content: 'Do I need a jacket in Munich?' }] } },
    { from: 1, to: 0, label: 'stop_reason: tool_use', dashed: true, note: 'The model does not run anything; it returns a structured request.', payload: { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'toolu_01', name: 'get_weather', input: { city: 'Munich', unit: 'c' } }] } },
    { from: 0, to: 2, label: 'validate args → call', note: 'Always validate arguments and authorise the action, treat model output as untrusted input.' },
    { from: 2, to: 0, label: '{"temp": 3, "rain": true}', dashed: true },
    { from: 0, to: 1, label: 'append tool_result, call again', payload: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_01', content: '{"temp":3,"rain":true}' }] } },
    { from: 1, to: 0, label: '"Yes, 3 °C and rain."', dashed: true }
  ] };

  S.hyde = { title: 'HyDE: Hypothetical Document Embeddings', actors: ['User', 'LLM', 'Embedder', 'Vector DB'], steps: [
    { from: 0, to: 1, label: 'short question', payload: 'why does my sourdough not rise?' },
    { from: 1, to: 1, label: 'write a hypothetical answer', note: 'The answer may contain errors. That is fine: it only needs to look like a relevant document.', payload: 'Sourdough often fails to rise when the starter is under-active, the kitchen is below 22 °C, or the dough is under-proofed. Hydration and flour protein also…' },
    { from: 1, to: 2, label: 'embed the fake document', note: 'Answer-to-answer similarity is often higher than question-to-answer similarity (closes the query/document asymmetry).' },
    { from: 2, to: 3, label: 'search with that vector' },
    { from: 3, to: 1, label: 'real documents', dashed: true, note: 'Generate the final answer from the real documents only. Costs one extra LLM call per query.' }
  ] };

  S.graphRag = { title: 'GraphRAG: build a knowledge graph + community summaries, then query', actors: ['Corpus', 'LLM extractor', 'Knowledge graph', 'Community summaries', 'Query engine'], steps: [
    { from: 0, to: 1, label: 'chunks', note: 'Indexing is LLM-heavy (and expensive): every chunk is read by an LLM.' },
    { from: 1, to: 2, label: 'entities + relations + claims', payload: '(Infineon)-[SUPPLIES]->(AURIX MCU)\n(AURIX MCU)-[USED_IN]->(Humanoid robot actuator)\n(Infineon)-[HEADQUARTERED_IN]->(Neubiberg)' },
    { from: 2, to: 2, label: 'Leiden community detection', note: 'Hierarchical clustering of the graph into communities (topics) at several levels.' },
    { from: 2, to: 3, label: 'LLM summarises each community' },
    { from: 4, to: 3, label: 'GLOBAL search: map-reduce', note: '"What are the main themes in this corpus?", impossible for top-k chunk RAG; answered by mapping over community summaries and reducing.' },
    { from: 4, to: 2, label: 'LOCAL search: entity neighbourhood', note: '"What does X supply and to whom?"; start from matched entities, walk relations, pull linked chunks.' },
    { from: 4, to: 4, label: 'DRIFT / hybrid', note: 'Combines local and global: start from community context then drill into entities.' }
  ] };

  S.pageIndex = { title: 'Vectorless RAG: LLM reasoning over a document tree (PageIndex-style)', actors: ['User', 'LLM navigator', 'Document tree (ToC)', 'Page store'], steps: [
    { from: 2, to: 2, label: 'OFFLINE: build hierarchical index', note: 'No embeddings, no chunking. The document is turned into a table-of-contents tree: sections → subsections, each node with a title, summary and page range.', payload: '{ "title":"Annual Report 2025", "nodes":[\n  { "id":"3", "title":"Financial Statements", "pages":"40-88",\n    "nodes":[ {"id":"3.2","title":"Consolidated balance sheet","pages":"44-47"},\n              {"id":"3.5","title":"Notes: Debt and leases","pages":"71-76"} ] },\n  { "id":"5", "title":"Risk Report", "pages":"89-120" } ] }' },
    { from: 0, to: 1, label: '"What drove the change in long-term debt?"' },
    { from: 1, to: 2, label: 'read top-level ToC', note: 'The LLM sees node titles + summaries, like a human skimming the contents page.' },
    { from: 1, to: 1, label: 'reason: likely in §3 Notes', payload: 'Thought: Debt details live in the notes to the financial statements → open node 3, then 3.5.' },
    { from: 1, to: 2, label: 'expand node 3 → 3.5' },
    { from: 1, to: 3, label: 'fetch pages 71-76' },
    { from: 3, to: 1, label: 'page text', dashed: true },
    { from: 1, to: 1, label: 'enough? else backtrack', note: 'Tree search with backtracking; if the section does not answer, return to the ToC and try another branch (e.g. MD&A).' },
    { from: 1, to: 0, label: 'answer with page citations', dashed: true, note: 'Shines on long, well-structured professional documents (financial filings, legal, manuals). Costs more LLM calls/latency and needs good structure.' }
  ] };

  S.a2a = { title: 'Agent2Agent (A2A): agents delegating tasks to other agents', actors: ['Client agent', 'Remote agent (A2A server)'], steps: [
    { from: 0, to: 1, label: 'GET /.well-known/agent-card.json', note: 'Discovery: the Agent Card describes skills, endpoint, auth and supported modalities.' },
    { from: 1, to: 0, label: 'Agent Card', dashed: true, payload: { name: 'TravelBooker', url: 'https://agents.example.com/a2a', skills: [{ id: 'book_flight', description: 'Find and book flights' }], capabilities: { streaming: true, pushNotifications: true }, securitySchemes: { oauth2: {} } } },
    { from: 0, to: 1, label: 'message/send (JSON-RPC)', payload: { jsonrpc: '2.0', id: 1, method: 'message/send', params: { message: { role: 'user', parts: [{ kind: 'text', text: 'Book MUC→KWI on 20 Dec, economy' }] } } } },
    { from: 1, to: 0, label: 'Task {state: working}', dashed: true, note: 'Long-running work is modelled as a Task with a lifecycle: submitted → working → input-required → completed/failed.' },
    { from: 1, to: 0, label: 'input-required: seat preference?', dashed: true },
    { from: 0, to: 1, label: 'message/send (same taskId)' },
    { from: 1, to: 0, label: 'completed + Artifact (ticket.pdf)', dashed: true, note: 'MCP connects an agent to tools/data; A2A connects agents to other opaque agents. They are complementary.' }
  ] };
})();
