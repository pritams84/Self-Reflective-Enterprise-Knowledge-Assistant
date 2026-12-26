import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Copy, Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { registerUser } from "../api/auth";
import { ApiClientError } from "../api/client";
import { AuthLayout } from "../components/AuthLayout";

export function RegisterPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [copiedTrace, setCopiedTrace] = useState(false);
  const [error, setError] = useState<{ message: string; traceId?: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await registerUser({ username: username.trim(), email: email.trim(), password });
      navigate("/login", { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError({ message: err.message, traceId: err.traceId });
      } else {
        setError({ message: "Unable to create account. Check your details and try again." });
      }
    } finally {
      setLoading(false);
    }
  };

  const copyTrace = async (traceId: string) => {
    try {
      await navigator.clipboard.writeText(traceId);
      setCopiedTrace(true);
      setTimeout(() => setCopiedTrace(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <AuthLayout
      title="Create account"
      subtitle="Set up access to upload documents and run verified queries."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="reg-username" className="mb-1.5 block text-xs font-medium text-textPrimary">
            Username
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-textSecondary" />
            <input
              id="reg-username"
              required
              minLength={2}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Jane Doe"
              className="h-10 w-full rounded-xl border border-borderSubtle bg-primary pl-9 pr-3 text-sm text-textPrimary placeholder:text-textSecondary/70 focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-email" className="mb-1.5 block text-xs font-medium text-textPrimary">
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-textSecondary" />
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="h-10 w-full rounded-xl border border-borderSubtle bg-primary pl-9 pr-3 text-sm text-textPrimary placeholder:text-textSecondary/70 focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-password" className="mb-1.5 block text-xs font-medium text-textPrimary">
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-textSecondary" />
            <input
              id="reg-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="h-10 w-full rounded-xl border border-borderSubtle bg-primary pl-9 pr-10 text-sm text-textPrimary placeholder:text-textSecondary/70 focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-textSecondary hover:text-textPrimary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <p className="mt-1 text-xs text-textSecondary">Minimum 8 characters.</p>
        </div>

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-statusError/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-statusError"
          >
            <div>
              <p className="font-medium">{error.message}</p>
              {error.traceId && (
                <p className="mt-1 font-mono text-xs opacity-80">Trace ID: {error.traceId}</p>
              )}
            </div>
            {error.traceId && (
              <button
                type="button"
                onClick={() => copyTrace(error.traceId!)}
                className="inline-flex items-center gap-1 rounded border border-statusError/30 px-2 py-0.5 text-xs hover:bg-red-500/10"
              >
                {copiedTrace ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedTrace ? "Copied" : "Copy"}
              </button>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="h-10 w-full rounded-xl bg-accent text-sm font-medium text-white shadow-sm hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Creating account..." : "Create account"}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-textSecondary">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-accent hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
