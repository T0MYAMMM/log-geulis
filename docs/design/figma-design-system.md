# Figma design system — plan

The Figma file **log-geulis — Design System** rebuilds the viewer as it exists in
code today. The code is the source of truth. There is no `DESIGN.md`; this plan
was taken from `app/globals.css`, `tailwind.config.ts` and `components/**`.

Figma file: <https://www.figma.com/design/JEz12ilSYdvk5I3vKm4sXf>

## Inventory summary

| Area | What the code has |
|---|---|
| Routes | One: `/` (`app/page.tsx` → `AppShell`). Everything else is state inside it. |
| Themes | Light (GitHub-neutral) and Dark (Dracula), switched by `data-theme` on `<html>`. |
| Tokens | CSS custom properties in `app/globals.css`; Tailwind maps 15 of them (`tailwind.config.ts`). |
| Fonts | System stacks only: `--font-sans` (-apple-system, Segoe UI, Roboto…) and `--font-mono` (ui-monospace, SF Mono, Cascadia Code, Menlo, Consolas). Body 13px. |
| Icons | No icon library. Unicode glyphs and emoji in the markup. |
| Layout | Fixed: header 48px, sidebar 300px, log grid columns 110 / 70 / 250 / 1fr. No breakpoints. |
| Zoom | `--log-font-size` 10–22px, default 12px; only the log rows scale. |

## Figma pages

1. `Cover`
2. `Foundations` — colour (both modes side by side), type, spacing, radius, effects
3. `Icons`
4. `Components / Controls`
5. `Components / Shell`
6. `Components / Content`
7. `Components / Overlays`
8. `Screens / Desktop` (1440 × 900)
9. `Screens / Mobile` (390 × 844)

## Variable collections

### `Primitives` (one mode)

Raw hex values, grouped by source palette. Alpha values are their own primitives.

- `github/*`: `white #ffffff`, `canvas-subtle #f6f8fa`, `canvas-inset #eef1f4`, `border #d1d9e0`, `fg #1f2328`, `gray-500 #6e7781`, `gray-400 #8b949e`, `blue-500 #0969da`, `blue-100 #ddebfb`, `yellow-700 #9a6700`, `red-500 #cf222e`, `red-700 #a40e26`, `green-600 #1a7f37`, `teal-900 #0a3622`, `purple-600 #6f42c1`, `orange-700 #953800`, `violet-500 #8250df`, `orange-500 #cf6c1e`
- `dracula/*`: `background #282a36`, `background-dark #21222c`, `current-line #44475a`, `foreground #f8f8f2`, `comment #6272a4`, `comment-light #a09cc9`, `purple #bd93f9`, `cyan #8be9fd`, `cyan-muted #80c4d8`, `yellow #f1fa8c`, `red #ff5555`, `pink #ff79c6`, `green #50fa7b`, `orange #ffb86c`
- `alpha/*`: the `rgba()` values from `globals.css` (`--*-bg`, `--mark-bg`, `--tok-jobtag-bg`), and `black-10` for the popover shadow

### `Theme` (modes `Light`, `Dark`)

Every value aliases a primitive. Names follow the CSS variables, so a design token
maps 1:1 to code.

| Group | Variables |
|---|---|
| `surface/` | `bg`, `bg-2`, `bg-3` |
| `border/` | `default` (`--border`) |
| `text/` | `fg`, `muted`, `muted-2`, `on-accent` (code hard-codes `text-white`) |
| `accent/` | `default`, `soft` |
| `level/` | `debug`, `info`, `warning`, `error`, `critical` |
| `level-bg/` | the same five (`--*-bg`) |
| `status/` | `live-dot`, `err-dot`, `mark-bg` |
| `tok/` | `url`, `path`, `string`, `key`, `number`, `bool`, `keyword`, `jobtag-fg`, `jobtag-bg` |
| `tok/method/` | `get`, `post`, `put`, `delete`, `patch`, `head`, `options` |
| `tok/status/` | `2xx`, `3xx`, `4xx`, `5xx` |

About 52 semantic variables per mode.

### `Spacing` (one mode)

The Tailwind steps the components use: `0.5=2`, `1=4`, `1.5=6`, `2=8`, `2.5=10`,
`3=12`, `3.5=14`, `4=16`, `7=28`, `8=32`. Layout sizes: `header-h=48`,
`sidebar-w=300`, `col-ts=110`, `col-lvl=70`, `col-mod=250`, `row-gap=12`,
`row-pad-x=14`, `row-pad-y=3`, `popover-w=420`, `search-w=176`.

### `Radius` (one mode)

`mark=2`, `badge=3`, `default=4` (Tailwind `rounded`), `scrollbar=5`, `full=9999`.

### `Type` (one mode)

`log-font-size=12` with `log-font-min=10` and `log-font-max=22`.

### Effects (styles)

- `elevation/popover`: Tailwind `shadow-lg`, `0 10 15 -3 #000/10%` + `0 4 6 -4 #000/10%`
- `glow/live`: `0 0 6 live-dot/60%`

## Text styles

The sans family is **Roboto** (it is in the code's stack and Figma has it). The
mono family is **Cascadia Code** if Figma has it, otherwise **Roboto Mono**.
Neither stand-in matches every OS; see the gaps section.

| Style | Font | Size / line | Weight | Case / tracking | Used by |
|---|---|---|---|---|---|
| `UI/Title` | sans | 14 / 20 | Semibold | -0.025em | header `h1` |
| `UI/Body` | sans | 13 / 19.5 | Regular | — | body default |
| `UI/Empty` | sans | 14 / 20 | Regular | — | pane empty / error |
| `UI/Small` | sans | 12 / 16 | Regular | — | quick ranges, viewer "no match", zoom value |
| `UI/Label` | sans | 11 / 16.5 | Regular | — | toolbar text, level chips |
| `UI/Label Strong` | sans | 11 / 16.5 | Medium | — | sort / lock / time trigger |
| `UI/Button` | sans | 11 / 16.5 | Semibold | — | Apply / Reset |
| `UI/Overline` | sans | 11 / 16.5 | Semibold | UPPER, 0.05em | sidebar "Files", host, date |
| `UI/Overline Small` | sans | 10 / 15 | Semibold | UPPER, 0.05em | "Logs root", picker column titles, Split |
| `UI/Caption` | sans | 10 / 15 | Regular | — | file meta, field labels, hints |
| `Mono/Log` | mono | 12 / 18 | Regular | — | log rows (zoomable) |
| `Mono/Log Badge` | mono | 10.2 / 15.3 | Semibold | UPPER | level badge (0.85em) |
| `Mono/Log Continuation` | mono | 10.8 / 16.2 | Regular | — | traceback lines (0.9em) |
| `Mono/Input` | mono | 12 / 18 | Regular | — | search, time fields, file names |
| `Mono/Input Small` | mono | 11 / 16.5 | Regular | — | logs-root input, file path, hour headers |
| `Mono/Caption` | mono | 10 / 15 | Regular | — | path status line |

## Components

Every fill, stroke, radius and gap is bound to a variable. Every component uses
auto layout.

The code defines no `:focus-visible` style on buttons and no disabled state
anywhere. The `Focus` variants below show the browser default ring (2px
`accent/default` outline, offset 2). Disabled variants are not built; see the
gaps section.

### `Components / Controls`

| Component | Variants |
|---|---|
| `Button` | `variant` = Primary, Secondary · `state` = Default, Hover, Focus · `width` = Hug, Fill |
| `IconButton` | `style` = Ghost (zoom −/+, ↻), Bordered (theme toggle) · `state` = Default, Hover, Focus |
| `ToggleButton` | `kind` = Lock, Split · `pressed` = false, true · `state` = Default, Hover, Focus |
| `SortToggle` | `direction` = Asc, Desc · `state` = Default, Hover |
| `TextInput` | `size` = Default (12 mono), Small (11 mono) · `state` = Empty, Filled, Focus |
| `LevelChip` | `level` = DEBUG…CRITICAL · `on` = true, false |
| `RefreshPicker` | `interval` = Off, 5s, 10s, 30s, 1m, 5m · `state` = Default, Hover |
| `ZoomControl` | `size` = 10, 12, 22 (shows the value label) |
| `ThemeToggle` | `theme` = Light, Dark · `state` = Default, Hover |
| `TimePickerTrigger` | `state` = Default, Hover, Open |

### `Components / Shell`

| Component | Variants |
|---|---|
| `Header` | `theme` shown through the mode; contains Title, ZoomControl, ThemeToggle |
| `Sidebar` | `state` = Files, Loading, Error, Empty · `split` = false, true |
| `PathControl` | `status` = Ok, Error, Blank |
| `PaneToolbar` | `split` = false, true · `active` = false, true |
| `PaneBadge` | `pane` = A, B · `active` = false, true |
| `LiveDot` | `kind` = idle, live, error, closed (closed renders like idle) |
| `ResizeHandle` | `state` = Default, Hover/Active |

### `Components / Content`

| Component | Variants |
|---|---|
| `LevelBadge` | `level` = DEBUG, INFO, WARNING, ERROR, CRITICAL |
| `LogRow` | `level` × 5 · `continuation` = false, true · `state` = Default, Hover |
| `Token` | `type` = url, path, string, key, number, bool, keyword, jobtag, method-get…method-options, status-2xx…status-5xx |
| `SearchMark` | one variant |
| `TreeHostHeader`, `TreeDateHeader`, `TreeHourHeader` | one variant each |
| `TreeFileItem` | `state` = Default, Hover, Active · `newest` = false, true · `splitTarget` = false, true (the →A/→B button on hover) |
| `EmptyState` | `context` = Pane, PaneError, Sidebar, NoMatch |

### `Components / Overlays`

| Component | Variants |
|---|---|
| `QuickRangeItem` | `state` = Default, Hover, Active |
| `TimeField` | `hint` = None, Static, Relative |
| `TimePickerPopover` | one variant (Quick ranges column + Custom range column) |

## Screens

All screens use realistic sample data from `data/logs/` (the `api.example.com`
scraper run). No real personal data, credentials or client names.

### `Screens / Desktop` (1440 × 900)

| # | Screen | State shown |
|---|---|---|
| D1 | Viewer — Light | single pane, file selected, live, mixed levels, tokens, one traceback |
| D2 | Viewer — Dark | same as D1 in Dark mode |
| D3 | No file selected | pane empty state, sidebar with files |
| D4 | Loading | sidebar "Loading…", pane "Loading <path>…" |
| D5 | Error | sidebar error, path status error, pane error text |
| D6 | Search + no match | search typed, matches highlighted; second variant with "No entries match the current filters." |
| D7 | Split view, synced | panes A and B, B active, lock on, multi-host file tree, →A button on hover |
| D8 | Time picker open | popover over pane A with "Last 1 hour" active |

### `Screens / Mobile` (390 × 844)

| # | Screen | State shown |
|---|---|---|
| M1 | Viewer — as built | the code has no breakpoints, so this frame shows what renders today: the 300px sidebar leaves 90px for the log pane and the toolbar clips. It documents the gap; it is not a proposal. |
| M2 | Viewer — as built, Dark | M1 in Dark mode |

## Code-vs-design gaps found during the inventory

1. **No responsive layout.** Fixed 300px sidebar and a single-row toolbar; unusable below ~900px.
2. **No focus-visible styles on buttons.** Only inputs set `focus:border-accent`; buttons fall back to the browser outline.
3. **No disabled states** for any control.
4. **White on accent in Dark mode.** `text-white` on Dracula purple `#bd93f9` (Apply buttons, active pane badge) is about 2.1:1, below the 4.5:1 text minimum.
5. **Emoji icons.** 🌙 🔗 ⏱ render as colour emoji and differ per OS; ⛓/🔗 swap is an icon change, not a state style.
6. **System font stacks.** Figma uses Roboto and Cascadia Code/Roboto Mono as stand-ins; real rendering varies per OS.
7. **Hard-coded values outside tokens:** `text-white`, the popover `shadow-lg`, the live-dot glow `color-mix`, and the `hover:brightness-95` on primary buttons.
8. **`LiveDot` `closed`** looks the same as `idle`.

## Build status (2026-12-06)

Built: Foundations, Icons, and all four component pages. Not built yet: the
screens (D1–D8, M1–M2) and the QA pass. The Figma MCP daily limit
(Education plan: 200 calls/day, 10/min) ran out before the screens started.

| Page | Node | Contents |
|---|---|---|
| Cover | `0:1` | cover frame `3:454` |
| Foundations | `1:2` | board `3:2` |
| Icons | `1:3` | 16 glyph icons + 2 checkbox icons |
| Components / Controls | `1:4` | Button `6:32`, IconButton `6:53`, ToggleButton `6:94`, SortToggle `6:111`, TextInput `6:124`, LevelChip `7:53`, RefreshPicker `7:150`, ZoomControl `7:181`, ThemeToggle `7:202`, TimePickerTrigger `7:221` |
| Components / Shell | `1:5` | PaneBadge `13:10`, LiveDot `13:19`, ResizeHandle `13:22`, PathControl `13:55`, PaneToolbar `13:283`, Sidebar `13:512`, SidebarMultiHost `13:513`, Header `13:567` |
| Components / Content | `1:6` | LevelBadge `9:15`, Token `9:56`, SearchMark `9:59`, LogRow `10:184`, Tree headers `10:188`/`10:191`/`10:193`, TreeFileItem `10:274`, EmptyState `10:285` |
| Components / Overlays | `1:7` | QuickRangeItem `14:8`, TimeField `14:23`, TimePickerPopover `14:24` |
| Screens / Desktop | `1:8` | empty |
| Screens / Mobile | `1:9` | empty |

Counts so far: 118 variables (Primitives 47, Theme 43 × Light/Dark, Spacing 20,
Radius 5, Type 3), 16 text styles, 2 effect styles, 18 icons, 23 component sets
with 163 variants, plus 7 single components.

Deviations from the plan, found while building:
- Figma variable names cannot contain dots: `space/0_5`, `space/1_5`, `space/2_5`, `space/3_5`.
- `glow/live` keeps a fixed `#1a7f37` at 60%, because binding it to `status/live-dot` dropped the alpha. It does not follow Dark mode.
- `⛓` (lock off) renders as a missing-glyph box in Figma, the same OS-dependent problem as gap 5.
- `PaneToolbar` with split on needs about 1188px but has 1140px at a 1440 window; the code has the same overflow and only truncates the file path.
