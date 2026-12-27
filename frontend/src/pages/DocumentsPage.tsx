import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  FileText,
  Layers,
  LayoutGrid,
  List,
  Search,
  Share2,
  Trash2,
} from "lucide-react";
import { deleteDocument, getDocumentStatus, listDocuments, uploadDocument } from "../api/documents";
import { ApiClientError } from "../api/client";
import { ConfirmModal } from "../components/ConfirmModal";
import { PermissionModal } from "../components/PermissionModal";
import { VerificationBadge } from "../components/VerificationBadge";
import { FileDropzone } from "../components/ui/FileDropzone";
import type { DocumentItem, Visibility } from "../types/api";

const STATUS_FILTERS = ["All", "COMPLETED", "PROCESSING", "FAILED"] as const;

function fileTypeBadgeClass(fileType: string): string {
  const ft = fileType.toLowerCase();
  if (ft === "pdf") return "bg-red-500/10 text-statusError border-red-500/20";
  if (ft === "docx") return "bg-accent/10 text-accent border-accent/20";
  return "bg-muted text-textSecondary border-borderSubtle";
}

function DocumentStatusCell({ doc }: { doc: DocumentItem }) {
  const isActive = doc.status === "UPLOADED" || doc.status === "PROCESSING";
  const { data } = useQuery({
    queryKey: ["doc-status", doc.document_id],
    queryFn: () => getDocumentStatus(doc.document_id),
    enabled: isActive,
    refetchInterval: (q) => {
      const st = q.state.data?.status;
      if (st === "COMPLETED" || st === "FAILED" || st === "DELETED") return false;
      return 2000;
    },
  });

  const status = data?.status || doc.status;
  const progress = data?.progress ?? (status === "COMPLETED" ? 100 : 0);

  return (
    <div className="space-y-1.5">
      <VerificationBadge status={status} />
      {(status === "UPLOADED" || status === "PROCESSING") && (
        <div className="h-1.5 w-28 overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-accent transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      )}
    </div>
  );
}

export function DocumentsPage() {
  const qc = useQueryClient();
  const [visibility, setVisibility] = useState<Visibility>("private");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [shareDoc, setShareDoc] = useState<DocumentItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<{ message: string; traceId?: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["documents"],
    queryFn: () => listDocuments({ page: 1, page_size: 100 }),
    refetchInterval: 5000,
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => uploadDocument(file, visibility),
    onSuccess: (res) => {
      setError(null);
      setNotice(`Uploaded "${res.filename}". Indexing started.`);
      qc.invalidateQueries({ queryKey: ["documents"] });
      qc.invalidateQueries({ queryKey: ["documents-count"] });
    },
    onError: (err) => {
      setNotice(null);
      if (err instanceof ApiClientError) {
        setError({ message: err.message, traceId: err.traceId });
      } else {
        setError({ message: "Upload failed. Check the file type and size (max 25 MB)." });
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteDocument(id),
    onSuccess: () => {
      setError(null);
      setDeleteTarget(null);
      setNotice("Document removed from PostgreSQL and Qdrant.");
      qc.invalidateQueries({ queryKey: ["documents"] });
      qc.invalidateQueries({ queryKey: ["documents-count"] });
    },
    onError: (err) => {
      setNotice(null);
      setDeleteTarget(null);
      if (err instanceof ApiClientError) {
        setError({ message: err.message, traceId: err.traceId });
      }
    },
  });

  const docs = data?.items || [];
  const completedCount = useMemo(
    () => docs.filter((d) => d.status === "COMPLETED").length,
    [docs]
  );
  const totalChunks = useMemo(
    () => docs.reduce((acc, d) => acc + (d.total_chunks || 0), 0),
    [docs]
  );

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs.filter((d) => {
      const matchName = !q || d.filename.toLowerCase().includes(q);
      const matchStatus =
        statusFilter === "All" ||
        (statusFilter === "PROCESSING"
          ? d.status === "PROCESSING" || d.status === "UPLOADED"
          : d.status === statusFilter);
      return matchName && matchStatus;
    });
  }, [docs, search, statusFilter]);

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-textPrimary">Documents</h1>
          <p className="mt-0.5 text-sm text-textSecondary">
            Upload PDF, DOCX, or TXT files (up to 25 MB) and manage access permissions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="doc-visibility" className="text-xs font-medium text-textSecondary">
            Default visibility
          </label>
          <select
            id="doc-visibility"
            aria-label="Document visibility"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as Visibility)}
            className="h-9 rounded-xl border border-borderSubtle bg-surface px-3 text-xs text-textPrimary shadow-sm focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
          >
            <option value="private">Private</option>
            <option value="org">Organization</option>
          </select>
        </div>
      </div>

      {/* 3-card KPI summary strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border border-borderSubtle bg-surface/90 p-4 shadow-card backdrop-blur-md">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent">
            <FileText className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs text-textSecondary">Total documents</p>
            <p className="text-lg font-semibold text-textPrimary tabular-nums">{docs.length}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-borderSubtle bg-surface/90 p-4 shadow-card backdrop-blur-md">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-500/10 text-statusPassed">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs text-textSecondary">Ready for chat</p>
            <p className="text-lg font-semibold text-textPrimary tabular-nums">{completedCount}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-borderSubtle bg-surface/90 p-4 shadow-card backdrop-blur-md">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-textPrimary">
            <Layers className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs text-textSecondary">Indexed chunks</p>
            <p className="text-lg font-semibold text-textPrimary tabular-nums">{totalChunks}</p>
          </div>
        </div>
      </div>

      <FileDropzone
        accept=".pdf,.docx,.txt"
        maxSizeMB={25}
        disabled={uploadMutation.isPending}
        onUpload={(file) => uploadMutation.mutate(file)}
      />

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between rounded-xl border border-statusPassed/30 bg-green-500/10 px-4 py-2.5 text-xs text-statusPassed"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-medium underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-xs text-statusError">
          <p className="font-medium">{error.message}</p>
          {error.traceId && (
            <p className="mt-1 font-mono text-xs opacity-80">Trace ID: {error.traceId}</p>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-textSecondary" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by filename..."
            aria-label="Search documents by filename"
            className="h-9 w-full rounded-xl border border-borderSubtle bg-surface pl-9 pr-3 text-xs text-textPrimary placeholder:text-textSecondary/70 shadow-sm focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTERS.map((st) => {
              const active = statusFilter === st;
              const label = st === "All" ? "All" : st.charAt(0) + st.slice(1).toLowerCase();
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
                    active
                      ? "border-accent bg-accent/10 text-accent"
                      : "border-borderSubtle bg-surface text-textSecondary hover:text-textPrimary"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="View mode"
            className="inline-flex rounded-xl border border-borderSubtle bg-surface p-0.5 shadow-sm"
          >
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label="Table view"
              className={`rounded-lg p-1.5 transition-colors ${
                viewMode === "table"
                  ? "bg-accent/10 text-accent"
                  : "text-textSecondary hover:text-textPrimary"
              }`}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
              className={`rounded-lg p-1.5 transition-colors ${
                viewMode === "grid"
                  ? "bg-accent/10 text-accent"
                  : "text-textSecondary hover:text-textPrimary"
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {filteredDocs.length === 0 && !isLoading ? (
        <div className="rounded-2xl border border-borderSubtle bg-surface/90 px-4 py-10 text-center shadow-card backdrop-blur-md">
          <img
            src="/images/empty-docs.jpg"
            alt="Empty document archive tray"
            className="mx-auto mb-3 h-32 w-44 rounded-xl border border-borderSubtle bg-white object-cover"
          />
          <p className="text-sm font-medium text-textPrimary">
            {docs.length === 0
              ? "No documents uploaded yet"
              : "No documents match your filters"}
          </p>
          <p className="mt-1 text-xs text-textSecondary">
            {docs.length === 0
              ? "Drop a PDF, DOCX, or TXT file above to start indexing."
              : "Try clearing the search query or status filter."}
          </p>
          {docs.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setStatusFilter("All");
              }}
              className="mt-3 rounded-lg border border-borderSubtle bg-primary px-3 py-1.5 text-xs font-medium text-textPrimary hover:border-accent"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {isLoading
            ? Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-36 rounded-2xl border border-borderSubtle bg-surface p-4 shadow-card motion-safe:animate-pulse"
                />
              ))
            : filteredDocs.map((doc) => (
                <div
                  key={doc.document_id}
                  className="flex flex-col justify-between rounded-2xl border border-borderSubtle bg-surface/90 p-4 shadow-card backdrop-blur-md transition-[border-color,transform] motion-safe:hover:-translate-y-0.5 hover:border-accent/40"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`rounded-md border px-2 py-0.5 font-mono text-xs font-medium ${fileTypeBadgeClass(
                          doc.file_type
                        )}`}
                      >
                        {doc.file_type.toUpperCase()}
                      </span>
                      <span className="rounded-full border border-borderSubtle bg-muted/50 px-2 py-0.5 text-xs text-textSecondary">
                        {doc.visibility === "org" ? "Organization" : "Private"}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-sm font-semibold text-textPrimary">
                      {doc.filename}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-borderSubtle pt-3">
                    <div className="flex items-center gap-2">
                      <DocumentStatusCell doc={doc} />
                      <span className="font-mono text-xs text-textSecondary tabular-nums">
                        {doc.total_chunks} chunks
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setShareDoc(doc)}
                        aria-label={`Manage permissions for ${doc.filename}`}
                        className="rounded-md p-1.5 text-textSecondary hover:bg-muted hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                      >
                        <Share2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(doc)}
                        aria-label={`Delete ${doc.filename}`}
                        className="rounded-md p-1.5 text-textSecondary hover:bg-red-500/10 hover:text-statusError focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-borderSubtle bg-surface/90 shadow-card backdrop-blur-md">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-borderSubtle bg-muted/50 text-textSecondary">
              <tr>
                <th className="px-4 py-3 font-medium">Filename</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Visibility</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Chunks</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderSubtle">
              {isLoading ? (
                Array.from({ length: 3 }).map((_, idx) => (
                  <tr key={idx}>
                    <td colSpan={6} className="px-4 py-3.5">
                      <div className="h-4 w-full rounded bg-muted motion-safe:animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : (
                filteredDocs.map((doc) => (
                  <tr key={doc.document_id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 font-medium text-textPrimary">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 shrink-0 text-textSecondary" />
                        <span className="max-w-[320px] truncate">{doc.filename}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-md border px-1.5 py-0.5 font-mono text-xs font-medium ${fileTypeBadgeClass(
                          doc.file_type
                        )}`}
                      >
                        {doc.file_type.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full border border-borderSubtle bg-muted/50 px-2 py-0.5 text-xs text-textSecondary">
                        {doc.visibility === "org" ? "Organization" : "Private"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <DocumentStatusCell doc={doc} />
                    </td>
                    <td className="px-4 py-3 font-mono text-textSecondary tabular-nums">
                      {doc.total_chunks}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setShareDoc(doc)}
                          aria-label={`Manage permissions for ${doc.filename}`}
                          className="rounded-md p-1.5 text-textSecondary hover:bg-muted hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                        >
                          <Share2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(doc)}
                          aria-label={`Delete ${doc.filename}`}
                          className="rounded-md p-1.5 text-textSecondary hover:bg-red-500/10 hover:text-statusError focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {shareDoc && <PermissionModal doc={shareDoc} onClose={() => setShareDoc(null)} />}
      {deleteTarget && (
        <ConfirmModal
          title="Delete document"
          description={`Remove "${deleteTarget.filename}" from PostgreSQL and Qdrant? This action cannot be undone.`}
          loading={deleteMutation.isPending}
          onConfirm={() => deleteMutation.mutate(deleteTarget.document_id)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
