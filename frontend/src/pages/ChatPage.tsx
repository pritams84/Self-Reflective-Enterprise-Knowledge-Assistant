import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  FileText,
  Filter,
  Globe,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
  Zap,
} from "lucide-react";
import { listDocuments } from "../api/documents";
import { getQueryDetails, getQueryEvaluation, submitQuery } from "../api/query";
import { ApiClientError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { CitationCard } from "../components/CitationCard";
import { RecentChatsPanel } from "../components/RecentChatsPanel";
import { VerificationBadge } from "../components/VerificationBadge";
import {
  ChatInput,
  ChatInputSubmit,
  ChatInputTextArea,
} from "../components/ui/ChatInput";
import type {
  HistoryItem,
  QueryEvaluationData,
  QueryResultData,
} from "../types/api";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  result?: QueryResultData;
  evaluation?: QueryEvaluationData | null;
}

const EXAMPLE_PROMPTS = [
  {
    title: "HR policy",
    icon: FileText,
    prompt: "How many annual leaves do full-time employees receive?",
  },
  {
    title: "IT security SOP",
    icon: ShieldCheck,
    prompt: "What VPN is required on public Wi-Fi?",
  },
  {
    title: "Incident SLA",
    icon: Zap,
    prompt: "What is the SLA for Severity-1 production outages?",
  },
];

function formatLatency(ms?: number): string | null {
  if (ms === undefined || ms === null) return null;
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function TelemetryPill({ result }: { result: QueryResultData }) {
  const parts: string[] = [result.execution.retrieval_method];
  if (result.execution.retrieval_method !== "direct") {
    const retries = result.execution.retrieval_retries;
    parts.push(`${retries} ${retries === 1 ? "retry" : "retries"}`);
  }
  const lat = formatLatency(result.execution.latency_ms);
  if (lat) parts.push(lat);

  return (
    <span className="inline-flex items-center rounded-full border border-borderSubtle bg-muted/70 px-2.5 py-0.5 font-mono text-xs text-textSecondary tabular-nums">
      {parts.join(" · ")}
    </span>
  );
}

function renderWithInlineCitations(
  children: ReactNode,
  maxSources: number,
  onCitationClick: (idx: number) => void
): ReactNode {
  if (typeof children === "string") {
    const parts = children.split(/(\[\d+\])/g);
    if (parts.length === 1) return children;
    return parts.map((part, i) => {
      const m = part.match(/^\[(\d+)\]$/);
      if (m) {
        const idx = Number(m[1]);
        if (idx >= 1 && idx <= maxSources) {
          return (
            <button
              key={i}
              type="button"
              onClick={() => onCitationClick(idx)}
              aria-label={`Jump to source ${idx}`}
              className="mx-0.5 inline-flex items-center rounded-md bg-accent/10 px-1.5 py-0.5 align-baseline font-mono text-xs font-semibold text-accent hover:bg-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 tabular-nums"
            >
              [{idx}]
            </button>
          );
        }
      }
      return part;
    });
  }
  if (Array.isArray(children)) {
    return children.map((child, i) => (
      <span key={i}>{renderWithInlineCitations(child, maxSources, onCitationClick)}</span>
    ));
  }
  return children;
}

export function ChatPage() {
  const { user } = useAuth();
  const location = useLocation();
  const queryClient = useQueryClient();
  const initialQuery = (location.state as { rerunQuery?: string } | null)?.rerunQuery;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState(initialQuery || "");
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyOpenDesktop, setHistoryOpenDesktop] = useState(true);
  const [historyOpenMobile, setHistoryOpenMobile] = useState(false);

  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [docSearch, setDocSearch] = useState("");
  const [scopeOpen, setScopeOpen] = useState(false);
  const [allowWebSearch, setAllowWebSearch] = useState(true);
  const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>({});
  const [highlightedCitation, setHighlightedCitation] = useState<{
    msgId: string;
    index: number;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const [error, setError] = useState<{ message: string; traceId?: string } | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const scopeRef = useRef<HTMLDivElement>(null);

  const userInitials = (user?.username || "U")
    .split(/[\s._-]+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  const { data: docsData } = useQuery({
    queryKey: ["documents-completed"],
    queryFn: () => listDocuments({ page: 1, page_size: 100, status: "COMPLETED" }),
  });

  const completedDocs = docsData?.items || [];
  const filteredDocs = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    if (!q) return completedDocs;
    return completedDocs.filter((d) => d.filename.toLowerCase().includes(q));
  }, [completedDocs, docSearch]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, error]);

  useEffect(() => {
    if (!scopeOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (scopeRef.current && !scopeRef.current.contains(e.target as Node)) {
        setScopeOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [scopeOpen]);

  const queryMutation = useMutation({
    mutationFn: (q: string) =>
      submitQuery({
        query: q,
        document_ids: selectedDocIds.length > 0 ? selectedDocIds : undefined,
        include_sources: true,
        allow_web_search: allowWebSearch,
      }),
    onSuccess: (data) => {
      setMessages((prev) => [
        ...prev,
        { id: data.query_id, role: "assistant", text: data.answer, result: data },
      ]);
      setExpandedSources((prev) => ({ ...prev, [data.query_id]: true }));
      queryClient.invalidateQueries({ queryKey: ["chat-recent-history"] });
    },
    onError: (err) => {
      if (err instanceof ApiClientError) {
        setError({ message: err.message, traceId: err.traceId });
      } else {
        setError({ message: "Query failed. Check your connection and try again." });
      }
    },
  });

  const sendQuery = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || queryMutation.isPending) return;
    setError(null);
    setActiveHistoryId(null);
    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: "user", text: trimmed },
    ]);
    setInput("");
    queryMutation.mutate(trimmed);
  };

  const handleSelectHistory = async (item: HistoryItem) => {
    setError(null);
    setActiveHistoryId(item.query_id);
    setLoadingHistory(true);
    try {
      const [detail, evaluation] = await Promise.all([
        getQueryDetails(item.query_id),
        getQueryEvaluation(item.query_id).catch(() => null),
      ]);
      setMessages([
        { id: `u-${item.query_id}`, role: "user", text: detail.query || item.query },
        {
          id: item.query_id,
          role: "assistant",
          text: detail.answer,
          result: detail,
          evaluation,
        },
      ]);
      setExpandedSources((prev) => ({ ...prev, [item.query_id]: true }));
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError({ message: err.message, traceId: err.traceId });
      } else {
        setError({ message: "Could not load that chat. Please try again." });
      }
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleNewChat = () => {
    setActiveHistoryId(null);
    setMessages([]);
    setError(null);
    setHighlightedCitation(null);
  };

  const handleCitationClick = (msgId: string, idx: number) => {
    setExpandedSources((prev) => ({ ...prev, [msgId]: true }));
    setHighlightedCitation({ msgId, index: idx });
    setTimeout(() => {
      const el = document.getElementById(`citation-${msgId}-${idx}`);
      el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 60);
    setTimeout(() => {
      setHighlightedCitation((prev) =>
        prev && prev.msgId === msgId && prev.index === idx ? null : prev
      );
    }, 2400);
  };

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollDown(distanceFromBottom > 140);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendQuery(input);
  };

  const toggleDocId = (id: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="flex h-full overflow-hidden">
      {/* Main Chat Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact chat utility bar */}
        <div className="flex items-center justify-between gap-2 px-4 pt-3 sm:px-6">
          <div className="flex items-center gap-2">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleNewChat}
                className="inline-flex items-center gap-1.5 rounded-lg border border-borderSubtle bg-surface px-2.5 py-1 text-xs font-medium text-textSecondary shadow-sm hover:border-accent hover:text-textPrimary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                New chat
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setHistoryOpenMobile(true)}
              aria-label="Open recent chats"
              className="inline-flex items-center gap-1.5 rounded-lg border border-borderSubtle bg-surface px-2.5 py-1 text-xs font-medium text-textSecondary shadow-sm hover:text-textPrimary lg:hidden"
            >
              <Clock className="h-3.5 w-3.5" />
              Recent
            </button>
            <button
              type="button"
              onClick={() => setHistoryOpenDesktop((o) => !o)}
              aria-label={historyOpenDesktop ? "Hide recent chats" : "Show recent chats"}
              className="hidden items-center gap-1.5 rounded-lg border border-borderSubtle bg-surface px-2.5 py-1 text-xs font-medium text-textSecondary shadow-sm hover:text-textPrimary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 lg:inline-flex"
            >
              {historyOpenDesktop ? (
                <PanelRightClose className="h-3.5 w-3.5" />
              ) : (
                <PanelRightOpen className="h-3.5 w-3.5" />
              )}
              Recent chats
            </button>
          </div>
        </div>

        {/* Conversation stage */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="relative flex-1 overflow-y-auto px-4 py-5 sm:px-6"
        >
          <div className="mx-auto max-w-[820px] space-y-5">
            {loadingHistory ? (
              <div className="space-y-4 rounded-2xl border border-borderSubtle bg-surface p-6 shadow-card">
                <div className="h-4 w-1/3 rounded bg-muted motion-safe:animate-pulse" />
                <div className="h-3 w-full rounded bg-muted motion-safe:animate-pulse" />
                <div className="h-3 w-5/6 rounded bg-muted motion-safe:animate-pulse" />
                <div className="h-3 w-2/3 rounded bg-muted motion-safe:animate-pulse" />
              </div>
            ) : messages.length === 0 ? (
              <div className="py-4">
                <div className="mx-auto mb-5 max-w-[380px] overflow-hidden rounded-2xl border border-borderSubtle bg-white shadow-card">
                  <img
                    src="/images/empty-chat-kb.jpg"
                    alt="Layered translucent document cards and crystal prism"
                    className="h-44 w-full object-cover"
                  />
                </div>
                <div className="text-center">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent/10 px-3 py-1 text-xs font-medium text-accent">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Self-RAG &amp; CRAG verified
                  </span>
                  <h1 className="mt-3 text-2xl font-semibold tracking-tight text-textPrimary">
                    Ask your enterprise knowledge base
                  </h1>
                  <p className="mx-auto mt-1.5 max-w-[480px] text-sm text-textSecondary">
                    Answers come strictly from documents you can access, verified for faithfulness and backed by citations.
                  </p>
                </div>
                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  {EXAMPLE_PROMPTS.map(({ title, icon: Icon, prompt }) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendQuery(prompt)}
                      className="rounded-2xl border border-borderSubtle bg-surface p-4 text-left shadow-sm transition-[background-color,border-color,box-shadow,transform] motion-safe:hover:-translate-y-0.5 hover:border-accent hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent">
                        <Icon className="h-3.5 w-3.5" />
                        {title}
                      </span>
                      <p className="mt-1.5 text-xs leading-relaxed text-textPrimary">
                        {prompt}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) =>
                msg.role === "user" ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="inline-flex max-w-[85%] items-center gap-2.5 rounded-2xl border border-accent/20 bg-accent/10 px-4 py-2.5 text-sm text-textPrimary shadow-sm">
                      <span
                        aria-hidden="true"
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-white"
                      >
                        {userInitials}
                      </span>
                      <span className="leading-relaxed">{msg.text}</span>
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="space-y-3.5">
                    <article className="space-y-4 rounded-2xl border border-borderSubtle bg-surface p-5 shadow-card sm:p-6">
                      {msg.result && (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderSubtle pb-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <img
                              src="/images/brand-mark.jpg"
                              alt="Assistant"
                              className="h-6 w-6 rounded-md border border-borderSubtle bg-white object-cover"
                            />
                            <VerificationBadge
                              status={
                                msg.result.status === "ABSTAINED"
                                  ? "ABSTAINED"
                                  : msg.result.verification.faithfulness
                              }
                              label={
                                msg.result.status === "ABSTAINED"
                                  ? "Abstained"
                                  : msg.result.execution.retrieval_method === "direct"
                                  ? "Direct answer"
                                  : msg.result.verification.faithfulness === "PASSED"
                                  ? "Verified"
                                  : `Faithfulness: ${msg.result.verification.faithfulness.toLowerCase()}`
                              }
                            />
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const idx = messages.findIndex((m) => m.id === msg.id);
                                const prevUser = idx > 0 ? messages[idx - 1] : null;
                                if (prevUser?.role === "user") {
                                  sendQuery(prevUser.text);
                                }
                              }}
                              aria-label="Re-ask question"
                              className="inline-flex items-center gap-1 rounded-lg border border-borderSubtle bg-muted/50 px-2.5 py-1 text-xs font-medium text-textSecondary hover:bg-muted hover:text-textPrimary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Re-ask</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => copyText(msg.id, msg.text)}
                              aria-label="Copy answer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-borderSubtle bg-muted/50 px-2.5 py-1 text-xs font-medium text-textSecondary hover:bg-muted hover:text-textPrimary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-statusPassed" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      )}

                      {msg.result?.rewritten_query &&
                        msg.result.rewritten_query !==
                          messages.find((m) => m.id === `u-${msg.id}`)?.text && (
                          <div className="flex items-start gap-2 rounded-xl border border-borderSubtle bg-muted/40 px-3 py-2 text-xs text-textSecondary">
                            <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                            <span>
                              Rewritten query:{" "}
                              <span className="font-mono text-textPrimary">
                                {msg.result.rewritten_query}
                              </span>
                            </span>
                          </div>
                        )}

                      {msg.result?.status === "ABSTAINED" ? (
                        <div className="flex items-start gap-2.5 rounded-xl border border-statusWarn/40 bg-amber-500/10 p-3.5 text-sm leading-relaxed text-textPrimary">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-statusWarn" />
                          <p>{msg.text}</p>
                        </div>
                      ) : (
                        <div className="space-y-2.5 text-sm leading-relaxed text-textPrimary [&_a]:text-accent [&_a]:underline [&_code]:rounded [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_h1]:text-base [&_h1]:font-semibold [&_h2]:text-sm [&_h2]:font-semibold [&_h3]:text-sm [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-5 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:border [&_pre]:border-borderSubtle [&_pre]:bg-muted [&_pre]:p-3 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-borderSubtle [&_td]:px-2.5 [&_td]:py-1.5 [&_td]:text-xs [&_th]:border [&_th]:border-borderSubtle [&_th]:bg-muted/60 [&_th]:px-2.5 [&_th]:py-1.5 [&_th]:text-left [&_th]:text-xs [&_th]:font-semibold [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{
                              p: ({ children }) => (
                                <p>
                                  {renderWithInlineCitations(
                                    children,
                                    msg.result?.sources.length || 0,
                                    (idx) => handleCitationClick(msg.id, idx)
                                  )}
                                </p>
                              ),
                              li: ({ children }) => (
                                <li>
                                  {renderWithInlineCitations(
                                    children,
                                    msg.result?.sources.length || 0,
                                    (idx) => handleCitationClick(msg.id, idx)
                                  )}
                                </li>
                              ),
                            }}
                          >
                            {msg.text}
                          </ReactMarkdown>
                        </div>
                      )}

                      {msg.result && (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-borderSubtle pt-3 text-xs text-textSecondary">
                          <TelemetryPill result={msg.result} />
                          {msg.evaluation && (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-full bg-muted px-2 py-0.5">
                                Retrieval: {(msg.evaluation.retrieval_quality || "skipped").toLowerCase()}
                              </span>
                              <span className="rounded-full bg-muted px-2 py-0.5">
                                Relevance: {(msg.evaluation.answer_relevance || "skipped").toLowerCase()}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </article>

                    {/* Lifted 2-column source citation cards directly beneath answer card */}
                    {msg.result && msg.result.sources.length > 0 && (
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSources((prev) => ({
                              ...prev,
                              [msg.id]: !prev[msg.id],
                            }))
                          }
                          className="mb-2 inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 text-xs font-medium text-textSecondary hover:text-textPrimary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                        >
                          {expandedSources[msg.id] ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                          Sources ({msg.result.sources.length})
                        </button>
                        {expandedSources[msg.id] && (
                          <div className="grid gap-3 sm:grid-cols-2">
                            {msg.result.sources.map((src, idx) => (
                              <CitationCard
                                key={src.chunk_id}
                                source={src}
                                index={idx + 1}
                                idPrefix={`citation-${msg.id}`}
                                highlighted={
                                  highlightedCitation?.msgId === msg.id &&
                                  highlightedCitation.index === idx + 1
                                }
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              )
            )}

            {queryMutation.isPending && (
              <div className="space-y-3 rounded-2xl border border-borderSubtle bg-surface p-5 shadow-card">
                <div className="flex items-center gap-2 text-xs font-medium text-textSecondary">
                  <span className="h-2 w-2 rounded-full bg-accent motion-safe:animate-pulse" />
                  Searching authorized documents, grading relevance, and verifying answer...
                </div>
                <div className="space-y-2">
                  <div className="h-3 w-3/4 rounded bg-muted motion-safe:animate-pulse" />
                  <div className="h-3 w-full rounded bg-muted motion-safe:animate-pulse" />
                  <div className="h-3 w-2/3 rounded bg-muted motion-safe:animate-pulse" />
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-statusError/30 bg-red-500/10 px-4 py-3 text-xs text-statusError"
              >
                <div>
                  <p className="font-medium">{error.message}</p>
                  {error.traceId && (
                    <p className="mt-1 font-mono text-xs opacity-80">
                      Trace ID: {error.traceId}
                    </p>
                  )}
                </div>
                {error.traceId && (
                  <button
                    type="button"
                    onClick={() => copyText("err-trace", error.traceId!)}
                    className="inline-flex items-center gap-1 rounded border border-statusError/30 px-2 py-1 text-xs hover:bg-red-500/10"
                  >
                    {copiedId === "err-trace" ? "Copied" : "Copy trace ID"}
                  </button>
                )}
              </div>
            )}

            <div ref={endRef} />
          </div>

          {showScrollDown && (
            <button
              type="button"
              onClick={() => endRef.current?.scrollIntoView({ behavior: "smooth" })}
              aria-label="Scroll to bottom"
              className="sticky bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-full border border-borderSubtle bg-surface/95 px-3 py-1.5 text-xs font-medium text-textPrimary shadow-float backdrop-blur-sm hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              <ArrowDown className="h-3.5 w-3.5" />
              Latest
            </button>
          )}
        </div>

        {/* Floating integrated composer card */}
        <div className="px-4 pb-4 pt-2 sm:px-6">
          <form onSubmit={handleSubmit} className="mx-auto max-w-[820px]">
            <ChatInput
              variant="default"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onSubmit={() => sendQuery(input)}
              loading={queryMutation.isPending}
            >
              <ChatInputTextArea placeholder="Ask a question across your enterprise docs..." />
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAllowWebSearch((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
                      allowWebSearch
                        ? "border-accent/40 bg-accent/10 text-accent"
                        : "border-borderSubtle bg-muted/60 text-textSecondary hover:text-textPrimary"
                    }`}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    Web fallback: {allowWebSearch ? "On" : "Off"}
                  </button>

                  <div className="relative" ref={scopeRef}>
                    <button
                      type="button"
                      onClick={() => setScopeOpen((o) => !o)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
                        selectedDocIds.length > 0
                          ? "border-accent/40 bg-accent/10 text-accent"
                          : "border-borderSubtle bg-muted/60 text-textSecondary hover:text-textPrimary"
                      }`}
                    >
                      <Filter className="h-3.5 w-3.5" />
                      {selectedDocIds.length > 0
                        ? `${selectedDocIds.length} doc${selectedDocIds.length === 1 ? "" : "s"}`
                        : `All docs (${completedDocs.length})`}
                    </button>

                    {scopeOpen && (
                      <div className="absolute bottom-full left-0 z-40 mb-2 w-72 rounded-xl border border-borderSubtle bg-surface p-3 shadow-float">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-xs font-semibold text-textPrimary">
                            Filter documents
                          </span>
                          {selectedDocIds.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setSelectedDocIds([])}
                              className="text-xs text-accent hover:underline"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                        <div className="relative mb-2">
                          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-textSecondary" />
                          <input
                            type="text"
                            value={docSearch}
                            onChange={(e) => setDocSearch(e.target.value)}
                            placeholder="Search files..."
                            className="h-8 w-full rounded-lg border border-borderSubtle bg-primary pl-8 pr-2 text-xs text-textPrimary focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
                          />
                        </div>
                        <div className="max-h-48 space-y-1 overflow-y-auto">
                          {filteredDocs.length === 0 ? (
                            <p className="py-2 text-center text-xs text-textSecondary">
                              No matching documents.
                            </p>
                          ) : (
                            filteredDocs.map((d) => {
                              const checked = selectedDocIds.includes(d.document_id);
                              return (
                                <button
                                  key={d.document_id}
                                  type="button"
                                  onClick={() => toggleDocId(d.document_id)}
                                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
                                    checked
                                      ? "bg-accent/10 text-accent"
                                      : "text-textPrimary hover:bg-muted"
                                  }`}
                                >
                                  <FileText className="h-3.5 w-3.5 shrink-0" />
                                  <span className="flex-1 truncate">{d.filename}</span>
                                  {checked && <Check className="h-3.5 w-3.5 shrink-0" />}
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {selectedDocIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedDocIds([])}
                      aria-label="Clear document filter"
                      className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-textSecondary hover:bg-muted hover:text-textPrimary"
                    >
                      <X className="h-3 w-3" />
                      Reset
                    </button>
                  )}
                </div>

                <ChatInputSubmit />
              </div>
            </ChatInput>
            <p className="mt-1.5 text-center text-xs text-textSecondary/80">
              Press Enter to send · Shift+Enter for new line
            </p>
          </form>
        </div>
      </div>

      {/* Desktop Recent Chats Rail */}
      {historyOpenDesktop && (
        <aside
          aria-label="Recent chats panel"
          className="hidden h-full w-[264px] shrink-0 border-l border-borderSubtle lg:block"
        >
          <RecentChatsPanel
            activeQueryId={activeHistoryId}
            onSelect={handleSelectHistory}
            onNewChat={handleNewChat}
          />
        </aside>
      )}

      {/* Mobile Recent Chats Drawer */}
      {historyOpenMobile && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40 lg:hidden"
          onClick={() => setHistoryOpenMobile(false)}
        >
          <div
            className="h-full w-[280px] max-w-[85vw] border-l border-borderSubtle bg-surface shadow-float"
            onClick={(e) => e.stopPropagation()}
          >
            <RecentChatsPanel
              activeQueryId={activeHistoryId}
              onSelect={handleSelectHistory}
              onNewChat={handleNewChat}
              onCloseMobile={() => setHistoryOpenMobile(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
