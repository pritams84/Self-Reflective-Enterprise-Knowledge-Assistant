import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Globe,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { Ambient3DBackground } from "../components/Ambient3DBackground";

const SAMPLES = [
  {
    id: "leave",
    label: "Annual leave policy",
    question: "How many annual leaves do full-time employees receive?",
    answer:
      "Full-time employees receive 20 paid annual leave days per calendar year, accrued monthly.",
    sourceFile: "Company Handbook",
    sourceSection: "Leave & Time Off",
    snippet:
      "Full-time employees are entitled to 20 days of paid annual leave each calendar year, accruing monthly.",
  },
  {
    id: "vpn",
    label: "Public Wi-Fi VPN rule",
    question: "What VPN is required on public Wi-Fi?",
    answer:
      "All staff must connect through the company WireGuard VPN before accessing internal tools on public or hotel Wi-Fi.",
    sourceFile: "Security Guide",
    sourceSection: "Remote Access",
    snippet:
      "Connecting to public or untrusted networks requires an active company WireGuard VPN tunnel prior to opening internal resources.",
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const isAuthenticated = Boolean(user);
  const [activeSampleId, setActiveSampleId] = useState(SAMPLES[0].id);

  const activeSample = SAMPLES.find((s) => s.id === activeSampleId) || SAMPLES[0];

  return (
    <div className="relative min-h-screen bg-primary text-textPrimary">
      <Ambient3DBackground />

      {/* Top navigation */}
      <header className="sticky top-0 z-30 border-b border-borderSubtle/80 bg-surface/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-4 sm:px-6">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            <img
              src="/images/brand-mark.jpg"
              alt="Knowledge Assistant"
              className="h-7 w-7 rounded-lg border border-borderSubtle bg-surface object-cover"
            />
            <span className="text-sm font-semibold tracking-tight text-textPrimary">
              Knowledge Assistant
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-borderSubtle bg-surface/90 text-textSecondary hover:text-textPrimary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {isAuthenticated ? (
              <Link
                to="/chat"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-medium text-white shadow-sm hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
              >
                Open workspace
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-textSecondary hover:text-textPrimary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-medium text-white shadow-sm hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
                >
                  Get started
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-[1120px] px-4 sm:px-6">
        {/* Centered Hero + Frosted Sample Preview */}
        <section className="pb-14 pt-12 text-center sm:pt-16">
          <h1 className="mx-auto max-w-[740px] text-3xl font-semibold tracking-tight text-textPrimary sm:text-5xl sm:leading-[1.12]">
            Ask your company documents. See the exact page behind every answer.
          </h1>

          <p className="mx-auto mt-4 max-w-[580px] text-base leading-relaxed text-textSecondary">
            Upload PDF, Word, or text files up to 25 MB. Every reply links back to the source passage you are allowed to read, or tells you honestly when your files do not cover the question.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={isAuthenticated ? "/chat" : "/register"}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-6 text-sm font-medium text-white shadow-sm hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            >
              {isAuthenticated ? "Open workspace" : "Create account"}
              <ArrowRight className="h-4 w-4" />
            </Link>
            {!isAuthenticated && (
              <Link
                to="/login"
                className="inline-flex h-11 items-center rounded-xl border border-borderSubtle bg-surface/90 px-6 text-sm font-medium text-textPrimary shadow-sm backdrop-blur-sm hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
              >
                Sign in
              </Link>
            )}
          </div>

          {/* Centered Frosted Sample Preview Card */}
          <div className="mx-auto mt-10 max-w-[820px] rounded-2xl border border-borderSubtle bg-surface/85 p-5 text-left shadow-card backdrop-blur-md sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-borderSubtle pb-3">
              <span className="text-xs font-medium text-textSecondary">
                Sample preview
              </span>
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Sample questions">
                {SAMPLES.map((sample) => {
                  const active = sample.id === activeSample.id;
                  return (
                    <button
                      key={sample.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveSampleId(sample.id)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
                        active
                          ? "border-accent bg-accent/10 text-accent"
                          : "border-borderSubtle bg-primary/70 text-textSecondary hover:text-textPrimary"
                      }`}
                    >
                      {sample.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex justify-end">
                <p className="rounded-xl border border-accent/20 bg-accent/10 px-3.5 py-2 text-sm text-textPrimary">
                  {activeSample.question}
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-12">
                <div className="space-y-2.5 rounded-xl border border-borderSubtle bg-primary/60 p-4 md:col-span-7">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-green-500/10 px-2.5 py-0.5 text-xs font-medium text-statusPassed">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verified
                  </span>
                  <p className="text-sm leading-relaxed text-textPrimary">
                    {activeSample.answer}{" "}
                    <span className="inline-flex items-center rounded bg-accent/10 px-1.5 py-0.5 font-mono text-xs font-semibold text-accent">
                      [1]
                    </span>
                  </p>
                </div>

                <div className="rounded-xl border border-borderSubtle bg-muted/50 p-4 text-xs md:col-span-5">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-textPrimary">
                      <FileText className="h-3.5 w-3.5 text-accent" />
                      {activeSample.sourceFile}
                    </span>
                    <span className="text-textSecondary">{activeSample.sourceSection}</span>
                  </div>
                  <p className="leading-relaxed text-textSecondary">{activeSample.snippet}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Asymmetric 4-card Bento Grid */}
        <section className="pb-16">
          <div className="grid gap-4 lg:grid-cols-3">
            {/* Wide Card 1 (2 cols): Verified citations */}
            <div className="flex flex-col justify-between rounded-2xl border border-borderSubtle bg-surface/85 p-6 shadow-card backdrop-blur-md transition-[border-color,transform] motion-safe:hover:-translate-y-0.5 hover:border-accent/40 lg:col-span-2">
              <div className="space-y-2">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10 text-accent">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <h2 className="text-lg font-semibold tracking-tight text-textPrimary">
                  Verified answers with clickable proof
                </h2>
                <p className="max-w-[540px] text-sm leading-relaxed text-textSecondary">
                  Every answer is checked against retrieved passages before it appears. Click any inline citation marker to jump straight to the exact source snippet.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-green-500/10 px-3 py-1 text-xs font-medium text-statusPassed">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Faithfulness checked
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-borderSubtle bg-primary/70 px-3 py-1 font-mono text-xs text-accent">
                  [1] Source card
                </span>
              </div>
            </div>

            {/* Compact Card 2 (1 col): Private by default */}
            <div className="flex flex-col justify-between rounded-2xl border border-borderSubtle bg-surface/85 p-6 shadow-card backdrop-blur-md transition-[border-color,transform] motion-safe:hover:-translate-y-0.5 hover:border-accent/40">
              <div className="space-y-2">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10 text-accent">
                  <Lock className="h-5 w-5" />
                </span>
                <h2 className="text-lg font-semibold tracking-tight text-textPrimary">
                  Private by default
                </h2>
                <p className="text-sm leading-relaxed text-textSecondary">
                  Mark files Private or Organization when uploading. Restricted files are excluded before any answer is generated.
                </p>
              </div>
              <div className="mt-5 flex items-center gap-2 text-xs">
                <span className="rounded-full border border-borderSubtle bg-muted px-2.5 py-1 text-textSecondary">
                  Organization
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-accent/25 bg-accent/10 px-2.5 py-1 font-medium text-accent">
                  <Lock className="h-3 w-3" />
                  Private
                </span>
              </div>
            </div>

            {/* Compact Card 3 (1 col): Honest refusal */}
            <div className="flex flex-col justify-between rounded-2xl border border-borderSubtle bg-surface/85 p-6 shadow-card backdrop-blur-md transition-[border-color,transform] motion-safe:hover:-translate-y-0.5 hover:border-accent/40">
              <div className="space-y-2">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10 text-statusWarn">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <h2 className="text-lg font-semibold tracking-tight text-textPrimary">
                  Never guesses
                </h2>
                <p className="text-sm leading-relaxed text-textSecondary">
                  When your documents do not cover a question, the assistant stops honestly rather than inventing an answer.
                </p>
              </div>
              <p className="mt-5 rounded-xl border border-statusWarn/30 bg-amber-500/10 px-3 py-2 text-xs text-textPrimary">
                &ldquo;Not enough verified evidence in your documents.&rdquo;
              </p>
            </div>

            {/* Wide Card 4 (2 cols): History & optional web fallback */}
            <div className="flex flex-col justify-between rounded-2xl border border-borderSubtle bg-surface/85 p-6 shadow-card backdrop-blur-md transition-[border-color,transform] motion-safe:hover:-translate-y-0.5 hover:border-accent/40 lg:col-span-2">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-muted text-accent">
                    <Clock className="h-5 w-5" />
                  </span>
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-muted text-accent">
                    <Globe className="h-5 w-5" />
                  </span>
                </div>
                <h2 className="text-lg font-semibold tracking-tight text-textPrimary">
                  Saved question history &amp; optional web fallback
                </h2>
                <p className="max-w-[560px] text-sm leading-relaxed text-textSecondary">
                  Reopen past answers and citations right inside your chat workspace, or toggle public web lookup whenever you want context beyond internal files.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-borderSubtle bg-primary/70 px-3 py-1 text-textSecondary">
                  <Clock className="h-3.5 w-3.5 text-accent" />
                  Recent chats rail
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent/10 px-3 py-1 font-medium text-accent">
                  <Globe className="h-3.5 w-3.5" />
                  Web fallback: On / Off
                </span>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Clean minimal footer */}
      <footer className="relative z-10 border-t border-borderSubtle/80 bg-surface/75 py-6 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-4 px-4 text-xs text-textSecondary sm:px-6">
          <span>Enterprise Knowledge Assistant</span>
          <div className="flex items-center gap-4">
            <Link to="/login" className="hover:text-textPrimary">
              Sign in
            </Link>
            <Link to="/register" className="hover:text-textPrimary">
              Create account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
