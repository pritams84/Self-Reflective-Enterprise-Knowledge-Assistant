import type {
  HistoryItem,
  PaginationMeta,
  QueryEvaluationData,
  QueryResultData,
} from "../types/api";
import { apiRequest } from "./client";

export async function submitQuery(input: {
  query: string;
  document_ids?: string[];
  include_sources?: boolean;
  allow_web_search?: boolean;
}): Promise<QueryResultData> {
  const res = await apiRequest<QueryResultData>("/query", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function getQueryDetails(queryId: string): Promise<QueryResultData> {
  const res = await apiRequest<QueryResultData>(`/query/${queryId}`);
  return res.data;
}

export async function getQueryEvaluation(queryId: string): Promise<QueryEvaluationData> {
  const res = await apiRequest<QueryEvaluationData>(`/query/${queryId}/evaluation`);
  return res.data;
}

export async function listHistory(params: {
  page?: number;
  page_size?: number;
  status?: string;
  start_date?: string;
  end_date?: string;
} = {}): Promise<{ items: HistoryItem[]; pagination: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.page_size) qs.set("page_size", String(params.page_size));
  if (params.status) qs.set("status", params.status);
  if (params.start_date) qs.set("start_date", params.start_date);
  if (params.end_date) qs.set("end_date", params.end_date);
  const query = qs.toString();
  const res = await apiRequest<{ items: HistoryItem[]; pagination: PaginationMeta }>(
    `/history${query ? `?${query}` : ""}`
  );
  return res.data;
}
