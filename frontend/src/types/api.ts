export type VerificationStatus = "PASSED" | "FAILED" | "SKIPPED" | "ABSTAINED";
export type RelevanceStatus = "RELEVANT" | "IRRELEVANT" | "PARTIAL" | "SKIPPED";
export type QueryStatus = "COMPLETED" | "ABSTAINED" | "FAILED" | "PENDING" | "RUNNING";
export type DocumentStatus =
  | "UPLOADED"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED"
  | "DELETING"
  | "DELETED";
export type Visibility = "private" | "org";
export type PermissionLevel = "READ" | "WRITE" | "ADMIN";

export interface ApiSuccess<T> {
  success: true;
  message: string;
  trace_id: string;
  data: T;
}

export interface ApiErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
    trace_id: string;
    details?: Record<string, string>;
  };
}

export interface UserProfile {
  user_id: string;
  username: string;
  email: string;
  role: string;
}

export interface LoginData {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export interface PaginationMeta {
  page: number;
  page_size: number;
  total: number;
}

export interface DocumentItem {
  document_id: string;
  owner_id?: string;
  filename: string;
  file_type: string;
  visibility: Visibility;
  status: DocumentStatus;
  total_chunks: number;
  error_message?: string | null;
  created_at: string | null;
}

export interface DocumentStatusData {
  document_id: string;
  status: DocumentStatus;
  stage: string | null;
  progress: number;
  total_chunks: number;
  error_message?: string | null;
}

export interface PermissionGrant {
  user_id: string;
  permission: PermissionLevel;
}

export interface SourceCitation {
  document_id: string;
  filename: string;
  chunk_id: string;
  page_number: number | null;
  section: string | null;
  snippet: string;
}

export interface QueryExecution {
  retrieval_method: "hybrid" | "hybrid+web" | "direct" | "none";
  retrieval_retries: number;
  regeneration_count: number;
  latency_ms?: number;
}

export interface QueryVerification {
  faithfulness: VerificationStatus;
  answer_relevance: RelevanceStatus;
}

export interface QueryResultData {
  query_id: string;
  query?: string;
  rewritten_query?: string | null;
  status: QueryStatus;
  answer: string;
  sources: SourceCitation[];
  verification: QueryVerification;
  execution: QueryExecution;
  created_at?: string | null;
}

export interface HistoryItem {
  query_id: string;
  query: string;
  status: QueryStatus;
  created_at: string | null;
}

export interface QueryEvaluationData {
  query_id: string;
  retrieval_quality: RelevanceStatus | null;
  faithfulness: VerificationStatus | null;
  answer_relevance: RelevanceStatus | null;
  retrieval_retry_count: number;
  regeneration_count: number;
}

export interface HealthData {
  api: string;
  postgresql: string;
  qdrant: string;
  llm_provider: string;
}
