import type { Config } from "tailwindcss";

/**
 * Tailwind palette is intentionally minimal — all colors come from
 * CSS custom properties defined in app/globals.css so the theme switch
 * is a single attribute flip on <html>.
 */
const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./store/**/*.{ts,tsx}",
  ],
  darkMode: ["selector", '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        "bg-2": "var(--bg-2)",
        "bg-3": "var(--bg-3)",
        border: "var(--border)",
        fg: "var(--fg)",
        muted: "var(--muted)",
        "muted-2": "var(--muted-2)",
        accent: "var(--accent)",
        "accent-soft": "var(--accent-soft)",

        debug: "var(--debug)",
        info: "var(--info)",
        warning: "var(--warning)",
        error: "var(--error)",
        critical: "var(--critical)",
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
      },
    },
  },
  plugins: [],
};

export default config;
