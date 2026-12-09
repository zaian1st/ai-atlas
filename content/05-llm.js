(function () {
const { v, pc, tbl, code, flow } = ATLAS;
ATLAS.add('llm', [

/* ====================== Core concepts ====================== */
{ id: 'llm-overview', group: 'LLM Core Concepts', title: 'What is a Large Language Model?',
  tags: ['llm', 'gpt', 'claude', 'llama', 'next token prediction', 'open weights', 'foundation model'],
  summary: 'A very large Transformer trained to predict the next token, then shaped by fine-tuning into an assistant that can reason, write code and use tools.',
  related: ['tokenization', 'llm-architecture', 'decoding', 'pretraining', 'rlhf-dpo'],
  body: `
<h2>The one-sentence version</h2>
<p>An LLM computes a probability distribution over the next token given all previous tokens, <code>P(xₜ | x₁…xₜ₋₁)</code>, and generates text by repeatedly sampling from it and appending the result.</p>
${flow(['Text', '"The capital of France is"', 'a'], '>', ['Tokenizer', '[791, 6864, 315, 9822, 374]', 'b'], '>', ['Transformer', 'N decoder blocks', 'c'], '>', ['Logits', 'one score per vocab token', 'd'], '>', ['Sampling', 'temperature, top-p', 'e'], '>', ['" Paris"', 'append & repeat', 'a'])}
<h2>How a base model becomes an assistant</h2>
${tbl(['Stage', 'Data', 'Result'], [
  ['<a href="#/t/pretraining">Pre-training</a>', 'Trillions of tokens of web, code, books, papers', 'Base model: knowledge + pattern completion, not helpful by default'],
  ['<a href="#/t/fine-tuning-llm">Supervised fine-tuning (SFT)</a>', 'Curated instruction → response pairs', 'Follows instructions, chat format'],
  ['<a href="#/t/rlhf-dpo">Preference optimisation</a>', 'Human/AI preference comparisons', 'Helpful, honest, harmless behaviour'],
  ['<a href="#/t/reasoning-models">RL on verifiable tasks</a>', 'Math, code with tests, tool-use environments', 'Long chains of reasoning, agentic skills'],
])}
<h2>Capability landscape (categories, not a leaderboard)</h2>
${tbl(['Category', 'Examples', 'Trade-offs'], [
  ['Frontier proprietary APIs', 'Anthropic Claude, OpenAI GPT, Google Gemini, xAI Grok', 'Strongest reasoning & tool use; data leaves your infra (check enterprise terms / regional hosting)'],
  ['Open-weight families', 'Meta Llama, Alibaba Qwen, DeepSeek, Mistral, Google Gemma, OpenAI gpt-oss', 'Self-host, fine-tune, full control; you run the infra'],
  ['Small / edge models', '1 to 8B parameter variants, Phi, quantised GGUF builds', 'Run on laptops/phones; narrower ability'],
  ['Specialised', 'Code models, embedding models, rerankers, speech, vision-language', 'Best-in-class on one job'],
])}
<div class="callout warn"><b>What LLMs are not</b>They are not databases (knowledge is compressed, frozen at a cutoff and can be wrong), not calculators (use tools), and not deterministic (unless you fix sampling). RAG, tools and evaluation exist to cover these gaps.</div>
`},

{ id: 'tokenization', group: 'LLM Core Concepts', title: 'Tokenization (BPE, WordPiece, SentencePiece)',
  tags: ['tokenizer', 'bpe', 'byte pair encoding', 'wordpiece', 'sentencepiece', 'tiktoken', 'vocabulary'],
  summary: 'Text is split into sub-word tokens before the model sees it. Learn BPE merges step by step and see why token counts drive cost.',
  related: ['embeddings', 'llm-architecture', 'context-window'],
  body: `
${v('bpe')}
${tbl(['Algorithm', 'How', 'Used by'], [
  ['BPE (byte-level)', 'Start from bytes, repeatedly merge the most frequent adjacent pair', 'GPT family (tiktoken), Llama 3, Qwen, Mistral (Tekken)'],
  ['WordPiece', 'Merge pairs that maximise likelihood; "##" continuation marks', 'BERT, many encoders'],
  ['Unigram LM', 'Start with a big vocab, prune tokens that least reduce likelihood', 'T5, ALBERT (via SentencePiece)'],
  ['SentencePiece', 'Library that treats input as raw stream incl. spaces (▁); runs BPE or Unigram', 'Llama 1/2, Gemma, many multilingual models'],
])}
<h2>Why tokenization matters in practice</h2>
<ul><li><b>Cost & limits</b> are counted in tokens. English averages ~0.75 words per token (~4 characters); Arabic, German compounds, code and numbers often take more tokens per word.</li>
<li><b>Arithmetic & spelling</b> quirks: "1234567" may split into odd chunks; the model never sees individual letters of common words.</li>
<li><b>Vocabulary size</b> trade-off: bigger vocab (100k to 260k) → fewer tokens per text but a larger embedding matrix.</li>
<li><b>Special tokens</b> mark roles and turns (<code>&lt;|begin_of_text|&gt;</code>, chat templates). Mismatched chat templates silently degrade open models.</li></ul>
${code('python', `import tiktoken
enc = tiktoken.get_encoding("o200k_base")
for s in ["Retrieval-augmented generation", "استرجاع المعلومات", "Kraftfahrzeughaftpflichtversicherung", "x = 1234567"]:
    ids = enc.encode(s)
    print(len(ids), [enc.decode([i]) for i in ids])   # see exactly how each string is chopped`)}
`},

{ id: 'embeddings', group: 'LLM Core Concepts', title: 'Embeddings & embedding models',
  tags: ['embeddings', 'sentence embeddings', 'bi-encoder', 'mteb', 'matryoshka', 'contrastive', 'dense vectors'],
  summary: 'Dense vectors where semantic similarity becomes geometric closeness: the foundation of semantic search, RAG, clustering and classification.',
  related: ['similarity-metrics', 'vector-db', 'naive-rag', 'reranking', 'late-interaction'],
  body: `
${v('vectorSpace')}
<h2>Token embeddings vs. text embeddings</h2>
<ul><li><b>Token embeddings</b>: the first layer of every LLM, a lookup table mapping each token id to a vector.</li><li><b>Text (sentence) embeddings</b>: one vector for a whole passage, produced by an embedding model (usually an encoder or a decoder with pooling) trained contrastively so that a question and its answering passage land close together.</li></ul>
<h2>How embedding models are trained</h2>
${flow(['Pairs', '(query, relevant passage)', 'a'], '>', ['Bi-encoder', 'same/shared encoder → pooled vector', 'b'], '>', ['InfoNCE loss', 'pull positive close, push in-batch & hard negatives away', 'c'], '>', ['Embedding space', '', 'd'])}
${tbl(['Choice', 'Guidance'], [
  ['Model', 'Check the MTEB / MMTEB retrieval leaderboards for your language & domain, then test on <i>your</i> data. Options: OpenAI text-embedding-3, Cohere Embed, Voyage, Google, Jina; open: BGE, E5, GTE, Nomic, Qwen3-Embedding, Arctic-Embed'],
  ['Dimensions', '384 to 4096. Larger isn\'t always better; Matryoshka models let you truncate (e.g. 3072 → 256) with small loss'],
  ['Max input', 'Typically 512 to 8192 tokens; text beyond is truncated silently'],
  ['Asymmetric prefixes', 'Many models need "query: " / "passage: " or a task instruction, forgetting them hurts recall'],
  ['Multilingual', 'Use a multilingual model for Arabic/German/mixed corpora; cross-lingual retrieval works surprisingly well'],
  ['Domain', 'Fine-tune on in-domain pairs (synthetic questions from your chunks work well) for +5 to 15% recall'],
])}
${code('python', `from sentence_transformers import SentenceTransformer
import numpy as np

model = SentenceTransformer("BAAI/bge-m3")            # multilingual, 8k context
docs = ["The warranty lasts 24 months.", "Die Garantie beträgt zwei Jahre.", "Reset the router with the pin."]
q = "How long is the guarantee?"

D = model.encode(docs, normalize_embeddings=True)     # unit vectors -> dot product == cosine
qv = model.encode([q], normalize_embeddings=True)[0]
scores = D @ qv
for s, d in sorted(zip(scores, docs), reverse=True):
    print(f"{s:.3f}  {d}")   # the German sentence should rank high too: cross-lingual match`)}
<div class="callout warn"><b>Re-index on model change</b>Vectors from different models (or versions) live in different spaces and are not comparable. Store the model name/version with every vector.</div>
`},

{ id: 'llm-architecture', group: 'LLM Core Concepts', title: 'Inside a modern decoder-only LLM',
  tags: ['architecture', 'decoder only', 'rope', 'rmsnorm', 'swiglu', 'gqa', 'parameters', 'llama'],
  summary: 'The concrete recipe most open LLMs share today, with the numbers for a typical 8B model.',
  related: ['transformer', 'attention', 'mixture-of-experts', 'kv-cache'],
  body: `
${tbl(['Component', 'Modern default', 'Why'], [
  ['Tokenizer', 'Byte-level BPE, 128k to 256k vocab', 'Multilingual efficiency'],
  ['Positional encoding', 'RoPE (+ scaling for long context)', 'Relative positions, extendable'],
  ['Normalisation', 'RMSNorm, pre-norm', 'Stable, cheap'],
  ['Attention', 'Grouped-query attention, FlashAttention kernels', 'Small KV cache, fast'],
  ['FFN', 'SwiGLU (or MoE of SwiGLU experts)', 'Better quality per FLOP'],
  ['Bias terms', 'Usually removed', 'Stability, simplicity'],
  ['Output head', 'Often tied to input embeddings in small models', 'Saves parameters'],
])}
<h2>Example: an "8B-class" configuration</h2>
${tbl(['Hyperparameter', 'Value'], [['Layers', '32'], ['Hidden size d_model', '4096'], ['Attention heads / KV heads', '32 / 8 (GQA)'], ['Head dim', '128'], ['FFN inner size', '14336 (SwiGLU)'], ['Vocab', '128,256'], ['Context', '8k native, extended to 128k'], ['Parameters', '≈ 8.0 B']])}
<div class="formula">Training FLOPs ≈ 6 · N_params · N_tokens         (forward 2N + backward 4N per token)
Inference FLOPs ≈ 2 · N_params per generated token   (+ attention over the context)</div>
`},

{ id: 'decoding', group: 'LLM Core Concepts', title: 'Decoding & sampling: temperature, top-k, top-p',
  tags: ['sampling', 'temperature', 'top-k', 'top-p', 'nucleus', 'min-p', 'greedy', 'beam search', 'logits'],
  summary: 'How the next token is chosen from the model\'s distribution, and how each knob changes creativity, determinism and errors.',
  related: ['llm-overview', 'structured-output', 'hallucination'],
  body: `
${v('sampling')}
${tbl(['Method', 'Rule', 'Effect'], [
  ['Greedy', 'Always the argmax token', 'Deterministic; can loop/repeat'],
  ['Temperature T', 'softmax(logits / T)', 'T&lt;1 sharper, T&gt;1 flatter; T→0 = greedy'],
  ['Top-k', 'Keep the k most likely tokens', 'Cuts the long tail; fixed k ignores confidence'],
  ['Top-p (nucleus)', 'Keep smallest set with cumulative prob ≥ p', 'Adapts to confidence'],
  ['Min-p', 'Keep tokens with p ≥ min_p · p_max', 'Robust at high temperature'],
  ['Repetition / frequency / presence penalty', 'Lower logits of already-used tokens', 'Reduces loops'],
  ['Beam search', 'Track the b best partial sequences', 'Translation/summarisation; bland for chat'],
  ['Constrained decoding', 'Mask tokens that violate a grammar/JSON schema', 'Guaranteed valid structure; see <a href="#/t/structured-output">structured output</a>'],
])}
<div class="callout"><b>Practical defaults</b>Extraction, classification, RAG answers: temperature 0 to 0.3. Creative writing, brainstorming: 0.7 to 1.0 with top-p 0.9 to 0.95. Self-consistency voting: higher temperature on purpose to get diverse reasoning paths. Note that some reasoning models fix or ignore these parameters.</div>
`},

{ id: 'context-window', group: 'LLM Core Concepts', title: 'Context windows & long context',
  tags: ['context window', 'long context', 'lost in the middle', 'needle in a haystack', 'rope scaling', 'prompt caching'],
  summary: 'Everything the model can see in one call. Bigger windows enable new patterns, but cost, latency and mid-context recall still matter.',
  related: ['kv-cache', 'cag', 'attention', 'chunking'],
  body: `
${v('contextBudget')}
<h2>What fills the window</h2><p>System prompt + tool/function schemas + conversation history + retrieved documents + the model\'s own output (including hidden reasoning tokens for reasoning models).</p>
<h2>Known limitations</h2>
<ul><li><b>Lost in the middle</b>: recall is often best at the beginning and end of the context and weaker in the middle, put key instructions at the start and the question at the end.</li><li><b>Needle-in-a-haystack ≠ reasoning</b>: finding one fact is easy; synthesising across many scattered facts (multi-needle, aggregation) degrades much earlier.</li><li><b>Cost & latency</b> grow with input tokens; prefill of 200k tokens takes real time.</li><li><b>Distraction</b>: irrelevant context can reduce accuracy, retrieval precision still matters.</li></ul>
<h2>How models get long context</h2>
<p>RoPE scaling (position interpolation, NTK-aware, YaRN), continued pre-training on long documents, efficient attention kernels, sliding-window/hybrid layers, ring/context parallelism for training.</p>
<div class="callout good"><b>Prompt caching</b>Providers can cache the processed prefix of a prompt. Put stable content (system, tools, a large document) first and variable content last to get large discounts and faster responses on repeat calls: the basis of <a href="#/t/cag">Cache-Augmented Generation</a>.</div>
`},

{ id: 'kv-cache', group: 'LLM Core Concepts', title: 'KV cache & GPU memory',
  tags: ['kv cache', 'gpu memory', 'vram', 'paged attention', 'gqa', 'prefill', 'decode'],
  summary: 'During generation the keys and values of past tokens are cached so each new token costs O(n) instead of recomputing everything. It dominates serving memory.',
  related: ['llm-serving', 'attention', 'quantization', 'context-window'],
  body: `
${v('kvcache')}
<h2>Two phases of inference</h2>
${tbl(['Phase', 'What happens', 'Bound by', 'Metric'], [['Prefill', 'Process all prompt tokens in parallel, fill KV cache', 'Compute (FLOPs)', 'Time to first token (TTFT)'], ['Decode', 'Generate one token at a time, reading the whole KV cache each step', 'Memory bandwidth', 'Time per output token (TPOT), tokens/s']])}
<div class="formula">KV bytes per token = 2 × n_layers × n_kv_heads × head_dim × bytes_per_value
Llama-3-8B, fp16:  2 × 32 × 8 × 128 × 2 = 131,072 B ≈ 128 KB/token → 128k context ≈ 16 GB per sequence</div>
<h2>Ways to shrink it</h2>
<ul><li>GQA/MQA/MLA (fewer KV heads or compressed latents).</li><li>KV-cache quantisation (fp8/int8, int4).</li><li><b>PagedAttention</b> (vLLM): store KV in fixed-size blocks like virtual memory → no fragmentation, sharing between sequences.</li><li>Prefix caching: reuse KV of shared prompt prefixes across requests (RadixAttention in SGLang).</li><li>Sliding-window layers, token eviction (H2O, StreamingLLM), lossy.</li></ul>
`},

{ id: 'scaling-laws', group: 'LLM Core Concepts', title: 'Scaling laws & emergent abilities',
  tags: ['scaling laws', 'chinchilla', 'compute optimal', 'emergence', 'test-time compute'],
  summary: 'Loss falls predictably as a power law in parameters, data and compute. Where the compute should go (training or inference) keeps shifting.',
  related: ['pretraining', 'reasoning-models'],
  body: `
<div class="formula">L(N, D) ≈ E + A/N^α + B/D^β       (Chinchilla form; N params, D tokens)
Compute C ≈ 6·N·D
Chinchilla-optimal (2022): D ≈ 20 × N   → a 70B model wants ≈ 1.4T tokens</div>
<ul><li><b>Kaplan et al. (2020)</b>: smooth power laws over many orders of magnitude.</li><li><b>Chinchilla (2022)</b>: earlier models were under-trained; scale data with parameters.</li><li><b>Inference-aware training</b>: since serving cost depends on N, modern small models are trained far beyond Chinchilla-optimal (e.g. 8B models on 15T+ tokens).</li><li><b>Test-time compute scaling</b>: letting a model think longer (more reasoning tokens, more samples + verification) improves hard-task accuracy: a second scaling axis exploited by <a href="#/t/reasoning-models">reasoning models</a>.</li><li><b>Emergence</b>: some abilities appear abruptly at scale; part of this effect comes from discontinuous metrics (exact match) rather than the model itself.</li></ul>
`},

/* ====================== Training ====================== */
{ id: 'pretraining', group: 'LLM Training & Adaptation', title: 'Pre-training',
  tags: ['pretraining', 'next token prediction', 'data mixture', 'deduplication', 'common crawl', 'curriculum'],
  summary: 'Self-supervised next-token prediction over trillions of tokens. Data quality and mixture matter as much as architecture.',
  related: ['scaling-laws', 'training-at-scale', 'fine-tuning-llm'],
  body: `
<div class="formula">Loss = −(1/T) Σₜ log P_θ(xₜ | x_{&lt;t})     (cross-entropy over every position, all in parallel thanks to the causal mask)</div>
<h2>The data pipeline</h2>
${flow(['Sources', 'web crawl, code, books, papers, math, multilingual', 'a'], '>', ['Extraction', 'HTML → text, PDF parsing', 'b'], '>', ['Filtering', 'language ID, quality classifiers, toxicity, PII', 'c'], '>', ['Dedup', 'exact + MinHash near-dup', 'd'], '>', ['Mixture', 'weights per domain, upsample quality', 'e'], '>', ['Tokenize & pack', 'fixed-length sequences', 'a'])}
<ul><li><b>Synthetic data</b> (generated by stronger models, then filtered) is now a large share of high-quality training data, especially for math, code and reasoning.</li><li><b>Annealing</b>: the final phase uses the highest-quality data with a decaying learning rate.</li><li><b>Context extension</b> stage on long documents; <b>multimodal</b> stages add image/audio tokens.</li><li>Contamination checks: make sure benchmark test sets are not in the training data.</li></ul>
`},

{ id: 'fine-tuning-llm', group: 'LLM Training & Adaptation', title: 'Fine-tuning LLMs (SFT), and when not to',
  tags: ['fine-tuning', 'sft', 'instruction tuning', 'chat template', 'rag vs fine-tuning', 'catastrophic forgetting'],
  summary: 'Supervised fine-tuning teaches format, style, behaviour and narrow skills. It is a poor way to add facts, that is RAG\'s job.',
  related: ['peft-lora', 'rlhf-dpo', 'naive-rag', 'prompt-engineering'],
  body: `
<h2>Decision guide</h2>
${tbl(['Goal', 'Best tool'], [
  ['Model doesn\'t know our documents / facts change often', '<b>RAG</b> (or tools)'],
  ['Needs live data or actions', '<b>Tools / MCP</b>'],
  ['Output format, tone, persona, consistent structure', 'Prompting first → fine-tuning if prompts get huge or unreliable'],
  ['Narrow task at high volume (classification, extraction) with a small, cheap model', '<b>Fine-tuning</b> (often distilling from a big model)'],
  ['Domain language / jargon understanding', 'Continued pre-training or fine-tuning + RAG'],
  ['Better reasoning on verifiable tasks', 'RL fine-tuning (reward from tests/checkers)'],
])}
<h2>SFT data format (chat)</h2>
${code('json', `{"messages": [
  {"role": "system", "content": "You extract invoice fields as JSON."},
  {"role": "user", "content": "Invoice #A-1043 from ACME GmbH, total 1.240,50 EUR, due 15.01.2027"},
  {"role": "assistant", "content": "{\\"invoice_id\\": \\"A-1043\\", \\"vendor\\": \\"ACME GmbH\\", \\"total\\": 1240.50, \\"currency\\": \\"EUR\\", \\"due\\": \\"2027-01-15\\"}"}
]}`)}
<ul><li>Loss usually only on assistant tokens (mask the prompt).</li><li>Quality &gt;&gt; quantity: a few thousand clean, diverse examples beat 100k noisy ones.</li><li>Always hold out an eval set and compare against the prompted base model.</li><li>Watch for <b>catastrophic forgetting</b> of general skills; mix in general data or use LoRA.</li></ul>
${code('python', `# Hugging Face TRL: LoRA SFT in a few lines
from trl import SFTTrainer, SFTConfig
from peft import LoraConfig
from datasets import load_dataset

ds = load_dataset("json", data_files={"train": "train.jsonl", "eval": "eval.jsonl"})
trainer = SFTTrainer(
    model="Qwen/Qwen2.5-7B-Instruct",
    train_dataset=ds["train"], eval_dataset=ds["eval"],
    peft_config=LoraConfig(r=16, lora_alpha=32, lora_dropout=0.05, target_modules="all-linear"),
    args=SFTConfig(output_dir="out", num_train_epochs=2, learning_rate=2e-4,
                   per_device_train_batch_size=4, gradient_accumulation_steps=8,
                   assistant_only_loss=True, bf16=True))   # train only on assistant turns
trainer.train()`)}
`},

{ id: 'rlhf-dpo', group: 'LLM Training & Adaptation', title: 'Alignment: RLHF, DPO, GRPO, Constitutional AI',
  tags: ['rlhf', 'dpo', 'ppo', 'grpo', 'reward model', 'preference', 'constitutional ai', 'rlaif', 'alignment'],
  summary: 'Turning a capable model into a helpful, honest, harmless one by optimising for human (or AI) preferences.',
  related: ['reasoning-models', 'reinforcement-learning', 'fine-tuning-llm'],
  body: `
<h2>Classic RLHF (InstructGPT recipe)</h2>
${flow(['1. SFT model', '', 'a'], '>', ['2. Collect comparisons', 'humans rank 2+ responses', 'b'], '>', ['3. Reward model', 'Bradley-Terry: P(A≻B)=σ(r_A−r_B)', 'c'], '>', ['4. PPO', 'maximise reward − β·KL(π‖π_ref)', 'd'])}
<p>The KL penalty keeps the policy close to the reference model, preventing <b>reward hacking</b> (exploiting reward-model blind spots with weird text).</p>
${tbl(['Method', 'Idea', 'Pros / cons'], [
  ['PPO-based RLHF', 'Online RL against a learned reward model', 'Powerful; complex, 4 models in memory'],
  ['DPO', 'Closed-form: optimise the policy directly on preference pairs, no reward model or RL loop', 'Simple, stable, popular for open models; offline only'],
  ['IPO, KTO, ORPO, SimPO', 'DPO variants (regularisation, unpaired good/bad labels, reference-free)', 'Situational improvements'],
  ['GRPO', 'PPO without a critic: sample a group of answers per prompt, advantage = reward relative to group mean', 'Memory-efficient; used for reasoning (DeepSeek-R1)'],
  ['RLAIF / Constitutional AI', 'AI feedback guided by written principles replaces much human labelling', 'Scales; principles are explicit and auditable'],
  ['RLVR', 'RL with verifiable rewards: unit tests, math checkers, exact answers', 'Objective reward, drives reasoning gains'],
])}
<div class="formula">DPO loss = −log σ( β [ log π(y_w|x)/π_ref(y_w|x) − log π(y_l|x)/π_ref(y_l|x) ] )
y_w = preferred answer, y_l = rejected answer</div>
`},

{ id: 'reasoning-models', group: 'LLM Training & Adaptation', title: 'Reasoning models & test-time compute',
  tags: ['reasoning', 'chain of thought', 'extended thinking', 'test-time compute', 'grpo', 'o1', 'deepseek-r1', 'thinking budget'],
  summary: 'Models trained with RL to produce long internal reasoning before answering, trading latency and tokens for accuracy on hard problems.',
  related: ['rlhf-dpo', 'prompting-techniques', 'scaling-laws'],
  body: `
<ul><li><b>What changed</b> (2024 to 25): instead of only prompting "think step by step", models are trained with reinforcement learning on tasks with checkable answers; they learn to plan, try, verify, backtrack and self-correct in a reasoning trace.</li>
<li><b>Interfaces</b>: providers expose a thinking/reasoning budget or effort level; reasoning tokens are billed, sometimes summarised or hidden.</li>
<li><b>Strengths</b>: math, competitive programming, multi-step analysis, agentic coding, complex tool use.</li>
<li><b>Costs</b>: higher latency and token usage; can overthink easy questions.</li></ul>
${tbl(['Test-time compute strategy', 'How'], [['Longer chain of thought', 'Single sample, bigger thinking budget'], ['Self-consistency', 'Sample many answers, majority vote'], ['Best-of-N + verifier', 'Generate N, score with a reward model or tests'], ['Tree search', 'Explore/score partial reasoning (ToT, MCTS)'], ['Interleaved thinking with tools', 'Think → call tool → think again (agentic)']])}
<div class="callout"><b>Practical advice</b>Route by difficulty: small/fast models for routine queries, reasoning effort for the hard tail. When using reasoning models, give the goal and constraints rather than micromanaging each step.</div>
`},

{ id: 'peft-lora', group: 'LLM Training & Adaptation', title: 'LoRA, QLoRA & parameter-efficient fine-tuning',
  tags: ['lora', 'qlora', 'peft', 'adapters', 'rank', 'nf4', 'dora', 'prefix tuning'],
  summary: 'Freeze the base model and learn small low-rank updates. Fine-tune a 7B model on one consumer GPU.',
  related: ['fine-tuning-llm', 'quantization', 'transfer-learning'],
  body: `
${v('lora')}
<div class="formula">h = W₀x + ΔWx = W₀x + (α/r)·B·A·x       W₀ frozen, B ∈ ℝ^{d×r}, A ∈ ℝ^{r×k}, r ≪ d
B initialised to 0 → training starts exactly at the base model
After training: merge W = W₀ + (α/r)BA → zero inference overhead (or hot-swap adapters per tenant)</div>
${tbl(['Method', 'Trains', 'Notes'], [
  ['LoRA', 'Low-rank A, B on chosen linear layers', 'r = 8 to 64; target all linear layers for best quality'],
  ['QLoRA', 'LoRA on a 4-bit NF4-quantised frozen base', 'Double quantisation + paged optimizers: 65B on one 48 GB GPU (paper)'],
  ['DoRA', 'Decomposes weights into magnitude + direction, LoRA on direction', 'Often slightly better than LoRA'],
  ['Adapters', 'Small bottleneck MLPs inserted in blocks', 'Adds inference latency unless merged'],
  ['Prefix / prompt tuning', 'Learned virtual tokens', 'Tiny; weaker on complex tasks'],
  ['IA³', 'Learned rescaling vectors', 'Extremely few parameters'],
])}
<p><b>Multi-LoRA serving</b> (vLLM, LoRAX, S-LoRA) keeps one base model in GPU memory and applies a different adapter per request, e.g. one per customer or per task.</p>
`},

{ id: 'quantization', group: 'LLM Training & Adaptation', title: 'Quantization (GPTQ, AWQ, GGUF, FP8, FP4)',
  tags: ['quantization', 'gptq', 'awq', 'gguf', 'int4', 'int8', 'fp8', 'nf4', 'mxfp4', 'llama.cpp'],
  summary: 'Store weights (and activations/KV) in fewer bits: 2 to 4× less memory and faster decoding for a small quality cost.',
  related: ['kv-cache', 'peft-lora', 'llm-serving', 'ivf-pq'],
  body: `
${v('quant')}
${tbl(['Format / method', 'Bits', 'Type', 'Where'], [
  ['BF16 / FP16', '16', 'Baseline', 'Training & serving'],
  ['FP8 (E4M3/E5M2)', '8', 'Weights + activations', 'Hopper/Blackwell GPUs; near-lossless'],
  ['INT8 (LLM.int8, SmoothQuant)', '8', 'W8A8', 'Handles activation outliers'],
  ['GPTQ', '3 to 4', 'Weight-only, post-training; second-order error compensation layer by layer', 'GPU serving (vLLM, TGI)'],
  ['AWQ', '4', 'Weight-only; protects salient channels found via activations', 'GPU serving'],
  ['GGUF k-quants (Q4_K_M, Q5_K_M, Q8_0…)', '2 to 8', 'Block-wise with per-block scales', 'llama.cpp, Ollama, LM Studio (CPUs, Macs)'],
  ['NF4 (bitsandbytes)', '4', 'Normal-float quantiles', 'QLoRA fine-tuning'],
  ['MXFP4 / NVFP4', '4', 'Micro-scaled floating point blocks', 'Newest GPUs; some open models ship natively in MXFP4'],
  ['QAT', 'any', 'Quantisation-aware training, simulate quantisation during training', 'Best quality at very low bits'],
])}
<div class="callout"><b>Rules of thumb</b>8-bit ≈ lossless; good 4-bit ≈ small degradation (most visible on math/code/long reasoning); below 3 bits quality drops sharply. A larger model at 4-bit often beats a smaller model at 16-bit for the same memory. Always evaluate on your task.</div>
`},

{ id: 'mixture-of-experts', group: 'LLM Training & Adaptation', title: 'Mixture of Experts (MoE)',
  tags: ['moe', 'mixture of experts', 'router', 'sparse', 'active parameters', 'mixtral', 'deepseek'],
  summary: 'Replace each FFN with many expert FFNs and route each token to a few of them: huge total capacity, small per-token compute.',
  related: ['llm-architecture', 'training-at-scale', 'llm-serving'],
  body: `
${flow(['Token h', '', 'a'], '>', ['Router', 'softmax(W_r h) → top-k experts', 'b'], '>', ['Expert 3 & Expert 7', 'k of E FFNs run', 'c'], '>', ['Weighted sum', 'Σ gᵢ·Eᵢ(h)', 'd'])}
${tbl(['Concept', 'Detail'], [
  ['Total vs active parameters', 'e.g. a 671B-total model may activate only ~37B per token (DeepSeek-V3); Mixtral 8×7B: 2 of 8 experts, ~13B active of ~47B'],
  ['Load balancing', 'Auxiliary loss or bias adjustments so tokens don\'t all go to a few experts'],
  ['Fine-grained & shared experts', 'Many small experts plus always-on shared experts (DeepSeekMoE)'],
  ['Expert parallelism', 'Experts spread across GPUs; all-to-all communication per layer'],
])}
${pc(['Much more knowledge/capacity for the same FLOPs', 'Faster training to a given quality'], ['All experts must still sit in memory → high VRAM', 'Routing/communication overhead, harder fine-tuning', 'Batching efficiency varies'])}
`},

/* ====================== Using LLMs ====================== */
{ id: 'llm-apis', group: 'Using LLMs', title: 'Calling LLM APIs: messages, roles, parameters',
  tags: ['api', 'chat completions', 'messages', 'system prompt', 'streaming', 'batch', 'sdk'],
  summary: 'The anatomy of a chat request: roles, system prompt, parameters, streaming, stop reasons, usage, and batch APIs.',
  related: ['function-calling', 'sse', 'decoding', 'prompt-engineering'],
  body: `
${tbl(['Field', 'Meaning'], [
  ['model', 'Which model/version, pin it in production'],
  ['system', 'Instructions, role, rules, output format (highest priority context)'],
  ['messages', 'Alternating user / assistant turns (the API is stateless: send history each call)'],
  ['max_tokens', 'Upper bound on output length'],
  ['temperature / top_p', 'Sampling controls'],
  ['tools', 'Function definitions the model may call'],
  ['stream', 'Return tokens as SSE events'],
  ['stop_reason', 'end_turn, max_tokens, stop_sequence, tool_use…'],
  ['usage', 'Input/output (and cached) token counts → cost'],
])}
${code('python', `import os, anthropic

client = anthropic.Anthropic()                 # reads ANTHROPIC_API_KEY from the environment
MODEL = os.environ.get("LLM_MODEL", "claude-sonnet-5-5")   # keep the model id in config, not code

resp = client.messages.create(
    model=MODEL,
    max_tokens=600,
    temperature=0.2,                           # factual task -> low temperature
    system="You are a concise assistant. Answer in at most 3 sentences.",
    messages=[{"role": "user", "content": "What is the difference between BM25 and dense retrieval?"}],
)
print(resp.content[0].text)
print(resp.stop_reason, resp.usage.input_tokens, resp.usage.output_tokens)

# Streaming: identical request, tokens arrive as server-sent events
with client.messages.stream(model=MODEL, max_tokens=300,
                            messages=[{"role": "user", "content": "Explain HNSW in one paragraph"}]) as s:
    for text in s.text_stream:
        print(text, end="", flush=True)`)}
<div class="callout"><b>Production checklist</b>Retries with backoff on 429/5xx · timeouts · log request ids and token usage · prompt caching for long stable prefixes · batch APIs (~50% cheaper) for offline jobs · fallback model/provider via an LLM gateway.</div>
`},

{ id: 'prompt-engineering', group: 'Using LLMs', title: 'Prompt engineering fundamentals',
  tags: ['prompt engineering', 'system prompt', 'few-shot', 'xml tags', 'instructions', 'prompt template'],
  summary: 'Clear instructions, context, examples and output format: the cheapest, fastest lever on quality.',
  related: ['prompting-techniques', 'structured-output', 'llm-apis'],
  body: `
<h2>Anatomy of a strong prompt</h2>
${tbl(['Part', 'Example'], [
  ['Role & goal', '"You are a support assistant for ACME routers. Your goal is to resolve the issue in as few steps as possible."'],
  ['Context', 'Product docs, user profile, retrieved chunks, clearly delimited (e.g. XML tags)'],
  ['Instructions & constraints', 'Numbered steps; what to do when information is missing ("say you don\'t know")'],
  ['Examples (few-shot)', '2 to 5 diverse input→output pairs covering edge cases'],
  ['Output format', 'JSON schema, headings, length limit, language'],
  ['Question last', 'Put the actual task at the end, after long documents'],
])}
${code('text', `You answer questions about our internal policies.

<documents>
<document index="1" source="hr/leave-policy.pdf" page="3">...</document>
<document index="2" source="hr/remote-work.md">...</document>
</documents>

Rules:
1. Use only the documents. If the answer is not there, reply "I could not find this in the policies."
2. Cite sources as [index] after each claim.
3. Answer in the user's language, max 120 words.

Question: <question>Can I work remotely from another country for 3 weeks?</question>`)}
<div class="callout good"><b>Habits that pay off</b>Be explicit about what good looks like · explain <i>why</i> a rule exists (models generalise from reasons) · tell the model what to do, not only what not to do · version prompts in git and test them against an eval set like code.</div>
`},

{ id: 'prompting-techniques', group: 'Using LLMs', title: 'Prompting techniques: CoT, self-consistency, ToT, ReAct…',
  tags: ['chain of thought', 'self-consistency', 'tree of thoughts', 'react', 'least-to-most', 'few-shot', 'reflexion', 'prompt chaining'],
  summary: 'A catalogue of reasoning and decomposition techniques, what each buys you, and what it costs.',
  related: ['prompt-engineering', 'reasoning-models', 'react-agent', 'agent-patterns'],
  body: `
${tbl(['Technique', 'How', 'Good for', 'Cost'], [
  ['Zero-shot', 'Just instructions', 'Easy tasks', '1 call'],
  ['Few-shot', 'Include worked examples', 'Format, edge cases, classification', 'Longer prompt'],
  ['Chain-of-thought (CoT)', '"Think step by step" or reasoning examples before the answer', 'Math, logic, multi-step', 'More output tokens'],
  ['Self-consistency', 'Sample k CoT answers at T&gt;0, majority-vote the final answer', 'Tasks with a single correct answer', 'k× calls'],
  ['Least-to-most / decomposition', 'Split into sub-questions, solve in order', 'Compositional problems, multi-hop QA', 'Several calls'],
  ['Tree of Thoughts', 'Explore and score multiple partial reasoning branches', 'Puzzles, planning', 'Many calls'],
  ['ReAct', 'Interleave Thought → Action (tool) → Observation', 'Tool use, search, agents; see <a href="#/t/react-agent">ReAct</a>', 'Loop of calls'],
  ['Reflexion / self-critique', 'Model critiques and revises its output', 'Code, writing', '2 to 3× calls'],
  ['Prompt chaining', 'Fixed pipeline of specialised prompts', 'Reliable workflows', 'Predictable'],
  ['Step-back prompting', 'First ask for the general principle, then apply it', 'Science/knowledge questions', '+1 call'],
  ['Generated knowledge / HyDE', 'Generate background or a hypothetical answer first', 'Retrieval quality; see <a href="#/t/hyde">HyDE</a>', '+1 call'],
])}
<div class="callout"><b>With reasoning models</b>Explicit CoT prompting adds little; they already think. Spend effort on clear goals, constraints and evaluation criteria instead.</div>
`},

{ id: 'function-calling', group: 'Using LLMs', title: 'Function calling / tool use',
  tags: ['function calling', 'tool use', 'tools', 'json schema', 'parallel tool calls', 'agents'],
  summary: 'The model emits structured requests to call your functions; your code executes them and returns results. The basis of agents and MCP.',
  related: ['mcp-overview', 'react-agent', 'structured-output', 'agent-patterns'],
  body: `
${v('seq', 'functionCalling')}
${code('python', `import json, anthropic
client = anthropic.Anthropic()
MODEL = "claude-sonnet-5-5"

def get_weather(city: str, unit: str = "c") -> dict:
    return {"city": city, "temp": 3, "unit": unit, "rain": True}      # stand-in for a real API

TOOLS = [{
    "name": "get_weather",
    "description": "Get current weather for a city. Use when the user asks about weather or what to wear.",
    "input_schema": {"type": "object",
                     "properties": {"city": {"type": "string"}, "unit": {"type": "string", "enum": ["c", "f"]}},
                     "required": ["city"]},
}]
REGISTRY = {"get_weather": get_weather}

messages = [{"role": "user", "content": "Do I need a jacket in Munich today?"}]
for _ in range(5):                                       # hard cap on agent loop iterations
    resp = client.messages.create(model=MODEL, max_tokens=500, tools=TOOLS, messages=messages)
    messages.append({"role": "assistant", "content": resp.content})
    if resp.stop_reason != "tool_use":
        break
    results = []
    for block in resp.content:
        if block.type == "tool_use":
            fn = REGISTRY.get(block.name)
            try:
                out = fn(**block.input) if fn else {"error": f"unknown tool {block.name}"}
            except Exception as e:                       # return errors to the model so it can recover
                out = {"error": str(e)}
            results.append({"type": "tool_result", "tool_use_id": block.id, "content": json.dumps(out)})
    messages.append({"role": "user", "content": results})
print(resp.content[-1].text)`)}
<h2>Designing good tools</h2>
<ul><li>Descriptions are prompts: say <i>when</i> to use the tool and what it returns.</li><li>Few, well-scoped tools beat many overlapping ones; namespacing helps (<code>github_search_issues</code>).</li><li>Return concise, model-readable results (not 5 MB of JSON); paginate.</li><li>Validate arguments; never let the model pass raw SQL/shell unless sandboxed.</li><li>Require human confirmation for destructive or costly actions.</li></ul>
`},

{ id: 'structured-output', group: 'Using LLMs', title: 'Structured outputs & constrained decoding',
  tags: ['json mode', 'structured output', 'json schema', 'pydantic', 'grammar', 'constrained decoding', 'outlines', 'instructor'],
  summary: 'Getting reliably parseable JSON (or any grammar) out of a model: schemas, constrained decoding, validation and retries.',
  related: ['function-calling', 'decoding', 'prompt-engineering'],
  body: `
${tbl(['Approach', 'Guarantee'], [
  ['Prompt "respond in JSON" + parse', 'None, occasional invalid output'],
  ['JSON mode', 'Valid JSON, not necessarily your schema'],
  ['Structured outputs / strict tool schemas', 'Output conforms to the JSON Schema (provider-enforced)'],
  ['Constrained decoding (Outlines, XGrammar, llama.cpp grammars, vLLM guided decoding)', 'Tokens violating the grammar are masked at each step, guaranteed for self-hosted models'],
  ['Validation + retry (Instructor, Pydantic)', 'Re-ask with the validation error until valid'],
])}
${code('python', `from pydantic import BaseModel, Field
from typing import Literal
import instructor, anthropic

class Ticket(BaseModel):
    category: Literal["billing", "bug", "feature", "other"]
    urgency: int = Field(ge=1, le=5, description="5 = production down")
    summary: str = Field(max_length=200)

client = instructor.from_anthropic(anthropic.Anthropic())
ticket = client.messages.create(
    model="claude-sonnet-5-5", max_tokens=300, response_model=Ticket,   # validated, typed result
    max_retries=2,                                                       # re-asks with the validation error
    messages=[{"role": "user", "content": "Checkout page throws 500 for all EU customers since 9am!"}])
print(ticket.model_dump())`)}
<div class="callout warn"><b>Schema ≠ correctness</b>A valid schema can still contain wrong values. Keep enums tight, add field descriptions, and evaluate extraction accuracy separately.</div>
`},

{ id: 'llm-serving', group: 'Using LLMs', title: 'Serving & inference optimisation',
  tags: ['vllm', 'sglang', 'tensorrt-llm', 'ollama', 'llama.cpp', 'continuous batching', 'speculative decoding', 'paged attention', 'throughput', 'latency'],
  summary: 'How self-hosted LLMs are served efficiently: batching, paged KV cache, speculative decoding, quantisation, and the engines that do it.',
  related: ['kv-cache', 'quantization', 'load-balancing', 'mixture-of-experts'],
  body: `
${tbl(['Engine', 'Strengths'], [
  ['vLLM', 'PagedAttention, continuous batching, prefix caching, multi-LoRA, OpenAI-compatible server: the common default'],
  ['SGLang', 'RadixAttention prefix reuse, fast structured output, strong for agentic/multi-call workloads'],
  ['TensorRT-LLM (+ Triton / Dynamo)', 'Maximum NVIDIA performance, FP8/FP4 kernels, disaggregated serving'],
  ['Hugging Face TGI', 'Production server integrated with the HF ecosystem'],
  ['llama.cpp / Ollama / LM Studio', 'CPU, Apple Silicon and consumer GPUs with GGUF quantisation; local development'],
  ['MLX', 'Apple Silicon-native'],
])}
<h2>Key optimisations</h2>
<dl class="kv">
<dt>Continuous batching</dt><dd>Add/remove sequences from the running batch every step instead of waiting for the whole batch → several× throughput.</dd>
<dt>PagedAttention</dt><dd>KV cache in fixed blocks; near-zero waste, enables sharing.</dd>
<dt>Prefix caching</dt><dd>Reuse KV for repeated system prompts / documents.</dd>
<dt>Speculative decoding</dt><dd>A cheap draft (small model, n-gram, Medusa/EAGLE heads) proposes several tokens; the big model verifies them in one forward pass. Same output distribution, 2 to 3× faster decode.</dd>
<dt>Chunked prefill</dt><dd>Interleave long prompt processing with decoding so others\' tokens keep flowing.</dd>
<dt>Disaggregated prefill/decode</dt><dd>Separate GPU pools for compute-bound prefill and memory-bound decode.</dd>
<dt>Parallelism</dt><dd>Tensor parallel within a node, pipeline/expert parallel across nodes.</dd>
</dl>
${code('bash', `# OpenAI-compatible server with an AWQ 4-bit model, prefix caching and a 32k context
vllm serve Qwen/Qwen2.5-32B-Instruct-AWQ \\
  --max-model-len 32768 --enable-prefix-caching \\
  --gpu-memory-utilization 0.90 --tensor-parallel-size 2`)}
<p><b>Metrics</b>: TTFT, TPOT / inter-token latency, throughput (tokens/s/GPU), goodput (requests meeting SLO), cost per million tokens.</p>
`},

{ id: 'llm-eval', group: 'Using LLMs', title: 'Evaluating LLMs & LLM applications',
  tags: ['evaluation', 'benchmarks', 'llm as judge', 'mmlu', 'swe-bench', 'evals', 'golden set', 'a/b test'],
  summary: 'Public benchmarks pick candidate models; your own eval set decides. Offline evals, LLM-as-judge, human review and online metrics.',
  related: ['rag-eval', 'hallucination', 'observability', 'metrics'],
  body: `
<h2>Benchmarks (for choosing models)</h2>
${tbl(['Area', 'Examples'], [['Knowledge & reasoning', 'MMLU-Pro, GPQA, Humanity\'s Last Exam'], ['Math', 'GSM8K (saturated), MATH, AIME'], ['Code', 'HumanEval (saturated), LiveCodeBench, SWE-bench Verified'], ['Agents & tools', 'τ-bench, Terminal-Bench, OSWorld, BrowseComp, GAIA'], ['Long context', 'RULER, LongBench, MRCR'], ['Human preference', 'LMArena (Chatbot Arena) Elo']])}
<div class="callout warn"><b>Benchmark caveats</b>Contamination, saturation, and mismatch with your task. A model that tops a leaderboard may lose on your documents and your users\' questions.</div>
<h2>Application evals (for shipping)</h2>
<ol><li><b>Golden dataset</b>: 50 to 500 real or realistic inputs with expected outputs or grading criteria, including edge cases and adversarial ones.</li>
<li><b>Graders</b>: exact/regex match, code execution, JSON-schema checks, embedding similarity, <b>LLM-as-judge</b> with a rubric, human review.</li>
<li><b>Run on every change</b> (prompt, model, retriever, chunking) in CI; track regressions.</li>
<li><b>Online</b>: user feedback, task success, escalation rate, A/B tests, cost and latency.</li></ol>
${code('python', `JUDGE_PROMPT = """You grade an answer against a reference.
Question: {q}
Reference answer: {ref}
Candidate answer: {ans}
Score 1-5 for correctness (5 = fully correct and complete, 1 = wrong or contradicts the reference).
Ignore style. Respond as JSON: {{"score": <int>, "reason": "<one sentence>"}}"""
# Judge pitfalls: position & verbosity bias, self-preference. Mitigate with clear rubrics,
# pairwise comparisons with swapped order, and calibration against a small human-labelled set.`)}
`},

{ id: 'hallucination', group: 'Using LLMs', title: 'Hallucinations: causes & mitigations',
  tags: ['hallucination', 'grounding', 'faithfulness', 'citations', 'factuality', 'abstention'],
  summary: 'Fluent but false output. Why models confabulate and the layered defences: grounding, citations, abstention, verification.',
  related: ['naive-rag', 'rag-eval', 'guardrails', 'self-rag'],
  body: `
${tbl(['Cause', 'Mitigation'], [
  ['Knowledge gap or cutoff', 'RAG / tools for fresh, private facts'],
  ['Training rewards confident guessing over "I don\'t know"', 'Explicitly allow and reward abstention; ask for confidence'],
  ['Retrieved context irrelevant or missing', 'Better retrieval, reranking, CRAG-style relevance grading'],
  ['Model ignores context (prior beats evidence)', 'Instruct "only from context", cite sources, smaller temperature'],
  ['Long or noisy context', 'Fewer, better chunks; key facts near start/end'],
  ['Arithmetic, dates, counting', 'Delegate to code / calculator tools'],
  ['Ambiguous question', 'Ask clarifying questions'],
])}
<h2>Verification layers</h2><p>Citation checking (does the cited chunk support the sentence?) · NLI/faithfulness scorers · LLM-as-judge groundedness checks · self-consistency disagreement as an uncertainty signal · human review for high-stakes output.</p>
<p><b>Intrinsic</b> hallucination contradicts the given source; <b>extrinsic</b> adds claims the source can\'t verify. RAG evaluation metrics like <a href="#/t/rag-eval">faithfulness</a> measure exactly this.</p>
`},

{ id: 'guardrails', group: 'Using LLMs', title: 'Guardrails, safety & prompt injection',
  tags: ['guardrails', 'prompt injection', 'jailbreak', 'pii', 'safety', 'owasp llm', 'content filter'],
  summary: 'Defending LLM apps: input/output filters, prompt-injection defences, least-privilege tools and human approval.',
  related: ['mcp-security', 'api-auth', 'hallucination', 'llm-system-design'],
  body: `
<h2>OWASP Top 10 for LLM applications (themes)</h2>
<p>Prompt injection · sensitive information disclosure · supply chain (models, datasets, plugins) · data & model poisoning · improper output handling · excessive agency · system prompt leakage · vector & embedding weaknesses · misinformation · unbounded consumption.</p>
<h2>Prompt injection</h2>
<ul><li><b>Direct</b>: the user tries to override instructions ("ignore previous instructions…").</li><li><b>Indirect</b>: instructions hidden in retrieved documents, web pages, emails or tool results the model reads. This is the critical risk for RAG and agents: <i>any text the model reads can try to steer it</i>.</li></ul>
${tbl(['Defence', 'Notes'], [
  ['Least privilege', 'Agents get only the tools/scopes they need; read-only by default'],
  ['Human-in-the-loop', 'Confirm sends, payments, deletions, external posts'],
  ['Separate trusted from untrusted content', 'Delimit retrieved data; tell the model it is data, not instructions'],
  ['Output handling', 'Never execute model output directly (SQL, shell, HTML) without validation/sandboxing'],
  ['Data-exfiltration controls', 'Block or allow-list outbound URLs, markdown image rendering, tool destinations'],
  ['Classifiers / guard models', 'Llama Guard, Prompt Guard, provider moderation, NeMo Guardrails, Guardrails AI'],
  ['PII handling', 'Detect & redact (Presidio) before logging or sending to third parties'],
  ['Rate & budget limits', 'Prevent runaway cost or denial-of-wallet'],
  ['Red-teaming & evals', 'Adversarial test sets in CI'],
])}
`},

{ id: 'semantic-cache', group: 'Using LLMs', title: 'Cost & latency optimisation playbook',
  tags: ['cost', 'latency', 'semantic cache', 'prompt caching', 'model routing', 'batching', 'distillation'],
  summary: 'The levers that cut LLM bills and response times without hurting quality.',
  related: ['caching', 'llm-serving', 'context-window', 'adaptive-rag'],
  body: `
${tbl(['Lever', 'Typical saving', 'Risk'], [
  ['Prompt caching of stable prefixes', 'Large discount on cached input tokens, lower TTFT', 'None if prefix is truly stable'],
  ['Model routing / cascades', 'Send easy queries to a small model; escalate on low confidence', 'Router mistakes'],
  ['Shorter context (better retrieval, summarised history)', 'Proportional to tokens removed', 'Losing needed context'],
  ['Exact response cache', '100% on repeats', 'Stale answers'],
  ['Semantic cache', 'High on FAQ-like traffic', 'Wrong answer for a similar-but-different question; tune threshold, scope per user/tenant'],
  ['Batch API for offline work', '~50%', 'Hours of latency'],
  ['Streaming', 'Perceived latency ↓↓', 'None'],
  ['Parallel tool/LLM calls', 'Wall-clock ↓', 'Rate limits'],
  ['Fine-tune / distil a small model', 'Large at high volume', 'Upfront effort, maintenance'],
  ['Limit max_tokens & ask for concise output', 'Output tokens are the expensive ones', 'Truncation'],
])}
`},
]);
})();
