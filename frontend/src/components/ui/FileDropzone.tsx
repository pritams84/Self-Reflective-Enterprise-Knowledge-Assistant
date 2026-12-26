import {
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import { AlertCircle, FileText, Upload, X } from "lucide-react";

export interface FileDropzoneProps {
  accept?: string;
  maxSizeMB?: number;
  disabled?: boolean;
  onUpload?: (file: File) => Promise<unknown> | void;
}

function matchesAccept(file: File, accept?: string): boolean {
  if (!accept) return true;
  const accepted = accept
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (accepted.length === 0) return true;

  const fileName = file.name.toLowerCase();
  const mime = file.type.toLowerCase();
  return accepted.some((rule) => {
    if (rule.startsWith(".")) return fileName.endsWith(rule);
    if (rule.endsWith("/*")) return mime.startsWith(rule.slice(0, -1));
    return mime === rule;
  });
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Drag-and-drop File Dropzone adapted from 21st.dev (joyco/file-dropzone, id: 19201).
 */
export function FileDropzone({
  accept = ".pdf,.docx,.txt",
  maxSizeMB = 25,
  disabled = false,
  onUpload,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const maxBytes = maxSizeMB * 1024 * 1024;

  const validateAndSelect = (file: File | undefined) => {
    if (!file || disabled) return;
    if (!matchesAccept(file, accept)) {
      setError(`Unsupported file type. Accepted: ${accept}`);
      return;
    }
    if (file.size > maxBytes) {
      setError(`File exceeds ${maxSizeMB} MB limit (${formatSize(file.size)}).`);
      return;
    }
    setError(null);
    setSelectedFile(file);
    onUpload?.(file);
  };

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setIsDragging(true);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    validateAndSelect(e.dataTransfer.files?.[0]);
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    validateAndSelect(e.target.files?.[0]);
    e.target.value = "";
  };

  const openFileDialog = () => {
    if (!disabled) inputRef.current?.click();
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        role="region"
        aria-label="File upload dropzone"
        data-dragging={isDragging || undefined}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative flex min-h-36 flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition-colors ${
          isDragging
            ? "border-accent bg-accent/10"
            : "border-borderSubtle bg-surface hover:border-accent/60"
        } ${disabled ? "opacity-60" : ""}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          disabled={disabled}
          onChange={handleInputChange}
          aria-label="Upload file"
          className="sr-only"
        />

        {selectedFile && !disabled ? (
          <div className="flex items-center gap-3 rounded-lg border border-borderSubtle bg-muted/40 px-3 py-2">
            <FileText className="h-5 w-5 shrink-0 text-accent" />
            <div className="min-w-0 text-left">
              <p className="truncate text-xs font-medium text-textPrimary max-w-[260px]">
                {selectedFile.name}
              </p>
              <p className="text-xs text-textSecondary">
                {formatSize(selectedFile.size)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedFile(null)}
              aria-label="Clear selected file"
              className="rounded p-1 text-textSecondary hover:bg-muted hover:text-textPrimary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1.5">
            <div
              aria-hidden="true"
              className="mb-1 flex h-10 w-10 items-center justify-center rounded-full border border-borderSubtle bg-primary"
            >
              <Upload className="h-4 w-4 text-textSecondary" />
            </div>
            <p className="text-sm font-medium text-textPrimary">
              {disabled ? "Uploading document..." : "Drop your document here"}
            </p>
            <p className="text-xs text-textSecondary">
              {accept.split(",").join(", ")} (max. {maxSizeMB} MB)
            </p>
          </div>
        )}

        <button
          type="button"
          disabled={disabled}
          onClick={openFileDialog}
          className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg border border-borderSubtle bg-primary px-3 text-xs font-medium text-textPrimary hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 disabled:opacity-50"
        >
          <Upload className="h-3.5 w-3.5" />
          Select file
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg bg-red-500/10 px-3 py-2 text-xs text-statusError"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
