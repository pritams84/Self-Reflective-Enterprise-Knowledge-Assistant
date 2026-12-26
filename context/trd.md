# **trd.md — Self-Reflective Enterprise Knowledge Assistant**

**Version:** 1.0 — Technical Requirements Document  

## **1. Technical Overview**

### **1.1 Project Description**

The Self-Reflective Enterprise Knowledge Assistant is an advanced RAG-based application that enables users to query enterprise documents using natural language.

The system integrates:

- Traditional RAG
- Advanced RAG
- Self-RAG
- Corrective RAG (CRAG)
- Hybrid Search
- Reranking
- LangGraph
- LLM-based answer verification

### **1.2 Technical Objective**

Develop a modular, scalable, and evidence-based AI system that can:

1. Ingest enterprise documents.
2. Extract and preprocess document content.
3. Generate embeddings.
4. Retrieve relevant document chunks.
5. Dynamically decide whether retrieval is required.
6. Evaluate retrieved document relevance.
7. Correct poor retrieval results.
8. Generate context-grounded answers.
9. Verify answer faithfulness.
10. Regenerate unsupported answers or abstain.

# **2. Technology Stack**

| Component      | Technology         | Purpose                           |
| -------------- | ------------------ | --------------------------------- |
| Programming    | Python 3.11+       | Core implementation               |
| Backend        | FastAPI            | REST APIs                         |
| RAG Framework  | LangChain          | Document processing and retrieval |
| Workflow       | LangGraph          | Conditional execution             |
| LLM            | Qwen 2.5 3B (`qwen2.5:3b`) / GPT | Generation and evaluation         |
| Embeddings     | BGE                | Vector embeddings                 |
| Vector DB      | Qdrant             | Semantic search                   |
| Keyword Search | BM25               | Keyword retrieval                 |
| Reranker       | BGE Reranker       | Relevance ranking                 |
| Relational DB  | PostgreSQL         | Metadata and history              |
| Evaluation     | RAGAS              | RAG evaluation                    |
| Frontend       | React              | User interface                    |
| Deployment     | Docker             | Containerization                  |

### **2.1 Recommended Model Configuration**

| Task                    | Recommended Model           |
| ----------------------- | --------------------------- |
| Text embeddings         | BAAI/bge-base-en-v1.5       |
| Cross-encoder reranking | BAAI/bge-reranker-base      |
| Answer generation       | Qwen 2.5 3B (`qwen2.5:3b`)  |
| Relevance grading       | LLM-based binary classifier |
| Faithfulness grading    | LLM-based claim verifier    |
| Answer usefulness       | LLM-based evaluator         |

Model choices are configurable. The initial embedding model is English-focused; multilingual enterprise documents require a suitable multilingual embedding model.

# **3. System Requirements**

### **3.1 Hardware Requirements**

Suggested local development configuration:

| Resource | Minimum                      | Recommended      |
| -------- | ---------------------------- | ---------------- |
| CPU      | 4 cores                      | 8 cores          |
| RAM      | 8 GB                         | 16–32 GB         |
| GPU      | Optional                     | 8 GB VRAM        |
| Storage  | 20 GB                        | 50 GB SSD        |
| Internet | Required for model downloads | Stable broadband |

A hosted LLM API can be used instead of locally hosting an 8B model.

### **3.2 Software Requirements**

- Python 3.11+
- Node.js 20+
- PostgreSQL 15+
- Docker and Docker Compose
- Qdrant
- Git
- VS Code

# **4. Document Ingestion Technical Requirements**

## **4.1 Supported File Formats**

| Format | Library              |
| ------ | -------------------- |
| PDF    | PyMuPDF              |
| DOCX   | python-docx          |
| TXT    | Python file handling |

## **4.2 Document Processing Pipeline**

```plaintext
       DOCUMENT UPLOAD
              |
              v
        FILE VALIDATION
              |
              v
        TEXT EXTRACTION
              |
              v
         TEXT CLEANING
              |
              v
           CHUNKING
              |
              v
       METADATA GENERATION
              |
              v
       EMBEDDING GENERATION
              |
              v
         QDRANT STORAGE
              |
              v
       POSTGRESQL METADATA
```

## **4.3 Chunking Requirements**

Initial configuration:

```python
CHUNK_SIZE = 800     # characters (~150-200 tokens, safely under BGE 512-token cap)
CHUNK_OVERLAP = 150  # characters
```

Requirements:

- Split documents into meaningful chunks.
- Avoid splitting sentences unnecessarily.
- Preserve document page numbers.
- Preserve section headings where possible.
- Generate unique chunk identifiers.
- Maintain document-to-chunk relationships.

Each chunk should contain:

```json
{
  "document_id": "doc_001",
  "chunk_id": "chunk_001",
  "filename": "HR_Policy.pdf",
  "page_number": 4,
  "section": "Annual Leave Policy",
  "content": "Employees receive 24 annual leaves."
}
```

# **5. Embedding Technical Requirements**

## **5.1 Embedding Generation**

The embedding model converts text chunks into numerical vectors.

Example:

```python
from langchain_huggingface import HuggingFaceEmbeddings

embeddings = HuggingFaceEmbeddings(
    model_name="BAAI/bge-base-en-v1.5"
)

vector = embeddings.embed_query(
    "What is the annual leave policy?"
)
```

## **5.2 Requirements**

- Generate embeddings for every document chunk.
- Generate query embeddings at search time.
- Maintain the same embedding model and dimensions for a collection.
- Support document re-indexing.
- Handle embedding failures.
- Avoid duplicate indexing.

## **5.3 Vector Database Configuration**

Database: Qdrant

Collection: `enterprise_documents` (canonical in `schema.md` §6)

Initial configuration:

- Distance metric: Cosine similarity.
- Vector dimensions: Match the selected embedding model.
- Payload: Document metadata and chunk content.
- Search: Top-K vector retrieval.

# **6. Retrieval Engine Requirements**

The system must support three retrieval mechanisms.

## **6.1 Semantic Search**

Purpose: Retrieve documents based on semantic meaning.

Example:

Query:

"What happens if an employee takes leave without approval?"

Potential matching document:

"Unauthorized absence may result in disciplinary action."

Even though the wording differs, semantic search can identify the relationship.

## **6.2 BM25 Keyword Search**

Purpose: Retrieve documents based on keyword matching.

Example:

Query:

"HR-POL-2026-001"

BM25 helps identify exact policy identifiers.

## **6.3 Hybrid Search**

Combine semantic and keyword retrieval.

Proposed method: Reciprocal Rank Fusion (RRF).

\\[ RRF(d)=\sum\_{r \in R}\frac{1}{k+rank_r(d)} \\]

Where:

- \\(d\\): Retrieved document.
- \\(R\\): Retrieval result lists.
- \\(k\\): Ranking constant.
- \\(rank_r(d)\\): Rank of document in retrieval list.

## **6.4 Reranking**

Use a cross-encoder reranker to reorder retrieved chunks according to query-document relevance.

Initial retrieval configuration:

| Parameter        | Value    |
| ---------------- | -------- |
| Vector Top-K     | 10       |
| BM25 Top-K       | 10       |
| Fused candidates | Up to 20 |
| Reranked Top-K   | 5        |

These values should be tuned using a retrieval evaluation dataset.

# **7. Self-RAG Technical Requirements**

This module provides adaptive retrieval and self-reflection.

## **7.1 Retrieval Decision**

The system must determine whether the query requires enterprise knowledge.

Example:

| Query                      | Decision        |
| -------------------------- | --------------- |
| What is our leave policy?  | Retrieve        |
| Summarize HR policy        | Retrieve        |
| What is 10 + 20?           | Direct response |
| What is our refund policy? | Retrieve        |

Implementation:

```python
def retrieval_router(state):

    query = state["query"]

    decision = llm_retrieval_classifier(query)

    if decision == "RETRIEVE":
        return "retrieve"

    return "direct_answer"
```

## **7.2 Document Relevance Evaluation**

Each retrieved document must be evaluated against the original query.

Classification:

- Relevant.
- Partially relevant.
- Irrelevant.

Example:

```python
def grade_document(query, document):

    prompt = f"""
    Query: {query}

    Document: {document}

    Evaluate whether this document
    contains information relevant to the query.

    Return:
    RELEVANT
    PARTIAL
    IRRELEVANT
    """

    return llm.invoke(prompt)
```

## **7.3 Answer Faithfulness Evaluation**

The generated answer must be checked against retrieved context.

Example:

Context:

"Employees receive 24 annual leaves."

Generated answer:

"Employees receive 30 annual leaves."

Expected evaluation:

```plaintext
Faithfulness: FAILED
Reason: Answer contradicts source document.
Action: Regenerate answer.
```

## **7.4 Answer Usefulness Evaluation**

Check whether the answer:

- Addresses the original query.
- Contains sufficient information.
- Is understandable.
- Provides relevant evidence.

# **8. Corrective RAG Technical Requirements**

CRAG handles poor retrieval quality.

## **8.1 Retrieval Quality Evaluation**

The retrieval grader classifies retrieval quality:

| Classification      | Action                                    |
| ------------------- | ----------------------------------------- |
| Correct             | Continue to generation                    |
| Ambiguous / Partial | Refine query and retrieve again           |
| Incorrect           | Corrective retrieval or approved fallback |

## **8.2 Query Rewriting**

Example:

Original:

"Leave?"

Rewritten:

"What is the annual paid leave entitlement for full-time employees?"

## **8.3 Corrective Retrieval**

```python
def corrective_retrieval(state):

    query = state["query"]

    improved_query = rewrite_query(query)

    documents = retriever.invoke(improved_query)

    return {
        "rewritten_query": improved_query,
        "retrieved_documents": documents
    }
```

## **8.4 Retry Requirements**

- Maximum retrieval correction attempts: 2.
- Maximum answer regeneration attempts: 2.
- Avoid infinite loops.
- Maintain retry counters in graph state.
- Abstain if evidence remains insufficient.

# **9. LangGraph Workflow Requirements**

LangGraph will orchestrate all processing nodes.

## **9.1 Required Nodes**

| Node                   | Responsibility               |
| ---------------------- | ---------------------------- |
| `query_analyzer`       | Analyze query                |
| `retrieval_router`     | Decide retrieval requirement |
| `retrieve_documents`   | Retrieve documents           |
| `grade_documents`      | Evaluate document relevance  |
| `rewrite_query`        | Rewrite query                |
| `corrective_retrieval` | Retrieve improved context    |
| `generate_answer`      | Generate response            |
| `grade_faithfulness`   | Verify evidence support      |
| `grade_answer`         | Evaluate answer usefulness   |
| `regenerate_answer`    | Generate corrected response  |
| `final_response`       | Return result                |

## **9.2 Graph State**

```python
from typing import TypedDict, Optional, List

class RAGState(TypedDict):

    query: str

    rewritten_query: Optional[str]

    retrieval_required: bool

    retrieved_documents: List[dict]

    relevant_documents: List[dict]

    retrieval_quality: Optional[str]

    generated_answer: Optional[str]

    faithfulness_score: Optional[float]

    answer_relevant: Optional[bool]

    retry_count: int

    regeneration_count: int

    sources: List[dict]

    final_answer: Optional[str]

    status: str
```

## **9.3 Conditional Routing**

```plaintext
START
  |
  v
QUERY ANALYZER
  |
  v
RETRIEVAL ROUTER
  |
  +----> DIRECT GENERATION
  |
  +----> DOCUMENT RETRIEVAL
              |
              v
         DOCUMENT GRADER
              |
         +----+----+
         |         |
      RELEVANT   POOR
         |         |
         |     QUERY REWRITE
         |         |
         |     CORRECTIVE
         |     RETRIEVAL
         |         |
         +----+----+
              |
              v
        ANSWER GENERATOR
              |
              v
       FAITHFULNESS GRADER
              |
         +----+----+
         |         |
        PASS      FAIL
         |         |
         |     REGENERATION
         |         |
         +----+----+
              |
              v
         FINAL RESPONSE
```

**Technical rule:** Direct generation must also pass an appropriate quality and safety check. For enterprise-specific queries, missing evidence must not be bypassed simply because retrieval was skipped.

# **10. Database Technical Requirements**

## **10.1 PostgreSQL Schema**

### **Table: users**

| Column        | Type      |
| ------------- | --------- |
| id            | UUID      |
| email         | VARCHAR   |
| password_hash | VARCHAR   |
| role          | VARCHAR   |
| created_at    | TIMESTAMP |

### **Table: documents**

| Column      | Type      |
| ----------- | --------- |
| id          | UUID      |
| filename    | VARCHAR   |
| file_type   | VARCHAR   |
| file_path   | TEXT      |
| uploaded_by | UUID      |
| department  | VARCHAR   |
| status      | VARCHAR   |
| created_at  | TIMESTAMP |

### **Table: document_chunks**

| Column      | Type    |
| ----------- | ------- |
| id          | UUID    |
| document_id | UUID    |
| chunk_index | INTEGER |
| page_number | INTEGER |
| content     | TEXT    |
| vector_id   | VARCHAR |

### **Table: queries**

| Column     | Type      |
| ---------- | --------- |
| id         | UUID      |
| user_id    | UUID      |
| query_text | TEXT      |
| status     | VARCHAR   |
| created_at | TIMESTAMP |

### **Table: query_results**

| Column             | Type    |
| ------------------ | ------- |
| id                 | UUID    |
| query_id           | UUID    |
| generated_answer   | TEXT    |
| faithfulness_score | FLOAT   |
| answer_status      | VARCHAR |
| retry_count        | INTEGER |

### **Table: retrieval_logs**

| Column           | Type    |
| ---------------- | ------- |
| id               | UUID    |
| query_id         | UUID    |
| document_id      | UUID    |
| relevance_status | VARCHAR |
| retrieval_score  | FLOAT   |

### **Table: evaluation_logs**

| Column       | Type      |
| ------------ | --------- |
| id           | UUID      |
| query_id     | UUID      |
| metric_name  | VARCHAR   |
| metric_value | FLOAT     |
| created_at   | TIMESTAMP |

Use migrations to manage schema changes and foreign keys to maintain referential integrity.

# **11. API Technical Requirements**

Base URL:

`/api/v1`

| Method | Endpoint            | Purpose               |
| ------ | ------------------- | --------------------- |
| POST   | `/documents/upload` | Upload document       |
| GET    | `/documents`        | List documents        |
| GET    | `/documents/{id}`   | Document details      |
| DELETE | `/documents/{id}`   | Delete document       |
| POST   | `/query`            | Execute RAG query     |
| GET    | `/query/{id}`       | Retrieve query result |
| GET    | `/history`          | Query history         |
| GET    | `/health`           | Health status         |

### **Query Request**

```json
{
  "question": "What is the annual leave policy?",
  "top_k": 5
}
```

### **Query Response**

```json
{
  "query_id": "query_001",
  "answer": "Employees receive 24 annual leaves.",
  "status": "verified",
  "sources": [
    {
      "document": "HR_Policy.pdf",
      "page": 4
    }
  ],
  "evaluation": {
    "faithfulness": 0.94,
    "answer_relevancy": 0.91
  }
}
```

The values are illustrative. Scores should be populated only when actually calculated by the evaluation pipeline.

# **12. Prompt Engineering Requirements**

Separate prompts must be maintained for each evaluator and generation component.

| Prompt                      | Responsibility               |
| --------------------------- | ---------------------------- |
| Query classification prompt | Decide retrieval necessity   |
| Query rewriting prompt      | Improve search queries       |
| Relevance grading prompt    | Evaluate documents           |
| Answer generation prompt    | Generate grounded answers    |
| Faithfulness prompt         | Check source support         |
| Answer usefulness prompt    | Evaluate response quality    |
| Abstention prompt           | Communicate missing evidence |

### **Example: Answer Generation Prompt**

```plaintext
You are an enterprise knowledge assistant.

Answer the user's question using only
the supplied enterprise context.

Rules:

1. Do not invent information.
2. Do not make unsupported assumptions.
3. Use relevant context only.
4. Cite the supporting document.
5. If evidence is insufficient,
   clearly state that information is unavailable.

Context:
{context}

Question:
{question}

Generate the answer:
```

# **13. Evaluation Requirements**

The system must support independent evaluation of retrieval, generation, and workflow quality.

## **13.1 Retrieval Evaluation**

| Metric       | Purpose                    |
| ------------ | -------------------------- |
| Precision\@K | Relevant retrieval quality |
| Recall\@K    | Relevant document coverage |
| MRR          | Ranking performance        |
| NDCG\@K      | Ranking quality            |

## **13.2 Generation Evaluation**

| Metric            | Purpose           |
| ----------------- | ----------------- |
| Faithfulness      | Evidence support  |
| Answer Relevancy  | Query relevance   |
| Context Precision | Context quality   |
| Context Recall    | Evidence coverage |

## **13.3 Workflow Evaluation**

Measure:

- Retrieval decision accuracy.
- Corrective retrieval success rate.
- Regeneration success rate.
- Abstention accuracy.
- Average retry count.
- Total execution latency.
- LLM token consumption.

### **Benchmark Experiments**

Run the same test dataset against:

1. Traditional RAG.
2. Advanced RAG.
3. CRAG.
4. Self-RAG.
5. Combined Self-RAG + CRAG.

This allows you to identify which architectural improvements actually improve performance.

# **14. Security Requirements**

- JWT-based authentication.
- Role-based access control.
- Document-level permissions.
- File type validation.
- File size limits.
- Secure file storage.
- API rate limiting.
- Audit logging.
- Environment-based secret management.
- Retrieval permission filtering.

**Critical:** Enforce document authorization during both vector retrieval and keyword retrieval. Do not depend on the LLM to decide whether a user can access a document.

# **15. Performance Requirements**

Initial engineering targets (to be validated through benchmarking):

| Metric                        | Initial Target                                              |
| ----------------------------- | ----------------------------------------------------------- |
| API health response           | Under 500 ms                                                |
| Query response                | Under 10 seconds for a warm, local or hosted-model baseline |
| Retrieval stage               | Under 1 second                                              |
| Maximum correction attempts   | 2                                                           |
| Maximum regeneration attempts | 2                                                           |
| Concurrent queries            | 5 initially                                                 |

Actual response latency depends on model hosting, hardware, document size, and retrieval configuration. These are engineering targets, not guaranteed SLAs.

# **16. Testing Requirements**

### **Unit Testing**

- Document extraction.
- Chunking.
- Embedding generation.
- Vector retrieval.
- BM25 retrieval.
- Query rewriting.
- Relevance grading.
- Faithfulness evaluation.

### **Integration Testing**

- Upload → extraction → indexing.
- Query → retrieval → generation.
- Poor retrieval → corrective retrieval.
- Unsupported answer → regeneration.
- Document deletion → vector deletion.

### **End-to-End Testing**

| Test Scenario         | Expected Behaviour                  |
| --------------------- | ----------------------------------- |
| Upload PDF            | Document indexed                    |
| Upload DOCX           | Text extracted                      |
| Relevant query        | Relevant chunks returned            |
| Irrelevant query      | Irrelevant chunks rejected          |
| Missing information   | Abstention                          |
| Poor retrieval        | CRAG triggered                      |
| Unsupported answer    | Regeneration triggered              |
| Repeated failure      | Retry limit enforced                |
| Unauthorized document | Access denied                       |
| Source citation       | Correct document and page displayed |

# **17. Deployment Requirements**

### **Docker Services**

```plaintext
docker-compose
    |
    +---- frontend
    |
    +---- backend
    |
    +---- postgres
    |
    +---- qdrant
    |
    +---- llm-service (optional)
```

### **Environment Configuration**

```env
APP_ENV=development

DATABASE_URL=postgresql://user:password@postgres:5432/ragdb

QDRANT_URL=http://qdrant:6333

LLM_PROVIDER=ollama

LLM_MODEL=qwen2.5:3b

EMBEDDING_MODEL=BAAI/bge-base-en-v1.5

RETRIEVAL_TOP_K=10

RERANK_TOP_K=5

MAX_RETRIEVAL_RETRIES=2

MAX_REGENERATION_RETRIES=2
```

Use placeholders for credentials and keep `.env` out of version control.

# **18. Development Milestones**

| Phase | Technical Deliverable          |
| ----- | ------------------------------ |
| 1     | Document ingestion             |
| 2     | Embeddings and vector database |
| 3     | Basic RAG                      |
| 4     | Hybrid search and reranking    |
| 5     | Self-RAG implementation        |
| 6     | CRAG implementation            |
| 7     | LangGraph integration          |
| 8     | Faithfulness verification      |
| 9     | Evaluation and benchmarking    |
| 10    | API, UI and deployment         |

# **19. Final Technical Deliverables**

1. Document ingestion module.
2. Text extraction and chunking module.
3. Embedding generation module.
4. Qdrant vector database integration.
5. BM25 and hybrid retrieval engine.
6. Reranking module.
7. Self-RAG retrieval decision engine.
8. Document relevance evaluator.
9. CRAG corrective retrieval engine.
10. LLM answer generation module.
11. Answer faithfulness evaluator.
12. LangGraph orchestration engine.
13. FastAPI REST API.
14. PostgreSQL database.
15. RAG evaluation and benchmarking suite.
16. Docker deployment configuration.

## **20. Definition of Technical Completion**

The technical implementation is complete when:

- All supported document formats can be ingested.
- Documents can be searched through hybrid retrieval.
- The system can dynamically decide whether retrieval is needed.
- Irrelevant retrieved documents can be identified.
- Corrective retrieval can improve poor retrieval results.
- Answers can be evaluated against retrieved evidence.
- Unsupported answers trigger controlled regeneration or abstention.
- Citations are traceable to source documents.
- LangGraph manages conditional workflows and retry limits.
- Retrieval and generation quality can be benchmarked independently.
- Document permissions are enforced throughout the pipeline.

**Final technical goal:** Build a production-oriented, modular RAG system that combines retrieval intelligence, corrective mechanisms, answer self-reflection, and evidence-based generation using LangGraph.

**Related document:** `low-level-system-design.md` — covering component interactions, class-level design, data flow, and detailed runtime execution.