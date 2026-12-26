/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      colors: {
        primary: "var(--bg-primary)",
        surface: "var(--bg-surface)",
        muted: "var(--bg-muted)",
        borderSubtle: "var(--border-subtle)",
        textPrimary: "var(--text-primary)",
        textSecondary: "var(--text-secondary)",
        accent: "var(--accent-primary)",
        statusPassed: "var(--status-passed)",
        statusWarn: "var(--status-warn)",
        statusError: "var(--status-error)",
      },
      boxShadow: {
        card: "var(--shadow-card)",
        composer: "var(--shadow-composer)",
        float: "var(--shadow-float)",
      },
    },
  },
  plugins: [],
};
