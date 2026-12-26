import { ExternalLink, FileText, Globe } from "lucide-react";
import type { SourceCitation } from "../types/api";

interface CitationCardProps {
  source: SourceCitation;
  index: number;
  idPrefix?: string;
  highlighted?: boolean;
}

export function CitationCard({
  source,
  index,
  idPrefix = "citation",
  highlighted = false,
}: CitationCardProps) {
  const isWeb = source.document_id === "web_search";
  const isPdf = !isWeb && source.filename.toLowerCase().endsWith(".pdf");

  return (
    <div
      id={`${idPrefix}-${index}`}
      className={`group flex flex-col justify-between rounded-2xl border bg-surface p-3.5 text-xs shadow-card transition-[border-color,box-shadow,background-color,transform] motion-safe:hover:-translate-y-0.5 ${
        highlighted
          ? "border-accent ring-2 ring-accent/30 bg-accent/[0.04]"
          : "border-borderSubtle hover:border-accent/40"
      }`}
    >
      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {isWeb ? (
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
                <Globe className="h-3.5 w-3.5" />
              </span>
            ) : (
              <span
                className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                  isPdf
                    ? "bg-red-500/10 text-statusError"
                    : "bg-accent/10 text-accent"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
              </span>
            )}
            {isWeb ? (
              <a
                href={source.filename}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-w-0 items-center gap-1 truncate font-semibold text-accent hover:underline"
              >
                <span className="truncate">{source.section || source.filename}</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            ) : (
              <span className="truncate font-semibold text-textPrimary">
                {source.filename}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {isWeb ? (
              <span className="rounded-full border border-accent/25 bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent">
                Web
              </span>
            ) : (
              source.page_number !== null && (
                <span className="rounded-full border border-borderSubtle bg-muted/70 px-2 py-0.5 font-mono text-xs text-textSecondary tabular-nums">
                  Page {source.page_number}
                </span>
              )
            )}
          </div>
        </div>

        <p className="line-clamp-3 whitespace-pre-wrap text-xs leading-relaxed text-textSecondary">
          {source.snippet}
        </p>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
        <span className="truncate text-textSecondary/80">
          {!isWeb && source.section ? source.section : ""}
        </span>
        <span className="inline-flex shrink-0 items-center justify-center rounded-md bg-accent/10 px-1.5 py-0.5 font-mono text-xs font-semibold text-accent tabular-nums">
          [{index}]
        </span>
      </div>
    </div>
  );
}
