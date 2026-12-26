# **objective.md**

# **Self-Reflective Enterprise Knowledge Assistant**

## **1. Project Overview**

The **Self-Reflective Enterprise Knowledge Assistant** is an AI-powered document intelligence system that allows users to upload and query enterprise documents such as PDFs, DOCX files, company policies, SOPs, technical documentation, and internal reports.

The system uses Advanced Retrieval-Augmented Generation (RAG), Self-RAG, Corrective RAG (CRAG), and LangGraph to retrieve relevant information, evaluate document relevance, generate evidence-based answers, and verify answer faithfulness.

Its primary objective is to minimize hallucinations and provide accurate, context-aware answers grounded in enterprise knowledge.

## **2. Problem Statement**

Traditional RAG systems retrieve documents and directly pass them to an LLM for answer generation.

However, they may suffer from:

- Irrelevant document retrieval.
- Incorrect or incomplete context.
- Hallucinated answers.
- Unsupported statements.
- Inability to identify insufficient information.
- No systematic correction when retrieval fails.

This project aims to solve these problems by introducing retrieval evaluation, corrective retrieval, and answer self-reflection.

## **3. Primary Objectives**

1. **Enterprise Document Ingestion**
   - Upload PDF, DOCX, and TXT documents.
   - Extract and preprocess document content.
   - Split documents into meaningful chunks.
   - Generate embeddings and store them in a vector database.
2. **Intelligent Information Retrieval**
   - Understand user queries.
   - Perform semantic and keyword-based retrieval.
   - Retrieve relevant document chunks.
   - Support metadata-based filtering.
3. **Adaptive Retrieval (Self-RAG)**
   - Decide whether external document retrieval is required.
   - Evaluate retrieved document relevance.
   - Identify insufficient or irrelevant context.
   - Avoid unnecessary retrieval.
4. **Corrective Retrieval (CRAG)**
   - Evaluate retrieval quality.
   - Detect poor-quality retrieval results.
   - Reformulate queries when necessary.
   - Perform corrective retrieval or fallback search.
   - Use improved context for answer generation.
5. **Answer Generation**
   - Generate answers using retrieved enterprise knowledge.
   - Provide supporting document references.
   - Maintain contextual consistency.
   - Avoid unsupported assumptions.
6. **Answer Self-Reflection**
   - Evaluate answer faithfulness.
   - Check whether claims are supported by retrieved documents.
   - Evaluate answer relevance and usefulness.
   - Regenerate answers when verification fails.
   - Abstain when reliable evidence is unavailable.
7. **Workflow Orchestration**
   - Implement conditional workflows using LangGraph.
   - Manage retrieval, evaluation, generation, and correction nodes.
   - Support controlled retry loops.
   - Maintain execution state.

## **4. Core System Workflow**

```plaintext
       ENTERPRISE DOCUMENTS
                |
                v
       DOCUMENT INGESTION
                |
                v
        TEXT EXTRACTION
                |
                v
          CHUNKING
                |
                v
       EMBEDDING GENERATION
                |
                v
          VECTOR DB
                |
                |
          USER QUERY
                |
                v
         QUERY ANALYSIS
                |
                v
       RETRIEVAL DECISION
                |
                v
        DOCUMENT RETRIEVAL
                |
                v
       RELEVANCE EVALUATION
                |
          +-----+-----+
          |           |
       Relevant    Irrelevant
          |           |
          |      CORRECTIVE RAG
          |           |
          |      RE-RETRIEVAL
          |           |
          +-----+-----+
                |
                v
        ANSWER GENERATION
                |
                v
       FAITHFULNESS CHECK
                |
          +-----+-----+
          |           |
       Supported  Unsupported
          |           |
          |       REGENERATION
          |           |
          +-----+-----+
                |
                v
          FINAL ANSWER
         WITH CITATIONS
```

## **5. Key Functional Requirements**

| ID    | Requirement                                      |
| ----- | ------------------------------------------------ |
| FR-01 | Upload enterprise documents                      |
| FR-02 | Extract and preprocess document content          |
| FR-03 | Generate embeddings and index documents          |
| FR-04 | Retrieve relevant document chunks                |
| FR-05 | Dynamically decide whether retrieval is required |
| FR-06 | Evaluate retrieved document relevance            |
| FR-07 | Correct poor retrieval results                   |
| FR-08 | Generate context-grounded answers                |
| FR-09 | Evaluate answer faithfulness                     |
| FR-10 | Regenerate unsupported answers                   |
| FR-11 | Provide source citations                         |
| FR-12 | Abstain when sufficient evidence is unavailable  |
| FR-13 | Track workflow execution and evaluation metrics  |

## **6. Expected Outcomes**

The completed system should:

- Provide accurate answers from enterprise documents.
- Reduce irrelevant document retrieval.
- Reduce hallucinated and unsupported answers.
- Automatically correct poor retrieval results.
- Verify generated answers against source documents.
- Provide transparent source references.
- Handle questions when information is unavailable.
- Support modular and scalable RAG workflows.

## **7. Success Metrics**

| Metric                 | Purpose                                           |
| ---------------------- | ------------------------------------------------- |
| Retrieval Precision\@K | Measure retrieval relevance                       |
| Retrieval Recall\@K    | Measure relevant information coverage             |
| Faithfulness           | Measure evidence-supported answers                |
| Answer Relevancy       | Measure answer relevance                          |
| Context Precision      | Measure useful retrieved context                  |
| Hallucination Rate     | Measure unsupported claims                        |
| Response Latency       | Measure system speed                              |
| Retry Rate             | Measure frequency of correction                   |
| Abstention Accuracy    | Measure correct handling of insufficient evidence |

## **8. Technology Stack**

| Layer             | Technology                  |
| ----------------- | --------------------------- |
| Programming       | Python                      |
| Backend           | FastAPI                     |
| LLM               | Qwen 2.5 3B (`qwen2.5:3b`) / GPT |
| RAG Framework     | LangChain                   |
| Workflow Engine   | LangGraph                   |
| Embeddings        | BGE / Sentence Transformers |
| Vector Database   | Qdrant / Chroma             |
| Keyword Retrieval | BM25                        |
| Reranking         | BGE Reranker                |
| Database          | PostgreSQL                  |
| Evaluation        | RAGAS                       |

## **9. Project Scope**

**Included:**

- Enterprise document ingestion.
- Advanced RAG pipeline.
- Self-RAG reflection mechanisms.
- CRAG corrective retrieval.
- LangGraph orchestration.
- Answer verification.
- Citation generation.
- RAG performance evaluation.

**Out of scope (initial version):**

- Automatic modification of enterprise documents.
- Autonomous execution of business operations.
- Fine-tuning foundation models.
- Real-time enterprise application integrations.

## **10. Final Objective**

The ultimate goal is to develop an intelligent enterprise knowledge assistant that does not blindly trust retrieved information or generated answers.

Instead, it should **decide when to retrieve, evaluate what it retrieves, correct poor retrieval, verify what it generates, and provide answers only when sufficient supporting evidence exists.**

This project will demonstrate practical understanding of Advanced RAG, Self-RAG, Corrective RAG, LLM evaluation, and LangGraph-based agentic workflows.