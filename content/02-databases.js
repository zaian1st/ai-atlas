(function () {
const { v, pc, tbl, code, flow } = ATLAS;
ATLAS.add('rag', [

/* ====================== Fundamentals ====================== */
{ id: 'db-overview', group: 'Database Fundamentals', title: 'The database landscape: every type at a glance',
  tags: ['database', 'sql', 'nosql', 'comparison', 'polyglot persistence'],
  summary: 'Relational, document, key-value, wide-column, graph, time-series, search, columnar/OLAP and vector stores, what each is built for.',
  related: ['relational-db', 'vector-db', 'search-engine', 'graph-db', 'db-acid-base'],
  body: `
<h2>Choose by access pattern, not by hype</h2>
${tbl(['Type', 'Data model', 'Query style', 'Strengths', 'Examples', 'Role in AI systems'], [
  ['<a href="#/t/relational-db">Relational (OLTP)</a>', 'Tables, rows, foreign keys', 'SQL, joins, transactions', 'Integrity, ACID, ad-hoc queries', 'PostgreSQL, MySQL, SQL Server, Oracle', 'App data, users, permissions, text-to-SQL targets, pgvector'],
  ['<a href="#/t/document-db">Document</a>', 'JSON/BSON documents', 'Filter on fields, aggregation pipelines', 'Flexible schema, nested data', 'MongoDB, Couchbase, Firestore, CosmosDB', 'Chat histories, agent state, parsed documents'],
  ['<a href="#/t/key-value-db">Key-value</a>', 'key → blob', 'GET/SET by key', 'Sub-ms latency, simple scaling', 'Redis, Valkey, DynamoDB, etcd', 'Caches, sessions, rate limits, semantic cache'],
  ['<a href="#/t/wide-column">Wide-column</a>', 'Partition key → sorted columns', 'Key + range scans', 'Massive write throughput', 'Cassandra, ScyllaDB, HBase, Bigtable', 'Event logs, feature stores, telemetry'],
  ['<a href="#/t/graph-db">Graph</a>', 'Nodes + edges + properties', 'Traversals (Cypher, Gremlin, SPARQL)', 'Multi-hop relationships', 'Neo4j, Neptune, Memgraph, TigerGraph', 'Knowledge graphs, <a href="#/t/graph-rag">GraphRAG</a>'],
  ['<a href="#/t/time-series">Time-series</a>', '(timestamp, series, value)', 'Windowed aggregates, downsampling', 'Compression, retention', 'TimescaleDB, InfluxDB, Prometheus', 'Monitoring, sensor data for ML'],
  ['<a href="#/t/olap-warehouse">Columnar / OLAP</a>', 'Columns, partitions', 'Analytical SQL over billions of rows', 'Fast scans & aggregates', 'Snowflake, BigQuery, ClickHouse, Databricks, DuckDB', 'Training data, analytics agents'],
  ['<a href="#/t/search-engine">Search engine</a>', 'Inverted index', 'Full-text, BM25, facets', 'Keyword relevance, highlighting', 'Elasticsearch, OpenSearch, Solr, Typesense, Meilisearch', 'Sparse retrieval leg of <a href="#/t/hybrid-search">hybrid search</a>'],
  ['<a href="#/t/vector-db">Vector</a>', 'Vectors + metadata', 'k-nearest-neighbour similarity', 'Semantic search at scale', 'Pinecone, Qdrant, Weaviate, Milvus, Chroma, pgvector, LanceDB', 'Dense retrieval for RAG, recommendations, dedup'],
  ['Object / blob store', 'Files by key', 'PUT/GET objects', 'Cheap, durable, infinite', 'S3, GCS, Azure Blob, MinIO', 'Raw documents, model weights, datasets, data lakes'],
])}
<div class="callout"><b>Polyglot persistence</b>Real systems combine several stores. A typical RAG product: Postgres (users, ACLs, metadata) + object store (source files) + a vector index + a keyword index (or one engine that does both) + Redis (cache, rate limits).</div>
<h2>Five questions that pick the database</h2>
<ol><li>What are the dominant queries, by key, by range, by text, by similarity, by relationship, by aggregate?</li>
<li>Do you need multi-row transactions and strict consistency?</li><li>Read-heavy or write-heavy? What volume and growth?</li>
<li>Is the schema stable or evolving?</li><li>Can your team operate it, or should it be managed/serverless?</li></ol>
`},

{ id: 'db-acid-base', group: 'Database Fundamentals', title: 'Transactions: ACID, BASE & isolation levels',
  tags: ['acid', 'base', 'transaction', 'isolation', 'mvcc', 'serializable', 'phantom read'],
  summary: 'What a transaction guarantees, the anomalies each isolation level allows, and why NoSQL often trades this for availability.',
  related: ['replication-cap', 'relational-db'],
  body: `
<h2>ACID</h2>
<dl class="kv"><dt>Atomicity</dt><dd>All statements commit or none do (rollback on failure).</dd><dt>Consistency</dt><dd>Constraints (FKs, checks, uniqueness) hold before and after.</dd><dt>Isolation</dt><dd>Concurrent transactions behave as if run in some order (to a configurable degree).</dd><dt>Durability</dt><dd>Committed data survives crashes (write-ahead log, fsync, replication).</dd></dl>
<h2>BASE</h2><p><b>B</b>asically <b>A</b>vailable, <b>S</b>oft state, <b>E</b>ventual consistency: the philosophy of many distributed NoSQL stores: stay up and fast, converge later.</p>
<h2>Isolation levels vs anomalies</h2>
${tbl(['Level', 'Dirty read', 'Non-repeatable read', 'Phantom read', 'Write skew'], [
  ['Read uncommitted', 'possible', 'possible', 'possible', 'possible'],
  ['Read committed (Postgres default)', 'n/a', 'possible', 'possible', 'possible'],
  ['Repeatable read / snapshot', 'n/a', 'n/a', 'possible*', 'possible'],
  ['Serializable', 'n/a', 'n/a', 'n/a', 'n/a'],
])}
<p>* Postgres\'s repeatable read is snapshot isolation and prevents phantoms but not write skew. Most engines implement isolation with <b>MVCC</b> (multi-version concurrency control): readers see a snapshot, writers create new row versions, so reads never block writes.</p>
${code('sql', `-- Transfer money atomically; FOR UPDATE locks the rows to avoid a lost update
BEGIN;
SELECT balance FROM accounts WHERE id IN (1, 2) FOR UPDATE;
UPDATE accounts SET balance = balance - 100 WHERE id = 1;
UPDATE accounts SET balance = balance + 100 WHERE id = 2;
COMMIT;   -- or ROLLBACK on any error: no half-transfer can ever be observed`)}
`},

{ id: 'db-indexes', group: 'Database Fundamentals', title: 'Index structures: B-tree, LSM-tree, hash, inverted, bitmap',
  tags: ['index', 'b-tree', 'lsm', 'inverted index', 'gin', 'bitmap', 'query plan'],
  summary: 'Indexes trade write cost and storage for fast reads. Each structure fits a different query shape, vector indexes are just the newest family.',
  related: ['ann-overview', 'search-engine', 'relational-db'],
  body: `
${tbl(['Structure', 'Lookup', 'Supports', 'Used by'], [
  ['B+-tree', 'O(log n)', 'Equality, ranges, ORDER BY, prefix', 'Default index in Postgres, MySQL, SQLite'],
  ['Hash', 'O(1)', 'Equality only', 'Hash indexes, in-memory KV stores'],
  ['LSM-tree', 'Writes O(1) amortised; reads check memtable + SSTables (Bloom filters help)', 'High write throughput', 'RocksDB, Cassandra, ScyllaDB, LevelDB'],
  ['Inverted index', 'term → posting list of doc ids', 'Full-text search, BM25', 'Lucene (Elasticsearch/OpenSearch), Postgres GIN + tsvector'],
  ['Bitmap', 'bit per row per value', 'Low-cardinality filters, AND/OR', 'Warehouses, Druid, Pinot'],
  ['GiST / R-tree / SP-GiST', 'spatial partitioning', 'Geo, ranges, nearest neighbour', 'PostGIS'],
  ['Zone maps / min-max', 'skip blocks', 'Range pruning on sorted columns', 'Snowflake, ClickHouse, Parquet'],
  ['Vector ANN (HNSW, IVF, DiskANN)', 'approximate kNN', 'Similarity search', 'All vector DBs, pgvector; see <a href="#/t/ann-overview">ANN indexes</a>'],
])}
<h2>Reading a query plan</h2>
${code('sql', `EXPLAIN ANALYZE
SELECT id, title FROM docs
WHERE tenant_id = 42 AND created_at > now() - interval '7 days'
ORDER BY created_at DESC LIMIT 20;
-- Seq Scan on docs  → missing index: every row is read
-- Fix: a composite index whose leading column is the equality filter, then the range/sort column
CREATE INDEX CONCURRENTLY docs_tenant_created_idx ON docs (tenant_id, created_at DESC);`)}
<div class="callout warn"><b>Index costs</b>Every index slows inserts/updates and uses memory. Index the queries you actually run; check with EXPLAIN; drop unused indexes.</div>
`},

{ id: 'relational-db', group: 'Database Fundamentals', title: 'Relational databases & SQL',
  tags: ['sql', 'postgres', 'normalization', 'joins', 'window functions', 'cte', 'text-to-sql'],
  summary: 'Tables, keys and joins with a declarative query language, still the backbone of most applications, and increasingly a retrieval source for LLMs.',
  related: ['db-acid-base', 'db-indexes', 'pgvector', 'text-to-sql'],
  body: `
<h2>Normalisation in one table</h2>
${tbl(['Form', 'Rule', 'Avoids'], [['1NF', 'Atomic values, no repeating groups', 'Lists stuffed in a column'], ['2NF', 'No partial dependency on part of a composite key', 'Duplicated attributes'], ['3NF', 'No transitive dependency (non-key → non-key)', 'Update anomalies'], ['BCNF', 'Every determinant is a candidate key', 'Remaining anomalies']])}
<p>Normalise for write integrity; <b>denormalise</b> deliberately (materialised views, read models) for read speed.</p>
<h2>Joins</h2>
${tbl(['Join', 'Returns'], [['INNER', 'Matching rows only'], ['LEFT', 'All left rows + matches (NULL otherwise)'], ['FULL OUTER', 'All rows from both'], ['CROSS', 'Cartesian product'], ['SEMI / ANTI (EXISTS / NOT EXISTS)', 'Left rows that do / do not have a match']])}
<h2>Modern SQL you should know</h2>
${code('sql', `-- Top 3 most-retrieved chunks per document in the last 30 days, with share of document traffic
WITH hits AS (                                   -- CTE: name an intermediate result for readability
  SELECT d.id AS doc_id, c.id AS chunk_id, count(*) AS n
  FROM retrieval_log r
  JOIN chunks c ON c.id = r.chunk_id
  JOIN docs   d ON d.id = c.doc_id
  WHERE r.ts >= now() - interval '30 days'
  GROUP BY d.id, c.id
)
SELECT doc_id, chunk_id, n,
       round(100.0 * n / sum(n) OVER (PARTITION BY doc_id), 1) AS pct_of_doc,   -- window: no GROUP BY collapse
       rank() OVER (PARTITION BY doc_id ORDER BY n DESC)          AS rnk
FROM hits
QUALIFY rnk <= 3;   -- Snowflake/DuckDB/BigQuery; in Postgres wrap in a subquery and filter WHERE rnk <= 3`)}
<div class="callout good"><b>Postgres as an AI database</b>With extensions Postgres covers a lot: <code>pgvector</code> (vector search), <code>tsvector</code>/GIN or <code>pg_search</code> (full-text/BM25), JSONB (documents), PostGIS, and row-level security for per-tenant permissions. For many teams one well-indexed Postgres beats three specialised systems.</div>
`},

{ id: 'document-db', group: 'Database Fundamentals', title: 'Document databases',
  tags: ['mongodb', 'document', 'json', 'nosql', 'schema-less', 'firestore'],
  summary: 'Store each entity as a self-contained JSON document. Great when data is naturally nested and read together.',
  related: ['db-overview', 'key-value-db'],
  body: `
${code('javascript', `// One document holds a whole conversation: read in one call, no joins
{
  "_id": "conv_8812",
  "user_id": "u_7",
  "created_at": ISODate("2026-12-09T09:00:00Z"),
  "messages": [
    { "role": "user", "content": "What is HNSW?" },
    { "role": "assistant", "content": "A graph-based ANN index...", "tokens": 212, "sources": ["kb/ann.md#3"] }
  ],
  "tags": ["rag", "support"]
}
// Index what you filter on
db.conversations.createIndex({ user_id: 1, created_at: -1 })`)}
<h2>Modelling rule: embed vs reference</h2>
<ul><li><b>Embed</b> data that is owned by and read with the parent (messages in a conversation, line items in an order).</li><li><b>Reference</b> data that is shared, large, or unbounded (users, products, millions of events).</li><li>Mind the document size limit (16 MB in MongoDB) and unbounded array growth.</li></ul>
${pc(['Flexible, evolving schema', 'Natural fit to JSON APIs', 'Horizontal sharding built in', 'Many now include vector search (Atlas Vector Search)'], ['Cross-document joins and transactions are weaker/slower', 'Schema drift without validation rules', 'Data duplication when denormalised'])}
`},

{ id: 'key-value-db', group: 'Database Fundamentals', title: 'Key-value stores & Redis',
  tags: ['redis', 'key value', 'dynamodb', 'cache', 'valkey', 'in-memory'],
  summary: 'The simplest model (get and set by key) and the fastest. Redis adds data structures, pub/sub, streams and vector search.',
  related: ['caching', 'api-gateway', 'semantic-cache'],
  body: `
${tbl(['Redis structure', 'Use'], [['String', 'Cache entries, counters (INCR for rate limits)'], ['Hash', 'Object fields (session data)'], ['List / Stream', 'Queues, event streams with consumer groups'], ['Set / Sorted set', 'Unique members; leaderboards, sliding-window rate limits by timestamp'], ['Bitmap / HyperLogLog', 'Compact flags; approximate distinct counts'], ['Vector set / search index', 'kNN search over embeddings (semantic caching)']])}
${code('python', `import redis, time
r = redis.Redis()

def allow(user: str, limit=60, window=60) -> bool:
    """Sliding-window rate limiter with a sorted set of request timestamps."""
    now, key = time.time(), f"rl:{user}"
    pipe = r.pipeline()                       # one round trip for all commands
    pipe.zremrangebyscore(key, 0, now - window)   # drop timestamps outside the window
    pipe.zadd(key, {str(now): now})
    pipe.zcard(key)
    pipe.expire(key, window)
    _, _, count, _ = pipe.execute()
    return count <= limit`)}
<p><b>DynamoDB</b> is the managed, partitioned key-value/document alternative: design tables around access patterns (partition key + sort key), single-table design, predictable single-digit-ms latency at any scale.</p>
`},

{ id: 'wide-column', group: 'Database Fundamentals', title: 'Wide-column stores',
  tags: ['cassandra', 'scylladb', 'hbase', 'bigtable', 'wide column', 'partition key'],
  summary: 'Rows grouped by partition key and sorted by clustering key, spread over many nodes, built for huge write volumes.',
  related: ['scaling', 'replication-cap', 'time-series'],
  body: `
${code('sql', `-- Cassandra CQL: model the table around the query "latest events for a device"
CREATE TABLE events_by_device (
  device_id  text,
  day        date,          -- part of the partition key to bound partition size
  ts         timestamp,
  payload    text,
  PRIMARY KEY ((device_id, day), ts)     -- (partition key), clustering column
) WITH CLUSTERING ORDER BY (ts DESC);

SELECT * FROM events_by_device WHERE device_id = 'pump-7' AND day = '2026-12-09' LIMIT 100;`)}
<ul><li><b>Query-first modelling</b>: one table per query pattern; duplicates are normal.</li><li>Leaderless replication with tunable consistency (ONE, QUORUM, ALL).</li><li>Avoid huge partitions and secondary-index-heavy designs.</li></ul>
${pc(['Linear write scalability, multi-datacenter', 'No single point of failure', 'Predictable latency'], ['No joins, limited ad-hoc queries', 'Data modelling is unforgiving', 'Eventual consistency by default'])}
`},

{ id: 'graph-db', group: 'Database Fundamentals', title: 'Graph databases & knowledge graphs',
  tags: ['neo4j', 'cypher', 'knowledge graph', 'rdf', 'sparql', 'property graph', 'graphrag'],
  summary: 'Entities as nodes, relationships as first-class edges. Multi-hop questions become cheap traversals instead of expensive joins.',
  related: ['graph-rag', 'vectorless-stores', 'gnn'],
  body: `
<h2>Two families</h2>
${tbl(['Model', 'Query language', 'Examples', 'Best for'], [['Labeled property graph', 'Cypher / GQL (ISO standard 2024), Gremlin', 'Neo4j, Memgraph, Neptune, FalkorDB, Kùzu', 'Application graphs, GraphRAG'], ['RDF triple store', 'SPARQL', 'GraphDB, Stardog, Virtuoso, Neptune', 'Linked data, ontologies, semantic web']])}
${code('cypher', `// Build a tiny knowledge graph
CREATE (i:Company {name:'Infineon'})-[:MAKES]->(m:Product {name:'AURIX TC4x'}),
       (m)-[:USED_IN]->(:Application {name:'Humanoid actuator control'}),
       (i)-[:HEADQUARTERED_IN]->(:City {name:'Neubiberg'});

// Multi-hop question: which applications use products made by companies in Neubiberg?
MATCH (:City {name:'Neubiberg'})<-[:HEADQUARTERED_IN]-(c:Company)-[:MAKES]->(p)-[:USED_IN]->(a)
RETURN c.name, p.name, a.name;`)}
<div class="callout"><b>Why graphs matter for LLMs</b>Vector search finds <i>similar text</i>; graphs answer <i>connected facts</i> ("who reports to the manager of the person who approved X?"). Knowledge graphs give LLMs explicit, auditable relations: the basis of <a href="#/t/graph-rag">GraphRAG</a> and text-to-Cypher agents. Many graph DBs now also store vectors, enabling hybrid graph + semantic retrieval.</div>
`},

{ id: 'time-series', group: 'Database Fundamentals', title: 'Time-series databases',
  tags: ['timeseries', 'timescaledb', 'influxdb', 'prometheus', 'downsampling', 'iot'],
  summary: 'Optimised for append-only timestamped measurements: compression, time-bucketed aggregation, retention and downsampling.',
  related: ['wide-column', 'observability'],
  body: `
${code('sql', `-- TimescaleDB: hypertable auto-partitions by time
CREATE TABLE sensor (ts timestamptz NOT NULL, machine text, temp double precision);
SELECT create_hypertable('sensor', 'ts');

-- 15-minute averages per machine for the last day (typical feature-engineering query for ML)
SELECT time_bucket('15 minutes', ts) AS bucket, machine, avg(temp) AS avg_temp, max(temp) AS max_temp
FROM sensor
WHERE ts > now() - interval '1 day'
GROUP BY bucket, machine
ORDER BY bucket;`)}
<p>Key features: columnar compression (10 to 20×), continuous aggregates, retention policies, gap filling. Typical uses: monitoring metrics, IoT/industrial sensors (predictive maintenance models), financial ticks. Examples: TimescaleDB, InfluxDB, QuestDB, Prometheus (metrics), kdb+.</p>
`},

{ id: 'olap-warehouse', group: 'Database Fundamentals', title: 'OLAP, data warehouses & lakehouses',
  tags: ['olap', 'oltp', 'snowflake', 'bigquery', 'databricks', 'iceberg', 'delta lake', 'parquet', 'columnar', 'duckdb'],
  summary: 'Columnar engines that scan billions of rows for analytics; lakehouses put warehouse features on open files in object storage.',
  related: ['relational-db', 'ml-pipeline'],
  body: `
${tbl(['', 'OLTP', 'OLAP'], [['Workload', 'Many small reads/writes by key', 'Few large scans and aggregations'], ['Storage', 'Row-oriented', 'Column-oriented, compressed'], ['Users', 'Applications', 'Analysts, BI, ML pipelines, analytics agents'], ['Examples', 'Postgres, MySQL', 'Snowflake, BigQuery, Redshift, ClickHouse, Databricks SQL, DuckDB']])}
<h2>Why columnar is fast for analytics</h2>
<ul><li>Read only the columns a query touches.</li><li>Same-type values compress extremely well (dictionary, run-length, delta encoding).</li><li>Vectorised execution processes batches of values per CPU instruction.</li><li>Zone maps skip whole blocks that can\'t match.</li></ul>
<h2>Lakehouse</h2>
${flow(['Raw files', 'Parquet in S3/ADLS/GCS', 'a'], '>', ['Open table format', 'Apache Iceberg, Delta Lake, Hudi: ACID, schema evolution, time travel', 'b'], '>', ['Engines', 'Spark, Trino, Snowflake, DuckDB, Databricks', 'c'], '>', ['Consumers', 'BI, ML training, feature stores, RAG ingestion', 'd'])}
<p>Medallion layering: <b>bronze</b> (raw) → <b>silver</b> (cleaned, conformed) → <b>gold</b> (business aggregates). ETL vs ELT: modern stacks load first and transform inside the warehouse (dbt).</p>
`},

{ id: 'search-engine', group: 'Database Fundamentals', title: 'Search engines, inverted indexes & BM25',
  tags: ['elasticsearch', 'opensearch', 'lucene', 'inverted index', 'bm25', 'tf-idf', 'analyzer', 'full-text'],
  summary: 'How keyword search works: analysis → inverted index → BM25 scoring. Still the strongest baseline for exact terms, codes and names.',
  related: ['bm25', 'hybrid-search', 'sparse-retrieval'],
  body: `
<h2>Indexing pipeline</h2>
${flow(['Raw text', '"Resetting the E-1042 Routers"', 'a'], '>', ['Tokenizer', 'resetting | the | e-1042 | routers', 'b'], '>', ['Filters', 'lowercase, stop-words, stemming → reset, e-1042, router', 'c'], '>', ['Inverted index', 'reset → [d3, d9] · router → [d3, d4, d7]', 'd'])}
<p>An <b>inverted index</b> maps each term to a posting list of documents (with term frequencies and positions for phrase queries). A query intersects/unions posting lists, then scores candidates.</p>
<h2>TF-IDF → BM25</h2>
<div class="formula">TF-IDF(t,d) = tf(t,d) · log(N / df(t))

BM25(d,q) = Σ_t∈q  IDF(t) · tf(t,d)·(k1+1) / ( tf(t,d) + k1·(1 − b + b·|d|/avgdl) )</div>
<p>BM25 fixes TF-IDF\'s two problems: term frequency <b>saturates</b> (the 10th occurrence adds little; tuned by <b>k1</b> ≈ 1.2) and long documents are <b>length-normalised</b> (tuned by <b>b</b> ≈ 0.75). Explore it hands-on on the <a href="#/t/bm25">BM25 page</a>.</p>
${code('json', `// OpenSearch / Elasticsearch: multi_match with field boosting
POST /kb/_search
{
  "query": {
    "multi_match": {
      "query": "reset error E-1042",
      "fields": ["title^3", "body"],        // title matches count 3x
      "type": "best_fields"
    }
  },
  "highlight": { "fields": { "body": {} } }
}`)}
${pc(['Exact matches: IDs, error codes, names, acronyms', 'No training, no GPUs, explainable scores', 'Mature: facets, filters, highlighting, typo tolerance'], ['Vocabulary mismatch ("car" vs "automobile")', 'No semantic understanding', 'Language-specific analysers needed (Arabic, German compounds)'])}
`},

/* ====================== Vector stores ====================== */
{ id: 'vector-db', group: 'Vector & Retrieval Stores', title: 'Vector databases',
  tags: ['vector database', 'pinecone', 'qdrant', 'weaviate', 'milvus', 'chroma', 'pgvector', 'lancedb', 'embeddings'],
  summary: 'Systems that store embeddings with metadata and answer "find the k most similar vectors" fast, with filtering, updates and scale.',
  related: ['ann-overview', 'similarity-metrics', 'embeddings', 'pgvector', 'metadata-filtering'],
  body: `
<h2>What a vector database actually does</h2>
${flow(['Upsert', 'id + vector + metadata (+ text)', 'a'], '>', ['ANN index', 'HNSW / IVF / DiskANN, often quantised', 'b'], '>', ['Query', 'vector + filter + k', 'c'], '>', ['Results', 'ids, scores, payload', 'd'])}
<p>Beyond a raw ANN library (FAISS, hnswlib, ScaNN), a vector <i>database</i> adds: persistence, CRUD and real-time updates, metadata filtering, multi-tenancy, replication/sharding, hybrid (keyword + vector) search, access control and backups.</p>
<h2>Landscape</h2>
${tbl(['System', 'Type', 'Notable features'], [
  ['pgvector (Postgres)', 'Extension', 'HNSW & IVFFlat, SQL joins/filters, transactions; halfvec & binary quantisation'],
  ['Pinecone', 'Managed / serverless', 'Zero-ops, namespaces, sparse-dense hybrid, integrated inference'],
  ['Qdrant', 'OSS (Rust) + cloud', 'Rich payload filtering, quantisation, multivector/late interaction, sparse vectors'],
  ['Weaviate', 'OSS (Go) + cloud', 'Built-in hybrid search with <b>alpha</b>, modules for embedding/reranking, multi-tenancy'],
  ['Milvus / Zilliz', 'OSS + cloud', 'Distributed, many index types incl. GPU and DiskANN, billions of vectors'],
  ['Chroma', 'OSS, embedded-first', 'Easiest local prototyping, now with hosted cloud'],
  ['LanceDB', 'Embedded, columnar (Lance format)', 'Serverless on object storage, multimodal data'],
  ['Elasticsearch / OpenSearch', 'Search engine + vectors', 'Mature BM25 + kNN in one engine'],
  ['Redis, MongoDB Atlas, Cassandra, SQL Server, Oracle', 'General DBs adding vectors', 'Keep vectors next to existing data'],
  ['Vespa', 'Search + ranking platform', 'Tensor ranking, ColBERT, large-scale hybrid'],
  ['Turbopuffer', 'Serverless on object storage', 'Cheap storage of huge namespaces, BM25 + vector'],
  ['FAISS', 'Library (Meta)', 'Reference ANN implementations incl. GPU, not a database'],
])}
<div class="callout good"><b>Decision shortcut</b>&lt; ~10M vectors and you already run Postgres → <b>pgvector</b>. Need heavy filtering + quantisation self-hosted → Qdrant. Want zero ops → a managed service. Billions of vectors → Milvus / DiskANN-based systems. Need strong BM25 too → Elasticsearch/OpenSearch, Weaviate, or Vespa.</div>
`},

{ id: 'pgvector', group: 'Vector & Retrieval Stores', title: 'Hands-on: vector + keyword search in Postgres',
  tags: ['pgvector', 'postgres', 'sql', 'hnsw', 'hybrid', 'tsvector', 'rrf'],
  summary: 'A complete, production-style schema: chunks with embeddings and full-text vectors, HNSW index, filtered kNN and hybrid RRF in pure SQL.',
  related: ['vector-db', 'hybrid-search', 'rrf', 'relational-db'],
  body: `
${code('sql', `CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE chunks (
  id         bigserial PRIMARY KEY,
  doc_id     bigint NOT NULL,
  tenant_id  int    NOT NULL,                     -- every query filters by tenant: permissions first
  content    text   NOT NULL,
  embedding  vector(1024),                         -- dimension must match the embedding model
  tsv        tsvector GENERATED ALWAYS AS (to_tsvector('english', content)) STORED
);

-- ANN index for cosine distance; m / ef_construction trade build time & memory for recall
CREATE INDEX chunks_hnsw ON chunks USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
CREATE INDEX chunks_tsv  ON chunks USING gin (tsv);
CREATE INDEX chunks_tenant ON chunks (tenant_id);

-- Dense kNN: <=> is cosine distance, so similarity = 1 - distance
SET hnsw.ef_search = 100;                          -- higher = better recall, slower
SELECT id, content, 1 - (embedding <=> $1) AS cos_sim
FROM chunks
WHERE tenant_id = $2
ORDER BY embedding <=> $1
LIMIT 10;`)}
<h2>Hybrid search with Reciprocal Rank Fusion in one query</h2>
${code('sql', `WITH dense AS (
  SELECT id, row_number() OVER (ORDER BY embedding <=> $1) AS r
  FROM chunks WHERE tenant_id = $2
  ORDER BY embedding <=> $1 LIMIT 50
), sparse AS (
  SELECT id, row_number() OVER (ORDER BY ts_rank_cd(tsv, q) DESC) AS r
  FROM chunks, websearch_to_tsquery('english', $3) q
  WHERE tenant_id = $2 AND tsv @@ q
  ORDER BY ts_rank_cd(tsv, q) DESC LIMIT 50
)
SELECT c.id, c.content,
       coalesce(1.0 / (60 + d.r), 0) + coalesce(1.0 / (60 + s.r), 0) AS rrf   -- k = 60
FROM dense d
FULL OUTER JOIN sparse s USING (id)        -- keep docs found by only one retriever
JOIN chunks c ON c.id = coalesce(d.id, s.id)
ORDER BY rrf DESC
LIMIT 10;`)}
<div class="callout warn"><b>Filtered ANN gotcha</b>HNSW returns ef_search candidates first, then the WHERE filter runs. A highly selective filter (one small tenant) can return fewer than k rows. Mitigate with higher ef_search, iterative index scans (pgvector 0.8+), partial indexes per large tenant, or partitioning. See <a href="#/t/metadata-filtering">metadata filtering</a>.</div>
`},

{ id: 'similarity-metrics', group: 'Vector & Retrieval Stores', title: 'Similarity metrics: cosine, dot product, Euclidean',
  tags: ['cosine', 'dot product', 'euclidean', 'l2', 'normalization', 'distance'],
  summary: 'How "closeness" between vectors is measured, when the choice matters, and why normalised embeddings make them equivalent.',
  related: ['vector-db', 'embeddings', 'ann-overview'],
  body: `
${v('vectorSpace')}
<div class="formula">cosine(a,b) = a·b / (‖a‖‖b‖)          ∈ [−1, 1], angle only
dot(a,b)    = Σ aᵢbᵢ                  angle × magnitudes
L2(a,b)     = √Σ (aᵢ − bᵢ)²           straight-line distance
For unit vectors: ‖a − b‖² = 2 − 2·cos(a,b)   → identical rankings</div>
${tbl(['Metric', 'Use when', 'Notes'], [
  ['Cosine', 'Default for text embeddings', 'Magnitude ignored; most models are trained with it'],
  ['Dot / inner product', 'Model trained for it (some retrievers, recommendation)', 'Fastest; equals cosine if vectors are normalised; magnitude can encode popularity/confidence'],
  ['Euclidean (L2)', 'Spatial or image features, clustering', 'Sensitive to scale'],
  ['Hamming', 'Binary-quantised vectors', 'XOR + popcount: extremely fast first-stage filter'],
  ['Jaccard', 'Sets, MinHash near-duplicate detection', 'Dedup of documents before indexing'],
])}
<div class="callout"><b>Practical rule</b>Use the metric the embedding model was trained with (check its model card). If in doubt, L2-normalise vectors at write and query time and use inner product.</div>
`},

{ id: 'ann-overview', group: 'Vector & Retrieval Stores', title: 'Approximate nearest neighbour (ANN) indexes',
  tags: ['ann', 'knn', 'hnsw', 'ivf', 'pq', 'diskann', 'scann', 'lsh', 'recall'],
  summary: 'Exact kNN is O(N·d) per query. ANN indexes give ~95 to 99% recall at a tiny fraction of the cost. Here is the family tree.',
  related: ['hnsw', 'ivf-pq', 'vector-db', 'db-indexes'],
  body: `
<h2>The core trade-off</h2>
<p>Every ANN index trades <b>recall</b> (did we find the true neighbours?), <b>latency/throughput</b>, <b>memory</b> and <b>build/update cost</b>. Recall@k is measured against brute-force results.</p>
${tbl(['Family', 'Idea', 'Memory', 'Strengths', 'Weaknesses'], [
  ['Flat (brute force)', 'Compare with everything', 'Full vectors', '100% recall, no build', 'O(N) per query'],
  ['<a href="#/t/hnsw">Graph: HNSW</a>', 'Navigable small-world graph in layers', 'High (vectors + links)', 'Best recall/latency in RAM, incremental inserts', 'Memory-hungry, deletes are tricky'],
  ['Graph: DiskANN / Vamana', 'Single-layer graph tuned for SSD', 'Low RAM (compressed in RAM, full on SSD)', 'Billions of vectors per node', 'SSD latency, more complex'],
  ['<a href="#/t/ivf-pq">Partition: IVF</a>', 'k-means cells; probe nearest few', 'Medium', 'Simple, fast build, GPU-friendly', 'Recall drops at cell boundaries'],
  ['<a href="#/t/ivf-pq">Quantisation: PQ / SQ / BQ</a>', 'Compress vectors to codes', 'Very low', '10 to 64× smaller; combine with IVF/HNSW', 'Lossy → rerank with full vectors'],
  ['Tree: Annoy, KD-tree', 'Random projection / space partition trees', 'Medium', 'Simple, mmap-able', 'Weak in high dimensions'],
  ['Hashing: LSH', 'Similar vectors collide in hash buckets', 'Medium', 'Theory guarantees, streaming', 'Usually beaten by graphs'],
  ['ScaNN (Google)', 'Anisotropic quantisation + partitioning', 'Low', 'Excellent throughput', 'Fewer DB integrations'],
])}
<div class="callout"><b>The curse of dimensionality</b>In hundreds of dimensions, distances concentrate (everything is roughly equally far), so tree-based methods break down. Graph and quantisation methods exploit the fact that real embeddings lie near low-dimensional structure.</div>
`},

{ id: 'hnsw', group: 'Vector & Retrieval Stores', title: 'HNSW: Hierarchical Navigable Small World',
  tags: ['hnsw', 'graph', 'efsearch', 'efconstruction', 'm', 'ann'],
  summary: 'The default ANN index in most vector databases: a multi-layer proximity graph searched greedily from coarse to fine.',
  related: ['ann-overview', 'ivf-pq', 'pgvector'],
  body: `
${v('hnsw')}
<h2>How it works</h2>
<ol><li>Each inserted node gets a random top layer <i>ℓ</i> drawn from an exponentially decaying distribution, few nodes on high layers, all nodes on layer 0 (like a skip list).</li>
<li>On each layer the node connects to its <b>M</b> nearest neighbours (2M on layer 0), chosen with a heuristic that favours diverse directions.</li>
<li><b>Search</b>: start at the entry point on the top layer, greedily hop to the neighbour closest to the query until no improvement; drop a layer and repeat. On layer 0 keep a candidate list of size <b>efSearch</b> and return the best k.</li></ol>
${tbl(['Parameter', 'Effect', 'Typical'], [['M', 'Links per node: ↑ recall, ↑ memory, ↑ build time', '12 to 48'], ['efConstruction', 'Candidate list while building: ↑ graph quality, slower build', '64 to 512'], ['efSearch', 'Candidate list while querying: the main recall/latency knob at runtime', '≥ k, often 40 to 400']])}
<p>Complexity ≈ O(log N) hops per query. Memory ≈ N·(d·4 bytes + M·2·4 bytes), for 10M 1024-d float32 vectors that is ~40 GB of vectors alone, hence quantisation.</p>
${code('python', `import hnswlib, numpy as np

dim, n = 384, 100_000
data = np.random.rand(n, dim).astype("float32")

index = hnswlib.Index(space="cosine", dim=dim)
index.init_index(max_elements=n, M=16, ef_construction=200)   # build-time quality knobs
index.add_items(data, ids=np.arange(n))

index.set_ef(64)                                   # query-time recall knob; must be >= k
labels, distances = index.knn_query(data[:5], k=10)`)}
`},

{ id: 'ivf-pq', group: 'Vector & Retrieval Stores', title: 'IVF, product quantisation & vector compression',
  tags: ['ivf', 'product quantization', 'pq', 'binary quantization', 'scalar quantization', 'matryoshka', 'faiss', 'nprobe'],
  summary: 'Partition the space into cells and compress vectors into short codes: how billion-scale search fits in memory.',
  related: ['ann-overview', 'hnsw', 'quantization'],
  body: `
${v('ivf')}
<h2>IVF (inverted file index)</h2>
<p>Train k-means with <b>nlist</b> centroids. Each vector is stored in the list of its nearest centroid. At query time compute distance to centroids, scan only the <b>nprobe</b> closest lists. Rule of thumb: nlist ≈ √N to 4√N; tune nprobe for recall.</p>
<h2>Compression family</h2>
${tbl(['Technique', 'How', 'Compression (float32 → )', 'Notes'], [
  ['Scalar quantisation (SQ8 / int8)', 'Each dimension → 8-bit integer', '4×', 'Tiny recall loss; widely supported'],
  ['half precision (fp16/bf16)', '16-bit floats', '2×', 'pgvector halfvec'],
  ['Product quantisation (PQ)', 'Split vector into m sub-vectors; each replaced by id of nearest of 256 sub-centroids', '16 to 64×', 'Distances via lookup tables (ADC); lossy'],
  ['Binary quantisation (BQ)', 'Sign of each dimension → 1 bit', '32×', 'Hamming distance; rescore top candidates with full vectors'],
  ['Matryoshka embeddings', 'Model trained so prefixes (e.g. first 256 of 1024 dims) are still good', '4× by truncation', 'Coarse search on short vector, rerank with full'],
])}
<div class="callout good"><b>Standard recipe at scale</b>Search a compressed index (BQ/PQ or truncated Matryoshka) for the top 100 to 500 candidates → <b>rescore</b> them with full-precision vectors → optionally <a href="#/t/reranking">rerank</a> the top 50 with a cross-encoder.</div>
${code('python', `import faiss, numpy as np
d, n = 768, 1_000_000
xb = np.random.rand(n, d).astype("float32")

quantizer = faiss.IndexFlatL2(d)                    # coarse quantiser holds the IVF centroids
index = faiss.IndexIVFPQ(quantizer, d, 4096, 64, 8) # nlist=4096 cells, 64 sub-vectors × 8 bits = 64 bytes/vector
index.train(xb[:200_000])                           # k-means for cells + PQ codebooks
index.add(xb)
index.nprobe = 32                                   # cells scanned per query: the recall/speed knob
D, I = index.search(xb[:3], 10)`)}
`},

{ id: 'metadata-filtering', group: 'Vector & Retrieval Stores', title: 'Metadata filtering & multi-tenancy',
  tags: ['filtering', 'pre-filter', 'post-filter', 'multitenancy', 'namespaces', 'acl', 'permissions'],
  summary: 'Combining "similar to this" with "and belongs to tenant X, dated after Y", harder for ANN indexes than it looks.',
  related: ['vector-db', 'pgvector', 'api-auth'],
  body: `
${tbl(['Strategy', 'How', 'Risk'], [
  ['Post-filtering', 'ANN top-K, then drop non-matching', 'Selective filters return too few results'],
  ['Pre-filtering', 'Compute allowed ids, then search within them', 'Brute force if set is small (fine); breaks graph connectivity if done naively'],
  ['Filter-aware traversal', 'Index checks the filter while walking the graph (Qdrant, Weaviate, Milvus, pgvector iterative scans)', 'Best of both; needs payload indexes'],
  ['Partitioning', 'Separate index/namespace/collection per tenant or category', 'Perfect isolation; many small indexes to manage'],
])}
<h2>Multi-tenancy patterns</h2>
<ul><li><b>Shared collection + tenant_id filter</b>: efficient for many small tenants; must never forget the filter (enforce in a data-access layer, or row-level security in Postgres).</li><li><b>Namespace/partition per tenant</b>: isolation, easy deletion (GDPR), per-tenant scaling.</li><li><b>Database per tenant</b>: for regulated, large customers.</li></ul>
<div class="callout bad"><b>Security</b>Permission filters belong in the retrieval query, built server-side from the authenticated identity; never from anything the LLM or user prompt can influence.</div>
`},

{ id: 'vectorless-stores', group: 'Vector & Retrieval Stores', title: 'Vectorless retrieval stores',
  tags: ['vectorless', 'bm25', 'text-to-sql', 'knowledge graph', 'pageindex', 'grep', 'agentic search'],
  summary: 'Not every retrieval needs embeddings: keyword indexes, SQL, knowledge graphs, document trees and plain grep each beat vectors on some tasks.',
  related: ['vectorless-rag', 'search-engine', 'graph-db', 'text-to-sql'],
  body: `
${tbl(['Store / method', 'Retrieval by', 'Wins when', 'Example tools'], [
  ['Inverted index (BM25)', 'Exact terms', 'IDs, codes, names, legal citations, logs', 'Elasticsearch, OpenSearch, Tantivy, SQLite FTS5'],
  ['Relational DB + text-to-SQL', 'Generated SQL', 'Numbers, aggregates, filters over structured data', 'Postgres, Snowflake, BigQuery'],
  ['Knowledge graph', 'Graph traversal / Cypher', 'Multi-hop relational questions', 'Neo4j, Neptune'],
  ['Document tree (ToC index)', 'LLM reasoning over section hierarchy', 'Long structured documents: filings, manuals, contracts', 'PageIndex-style tree search'],
  ['File system + grep/ripgrep', 'Regex and filenames, read by an agent', 'Codebases and docs an agent can explore iteratively', 'Coding agents (grep/glob/read tools)'],
  ['Long context (no retrieval)', 'Put it all in the prompt', 'Small corpora (&lt; a few hundred pages) with prompt caching', '<a href="#/t/cag">Cache-Augmented Generation</a>'],
])}
<div class="callout"><b>Why this matters</b>Embedding search is lossy (similar ≠ relevant), needs chunking, and is weak on exact identifiers and numbers. Strong systems route each question to the right store, and often an agent with keyword search + read-file tools rivals a vector pipeline. See <a href="#/t/vectorless-rag">Vectorless RAG</a>.</div>
`},
]);
})();
