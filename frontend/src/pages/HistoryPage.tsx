import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, RotateCcw, Search, X } from "lucide-react";
import { getQueryDetails, getQueryEvaluation, listHistory } from "../api/query";
import { AnswerMarkdown } from "../components/AnswerMarkdown";
import { CitationCard } from "../components/CitationCard";
import { VerificationBadge } from "../components/VerificationBadge";

export function HistoryPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!selectedId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedId]);

  const { data, isLoading } = useQuery({
    queryKey: ["history", page, statusFilter],
    queryFn: () =>
      listHistory({
        page,
        page_size: 10,
        status: statusFilter || undefined,
      }),
  });

  const {
    data: detail,
    isError: detailError,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: ["query-detail", selectedId],
    queryFn: () => getQueryDetails(selectedId!),
    enabled: Boolean(selectedId),
  });

  const { data: evaluation } = useQuery({
    queryKey: ["query-eval", selectedId],
    queryFn: () => getQueryEvaluation(selectedId!),
    enabled: Boolean(selectedId),
  });

  const items = data?.items || [];
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => item.query.toLowerCase().includes(q));
  }, [items, search]);

  const total = data?.pagination.total || 0;
  const totalPages = Math.max(1, Math.ceil(total / 10));

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-textPrimary">Query history</h1>
          <p className="mt-0.5 text-sm text-textSecondary">
            Inspect past questions, CRAG rewritten queries, citations, and verification logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-textSecondary" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter this page..."
              aria-label="Filter query history"
              className="h-9 w-52 rounded-lg border border-borderSubtle bg-surface pl-8 pr-3 text-xs text-textPrimary placeholder:text-textSecondary/70 focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-borderSubtle bg-surface px-3 text-xs text-textPrimary focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
          >
            <option value="">All statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="ABSTAINED">Abstained</option>
            <option value="FAILED">Failed</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-borderSubtle bg-surface/90 shadow-card backdrop-blur-md">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-borderSubtle bg-muted/50 text-textSecondary">
            <tr>
              <th className="px-4 py-3 font-medium">Question</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Created</th>
              <th className="px-4 py-3 text-right font-medium">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-borderSubtle">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, idx) => (
                <tr key={idx}>
                  <td colSpan={4} className="px-4 py-3.5">
                    <div className="h-4 w-full rounded bg-muted motion-safe:animate-pulse" />
                  </td>
                </tr>
              ))
            ) : filteredItems.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-textSecondary">
                  <p className="text-sm font-medium text-textPrimary">No matching queries</p>
                  <p className="mt-1 text-xs">
                    {items.length === 0
                      ? "Ask your first question in Chat to build history."
                      : "Try clearing the filter text or status selector."}
                  </p>
                </td>
              </tr>
            ) : (
              filteredItems.map((item) => (
                <tr key={item.query_id} className="hover:bg-muted/30">
                  <td className="max-w-[440px] truncate px-4 py-3 font-medium text-textPrimary">
                    {item.query}
                  </td>
                  <td className="px-4 py-3">
                    <VerificationBadge status={item.status} />
                  </td>
                  <td className="px-4 py-3 font-mono text-textSecondary tabular-nums">
                    {item.created_at ? new Date(item.created_at).toLocaleString() : "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.query_id)}
                      className="rounded-md px-2 py-1 text-xs font-medium text-accent hover:bg-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-textSecondary tabular-nums">
        <span>
          Page {page} of {totalPages} ({total} total)
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border border-borderSubtle bg-surface px-3 py-1.5 font-medium text-textPrimary hover:bg-muted disabled:opacity-40"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-borderSubtle bg-surface px-3 py-1.5 font-medium text-textPrimary hover:bg-muted disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>

      {selectedId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Query detail drawer"
          className="fixed inset-0 z-50 flex justify-end bg-black/40"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="h-full w-full max-w-[500px] space-y-5 overflow-y-auto border-l border-borderSubtle bg-surface p-6 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-borderSubtle pb-3">
              <h2 className="text-base font-semibold text-textPrimary">Query details</h2>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close drawer"
                className="rounded-lg p-1.5 text-textSecondary hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {detailError ? (
              <div className="rounded-xl border border-statusError/30 bg-red-500/10 p-4 text-xs text-statusError">
                <p>Could not load query details.</p>
                <button
                  type="button"
                  onClick={() => refetchDetail()}
                  className="mt-2 font-medium underline"
                >
                  Retry
                </button>
              </div>
            ) : !detail ? (
              <div className="space-y-3">
                <div className="h-4 w-3/4 rounded bg-muted motion-safe:animate-pulse" />
                <div className="h-20 w-full rounded bg-muted motion-safe:animate-pulse" />
              </div>
            ) : (
              <>
                <div>
                  <p className="text-xs font-medium text-textSecondary">Question</p>
                  <p className="mt-1 text-sm font-medium text-textPrimary">{detail.query}</p>
                </div>

                {detail.rewritten_query && detail.rewritten_query !== detail.query && (
                  <div className="rounded-xl border border-borderSubtle bg-muted/40 p-3 text-xs">
                    <p className="font-medium text-textSecondary">CRAG query rewrite</p>
                    <div className="mt-1.5 flex items-start gap-2 text-textPrimary">
                      <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                      <span className="font-mono">{detail.rewritten_query}</span>
                    </div>
                  </div>
                )}

                <div>
                  <p className="mb-1 text-xs font-medium text-textSecondary">Answer</p>
                  <AnswerMarkdown
                    text={detail.answer}
                    maxSources={detail.sources?.length || 0}
                    onCitationClick={(idx) => {
                      setHighlightedIndex(idx);
                      document
                        .getElementById(`history-citation-${idx}`)
                        ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                      setTimeout(() => setHighlightedIndex(null), 2000);
                    }}
                  />
                </div>

                {evaluation && (
                  <div className="space-y-2.5 rounded-xl border border-borderSubtle bg-muted/40 p-3.5 text-xs">
                    <p className="font-semibold text-textPrimary">Evaluation scorecard</p>
                    <div className="flex flex-wrap gap-2">
                      <VerificationBadge
                        status={evaluation.retrieval_quality}
                        label={`Retrieval: ${(evaluation.retrieval_quality || "skipped").toLowerCase()}`}
                      />
                      <VerificationBadge
                        status={evaluation.faithfulness}
                        label={`Faithfulness: ${(evaluation.faithfulness || "skipped").toLowerCase()}`}
                      />
                      <VerificationBadge
                        status={evaluation.answer_relevance}
                        label={`Relevance: ${(evaluation.answer_relevance || "skipped").toLowerCase()}`}
                      />
                    </div>
                    <p className="font-mono text-xs text-textSecondary tabular-nums">
                      Retries: {evaluation.retrieval_retry_count} · Regenerations: {evaluation.regeneration_count}
                    </p>
                  </div>
                )}

                {detail.sources && detail.sources.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-textSecondary">
                      Sources ({detail.sources.length})
                    </p>
                    {detail.sources.map((src, idx) => (
                      <CitationCard
                        key={src.chunk_id}
                        source={src}
                        index={idx + 1}
                        idPrefix="history-citation"
                        highlighted={highlightedIndex === idx + 1}
                      />
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => navigate("/chat", { state: { rerunQuery: detail.query } })}
                  className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 text-xs font-medium text-white hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Re-run in chat
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
