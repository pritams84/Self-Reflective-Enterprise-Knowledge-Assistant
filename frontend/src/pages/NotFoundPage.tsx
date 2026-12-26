import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="flex h-screen flex-col items-center justify-center bg-primary p-4 text-center">
      <h1 className="text-4xl font-bold text-textPrimary">404</h1>
      <p className="mt-2 text-sm text-textSecondary">Page not found.</p>
      <Link
        to="/chat"
        className="mt-4 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
      >
        Back to Chat
      </Link>
    </div>
  );
}
