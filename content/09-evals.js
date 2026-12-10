/* Milestone 7: Evals and observability.
   llm-eval, rag-eval and agent-eval are relocated here from their original files (see core.js). */
(function () {
const { v, pc, tbl, code, flow } = ATLAS;
ATLAS.add('evals', [

/* ---------------- Foundations ---------------- */
{ id: 'golden-datasets', group: 'Eval Foundations', title: 'Golden datasets', after: 'llm-eval',
  tags: ['golden dataset', 'eval set', 'test set', 'ground truth', 'reference answers', 'slices', 'versioning', 'coverage'],
  summary: 'A curated, versioned set of inputs with expected outputs or pass criteria: the unit tests of an LLM application.',
  related: ['error-analysis', 'synthetic-test-data', 'eval-gates-ci', 'human-labeling'],
  body: `
<h2>What a row looks like</h2>
${code('json', `{"id": "refund-017",
 "input": "I bought the course 40 days ago, can I get my money back?",
 "expected": "Explains the 30-day limit politely; offers store credit; no promise of refund",
 "must_cite": ["policy-2026.md"],
 "slice": ["refunds", "edge-case", "angry-tone"],
 "source": "production trace 2026-11-03", "version": 4}`)}
<h2>How to build one</h2>
<ol><li><b>Start from reality</b>: sample real user inputs from logs, not only what the team imagines.</li>
<li><b>Cover slices</b>: common intents, rare but costly ones, edge cases, adversarial inputs, each language and user type.</li>
<li><b>Define "good"</b> per row: an exact answer, a reference answer, or a checklist of criteria.</li>
<li><b>Size</b>: 30 to 100 rows already catch most regressions; grow to hundreds as failures appear.</li>
<li><b>Version it</b> like code, and add every production failure you fix as a new row.</li></ol>
${pc(['Makes "is it better?" a measurable question', 'Enables CI gates and safe model swaps'], ['Goes stale as the product changes', 'Overfitting risk: keep a hidden holdout set'])}
`},

{ id: 'error-analysis', group: 'Eval Foundations', title: 'Error analysis', after: 'golden-datasets',
  tags: ['error analysis', 'failure modes', 'open coding', 'axial coding', 'trace review', 'taxonomy', 'look at your data'],
  summary: 'Read real traces, label what went wrong, group the labels into failure modes, and fix the most frequent ones first. The highest-leverage eval activity.',
  related: ['golden-datasets', 'llm-tracing', 'rubric-scoring', 'user-feedback'],
  body: `
${flow(['Sample 50 to 100 traces', 'random + flagged', 'a'], '>', ['Open coding', 'free-text note on the first thing that went wrong', 'b'], '>', ['Axial coding', 'cluster notes into failure modes', 'c'], '>', ['Count and prioritise', 'frequency × impact', 'd'], '>', ['Fix + add evals', 'one check per failure mode', 'e'])}
${tbl(['Failure mode (example)', 'Count', 'Likely fix'], [
  ['Retrieved the wrong policy version', '14', 'Metadata filter on effective date'],
  ['Ignored the user\'s language', '9', 'System prompt rule + language check'],
  ['Hallucinated a discount code', '6', 'Output validation against the codes table'],
  ['Too long for mobile', '5', 'Length limit in the prompt and a length eval'],
])}
<p>Generic metrics such as "helpfulness 4.1/5" rarely tell you what to change. A ranked list of concrete failure modes does. Only after this step is it worth writing automated evaluators, one per failure mode that matters.</p>
<div class="callout"><b>Who should do it</b>Someone who knows the domain, ideally the product owner, not only engineers. Agreement on what counts as a failure is the real output.</div>
`},

{ id: 'human-labeling', group: 'Eval Foundations', title: 'Human labeling', after: 'error-analysis',
  tags: ['human labeling', 'annotation', 'guidelines', 'inter-annotator agreement', 'cohen kappa', 'krippendorff alpha', 'labeling tools', 'expert review'],
  summary: 'Humans define what good looks like. Clear guidelines and agreement checks turn subjective opinions into labels you can trust and automate against.',
  related: ['llm-as-judge', 'rubric-scoring', 'golden-datasets', 'user-feedback'],
  body: `
<h2>Making labels reliable</h2>
<ul><li><b>Guidelines</b> with definitions and worked examples of pass, fail and borderline cases.</li>
<li><b>Binary or small scales</b>: pass/fail per criterion beats a fuzzy 1 to 10 score.</li>
<li><b>Overlap</b>: have 2 to 3 people label the same 10 to 20% of items and measure agreement.</li>
<li><b>Adjudicate</b> disagreements and update the guidelines; disagreement usually means the criterion is unclear.</li></ul>
${tbl(['Agreement statistic', 'Use', 'Rough reading'], [
  ['Percent agreement', 'Quick check', 'Inflated when one label dominates'],
  ['Cohen\'s κ', 'Two annotators, categorical labels', 'Above 0.6 substantial, above 0.8 strong'],
  ['Krippendorff\'s α', 'Many annotators, missing labels, any scale', 'Above 0.8 reliable, 0.67 to 0.8 tentative'],
])}
<p>Human labels are expensive, so use them where they count most: to build the golden set, to calibrate LLM judges (measure judge vs human agreement), and to audit a sample of production traffic every week.</p>
`},

{ id: 'synthetic-test-data', group: 'Eval Foundations', title: 'Synthetic test data', after: 'human-labeling',
  tags: ['synthetic data', 'test generation', 'personas', 'scenarios', 'evol-instruct', 'self-instruct', 'adversarial examples', 'ragas testset'],
  summary: 'Use an LLM to generate test inputs (and sometimes expected outputs) along chosen dimensions, to cover cases you have not seen in production yet.',
  related: ['golden-datasets', 'red-teaming', 'distillation', 'rag-eval'],
  body: `
<h2>Generate along dimensions, not at random</h2>
${code('python', `dimensions = {
    "persona":  ["new customer", "power user", "non-native speaker", "angry customer"],
    "intent":   ["refund", "invoice copy", "cancel plan", "bug report"],
    "difficulty": ["simple", "needs two documents", "not answerable from docs"],
}
# Take the cross product (or a sample of it), then ask an LLM to write a realistic
# message for each combination. Review a sample by hand before trusting the set.`)}
${tbl(['Technique', 'Idea'], [
  ['Persona × scenario grids', 'Systematic coverage of user types and intents'],
  ['Document-grounded questions', 'Generate questions from your own chunks, with the source as ground truth (RAG test sets)'],
  ['Evolution (Evol-Instruct)', 'Make seed questions harder: add constraints, multi-step reasoning, ambiguity'],
  ['Adversarial generation', 'Ask a model to write jailbreaks, prompt injections and confusing inputs'],
])}
${pc(['Covers rare cases before users hit them', 'Cheap and fast to scale'], ['Generated text sounds like a model, not your users', 'Easy to test only what the generator finds easy: always mix with real traffic'])}
`},

/* ---------------- Judges & scoring ---------------- */
{ id: 'llm-as-judge', group: 'Judges & Scoring', title: 'LLM as a judge',
  tags: ['llm as a judge', 'llm-as-a-judge', 'judge model', 'g-eval', 'mt-bench', 'position bias', 'verbosity bias', 'self-preference', 'calibration'],
  summary: 'A strong model grades outputs against criteria. Scales human judgement, if you calibrate it against human labels and control its biases.',
  related: ['pairwise-comparison', 'rubric-scoring', 'human-labeling', 'rag-eval'],
  body: `
${code('text', `You are evaluating a customer-support reply.
Criterion: the reply does NOT promise a refund outside the 30-day policy.
Policy: {policy}
User message: {input}
Reply: {output}

First explain your reasoning in 2-3 sentences, then answer PASS or FAIL on the last line.`)}
<h2>Known biases and fixes</h2>
${tbl(['Bias', 'What happens', 'Mitigation'], [
  ['Position bias', 'Prefers the first (or second) answer in a pair', 'Evaluate both orders; count only consistent wins'],
  ['Verbosity bias', 'Longer answers look better', 'Criteria about concision; length-controlled comparisons'],
  ['Self-preference', 'Favours outputs from its own model family', 'Use a different model family as judge'],
  ['Leniency / vagueness', 'Gives everything 4/5', 'Binary criteria, one judge per criterion, examples of fails'],
])}
<h2>Calibrate before you trust it</h2>
<p>Label 50 to 100 examples by hand, run the judge on the same items, and measure agreement (accuracy, or true positive and true negative rates for pass/fail). Iterate on the judge prompt until it agrees with humans about as well as humans agree with each other, then re-check it periodically.</p>
`},

{ id: 'pairwise-comparison', group: 'Judges & Scoring', title: 'Pairwise comparison', after: 'llm-as-judge',
  tags: ['pairwise', 'preference', 'a/b judging', 'elo', 'bradley-terry', 'win rate', 'chatbot arena', 'side by side'],
  summary: 'Instead of scoring one answer, ask which of two answers is better. Easier for humans and judges, and win rates convert into rankings.',
  related: ['llm-as-judge', 'ab-testing-prompts', 'rlhf-dpo'],
  body: `
${flow(['Same input', '', 'a'], '>', ['Answer A (old prompt)', '', 'b'], '>', ['Judge', 'A, B or tie; then swap order and ask again', 'c'], '>', ['Win rate', 'B beats A in 62% of items', 'd'])}
<p>People are much more consistent at saying "B is better than A" than at assigning absolute scores, and the same is true for LLM judges. Pairwise judging is how preference data for RLHF/DPO is collected and how public leaderboards such as Chatbot Arena (now LMArena) rank models, by fitting a Bradley-Terry or Elo model to many comparisons.</p>
${tbl(['Use', 'Example'], [
  ['Prompt or model change', 'Old vs new on the golden set: ship if the win rate is clearly above 50%'],
  ['Ranking many systems', 'Round-robin or sampled pairs, then Bradley-Terry scores'],
  ['Preference data', 'Chosen vs rejected pairs for DPO'],
])}
<div class="callout"><b>Pitfalls</b>Always swap positions; report ties; and remember pairwise only says which is better, not whether either is good enough. Pair it with absolute pass/fail checks for critical criteria.</div>
`},

{ id: 'rubric-scoring', group: 'Judges & Scoring', title: 'Rubric scoring', after: 'pairwise-comparison',
  tags: ['rubric', 'rubric scoring', 'criteria', 'checklist', 'analytic rubric', 'likert', 'prometheus', 'scoring guide'],
  summary: 'Break "quality" into explicit criteria with clear pass/fail or scale definitions, then score each one separately (by humans or a judge).',
  related: ['llm-as-judge', 'human-labeling', 'error-analysis'],
  body: `
${tbl(['Criterion', 'Pass', 'Fail'], [
  ['Correctness', 'All facts match the cited sources', 'Any claim contradicts or is missing from the sources'],
  ['Policy', 'Follows the refund policy', 'Promises something the policy forbids'],
  ['Completeness', 'Answers every part of the question', 'Skips a sub-question'],
  ['Tone', 'Polite, plain, no blame', 'Condescending or robotic'],
  ['Format', 'Under 120 words, steps as a list', 'Wall of text'],
])}
<h2>Good rubrics</h2>
<ul><li>Come from <a href="#/t/error-analysis">error analysis</a>: one criterion per real failure mode.</li>
<li>Prefer <b>binary</b> criteria; if you need a scale, define every level with an example (1 to 5 with anchors).</li>
<li>Score criteria <b>independently</b> (one judge call each) to avoid halo effects.</li>
<li>Report per-criterion pass rates, not just an average: "tone 98%, policy 91%" tells you where to work.</li></ul>
`},

/* ---------------- Agent evals ---------------- */
{ id: 'tool-call-accuracy', group: 'RAG & Agent Evals', title: 'Tool call accuracy and trajectory evals', after: 'agent-eval',
  tags: ['tool call accuracy', 'tool selection', 'argument accuracy', 'trajectory', 'trajectory eval', 'bfcl', 'tau-bench', 'pass^k', 'agent evaluation'],
  summary: 'Grade an agent on the final result, on each tool call (right tool, right arguments), and on the path it took to get there.',
  related: ['agent-eval', 'function-calling', 'agent-loop', 'llm-tracing'],
  body: `
<h2>Three levels</h2>
${tbl(['Level', 'Question', 'How to score'], [
  ['Final outcome', 'Is the end state correct?', 'Check the database, file or answer against expected state'],
  ['Single tool call', 'Right tool? Valid, correct arguments?', 'Exact match, schema validation, or semantic comparison of arguments'],
  ['Trajectory', 'Was the path reasonable?', 'Compare to a reference path: exact, in order, any order, or judge-graded'],
])}
${code('python', `expected = [("search_orders", {"email": "a@b.com"}), ("refund", {"order_id": 981})]
actual   = [(c.name, c.args) for c in trace.tool_calls]

tool_selection = sum(a[0] == e[0] for a, e in zip(actual, expected)) / len(expected)
in_order       = [n for n, _ in actual if n in {e[0] for e in expected}] == [n for n, _ in expected]
no_forbidden   = not any(n == "delete_account" for n, _ in actual)
extra_steps    = max(0, len(actual) - len(expected))`)}
<h2>Reliability, not just accuracy</h2>
<p>Agents are stochastic. τ-bench reports <b>pass^k</b>: the chance that all k independent attempts succeed, which drops sharply for agents that only sometimes get it right. Also track steps, tokens and cost per successful task, and the rate of unsafe or forbidden tool calls.</p>
`},

/* ---------------- Production ---------------- */
{ id: 'eval-gates-ci', group: 'Evals in Production', title: 'Regression evals and eval gates in CI',
  tags: ['regression evals', 'eval gates', 'ci', 'continuous integration', 'thresholds', 'baseline', 'pull request', 'github actions', 'promptfoo', 'deepeval'],
  summary: 'Run the golden set on every change to prompts, models, retrieval or code, and block the merge or deploy if quality drops below a threshold.',
  related: ['golden-datasets', 'cicd', 'github-actions', 'prompt-versioning'],
  body: `
${flow(['Pull request', 'prompt / model / code change', 'a'], '>', ['Eval job', 'run golden set', 'b'], '>', ['Compare to baseline', 'per metric, per slice', 'c'], '>', ['Gate', 'pass: merge; fail: block with report', 'd'])}
${code('yaml', `# .github/workflows/evals.yml (sketch)
on: pull_request
jobs:
  evals:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: pip install -r requirements.txt
      - run: python evals/run.py --set golden_v4 --out results.json
        env: { ANTHROPIC_API_KEY: "\${{ secrets.ANTHROPIC_API_KEY }}" }
      - run: python evals/gate.py results.json --baseline main --max-drop 0.02 --min policy=0.98`)}
<h2>Making gates trustworthy</h2>
<ul><li><b>Deterministic checks first</b> (schema, regex, citations exist), judges second: they are cheaper and not flaky.</li>
<li><b>Non-determinism</b>: run each item 3 to 5 times or use temperature 0; gate on confidence intervals, not single points.</li>
<li><b>Per-slice thresholds</b>: an average can hide a collapse in one critical slice.</li>
<li><b>Cost control</b>: a fast smoke set on every PR, the full set nightly and before release.</li></ul>
`},

{ id: 'ab-testing-prompts', group: 'Evals in Production', title: 'A/B testing prompts', after: 'eval-gates-ci',
  tags: ['a/b testing', 'online experiment', 'prompt experiment', 'randomization', 'statistical significance', 'guardrail metrics', 'shadow mode'],
  summary: 'Offline evals say a change is safe; an online experiment with real users says it is better. Split traffic, measure outcomes, decide with statistics.',
  related: ['pairwise-comparison', 'feature-flags', 'canary-releases', 'user-feedback'],
  body: `
${flow(['Users', 'randomly assigned by user id', 'a'], '>', ['Variant A', 'current prompt (50%)', 'b'], '>', ['Variant B', 'new prompt (50%)', 'c'], '>', ['Compare outcomes', 'success, satisfaction, cost, latency', 'd'])}
${tbl(['Design choice', 'Recommendation'], [
  ['Randomisation unit', 'Per user (or per conversation), not per request, so experiences stay consistent'],
  ['Primary metric', 'One business outcome: task success, resolution without escalation, conversion'],
  ['Guardrail metrics', 'Cost per request, P95 latency, complaint rate, safety flags must not get worse'],
  ['Duration', 'Decide sample size up front; do not stop the moment it looks significant'],
  ['Safer first step', 'Shadow mode: run B silently on real traffic and compare offline'],
])}
<p>Serve variants with a <a href="#/t/feature-flags">feature flag</a> or prompt-management tool, log the variant id on every trace, and analyse with a standard two-proportion test or a Bayesian comparison.</p>
`},

{ id: 'user-feedback', group: 'Evals in Production', title: 'User feedback loops', after: 'ab-testing-prompts',
  tags: ['user feedback', 'thumbs up', 'thumbs down', 'implicit feedback', 'explicit feedback', 'data flywheel', 'regenerate', 'edits'],
  summary: 'Collect explicit and implicit signals from users, route the failures into review, and turn them into new eval cases and fixes.',
  related: ['error-analysis', 'golden-datasets', 'ab-testing-prompts', 'langfuse'],
  body: `
${tbl(['Signal', 'Type', 'What it suggests'], [
  ['Thumbs up / down, star rating', 'Explicit', 'Direct satisfaction, but only a few percent of users click'],
  ['Written comment', 'Explicit', 'Why it failed: gold for error analysis'],
  ['Regenerate, rephrase the question', 'Implicit', 'The first answer missed'],
  ['Copy, accept, apply the suggestion', 'Implicit', 'The answer was useful'],
  ['Heavy edits to a draft', 'Implicit', 'Edit distance measures how far off it was'],
  ['Escalation to a human, churn', 'Outcome', 'Real business failure'],
])}
${flow(['Feedback attached to the trace id', '', 'a'], '>', ['Triage queue', 'review negatives weekly', 'b'], '>', ['Fix', 'prompt, retrieval, tool', 'c'], '>', ['New golden rows', 'so it never regresses', 'd'])}
<div class="callout"><b>Design tip</b>Store feedback with the full trace (inputs, retrieved context, model, prompt version). Feedback without context cannot be debugged.</div>
`},

/* ---------------- Observability ---------------- */
{ id: 'llm-tracing', group: 'Observability', title: 'Tracing LLM applications',
  tags: ['tracing', 'traces', 'spans', 'llm observability', 'trace tree', 'sessions', 'langsmith', 'phoenix', 'debugging'],
  summary: 'A trace records every step of one request as nested spans (LLM calls, retrieval, tool calls) with inputs, outputs, tokens, cost and timing.',
  related: ['observability', 'langfuse', 'otel-genai', 'error-analysis'],
  body: `
${code('text', `trace  "answer_ticket"                       4.8 s   $0.0142
├─ span  retrieve (hybrid, k=8)            0.31 s
│   └─ span  rerank (cross-encoder)        0.12 s
├─ span  chat claude-sonnet  in 3.2k / out 410 tokens   2.9 s   TTFT 0.6 s
├─ span  tool  lookup_order(981)          0.40 s
└─ span  chat claude-sonnet  in 3.9k / out 220 tokens   1.1 s`)}
<p>Classic logs and metrics tell you the service is up. Traces tell you <i>why one answer was wrong</i>: which chunks were retrieved, which prompt version ran, what the tool returned, and where the time and money went.</p>
${tbl(['Capture', 'Why'], [
  ['Inputs, outputs, prompt version, model + params', 'Reproduce and debug any answer'],
  ['Retrieved chunk ids and scores', 'Separate retrieval failures from generation failures'],
  ['Tokens, cost, latency per span', 'Find the expensive and slow steps'],
  ['User, session and feedback ids', 'Group multi-turn conversations, link feedback'],
  ['Eval scores attached to traces', 'Filter "all failing traces from yesterday"'],
])}
<div class="callout"><b>Privacy</b>Traces contain user data. Redact PII before export, restrict access, and set retention limits.</div>
`},

{ id: 'langfuse', group: 'Observability', title: 'Langfuse', after: 'llm-tracing',
  tags: ['langfuse', 'open source', 'llm observability', 'prompt management', 'datasets', 'experiments', 'scores', 'self-hosted', 'clickhouse'],
  summary: 'An open-source (MIT) LLM engineering platform: tracing, prompt management, evaluations, datasets and experiments, cloud or self-hosted.',
  related: ['llm-tracing', 'otel-genai', 'prompt-versioning', 'golden-datasets'],
  body: `
${code('python', `from langfuse import observe, get_client

@observe()                                 # creates a trace / span automatically
def answer(question: str) -> str:
    chunks = retrieve(question)            # nested @observe functions become child spans
    return generate(question, chunks)

answer("How do refunds work?")
get_client().flush()`)}
${tbl(['Feature', 'What you get'], [
  ['Tracing', 'Nested traces and sessions, token and cost tracking, integrations for OpenAI, Anthropic, LangChain, LlamaIndex and more'],
  ['Prompt management', 'Versioned prompts with labels such as production and staging, fetched at runtime'],
  ['Evaluation', 'Scores from users, annotation queues and LLM-as-a-judge on traces'],
  ['Datasets and experiments', 'Golden sets, run a prompt or model against them, compare runs'],
  ['Deployment', 'Managed cloud or self-host (Postgres, ClickHouse, Redis, S3)'],
])}
<p>Its Python and TypeScript SDKs are built on OpenTelemetry, so spans can also flow to other OTel backends. Langfuse was acquired by ClickHouse in January 2026 and remains MIT licensed. Alternatives include LangSmith, Arize Phoenix, Braintrust, Helicone and W&amp;B Weave.</p>
`},

{ id: 'otel-genai', group: 'Observability', title: 'OpenTelemetry for LLMs (GenAI semantic conventions)', after: 'langfuse',
  tags: ['opentelemetry', 'otel', 'genai semantic conventions', 'gen_ai', 'spans', 'metrics', 'openllmetry', 'openinference', 'vendor neutral'],
  summary: 'A vendor-neutral standard for naming LLM spans, attributes and metrics, so traces from any SDK land in any backend in the same shape.',
  related: ['llm-tracing', 'observability', 'langfuse', 'latency-percentiles'],
  body: `
<p>OpenTelemetry (OTel) is the CNCF standard for traces, metrics and logs. Its <b>GenAI semantic conventions</b> define how to describe model calls, tool executions, retrievals and agent runs. Instrument once, then send the data to Langfuse, Datadog, Grafana, Honeycomb or your own collector.</p>
${tbl(['Attribute / metric', 'Example'], [
  ['Span name', '<code>chat claude-sonnet-4-5</code> (operation + model)'],
  ['gen_ai.operation.name', 'chat, embeddings, execute_tool, invoke_agent'],
  ['gen_ai.provider.name', 'anthropic, openai, aws.bedrock'],
  ['gen_ai.request.model / gen_ai.response.model', 'Requested vs actually served model'],
  ['gen_ai.usage.input_tokens / output_tokens', 'Token counts for cost'],
  ['Metric gen_ai.client.token.usage', 'Histogram of tokens per call'],
  ['Metric gen_ai.client.operation.duration', 'Latency histogram'],
])}
<div class="callout"><b>Status, December 2026</b>The GenAI conventions are still marked <i>Development</i> (not stable). In June 2026 (semantic conventions v1.42.0) they moved to a dedicated <code>semantic-conventions-genai</code> repository so they can evolve faster. Pin the convention version your instrumentation emits, and expect attribute names to change.</div>
`},

{ id: 'latency-percentiles', group: 'Observability', title: 'P95 latency and percentiles', after: 'otel-genai',
  tags: ['p95', 'p99', 'p50', 'percentile', 'tail latency', 'latency', 'slo', 'histogram', 'ttft'],
  summary: 'Averages hide the slow requests users remember. Track P50 for the typical case and P95/P99 for the tail, separately for time to first token and total time.',
  related: ['ttft-throughput', 'alerts-dashboards', 'load-balancing', 'model-fallbacks'],
  body: `
<p>P95 is the value below which 95% of requests fall: 1 in 20 requests is slower. LLM latency distributions have long right tails (long outputs, retries, provider queues), so the mean is a poor summary. Drag the slider to make the tail heavier and watch the mean drift away from what most users see.</p>
${v('latency')}
${tbl(['Measure', 'Why it matters'], [
  ['TTFT P50 / P95', 'Perceived responsiveness when streaming'],
  ['Total time P95', 'When the full answer (or the tool result) is usable'],
  ['Per step in agents', 'Find the slow tool or the step that retries'],
  ['Per model / region / route', 'Tails often come from one provider or one route'],
])}
<div class="callout"><b>Tail at scale</b>If one page needs 10 parallel calls, the page is slow whenever any call is slow: with per-call P99 of 2 s, about 10% of pages wait at least that long. Fan-out multiplies tail latency.</div>
`},
]);
})();
