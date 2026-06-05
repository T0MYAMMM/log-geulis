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
        card: "var(--card)",
        border: "var(--border)",
        fg: "var(--fg)",
        muted: "var(--muted)",
        "muted-2": "var(--muted-2)",
        accent: "var(--accent)",
        "accent-soft": "var(--accent-soft)",
        brand: "var(--brand)",
        "brand-foreground": "var(--brand-foreground)",

        debug: "var(--debug)",
        info: "var(--info)",
        warning: "var(--warning)",
        error: "var(--error)",
        critical: "var(--critical)",
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        display: ["var(--font-display)"],
        mono: ["var(--font-mono)"],
      },
      boxShadow: {
        soft: "var(--shadow-soft)",
        lift: "var(--shadow-lift)",
      },
      borderRadius: {
        xl: "calc(var(--radius) + 4px)",
      },
    },
  },
  plugins: [],
};

export default config;
