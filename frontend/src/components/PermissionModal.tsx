import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2, X } from "lucide-react";
import { grantPermission, listPermissions, revokePermission } from "../api/documents";
import { ApiClientError } from "../api/client";
import type { DocumentItem, PermissionLevel } from "../types/api";

interface PermissionModalProps {
  doc: DocumentItem;
  onClose: () => void;
}

export function PermissionModal({ doc, onClose }: PermissionModalProps) {
  const qc = useQueryClient();
  const [userId, setUserId] = useState("");
  const [permission, setPermission] = useState<PermissionLevel>("READ");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const { data: grants = [], isLoading, error } = useQuery({
    queryKey: ["doc-permissions", doc.document_id],
    queryFn: () => listPermissions(doc.document_id),
  });

  const grantMutation = useMutation({
    mutationFn: () => grantPermission(doc.document_id, userId.trim(), permission),
    onSuccess: () => {
      setUserId("");
      setFormError(null);
      qc.invalidateQueries({ queryKey: ["doc-permissions", doc.document_id] });
    },
    onError: (err) => {
      setFormError(err instanceof ApiClientError ? `${err.message} (trace: ${err.traceId})` : "Failed to grant permission");
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (targetId: string) => revokePermission(doc.document_id, targetId),
    onSuccess: () => {
      setFormError(null);
      qc.invalidateQueries({ queryKey: ["doc-permissions", doc.document_id] });
    },
    onError: (err) => {
      setFormError(err instanceof ApiClientError ? `${err.message} (trace: ${err.traceId})` : "Failed to revoke permission");
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!userId.trim()) return;
    grantMutation.mutate();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Manage permissions for ${doc.filename}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-borderSubtle bg-surface p-6 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-textPrimary">Share Document</h2>
            <p className="text-xs text-textSecondary truncate max-w-[320px]">{doc.filename}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-textSecondary hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mb-5 space-y-3">
          <div>
            <label htmlFor="grant-user-id" className="mb-1 block text-xs font-medium text-textSecondary">
              User ID (UUID)
            </label>
            <input
              id="grant-user-id"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              className="w-full rounded-lg border border-borderSubtle bg-primary px-3 py-2 font-mono text-xs text-textPrimary focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Permission level"
              value={permission}
              onChange={(e) => setPermission(e.target.value as PermissionLevel)}
              className="rounded-lg border border-borderSubtle bg-primary px-3 py-2 text-xs text-textPrimary focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
            >
              <option value="READ">READ</option>
              <option value="WRITE">WRITE</option>
              <option value="ADMIN">ADMIN</option>
            </select>
            <button
              type="submit"
              disabled={grantMutation.isPending}
              className="flex-1 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
            >
              {grantMutation.isPending ? "Saving..." : "Grant Access"}
            </button>
          </div>
        </form>

        {(formError || error) && (
          <p className="mb-3 rounded-lg bg-red-500/10 px-3 py-2 text-xs text-statusError">
            {formError || (error instanceof ApiClientError ? error.message : "Unable to load grants")}
          </p>
        )}

        <div className="space-y-2 max-h-56 overflow-y-auto">
          <p className="text-xs font-semibold text-textSecondary">Current Grants</p>
          {isLoading ? (
            <p className="text-xs text-textSecondary">Loading...</p>
          ) : grants.length === 0 ? (
            <p className="text-xs text-textSecondary">No explicit grants yet.</p>
          ) : (
            grants.map((g) => (
              <div
                key={g.user_id}
                className="flex items-center justify-between rounded-lg border border-borderSubtle bg-muted/50 px-3 py-2 text-xs"
              >
                <span className="truncate font-mono text-textPrimary max-w-[200px]">{g.user_id}</span>
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-borderSubtle bg-surface px-2 py-0.5 text-xs font-medium text-textSecondary">
                    {g.permission.charAt(0) + g.permission.slice(1).toLowerCase()}
                  </span>
                  {g.user_id !== doc.owner_id && (
                    <button
                      type="button"
                      onClick={() => revokeMutation.mutate(g.user_id)}
                      aria-label={`Revoke access for ${g.user_id}`}
                      className="rounded p-1 text-statusError hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
