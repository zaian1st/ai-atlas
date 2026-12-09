(function () {
const { v, pc, tbl, code, flow } = ATLAS;
ATLAS.add('rag', [

/* ====================== Foundations ====================== */
{ id: 'rag-overview', group: 'RAG Foundations', title: 'RAG: the complete map of every type',
  tags: ['rag', 'retrieval augmented generation', 'taxonomy', 'types of rag', 'overview'],
  summary: 'Why retrieval-augmented generation exists, the three generations of RAG, and a catalogue of every major variant with when to use it.',
  related: ['naive-rag', 'advanced-rag', 'hybrid-search', 'agentic-rag', 'graph-rag', 'vectorless-rag'],
  body: `
<h2>Why RAG?</h2>
<p>LLMs have frozen, compressed, public knowledge. RAG fetches relevant evidence at query time and puts it in the prompt, so answers are <b>current</b>, <b>private-data-aware</b>, <b>citable</b> and <b>less hallucinated</b>: without retraining. Introduced by Lewis et al. (2020); now the most deployed LLM pattern.</p>
${flow(['Question', '', 'a'], '>', ['Retrieve', 'search your knowledge', 'b'], '>', ['Augment', 'add evidence to prompt', 'c'], '>', ['Generate', 'grounded answer + citations', 'd'])}
<h2>Three generations (Gao et al. survey)</h2>
${tbl(['Paradigm', 'Shape', 'Adds'], [
  ['<a href="#/t/naive-rag">Naive RAG</a>', 'index → retrieve top-k → generate', 'The baseline'],
  ['<a href="#/t/advanced-rag">Advanced RAG</a>', 'pre-retrieval + retrieval + post-retrieval optimisations', 'Query rewriting, hybrid search, reranking, compression'],
  ['<a href="#/t/modular-rag">Modular RAG</a>', 'Composable modules with routing, loops and decisions', 'Adaptive, corrective, iterative, agentic flows'],
])}
<h2>Catalogue of RAG types</h2>
${tbl(['Type', 'One-line idea', 'Reach for it when'], [
  ['<a href="#/t/naive-rag">Naive / vanilla RAG</a>', 'Embed chunks, top-k cosine, stuff into prompt', 'Prototype, FAQ-style corpora'],
  ['<a href="#/t/hybrid-search">Hybrid RAG</a>', 'Dense + sparse (BM25) retrieval fused with α or RRF', 'Almost always: codes, names and paraphrases mixed'],
  ['<a href="#/t/reranking">Rerank RAG</a>', 'Retrieve wide, cross-encoder re-scores the top 50 to 200', 'Precision matters, k must stay small'],
  ['<a href="#/t/query-transformation">Query-rewriting / multi-query / RAG-Fusion</a>', 'Rewrite or expand the query, fuse results', 'Short, vague or conversational queries'],
  ['<a href="#/t/hyde">HyDE</a>', 'Embed a hypothetical answer instead of the question', 'Question/document vocabulary mismatch'],
  ['<a href="#/t/parent-child">Parent-child / small-to-big / sentence-window</a>', 'Match small units, return larger context', 'Precise matching but answers need surroundings'],
  ['<a href="#/t/contextual-retrieval">Contextual retrieval</a>', 'Prepend LLM-written context to each chunk before indexing', 'Chunks lose meaning out of context ("the company", "it")'],
  ['<a href="#/t/raptor">RAPTOR</a>', 'Recursive cluster-and-summarise tree, retrieve across levels', 'Questions needing overview + detail of long docs'],
  ['<a href="#/t/late-interaction">ColBERT / late-interaction RAG</a>', 'Token-level multi-vector matching (MaxSim)', 'Higher retrieval quality, out-of-domain robustness'],
  ['<a href="#/t/crag">Corrective RAG (CRAG)</a>', 'Grade retrieved docs; fall back to web search / refine', 'Unreliable or incomplete knowledge base'],
  ['<a href="#/t/self-rag">Self-RAG</a>', 'Model decides when to retrieve and critiques relevance/support', 'Mixed queries, need for self-verification'],
  ['<a href="#/t/adaptive-rag">Adaptive RAG</a>', 'Route by query complexity: none / single / multi-step', 'Cost-sensitive systems with varied traffic'],
  ['<a href="#/t/iterative-rag">Iterative / multi-hop RAG (IRCoT, FLARE)</a>', 'Retrieve repeatedly as reasoning unfolds', 'Multi-hop questions'],
  ['<a href="#/t/agentic-rag">Agentic RAG</a>', 'An agent plans, chooses tools/indices, reflects, loops', 'Heterogeneous sources, complex research tasks'],
  ['<a href="#/t/graph-rag">GraphRAG / LightRAG</a>', 'Knowledge graph + community summaries', 'Global "themes" questions, relationship-heavy data'],
  ['<a href="#/t/text-to-sql">Structured RAG / text-to-SQL</a>', 'Generate queries over databases', 'Numbers, aggregates, tables'],
  ['<a href="#/t/multimodal-rag">Multimodal RAG</a>', 'Retrieve images, tables, page screenshots (ColPali)', 'Slides, scanned PDFs, charts, diagrams'],
  ['<a href="#/t/vectorless-rag">Vectorless RAG</a>', 'No embeddings: keyword, tree-reasoning (PageIndex), grep agents, SQL, graphs', 'Structured long documents, exact terms, code'],
  ['<a href="#/t/cag">Cache-Augmented Generation (CAG)</a>', 'Preload the whole (small) corpus into a cached long context', 'Small, stable knowledge bases'],
  ['<a href="#/t/speculative-rag">Speculative RAG</a>', 'Small drafters write answers from doc subsets; big model verifies', 'Latency-sensitive, many retrieved docs'],
  ['<a href="#/t/memory-rag">Memory-augmented / conversational RAG</a>', 'Retrieve from user/agent memory and chat history', 'Assistants that remember across sessions'],
])}
<div class="callout good"><b>Pragmatic path</b>Naive → hybrid + reranking + good chunking/parsing (covers most of the gains) → measure with an eval set → only then add corrective, adaptive or agentic loops for the failure cases you actually see.</div>
`},

{ id: 'naive-rag', group: 'RAG Foundations', title: 'Naive RAG, end to end',
  tags: ['naive rag', 'vanilla rag', 'indexing', 'retrieval', 'generation', 'pipeline'],
  summary: 'The baseline pipeline: load → chunk → embed → store, then embed the query → top-k → prompt → answer. Built from scratch in ~40 lines.',
  related: ['chunking', 'embeddings', 'vector-db', 'advanced-rag', 'rag-eval'],
  body: `
${v('seq', 'naiveRag')}
<h2>From scratch (no framework)</h2>
${code('python', `import numpy as np, anthropic
from sentence_transformers import SentenceTransformer

embedder = SentenceTransformer("BAAI/bge-small-en-v1.5")
llm = anthropic.Anthropic()

# ---------- Offline: index ----------
def chunk(text: str, size=800, overlap=120):
    # character windows with overlap so ideas crossing a boundary survive in one chunk
    step = size - overlap
    return [text[i:i + size] for i in range(0, max(len(text) - overlap, 1), step)]

docs = {"warranty.md": open("warranty.md").read(), "reset.md": open("reset.md").read()}
chunks, meta = [], []
for src, text in docs.items():
    for j, c in enumerate(chunk(text)):
        chunks.append(c); meta.append({"source": src, "chunk": j})
index = embedder.encode(chunks, normalize_embeddings=True)          # (n_chunks, dim) unit vectors

# ---------- Online: retrieve + generate ----------
def retrieve(q: str, k=4):
    qv = embedder.encode([f"Represent this sentence for searching relevant passages: {q}"],
                         normalize_embeddings=True)[0]              # bge expects this query instruction
    scores = index @ qv                                             # cosine, since vectors are normalised
    top = np.argsort(-scores)[:k]
    return [(float(scores[i]), chunks[i], meta[i]) for i in top]

def answer(q: str):
    hits = retrieve(q)
    context = "\\n\\n".join(f"<doc id='{i+1}' source='{m['source']}'>{c}</doc>" for i, (_, c, m) in enumerate(hits))
    msg = llm.messages.create(
        model="claude-sonnet-5-5", max_tokens=500, temperature=0,
        system="Answer ONLY from the documents. Cite like [1]. If the answer is missing, say you don't know.",
        messages=[{"role": "user", "content": f"<documents>{context}</documents>\\n\\nQuestion: {q}"}])
    return msg.content[0].text, hits

print(answer("How long is the warranty?")[0])`)}
<h2>Where naive RAG breaks</h2>
${tbl(['Failure', 'Symptom', 'Fix (page)'], [
  ['Bad parsing', 'Tables mangled, headers/footers everywhere', '<a href="#/t/document-parsing">Document parsing</a>'],
  ['Bad chunk boundaries', 'Answer split across chunks; chunks lack context', '<a href="#/t/chunking">Chunking</a>, <a href="#/t/contextual-retrieval">contextual retrieval</a>'],
  ['Exact terms missed', 'Error codes, SKUs, names not found', '<a href="#/t/hybrid-search">Hybrid search</a>'],
  ['Relevant doc ranked 9th, k=4', 'Answer "not found"', '<a href="#/t/reranking">Reranking</a>'],
  ['Vague / conversational query', '"What about the other one?"', '<a href="#/t/query-transformation">Query rewriting</a>'],
  ['Multi-hop question', 'Needs facts from several docs in sequence', '<a href="#/t/iterative-rag">Iterative</a> / <a href="#/t/agentic-rag">agentic RAG</a>'],
  ['Global question', '"Main themes across 5,000 reports?"', '<a href="#/t/graph-rag">GraphRAG</a>, <a href="#/t/raptor">RAPTOR</a>'],
  ['Irrelevant chunks retrieved', 'Confident wrong answer', '<a href="#/t/crag">CRAG</a>, <a href="#/t/self-rag">Self-RAG</a>'],
])}
`},

{ id: 'document-parsing', group: 'RAG Foundations', title: 'Document parsing & ingestion',
  tags: ['parsing', 'pdf', 'ocr', 'tables', 'docling', 'unstructured', 'llamaparse', 'ingestion', 'layout'],
  summary: 'Garbage in, garbage out: turning PDFs, slides, scans and HTML into clean, structured text is often the biggest RAG quality lever.',
  related: ['chunking', 'multimodal-rag', 'vision-tasks', 'event-driven'],
  body: `
${flow(['Sources', 'PDF, DOCX, PPTX, HTML, email, Confluence, SharePoint', 'a'], '>', ['Parse', 'text + layout + tables + images', 'b'], '>', ['Clean', 'remove headers/footers, fix hyphenation, dedupe', 'c'], '>', ['Enrich', 'titles, section paths, dates, ACLs, summaries', 'd'], '>', ['Chunk & index', '', 'e'])}
${tbl(['Content', 'Challenge', 'Approach'], [
  ['Digital PDFs', 'Multi-column order, headers/footers', 'Layout-aware parsers: Docling, PyMuPDF4LLM, Unstructured, Marker'],
  ['Scanned PDFs', 'No text layer', 'OCR (Tesseract, PaddleOCR, cloud Document AI) or vision-language models'],
  ['Tables', 'Row/column structure lost when flattened', 'Table structure recognition → Markdown/HTML; or summarise table + store original'],
  ['Charts & diagrams', 'Information is visual', 'VLM captions, or page-image retrieval (<a href="#/t/multimodal-rag">ColPali</a>)'],
  ['Slides', 'Sparse text, meaning in layout', 'Per-slide chunks + speaker notes + slide image'],
  ['HTML / wikis', 'Navigation boilerplate', 'Readability extraction, keep heading hierarchy'],
  ['Spreadsheets', 'Not prose', 'Load into SQL / dataframe and use <a href="#/t/text-to-sql">text-to-SQL</a>'],
])}
<div class="callout good"><b>Keep structure</b>Convert to Markdown with headings preserved; store each chunk\'s section path ("Policy › Leave › Parental"), page number, document date, version and access-control list as metadata. Structure powers better chunking, citations, filtering and vectorless tree search.</div>
`},

{ id: 'chunking', group: 'RAG Foundations', title: 'Chunking strategies (interactive)',
  tags: ['chunking', 'chunk size', 'overlap', 'recursive', 'semantic chunking', 'sentence', 'late chunking', 'agentic chunking'],
  summary: 'How you cut documents decides what can be found. Play with five strategies, chunk size and overlap on live text.',
  related: ['naive-rag', 'parent-child', 'contextual-retrieval', 'document-parsing'],
  body: `
${v('chunking')}
<h2>Strategies compared</h2>
${tbl(['Strategy', 'How', 'Pros', 'Cons'], [
  ['Fixed-size (chars/tokens)', 'Every N tokens with overlap', 'Simple, predictable size', 'Cuts mid-sentence/mid-idea'],
  ['Sentence / paragraph', 'Split on sentence or blank lines, pack up to N', 'Respects language units', 'Uneven sizes'],
  ['Recursive character', 'Try separators \\n\\n → \\n → ". " → " " until pieces fit', 'Good default (LangChain RecursiveCharacterTextSplitter)', 'Still structure-blind beyond separators'],
  ['Document-structure / Markdown-header', 'Split by headings, sections, list items, code blocks, table rows', 'Semantically coherent; section path as metadata', 'Needs good parsing'],
  ['Semantic', 'Embed sentences; start new chunk where similarity to neighbours drops', 'Follows topic shifts', 'Embedding cost; threshold tuning'],
  ['Agentic / LLM-based', 'LLM decides boundaries or extracts propositions', 'Highest coherence', 'Expensive at scale'],
  ['Proposition-based', 'Split into atomic factual statements', 'Precise retrieval units', 'Loses narrative context; costly'],
  ['Late chunking', 'Embed the whole doc with a long-context embedder, then pool token vectors per chunk', 'Chunk vectors carry document context', 'Needs long-context embedding model'],
  ['Code-aware (AST)', 'Split by functions/classes', 'Meaningful code units', 'Language-specific'],
])}
<h2>Choosing size</h2>
<ul><li>Small chunks (100 to 300 tokens): precise matching, less noise, but lose context → pair with <a href="#/t/parent-child">parent-child</a> expansion.</li><li>Medium (400 to 800 tokens): common sweet spot for prose.</li><li>Large (1000+): fewer, context-rich chunks; embeddings get diluted across topics.</li><li>Overlap 10 to 20% as a cheap safety net.</li></ul>
<div class="callout"><b>Measure, don\'t guess</b>Build 50+ question → expected-source pairs and compare recall@k across chunking configs. Optimal settings differ per corpus and per embedding model.</div>
`},

/* ====================== Retrieval ====================== */
{ id: 'dense-retrieval', group: 'Retrieval', title: 'Dense (vector) retrieval',
  tags: ['dense retrieval', 'bi-encoder', 'semantic search', 'dpr', 'vector search'],
  summary: 'Encode queries and chunks into the same vector space and return nearest neighbours. Great at meaning, weak at exact strings.',
  related: ['embeddings', 'vector-db', 'sparse-retrieval', 'hybrid-search'],
  body: `
${v('vectorSpace')}
${flow(['Query', '', 'a'], '>', ['Query encoder', '', 'b'], '>', ['q vector', '', 'c'], '>', ['ANN index', 'HNSW / IVF', 'd'], '>', ['Top-k chunks', 'by cosine', 'e'])}
${pc(['Handles synonyms & paraphrases ("frozen" ≈ "unresponsive")', 'Cross-lingual retrieval with multilingual models', 'Works on short, natural-language queries'], ['Misses exact identifiers, rare names, numbers', 'Domain shift hurts; needs fine-tuning for jargon', 'Opaque scores; similar ≠ relevant', 'Requires re-embedding on model change'])}
<p>Bi-encoders encode query and document <i>independently</i> (fast, pre-computable). Cross-encoders read them <i>together</i> (accurate, slow), which is why dense retrieval is followed by <a href="#/t/reranking">reranking</a>.</p>
`},

{ id: 'sparse-retrieval', group: 'Retrieval', title: 'Sparse retrieval: BM25, TF-IDF & SPLADE',
  tags: ['sparse retrieval', 'bm25', 'splade', 'learned sparse', 'keyword search', 'lexical'],
  summary: 'High-dimensional, mostly-zero vectors over the vocabulary: classic BM25 and learned sparse models that expand terms.',
  related: ['bm25', 'search-engine', 'hybrid-search', 'dense-retrieval'],
  body: `
${tbl(['Method', 'Vector', 'Notes'], [
  ['TF-IDF', 'Term weights = tf × idf', 'Historical baseline'],
  ['<a href="#/t/bm25">BM25</a>', 'Saturating tf + length normalisation', 'Still a very strong zero-shot baseline (BEIR benchmark)'],
  ['SPLADE / learned sparse', 'Transformer predicts weights for vocabulary terms, including <b>expansion</b> terms not in the text', 'Keyword-index compatible, fixes vocabulary mismatch'],
  ['BGE-M3 sparse mode', 'One model outputs dense + sparse + multi-vector', 'Convenient hybrid'],
  ['Doc2Query / docT5query', 'Generate likely questions and append to documents before BM25 indexing', 'Cheap query-side speed, offline cost'],
])}
<p>Why sparse still matters: exact matching of IDs, error codes, product SKUs, legal citations, people names and rare terms; transparent scoring; no GPU; mature infrastructure.</p>
`},

{ id: 'bm25', group: 'Retrieval', title: 'BM25 explorer (interactive)',
  tags: ['bm25', 'k1', 'b', 'idf', 'term frequency', 'okapi'],
  summary: 'Edit the documents and query, tune k1 and b, and see each term\'s contribution to the Okapi BM25 score.',
  related: ['sparse-retrieval', 'search-engine', 'hybrid-search'],
  body: `
${v('bm25')}
<div class="formula">BM25(D, Q) = Σ_{t ∈ Q} IDF(t) · f(t,D)·(k1 + 1) / ( f(t,D) + k1·(1 − b + b·|D| / avgdl) )
IDF(t)     = ln( 1 + (N − n(t) + 0.5) / (n(t) + 0.5) )        (Lucene variant, never negative)</div>
${tbl(['Parameter', 'Range', 'Intuition'], [['k1', '1.2 to 2.0', 'Term-frequency saturation. 0 → binary presence. High → repeated terms keep adding score.'], ['b', '0.75 typical', 'Length normalisation. 1 → fully penalise long docs; 0 → ignore length. Lower b for corpora where long docs are genuinely more informative.']])}
${code('python', `from rank_bm25 import BM25Okapi
import re

def tok(s):   # keep hyphenated codes like E-1042 as single tokens
    return re.findall(r"[a-z0-9\\-]+", s.lower())

corpus = ["Error E-1042: hold reset for 10 seconds.", "Screen freezes: soft restart.", "Warranty: 24 months."]
bm25 = BM25Okapi([tok(d) for d in corpus], k1=1.2, b=0.75)
print(bm25.get_scores(tok("reset E-1042")))`)}
`},

{ id: 'hybrid-search', group: 'Retrieval', title: 'Hybrid search & the alpha (α) parameter',
  tags: ['hybrid search', 'alpha', 'hybrid rag', 'dense sparse', 'score fusion', 'weaviate', 'pinecone', 'convex combination', 'normalization'],
  summary: 'Combine keyword (BM25) and vector retrieval. α sets the balance: 0 = pure keyword, 1 = pure vector. See exactly how rankings move as you drag it.',
  related: ['rrf', 'bm25', 'dense-retrieval', 'reranking', 'pgvector'],
  body: `
${v('hybridAlpha')}
<h2>What alpha does, precisely</h2>
<div class="formula">score_hybrid(d) = α · norm(score_vector(d)) + (1 − α) · norm(score_keyword(d))

α = 1.0  → pure dense / semantic search
α = 0.0  → pure sparse / BM25 keyword search
α = 0.5  → equal weight
(Weaviate & Pinecone convention; some libraries define the weight on the keyword side instead; always check the docs!)</div>
<h2>Why normalisation is mandatory</h2>
<p>Cosine similarity lives in roughly [0, 1] (often a narrow band like 0.6 to 0.9), while BM25 is unbounded (0 to 30+) and depends on query length and corpus statistics. Adding raw scores lets BM25 dominate regardless of α. Fusion methods:</p>
${tbl(['Fusion method', 'How', 'Notes'], [
  ['Min-max (relative score) fusion', 'Rescale each list\'s scores to [0,1] within the result set, then α-blend', 'Weaviate "relativeScoreFusion" (default in recent versions); sensitive to outliers'],
  ['Z-score / distribution-based', 'Standardise by mean and std (optionally from historical distributions)', 'More stable across queries'],
  ['Rank-based (RRF)', 'Ignore scores, use ranks: Σ 1/(k + rank)', 'No normalisation, robust default; see <a href="#/t/rrf">RRF</a>; Weaviate "rankedFusion"'],
  ['Learned fusion', 'A small model or the reranker combines features', 'Best, needs labelled data'],
  ['Sparse-dense vectors', 'Scale dense vector by α and sparse vector by (1−α), single dot-product query', 'Pinecone\'s approach'],
])}
<h2>How to choose α</h2>
<ul><li><b>Lower α (0.2 to 0.5)</b>: technical docs, logs, legal/medical codes, product catalogues, part numbers, multilingual corpora with poor embeddings, short keyword-style queries.</li>
<li><b>Higher α (0.6 to 0.85)</b>: conversational questions, paraphrase-heavy content, FAQs, support tickets written by laypeople.</li>
<li><b>Tune on data</b>: sweep α ∈ {0, 0.1, …, 1} on a labelled query set and pick the best recall@k / nDCG@k: the curve is usually flat near the optimum, so 0.5 to 0.75 is a robust default.</li>
<li><b>Dynamic α</b>: classify the query (contains IDs/quotes/codes → lower α; natural question → higher α), or let an LLM set it per query.</li></ul>
${code('python', `import numpy as np

def minmax(x: np.ndarray) -> np.ndarray:
    lo, hi = x.min(), x.max()
    return (x - lo) / (hi - lo) if hi > lo else np.zeros_like(x)   # guard: all-equal scores

def hybrid_scores(dense: np.ndarray, bm25: np.ndarray, alpha: float = 0.6) -> np.ndarray:
    """alpha=1 -> pure vector, alpha=0 -> pure keyword. Scores must cover the SAME candidate set."""
    return alpha * minmax(dense) + (1 - alpha) * minmax(bm25)

# Typical flow: union the top-50 from each retriever, score every candidate with both, then blend.
# Tune alpha offline:
def best_alpha(queries, labels, dense_fn, bm25_fn, k=10):
    grid = np.linspace(0, 1, 11)
    recall = [np.mean([len(set(np.argsort(-hybrid_scores(dense_fn(q), bm25_fn(q), a))[:k]) & labels[q]) / len(labels[q])
                       for q in queries]) for a in grid]
    return grid[int(np.argmax(recall))], recall`)}
${code('python', `# Weaviate v4 client: hybrid query with alpha and fusion type
from weaviate.classes.query import HybridFusion, MetadataQuery
docs = client.collections.get("Docs")
res = docs.query.hybrid(
    query="error E-1042 reset procedure",
    alpha=0.35,                                   # lean towards keyword: the query contains an error code
    fusion_type=HybridFusion.RELATIVE_SCORE,      # or HybridFusion.RANKED for rank-based fusion
    limit=10,
    return_metadata=MetadataQuery(score=True, explain_score=True))`)}
<div class="callout good"><b>Why hybrid wins</b>Dense and sparse retrievers fail on <i>different</i> queries, so their union has much higher recall than either alone. Hybrid + a reranker is the most reliable single upgrade over naive RAG.</div>
`},

{ id: 'rrf', group: 'Retrieval', title: 'Reciprocal Rank Fusion (RRF)',
  tags: ['rrf', 'reciprocal rank fusion', 'rank fusion', 'k=60', 'rag fusion', 'ensemble retrieval'],
  summary: 'Merge ranked lists using only positions: score = Σ 1/(k + rank). Simple, robust, no score normalisation needed.',
  related: ['hybrid-search', 'query-transformation', 'pgvector'],
  body: `
<div class="formula">RRF(d) = Σ_{r ∈ retrievers}  w_r / (k + rank_r(d))          k = 60 (Cormack et al., 2009), w_r = 1 by default
Documents missing from a list contribute 0 for that list.</div>
<h2>Worked example (k = 60)</h2>
${tbl(['Doc', 'BM25 rank', 'Vector rank', 'RRF score', 'Final'], [
  ['A', '1', '5', '1/61 + 1/65 = 0.03178', '2'],
  ['B', '3', '1', '1/63 + 1/61 = 0.03227', '<b>1</b>'],
  ['C', '2', 'n/a', '1/62 = 0.01613', '4'],
  ['D', 'n/a', '2', '1/62 = 0.01613', '4'],
  ['E', '4', '3', '1/64 + 1/63 = 0.03150', '3'],
])}
<p>Being good in <i>both</i> lists beats being first in only one. Larger k flattens the difference between top ranks (more democratic); smaller k rewards the very top positions.</p>
${code('python', `from collections import defaultdict

def rrf(ranked_lists: list[list[str]], k: int = 60, weights: list[float] | None = None) -> list[tuple[str, float]]:
    """ranked_lists: each a list of doc ids, best first. Returns ids sorted by fused score."""
    weights = weights or [1.0] * len(ranked_lists)
    scores = defaultdict(float)
    for w, lst in zip(weights, ranked_lists):
        for rank, doc_id in enumerate(lst, start=1):      # ranks are 1-based in the formula
            scores[doc_id] += w / (k + rank)
    return sorted(scores.items(), key=lambda x: x[1], reverse=True)

print(rrf([["A", "C", "B", "E"], ["B", "D", "E", "F", "A"]]))`)}
${pc(['No normalisation or score calibration', 'Works for any number of retrievers / query variants (RAG-Fusion)', 'Robust, nearly parameter-free; built into Elasticsearch, OpenSearch, Weaviate, Qdrant, Azure AI Search'], ['Throws away score magnitude (a huge BM25 win counts like a small one)', 'Weighted RRF needs tuning anyway', 'Still needs a reranker for best precision'])}
`},

{ id: 'reranking', group: 'Retrieval', title: 'Reranking (cross-encoders & LLM rerankers)',
  tags: ['reranking', 'cross-encoder', 'cohere rerank', 'bge-reranker', 'monot5', 'llm reranker', 'two-stage retrieval'],
  summary: 'Retrieve wide with fast bi-encoders/BM25, then re-score the top candidates with a slower model that reads query and passage together.',
  related: ['hybrid-search', 'late-interaction', 'mmr', 'recommender-systems'],
  body: `
${flow(['Query', '', 'a'], '>', ['Stage 1: recall', 'hybrid top 50 to 200 (ms)', 'b'], '>', ['Stage 2: precision', 'cross-encoder scores each (query, passage) pair', 'c'], '>', ['Top 3 to 8', 'into the prompt', 'd'])}
${tbl(['Reranker type', 'How', 'Examples', 'Cost'], [
  ['Cross-encoder', 'Transformer reads [query; passage] → relevance score', 'bge-reranker-v2, mxbai-rerank, Jina reranker, ms-marco MiniLM', 'Low to medium'],
  ['Hosted rerank APIs', 'Same idea, managed', 'Cohere Rerank, Voyage rerank, Pinecone/Azure built-ins', 'Per search'],
  ['Late interaction', 'Token-level MaxSim', '<a href="#/t/late-interaction">ColBERT</a>', 'Low at query time'],
  ['LLM pointwise', 'Ask an LLM "rate relevance 0 to 10"', 'Any LLM', 'High'],
  ['LLM listwise', 'LLM orders a list of passages', 'RankGPT, RankZephyr', 'High, strong'],
])}
${code('python', `from sentence_transformers import CrossEncoder
reranker = CrossEncoder("BAAI/bge-reranker-v2-m3")          # multilingual cross-encoder

def rerank(query: str, candidates: list[str], top_n: int = 5):
    scores = reranker.predict([(query, c) for c in candidates], batch_size=32)   # reads each pair jointly
    order = sorted(range(len(candidates)), key=lambda i: -scores[i])[:top_n]
    return [(candidates[i], float(scores[i])) for i in order]`)}
<div class="callout"><b>Bonus: thresholds</b>Cross-encoder scores are comparable across queries far better than cosine scores, so you can drop chunks below a relevance threshold, returning "not found" instead of stuffing irrelevant context.</div>
`},

{ id: 'late-interaction', group: 'Retrieval', title: 'Late interaction: ColBERT & ColPali',
  tags: ['colbert', 'colpali', 'late interaction', 'maxsim', 'multi-vector', 'plaid'],
  summary: 'Keep one vector per token and match query tokens to their best document token (MaxSim): near cross-encoder quality at retrieval speed.',
  related: ['reranking', 'multimodal-rag', 'dense-retrieval'],
  body: `
<div class="formula">score(q, d) = Σ_{i ∈ query tokens}  max_{j ∈ doc tokens}  qᵢ · dⱼ          (MaxSim)</div>
${tbl(['', 'Bi-encoder', 'ColBERT (late interaction)', 'Cross-encoder'], [
  ['Doc representation', '1 vector', '1 vector per token (pre-computed)', 'None, computed per pair'],
  ['Interaction', 'None (single dot product)', 'Token-level, late (at query time)', 'Full attention, early'],
  ['Quality', 'Good', 'Very good, robust out-of-domain', 'Best'],
  ['Storage', 'Small', 'Large (mitigated by residual compression, PLAID)', 'n/a'],
])}
<p><b>ColPali / ColQwen</b> apply the same idea to page <i>images</i>: a vision-language model produces patch-level vectors for each document page, so you retrieve PDF pages directly from screenshots (no OCR or parsing) great for tables, charts and slides. Tools: RAGatouille, PyLate, Vespa, Qdrant multivectors, Weaviate.</p>
`},

{ id: 'mmr', group: 'Retrieval', title: 'Diversity: Maximal Marginal Relevance (MMR)',
  tags: ['mmr', 'diversity', 'maximal marginal relevance', 'redundancy', 'deduplication'],
  summary: 'Avoid filling the context with five near-identical chunks: pick results that are relevant AND different from what\'s already chosen.',
  related: ['reranking', 'hybrid-search', 'chunking'],
  body: `
${v('mmr')}
<div class="formula">MMR = argmax_{d ∈ R \\ S} [ λ · sim(q, d) − (1 − λ) · max_{s ∈ S} sim(d, s) ]
λ = 1 → pure relevance;   λ = 0 → pure diversity;   0.5 to 0.7 is typical</div>
<p>Useful when the corpus has duplicates (versions of the same policy, overlapping chunks, mirrored pages) or when the question benefits from multiple perspectives. Most vector store integrations expose <code>search_type="mmr"</code> with <code>fetch_k</code> (candidates) and <code>lambda_mult</code>.</p>
`},

{ id: 'query-transformation', group: 'Retrieval', title: 'Query transformation: rewriting, multi-query, RAG-Fusion, decomposition, step-back',
  tags: ['query rewriting', 'multi-query', 'rag fusion', 'query expansion', 'decomposition', 'step-back', 'conversational rag'],
  summary: 'The user\'s raw question is often a poor search query. Rewrite it, expand it into several queries, or decompose it.',
  related: ['hyde', 'rrf', 'iterative-rag', 'memory-rag'],
  body: `
${tbl(['Technique', 'Transforms', 'Example'], [
  ['Conversational rewrite (condense)', 'Follow-up + chat history → standalone query', '"and for Germany?" → "parental leave policy for employees in Germany"'],
  ['Query rewriting', 'Messy question → search-friendly query', 'Spelling, expand acronyms, add domain terms'],
  ['Multi-query', 'One question → 3 to 5 paraphrases; retrieve for each; union', 'Improves recall on ambiguous questions'],
  ['RAG-Fusion', 'Multi-query + <a href="#/t/rrf">RRF</a> to merge the ranked lists', 'Robust ranking across paraphrases'],
  ['Decomposition (least-to-most)', 'Complex question → sub-questions answered in sequence or parallel', '"Compare X and Y pricing" → "X pricing?", "Y pricing?"'],
  ['Step-back prompting', 'Ask a more general question first', '"Why did the 2022 Q3 churn spike?" → "What factors drive churn?"'],
  ['<a href="#/t/hyde">HyDE</a>', 'Question → hypothetical answer → embed that', 'Closes question/answer vocabulary gap'],
  ['Self-query / metadata extraction', 'Extract filters from natural language', '"policies updated after 2025 about travel" → filter: date &gt; 2025, topic = travel'],
  ['Routing', 'Pick which index/tool to query', 'HR question → HR index; numbers → SQL'],
])}
${code('python', `import json, anthropic
llm = anthropic.Anthropic()

def multi_query(question: str, n: int = 4) -> list[str]:
    prompt = (f"Write {n} different search queries that would find documents answering the question. "
              f"Vary vocabulary and angle. Return a JSON list of strings only.\\n\\nQuestion: {question}")
    out = llm.messages.create(model="claude-haiku-5-5", max_tokens=300, temperature=0.7,   # diversity wanted here
                              messages=[{"role": "user", "content": prompt}])
    return [question] + json.loads(out.content[0].text)          # keep the original query too

def rag_fusion(question, search, k=10):
    lists = [search(q, k=k) for q in multi_query(question)]       # each returns ranked doc ids
    return rrf(lists)[:k]                                         # rrf() from the RRF page`)}
`},

{ id: 'hyde', group: 'Retrieval', title: 'HyDE: Hypothetical Document Embeddings',
  tags: ['hyde', 'hypothetical document', 'query expansion', 'zero-shot retrieval'],
  summary: 'Ask the LLM to write a fake answer, embed it, and search with that vector, answers look more like answers than questions do.',
  related: ['query-transformation', 'dense-retrieval'],
  body: `
${v('seq', 'hyde')}
${code('python', `def hyde_search(question, k=8):
    fake = llm.messages.create(model="claude-haiku-5-5", max_tokens=200,
        messages=[{"role": "user", "content": f"Write a short passage that answers: {question}"}]).content[0].text
    v_fake = embedder.encode([fake], normalize_embeddings=True)[0]
    v_q = embedder.encode([question], normalize_embeddings=True)[0]
    q_vec = (v_fake + v_q) / 2                     # blending with the real query limits drift from a wrong guess
    return vector_index.search(q_vec, k=k)`)}
${pc(['Big gains for zero-shot / out-of-domain retrieval', 'No training needed'], ['Extra LLM call → latency & cost', 'Hallucinated specifics can pull in wrong docs', 'Less useful once embeddings are fine-tuned or with strong hybrid search'])}
`},

/* ====================== Advanced indexing ====================== */
{ id: 'parent-child', group: 'Advanced Indexing', title: 'Parent-child, small-to-big & sentence-window retrieval',
  tags: ['parent document retriever', 'small to big', 'sentence window', 'auto-merging', 'hierarchical chunks'],
  summary: 'Index small units for precise matching, but hand the LLM the larger parent section for context.',
  related: ['chunking', 'raptor', 'contextual-retrieval'],
  body: `
${flow(['Document', '', 'a'], '>', ['Parent chunks', '~2000 tokens, stored by id', 'b'], '>', ['Child chunks', '~200 tokens, embedded, point to parent', 'c'], '>', ['Search children', '', 'd'], '>', ['Return parents', 'deduplicated', 'e'])}
${tbl(['Variant', 'Retrieve on', 'Return'], [
  ['Parent document retriever', 'Small child chunks', 'Their parent chunk/section'],
  ['Sentence-window', 'Single sentences', 'Sentence ± N neighbouring sentences'],
  ['Auto-merging (hierarchical)', 'Leaf chunks', 'Merge into the parent if most of its children were retrieved'],
  ['Multi-vector', 'Summaries, hypothetical questions, or titles of a chunk', 'The original full chunk'],
])}
${code('python', `# Multi-vector "hypothetical questions" index: embed questions, return the source chunk
for chunk_id, text in chunks.items():
    qs = generate_questions(text, n=3)              # LLM: "What 3 questions does this passage answer?"
    for q in qs:
        index.add(vector=embed(q), payload={"chunk_id": chunk_id})
# At query time: user question ~ generated question (question-to-question similarity is high)
hits = index.search(embed(user_q), k=10)
context = [chunks[h.payload["chunk_id"]] for h in dedupe(hits)]`)}
`},

{ id: 'contextual-retrieval', group: 'Advanced Indexing', title: 'Contextual retrieval & contextual chunk headers',
  tags: ['contextual retrieval', 'contextual embeddings', 'contextual bm25', 'chunk headers', 'anthropic', 'prompt caching'],
  summary: 'Before indexing, prepend a short LLM-generated explanation of where each chunk sits in its document, so isolated chunks keep their meaning.',
  related: ['chunking', 'parent-child', 'reranking', 'context-window'],
  body: `
<p>Problem: a chunk like <i>"The company\'s revenue grew by 3% over the previous quarter."</i> doesn\'t say which company or quarter. Embedding and BM25 both miss it for "ACME Q2 2023 revenue growth".</p>
${flow(['Whole document + chunk', '', 'a'], '>', ['LLM (cheap, cached doc prefix)', '"situate this chunk within the document"', 'b'], '>', ['Context sentence', '"From ACME\'s Q2 2023 SEC filing; previous quarter revenue $314M."', 'c'], '>', ['Index context + chunk', 'both embeddings and BM25', 'd'])}
<p>Anthropic\'s published experiments (2024) reported that contextual embeddings cut failed retrievals (top-20) by about 35%, contextual embeddings + contextual BM25 by about 49%, and adding reranking on top by about 67%.</p>
${code('python', `CONTEXT_PROMPT = """<document>
{doc}
</document>
Here is a chunk from the document:
<chunk>
{chunk}
</chunk>
Give a short succinct context (1-2 sentences) to situate this chunk within the overall document
for the purposes of improving search retrieval. Answer only with the context."""

def contextualize(doc: str, chunk: str) -> str:
    # The document goes FIRST so it forms a cacheable prefix: each extra chunk costs only the chunk tokens
    out = llm.messages.create(model="claude-haiku-5-5", max_tokens=120,
                              messages=[{"role": "user", "content": CONTEXT_PROMPT.format(doc=doc, chunk=chunk)}])
    return out.content[0].text.strip() + "\\n\\n" + chunk`)}
<p>Cheaper relative: <b>contextual chunk headers</b>: deterministically prepend document title + section path ("Annual Report 2025 › Risk › FX exposure") to every chunk.</p>
`},

{ id: 'raptor', group: 'Advanced Indexing', title: 'RAPTOR: recursive summarisation trees',
  tags: ['raptor', 'tree', 'hierarchical summarization', 'clustering', 'collapsed tree', 'long documents'],
  summary: 'Cluster chunks, summarise each cluster, cluster the summaries, repeat, then retrieve from all levels of the tree.',
  related: ['parent-child', 'graph-rag', 'kmeans', 'clustering'],
  body: `
${flow(['Leaf chunks', 'level 0', 'a'], '>', ['Embed + cluster', 'UMAP + Gaussian mixtures (soft)', 'b'], '>', ['LLM summaries', 'level 1 nodes', 'c'], '>', ['Repeat', 'until one root', 'd'], '>', ['Index all nodes', 'collapsed tree', 'e'])}
<ul><li><b>Collapsed-tree retrieval</b> (best in the paper): put leaves and summaries of all levels in one index and run normal top-k: the question\'s granularity picks the level automatically.</li><li><b>Tree traversal</b>: start at the root, descend into the most similar children.</li><li>Shines on questions that need a synthesis of many passages ("What is the main conflict of the novel?") where flat top-k finds only fragments.</li></ul>
${pc(['Multi-granularity: themes and details', 'Works with any retriever', 'Big gains on long-document QA'], ['Indexing cost: many LLM summary calls', 'Re-building on document updates', 'Summaries can introduce errors'])}
`},

/* ====================== Architectures ====================== */
{ id: 'advanced-rag', group: 'RAG Architectures', title: 'Advanced RAG: pre-, in- and post-retrieval optimisation',
  tags: ['advanced rag', 'pre-retrieval', 'post-retrieval', 'compression', 'pipeline'],
  summary: 'The production-grade linear pipeline: better queries in, better candidates, better ordering and compression before generation.',
  related: ['naive-rag', 'modular-rag', 'hybrid-search', 'reranking', 'query-transformation'],
  body: `
<div class="diagram col">
${flow(['Pre-retrieval', 'query rewrite · routing · metadata filters · HyDE', 'a'], '>', ['Retrieval', 'hybrid (α / RRF) · multi-index · parent-child', 'b'], '>', ['Post-retrieval', 'rerank · threshold · MMR · dedupe · compress · reorder', 'c'], '>', ['Generation', 'citations · abstain · structured output', 'd'])}
</div>
${tbl(['Stage', 'Technique', 'Why'], [
  ['Indexing', 'Good parsing, structure-aware chunking, contextual headers, metadata', 'Retrieval can\'t find what was never indexed well'],
  ['Pre-retrieval', 'Rewrite, multi-query, decomposition, self-query filters', 'Match the user\'s intent to the index vocabulary'],
  ['Retrieval', 'Hybrid search, fine-tuned embeddings, multi-vector', 'Recall'],
  ['Post-retrieval', 'Cross-encoder rerank, relevance threshold', 'Precision'],
  ['Post-retrieval', 'Context compression (LLMLingua, extractive sentence selection)', 'Fewer tokens, less distraction'],
  ['Post-retrieval', 'Reorder: most relevant at start and end', 'Mitigates lost-in-the-middle'],
  ['Generation', 'Cite-or-abstain prompting, answer + quote', 'Faithfulness, auditability'],
])}
`},

{ id: 'modular-rag', group: 'RAG Architectures', title: 'Modular RAG: routing, loops and decisions',
  tags: ['modular rag', 'routing', 'orchestration', 'langgraph', 'llamaindex', 'flow'],
  summary: 'RAG as composable modules wired into a graph with conditional edges: the framework behind corrective, adaptive and agentic variants.',
  related: ['advanced-rag', 'crag', 'adaptive-rag', 'agentic-rag', 'agent-frameworks'],
  body: `
<p>Instead of one fixed line, Modular RAG treats search, rewrite, rerank, grade, generate, verify and memory as interchangeable modules and connects them with <b>control flow</b>: routing (choose a path), scheduling (decide when to retrieve), loops (retrieve again), and fusion (combine paths).</p>
${tbl(['Flow pattern', 'Example'], [['Linear', 'Advanced RAG'], ['Conditional', 'Router: SQL vs vector vs web'], ['Branching', 'Multi-query in parallel → fuse'], ['Loop', 'Retrieve → grade → (rewrite → retrieve) until good'], ['Agentic', 'LLM decides the next module each step']])}
${code('python', `# LangGraph sketch of a corrective loop (state machine with conditional edges)
from langgraph.graph import StateGraph, END
from typing import TypedDict

class S(TypedDict):
    question: str; docs: list; answer: str; tries: int

def retrieve(s):   return {"docs": hybrid_search(s["question"]), "tries": s.get("tries", 0) + 1}
def grade(s):      return {"docs": [d for d in s["docs"] if is_relevant(s["question"], d)]}
def rewrite(s):    return {"question": rewrite_query(s["question"])}
def generate(s):   return {"answer": generate_answer(s["question"], s["docs"])}

def route(s):
    if s["docs"]:            return "generate"
    if s["tries"] >= 3:      return "generate"          # stop looping: answer "not found" gracefully
    return "rewrite"

g = StateGraph(S)
for name, fn in [("retrieve", retrieve), ("grade", grade), ("rewrite", rewrite), ("generate", generate)]:
    g.add_node(name, fn)
g.set_entry_point("retrieve")
g.add_edge("retrieve", "grade")
g.add_conditional_edges("grade", route, {"generate": "generate", "rewrite": "rewrite"})
g.add_edge("rewrite", "retrieve")
g.add_edge("generate", END)
app = g.compile()`)}
`},

{ id: 'crag', group: 'RAG Architectures', title: 'Corrective RAG (CRAG)',
  tags: ['crag', 'corrective rag', 'retrieval evaluator', 'web search fallback', 'knowledge refinement'],
  summary: 'A lightweight evaluator grades retrieved documents; depending on confidence the system refines them, replaces them with web search, or both.',
  related: ['self-rag', 'adaptive-rag', 'modular-rag', 'hallucination'],
  body: `
${v('seq', 'crag')}
${tbl(['Evaluator verdict', 'Action'], [
  ['<b>Correct</b> (at least one doc highly relevant)', 'Knowledge refinement: split docs into "strips", keep relevant strips, recompose'],
  ['<b>Incorrect</b> (all docs below threshold)', 'Discard; rewrite query; use web search results instead'],
  ['<b>Ambiguous</b>', 'Combine refined internal knowledge + web results'],
])}
<p>Original paper (Yan et al., 2024) used a fine-tuned T5-large as the retrieval evaluator; practical implementations often use an LLM grader with a yes/no relevance prompt, or a cross-encoder score threshold.</p>
${code('python', `GRADER = """Is the document relevant to the question? Consider keywords and meaning.
Question: {q}
Document: {d}
Answer with one word: yes or no."""

def crag(question):
    docs = hybrid_search(question, k=8)
    graded = [d for d in docs if llm_yes_no(GRADER.format(q=question, d=d.text))]
    if len(graded) == 0:                                    # Incorrect -> go external
        context = web_search(rewrite_for_web(question))
    elif len(graded) < len(docs) // 2:                      # Ambiguous -> both
        context = graded + web_search(rewrite_for_web(question))
    else:                                                   # Correct -> keep the relevant ones
        context = graded
    return generate_answer(question, context)`)}
${pc(['Robust to retrieval failures', 'Plug-and-play around any retriever', 'Clear, debuggable decision points'], ['Extra grader calls → latency/cost', 'Web fallback may be unacceptable for private/regulated use, replace with "ask a clarifying question" or "abstain"'])}
`},

{ id: 'self-rag', group: 'RAG Architectures', title: 'Self-RAG (self-reflective RAG)',
  tags: ['self-rag', 'reflection tokens', 'critique', 'isrel', 'issup', 'isuse', 'adaptive retrieval'],
  summary: 'A model trained to emit reflection tokens: decide whether to retrieve, judge each passage\'s relevance, check its own support, and rate usefulness.',
  related: ['crag', 'adaptive-rag', 'hallucination', 'reasoning-models'],
  body: `
${v('seq', 'selfRag')}
${tbl(['Reflection token', 'Question it answers', 'Values'], [
  ['Retrieve', 'Do I need external knowledge now?', 'yes / no / continue'],
  ['IsRel', 'Is this passage relevant?', 'relevant / irrelevant'],
  ['IsSup', 'Is my generated segment supported by the passage?', 'fully / partially / no support'],
  ['IsUse', 'Is the response useful for the query?', '1 to 5'],
])}
<p>Asai et al. (2023) trained a critic model to label data with these tokens, then trained the generator to produce them inline. At inference, segment-level beam search ranks candidates by a weighted sum of critique probabilities, weights can be tuned to favour citation precision vs. completeness <i>without retraining</i>.</p>
<div class="callout"><b>Without fine-tuning</b>Most teams implement "Self-RAG-style" flows with prompting: an LLM call decides if retrieval is needed, a grader checks relevance, and a hallucination checker verifies the answer is grounded, retrying generation if not (LangGraph has reference implementations).</div>
`},

{ id: 'adaptive-rag', group: 'RAG Architectures', title: 'Adaptive RAG (query-complexity routing)',
  tags: ['adaptive rag', 'routing', 'query classifier', 'complexity', 'cost optimization'],
  summary: 'Classify each query\'s complexity and pick the cheapest strategy that can answer it: no retrieval, single-step, or multi-step.',
  related: ['self-rag', 'crag', 'iterative-rag', 'semantic-cache'],
  body: `
${v('seq', 'adaptiveRag')}
<p>Jeong et al. (2024) trained a small classifier (T5) to label queries as A (no retrieval), B (single-step) or C (multi-step), with labels derived automatically from which strategy actually answered correctly. Practical variants use an LLM router with few-shot examples, or route by <b>source</b> (vector index vs SQL vs web vs "answer directly").</p>
${code('python', `ROUTER = """Classify the user question.
A: general knowledge, no company documents needed
B: answerable from ONE lookup in the company knowledge base
C: needs combining several documents or several steps
Question: {q}
Reply with A, B or C only."""

def adaptive(q):
    route = llm_one_word(ROUTER.format(q=q))
    if route == "A":  return llm_answer(q)                       # cheapest path
    if route == "B":  return rag_answer(q, hybrid_search(q))
    return agentic_rag(q, max_steps=5)                           # most capable, most expensive`)}
`},

{ id: 'iterative-rag', group: 'RAG Architectures', title: 'Iterative & multi-hop RAG: IRCoT, FLARE, ITER-RETGEN',
  tags: ['iterative rag', 'multi-hop', 'ircot', 'flare', 'active retrieval', 'iter-retgen'],
  summary: 'Retrieve repeatedly while reasoning: each step\'s partial answer or uncertainty decides what to look up next.',
  related: ['agentic-rag', 'query-transformation', 'react-agent'],
  body: `
<p>Multi-hop question: <i>"Which university did the CEO of the company that acquired DeepMind attend?"</i>: the second lookup depends on the first answer, so one retrieval can\'t work.</p>
${tbl(['Method', 'Trigger for next retrieval'], [
  ['IRCoT (interleaving retrieval with CoT)', 'Each new chain-of-thought sentence becomes the next query'],
  ['FLARE (forward-looking active retrieval)', 'Generate the next sentence tentatively; if any token has low probability, retrieve using that sentence and regenerate'],
  ['ITER-RETGEN', 'Alternate full retrieval and generation; each answer improves the next query'],
  ['Self-Ask', 'Model asks explicit follow-up questions, each answered by search'],
  ['Decomposition', 'Plan sub-questions up front, answer sequentially'],
])}
${v('seq', 'react')}
`},

{ id: 'agentic-rag', group: 'RAG Architectures', title: 'Agentic RAG',
  tags: ['agentic rag', 'agent', 'tool use', 'planning', 'multi-source', 'router agent', 'deep research'],
  summary: 'Retrieval becomes a set of tools an agent can call, in any order, as many times as needed, with planning and self-reflection.',
  related: ['agent-patterns', 'react-agent', 'mcp-overview', 'modular-rag', 'multi-agent'],
  body: `
${v('seq', 'agenticRag')}
${tbl(['Architecture', 'Description'], [
  ['Single router agent', 'Chooses which retriever/tool to call (vector, SQL, web, API)'],
  ['ReAct retrieval agent', 'Loop of think → search → read → think until it can answer'],
  ['Plan-and-execute', 'Planner writes sub-questions, executor answers each with tools, synthesiser combines'],
  ['Multi-agent', 'Specialists per source/domain coordinated by an orchestrator'],
  ['Deep-research agents', 'Long-running: dozens of searches, reading full pages, writing a cited report'],
])}
<h2>Tools typically exposed</h2>
<p><code>search_docs(query, filters)</code> · <code>read_document(id, section)</code> · <code>keyword_grep(pattern)</code> · <code>run_sql(query)</code> · <code>web_search(query)</code> · <code>list_sources()</code>: increasingly exposed as <a href="#/t/mcp-overview">MCP servers</a> so any agent can reuse them.</p>
${pc(['Handles heterogeneous sources and multi-hop questions', 'Can verify and fill gaps on its own', 'Same agent reusable across many tasks'], ['Latency (many sequential calls) and cost', 'Harder to evaluate and debug, trace everything', 'Failure modes: loops, wrong tool, premature answers → step limits, budgets, tool-selection evals'])}
`},

{ id: 'graph-rag', group: 'RAG Architectures', title: 'GraphRAG & LightRAG',
  tags: ['graphrag', 'knowledge graph', 'lightrag', 'community detection', 'leiden', 'global search', 'local search', 'kg rag'],
  summary: 'Extract entities and relations into a knowledge graph, summarise communities, and answer both local (entity) and global (theme) questions.',
  related: ['graph-db', 'raptor', 'gnn', 'text-to-sql'],
  body: `
${v('seq', 'graphRag')}
${tbl(['Query mode', 'Good for', 'How'], [
  ['Local search', '"What does supplier X provide and to whom?"', 'Match entities → neighbourhood (relations, claims) + linked text chunks'],
  ['Global search', '"What are the top themes across all incident reports?"', 'Map-reduce over community summaries at a chosen hierarchy level'],
  ['DRIFT search', 'Mixed questions', 'Start from community context, generate follow-ups, drill down locally'],
  ['Basic', 'Fallback', 'Plain vector search over chunks'],
])}
<h2>Family of graph-based RAG</h2>
<ul><li><b>Microsoft GraphRAG</b> (2024): LLM extraction, Leiden communities, hierarchical summaries.</li><li><b>LightRAG</b>: lighter indexing, dual-level retrieval (low-level entities + high-level themes/keywords), incremental updates.</li><li><b>KG-RAG / text-to-Cypher</b>: an LLM writes graph queries against an existing curated knowledge graph.</li><li><b>Hybrid graph + vector</b>: vector search finds entry nodes, graph traversal expands (Neo4j, FalkorDB, Memgraph integrations).</li></ul>
${pc(['Answers corpus-wide "sensemaking" questions', 'Explicit, auditable relationships', 'Great for multi-hop entity questions'], ['Indexing is expensive (LLM reads everything)', 'Extraction errors propagate', 'Overkill for simple lookup QA'])}
`},

{ id: 'text-to-sql', group: 'RAG Architectures', title: 'Structured RAG: text-to-SQL & table QA',
  tags: ['text-to-sql', 'nl2sql', 'structured data', 'table qa', 'semantic layer', 'analytics agent'],
  summary: 'When the answer lives in tables, don\'t embed rows, let the model write a query, execute it safely, and explain the result.',
  related: ['relational-db', 'agentic-rag', 'vectorless-rag', 'guardrails'],
  body: `
${flow(['Question', '"Revenue by region last quarter?"', 'a'], '>', ['Schema retrieval', 'relevant tables, columns, descriptions, sample values', 'b'], '>', ['LLM writes SQL', 'few-shot examples', 'c'], '>', ['Validate & execute', 'read-only, row limits, timeout', 'd'], '>', ['Answer + table/chart', 'show the SQL too', 'e'])}
${code('python', `import sqlglot

ALLOWED_TABLES = {"sales", "regions", "products"}

def safe_sql(sql: str) -> str:
    tree = sqlglot.parse_one(sql, dialect="postgres")
    if tree.key != "select":                                   # read-only: reject INSERT/UPDATE/DROP...
        raise ValueError("Only SELECT statements are allowed")
    tables = {t.name for t in tree.find_all(sqlglot.exp.Table)}
    if not tables <= ALLOWED_TABLES:                           # allow-list, never deny-list
        raise ValueError(f"Table not allowed: {tables - ALLOWED_TABLES}")
    if not tree.args.get("limit"):
        tree = tree.limit(1000)                                # bound result size for the LLM context
    return tree.sql(dialect="postgres")
# Execute with a read-only DB role and a statement timeout as a second line of defence.`)}
<ul><li>Give the model a <b>semantic layer</b>: table/column descriptions, business definitions ("active customer = …"), join paths.</li><li>Retrieve similar past question→SQL pairs as few-shot examples.</li><li>Self-correction loop: feed SQL errors back to the model.</li><li>Evaluate on execution accuracy (results match), not SQL string match. Benchmarks: Spider, BIRD.</li></ul>
`},

{ id: 'multimodal-rag', group: 'RAG Architectures', title: 'Multimodal RAG',
  tags: ['multimodal rag', 'colpali', 'images', 'tables', 'charts', 'vision language model', 'clip'],
  summary: 'Retrieve and reason over images, charts, tables, slides and scanned pages, not just text.',
  related: ['late-interaction', 'vit-multimodal', 'document-parsing'],
  body: `
${tbl(['Strategy', 'Index', 'Generate with'], [
  ['Text-ify everything', 'OCR + VLM captions/descriptions of images & tables as text chunks', 'Text LLM'],
  ['Shared embedding space', 'CLIP/SigLIP-style embeddings of images and text', 'VLM with retrieved images'],
  ['Page-image retrieval', 'ColPali/ColQwen multi-vectors of page screenshots', 'VLM reads the retrieved page images directly'],
  ['Hybrid', 'Text chunks + linked original images/tables', 'VLM gets text and the original visual'],
])}
<div class="callout good"><b>When page-image retrieval wins</b>Financial reports, slide decks, engineering drawings, infographics, anywhere layout and visuals carry meaning that parsing loses. Cost: more storage (multi-vector) and VLM tokens per page image.</div>
`},

{ id: 'vectorless-rag', group: 'RAG Architectures', title: 'Vectorless RAG',
  tags: ['vectorless rag', 'pageindex', 'reasoning based retrieval', 'tree search', 'no embeddings', 'bm25 rag', 'grep', 'agentic search'],
  summary: 'Retrieval without embeddings: LLM reasoning over a document\'s table-of-contents tree, keyword search, SQL, graphs, or an agent with grep.',
  related: ['vectorless-stores', 'text-to-sql', 'graph-rag', 'cag', 'agentic-rag'],
  body: `
${v('seq', 'pageIndex')}
<h2>Why go vectorless?</h2>
<ul><li><b>Similarity ≠ relevance</b>: the passage most <i>similar</i> to a question is often not the one that <i>answers</i> it, especially in professional documents where many sections share vocabulary.</li><li><b>Chunking destroys structure</b>: cross-references ("see Note 14"), tables and section hierarchy get lost.</li><li><b>Explainability</b>: a reasoning path through the ToC ("§3 Financial Statements → 3.5 Debt") is auditable; a cosine score is not.</li><li><b>No embedding infrastructure</b> to maintain or re-index.</li></ul>
${tbl(['Vectorless approach', 'How', 'Best for'], [
  ['Tree/ToC reasoning (PageIndex-style)', 'Build a hierarchical index (titles, summaries, page ranges); LLM navigates it like a human reading the contents page', 'Long structured documents: 10-Ks, regulations, contracts, manuals'],
  ['Keyword (BM25) RAG', 'Inverted index only', 'Exact terminology, codes, logs'],
  ['Agentic file search', 'Agent with grep/glob/read tools explores files iteratively', 'Codebases, docs folders, wikis'],
  ['Text-to-SQL', 'Query structured data', 'Numbers and aggregates'],
  ['Knowledge-graph queries', 'Cypher/SPARQL', 'Relationship questions'],
  ['Long context / CAG', 'Load everything', 'Small corpora'],
])}
${code('python', `import json

# Minimal tree-search retriever: the LLM picks which ToC nodes to open, level by level.
def tree_search(question: str, node: dict, depth: int = 0, max_depth: int = 4) -> list[dict]:
    children = node.get("nodes", [])
    if not children or depth == max_depth:
        return [node]                                           # leaf: return its page range to read
    menu = [{"id": c["id"], "title": c["title"], "summary": c.get("summary", "")} for c in children]
    prompt = (f"Question: {question}\\nSections: {json.dumps(menu)}\\n"
              "Which section ids most likely contain the answer? Return a JSON list (max 2 ids, [] if none).")
    picked = json.loads(llm_text(prompt))
    hits = []
    for c in children:
        if c["id"] in picked:
            hits += tree_search(question, c, depth + 1, max_depth)   # descend only into chosen branches
    return hits

# pages = [read_pages(n["pages"]) for n in tree_search(q, toc_tree)] -> answer with page citations`)}
${pc(['Follows document logic & cross-references; explainable path', 'No chunking/embedding pipeline', 'Strong on structured professional documents'], ['Several sequential LLM calls → latency & cost per query', 'Depends on good document structure / ToC generation', 'Doesn\'t scale to millions of small heterogeneous docs, combine with a first-stage search there'])}
`},

{ id: 'cag', group: 'RAG Architectures', title: 'Cache-Augmented Generation (CAG) & long-context vs RAG',
  tags: ['cag', 'cache augmented generation', 'long context', 'prompt caching', 'kv cache', 'no retrieval'],
  summary: 'If the whole knowledge base fits in the context window, preload it once, cache it, and skip retrieval entirely.',
  related: ['context-window', 'kv-cache', 'vectorless-rag', 'semantic-cache'],
  body: `
${flow(['Small, stable corpus', 'e.g. 50 to 500 pages', 'a'], '>', ['Preload into context', 'once', 'b'], '>', ['Cache prefix / KV', 'provider prompt cache or self-hosted KV cache', 'c'], '>', ['Each question', 'appended after cached prefix', 'd'])}
${tbl(['', 'RAG', 'CAG / long context'], [
  ['Corpus size', 'Unlimited', 'Must fit the window (and stay affordable)'],
  ['Retrieval errors', 'Possible (missed chunk)', 'None; everything is present'],
  ['Freshness', 'Incremental index updates', 'Re-cache on change'],
  ['Per-query cost', 'Small context', 'Large context (cheap when cached)'],
  ['Cross-document reasoning', 'Limited to retrieved chunks', 'Full'],
  ['Weakness', 'Pipeline complexity', 'Lost-in-the-middle, latency of huge prefill, cost without caching'],
])}
<div class="callout"><b>Hybrid in practice</b>Use RAG to select a few <i>whole documents</i> (not tiny chunks), then put them fully in a long context. You get retrieval\'s scale with long-context\'s coherence.</div>
`},

{ id: 'speculative-rag', group: 'RAG Architectures', title: 'Speculative RAG',
  tags: ['speculative rag', 'drafter', 'verifier', 'parallel drafts', 'latency'],
  summary: 'Small specialist "drafter" models each write an answer from a different subset of documents in parallel; a large model verifies and picks the best.',
  related: ['llm-serving', 'self-rag', 'reranking'],
  body: `
${flow(['Retrieved docs', '', 'a'], '>', ['Cluster into subsets', 'diverse perspectives', 'b'], '>', ['Drafters (small LMs)', 'draft + rationale per subset, in parallel', 'c'], '>', ['Verifier (large LM)', 'scores drafts by confidence', 'd'], '>', ['Best answer', '', 'e'])}
<p>Proposed by Wang et al. (2024). Benefits: each drafter reads few documents (shorter contexts, less position bias), drafting runs in parallel, and the expensive model only verifies, reported gains in both accuracy and latency on knowledge-intensive QA benchmarks. Analogous to speculative decoding, but at the answer level.</p>
`},

{ id: 'memory-rag', group: 'RAG Architectures', title: 'Conversational & memory-augmented RAG',
  tags: ['memory', 'conversational rag', 'chat history', 'long-term memory', 'mem0', 'personalization'],
  summary: 'Retrieval over the conversation itself and over long-term user/agent memories, not only over documents.',
  related: ['agent-memory', 'query-transformation', 'agentic-rag'],
  body: `
${tbl(['Memory', 'Stored as', 'Retrieved by'], [
  ['Short-term (thread)', 'Recent turns, rolling summary', 'Always included / summarised when long'],
  ['Long-term semantic', 'Facts & preferences ("prefers concise answers", "works on retina imaging")', 'Similarity to current message'],
  ['Episodic', 'Past interactions/tasks and outcomes', 'Similarity + recency'],
  ['Procedural', 'Learned instructions / playbooks', 'Task type'],
])}
<p>Key steps: <b>condense</b> follow-up questions using history before retrieval; <b>write</b> memories selectively (extraction step); <b>update/forget</b> contradicting or stale memories; respect privacy (user-visible, deletable memories). Tools: Mem0, Zep, Letta (MemGPT), LangGraph stores. See <a href="#/t/agent-memory">agent memory</a>.</p>
`},

/* ====================== Evaluation & production ====================== */
{ id: 'rag-eval', group: 'Evaluation & Production', title: 'Evaluating RAG: retrieval metrics, RAGAS & the RAG triad',
  tags: ['rag evaluation', 'ragas', 'faithfulness', 'context precision', 'context recall', 'answer relevancy', 'ndcg', 'mrr', 'recall@k', 'trulens'],
  summary: 'Measure retrieval and generation separately. Toggle relevance below to see how each ranking metric reacts.',
  related: ['llm-eval', 'metrics', 'hallucination', 'rag-production'],
  body: `
${v('retrievalMetrics')}
<h2>Retrieval metrics (need labelled relevant chunks)</h2>
${tbl(['Metric', 'Meaning'], [['Recall@k', 'Share of all relevant items found in the top k: the key metric for RAG (missing evidence can\'t be recovered)'], ['Precision@k', 'Share of top k that is relevant (noise in the prompt)'], ['Hit rate@k', 'Was at least one relevant item in the top k?'], ['MRR', '1 / rank of first relevant item'], ['nDCG@k', 'Graded relevance with log position discount'], ['MAP', 'Mean of average precision over queries']])}
<h2>End-to-end metrics (RAGAS-style, LLM-judged)</h2>
${tbl(['Metric', 'Question it answers', 'Needs reference answer?'], [
  ['Faithfulness / groundedness', 'Are all claims in the answer supported by the retrieved context?', 'No'],
  ['Answer relevancy', 'Does the answer address the question?', 'No'],
  ['Context precision', 'Are relevant chunks ranked above irrelevant ones?', 'Yes (or judge)'],
  ['Context recall', 'Does the context contain everything the reference answer needs?', 'Yes'],
  ['Answer correctness', 'Does the answer match the reference?', 'Yes'],
])}
<p>The <b>RAG triad</b> (TruLens): context relevance (query ↔ context), groundedness (context ↔ answer), answer relevance (query ↔ answer). Failing groundedness → hallucination; failing context relevance → retrieval problem.</p>
${code('python', `# Build a test set from your own corpus: synthetic questions + human spot-check
from ragas import evaluate
from ragas.metrics import faithfulness, answer_relevancy, context_precision, context_recall
from datasets import Dataset

ds = Dataset.from_dict({
    "question":     ["How long is the warranty?"],
    "answer":       [rag_answer("How long is the warranty?")],
    "contexts":     [[c.text for c in hybrid_search("How long is the warranty?")]],
    "ground_truth": ["24 months from the date of purchase."],
})
print(evaluate(ds, metrics=[faithfulness, answer_relevancy, context_precision, context_recall]))
# Run this on every change to chunking, embeddings, alpha, k, reranker or prompt.`)}
`},

{ id: 'rag-production', group: 'Evaluation & Production', title: 'RAG in production: checklist & failure modes',
  tags: ['production', 'rag ops', 'freshness', 'incremental indexing', 'acl', 'monitoring', 'checklist', 'failure modes'],
  summary: 'What separates a demo from a system people trust: freshness, permissions, observability, evaluation and graceful failure.',
  related: ['rag-eval', 'llm-system-design', 'metadata-filtering', 'guardrails'],
  body: `
<h2>Checklist</h2>
${tbl(['Area', 'Do'], [
  ['Ingestion', 'Event-driven or scheduled sync; incremental updates by content hash; delete propagation; parse failures alerted'],
  ['Versioning', 'Store doc version/date; prefer latest; show dates in citations'],
  ['Permissions', 'Sync ACLs from source systems; filter at retrieval; test with "forbidden doc" canaries'],
  ['Retrieval', 'Hybrid + rerank; relevance threshold; k tuned by eval; per-source routing'],
  ['Generation', 'Cite-or-abstain; quote spans; structured output where possible; language matching'],
  ['Evaluation', 'Golden set in CI; online feedback; periodic human review of low-confidence answers'],
  ['Observability', 'Trace query → rewritten query → retrieved ids/scores → prompt → answer → feedback'],
  ['Security', 'Treat retrieved text as untrusted (indirect prompt injection); PII redaction; tenant isolation'],
  ['Cost/latency', 'Cache embeddings & frequent answers; prompt caching; small models for grading/rewriting'],
])}
<h2>Seven classic failure points</h2>
<ol><li><b>Missing content</b>: the answer is not in the corpus → detect and say so.</li><li><b>Missed top-ranked documents</b>: relevant doc ranked too low → hybrid, rerank, larger k.</li><li><b>Not in context</b>: retrieved but cut during consolidation → smarter context assembly.</li><li><b>Not extracted</b>: in context but model ignored it → less noise, better prompt.</li><li><b>Wrong format</b>: tables/lists ignored → structured output.</li><li><b>Incorrect specificity</b>: too vague or too detailed → prompt for the audience.</li><li><b>Incomplete</b>: partial answer from several sources → decomposition / agentic RAG.</li></ol>
`},
]);
})();
