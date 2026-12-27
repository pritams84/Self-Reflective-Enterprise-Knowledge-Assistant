import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  MessageSquare,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { listDocuments } from "../api/documents";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { HealthIndicator } from "./HealthIndicator";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/chat", label: "Chat", icon: MessageSquare },
  { to: "/documents", label: "Documents", icon: FileText },
  { to: "/history", label: "History", icon: History },
];

const ROUTE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/chat": "Chat",
  "/documents": "Documents",
  "/history": "History",
};

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem("sidebar-collapsed") === "true";
    } catch {
      return false;
    }
  });

  const { data: docCountData } = useQuery({
    queryKey: ["documents-count"],
    queryFn: () => listDocuments({ page: 1, page_size: 1 }),
    staleTime: 15_000,
  });

  const totalDocs = docCountData?.pagination.total;
  const pageTitle = ROUTE_TITLES[location.pathname] || "Workspace";

  useEffect(() => {
    try {
      localStorage.setItem("sidebar-collapsed", String(collapsed));
    } catch {
      // ignore
    }
  }, [collapsed]);

  const initials = (user?.username || "U")
    .split(/[\s._-]+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  const roleLabel = user?.role
    ? user.role.charAt(0).toUpperCase() + user.role.slice(1).toLowerCase()
    : "Member";

  return (
    <div className="flex h-screen gap-0 bg-primary p-0 text-textPrimary lg:gap-4 lg:p-4">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Floating elevated sidebar card */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex flex-col justify-between border-r border-borderSubtle bg-surface p-3.5 shadow-float transition-[width,transform] duration-200 lg:static lg:h-full lg:translate-x-0 lg:rounded-2xl lg:border ${
          collapsed ? "lg:w-[76px]" : "lg:w-[236px]"
        } w-[240px] ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="space-y-5">
          <div className={`flex items-center ${collapsed ? "lg:justify-center" : "justify-between"} px-1`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/images/brand-mark.jpg"
                alt="Knowledge Assistant logo"
                className="h-8 w-8 shrink-0 rounded-xl border border-borderSubtle bg-surface object-cover shadow-sm"
              />
              <div className={`min-w-0 ${collapsed ? "lg:hidden" : ""}`}>
                <p className="truncate text-sm font-semibold tracking-tight text-textPrimary">
                  Knowledge
                </p>
                <p className="text-xs text-textSecondary">Enterprise</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-textSecondary hover:bg-muted lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <nav className="space-y-1.5" aria-label="Main navigation">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                title={collapsed ? label : undefined}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-[background-color,border-color,box-shadow,color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
                    isActive
                      ? "bg-surface text-accent shadow-card border border-borderSubtle"
                      : "border border-transparent text-textSecondary hover:bg-muted/70 hover:text-textPrimary"
                  } ${collapsed ? "lg:justify-center lg:px-0" : ""}`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className={`flex-1 truncate ${collapsed ? "lg:hidden" : ""}`}>
                  {label}
                </span>
                {to === "/documents" && typeof totalDocs === "number" && (
                  <span
                    className={`rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-textSecondary tabular-nums ${
                      collapsed ? "lg:hidden" : ""
                    }`}
                  >
                    {totalDocs}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="space-y-2 border-t border-borderSubtle pt-3">
          <div
            className={`flex items-center gap-2.5 rounded-xl p-1.5 ${
              collapsed ? "lg:justify-center" : ""
            }`}
          >
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/15 text-xs font-semibold text-accent"
            >
              {initials}
            </div>
            <div className={`min-w-0 flex-1 ${collapsed ? "lg:hidden" : ""}`}>
              <p className="truncate text-xs font-semibold text-textPrimary">
                {user?.username || "User"}
              </p>
              <p className="truncate text-xs text-textSecondary">{roleLabel}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              title="Sign out"
              className={`rounded-lg p-1.5 text-textSecondary hover:bg-muted hover:text-statusError focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
                collapsed ? "lg:hidden" : ""
              }`}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
          {collapsed && (
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              title="Sign out"
              className="hidden w-full items-center justify-center rounded-lg p-2 text-textSecondary hover:bg-muted hover:text-statusError focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 lg:flex"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Main stage */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden lg:rounded-2xl lg:border lg:border-borderSubtle lg:bg-surface/60 lg:shadow-float">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-borderSubtle bg-surface/90 px-4 backdrop-blur-sm">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="rounded-lg p-1.5 text-textSecondary hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden rounded-lg p-1.5 text-textSecondary hover:bg-muted hover:text-textPrimary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 lg:inline-flex"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-textSecondary">
              <span className="hidden sm:inline">Enterprise</span>
              <span className="hidden sm:inline text-borderSubtle">/</span>
              <span className="hidden sm:inline">Knowledge</span>
              <span className="hidden sm:inline text-borderSubtle">/</span>
              <span className="font-semibold text-textPrimary">{pageTitle}</span>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <HealthIndicator />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              className="rounded-lg p-2 text-textSecondary hover:bg-muted hover:text-textPrimary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <div className="relative flex-1 overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
          >
            <img
              src={dark ? "/images/chat-bg-dark.jpg" : "/images/chat-bg-light.jpg"}
              alt=""
              className="h-full w-full object-cover object-center opacity-75"
            />
            <div className="absolute inset-0 bg-primary/30" />
          </div>
          <main className="relative z-10 h-full overflow-y-auto">{children}</main>
        </div>
      </div>
    </div>
  );
}
