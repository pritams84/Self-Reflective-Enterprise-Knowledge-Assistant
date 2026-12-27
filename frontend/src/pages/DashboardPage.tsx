import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Layers,
  MessageSquare,
  RotateCcw,
  UploadCloud,
} from "lucide-react";
import { listDocuments } from "../api/documents";
import { fetchHealth } from "../api/health";
import { listHistory } from "../api/query";
import { useAuth } from "../context/AuthContext";
import { VerificationBadge } from "../components/VerificationBadge";

function ProgressRow({
  label,
  count,
  total,
  barClass,
}: {
  label: string;
  count: number;
  total: number;
  barClass: string;
}) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-textSecondary">{label}</span>
        <span className="font-mono font-medium text-textPrimary tabular-nums">
          {count} <span className="text-textSecondary">({pct}%)</span>
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full transition-[width] ${barClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: docsData, isLoading: docsLoading } = useQuery({
    queryKey: ["dashboard-documents"],
    queryFn: () => listDocuments({ page: 1, page_size: 100 }),
    staleTime: 15_000,
  });

  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ["dashboard-history"],
    queryFn: () => listHistory({ page: 1, page_size: 50 }),
    staleTime: 15_000,
  });

  const { data: healthData, isError: healthError } = useQuery({
    queryKey: ["health"],
    queryFn: fetchHealth,
    refetchInterval: 30_000,
    retry: 1,
  });

  const docs = docsData?.items || [];
  const totalDocs = docsData?.pagination.total ?? docs.length;
  const queries = historyData?.items || [];
  const totalQueries = historyData?.pagination.total ?? queries.length;

  const stats = useMemo(() => {
    const readyDocs = docs.filter((d) => d.status === "COMPLETED").length;
    const totalChunks = docs.reduce((acc, d) => acc + (d.total_chunks || 0), 0);
    const pdfCount = docs.filter((d) => d.file_type.toLowerCase() === "pdf").length;
    const docxCount = docs.filter((d) => d.file_type.toLowerCase() === "docx").length;
    const txtCount = docs.filter((d) => d.file_type.toLowerCase() === "txt").length;
    const privateCount = docs.filter((d) => d.visibility === "private").length;
    const orgCount = docs.filter((d) => d.visibility === "org").length;

    const completedQ = queries.filter((q) => q.status === "COMPLETED").length;
    const abstainedQ = queries.filter((q) => q.status === "ABSTAINED").length;
    const failedQ = queries.filter((q) => q.status === "FAILED").length;
    const verifiedRate =
      queries.length > 0 ? Math.round((completedQ / queries.length) * 100) : 0;

    return {
      readyDocs,
      totalChunks,
      pdfCount,
      docxCount,
      txtCount,
      privateCount,
      orgCount,
      completedQ,
      abstainedQ,
      failedQ,
      verifiedRate,
    };
  }, [docs, queries]);

  const services = healthData
    ? [
        { name: "API", ok: healthData.api === "healthy" },
        { name: "PostgreSQL", ok: healthData.postgresql === "healthy" },
        { name: "Qdrant", ok: healthData.qdrant === "healthy" },
        { name: "LLM", ok: healthData.llm_provider === "healthy" },
      ]
    : [];
  const allHealthy = !healthError && services.length > 0 && services.every((s) => s.ok);

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 p-6">
      {/* Welcome header & quick actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-textPrimary">
            Welcome back, {user?.username || "User"}
          </h1>
          <p className="mt-0.5 text-sm text-textSecondary">
            Live overview of your authorized documents, recent queries, and system status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/documents"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-borderSubtle bg-surface/90 px-3.5 text-xs font-medium text-textPrimary shadow-sm backdrop-blur-md hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            <UploadCloud className="h-4 w-4" />
            Upload document
          </Link>
          <Link
            to="/chat"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-medium text-white shadow-sm hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          >
            <MessageSquare className="h-4 w-4" />
            Ask a question
          </Link>
        </div>
      </div>

      {/* 4-card KPI strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-borderSubtle bg-surface/90 p-4 shadow-card backdrop-blur-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-textSecondary">Authorized documents</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent/10 text-accent">
              <FileText className="h-4 w-4" />
            </span>
          </div>
          {docsLoading ? (
            <div className="mt-3 h-7 w-16 rounded bg-muted motion-safe:animate-pulse" />
          ) : (
            <>
              <p className="mt-2 text-2xl font-semibold text-textPrimary tabular-nums">
                {totalDocs}
              </p>
              <p className="mt-0.5 text-xs text-textSecondary tabular-nums">
                {stats.readyDocs} ready for chat
              </p>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-borderSubtle bg-surface/90 p-4 shadow-card backdrop-blur-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-textSecondary">Indexed chunks</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-muted text-textPrimary">
              <Layers className="h-4 w-4" />
            </span>
          </div>
          {docsLoading ? (
            <div className="mt-3 h-7 w-20 rounded bg-muted motion-safe:animate-pulse" />
          ) : (
            <>
              <p className="mt-2 text-2xl font-semibold text-textPrimary tabular-nums">
                {stats.totalChunks}
              </p>
              <p className="mt-0.5 text-xs text-textSecondary">
                Searchable passages
              </p>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-borderSubtle bg-surface/90 p-4 shadow-card backdrop-blur-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-textSecondary">Total queries</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-green-500/10 text-statusPassed">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          {historyLoading ? (
            <div className="mt-3 h-7 w-16 rounded bg-muted motion-safe:animate-pulse" />
          ) : (
            <>
              <p className="mt-2 text-2xl font-semibold text-textPrimary tabular-nums">
                {totalQueries}
              </p>
              <p className="mt-0.5 text-xs text-textSecondary tabular-nums">
                {stats.verifiedRate}% completed rate
              </p>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-borderSubtle bg-surface/90 p-4 shadow-card backdrop-blur-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-textSecondary">System health</span>
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                allHealthy
                  ? "bg-green-500/10 text-statusPassed"
                  : "bg-red-500/10 text-statusError"
              }`}
            >
              <Activity className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-lg font-semibold text-textPrimary">
            {healthError ? "Unavailable" : allHealthy ? "All healthy" : "Checking..."}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {services.map((svc) => (
              <span
                key={svc.name}
                className="inline-flex items-center gap-1 rounded-full border border-borderSubtle bg-muted/60 px-2 py-0.5 text-xs text-textSecondary"
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    svc.ok ? "bg-statusPassed" : "bg-statusError"
                  }`}
                />
                {svc.name}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Bento Breakdown & Recent Activity */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Library & Query Breakdown */}
        <div className="space-y-5 lg:col-span-5">
          <section className="rounded-2xl border border-borderSubtle bg-surface/90 p-5 shadow-card backdrop-blur-md">
            <h2 className="text-sm font-semibold text-textPrimary">Library breakdown</h2>
            <p className="mt-0.5 text-xs text-textSecondary">
              File types and visibility across your {docs.length} loaded documents.
            </p>
            <div className="mt-4 space-y-3">
              <ProgressRow
                label="PDF documents"
                count={stats.pdfCount}
                total={docs.length}
                barClass="bg-statusError"
              />
              <ProgressRow
                label="DOCX documents"
                count={stats.docxCount}
                total={docs.length}
                barClass="bg-accent"
              />
              <ProgressRow
                label="TXT documents"
                count={stats.txtCount}
                total={docs.length}
                barClass="bg-textSecondary"
              />
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-borderSubtle pt-3 text-xs text-textSecondary tabular-nums">
              <span>Private: {stats.privateCount}</span>
              <span>Organization: {stats.orgCount}</span>
            </div>
          </section>

          <section className="rounded-2xl border border-borderSubtle bg-surface/90 p-5 shadow-card backdrop-blur-md">
            <h2 className="text-sm font-semibold text-textPrimary">Query outcomes</h2>
            <p className="mt-0.5 text-xs text-textSecondary">
              Based on your {queries.length} most recent questions.
            </p>
            <div className="mt-4 space-y-3">
              <ProgressRow
                label="Completed"
                count={stats.completedQ}
                total={queries.length}
                barClass="bg-statusPassed"
              />
              <ProgressRow
                label="Abstained"
                count={stats.abstainedQ}
                total={queries.length}
                barClass="bg-statusWarn"
              />
              <ProgressRow
                label="Failed"
                count={stats.failedQ}
                total={queries.length}
                barClass="bg-statusError"
              />
            </div>
          </section>
        </div>

        {/* Right: Recent Questions & Recent Documents */}
        <div className="space-y-5 lg:col-span-7">
          <section className="rounded-2xl border border-borderSubtle bg-surface/90 p-5 shadow-card backdrop-blur-md">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-accent" />
                <h2 className="text-sm font-semibold text-textPrimary">Recent questions</h2>
              </div>
              <Link
                to="/history"
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {historyLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-11 rounded-xl bg-muted motion-safe:animate-pulse" />
                ))}
              </div>
            ) : queries.length === 0 ? (
              <div className="rounded-xl border border-dashed border-borderSubtle p-5 text-center text-xs text-textSecondary">
                No questions yet. Start in{" "}
                <Link to="/chat" className="font-medium text-accent hover:underline">
                  Chat
                </Link>
                .
              </div>
            ) : (
              <div className="divide-y divide-borderSubtle">
                {queries.slice(0, 5).map((q) => (
                  <div
                    key={q.query_id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-textPrimary">
                        {q.query}
                      </p>
                      <p className="mt-0.5 text-xs text-textSecondary tabular-nums">
                        {q.created_at ? new Date(q.created_at).toLocaleString() : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <VerificationBadge status={q.status} />
                      <button
                        type="button"
                        onClick={() => navigate("/chat", { state: { rerunQuery: q.query } })}
                        aria-label={`Re-run "${q.query}" in chat`}
                        title="Re-run in chat"
                        className="rounded-lg p-1.5 text-textSecondary hover:bg-muted hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-borderSubtle bg-surface/90 p-5 shadow-card backdrop-blur-md">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-accent" />
                <h2 className="text-sm font-semibold text-textPrimary">Recent documents</h2>
              </div>
              <Link
                to="/documents"
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                Manage
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {docsLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-11 rounded-xl bg-muted motion-safe:animate-pulse" />
                ))}
              </div>
            ) : docs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-borderSubtle p-5 text-center text-xs text-textSecondary">
                No documents uploaded yet.{" "}
                <Link to="/documents" className="font-medium text-accent hover:underline">
                  Upload your first file
                </Link>
                .
              </div>
            ) : (
              <div className="divide-y divide-borderSubtle">
                {docs.slice(0, 5).map((d) => (
                  <div
                    key={d.document_id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-textPrimary">
                        {d.filename}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-textSecondary tabular-nums">
                        {d.file_type.toUpperCase()} · {d.total_chunks} chunks
                      </p>
                    </div>
                    <VerificationBadge status={d.status} />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
