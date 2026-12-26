import { CheckCircle2, AlertTriangle, XCircle, MinusCircle } from "lucide-react";

interface VerificationBadgeProps {
  status: string | null | undefined;
  label?: string;
}

const LABELS: Record<string, string> = {
  PASSED: "Verified",
  COMPLETED: "Completed",
  RELEVANT: "Relevant",
  ABSTAINED: "Abstained",
  PARTIAL: "Partial",
  PROCESSING: "Processing",
  UPLOADED: "Uploaded",
  FAILED: "Failed",
  IRRELEVANT: "Irrelevant",
  SKIPPED: "Skipped",
};

export function VerificationBadge({ status, label }: VerificationBadgeProps) {
  const normalized = (status || "SKIPPED").toUpperCase();
  const displayText = label || LABELS[normalized] || normalized.charAt(0) + normalized.slice(1).toLowerCase();

  if (normalized === "PASSED" || normalized === "COMPLETED" || normalized === "RELEVANT") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-green-500/10 px-2.5 py-0.5 text-xs font-medium text-statusPassed">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        {displayText}
      </span>
    );
  }

  if (normalized === "ABSTAINED" || normalized === "PARTIAL" || normalized === "PROCESSING" || normalized === "UPLOADED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-statusWarn/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-statusWarn">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        {displayText}
      </span>
    );
  }

  if (normalized === "FAILED" || normalized === "IRRELEVANT") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/10 px-2.5 py-0.5 text-xs font-medium text-statusError">
        <XCircle className="h-3.5 w-3.5 shrink-0" />
        {displayText}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-textSecondary">
      <MinusCircle className="h-3.5 w-3.5 shrink-0" />
      {displayText}
    </span>
  );
}
