# **architecture.md**

**Version:** 1.0 — System Architecture  

## **1. Architecture Overview**

### **1.1 Project Name**

Self-Reflective Enterprise Knowledge Assistant

### **1.2 Purpose**

The purpose of this architecture is to define how the system ingests enterprise documents, processes user queries, retrieves relevant information, evaluates retrieval quality, corrects poor retrieval, and verifies generated answers.

The system follows a modular, graph-based architecture using LangGraph to manage conditional workflows.

### **1.3 Architectural Goals**

- Modular and scalable architecture.
- Reliable document ingestion.
- Intelligent retrieval and query routing.
- Self-reflective answer generation.
- Corrective retrieval mechanism.
- Evidence-based answer verification.
- Traceable source citations.
- Observable workflow execution.

## **2. High-Level System Architecture**

[Production RAG: Learning from Scratch Done Right - by Priya](https://images.openai.com/static-rsc-4/1u-ggmINkvIWVrVCvVtCKMnj4N5-hFVcQQEYYYFvTL2wXerQutWZvHQ0E6VF-KMTccprEm2tByTYOrRbRAZrXjtM2-eh5CYx94iun2Kl6c7oLKH6YOp30ZN4cjRvuYkziA1Cv-Ts_uTacWb3YDNTyIwOg5Pu3RkU1gGnN9n4aSQ?purpose=inline)

[decodingai.com](https://www.decodingai.com/p/production-rag-from-scratch-senior-architect-guide?action=share\&utm_source=chatgpt.com)

```plaintext
                  USERS
                    |
                    v
             REACT FRONTEND
                    |
                    v
              FASTAPI BACKEND
                    |
          +---------+----------+
          |                    |
          v                    v
    DOCUMENT APIs          QUERY APIs
          |                    |
          v                    v
   DOCUMENT PROCESSOR     LANGGRAPH ENGINE
          |                    |
          v                    v
    TEXT EXTRACTION       QUERY ANALYZER
          |                    |
          v                    v
       CHUNKING           RETRIEVAL ROUTER
          |                    |
          v                    v
      EMBEDDINGS          RETRIEVAL ENGINE
          |                    |
          v                    v
      VECTOR DB           RELEVANCE GRADER
                               |
                        +------+------+
                        |             |
                     RELEVANT      IRRELEVANT
                        |             |
                        |        CRAG CORRECTION
                        |             |
                        |        RE-RETRIEVAL
                        |             |
                        +------+------+
                               |
                               v
                         LLM GENERATOR
                               |
                               v
                       FAITHFULNESS GRADER
                               |
                        +------+------+
                        |             |
                    SUPPORTED     UNSUPPORTED
                        |             |
                        |         REGENERATION
                        |             |
                        +------+------+
                               |
                               v
                         FINAL ANSWER
                               |
                               v
                         USER RESPONSE
```

## **3. Architecture Layers**

The application is divided into eight logical layers.

| Layer                     | Responsibility                           |
| ------------------------- | ---------------------------------------- |
| Presentation Layer        | User interface and interaction           |
| API Layer                 | Request handling and authentication      |
| Document Processing Layer | Extraction, cleaning and chunking        |
| Embedding Layer           | Vector representation                    |
| Retrieval Layer           | Semantic and keyword search              |
| Intelligence Layer        | Self-RAG and CRAG evaluation             |
| Generation Layer          | Answer generation and verification       |
| Storage Layer             | Documents, vectors and execution history |

## **4. Component Architecture**

### **4.1 Presentation Layer**

**Technology:** React

Responsibilities:

- Upload enterprise documents.
- Display document processing status.
- Accept natural-language queries.
- Display generated answers.
- Display source citations.
- Show retrieval and verification status.
- Display query history.

### **4.2 API Layer**

**Technology:** FastAPI

Responsibilities:

- Document upload endpoints.
- Query execution endpoints.
- Document management endpoints.
- Query history endpoints.
- Health-check endpoints.
- Authentication and request validation.

Proposed API endpoints:

| Method | Endpoint                   | Purpose          |
| ------ | -------------------------- | ---------------- |
| POST   | `/api/v1/documents/upload` | Upload documents |
| GET    | `/api/v1/documents`        | List documents   |
| DELETE | `/api/v1/documents/{id}`   | Delete document  |
| POST   | `/api/v1/query`            | Ask questions    |
| GET    | `/api/v1/query/{id}`       | Get query result |
| GET    | `/api/v1/health`           | Health check     |

### **4.3 Document Processing Layer**

**Technology:** LangChain document loaders, PyMuPDF, python-docx.

Responsibilities:

1. Receive uploaded documents.
2. Validate document formats.
3. Extract text.
4. Remove unnecessary content.
5. Preserve page-level metadata.
6. Split documents into chunks.
7. Generate unique document and chunk IDs.

Supported formats:

- PDF
- DOCX
- TXT

Proposed chunking strategy:

| Parameter        | Initial configuration         |
| ---------------- | ----------------------------- |
| Chunk size       | 800 characters (~150–200 tokens) |
| Chunk overlap    | 150 characters                   |
| Splitting method | Recursive character splitting |
| Metadata         | Document ID, page, filename   |

These are starting values and should be optimized through retrieval experiments.

### **4.4 Embedding Layer**

**Technology:** BGE / Sentence Transformers.

Responsibilities:

- Convert text chunks into embeddings.
- Generate query embeddings.
- Maintain consistent embedding dimensions.
- Store vector representations.
- Support semantic similarity search.

Workflow:

```plaintext
Document Chunk
      |
      v
Embedding Model
      |
      v
Vector Representation
      |
      v
Vector Database
```

### **4.5 Retrieval Layer**

**Technology:** Qdrant + BM25.

Responsibilities:

- Semantic retrieval.
- Keyword-based retrieval.
- Hybrid search.
- Metadata filtering.
- Query expansion.
- Document reranking.

Retrieval workflow:

```plaintext
User Query
    |
    v
Query Processing
    |
    +------> BM25 Search
    |
    +------> Vector Search
                  |
                  v
            Result Fusion
                  |
                  v
              Reranker
                  |
                  v
          Top Relevant Chunks
```

Why hybrid search?

- Vector search understands semantic meaning.
- BM25 matches exact keywords.
- Combining both improves retrieval coverage, especially for technical terms and policy identifiers.

### **4.6 Intelligence Layer — Self-RAG + CRAG**

This is the most important layer of the project.

It contains two major intelligence mechanisms.

**A. Self-RAG**

Responsibilities:

- Decide whether retrieval is needed.
- Evaluate document relevance.
- Evaluate answer faithfulness.
- Evaluate answer usefulness.
- Trigger regeneration or abstention.

**B. Corrective RAG**

Responsibilities:

- Detect irrelevant retrieval results.
- Rewrite the original query.
- Perform additional retrieval.
- Optionally use approved external search.
- Supply improved context to the generator.

Important distinction:

Self-RAG is the reflection and decision mechanism, while CRAG is the retrieval correction mechanism.

### **4.7 Generation Layer**

**Technology:** Qwen 2.5 3B (`qwen2.5:3b` via Ollama) / GPT.

Responsibilities:

- Generate context-grounded answers.
- Combine information from multiple documents.
- Maintain source attribution.
- Avoid unsupported claims.
- Return structured responses.

Expected response:

```json
{
  "question": "What is the annual leave policy?",
  "answer": "Employees receive 24 annual leaves.",
  "status": "verified",
  "sources": [
    {
      "document": "HR_Policy.pdf",
      "page": 4
    }
  ],
  "faithfulness_score": 0.94
}
```

The score shown is illustrative, not a guaranteed model output.

### **4.8 Storage Layer**

**Technology:** PostgreSQL + Qdrant.

| Storage      | Data                                    |
| ------------ | --------------------------------------- |
| PostgreSQL   | Users, document metadata, query history |
| Qdrant       | Embeddings and chunk metadata           |
| File Storage | Original PDF, DOCX and TXT files        |

## **5. LangGraph Workflow Architecture**

LangGraph controls the execution of the RAG pipeline through nodes, conditional edges, and shared state.

### **5.1 Graph Nodes**

| Node                   | Responsibility                |
| ---------------------- | ----------------------------- |
| `query_analyzer`       | Understand user query         |
| `retrieval_router`     | Decide retrieval necessity    |
| `retrieve_documents`   | Retrieve document chunks      |
| `grade_documents`      | Evaluate relevance            |
| `rewrite_query`        | Improve poor queries          |
| `corrective_retrieval` | Execute CRAG correction       |
| `generate_answer`      | Generate answer               |
| `grade_faithfulness`   | Verify answer against context |
| `grade_answer`         | Evaluate usefulness           |
| `regenerate_answer`    | Regenerate unsupported answer |
| `final_response`       | Return final answer           |

### **5.2 Graph Execution**

[- YouTube](https://images.openai.com/static-rsc-4/YIjmWqMENLOFF9fksWCNw5R8IrcIiX0M_09H591bg4YE3lEQugOGvwPG9odI8gOIbifhPWedI6ikWQzkBTVibOSGtYELz8zskdPtIadsorPgsaOrWHdDaCv4Uvb6sshzBBKNkmxvy9FqmYiiNR8yk2JhSD5QnRJYQs6T32D7rvQ?purpose=inline)

[youtube.com](https://www.youtube.com/watch?v=pbAd8O1Lvm4\&utm_source=chatgpt.com)

```plaintext
          START
            |
            v
      QUERY ANALYZER
            |
            v
      RETRIEVAL ROUTER
            |
       +----+----+
       |         |
      YES        NO
       |         |
       v         |
    RETRIEVER    |
       |         |
       v         |
  DOCUMENT GRADER|
       |         |
   +---+---+     |
   |       |     |
RELEVANT  POOR   |
   |       |     |
   |       v     |
   |  QUERY REWRITE
   |       |
   |       v
   |  CORRECTIVE RETRIEVAL
   |       |
   +---+---+
       |
       v
  ANSWER GENERATION
       |
       v
 FAITHFULNESS CHECK
       |
   +---+---+
   |       |
 PASS     FAIL
   |       |
   |    REGENERATE
   |       |
   +---+---+
       |
       v
  FINAL RESPONSE
       |
      END
```

Implementation requirements:

- Maintain shared graph state.
- Use conditional routing.
- Limit retrieval retries.
- Limit answer regeneration attempts.
- Support error handling.
- Record evaluation results.

## **6. Shared Graph State Design**

All LangGraph nodes will communicate through a common state object.

Proposed state:

```python
from typing import TypedDict, List, Optional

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

The state is updated as the graph progresses, allowing different nodes to access previous execution results.

## **7. Database Architecture**

### **7.1 PostgreSQL Tables**

| Table             | Purpose                            |
| ----------------- | ---------------------------------- |
| `users`           | User information                   |
| `documents`       | Uploaded document metadata         |
| `document_chunks` | Chunk references and metadata      |
| `queries`         | User queries                       |
| `query_results`   | Generated responses                |
| `retrieval_logs`  | Retrieved document information     |
| `evaluation_logs` | Relevance and faithfulness results |

### **7.2 Qdrant Collections**

Canonical collection (see `schema.md` §6):

`enterprise_documents`

Payload fields:

```json
{
  "document_id": "document-uuid",
  "chunk_id": "chunk-uuid",
  "owner_id": "user-uuid",
  "filename": "HR_Policy.pdf",
  "page_number": 4,
  "section": "Annual Leave Policy",
  "content": "Employees receive 24 annual leaves."
}
```

Store the original chunk text in Qdrant payloads or a separate document-chunk store, depending on indexing and retrieval requirements.

## **8. End-to-End Data Flow**

The application has two independent workflows.

### **Workflow A: Document Ingestion**

```plaintext
Upload Document
      |
      v
File Validation
      |
      v
Text Extraction
      |
      v
Text Cleaning
      |
      v
Chunking
      |
      v
Metadata Generation
      |
      v
Embedding Generation
      |
      v
Qdrant Storage
      |
      v
PostgreSQL Metadata
      |
      v
INGESTION COMPLETED
```

### **Workflow B: Query Processing**

```plaintext
User Query
    |
    v
FastAPI
    |
    v
LangGraph
    |
    v
Query Analysis
    |
    v
Adaptive Retrieval
    |
    v
Hybrid Search
    |
    v
Document Relevance Grading
    |
    v
CRAG Correction if required
    |
    v
Answer Generation
    |
    v
Faithfulness Verification
    |
    v
Regeneration / Abstention
    |
    v
Source Citations
    |
    v
Final Response
```

## **9. Error Handling Architecture**

| Failure               | System Behaviour                      |
| --------------------- | ------------------------------------- |
| Unsupported file      | Reject upload                         |
| Corrupted document    | Mark ingestion failed                 |
| Extraction failure    | Log error and report document         |
| Embedding failure     | Retry indexing                        |
| Vector DB unavailable | Return controlled service error       |
| No relevant documents | Abstain or use approved fallback      |
| LLM timeout           | Controlled retry                      |
| Unsupported answer    | Regenerate or abstain                 |
| Maximum retry reached | Return insufficient-evidence response |

**Important:** External web search must be explicitly configured and approved. Enterprise-only questions should not silently use public internet sources.

## **10. Security Architecture**

Security requirements:

- User authentication.
- Role-based document access.
- Document-level access control.
- Secure file storage.
- API request validation.
- File size and MIME type validation.
- Sensitive data protection.
- Audit logging.

A critical rule: retrieval must enforce user permissions before returning chunks to the LLM. A document belonging to one department must not become accessible to an unauthorized user through semantic search.

## **11. Observability and Monitoring**

Track each workflow execution using a unique `trace_id`.

Important logs:

- Query received.
- Retrieval decision.
- Retrieved document IDs.
- Relevance evaluation.
- Query rewriting.
- Corrective retrieval attempts.
- Generation latency.
- Faithfulness evaluation.
- Regeneration count.
- Final response status.

Recommended monitoring:

- LangSmith for LangChain/LangGraph traces.
- Python logging for application logs.
- Prometheus/Grafana for system metrics.

## **12. Deployment Architecture**

Recommended initial deployment:

```plaintext
                USER
                  |
                  v
             REACT APP
                  |
                  v
             FASTAPI
                  |
                  v
             LANGGRAPH
                  |
          +-------+-------+
          |       |       |
          v       v       v
         LLM   QDRANT  POSTGRES
          |
          v
      EMBEDDING MODEL

      DOCUMENT STORAGE
          |
          v
      PDF / DOCX / TXT
```

Use Docker Compose initially to run:

- Frontend.
- FastAPI backend.
- PostgreSQL.
- Qdrant.
- LLM service (if locally hosted).

## **13. Recommended Project Folder Structure**

```plaintext
self-reflective-rag/
│
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── api/
│   │   │   ├── documents.py
│   │   │   └── query.py
│   │   │
│   │   ├── ingestion/
│   │   │   ├── loaders.py
│   │   │   ├── extractor.py
│   │   │   ├── chunker.py
│   │   │   └── embeddings.py
│   │   │
│   │   ├── retrieval/
│   │   │   ├── vector_search.py
│   │   │   ├── bm25_search.py
│   │   │   ├── hybrid_search.py
│   │   │   └── reranker.py
│   │   │
│   │   ├── rag/
│   │   │   ├── self_rag.py
│   │   │   ├── corrective_rag.py
│   │   │   ├── generator.py
│   │   │   └── evaluator.py
│   │   │
│   │   ├── graph/
│   │   │   ├── state.py
│   │   │   ├── nodes.py
│   │   │   ├── edges.py
│   │   │   └── workflow.py
│   │   │
│   │   ├── database/
│   │   ├── models/
│   │   ├── services/
│   │   └── config/
│   │
│   └── requirements.txt
│
├── frontend/
│
├── data/
│   ├── uploads/
│   └── processed/
│
├── evaluation/
│   ├── test_dataset.json
│   ├── evaluate_retrieval.py
│   ├── evaluate_faithfulness.py
│   └── benchmark.py
│
├── tests/
│
├── docker-compose.yml
├── .env.example
├── objective.md
├── prd.md
├── architecture.md
├── trd.md
└── README.md
```

## **14. Architecture Decisions**

| Decision      | Selected Approach  | Reason                               |
| ------------- | ------------------ | ------------------------------------ |
| Backend       | FastAPI            | Async API support                    |
| RAG framework | LangChain          | Document and retrieval abstractions  |
| Workflow      | LangGraph          | Conditional graph execution          |
| Vector DB     | Qdrant             | Vector search and metadata filtering |
| Relational DB | PostgreSQL         | Structured application data          |
| Retrieval     | Hybrid             | Semantic + keyword matching          |
| Reranking     | BGE Reranker       | Improve document ranking             |
| LLM           | Qwen 2.5 3B (`qwen2.5:3b`) / GPT | Answer generation and evaluation |
| Evaluation    | RAGAS              | RAG quality measurement              |

## **15. Architecture Principles**

1. **Modularity:** Each component should operate independently.
2. **Evidence-first generation:** Answers must be grounded in retrieved evidence.
3. **Adaptive retrieval:** Retrieval should depend on query requirements.
4. **Corrective execution:** Poor retrieval should trigger recovery.
5. **Bounded reflection:** Evaluation and regeneration must have retry limits.
6. **Traceability:** Every answer should be linked to supporting sources.
7. **Security-first retrieval:** Access permissions must be enforced before context reaches the LLM.
8. **Measurable quality:** Every major RAG component should be independently evaluated.

## **16. Final Architecture Outcome**

The final architecture will deliver a modular enterprise AI system with two major pipelines:

- **Ingestion Pipeline:** Documents → Extraction → Chunking → Embeddings → Vector Storage.
- **Intelligent Query Pipeline:** Query → Adaptive Retrieval → Relevance Evaluation → Corrective Retrieval → Generation → Faithfulness Verification → Final Answer.

The most important architectural component is the **LangGraph orchestration engine**, which connects Self-RAG, CRAG, retrieval, generation, and verification into one controlled workflow.

**Implementation recommendation:** Build the baseline RAG pipeline first, then add Self-RAG, CRAG and answer verification as separate LangGraph nodes. This makes it possible to benchmark each improvement independently rather than building one complex, difficult-to-debug workflow.