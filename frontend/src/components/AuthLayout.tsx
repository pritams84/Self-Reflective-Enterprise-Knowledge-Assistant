import { useEffect, useState, type ReactNode } from "react";
import { Lock, Moon, ShieldCheck, Sparkles, Sun } from "lucide-react";

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  const [dark, setDark] = useState(() => {
    try {
      const saved = localStorage.getItem("theme");
      if (saved === "dark") return true;
      if (saved === "light") return false;
    } catch {
      // ignore storage errors
    }
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("theme", dark ? "dark" : "light");
    } catch {
      // ignore
    }
  }, [dark]);

  return (
    <div className="relative grid min-h-screen bg-primary text-textPrimary lg:grid-cols-2">
      {/* Top-right theme toggle */}
      <button
        type="button"
        onClick={() => setDark((d) => !d)}
        aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
        className="fixed right-5 top-5 z-20 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-borderSubtle bg-surface/90 text-textSecondary shadow-sm backdrop-blur-sm hover:text-textPrimary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
      >
        {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      {/* Left visual showcase panel */}
      <div className="relative hidden overflow-hidden border-r border-borderSubtle bg-surface p-6 lg:flex lg:flex-col">
        <div className="relative flex-1 overflow-hidden rounded-2xl border border-borderSubtle bg-muted/40 shadow-float">
          <img
            src="/images/auth-hero-light.jpg"
            alt="Layered translucent glass sheets representing structured knowledge"
            className="h-full w-full object-cover dark:hidden"
          />
          <img
            src="/images/auth-hero-dark.jpg"
            alt="Layered smoked glass sheets representing structured knowledge"
            className="hidden h-full w-full object-cover dark:block"
          />

          {/* Top brand badge */}
          <div className="absolute left-5 top-5 inline-flex items-center gap-2.5 rounded-xl border border-borderSubtle bg-surface/85 px-3 py-2 shadow-sm backdrop-blur-md">
            <img
              src="/images/brand-mark.jpg"
              alt="Enterprise Knowledge Assistant logo"
              className="h-6 w-6 rounded-md border border-borderSubtle bg-white object-cover"
            />
            <span className="text-xs font-semibold tracking-tight text-textPrimary">
              Enterprise Knowledge Assistant
            </span>
          </div>

          {/* Bottom glass capability overlay */}
          <div className="absolute inset-x-5 bottom-5 rounded-2xl border border-borderSubtle bg-surface/85 p-5 shadow-card backdrop-blur-md">
            <h2 className="text-xl font-semibold tracking-tight text-textPrimary">
              Grounded answers you can verify.
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-textSecondary">
              Every response is permission-filtered before retrieval, checked for faithfulness, and backed by citations.
            </p>
            <div className="mt-3.5 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-borderSubtle bg-surface/90 px-2.5 py-1 text-xs font-medium text-textPrimary">
                <Lock className="h-3.5 w-3.5 text-accent" />
                RBAC pre-filtering
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-borderSubtle bg-surface/90 px-2.5 py-1 text-xs font-medium text-textPrimary">
                <ShieldCheck className="h-3.5 w-3.5 text-statusPassed" />
                Self-RAG verification
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-borderSubtle bg-surface/90 px-2.5 py-1 text-xs font-medium text-textPrimary">
                <Sparkles className="h-3.5 w-3.5 text-statusWarn" />
                CRAG web fallback
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Right auth form stage */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[420px] rounded-2xl border border-borderSubtle bg-surface p-8 shadow-card">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <img
              src="/images/brand-mark.jpg"
              alt="Enterprise Knowledge Assistant logo"
              className="h-8 w-8 rounded-lg border border-borderSubtle bg-white object-cover"
            />
            <span className="text-sm font-semibold">Knowledge Assistant</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-textPrimary">
            {title}
          </h1>
          <p className="mt-1.5 text-sm text-textSecondary">{subtitle}</p>

          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}
