import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchHealth } from "../api/health";
import { ApiClientError } from "../api/client";

export function HealthIndicator() {
  const [open, setOpen] = useState(false);
  const { data, error, isLoading } = useQuery({
    queryKey: ["health"],
    queryFn: fetchHealth,
    refetchInterval: 30000,
    retry: false,
  });

  const isHealthy = !error && !isLoading && Boolean(data);
  const details =
    error instanceof ApiClientError && error.details ? error.details : data;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="System health status"
        className="flex items-center gap-2 rounded-full border border-borderSubtle bg-surface px-3 py-1 text-xs font-medium hover:bg-muted transition-colors"
      >
        <span
          className={`h-2 w-2 rounded-full ${
            isLoading
              ? "bg-statusWarn"
              : isHealthy
              ? "bg-statusPassed"
              : "bg-statusError"
          }`}
        />
        <span className="hidden sm:inline text-textPrimary">
          {isLoading ? "Checking..." : isHealthy ? "System Healthy" : "Service Degraded"}
        </span>
      </button>

      {open && details && (
        <div
          role="dialog"
          aria-label="Dependency health details"
          className="absolute right-0 top-9 z-40 w-56 rounded-xl border border-borderSubtle bg-surface p-3 shadow-lg text-xs"
        >
          <p className="mb-2 font-semibold text-textPrimary">Dependencies</p>
          <div className="space-y-1.5">
            {Object.entries(details).map(([key, val]) => (
              <div key={key} className="flex items-center justify-between">
                <span className="font-mono text-textSecondary">{key}</span>
                <span
                  className={
                    val === "healthy" ? "text-statusPassed font-medium" : "text-statusError font-medium"
                  }
                >
                  {val}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
