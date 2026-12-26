import type {
  DocumentItem,
  DocumentStatusData,
  PaginationMeta,
  PermissionGrant,
  PermissionLevel,
  Visibility,
} from "../types/api";
import { apiRequest } from "./client";

export async function listDocuments(params: {
  page?: number;
  page_size?: number;
  status?: string;
} = {}): Promise<{ items: DocumentItem[]; pagination: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.page_size) qs.set("page_size", String(params.page_size));
  if (params.status) qs.set("status", params.status);
  const query = qs.toString();
  const res = await apiRequest<{ items: DocumentItem[]; pagination: PaginationMeta }>(
    `/documents${query ? `?${query}` : ""}`
  );
  return res.data;
}

export async function uploadDocument(
  file: File,
  visibility: Visibility
): Promise<{ document_id: string; filename: string; status: string; visibility: Visibility }> {
  const form = new FormData();
  form.append("file", file);
  form.append("visibility", visibility);
  const res = await apiRequest<{
    document_id: string;
    filename: string;
    status: string;
    visibility: Visibility;
  }>("/documents/upload", {
    method: "POST",
    body: form,
  });
  return res.data;
}

export async function getDocumentStatus(documentId: string): Promise<DocumentStatusData> {
  const res = await apiRequest<DocumentStatusData>(`/documents/${documentId}/status`);
  return res.data;
}

export async function deleteDocument(documentId: string): Promise<void> {
  await apiRequest<{ document_id: string }>(`/documents/${documentId}`, {
    method: "DELETE",
  });
}

export async function listPermissions(documentId: string): Promise<PermissionGrant[]> {
  const res = await apiRequest<{ items: PermissionGrant[] }>(
    `/documents/${documentId}/permissions`
  );
  return res.data.items;
}

export async function grantPermission(
  documentId: string,
  userId: string,
  permission: PermissionLevel
): Promise<void> {
  await apiRequest(`/documents/${documentId}/permissions`, {
    method: "POST",
    body: JSON.stringify({ user_id: userId, permission }),
  });
}

export async function revokePermission(documentId: string, userId: string): Promise<void> {
  await apiRequest(`/documents/${documentId}/permissions/${userId}`, {
    method: "DELETE",
  });
}
