import type { ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface AnswerMarkdownProps {
  text: string;
  maxSources?: number;
  onCitationClick?: (index: number) => void;
}

function renderWithInlineCitations(
  children: ReactNode,
  maxSources: number,
  onCitationClick?: (idx: number) => void
): ReactNode {
  if (!onCitationClick || maxSources <= 0) return children;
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

export function AnswerMarkdown({
  text,
  maxSources = 0,
  onCitationClick,
}: AnswerMarkdownProps) {
  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-textPrimary [&_a]:text-accent [&_a]:underline [&_code]:rounded [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_h1]:text-base [&_h1]:font-semibold [&_h2]:text-sm [&_h2]:font-semibold [&_h3]:text-sm [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-5 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:border [&_pre]:border-borderSubtle [&_pre]:bg-muted [&_pre]:p-3 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-borderSubtle [&_td]:px-2.5 [&_td]:py-1.5 [&_td]:text-xs [&_th]:border [&_th]:border-borderSubtle [&_th]:bg-muted/60 [&_th]:px-2.5 [&_th]:py-1.5 [&_th]:text-left [&_th]:text-xs [&_th]:font-semibold [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => (
            <p>{renderWithInlineCitations(children, maxSources, onCitationClick)}</p>
          ),
          li: ({ children }) => (
            <li>{renderWithInlineCitations(children, maxSources, onCitationClick)}</li>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
