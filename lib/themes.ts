/**
 * Theme registry.
 *
 * Each entry maps a `[data-theme="<id>"]` palette (defined in
 * app/globals.css) to a label, a light/dark group (drives the navbar
 * quick-toggle and grouping in Settings), and a few hex swatches for the
 * Settings preview tile — the picker shows colours without having to mount
 * the theme. Keep `preview` roughly in sync with the CSS palette.
 */

export type ThemeGroup = "light" | "dark";

export interface ThemeDef {
  id: string;
  label: string;
  group: ThemeGroup;
  preview: {
    bg: string;
    panel: string;
    fg: string;
    accent: string;
    /** Three representative accent/log colours for the swatch dots. */
    dots: [string, string, string];
  };
}

export const THEMES: ThemeDef[] = [
  {
    id: "light",
    label: "Editorial Light",
    group: "light",
    preview: { bg: "#fcfbf7", panel: "#ffffff", fg: "#2b2722", accent: "#b8552e", dots: ["#0969da", "#1a7f37", "#cf222e"] },
  },
  {
    id: "dark",
    label: "Editorial Dark",
    group: "dark",
    preview: { bg: "#23201d", panel: "#2c2825", fg: "#f3eee6", accent: "#e08a4b", dots: ["#8be9fd", "#50fa7b", "#ff5555"] },
  },
  {
    id: "github-light",
    label: "GitHub Light",
    group: "light",
    preview: { bg: "#ffffff", panel: "#f6f8fa", fg: "#1f2328", accent: "#0969da", dots: ["#0969da", "#1a7f37", "#cf222e"] },
  },
  {
    id: "solarized-light",
    label: "Solarized Light",
    group: "light",
    preview: { bg: "#fdf6e3", panel: "#eee8d5", fg: "#586e75", accent: "#268bd2", dots: ["#2aa198", "#859900", "#dc322f"] },
  },
  {
    id: "dracula",
    label: "Dracula",
    group: "dark",
    preview: { bg: "#282a36", panel: "#21222c", fg: "#f8f8f2", accent: "#bd93f9", dots: ["#8be9fd", "#50fa7b", "#ff5555"] },
  },
  {
    id: "tokyo-night",
    label: "Tokyo Night",
    group: "dark",
    preview: { bg: "#1a1b26", panel: "#16161e", fg: "#c0caf5", accent: "#7aa2f7", dots: ["#7dcfff", "#9ece6a", "#f7768e"] },
  },
  {
    id: "nord",
    label: "Nord",
    group: "dark",
    preview: { bg: "#2e3440", panel: "#3b4252", fg: "#eceff4", accent: "#88c0d0", dots: ["#81a1c1", "#a3be8c", "#bf616a"] },
  },
  {
    id: "monokai",
    label: "Monokai",
    group: "dark",
    preview: { bg: "#272822", panel: "#1e1f1c", fg: "#f8f8f2", accent: "#f92672", dots: ["#66d9ef", "#a6e22e", "#fd971f"] },
  },
  {
    id: "one-dark",
    label: "One Dark",
    group: "dark",
    preview: { bg: "#282c34", panel: "#21252b", fg: "#abb2bf", accent: "#61afef", dots: ["#56b6c2", "#98c379", "#e06c75"] },
  },
  {
    id: "solarized-dark",
    label: "Solarized Dark",
    group: "dark",
    preview: { bg: "#002b36", panel: "#073642", fg: "#93a1a1", accent: "#268bd2", dots: ["#2aa198", "#859900", "#dc322f"] },
  },
  {
    id: "gruvbox-dark",
    label: "Gruvbox Dark",
    group: "dark",
    preview: { bg: "#282828", panel: "#1d2021", fg: "#ebdbb2", accent: "#fe8019", dots: ["#83a598", "#b8bb26", "#fb4934"] },
  },
  {
    id: "catppuccin-mocha",
    label: "Catppuccin Mocha",
    group: "dark",
    preview: { bg: "#1e1e2e", panel: "#181825", fg: "#cdd6f4", accent: "#cba6f7", dots: ["#89b4fa", "#a6e3a1", "#f38ba8"] },
  },
];

const THEME_IDS = new Set(THEMES.map((t) => t.id));

export function isThemeId(id: string): boolean {
  return THEME_IDS.has(id);
}

export function themeGroup(id: string): ThemeGroup {
  return THEMES.find((t) => t.id === id)?.group ?? "light";
}
