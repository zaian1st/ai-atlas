/* Milestone 10: Deployment and LLMOps. */
(function () {
const { v, pc, tbl, code, flow } = ATLAS;
ATLAS.add('deploy', [

/* ---------------- Containers & compute ---------------- */
{ id: 'docker', group: 'Containers & Compute', title: 'Docker',
  tags: ['docker', 'container', 'image', 'dockerfile', 'layers', 'multi-stage build', 'registry', 'cuda image', 'non-root'],
  summary: 'Package the app with its exact dependencies into an image that runs the same on a laptop, in CI and in production.',
  related: ['docker-compose', 'kubernetes', 'cicd', 'tool-sandboxing'],
  body: `
${code('dockerfile', `# ---- build stage: install dependencies with build tools available ----
FROM python:3.12-slim AS build
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt

# ---- runtime stage: small image, no compilers, non-root user ----
FROM python:3.12-slim
WORKDIR /app
COPY --from=build /install /usr/local
COPY src/ ./src
RUN useradd -m appuser
USER appuser
EXPOSE 8000
HEALTHCHECK CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/healthz')"
CMD ["uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "8000"]`)}
${tbl(['Concept', 'Meaning'], [
  ['Image', 'Read-only template built from a Dockerfile, made of cached layers'],
  ['Container', 'A running instance of an image, isolated with its own filesystem and network'],
  ['Registry', 'Where images are stored and pulled from (Docker Hub, ECR, GHCR, Artifact Registry)'],
  ['Tag vs digest', 'Tags such as :v12 can move; a digest (sha256) pins an exact image'],
])}
<div class="callout"><b>AI-specific tips</b>Do not bake model weights into the image unless they are small; mount them or download them at start-up with caching. GPU images start from NVIDIA CUDA bases and need the NVIDIA container toolkit on the host. Copy dependency files before source code so the slow install layer stays cached.</div>
`},

{ id: 'docker-compose', group: 'Containers & Compute', title: 'Docker Compose', after: 'docker',
  tags: ['docker compose', 'compose.yaml', 'multi-container', 'local development', 'services', 'volumes', 'depends_on', 'healthcheck'],
  summary: 'Describe a multi-container app (API, database, cache, local model) in one YAML file and start it all with one command.',
  related: ['docker', 'ollama', 'env-configs', 'kubernetes'],
  body: `
${code('yaml', `# compose.yaml: a local RAG stack
services:
  api:
    build: .
    ports: ["8000:8000"]
    env_file: .env
    depends_on:
      db: { condition: service_healthy }
      redis: { condition: service_started }
  db:
    image: pgvector/pgvector:pg17
    environment: { POSTGRES_PASSWORD: dev }
    volumes: ["pgdata:/var/lib/postgresql/data"]
    healthcheck: { test: ["CMD", "pg_isready"], interval: 5s, retries: 10 }
  redis:
    image: redis:7
  ollama:
    image: ollama/ollama
    volumes: ["models:/root/.ollama"]
volumes: { pgdata: {}, models: {} }`)}
${code('bash', `docker compose up -d        # start everything in the background
docker compose logs -f api  # follow one service
docker compose down         # stop (add -v to also delete volumes)`)}
<p>Services reach each other by name on a shared network (the API connects to <code>db:5432</code> and <code>http://ollama:11434</code>). Compose is ideal for local development, demos and single-host deployments; across many machines with self-healing and autoscaling, move to Kubernetes or a managed container service.</p>
`},

{ id: 'kubernetes', group: 'Containers & Compute', title: 'Kubernetes basics', after: 'docker-compose',
  tags: ['kubernetes', 'k8s', 'pod', 'deployment', 'service', 'ingress', 'configmap', 'secret', 'namespace', 'gpu nodes', 'helm', 'kubectl'],
  summary: 'An orchestrator that keeps the desired number of containers running across a cluster, restarts failures, routes traffic and scales them.',
  related: ['docker', 'autoscaling', 'health-checks', 'gpu-instances'],
  body: `
${tbl(['Object', 'Role'], [
  ['Pod', 'Smallest unit: one or more containers sharing network and storage'],
  ['Deployment', 'Keeps N replicas of a pod running; rolling updates and rollbacks'],
  ['Service', 'Stable virtual IP and DNS name that load-balances across pods'],
  ['Ingress / Gateway', 'HTTP routing from outside the cluster, TLS termination'],
  ['ConfigMap / Secret', 'Configuration and credentials injected into pods'],
  ['HorizontalPodAutoscaler', 'Changes the replica count from metrics'],
  ['Namespace', 'Logical separation of teams or environments'],
])}
${code('yaml', `apiVersion: apps/v1
kind: Deployment
metadata: { name: llm-server }
spec:
  replicas: 2
  selector: { matchLabels: { app: llm-server } }
  template:
    metadata: { labels: { app: llm-server } }
    spec:
      containers:
        - name: vllm
          image: vllm/vllm-openai:latest      # pin a version in production
          args: ["--model", "Qwen/Qwen3-8B"]
          resources: { limits: { nvidia.com/gpu: 1 } }
          readinessProbe: { httpGet: { path: /health, port: 8000 }, initialDelaySeconds: 60 }`)}
<p>You declare the desired state; controllers continuously reconcile reality toward it. GPU workloads land on GPU node pools through resource requests like <code>nvidia.com/gpu</code>. Helm charts package these manifests for reuse.</p>
`},

{ id: 'gpu-instances', group: 'Containers & Compute', title: 'GPU instances', after: 'kubernetes',
  tags: ['gpu', 'gpu instances', 'h100', 'h200', 'b200', 'a100', 'l4', 'l40s', 't4', 'mi300x', 'vram', 'memory sizing', 'spot instances'],
  summary: 'Pick GPUs by memory first (weights + KV cache must fit), then by bandwidth and price. Most serving decisions start with a VRAM calculation.',
  related: ['gpu-vs-api', 'quantization', 'kv-cache', 'autoscaling'],
  body: `
${code('text', `VRAM needed ≈ parameters × bytes per parameter     (weights)
            + KV cache for (batch × context length)  (grows with traffic)
            + ~10 to 20% runtime overhead

8B model,  FP16 (2 bytes)  ≈ 16 GB weights  → one 24 GB GPU, small batches
70B model, FP16            ≈ 140 GB weights → two 80 GB GPUs (tensor parallel)
70B model, 4-bit           ≈ 35 to 40 GB    → one 48 or 80 GB GPU`)}
${tbl(['GPU (memory)', 'Typical use'], [
  ['T4 (16 GB), L4 (24 GB)', 'Embeddings, rerankers, small models, cheap inference'],
  ['A10G (24 GB), L40S (48 GB)', 'Small to mid models, quantized larger ones'],
  ['A100 (40 / 80 GB)', 'Previous-generation workhorse for training and serving'],
  ['H100 (80 GB), H200 (141 GB)', 'Large-model serving and training; high memory bandwidth'],
  ['B200 (about 180 to 192 GB), AMD MI300X (192 GB)', 'Largest models, highest throughput per node'],
])}
<h2>Buying options</h2>
<ul><li><b>On-demand</b>: flexible, most expensive per hour.</li><li><b>Reserved / committed</b>: cheaper, pay even when idle.</li><li><b>Spot / preemptible</b>: much cheaper, can be reclaimed: fine for batch jobs and evals, risky for live serving.</li><li><b>Serverless GPU platforms</b>: pay per second, scale to zero, with cold-start delays.</li></ul>
`},

{ id: 'ollama', group: 'Containers & Compute', title: 'Ollama for local models', after: 'gpu-instances',
  tags: ['ollama', 'local llm', 'llama.cpp', 'gguf', 'modelfile', 'offline', 'openai compatible', 'privacy', 'laptop'],
  summary: 'Download and run open models locally with one command, behind a simple REST API that also speaks the OpenAI format.',
  related: ['open-vs-closed', 'quantization', 'docker-compose', 'llm-serving'],
  body: `
${code('bash', `ollama pull qwen3:8b               # download a quantized model
ollama run qwen3:8b "Explain RAG in two sentences"
ollama list                         # models on disk
curl http://localhost:11434/api/chat -d '{"model":"qwen3:8b","messages":[{"role":"user","content":"hi"}]}'`)}
${code('python', `from openai import OpenAI
# Ollama exposes an OpenAI-compatible endpoint, so most SDKs and frameworks work unchanged
client = OpenAI(base_url="http://localhost:11434/v1", api_key="ollama")
r = client.chat.completions.create(model="qwen3:8b", messages=[{"role": "user", "content": "hi"}])`)}
${tbl(['Good for', 'Not built for'], [
  ['Local development and demos without API keys', 'High-concurrency production serving (use vLLM, SGLang, TGI)'],
  ['Private data that must not leave the machine', 'Multi-GPU tensor-parallel serving of very large models'],
  ['Offline use, edge devices, laptops with Apple silicon', 'Fine-grained batching and throughput tuning'],
])}
<p>Under the hood it builds on llama.cpp and GGUF quantized weights. A <code>Modelfile</code> sets the system prompt, parameters and template to create your own variant.</p>
`},

{ id: 'autoscaling', group: 'Containers & Compute', title: 'Autoscaling', after: 'ollama',
  tags: ['autoscaling', 'hpa', 'keda', 'scale to zero', 'cold start', 'queue depth', 'concurrency', 'scaling metrics', 'cluster autoscaler'],
  summary: 'Add and remove replicas automatically with demand. For LLM servers, scale on queue length or concurrency, not CPU, and plan for slow GPU cold starts.',
  related: ['kubernetes', 'load-balancing', 'gpu-instances', 'health-checks'],
  body: `
${tbl(['Signal', 'Good for LLM serving?'], [
  ['CPU utilisation', 'Poor: GPU servers can be saturated with low CPU'],
  ['GPU utilisation', 'Noisy; high even when latency is fine'],
  ['Requests in flight / queue depth', 'Good: directly reflects waiting users'],
  ['KV-cache usage, pending requests in the engine', 'Good: exposed by vLLM and similar as metrics'],
  ['P95 latency against the SLO', 'Good as a guardrail'],
])}
<h2>The cold-start problem</h2>
<p>A new GPU replica may need minutes: find a node, pull a large image, download weights, load them into memory, warm up. Mitigations: keep a minimum number of warm replicas, pre-pull images and cache weights on nodes or fast shared storage, scale up early on queue growth, and scale down slowly.</p>
${tbl(['Tool', 'Role'], [
  ['HorizontalPodAutoscaler', 'Kubernetes replica scaling on resource or custom metrics'],
  ['KEDA', 'Event-driven scaling (queues, Prometheus queries), including to zero'],
  ['Cluster autoscaler / Karpenter', 'Add or remove nodes (including GPU nodes) to fit pods'],
])}
`},

/* ---------------- CI/CD & infrastructure ---------------- */
{ id: 'cicd', group: 'CI/CD & Infrastructure', title: 'CI/CD pipelines',
  tags: ['ci/cd', 'continuous integration', 'continuous delivery', 'continuous deployment', 'pipeline', 'build', 'test', 'artifact', 'promotion'],
  summary: 'Every change is automatically built, tested, evaluated and deployed through the same pipeline, so releases are frequent, boring and reversible.',
  related: ['github-actions', 'eval-gates-ci', 'canary-releases', 'iac'],
  body: `
${flow(['Commit', '', 'a'], '>', ['Build', 'image once, tagged by commit', 'b'], '>', ['Test', 'unit, integration, security scans', 'c'], '>', ['Evals', 'golden set gate', 'd'], '>', ['Staging', 'smoke tests', 'e'], '>', ['Production', 'canary, then full', 'f'])}
${tbl(['Term', 'Meaning'], [
  ['Continuous integration', 'Merge small changes often; every merge is built and tested automatically'],
  ['Continuous delivery', 'Every passing build is deployable; a person decides when to release'],
  ['Continuous deployment', 'Every passing build goes to production automatically'],
])}
<h2>LLM-specific additions</h2>
<ul><li>Treat <b>prompts, model ids and retrieval config</b> as deployable artefacts that go through the same pipeline.</li>
<li>Add an <a href="#/t/eval-gates-ci">eval gate</a> next to the unit tests.</li>
<li>Build once, promote the same artefact through environments; never rebuild for production.</li>
<li>Keep the last good release ready for an instant <a href="#/t/rollbacks">rollback</a>.</li></ul>
`},

{ id: 'github-actions', group: 'CI/CD & Infrastructure', title: 'GitHub Actions', after: 'cicd',
  tags: ['github actions', 'workflow', 'yaml', 'jobs', 'steps', 'runners', 'secrets', 'oidc', 'environments', 'matrix'],
  summary: 'CI/CD built into GitHub: YAML workflows triggered by events run jobs on hosted or self-hosted runners.',
  related: ['cicd', 'eval-gates-ci', 'secrets-management', 'docker'],
  body: `
${code('yaml', `# .github/workflows/deploy.yml
name: build-test-deploy
on:
  push: { branches: [main] }
permissions: { id-token: write, contents: read }      # OIDC: no long-lived cloud keys
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: { python-version: "3.12", cache: pip }
      - run: pip install -r requirements.txt && pytest -q
  deploy:
    needs: test
    runs-on: ubuntu-latest
    environment: production                            # can require manual approval
    steps:
      - uses: actions/checkout@v4
      - uses: aws-actions/configure-aws-credentials@v4
        with: { role-to-assume: arn:aws:iam::123456789012:role/deploy, aws-region: eu-central-1 }
      - run: ./scripts/build_and_push.sh \${{ github.sha }} && ./scripts/deploy.sh \${{ github.sha }}`)}
${tbl(['Concept', 'Meaning'], [
  ['Workflow / trigger', 'A YAML file run on events: push, pull_request, schedule, manual dispatch'],
  ['Job / step', 'Jobs run on runners (in parallel unless "needs" links them); steps are commands or reusable actions'],
  ['Secrets and OIDC', 'Encrypted secrets, or short-lived cloud credentials via OIDC federation'],
  ['Environments', 'Named targets with protection rules and their own secrets'],
  ['Matrix', 'Run the same job across versions or configurations'],
])}
<div class="callout"><b>Supply-chain hygiene</b>Pin third-party actions to a commit SHA, grant the minimum <code>permissions</code>, and avoid running untrusted pull-request code with access to secrets.</div>
`},

{ id: 'env-configs', group: 'CI/CD & Infrastructure', title: 'Environment configs', after: 'github-actions',
  tags: ['environment config', 'environment variables', '12 factor', 'dev staging prod', 'pydantic-settings', '.env', 'configuration', 'config drift'],
  summary: 'The same build runs everywhere; what changes between dev, staging and production is configuration, injected from the environment.',
  related: ['secrets-management', 'feature-flags', 'docker-compose', 'iac'],
  body: `
${code('python', `from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_prefix="APP_")
    env: str = "dev"                         # dev | staging | prod
    llm_model: str = "claude-haiku-4-5"
    llm_timeout_s: float = 30
    retrieval_top_k: int = 8
    database_url: str                        # required: start-up fails fast if missing
    anthropic_api_key: str                   # injected from the secrets manager, never committed

settings = Settings()`)}
${tbl(['Environment', 'Typical differences'], [
  ['Development', 'Local services (Compose), cheap models, verbose logging, fake data'],
  ['Staging', 'Production-like infrastructure and models, test data, full eval runs'],
  ['Production', 'Real data, strict secrets, sampling of traces, alerts on'],
])}
<div class="callout"><b>Rules</b>Config in the environment, not in code (the twelve-factor rule). Validate it at start-up with types. Keep secrets separate from ordinary config. Keep staging as close to production as you can afford, or it will not catch what production breaks on.</div>
`},

{ id: 'iac', group: 'CI/CD & Infrastructure', title: 'Infrastructure as Code', after: 'env-configs',
  tags: ['infrastructure as code', 'iac', 'terraform', 'opentofu', 'pulumi', 'cloudformation', 'cdk', 'state', 'drift', 'gitops'],
  summary: 'Define servers, networks, databases and permissions in versioned code, review changes as pull requests, and apply them repeatably.',
  related: ['cicd', 'env-configs', 'kubernetes', 'secrets-management'],
  body: `
${code('hcl', `# Terraform / OpenTofu: a private bucket for uploaded documents
resource "aws_s3_bucket" "docs" {
  bucket = "acme-rag-docs-\${var.env}"
}

resource "aws_s3_bucket_public_access_block" "docs" {
  bucket                  = aws_s3_bucket.docs.id
  block_public_acls       = true
  block_public_policy     = true
  restrict_public_buckets = true
}`)}
${flow(['Write code', '', 'a'], '>', ['plan', 'preview the exact changes', 'b'], '>', ['Review', 'pull request', 'c'], '>', ['apply', 'cloud matches the code', 'd'])}
${tbl(['Tool', 'Style'], [
  ['Terraform / OpenTofu', 'Declarative HCL, huge provider ecosystem; OpenTofu is the open-source fork'],
  ['Pulumi, AWS CDK', 'Real programming languages (Python, TypeScript)'],
  ['CloudFormation, Bicep', 'Cloud-native declarative formats'],
  ['Argo CD, Flux (GitOps)', 'Git is the source of truth for Kubernetes; the cluster syncs to it'],
])}
<p>Benefits: identical environments, reviewable changes, disaster recovery by re-applying, and an audit trail. Watch the <b>state file</b> (store it remotely with locking) and <b>drift</b> (manual console changes that the code does not know about).</p>
`},

/* ---------------- Release strategies ---------------- */
{ id: 'feature-flags', group: 'Release Strategies', title: 'Feature flags',
  tags: ['feature flags', 'feature toggles', 'kill switch', 'percentage rollout', 'targeting', 'openfeature', 'launchdarkly', 'unleash', 'flag debt'],
  summary: 'Ship code turned off, then turn features on for chosen users or percentages at runtime. Deploying and releasing become separate decisions.',
  related: ['canary-releases', 'ab-testing-prompts', 'rollbacks', 'prompt-versioning'],
  body: `
${code('python', `# OpenFeature: a vendor-neutral flag API (flagd, LaunchDarkly, Unleash, ... behind it)
from openfeature import api
flags = api.get_client()

model = flags.get_string_value("chat-model", "claude-haiku-4-5",
                               evaluation_context=ctx_for(user))   # targeting by user, tenant, plan
if flags.get_boolean_value("agentic-search", False, ctx_for(user)):
    answer = agentic_search(question)
else:
    answer = classic_rag(question)`)}
${tbl(['Flag type', 'Purpose'], [
  ['Release flag', 'Hide unfinished work; roll out 1%, 10%, 50%, 100%'],
  ['Experiment flag', 'Assign A/B variants (prompts, models)'],
  ['Ops / kill switch', 'Turn off an expensive or misbehaving feature instantly'],
  ['Permission flag', 'Enable features per plan or tenant'],
])}
<div class="callout"><b>Flag debt</b>Every flag is a branch in your code. Give flags owners and expiry dates, and delete them once a rollout is complete.</div>
`},

{ id: 'canary-releases', group: 'Release Strategies', title: 'Canary releases', after: 'feature-flags',
  tags: ['canary', 'canary release', 'progressive delivery', 'blue green', 'traffic splitting', 'argo rollouts', 'flagger', 'automated analysis'],
  summary: 'Send a small slice of real traffic to the new version, compare it with the old one, and widen the rollout only while the metrics stay healthy.',
  related: ['feature-flags', 'rollbacks', 'alerts-dashboards', 'ab-testing-prompts'],
  body: `
${flow(['5%', 'watch 15 min', 'a'], '>', ['25%', 'watch', 'b'], '>', ['50%', 'watch', 'c'], '>', ['100%', 'done', 'd'])}
<p>At each step compare canary and baseline on errors, P95 latency, cost per request and, for AI features, online quality signals (thumbs-down rate, fallback rate, judge scores on sampled traffic). If any metric breaches its threshold, traffic goes back to the old version automatically.</p>
${tbl(['Strategy', 'How', 'Trade-off'], [
  ['Canary', 'Gradual percentage shift', 'Real-traffic validation with a small blast radius'],
  ['Blue / green', 'Two full environments, switch all traffic at once', 'Instant switch and rollback; double capacity during release'],
  ['Shadow', 'Copy traffic to the new version, discard its answers', 'Zero user risk; cannot measure user reactions'],
  ['Rolling update', 'Replace instances one by one', 'Simple; mixed versions during the rollout'],
])}
<p>Tools such as Argo Rollouts and Flagger automate the steps and the metric analysis. Model or prompt changes deserve canaries too: they change behaviour as much as code does.</p>
`},

{ id: 'rollbacks', group: 'Release Strategies', title: 'Rollbacks', after: 'canary-releases',
  tags: ['rollback', 'roll back', 'revert', 'expand contract', 'database migrations', 'kill switch', 'index versioning', 'mttr'],
  summary: 'Return to the last known good state in minutes, for code, configuration, prompts, models and indexes alike.',
  related: ['canary-releases', 'feature-flags', 'model-versioning', 'prompt-versioning'],
  body: `
${tbl(['What changed', 'Fastest rollback'], [
  ['Feature behaviour', 'Flip the feature flag off'],
  ['Prompt', 'Move the "production" label back to the previous prompt version'],
  ['Model', 'Repoint config to the previous pinned model id'],
  ['Application code', 'Redeploy the previous image digest (kubectl rollout undo, or the platform\'s one-click revert)'],
  ['Embedding model or index', 'Switch the alias back to the old index (keep it until the new one is proven)'],
  ['Database schema', 'Hard: avoid needing it by using expand-then-contract migrations'],
])}
<h2>Make rollback possible before you need it</h2>
<ul><li>Keep previous artefacts (images, prompts, indexes) for a while; do not delete on deploy.</li>
<li>Schema changes in two steps: add new columns first (both versions work), remove old ones in a later release.</li>
<li>Re-embedding: build the new index alongside the old one (blue/green for indexes), then switch an alias.</li>
<li>Practise: a rollback path you have never used is a guess.</li></ul>
`},

{ id: 'prompt-versioning', group: 'Release Strategies', title: 'Prompt versioning', after: 'rollbacks',
  tags: ['prompt versioning', 'prompt management', 'prompt registry', 'prompts as code', 'labels', 'prompt templates', 'langfuse prompts', 'change history'],
  summary: 'Treat prompts as versioned artefacts: immutable versions, a changelog, evals before promotion, and the version id recorded on every trace.',
  related: ['langfuse', 'eval-gates-ci', 'model-versioning', 'rollbacks'],
  body: `
${tbl(['Approach', 'How', 'Good for'], [
  ['Prompts as code', 'Templates in the repo, reviewed in PRs, shipped with the app', 'Engineering-led teams; prompts tightly coupled to code'],
  ['Prompt registry', 'Versions stored in a platform (Langfuse, LangSmith, PromptLayer); app fetches the version labelled "production"', 'Non-engineers editing prompts; changes without redeploying'],
])}
${code('python', `prompt = langfuse.get_prompt("support-answer", label="production")    # cached, version-pinned
text = prompt.compile(policy=policy, question=question)
trace.update(metadata={"prompt": prompt.name, "prompt_version": prompt.version})`)}
<h2>A prompt version includes more than text</h2>
<p>Store the template, the model id it was tested with, parameters (temperature, max tokens), tool definitions and output schema. Changing the model under an unchanged prompt is still a change, and should be evaluated like one.</p>
`},

{ id: 'model-versioning', group: 'Release Strategies', title: 'Model versioning', after: 'prompt-versioning',
  tags: ['model versioning', 'model registry', 'mlflow', 'pinned snapshots', 'model aliases', 'deprecation', 'lineage', 'reproducibility'],
  summary: 'Pin exact model versions, record what produced every model you train, and plan migrations before providers retire the ones you use.',
  related: ['ml-pipeline', 'prompt-versioning', 'rollbacks', 'eval-gates-ci'],
  body: `
${tbl(['Model source', 'Versioning practice'], [
  ['API models', 'Use dated snapshot ids rather than moving aliases in production; track provider deprecation dates'],
  ['Open-weight models', 'Pin the exact revision (commit hash) on the model hub, plus the quantization and serving engine version'],
  ['Your own fine-tuned or trained models', 'A model registry (MLflow, SageMaker, Vertex) with stages and full lineage'],
])}
<h2>Lineage to record for your own models</h2>
<ul><li>Training data snapshot and its hash</li><li>Code commit and base model revision</li><li>Hyperparameters and random seeds</li><li>Evaluation results at registration time</li><li>Who approved promotion to production, and when</li></ul>
<div class="callout"><b>Migrations are projects</b>When a model is deprecated, run the golden set on candidates, adjust prompts per model, canary the switch and keep the old version available for rollback until the deadline.</div>
`},

/* ---------------- Operations ---------------- */
{ id: 'health-checks', group: 'Operations', title: 'Health checks',
  tags: ['health checks', 'liveness', 'readiness', 'startup probe', 'healthz', 'readyz', 'dependency checks', 'load balancer health'],
  summary: 'Endpoints that tell the platform whether an instance is alive and whether it is ready for traffic, so broken instances get restarted or skipped.',
  related: ['kubernetes', 'load-balancing', 'autoscaling', 'alerts-dashboards'],
  body: `
${tbl(['Probe', 'Question', 'On failure', 'Should check'], [
  ['Startup', 'Has it finished starting?', 'Keep waiting (other probes paused)', 'Model weights loaded, warm-up done'],
  ['Liveness', 'Is the process stuck?', 'Restart the container', 'Only the process itself, cheaply'],
  ['Readiness', 'Can it serve traffic now?', 'Remove from the load balancer, do not restart', 'Critical dependencies reachable, not overloaded'],
])}
${code('python', `@app.get("/healthz")            # liveness: cheap, no external calls
def healthz():
    return {"ok": True}

@app.get("/readyz")             # readiness: can we actually serve?
async def readyz():
    checks = {"db": await db.ping(), "model_loaded": engine.ready, "queue_ok": queue.depth() < 500}
    return JSONResponse(checks, status_code=200 if all(checks.values()) else 503)`)}
<div class="callout"><b>Common mistakes</b>Calling a paid LLM API in a health check (cost, and an outage at the provider restarts all your pods); liveness probes that check dependencies (one database blip restarts everything); and probes that fire before slow GPU model loading finishes.</div>
`},

{ id: 'alerts-dashboards', group: 'Operations', title: 'Alerts and dashboards', after: 'health-checks',
  tags: ['alerts', 'dashboards', 'monitoring', 'slo', 'error budget', 'burn rate', 'golden signals', 'grafana', 'prometheus', 'on-call', 'runbook'],
  summary: 'Dashboards show how the system behaves; alerts wake someone only when users are, or soon will be, affected. LLM apps add cost and quality to the classic signals.',
  related: ['observability', 'latency-percentiles', 'llm-tracing', 'canary-releases'],
  body: `
${tbl(['Signal', 'Classic service', 'LLM additions'], [
  ['Latency', 'P50 / P95 / P99 request time', 'TTFT, tokens per second, time per agent step'],
  ['Traffic', 'Requests per second', 'Tokens per minute against provider limits'],
  ['Errors', '5xx rate, timeouts', '429s, fallbacks used, refusals, schema validation failures'],
  ['Saturation', 'CPU, memory, queue depth', 'GPU memory, KV-cache usage, pending requests'],
  ['Cost', '(rarely)', 'Spend per hour, per feature, per tenant; cost per request'],
  ['Quality', '(none)', 'Thumbs-down rate, judge scores on sampled traffic, citation failures'],
])}
<h2>Alert on symptoms with SLOs</h2>
<p>Define service level objectives such as "99% of requests answered successfully within 8 s over 30 days". The 1% you may miss is the <b>error budget</b>. Alert on the <b>burn rate</b>: page someone if the budget is being consumed fast, open a ticket if slowly. This avoids alert fatigue from every brief spike.</p>
<div class="callout"><b>Every alert needs a runbook</b>What it means, how to confirm it, and the first actions (roll back, fail over, turn on a kill switch). Add cost alerts too: a looping agent can spend a month's budget overnight.</div>
`},
]);
})();
