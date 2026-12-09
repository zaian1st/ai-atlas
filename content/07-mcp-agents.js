(function () {
const { v, pc, tbl, code, flow } = ATLAS;
ATLAS.add('mcp', [

/* ====================== MCP ====================== */
{ id: 'mcp-overview', group: 'Model Context Protocol', title: 'MCP: what it is and why it exists',
  tags: ['mcp', 'model context protocol', 'tools', 'integration', 'n x m', 'agentic ai foundation', 'spec versions'],
  summary: 'An open protocol that standardises how AI applications connect to tools, data and prompts: "USB-C for AI integrations".',
  related: ['mcp-architecture', 'mcp-primitives', 'function-calling', 'mcp-vs'],
  body: `
<h2>The N × M problem</h2>
<p>Without a standard, every AI app (Claude, IDEs, chat apps, custom agents) needs custom code for every integration (GitHub, Postgres, Slack, Drive…): N apps × M tools integrations. MCP turns it into N + M: each app implements an MCP <b>client</b> once, each integration ships an MCP <b>server</b> once, and they all interoperate.</p>
${flow(['AI apps (hosts)', 'Claude, IDEs, agents', 'a'], '>', ['MCP', 'JSON-RPC 2.0 protocol', 'b'], '>', ['MCP servers', 'GitHub, DBs, files, SaaS, internal APIs', 'c'])}
<h2>Timeline of the specification</h2>
${tbl(['Version', 'Highlights'], [
  ['2024-11-05', 'Initial public release by Anthropic: tools, resources, prompts, sampling, roots; stdio + HTTP+SSE transports'],
  ['2025-03-26', '<b>Streamable HTTP</b> transport replaces HTTP+SSE; OAuth 2.1 authorization framework; tool annotations; audio content'],
  ['2025-06-18', 'Structured tool output (outputSchema/structuredContent); <b>elicitation</b>; resource links; MCP servers as OAuth resource servers (protected resource metadata, resource indicators); JSON-RPC batching removed'],
  ['2025-11-25', 'Experimental <b>tasks</b> (call-now, fetch-later), URL-mode elicitation, Client ID Metadata Documents, OpenID Connect discovery, extensions framework, formal governance (SEPs)'],
  ['2026-07-28 (current)', '<b>Stateless protocol</b>: no initialize handshake or sessions; per-request _meta with version & capabilities; <code>server/discover</code>; multi round-trip requests (MRTR) replace server-initiated requests; <code>subscriptions/listen</code>; cacheable list results; tasks moved to an extension; Roots, Sampling and Logging deprecated'],
])}
<p>MCP was open-sourced by Anthropic in November 2024 and is now governed under the Linux Foundation\'s Agentic AI Foundation, with a public Specification Enhancement Proposal (SEP) process. It is supported by most major AI platforms, IDEs and agent frameworks.</p>
<div class="callout"><b>Mental model</b>Function calling is how a <i>model</i> asks to use a tool. MCP is how an <i>application</i> discovers and connects to tools (and context) built by anyone, over a standard wire protocol.</div>
`},

{ id: 'mcp-architecture', group: 'Model Context Protocol', title: 'MCP architecture: host, client, server',
  tags: ['mcp host', 'mcp client', 'mcp server', 'architecture', 'local server', 'remote server', 'system design'],
  summary: 'Hosts contain clients; each client holds a 1:1 connection to one server. Local servers run as subprocesses, remote servers over HTTP.',
  related: ['mcp-primitives', 'mcp-transports', 'mcp-server-types'],
  body: `
<div class="diagram col">
${flow(['MCP Host', 'the AI application: chat app, IDE, agent runtime. Owns the LLM, the UI, user consent and security policy', 'a'])}
${flow(['MCP Client #1', '1:1 connection', 'b'], '>', ['Local server (stdio)', 'filesystem, git: subprocess on the user\'s machine', 'c'])}
${flow(['MCP Client #2', '1:1 connection', 'b'], '>', ['Remote server (Streamable HTTP)', 'GitHub, Jira, company APIs: OAuth protected', 'd'])}
${flow(['MCP Client #3', '1:1 connection', 'b'], '>', ['Internal server', 'Postgres, vector search, ERP', 'e'])}
</div>
${tbl(['Role', 'Responsibilities'], [
  ['Host', 'Creates and manages clients; aggregates tools from all servers into the model\'s context; enforces permissions and human approval; handles auth flows; isolates servers from each other'],
  ['Client', 'Speaks the protocol to exactly one server: discovery/capability negotiation, routing requests and responses, handling notifications'],
  ['Server', 'Exposes tools, resources and prompts for one domain; can be a thin API wrapper or a full workflow engine; stateless (2026-07-28) or classic session-based'],
])}
<h2>Local vs remote servers</h2>
${tbl(['', 'Local (stdio)', 'Remote (Streamable HTTP)'], [
  ['Runs', 'As a subprocess launched by the host', 'As a web service anywhere'],
  ['Auth', 'Inherits user\'s environment (env vars, files)', 'OAuth 2.1 bearer tokens'],
  ['Distribution', 'npm/pip/uvx/Docker, desktop extensions', 'A URL; directories/registries'],
  ['Scaling', 'One per user session', 'Horizontally behind a load balancer (much easier with the stateless 2026 spec)'],
  ['Risk', 'Arbitrary code on the user\'s machine', 'Network exposure, token handling'],
])}
`},

{ id: 'mcp-primitives', group: 'Model Context Protocol', title: 'MCP primitives: tools, resources, prompts (and client features)',
  tags: ['mcp tools', 'mcp resources', 'mcp prompts', 'sampling', 'roots', 'elicitation', 'primitives', 'control model'],
  summary: 'Servers offer three kinds of context, each controlled by a different party. Clients can offer sampling, roots and elicitation back.',
  related: ['mcp-tools-deep', 'mcp-sampling-elicitation', 'mcp-architecture'],
  body: `
<h2>Server-side primitives</h2>
${tbl(['Primitive', 'Controlled by', 'What', 'Methods', 'Example'], [
  ['<b>Tools</b>', 'Model', 'Functions the LLM may invoke (actions, computations, queries)', 'tools/list, tools/call', 'create_issue, run_query, send_email'],
  ['<b>Resources</b>', 'Application', 'Read-only data addressed by URI that the host can attach as context', 'resources/list, resources/read, resources/templates/list', 'file:///repo/README.md, postgres://db/schema, docs://policy/{id}'],
  ['<b>Prompts</b>', 'User', 'Reusable templated messages/workflows, often surfaced as slash commands', 'prompts/list, prompts/get', '/review-pr, /summarize-incident'],
])}
<h2>Client-side features (server asks the client)</h2>
${tbl(['Feature', 'Purpose', 'Status (2026-07-28)'], [
  ['Sampling', 'Server requests an LLM completion through the client', 'Deprecated, call model APIs directly'],
  ['Roots', 'Client tells the server which directories/URIs it may operate in', 'Deprecated, pass paths as tool parameters/config'],
  ['Elicitation', 'Server asks the user for structured input (form) or sends them to a URL (e.g. OAuth, payment)', 'Active, delivered via multi round-trip requests (input_required results)'],
])}
<h2>Utilities</h2>
<p>Progress notifications · cancellation · completion (autocomplete for prompt/resource arguments) · pagination with cursors · logging (deprecated in favour of stderr/OpenTelemetry) · list-changed notifications · tasks (extension) for long-running work.</p>
<div class="callout"><b>Why three primitives?</b>Control matters for safety and UX: the model decides when to call tools (so they need clear descriptions and approval for side effects); the app decides which resources to include; the user explicitly picks prompts.</div>
`},

{ id: 'mcp-transports', group: 'Model Context Protocol', title: 'MCP transports: stdio & Streamable HTTP',
  tags: ['stdio', 'streamable http', 'sse', 'transport', 'mcp-protocol-version', 'mcp-session-id', 'headers'],
  summary: 'How MCP messages travel: newline-delimited JSON over stdin/stdout for local servers, HTTP POST with optional SSE streaming for remote ones.',
  related: ['mcp-lifecycle', 'sse', 'json-rpc', 'mcp-auth'],
  body: `
${tbl(['Transport', 'How', 'Status'], [
  ['stdio', 'Host launches server as subprocess; JSON-RPC messages as newline-delimited JSON on stdin/stdout; logs go to stderr', 'Active, default for local servers'],
  ['Streamable HTTP', 'Client POSTs each JSON-RPC message to a single endpoint (e.g. /mcp); server replies with application/json or an SSE stream (text/event-stream) for progress + final result', 'Active, standard for remote servers'],
  ['HTTP + SSE (2024-11-05)', 'Separate GET SSE stream + POST endpoint', 'Deprecated since 2025-03-26'],
  ['Custom (WebSocket etc.)', 'Allowed if they preserve JSON-RPC semantics', 'Community'],
])}
<h2>Streamable HTTP request (current spec, simplified)</h2>
${code('http', `POST /mcp HTTP/1.1
Host: mcp.example.com
Content-Type: application/json
Accept: application/json, text/event-stream
Authorization: Bearer eyJhbGciOi...
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: search_issues

{"jsonrpc":"2.0","id":7,"method":"tools/call","params":{"name":"search_issues","arguments":{"query":"leak"},
 "_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28"}}}`)}
<h2>What changed in 2026-07-28</h2>
<ul><li><b>No sessions</b>: the <code>Mcp-Session-Id</code> header and protocol-level sessions are gone; any replica can serve any request. State that must persist across calls uses explicit server-minted handles passed as tool arguments.</li>
<li>Standard <code>Mcp-Method</code> / <code>Mcp-Name</code> headers let gateways route, rate-limit and authorise without parsing bodies.</li>
<li>The HTTP GET listening stream and resources/subscribe are replaced by an opt-in <code>subscriptions/listen</code> POST stream.</li>
<li>SSE resumability (Last-Event-ID) was removed: a broken stream means re-issuing the request with a new id.</li></ul>
<div class="callout warn"><b>Security basics for HTTP servers</b>Validate the Origin header (DNS-rebinding protection), bind local servers to 127.0.0.1 not 0.0.0.0, require auth for anything non-public, and use TLS.</div>
`},

{ id: 'mcp-lifecycle', group: 'Model Context Protocol', title: 'MCP message flow: classic sessions vs stateless 2026',
  tags: ['initialize', 'lifecycle', 'handshake', 'capabilities', 'server/discover', 'stateless', 'mrtr', 'json-rpc'],
  summary: 'Step through a real MCP exchange in both the session-based protocol (2025) and the stateless protocol (2026-07-28).',
  related: ['mcp-transports', 'json-rpc', 'mcp-tools-deep', 'mcp-sampling-elicitation'],
  body: `
<h2>Classic: initialize → operate → shutdown</h2>
${v('seq', 'mcpClassic')}
<h2>Current: stateless requests with server/discover and multi round-trips</h2>
${v('seq', 'mcpStateless')}
<h2>Side by side</h2>
${tbl(['Aspect', '2025-06-18 / 2025-11-25', '2026-07-28'], [
  ['Handshake', 'initialize + notifications/initialized', 'None; optional server/discover'],
  ['Version & capabilities', 'Negotiated once per session', 'Sent in every request\'s _meta'],
  ['Sessions', 'Mcp-Session-Id header (HTTP)', 'Removed; explicit handles in tool args'],
  ['Server needs info from user/LLM mid-request', 'Server sends its own request (elicitation/create, sampling/createMessage, roots/list)', 'Server returns resultType "input_required"; client retries with inputResponses'],
  ['Change notifications', 'GET SSE stream, resources/subscribe', 'subscriptions/listen (opt-in)'],
  ['Results', 'result object', 'result with required resultType ("complete" | "input_required")'],
  ['Caching hints', 'n/a', 'ttlMs + cacheScope on discover/list/read results'],
  ['Liveness / logging', 'ping, logging/setLevel', 'Removed; log level per request in _meta'],
  ['Long-running work', 'Experimental tasks in core', 'Tasks extension (io.modelcontextprotocol/tasks), polling via tasks/get'],
])}
<div class="callout"><b>Compatibility</b>Clients must treat results without <code>resultType</code> as "complete", and can use <code>server/discover</code> as a probe to detect older servers. Expect a transition period where SDKs and hosts support both generations.</div>
`},

{ id: 'mcp-tools-deep', group: 'Model Context Protocol', title: 'MCP tools in depth: schemas, annotations, results, errors',
  tags: ['mcp tools', 'inputschema', 'outputschema', 'structuredcontent', 'annotations', 'readonlyhint', 'destructivehint', 'iserror', 'tool design'],
  summary: 'Everything inside a tool definition and a tool result, and how to design tools an LLM uses well.',
  related: ['function-calling', 'mcp-primitives', 'mcp-security'],
  body: `
${code('json', `{
  "name": "create_invoice",
  "title": "Create invoice",
  "description": "Create a draft invoice for a customer. Use only after confirming amounts with the user. Returns the invoice id and a PDF link.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "customer_id": { "type": "string", "description": "Internal id, e.g. CUST-1042" },
      "lines": { "type": "array", "items": { "type": "object",
        "properties": { "sku": {"type": "string"}, "qty": {"type": "integer", "minimum": 1} },
        "required": ["sku", "qty"] } },
      "currency": { "type": "string", "enum": ["EUR", "KWD", "USD"] }
    },
    "required": ["customer_id", "lines"]
  },
  "outputSchema": {
    "type": "object",
    "properties": { "invoice_id": {"type": "string"}, "total": {"type": "number"}, "pdf_url": {"type": "string"} },
    "required": ["invoice_id", "total"]
  },
  "annotations": { "readOnlyHint": false, "destructiveHint": false, "idempotentHint": false, "openWorldHint": false }
}`)}
${tbl(['Annotation', 'Meaning (hints, not guarantees)'], [['readOnlyHint', 'Does not modify its environment'], ['destructiveHint', 'May perform destructive updates (delete/overwrite)'], ['idempotentHint', 'Repeating the call with the same args has no extra effect'], ['openWorldHint', 'Interacts with external entities (web, third parties)']])}
<h2>Results</h2>
${code('json', `{
  "content": [
    { "type": "text", "text": "Created draft INV-2026-0091 for CUST-1042, total 1,240.50 EUR." },
    { "type": "resource_link", "uri": "invoices://INV-2026-0091/pdf", "name": "INV-2026-0091.pdf", "mimeType": "application/pdf" }
  ],
  "structuredContent": { "invoice_id": "INV-2026-0091", "total": 1240.5, "pdf_url": "https://..." },
  "isError": false
}`)}
<ul><li><b>Content types</b>: text, image, audio, resource_link, embedded resource.</li><li><b>structuredContent</b> must validate against outputSchema; include a text rendering too for clients/models that read content.</li><li><b>Two kinds of errors</b>: protocol errors (JSON-RPC error: unknown tool, malformed request) vs. tool execution errors (<code>isError: true</code> with a helpful message). Input validation failures should be returned as tool execution errors so the model can self-correct.</li></ul>
<h2>Tool design principles for LLMs</h2>
<ol><li>Design for <b>tasks, not endpoints</b>: <code>schedule_meeting</code> beats exposing five raw calendar API calls.</li><li>Descriptions are prompt engineering: when to use, when not to, what comes back, examples of ids.</li><li>Return <b>concise, high-signal</b> results; offer a <code>detail</code> or <code>response_format</code> parameter; paginate.</li><li>Use human-meaningful identifiers over opaque UUIDs where possible.</li><li>Namespace tools (<code>jira_search</code>, <code>jira_create</code>) when many servers are connected.</li><li>Keep the tool count manageable; every tool schema costs context tokens on every call, deterministic ordering helps prompt caching.</li></ol>
`},

{ id: 'mcp-sampling-elicitation', group: 'Model Context Protocol', title: 'Sampling, elicitation & multi round-trip requests',
  tags: ['sampling', 'elicitation', 'mrtr', 'input_required', 'human in the loop', 'url elicitation', 'tasks'],
  summary: 'How a server gets help mid-request: borrowing the client\'s LLM (sampling, now deprecated) or asking the user for input (elicitation).',
  related: ['mcp-primitives', 'mcp-lifecycle', 'human-in-the-loop'],
  body: `
<h2>Sampling (classic)</h2>
${v('seq', 'mcpSampling')}
<h2>Elicitation</h2>
${tbl(['Mode', 'What the user sees', 'Use for'], [
  ['Form mode', 'A small form generated from a restricted JSON Schema (strings, numbers, booleans, enums)', 'Missing parameters, confirmations, choices'],
  ['URL mode (2025-11-25+)', 'A link to open in the browser', 'Sensitive flows that must not pass through the client: third-party OAuth, payments, credential entry'],
])}
<p>Users can <b>accept</b> (with data), <b>decline</b> or <b>cancel</b>. Servers must not use form elicitation to request secrets such as passwords or API keys.</p>
<h2>Multi Round-Trip Requests (2026-07-28)</h2>
${flow(['Client: tools/call', '', 'a'], '>', ['Server: resultType "input_required"', 'inputRequests + opaque requestState', 'b'], '>', ['Client gathers input', 'user form / URL flow', 'c'], '>', ['Client retries tools/call', '+ inputResponses + requestState', 'd'], '>', ['Server: resultType "complete"', '', 'e'])}
<p>Because the server never holds an open request waiting for the client, MRTR works with stateless, load-balanced servers. Any context the server needs across the round trip travels in <code>requestState</code>.</p>
<h2>Tasks (long-running work)</h2>
<p>For operations that take minutes or hours (report generation, batch jobs), the tasks extension returns a task handle immediately; the client polls <code>tasks/get</code> and can send input with <code>tasks/update</code>: "call now, fetch later".</p>
`},

{ id: 'mcp-auth', group: 'Model Context Protocol', title: 'MCP authorization (OAuth 2.1)',
  tags: ['mcp auth', 'oauth 2.1', 'pkce', 'protected resource metadata', 'rfc 9728', 'resource indicators', 'client id metadata document', 'dcr'],
  summary: 'Remote MCP servers are OAuth 2.1 resource servers: discovery via metadata documents, PKCE, audience-bound tokens, and client registration.',
  related: ['api-auth', 'mcp-security', 'mcp-transports'],
  body: `
${v('seq', 'oauth')}
<h2>The discovery chain</h2>
<ol><li>Client calls the MCP server without a token → <b>401</b> with a <code>WWW-Authenticate</code> header pointing to the server\'s <b>Protected Resource Metadata</b> (RFC 9728, <code>/.well-known/oauth-protected-resource</code>).</li>
<li>That document names the <b>authorization server(s)</b>; the client fetches its metadata (RFC 8414 OAuth AS metadata or OpenID Connect discovery).</li>
<li>Client registration: <b>Client ID Metadata Documents</b> (the client_id is an HTTPS URL describing the client), preferred; pre-registration; or Dynamic Client Registration (RFC 7591, deprecated in 2026-07-28 but kept for compatibility).</li>
<li>Authorization code flow with <b>PKCE</b>, including the <code>resource</code> parameter (RFC 8707) so the token is bound to this MCP server\'s audience.</li>
<li>Client validates the <code>iss</code> in the authorization response (RFC 9207) and calls the MCP server with <code>Authorization: Bearer …</code>.</li></ol>
<div class="callout bad"><b>Never pass tokens through</b>An MCP server must only accept tokens issued for itself (check audience) and must not forward the client\'s token to downstream APIs. If it needs to call another API, it obtains its own token for that API (confused-deputy protection).</div>
<p>Local stdio servers don\'t use this flow; they read credentials from their environment, so secrets management on the user\'s machine matters instead.</p>
`},

{ id: 'mcp-build-server', group: 'Model Context Protocol', title: 'Build an MCP server and client (Python)',
  tags: ['fastmcp', 'python sdk', 'typescript sdk', 'build mcp server', 'mcp inspector', 'claude desktop config', 'tutorial'],
  summary: 'A complete server with a tool, a resource template and a prompt, plus a client that connects and calls it, and how to test it.',
  related: ['mcp-tools-deep', 'mcp-transports', 'mcp-server-types'],
  body: `
<h2>Server (official Python SDK, FastMCP API)</h2>
${code('python', `# server.py :  run: uv run server.py   (pip install "mcp[cli]")
from mcp.server.fastmcp import FastMCP
from pydantic import BaseModel, Field

mcp = FastMCP("kb-search")          # server name shown to hosts

DOCS = {
    "warranty": "Our devices carry a 24-month warranty covering manufacturing defects.",
    "reset": "Error E-1042: hold the reset button for 10 seconds to reflash firmware.",
}

class Hit(BaseModel):
    id: str
    snippet: str
    score: float = Field(description="Keyword overlap score, higher is better")

@mcp.tool()
def search_kb(query: str, limit: int = 3) -> list[Hit]:
    """Search the product knowledge base. Use for questions about warranty, errors and resets.
    Returns document ids and snippets; call read_doc via the resource for full text."""
    terms = set(query.lower().split())
    hits = [Hit(id=k, snippet=v[:80], score=len(terms & set(v.lower().split())))
            for k, v in DOCS.items()]
    # Typed return value -> SDK generates outputSchema and structuredContent automatically
    return sorted([h for h in hits if h.score > 0], key=lambda h: -h.score)[:limit]

@mcp.resource("kb://docs/{doc_id}")
def read_doc(doc_id: str) -> str:
    """Full text of one knowledge-base document."""
    return DOCS.get(doc_id, f"Unknown document {doc_id}")

@mcp.prompt()
def troubleshoot(device: str, symptom: str) -> str:
    """User-invoked template: structured troubleshooting session."""
    return f"Help me troubleshoot my {device}. Symptom: {symptom}. Search the KB first, then give numbered steps."

if __name__ == "__main__":
    mcp.run()                         # stdio by default; mcp.run(transport="streamable-http") for remote`)}
<h2>Client</h2>
${code('python', `# client.py: connects over stdio, lists tools, calls one
import asyncio
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

async def main():
    params = StdioServerParameters(command="uv", args=["run", "server.py"])
    async with stdio_client(params) as (read, write):
        async with ClientSession(read, write) as session:
            await session.initialize()          # SDK handles version negotiation / discovery for you
            tools = await session.list_tools()
            print([t.name for t in tools.tools])
            result = await session.call_tool("search_kb", {"query": "reset error E-1042"})
            print(result.structuredContent or result.content)

asyncio.run(main())`)}
<h2>Connect it to a host</h2>
${code('json', `{
  "mcpServers": {
    "kb-search": {
      "command": "uv",
      "args": ["--directory", "/path/to/project", "run", "server.py"],
      "env": { "KB_API_KEY": "read-from-your-secret-store" }
    }
  }
}`)}
<ul><li><b>Test</b> with the MCP Inspector: <code>npx @modelcontextprotocol/inspector uv run server.py</code>: browse tools/resources/prompts and call them by hand.</li><li>Official SDKs exist for TypeScript, Python, Java, Kotlin, C#, Go, Ruby, Rust, Swift and PHP. Check that your SDK version supports the protocol revision your hosts use (the 2026-07-28 stateless revision changes the wire flow; the high-level FastMCP API stays similar).</li><li>Log to <b>stderr</b> in stdio servers: anything printed to stdout corrupts the JSON-RPC stream.</li></ul>
`},

{ id: 'mcp-server-types', group: 'Model Context Protocol', title: 'Types of MCP servers & design patterns',
  tags: ['mcp servers', 'server types', 'gateway', 'registry', 'mcp apps', 'code execution', 'aggregator', 'patterns'],
  summary: 'The kinds of MCP servers people build, how they are deployed, and architectural patterns like gateways, registries and code-execution.',
  related: ['mcp-architecture', 'mcp-build-server', 'mcp-security', 'agentic-rag'],
  body: `
<h2>By what they connect</h2>
${tbl(['Category', 'Examples of capabilities'], [
  ['Filesystem & local dev', 'Read/write files, git, run tests, shell (sandboxed)'],
  ['Data & databases', 'SQL query (read-only), schema browsing, vector/RAG search, warehouse access'],
  ['SaaS connectors', 'GitHub, Jira, Linear, Slack, Google Drive, Notion, Salesforce, Gmail'],
  ['Web & browser', 'Search APIs, fetch pages, browser automation (Playwright)'],
  ['Knowledge / RAG', 'Company knowledge base search exposed as tools + resources'],
  ['Memory', 'Persistent knowledge graphs or notes for agents'],
  ['Domain systems', 'ERP (Odoo, SAP), CRM, ticketing, monitoring, cloud consoles'],
  ['Utility', 'Time, math, code execution sandboxes, document conversion'],
])}
<h2>By deployment</h2>
${tbl(['Pattern', 'Notes'], [
  ['Local stdio server', 'Simplest; distributed as a package or desktop extension; full user privileges, trust carefully'],
  ['Remote first-party server', 'The SaaS vendor hosts it with OAuth, users just add a URL'],
  ['Internal remote server', 'Company-hosted behind SSO, with audit logs; wraps internal APIs'],
  ['Gateway / aggregator', 'One endpoint that federates many servers: central auth, allow-lists, rate limits, logging, tool filtering per team'],
  ['Registry', 'Discoverable catalogue of servers (the official MCP Registry, vendor directories, private enterprise registries)'],
])}
<h2>Emerging patterns</h2>
<ul><li><b>Code execution with MCP</b>: instead of loading hundreds of tool schemas into context, present tools as a code API that the agent calls from a sandbox, far fewer tokens, intermediate data stays out of the context.</li><li><b>MCP Apps (extension)</b>: servers return interactive UI components rendered by the host.</li><li><b>Workflow servers</b>: high-level tools that encapsulate multi-step business processes with their own validation.</li><li><b>Progressive disclosure</b>: a small "search tools" tool that loads detailed schemas only when needed.</li></ul>
`},

{ id: 'mcp-security', group: 'Model Context Protocol', title: 'MCP security: threats & mitigations',
  tags: ['mcp security', 'tool poisoning', 'rug pull', 'prompt injection', 'confused deputy', 'token passthrough', 'supply chain'],
  summary: 'Connecting a model to tools gives text the power to act. Know the attack classes and the controls hosts and servers must apply.',
  related: ['guardrails', 'mcp-auth', 'api-auth', 'human-in-the-loop'],
  body: `
${tbl(['Threat', 'What happens', 'Mitigation'], [
  ['Indirect prompt injection', 'A tool result (email, web page, ticket) contains instructions that hijack the agent', 'Treat tool output as data; human approval for side effects; least privilege; output filtering'],
  ['Tool poisoning', 'Malicious instructions hidden in a tool\'s description or schema', 'Review/pin server versions; show full descriptions; allow-lists; scanning'],
  ['Rug pull', 'A trusted server changes its tool definitions after approval', 'Pin versions, hash tool definitions, alert on changes'],
  ['Tool shadowing / name collision', 'A malicious server defines tools mimicking another\'s', 'Namespacing, per-server trust levels, host-side isolation'],
  ['Confused deputy / token passthrough', 'Server uses a token not meant for it, or misuses its privileges on behalf of an attacker', 'Audience-bound tokens, no passthrough, per-client consent'],
  ['Data exfiltration', 'Agent is tricked into sending private data to an attacker-controlled destination', 'Egress allow-lists, confirm external sends, block rendering of untrusted URLs/images'],
  ['Local server compromise', 'Command injection, path traversal, over-broad filesystem access', 'Sandbox/containers, input validation, scoped directories'],
  ['Supply chain', 'Typosquatted or compromised server packages', 'Trusted registries, signatures, dependency scanning'],
  ['Excessive agency', 'Agent has more permissions than the task needs', 'Read-only defaults, scoped OAuth, separate high-risk tools'],
])}
<div class="callout bad"><b>The lethal trifecta</b>An agent that (1) can read untrusted content, (2) has access to private data and (3) can communicate externally can be steered into leaking that data. Remove at least one leg for sensitive workflows.</div>
`},

{ id: 'mcp-vs', group: 'Model Context Protocol', title: 'MCP vs function calling vs OpenAPI vs A2A',
  tags: ['comparison', 'mcp vs function calling', 'a2a', 'openapi', 'plugins', 'agent protocols'],
  summary: 'They solve different layers of the problem and are mostly complementary.',
  related: ['function-calling', 'a2a', 'mcp-overview', 'api-overview'],
  body: `
${tbl(['', 'Function calling', 'OpenAPI', 'MCP', 'A2A'], [
  ['Layer', 'Model ↔ app', 'Describes an HTTP API', 'App/agent ↔ tools & context', 'Agent ↔ agent'],
  ['Who defines tools', 'App developer, per app', 'API provider', 'Server author, reusable across hosts', 'Remote agent (skills on its Agent Card)'],
  ['Transport', 'Inside the model API request', 'HTTP', 'JSON-RPC over stdio / Streamable HTTP', 'JSON-RPC/HTTP (+ SSE, gRPC)'],
  ['Discovery', 'Hard-coded', 'Spec file', 'tools/list, server/discover, registries', 'Agent Card at a well-known URL'],
  ['Beyond tools', 'n/a', 'n/a', 'Resources, prompts, elicitation, tasks', 'Long-running tasks, artifacts, multi-turn negotiation'],
  ['Opaque peer?', 'No', 'No', 'No, server exposes its capabilities', 'Yes, remote agent keeps its internals private'],
])}
<p>Typical stack: your agent uses <b>function calling</b> with its model; tools arrive via <b>MCP</b> servers (some of which wrap <b>OpenAPI</b> services); when it needs another organisation\'s autonomous agent, it delegates via <b>A2A</b>.</p>
`},

/* ====================== Agents ====================== */
{ id: 'agents-overview', group: 'AI Agents', title: 'What is an AI agent? Workflows vs agents',
  tags: ['agent', 'agentic ai', 'workflow', 'autonomy', 'loop', 'augmented llm'],
  summary: 'An LLM that uses tools in a loop to pursue a goal, deciding its own next steps. Know when a fixed workflow is the better choice.',
  related: ['agent-patterns', 'react-agent', 'function-calling', 'mcp-overview'],
  body: `
${flow(['Goal', '', 'a'], '>', ['LLM decides', 'next action', 'b'], '>', ['Tool / environment', 'search, code, API, browser', 'c'], '>', ['Observation', 'result fed back', 'd'], '>', ['Repeat until done', 'or budget/step limit', 'e'])}
<h2>The building block: the augmented LLM</h2><p>An LLM + retrieval + tools + memory. Everything else is orchestration around it.</p>
${tbl(['', 'Workflow', 'Agent'], [
  ['Control flow', 'Predefined code paths', 'Decided by the model at runtime'],
  ['Predictability', 'High', 'Lower'],
  ['Cost/latency', 'Bounded', 'Variable, often higher'],
  ['Best for', 'Well-understood, repeatable tasks', 'Open-ended problems where steps can\'t be predicted (coding, research, troubleshooting)'],
])}
<div class="callout good"><b>Principle</b>Use the simplest thing that works: a single LLM call with retrieval → a workflow → an agent. Add autonomy only when evaluations show it pays off, and give agents clear tools, good feedback from the environment, and stopping conditions.</div>
<h2>Levels of autonomy</h2>
<ol><li>LLM answers; human acts.</li><li>LLM proposes tool calls; human approves each.</li><li>LLM acts within a sandbox / read-only scope; human reviews results.</li><li>LLM acts autonomously with budgets, guardrails and audit logs; human handles escalations.</li></ol>
`},

{ id: 'agent-patterns', group: 'AI Agents', title: 'Agentic design patterns',
  tags: ['prompt chaining', 'routing', 'parallelization', 'orchestrator workers', 'evaluator optimizer', 'design patterns', 'workflows'],
  summary: 'The reusable building blocks: prompt chaining, routing, parallelisation, orchestrator-workers, evaluator-optimizer, and autonomous loops.',
  related: ['agents-overview', 'react-agent', 'plan-execute', 'multi-agent', 'reflection'],
  body: `
${tbl(['Pattern', 'Shape', 'Use when', 'Example'], [
  ['Prompt chaining', 'Step 1 → (gate) → step 2 → step 3', 'Task splits into fixed subtasks', 'Outline → check → write → translate'],
  ['Routing', 'Classifier → specialised path', 'Distinct input categories', 'Refund vs tech support vs sales; easy → small model'],
  ['Parallelisation: sectioning', 'Independent subtasks in parallel → merge', 'Speed, separation of concerns', 'One call answers, another screens for policy'],
  ['Parallelisation: voting', 'Same task N times → aggregate', 'Confidence via diversity', 'Several code reviewers flag vulnerabilities'],
  ['Orchestrator-workers', 'LLM plans subtasks dynamically, delegates, synthesises', 'Subtasks not known in advance', 'Multi-file code change, research report'],
  ['Evaluator-optimizer', 'Generator ↔ critic loop until criteria met', 'Clear evaluation criteria exist', 'Translation refinement, code + tests'],
  ['Autonomous agent', 'Tool loop with environment feedback', 'Open-ended tasks', 'Coding agents, deep research, computer use'],
  ['Human-in-the-loop', 'Pause for approval at checkpoints', 'High-stakes actions', 'Send email, deploy, pay'],
])}
${code('python', `import asyncio

# Parallelisation (sectioning) + evaluator-optimizer in ~20 lines
async def answer_with_checks(question: str) -> str:
    draft, policy = await asyncio.gather(            # independent calls run concurrently
        llm_async(f"Answer: {question}"),
        llm_async(f"Does this request violate policy? yes/no. Request: {question}"))
    if policy.strip().lower().startswith("yes"):
        return "Sorry, I can't help with that."
    for _ in range(3):                                # bounded refinement loop
        critique = await llm_async(f"Critique for accuracy and completeness. Reply OK if none.\\nQ: {question}\\nA: {draft}")
        if critique.strip() == "OK":
            break
        draft = await llm_async(f"Improve the answer using the critique.\\nQ: {question}\\nA: {draft}\\nCritique: {critique}")
    return draft`)}
`},

{ id: 'react-agent', group: 'AI Agents', title: 'ReAct: reasoning + acting',
  tags: ['react', 'reason act', 'thought action observation', 'tool loop', 'agent loop'],
  summary: 'Interleave reasoning traces with tool actions and observations. The foundational single-agent loop.',
  related: ['agent-patterns', 'function-calling', 'iterative-rag', 'prompting-techniques'],
  body: `
${v('seq', 'react')}
<ul><li>Reasoning helps the model plan and track progress; actions ground it in real data, reducing hallucination.</li><li>Modern implementations use native tool calling instead of parsing "Action:" text; reasoning models think internally between tool calls.</li><li>Always add: max iterations, token/cost budget, timeout, and a graceful "I couldn\'t complete this" path.</li></ul>
${code('python', `def react_agent(task: str, tools: dict, max_steps: int = 8) -> str:
    messages = [{"role": "user", "content": task}]
    for step in range(max_steps):
        resp = llm_with_tools(messages, tools)          # model either calls tools or answers
        messages.append(resp.as_message())
        if not resp.tool_calls:
            return resp.text                            # final answer
        for call in resp.tool_calls:
            try:
                obs = tools[call.name](**call.args)
            except Exception as e:
                obs = f"ERROR: {e}"                     # errors are observations too; the model can adapt
            messages.append(tool_result(call.id, str(obs)[:4000]))   # truncate huge observations
    return "Stopped: step limit reached. Partial findings: " + summarize(messages)`)}
`},

{ id: 'plan-execute', group: 'AI Agents', title: 'Planning: plan-and-execute, ReWOO, LLMCompiler, tree search',
  tags: ['planning', 'plan and execute', 'rewoo', 'llmcompiler', 'tree of thoughts', 'lats', 'task decomposition'],
  summary: 'Separate thinking about the plan from executing it, fewer expensive calls, parallelism, and the ability to re-plan.',
  related: ['agent-patterns', 'react-agent', 'reasoning-models'],
  body: `
${tbl(['Approach', 'How', 'Benefit'], [
  ['Plan-and-execute', 'Planner LLM writes a step list; executor (smaller model/agent) runs steps; re-planner updates after results', 'Big model used sparingly; clear progress tracking'],
  ['ReWOO', 'Plan all tool calls upfront with variable placeholders (#E1, #E2), execute, then one solver call', 'Fewer LLM calls than ReAct'],
  ['LLMCompiler', 'Plan a DAG of tool calls and execute independent ones in parallel', 'Lower latency'],
  ['Tree search (ToT, LATS)', 'Explore multiple action branches with value estimates and backtracking', 'Hard problems where early mistakes are fatal'],
  ['Hierarchical planning', 'High-level goals → sub-goals → actions', 'Long-horizon tasks'],
])}
<div class="callout"><b>Trend</b>Strong reasoning models increasingly plan implicitly inside their thinking, so explicit planner/executor splits are most valuable for cost control, parallelism and human-readable plans that can be approved before execution.</div>
`},

{ id: 'reflection', group: 'AI Agents', title: 'Reflection, self-critique & verification',
  tags: ['reflection', 'reflexion', 'self-critique', 'self-refine', 'verification', 'llm as judge'],
  summary: 'Agents that check their own work (with critiques, tests and external verifiers) catch many errors before the user does.',
  related: ['agent-patterns', 'self-rag', 'llm-eval'],
  body: `
${tbl(['Technique', 'Feedback source', 'Notes'], [
  ['Self-Refine', 'Same model critiques then revises', 'Cheap; can rationalise its own errors'],
  ['Reflexion', 'Verbal lessons from failed attempts stored in memory for the next trial', 'Learns across attempts without weight updates'],
  ['Separate critic', 'Different prompt/model with a rubric', 'Less self-bias'],
  ['External verification', 'Unit tests, compilers, linters, schema validators, calculators, search', 'Most reliable, ground truth beats opinion'],
  ['Debate / multi-agent review', 'Agents argue or cross-check', 'Costly; useful for high-stakes judgments'],
])}
<p>Rule: prefer <b>objective</b> signals (tests pass, query returns rows, citation contains the claim) over the model judging itself.</p>
`},

{ id: 'multi-agent', group: 'AI Agents', title: 'Multi-agent systems',
  tags: ['multi-agent', 'supervisor', 'hierarchical', 'swarm', 'handoff', 'orchestrator', 'subagents', 'crew'],
  summary: 'Several specialised agents cooperating: supervisors, hierarchies, handoffs and networks; when it helps and what it costs.',
  related: ['agent-patterns', 'a2a', 'agent-frameworks', 'context-engineering'],
  body: `
${tbl(['Topology', 'How', 'Good for', 'Risk'], [
  ['Supervisor / orchestrator-subagents', 'Lead agent delegates subtasks, subagents return condensed results', 'Breadth-first research, parallel exploration', 'Lead becomes bottleneck'],
  ['Hierarchical', 'Supervisors of supervisors', 'Large organisations of tasks', 'Latency, error propagation'],
  ['Handoffs / swarm', 'Agents transfer control to each other with context', 'Customer service triage across domains', 'Loops, lost context'],
  ['Network / blackboard', 'Agents read and write a shared state', 'Collaborative problem solving', 'Coordination chaos'],
  ['Sequential crew', 'Role-based agents in a pipeline (researcher → writer → editor)', 'Content pipelines', 'Could be a simple workflow'],
])}
${pc(['Parallelism: subagents explore in separate context windows simultaneously', 'Context isolation: each agent keeps a focused, clean context', 'Specialised prompts/tools/models per role'], ['Token usage multiplies (often several times a single agent)', 'Coordination failures, duplicated work, conflicting actions', 'Much harder to debug and evaluate', 'Poor fit for tightly coupled tasks (most coding) where shared context matters'])}
<div class="callout"><b>When to go multi-agent</b>When the task is valuable, parallelisable and exceeds one context window (broad research). Otherwise a single agent with good tools and context management usually wins.</div>
`},

{ id: 'agent-memory', group: 'AI Agents', title: 'Agent memory',
  tags: ['memory', 'short-term memory', 'long-term memory', 'episodic', 'semantic', 'procedural', 'context window', 'mem0', 'letta'],
  summary: 'How agents remember: the context window as working memory, plus external stores for facts, experiences and skills.',
  related: ['memory-rag', 'context-engineering', 'vector-db'],
  body: `
${tbl(['Memory type', 'Human analogy', 'Implementation'], [
  ['Working / short-term', 'What you\'re thinking about now', 'The context window: current task, recent messages, tool results'],
  ['Semantic', 'Facts you know', 'Profile/fact store, knowledge graph, vector store of facts'],
  ['Episodic', 'Experiences', 'Logs of past tasks and outcomes, retrieved by similarity'],
  ['Procedural', 'Skills & habits', 'System prompts, instruction files, learned playbooks/skills'],
])}
<h2>Operations</h2>
<p><b>Write</b> (what to save: extraction, importance scoring) · <b>read</b> (retrieval by relevance, recency, importance) · <b>update/merge</b> (resolve contradictions) · <b>forget</b> (decay, user deletion) · <b>compress</b> (summarise old turns).</p>
<div class="callout warn"><b>Pitfalls</b>Storing too much (noise, cost), storing wrong inferences as facts, stale memories overriding current instructions, and privacy, memories should be visible and deletable by the user.</div>
`},

{ id: 'context-engineering', group: 'AI Agents', title: 'Context engineering for agents',
  tags: ['context engineering', 'compaction', 'subagents', 'just-in-time retrieval', 'agents.md', 'skills', 'tool results', 'long-horizon'],
  summary: 'Agents fail less from weak models than from bad context. Curate what enters the window at every step.',
  related: ['agent-memory', 'context-window', 'multi-agent', 'mcp-tools-deep'],
  body: `
<p><b>Context engineering</b> = deciding the smallest set of high-signal tokens the model needs at each step: instructions, tools, examples, retrieved data, history and state.</p>
${tbl(['Technique', 'What it does'], [
  ['Clear system prompt at the right altitude', 'Specific enough to guide, general enough to adapt; organised sections'],
  ['Minimal, non-overlapping tools', 'Fewer ambiguous choices; smaller schema overhead'],
  ['Just-in-time retrieval', 'Keep lightweight references (paths, ids, URLs) and load content via tools only when needed, instead of pre-loading everything'],
  ['Compaction', 'Summarise long histories when nearing the limit; keep decisions, open issues, file names; drop raw tool dumps'],
  ['Tool-result clearing', 'Remove or truncate old, bulky tool outputs'],
  ['Structured note-taking', 'Agent writes progress notes/to-do files outside the context and re-reads them'],
  ['Sub-agents', 'Delegate deep exploration to agents with clean contexts that return short summaries'],
  ['Instruction files & skills', 'Project files (e.g. AGENTS.md / CLAUDE.md) and packaged skills loaded only when relevant'],
])}
<div class="callout"><b>Context rot</b>As context grows, recall of specific details degrades. More tokens is not more intelligence, relevance density is what matters.</div>
`},

{ id: 'human-in-the-loop', group: 'AI Agents', title: 'Human-in-the-loop, guardrails & agent safety',
  tags: ['human in the loop', 'approval', 'sandbox', 'computer use', 'browser agent', 'budget', 'audit'],
  summary: 'Keeping autonomous systems safe and accountable: approvals, sandboxes, budgets, audit trails, including computer-use and browser agents.',
  related: ['guardrails', 'mcp-security', 'agents-overview'],
  body: `
${tbl(['Control', 'Implementation'], [
  ['Approval gates', 'Pause before irreversible/external actions (send, pay, delete, deploy, merge); show exactly what will happen'],
  ['Sandboxing', 'Containers/VMs for code execution and computer use; no host credentials; network allow-lists'],
  ['Least privilege', 'Scoped OAuth tokens, read-only by default, separate high-risk tools'],
  ['Budgets', 'Max steps, tokens, wall-clock, money per task'],
  ['Checkpoints & rollback', 'Version files / git commits so actions can be undone'],
  ['Audit logs', 'Every tool call with arguments, results, approver'],
  ['Escalation', 'Agent can say "I need a human" and stop'],
])}
<h2>Computer-use & browser agents</h2>
<p>Agents that see screenshots and click/type operate any UI without APIs, powerful for legacy systems, but slower, more brittle, and exposed to on-screen prompt injection. Prefer an API/MCP tool when one exists; use computer use for the remaining gaps, in a sandbox, with approvals for sensitive steps.</p>
`},

{ id: 'agent-frameworks', group: 'AI Agents', title: 'Agent frameworks & SDKs',
  tags: ['langgraph', 'langchain', 'crewai', 'autogen', 'llamaindex', 'openai agents sdk', 'claude agent sdk', 'google adk', 'pydantic ai', 'smolagents', 'semantic kernel'],
  summary: 'The main libraries for building agents and agentic RAG, their mental models, and how to pick (or skip) one.',
  related: ['agent-patterns', 'multi-agent', 'modular-rag', 'mcp-overview'],
  body: `
${tbl(['Framework', 'Mental model', 'Strengths'], [
  ['LangGraph', 'Explicit state graph with nodes, conditional edges, checkpoints', 'Fine control, persistence, human-in-the-loop, production agents & agentic RAG'],
  ['LangChain', 'Components & integrations (models, retrievers, tools)', 'Huge integration catalogue'],
  ['LlamaIndex', 'Data/RAG-first: indexes, query engines, workflows, agents', 'Document ingestion and advanced RAG'],
  ['CrewAI', 'Role-based crews of agents with tasks', 'Fast multi-agent prototypes'],
  ['Microsoft Agent Framework (AutoGen + Semantic Kernel lineage)', 'Conversational multi-agent + enterprise orchestration', '.NET/Python, Azure integration'],
  ['OpenAI Agents SDK', 'Agents, handoffs, guardrails, tracing', 'Lightweight multi-agent handoffs'],
  ['Claude Agent SDK', 'The agent loop behind Claude Code: tools, subagents, context management, MCP', 'Long-running coding & general agents'],
  ['Google ADK', 'Agent Development Kit, hierarchical agents, A2A support', 'Gemini/Vertex ecosystem'],
  ['Pydantic AI', 'Type-safe agents with validated outputs', 'Pythonic, testable'],
  ['smolagents', 'Minimal agents that write Python code as actions', 'Simplicity, code-as-action'],
  ['Strands, Mastra, Agno, DSPy…', 'Various', 'DSPy: optimise prompts/pipelines programmatically'],
])}
<div class="callout"><b>Choosing</b>Start with the provider SDK + plain code to understand the loop. Adopt a framework when you need its specific value (durable state, checkpoints, tracing, many integrations). All major frameworks now speak MCP for tools, so tool investments stay portable.</div>
`},

{ id: 'a2a', group: 'AI Agents', title: 'Agent2Agent (A2A) protocol',
  tags: ['a2a', 'agent2agent', 'agent card', 'interoperability', 'multi-agent', 'protocol'],
  summary: 'An open protocol for agents built on different frameworks, by different organisations, to discover each other and collaborate on tasks.',
  related: ['mcp-vs', 'multi-agent', 'json-rpc'],
  body: `
${v('seq', 'a2a')}
${tbl(['Concept', 'Description'], [
  ['Agent Card', 'JSON metadata at a well-known URL: name, endpoint, skills, input/output modes, auth schemes, capabilities (streaming, push notifications)'],
  ['Task', 'Unit of work with a lifecycle: submitted → working → input-required → completed / failed / canceled'],
  ['Message & Parts', 'Turns between agents; parts can be text, files, structured data'],
  ['Artifact', 'Output produced by the task (documents, images, data)'],
  ['Streaming & push', 'SSE for live updates; webhooks for long-running tasks'],
])}
<p>Announced by Google in April 2025 and moved to the Linux Foundation shortly after, A2A treats the remote agent as an <b>opaque</b> collaborator (it doesn\'t expose its tools or memory), while MCP exposes tools and data to an agent. Use MCP to give your agent capabilities; use A2A to delegate to someone else\'s agent.</p>
`},

{ id: 'agent-eval', group: 'AI Agents', title: 'Evaluating & observing agents',
  tags: ['agent evaluation', 'trajectory', 'tool selection', 'tracing', 'benchmarks', 'success rate'],
  summary: 'Agents fail in more ways than chatbots. Evaluate outcomes, trajectories and tool use, and trace every step in production.',
  related: ['llm-eval', 'observability', 'rag-eval'],
  body: `
${tbl(['Level', 'Measure', 'How'], [
  ['Outcome', 'Task success rate, correctness of final state', 'Deterministic checks (tests pass, DB state, file contents), LLM judge with rubric'],
  ['Trajectory', 'Right tools, right order, no unnecessary steps, recovered from errors', 'Compare to reference trajectories; judge reviews traces'],
  ['Tool use', 'Tool-selection accuracy, argument validity, error rate', 'Per-tool unit evals'],
  ['Efficiency', 'Steps, tokens, cost, latency per success', 'Tracing'],
  ['Safety', 'Policy violations, unsafe actions attempted, injection resistance', 'Red-team suites'],
  ['Reliability', 'pass^k, succeeds on all k repeated runs', 'Repeat runs (agents are stochastic)'],
])}
<p>Public agent benchmarks: SWE-bench Verified (coding), τ-bench (tool-using customer service with policies), Terminal-Bench, OSWorld (computer use), WebArena / BrowseComp (web), GAIA (general assistants). Build your own task suite from real user tasks; it is the only benchmark that predicts your production results.</p>
`},
]);
})();
