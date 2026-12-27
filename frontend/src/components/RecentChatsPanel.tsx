import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Clock,
  ExternalLink,
  MessageSquarePlus,
  Search,
  X,
} from "lucide-react";
import { listHistory } from "../api/query";
import type { HistoryItem } from "../types/api";

interface RecentChatsPanelProps {
  activeQueryId: string | null;
  onSelect: (item: HistoryItem) => void;
  onNewChat: () => void;
  onCloseMobile?: () => void;
}

function isToday(iso: string | null): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function statusDotClass(status: string): string {
  const s = status.toUpperCase();
  if (s === "COMPLETED") return "bg-statusPassed";
  if (s === "ABSTAINED") return "bg-statusWarn";
  if (s === "FAILED") return "bg-statusError";
  return "bg-textSecondary/50";
}

export function RecentChatsPanel({
  activeQueryId,
  onSelect,
  onNewChat,
  onCloseMobile,
}: RecentChatsPanelProps) {
  const [search, setSearch] = useState("");

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["chat-recent-history"],
    queryFn: () => listHistory({ page: 1, page_size: 30 }),
    staleTime: 10_000,
  });

  const items = data?.items || [];
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => item.query.toLowerCase().includes(q));
  }, [items, search]);

  const todayItems = useMemo(() => filtered.filter((i) => isToday(i.created_at)), [filtered]);
  const earlierItems = useMemo(() => filtered.filter((i) => !isToday(i.created_at)), [filtered]);

  const renderGroup = (title: string, list: HistoryItem[]) => {
    if (list.length === 0) return null;
    return (
      <div className="space-y-1">
        <p className="px-2 pt-2 text-xs font-medium text-textSecondary">{title}</p>
        {list.map((item) => {
          const active = item.query_id === activeQueryId;
          return (
            <button
              key={item.query_id}
              type="button"
              onClick={() => {
                onSelect(item);
                onCloseMobile?.();
              }}
              className={`flex w-full items-start gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
                active
                  ? "border border-borderSubtle bg-surface font-medium text-accent shadow-sm"
                  : "border border-transparent text-textPrimary hover:bg-muted/80"
              }`}
            >
              <span
                aria-hidden="true"
                className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${statusDotClass(item.status)}`}
              />
              <span className="line-clamp-2 flex-1 leading-snug">{item.query}</span>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col bg-surface/85 p-3.5 backdrop-blur-md">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-textPrimary">
          <Clock className="h-3.5 w-3.5 text-textSecondary" />
          <span>Recent chats</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onCloseMobile?.();
            }}
            aria-label="Start new chat"
            title="New chat"
            className="inline-flex items-center gap-1 rounded-lg border border-borderSubtle bg-surface px-2 py-1 text-xs font-medium text-textPrimary shadow-sm hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>New</span>
          </button>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close recent chats"
              className="rounded-lg p-1 text-textSecondary hover:bg-muted lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="relative mb-2">
        <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-textSecondary" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search recent..."
          aria-label="Search recent chats"
          className="h-8 w-full rounded-lg border border-borderSubtle bg-primary pl-8 pr-2 text-xs text-textPrimary placeholder:text-textSecondary/70 focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
        />
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto pr-0.5">
        {isLoading ? (
          <div className="space-y-2 pt-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-9 rounded-xl bg-muted motion-safe:animate-pulse" />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-xl border border-borderSubtle bg-muted/40 p-3 text-center text-xs text-textSecondary">
            <p>Could not load recent chats.</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-2 font-medium text-accent hover:underline"
            >
              Retry
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-borderSubtle p-4 text-center text-xs text-textSecondary">
            {items.length === 0
              ? "Your questions will appear here."
              : "No matching recent chats."}
          </div>
        ) : (
          <>
            {renderGroup("Today", todayItems)}
            {renderGroup("Earlier", earlierItems)}
          </>
        )}
      </div>

      <div className="mt-3 border-t border-borderSubtle pt-2.5">
        <Link
          to="/history"
          className="flex items-center justify-between rounded-lg px-2 py-1.5 text-xs font-medium text-textSecondary hover:bg-muted hover:text-textPrimary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        >
          <span>View full history</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
