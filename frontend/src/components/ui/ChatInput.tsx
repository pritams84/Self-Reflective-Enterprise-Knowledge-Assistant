import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  type ChangeEventHandler,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { ArrowUpIcon, Square } from "lucide-react";

interface ChatInputContextValue {
  value?: string;
  onChange?: ChangeEventHandler<HTMLTextAreaElement>;
  onSubmit?: () => void;
  loading?: boolean;
  onStop?: () => void;
  variant?: "default" | "unstyled";
  rows?: number;
}

const ChatInputContext = createContext<ChatInputContextValue>({});

function useTextareaResize(value: string, rows = 1) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    const lineHeight = 22;
    const minHeight = rows * lineHeight + 12;
    el.style.height = `${Math.max(el.scrollHeight, minHeight)}px`;
  }, [value, rows]);

  return ref;
}

export interface ChatInputProps extends Omit<ChatInputContextValue, "variant"> {
  children: ReactNode;
  className?: string;
  variant?: "default" | "unstyled";
  rows?: number;
}

/**
 * Elevated integrated AI Chat Input adapted from 21st.dev (Alwurts/chat-input, id: 557).
 * Supports placing a bottom controls toolbar neatly inside the rounded floating card.
 */
export function ChatInput({
  children,
  className = "",
  variant = "default",
  value,
  onChange,
  onSubmit,
  loading,
  onStop,
  rows = 1,
}: ChatInputProps) {
  const contextValue: ChatInputContextValue = {
    value,
    onChange,
    onSubmit,
    loading,
    onStop,
    variant,
    rows,
  };

  return (
    <ChatInputContext.Provider value={contextValue}>
      <div
        className={
          variant === "default"
            ? `flex w-full flex-col gap-2 rounded-2xl border border-borderSubtle bg-surface px-4 pb-3 pt-3 shadow-composer transition-shadow focus-within:border-accent/70 focus-within:ring-2 focus-within:ring-accent/20 ${className}`
            : `flex w-full items-start gap-2 ${className}`
        }
      >
        {children}
      </div>
    </ChatInputContext.Provider>
  );
}

export interface ChatInputTextAreaProps extends ComponentProps<"textarea"> {
  value?: string;
  onChange?: ChangeEventHandler<HTMLTextAreaElement>;
  onSubmit?: () => void;
  variant?: "default" | "unstyled";
}

export function ChatInputTextArea({
  onSubmit: onSubmitProp,
  value: valueProp,
  onChange: onChangeProp,
  className = "",
  variant: variantProp,
  ...props
}: ChatInputTextAreaProps) {
  const context = useContext(ChatInputContext);
  const value = valueProp ?? context.value ?? "";
  const onChange = onChangeProp ?? context.onChange;
  const onSubmit = onSubmitProp ?? context.onSubmit;
  const rows = context.rows ?? 1;

  const variant =
    variantProp ?? (context.variant === "default" ? "unstyled" : "default");

  const textareaRef = useTextareaResize(value, rows);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!onSubmit) return;
    if (e.key === "Enter" && !e.shiftKey) {
      if (typeof value !== "string" || value.trim().length === 0) return;
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <textarea
      ref={textareaRef}
      {...props}
      value={value}
      onChange={onChange}
      onKeyDown={handleKeyDown}
      rows={rows}
      className={
        variant === "unstyled"
          ? `max-h-40 min-h-0 w-full resize-none overflow-y-auto border-none bg-transparent py-0.5 text-sm leading-relaxed text-textPrimary placeholder:text-textSecondary/80 focus-visible:outline-none ${className}`
          : `max-h-40 min-h-0 w-full resize-none overflow-y-auto rounded-lg border border-borderSubtle bg-primary px-3 py-2 text-sm text-textPrimary placeholder:text-textSecondary/80 focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 ${className}`
      }
    />
  );
}

export interface ChatInputSubmitProps extends ComponentProps<"button"> {
  onSubmit?: () => void;
  loading?: boolean;
  onStop?: () => void;
}

export function ChatInputSubmit({
  onSubmit: onSubmitProp,
  loading: loadingProp,
  onStop: onStopProp,
  className = "",
  ...props
}: ChatInputSubmitProps) {
  const context = useContext(ChatInputContext);
  const loading = loadingProp ?? context.loading;
  const onStop = onStopProp ?? context.onStop;
  const onSubmit = onSubmitProp ?? context.onSubmit;

  if (loading && onStop) {
    return (
      <button
        type="button"
        onClick={onStop}
        aria-label="Stop generating"
        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-white shadow-sm hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${className}`}
        {...props}
      >
        <Square className="h-3.5 w-3.5 fill-current" />
      </button>
    );
  }

  const isDisabled =
    loading || typeof context.value !== "string" || context.value.trim().length === 0;

  return (
    <button
      type="submit"
      disabled={isDisabled}
      aria-label="Send query"
      onClick={(event) => {
        if (onSubmit) {
          event.preventDefault();
          if (!isDisabled) {
            onSubmit();
          }
        }
      }}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-white shadow-sm transition-transform hover:opacity-95 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
      {...props}
    >
      <ArrowUpIcon className="h-4 w-4 stroke-[2.25]" />
    </button>
  );
}
