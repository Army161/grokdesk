# GrokDesk — Design Specification

> **Status:** v1.0 · **Owner:** Army161 · **Supersedes:** nothing · **Implementation:** `src/renderer`

GrokDesk is a desktop workspace where an agent can *actually use your computer*. This document
is the single source of truth for how it looks, moves, and feels.

---

## 1. Design intent

Most agent apps are a chat box with a tool log attached. GrokDesk is the opposite: **the screen is
the interface**. You watch the agent work on your real desktop, you see every click it is about to
make, and you can take the wheel at any instant.

Three design principles drive every decision:

| Principle | What it means in pixels |
| --- | --- |
| **1. The screen is the stage** | Live screen capture is a first-class pane, not a thumbnail in a log. It gets the largest continuous surface in the app. |
| **2. Nothing happens off-camera** | Every action the agent takes is rendered as a discrete, inspectable event *before* it fires. No silent clicks. |
| **3. Calm until it isn't** | The default state is near-monochrome and quiet. Colour is reserved for state: running, blocked, dangerous, done. |

The emotional target is **"a cockpit, not a toy."** Dense, legible, adult. Closer to an IDE than to a
consumer chat app.

---

## 2. What we studied, and what we may legally use

| Source | License | How we use it |
| --- | --- | --- |
| `nightly-labs/openbot` | **PolyForm Noncommercial 1.0.0** (not open source) | **Ideas only.** Product architecture concepts: workspaces, task queues, agent supervision, connectors. **No code, no assets, no CSS.** |
| `pftq/GrokBot` | **MIT** | **Ported.** The computer-use loop, action schema, DPI handling, pacing/randomisation, memory compaction. Attribution required. |
| `storytold/craft-anything` | **MIT / Apache-2.0** | **Ported concepts.** The study → brief → build → compare → refine verification loop. |
| `Army161/CLI-Anything` | **Apache-2.0** | **Integrated.** Agent-native connector contracts. |
| Installed "Grok Bot 1.2.3" (SpaceXAI) | Proprietary | **Studied only.** Design tokens extracted from its shipped CSS, used as *reference values*. No proprietary fonts, icons, or assets are redistributed. |

**Hard red lines**

1. We do **not** ship the `XVF` / `XVF Mono` fonts — they are proprietary. We substitute (see §4).
2. We do **not** ship Cursor/Anysphere icons (`cursor-icons.woff2`) or any `@anysphere/*` package.
3. We do **not** copy OpenBot source, styles, or i18n strings.
4. The name "Grok Bot" and its marks belong to their owner. Our product is **GrokDesk**.

---

## 3. Brand foundation

**Name:** GrokDesk
**Tagline:** *Your desktop, with an agent that actually uses it.*
**Short form:** GD

**Voice:** direct, technical, unexcited. Short sentences. Never cute. When the agent is about to do
something destructive, the copy is blunt: `This will delete 3 files in C:\Work.`

**Logo direction:** a 2×2 grid of rounded squares where one square is offset — a desktop tiled by an
agent that moved one thing. Monochrome, works at 16px, no gradient mesh, no sparkles.

---

## 4. Typography

### 4.1 Families

The reference app uses `XVF` (a proprietary humanist sans) and `XVF Mono`. We substitute open
fonts that match the *metrics*, not the letterforms:

| Role | Family | Fallback stack | Why |
| --- | --- | --- | --- |
| UI sans | **Inter Variable** (SIL OFL) | `Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` | Matches XVF's tight, tall x-height; excellent at 12–14px UI sizes. |
| Mono | **JetBrains Mono Variable** (SIL OFL) | `"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | Tabular figures for coordinates, token counts, timings. |
| Display (rare) | Inter Variable, weight 650, tracking −0.02em | — | Onboarding and empty states only. |

Both are bundled as variable `.woff2` in `src/renderer/assets/fonts/` and `@font-face`'d with
`font-display: swap`. No network font requests.

### 4.2 Scale

The reference app runs a 14px/22px conversation body. We keep that exactly.

| Token | Size / Line | Weight | Use |
| --- | --- | --- | --- |
| `text-2xs` | 10 / 14 | 500 | Badges, coordinate chips |
| `text-xs` | 11 / 16 | 500 | Metadata, timestamps, table cells |
| `text-sm` | 12 / 18 | 450 | Secondary UI, labels |
| `text-base` | 13 / 20 | 450 | Default controls, sidebar items |
| `text-md` | 14 / 22 | 450 | **Conversation body**, primary reading |
| `text-lg` | 16 / 24 | 550 | Pane titles |
| `text-xl` | 20 / 28 | 600 | Screen titles |
| `text-2xl` | 26 / 32 | 650 | Empty-state headlines |

Rules: body never below 12px; monospace only for machine data (paths, coords, tokens, timings);
never centre-align body copy; never use `font-weight: 700` above 20px (it reads as shouting).

---

## 5. Colour system

Dark is the default and the designed-for theme. Light exists because some users need it, and is
tuned, not inverted.

### 5.1 Base surfaces (dark)

These are the reference app's real values, retained because they are genuinely well-chosen — a
near-black stack separated by only 5–9 lightness points.

| Token | Hex | Use |
| --- | --- | --- |
| `--gd-bg-root` | `#0c0c0c` | App backdrop behind the window chrome |
| `--gd-bg-sidebar` | `#101010` | Left sidebar / rail |
| `--gd-bg-chrome` | `#141414` | Titlebar, tab strip, status bar |
| `--gd-bg-pane` | `#191919` | Main content / editor pane |
| `--gd-bg-elevated` | `#1f1f1f` | Popovers, dialogs, menus (derived) |
| `--gd-bg-field` | `#ffffff0a` | Input fields, code blocks (3% white) |

### 5.2 Foreground

| Token | Value | Use |
| --- | --- | --- |
| `--gd-fg-primary` | `#f5f5f5` | Body text, icons |
| `--gd-fg-secondary` | `#f5f5f5bf` (75%) | Labels, secondary metadata |
| `--gd-fg-tertiary` | `#f5f5f58f` (56%) | Placeholders, disabled |
| `--gd-fg-inverse` | `#0c0c0c` | Text on accent fills |

### 5.3 Borders

| Token | Value |
| --- | --- |
| `--gd-stroke-subtle` | `#ffffff0f` (6%) |
| `--gd-stroke-primary` | `#ffffff33` (20%) — the reference app's value |
| `--gd-stroke-strong` | `#ffffff59` (35%) — focus rings |

### 5.4 Accent + semantic ramp

One accent, five semantics, each with `primary` / `hover` / `bright` / `subtle` (12% tint).

| Role | primary | hover | bright | Meaning in product |
| --- | --- | --- | --- | --- |
| **Accent** | `#71aeff` | `#5a9df5` | `#9cc9ff` | Selection, links, active nav, focus |
| **Blue** | `#1680f3` | `#126fd4` | `#1e86fc` | Primary buttons, "Run" |
| **Success** | `#10ab61` | `#0d9655` | `#14c16f` | Task completed, action verified |
| **Warning** | `#ee620d` | `#d2550a` | `#fd690f` | Needs attention, long-running, retry |
| **Danger** | `#e72e3b` | `#c82532` | `#fb2b3e` | Destructive pending, blocked, failed |
| **Violet** | `#8351e4` | `#7442d1` | `#8f59f9` | Agent-authored content, plans |
| **Cyan** | `#10a693` | `#0d9381` | `#13b7a2` | Live capture / streaming |

### 5.5 State colour grammar (the important part)

Colour is *never* decorative. One state, one colour:

```
idle        fg-tertiary        no fill
thinking    accent  @60%       pulsing dot
acting      accent             solid dot + left border 2px
verifying   cyan               scanline under the action row
needs-you   warning            solid dot + badge, pane border 1px
done        success            check glyph
failed      danger             × glyph, row tint danger@8%
blocked     danger @70%        lock glyph, banner
```

### 5.6 Light theme

Flip surfaces to `#ffffff` / `#fcfcfc` / `#f6f6f6`, foreground to `#1c1c1c` with 75%/56% derivatives,
keep the identical accent and semantic hues (they are chosen to pass 4.5:1 on both). Implemented as
one `[data-theme="light"]` block that only redefines surface/foreground tokens.

---

## 6. Spacing, radius, elevation

**Spacing** — 4px base, only these steps: `2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 56`.
Never use a value outside the scale. Component padding defaults: control `6×10`, card `12`, pane `16`,
dialog `20`, page gutter `24`.

**Radius**

| Token | Value | Use |
| --- | --- | --- |
| `--gd-radius-xs` | 4px | Chips, kbd keys |
| `--gd-radius-sm` | 6px | **Default** — buttons, inputs, list rows |
| `--gd-radius-md` | 8px | Cards, action rows |
| `--gd-radius-lg` | 10px | Panels, sidebar items |
| `--gd-radius-xl` | 12px | Dialogs, composer, screen preview frame |
| `--gd-radius-full` | 999px | Pills, avatars, status dots |

**Elevation** — dark UI does not use big shadows. Three levels only:

```
level-0  none                                    inline content
level-1  0 1px 2px #00000066                     menus, popovers
level-2  0 8px 28px #000000a6, 0 0 0 1px stroke  dialogs, command palette
```

Plus an optional inner highlight `inset 0 1px 0 #ffffff0d` on elevated surfaces — this is what makes
dark UI read as physical rather than flat.

---

## 7. Layout shell

```
┌───────────────────────────────────────────────────────────────────────────┐
│  ● ● ●   GrokDesk        [⌘K Command]              ● Live   ⚙   ◐ avatar  │ 56px chrome
├──────┬──────────────────────────────┬─────────────────────────────────────┤
│      │                              │                                     │
│ rail │        CONTEXT LIST          │            MAIN PANE                │
│ 48px │          260px               │            flexible                 │
│      │                              │                                     │
│  ◉   │  Workspace: "Client Site"    │   ┌─────────────────────────────┐   │
│  ▤   │  ─────────────────────────   │   │                             │   │
│  ✓   │  ▸ Chat · agent-1      2m    │   │   screen / conversation     │   │
│  ⧉   │  ▸ Live · capture      now   │   │                             │   │
│  ⚡  │  ▸ Task · npm build    q'd   │   └─────────────────────────────┘   │
│  ⚙   │                              │                                     │
├──────┴──────────────────────────────┴─────────────────────────────────────┤
│  agent-1 · grok-4-1-fast · 12 actions · 3.4k tok · screen 2560×1440    ●  │ 28px status
└───────────────────────────────────────────────────────────────────────────┘
```

**Measurements (from reference tokens):** rail `48px` expanded / `48px` icon-only (never collapses
below 48); context list `180px` default, `260px` comfortable, `48px` collapsed; status bar `28px`;
titlebar `56px`, drag region `-webkit-app-region: drag` with all interactive children `no-drag`;
conversation column max width `min(640px, 100%)`, centred with `clamp()` side inset; card header `30px`.

**Window:** frameless, custom controls, `minWidth: 960`, `minHeight: 640`. Traffic lights inset
`20px` from left on macOS. Restore bounds per display.

**Resizing:** panes resizable via 1px hit-slop 6px splitters that highlight to `accent@40%` on hover.
Context list collapses automatically below `1180px` window width; rail never collapses.

---

## 8. Core screens

### 8.1 Home / Chat

The landing surface. Empty state is not a blank page — it is a **prompt shelf**: three starter
actions rendered as large keys (`Watch me do this task`, `Clean this folder`, `Teach a workflow`), a
recent-workspaces strip, and the composer docked at the bottom.

**Composer** (the most-used control in the app): min-height 96px, max-height 40vh, radius `xl`,
`bg-field`, 1px `stroke-subtle`, focus → `stroke-strong` + 2px `accent@25%` outer ring. Left: attach.
Right: model picker pill, permission pill (`Ask first` / `Auto-approve safe` / `Full control` — the
last is danger-tinted), send button (accent fill, `⌘↵`). Below: a one-line context bar showing working
directory, active workspace, and token estimate. `Enter` sends, `Shift+Enter` newline.

**Message model:** human messages are plain text on `bg-pane` with a 2px accent left rule; agent
messages are full-width blocks with a 24px avatar gutter; tool/action messages collapse into a single
row that expands on click; `thinking` streams inside a violet-tinted block that fades to 40% opacity
when complete.

Code blocks: `bg-field`, radius `sm`, 1px stroke, language label at top-right, copy button revealed on
hover, horizontal scroll never wraps, line numbers off by default (toggle in settings).

### 8.2 Live — the computer-use stage

This is the merged GrokBot loop, and the reason the product exists.

```
┌─────────────────────────────────────────────┬──────────────────────────┐
│                                             │  ACTIONS                 │
│                                             │  ─────────────────────   │
│            LIVE SCREEN PREVIEW              │  ▸ 00:01  move (812,431) │
│            (scaled, click-to-focus)         │  ▸ 00:02  click left     │
│                                             │  ▸ 00:03  type "npm i"   │
│     crosshair overlay shows the next        │  ▸ 00:05  key Enter      │
│     target + a 40px action ring             │  ─────────────────────   │
│                                             │  ▸ 00:07  verify ✓       │
├─────────────────────────────────────────────┴──────────────────────────┤
│  ▶/⏸  ⏹ Stop   ⤓ Take over   👁 Cursor   pace: ▁▂▃▄  │ 2560×1440 · 100% │
└────────────────────────────────────────────────────────────────────────┘
```

- **Preview** letterboxes the real screen, max 100% of pane, `object-fit: contain`, radius `xl`,
  1px stroke. Resolution and DPI scale labelled in the corner. Updates at ≤4 fps with a
  cross-dissolve so it never strobes.
- **Action ring** — before an action executes, a 40px circle animates onto the target coordinate
  (200ms ease-out) and holds for the configured `reactionTime` (default 1000ms). This is the single
  most important safety affordance: you see the click before it lands.
- **Takeover** — `Esc` or the button instantly releases the loop and returns control to the human.
  Takes effect within one action frame; a banner states `You have control` until resumed.
- **Action list** is append-only, newest at top, each row `time · verb · payload · result`. Rows are
  colour-coded per §5.5. Clicking a row highlights the corresponding region on the preview.
- **Pace control** — a 4-step segmented control mapping to `500ms / 1000ms / 2000ms / manual`. Manual
  means the loop halts before every action until you press `▶`.
- **Safety rail visible at all times:** a top-right pill stating the current permission mode. In
  `Full control` the whole pane gains a 1px danger border and the pill is danger-filled. This state is
  never silent.

### 8.3 Tasks

A queue table, not a kanban. Columns: `Task · Agent · State · Started · Duration · Actions · Cost`.
Group rows by state with sticky section headers. Inline controls on hover: run, pause, cancel, open.
A task detail drawer slides from the right (320px) showing the full action timeline, artifacts, and
the verification verdict. Empty state: one line of copy plus a `New task` button — no illustration.

### 8.4 Workspaces

Each workspace is a directory + a permission scope + a memory file. Rendered as a 2-column card grid,
cards `240px` min, showing: name, path (monospace, truncated from the left with a middle ellipsis),
agent count, last activity, and a coloured left edge per workspace identity. The active workspace is
pinned first with an accent border.

### 8.5 Connectors

Grid of cards (min 280px): logo 20px, name, one-line capability summary, status dot, and a `Configure`
ghost button. Grouped by `Native` · `CLI-Anything` · `MCP`. A connector that needs auth shows a warning
dot and an inline `Connect` button; one that is blocked shows a lock and a reason line.

### 8.6 Settings

Two-column: 200px section nav (General, Models & Keys, Computer Use, Safety, Connectors, Memory,
Appearance, Advanced) + content column max 720px. Secrets are write-only fields showing
`••••••••` with a `Replace` action and a `Last verified <time>` line — never an eye toggle that
reveals the key. Destructive actions live in their own bordered `danger` block at the bottom of a
section, with typed confirmation.

---

## 9. Component inventory

| Component | Variants | Notes |
| --- | --- | --- |
| Button | primary, secondary, ghost, danger, icon | 32px default, 28px compact, 36px large; radius `sm`; loading spinner replaces label, width locked |
| Input | text, password, search, number | 32px; prefix/suffix slots; error = danger border + 12px helper text |
| Pill / Badge | neutral, accent, success, warning, danger, violet | 20px height, `text-2xs`, uppercase off |
| Toggle | — | 32×18 track, 14px thumb, 120ms |
| Segmented | 2–4 options | 28px height, active = `bg-elevated` + 1px stroke |
| Select / Combobox | — | Base UI semantics, floating layer, type-ahead |
| Dialog | sm 400 / md 560 / lg 760 | backdrop `#00000073` + 2px blur; scale-in from 0.97 |
| Drawer | right, 320/420 | slides 180ms ease-out |
| Command palette | — | `⌘K`, 2px accent top border, fuzzy, grouped, `↵` runs |
| Toast | info, success, warning, danger | bottom-right, 320px, 4s, stacks to 3 |
| Table | — | 32px rows, sticky header `bg-chrome`, zebra off, hover `bg-hover` |
| Screen preview | live, frozen, recording | see §8.2 |
| Action row | pending, running, verified, failed, blocked | 28px, expandable to payload |
| Timeline | — | vertical rail 1px `stroke-subtle`, dots 6px |
| Avatar | agent, user, team | 20/24/32, 4px radius `full` for agents only |
| Kbd | — | 18px, radius `xs`, `bg-field`, 1px stroke |
| Empty state | — | icon 24px `fg-tertiary`, headline `text-lg`, one sentence, one action |

Every interactive element has these states implemented: rest, hover, active, focus-visible, disabled,
loading, error. No exceptions.

---

## 10. Motion

Motion communicates **state change**, never decoration. Durations from a single scale:

| Token | ms | Easing | Use |
| --- | --- | --- | --- |
| `instant` | 80 | linear | Hover, press |
| `fast` | 120 | `cubic-bezier(.2,0,0,1)` | Toggles, chips, row reveal |
| `base` | 180 | `cubic-bezier(.2,0,0,1)` | Panes, drawers, popovers |
| `slow` | 260 | `cubic-bezier(.16,1,.3,1)` | Dialogs, screen transitions |
| `action-ring` | 200 | `ease-out` | Cursor ring travelling to target |
| `pulse` | 1400 | `ease-in-out`, infinite | Live/thinking dot only |

Rules: nothing animates longer than 300ms except an indefinite state pulse; only `transform` and
`opacity` animate; `prefers-reduced-motion` collapses everything to `instant` and disables the pulse
(static dot instead). Screen-preview frames cross-dissolve at 120ms — never hard-cut, never slide.

---

## 11. Iconography

A single 24px-grid stroke set, **1.5px** stroke, round caps, no fills except status dots. We ship our
own set (`src/renderer/components/icon`) drawn to match; we do not redistribute Cursor's icon font.
Sizes 14 / 16 / 20 / 24. Icons never appear without a label except in the rail and toolbar, where
every icon needs a tooltip.

---

## 12. Accessibility

- Contrast: body text ≥ 4.5:1, large text and UI ≥ 3:1, verified against both themes at build time.
- Focus: always visible, 2px `accent` ring with 2px offset, never removed. Focus order follows visual
  order; the rail and panes are separate landmarks.
- Keyboard: `⌘K` palette, `⌘1..5` rail, `⌘↵` send, `Esc` closes topmost layer **and** is the
  emergency takeover in Live mode.
- Screen readers: the Live action list is an `aria-live="polite"` region; screen preview carries a
  text alternative describing resolution and the last action. The moving cursor ring is
  `aria-hidden` — the action text is the accessible signal.
- Target size: ≥ 28×28px for all controls; ≥ 8px separation.
- No colour-only state: every state also carries a glyph or text label.

---

## 13. What "done" looks like

A screen is finished when: every state in §9 exists, keyboard-only navigation works end to end, both
themes pass contrast, the reduced-motion path is verified, and there is no layout shift on first paint
(skeletons match final dimensions).
