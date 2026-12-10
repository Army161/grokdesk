# GrokDesk — Implementation Plan

> **Version:** 1.0 · **Companion docs:** `spec.md` (what), `arch.md` (how), `design.md` (look), `buildv1.md` (sequence)

---

## 1. Strategy in one paragraph

Build a **desktop Electron application** that ports GrokBot's supervised computer-use loop into a
polished, Cursor-class workspace UI, fills the cockpit with OpenBot-inspired concepts (workspaces,
task queue, connectors, permission modes) implemented as original code, and applies Craft Anything's
verify-don't-assume discipline to every agent action. Ship it as a single installable Windows app,
pushed to `github.com/Army161/grokdesk`.

We are **not** forking OpenBot (its licence forbids our use and its scope is 10× ours) and **not**
shipping the C# WinForms GrokBot (single-window console, Windows-only, no queue). We port GrokBot's
*mechanisms* to TypeScript and pair them with a small .NET input host that keeps the OS-level
fidelity.

---

## 2. Why this stack

| Decision | Choice | Rejected alternatives | Reason |
| --- | --- | --- | --- |
| Shell | **Electron 33 + TypeScript** | Tauri (Rust), .NET WPF | Same class of app as both source projects; huge ecosystem for capture/capture-overlay/IPC; Tauri would force a Rust rewrite of everything and slow v1 by weeks. |
| UI | **React 18 + Vite + CSS custom properties** | SolidJS (OpenBot's choice), Svelte | React has the widest component ecosystem and every contributor knows it. Tokens as CSS variables (not a CSS-in-JS runtime) keep the theme swappable and the bundle small. |
| Input/OS control | **.NET 10 console helper** (`grokdesk-input`) over JSON-lines stdin/stdout | `robotjs`/`nut-js` native modules, PowerShell P/Invoke per action | The helper is a faithful port of GrokBot's `Live.cs`/`LiveControl.cs`; it compiles with the installed SDK, has zero native-build fragility, and keeps a single long-lived process for low latency. |
| Storage | **SQLite** via `better-sqlite3` or `node:sqlite` | JSON files, LevelDB | Relational queries for tasks/actions, WAL concurrency, one file to back up. |
| Secrets | **Windows DPAPI / macOS Keychain** via Electron `safeStorage` | plaintext config, dotenv | No plaintext key ever hits disk. |
| Model access | **Provider abstraction over OpenAI-compatible HTTP** | vendor SDKs | xAI, OpenAI, Groq, OpenRouter, local llama.cpp all speak `/v1/chat/completions` with vision. One adapter covers them. |

---

## 3. Phases and milestones

Legend: ✅ done · 🔄 in progress · ⬜ planned

### Phase 0 — Research & specification ✅

| # | Deliverable | Status |
| --- | --- | --- |
| 0.1 | Clone and read all three repos + CLI-Anything | ✅ |
| 0.2 | Read every GrokBot source file (5 files, 40KB) and extract the loop | ✅ |
| 0.3 | Extract the shipped Grok Bot design tokens from its `app.asar` CSS | ✅ |
| 0.4 | Licence audit of all four sources | ✅ |
| 0.5 | `plan.md`, `design.md`, `spec.md`, `arch.md`, `buildv1.md` | ✅ |

**Exit criteria:** we can state exactly what we take from each source and why, and we are legally clear.

### Phase 1 — Foundation (skeleton that runs) 🔄

Scaffold, build pipeline, design tokens, app shell with rail + panes + command palette, theme system,
IPC contract, SQLite bootstrap.

**Exit:** `npm run dev` opens a window that looks like `design.md` §7 with working navigation.

### Phase 2 — Brains (chat that streams)

Provider adapter, streaming, conversation model, composer, message rendering, model picker, key
storage in the vault.

**Exit:** a real reply streams from xAI/OpenAI with a screenshot attached, and the key is stored in
DPAPI.

### Phase 3 — Hands (the Live loop) — *the core of the product*

Input host (`grokdesk-input`), capture pipeline, action schema + parser, executor with DPI mapping,
action ring, takeover, pace control, emergency stop, watchdog.

**Exit:** the agent completes a 3-step GUI task on the real desktop while the user watches the ring
and can stop it mid-action.

### Phase 4 — Judgement (verification & memory)

Post-action screenshot diff, verdicts, action timeline, evidence retention, context compaction,
check-in cadence.

**Exit:** every action row shows a verdict; a 200-action run survives context overflow without losing
the thread.

### Phase 5 — Cockpit (tasks, workspaces, connectors, settings)

Task queue with states and concurrency, workspace model + `GROKDESK.md`, connector registry with
CLI-Anything discovery, full settings incl. permission modes.

**Exit:** 5 queued tasks across 2 workspaces run to completion with a readable history.

### Phase 6 — Ship

`electron-builder` NSIS installer, icon set, first-run onboarding, diagnostics bundle, GitHub repo +
release, README with screenshots.

**Exit:** a clean machine installs the `.exe`, adds a key, and completes a supervised task.

---

## 4. Workstreams (parallelisable)

| WS | Scope | Depends on |
| --- | --- | --- |
| A · Shell & design system | tokens, rail, panes, palette, theme, primitives | — |
| B · Data & IPC | SQLite schema, repositories, IPC contract, preload bridge | — |
| C · Model layer | provider adapter, streaming, prompts, tool/action schema | B |
| D · Input host | .NET helper, capture, executor, watchdog | — |
| E · Live UI | preview, action ring, timeline, pace, takeover | A, D |
| F · Tasks & workspaces | queue runner, states, concurrency, workspace memory | B, C |
| G · Connectors & settings | registry, CLI-Anything bridge, vault, settings panes | B |
| H · Packaging & release | builder config, icons, onboarding, repo, release | all |

A and B unblock everything; D is fully independent and can start immediately.

---

## 5. Risks

| # | Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- | --- |
| R1 | **OpenBot licence contamination** — accidentally copying PolyForm-NC code into a commercial product | Medium | Severe (legal) | No OpenBot code in the tree. Names, structure and comments are original. This is stated in `README` and `arch.md`. |
| R2 | Native input latency/flakiness on Windows | Medium | High | Single long-lived helper process, JSON-lines protocol, 5s command timeout, watchdog release. |
| R3 | DPI/multi-monitor coordinate drift | High | High | Capture returns the exact scale factor + virtual-desktop origin; executor converts with the same numbers; a calibration screen lets the user verify a click in each corner. |
| R4 | Model returns malformed or multiple actions | High | Medium | Tolerant parser (GrokBot's regex approach, generalised) + schema validation + repair prompt + hard cap per turn. |
| R5 | Agent does something destructive | Low | Severe | Permission modes, destructive-pattern gate, hard blocks, pre-action ring, watchdog. See `spec.md` §6. |
| R6 | xAI/API key unavailability blocks testing | Medium | Medium | Mock provider adapter that replays a recorded action transcript offline; used by tests and onboarding demo. |
| R7 | Electron version churn / native rebuild pain | Medium | Medium | Pin versions, avoid native modules where a helper process suffices. |
| R8 | Scope creep into OpenBot's 100+ features | High | High | `spec.md` §4.2 is a hard boundary. Anything not listed ships post-v1. |
| R9 | Proprietary font/asset misuse | Low | Severe | Only OFL fonts bundled; no Anysphere assets; design tokens are numeric facts, re-expressed. |

---

## 6. Decisions log

| # | Date | Decision | Rationale |
| --- | --- | --- | --- |
| D1 | 2026-12-10 | Target is **desktop-only** (user decision) | Vercel/deployment is deferred; the product is a local app by nature. |
| D2 | 2026-12-10 | Product name **GrokDesk**, repo `Army161/grokdesk` | Distinct from "Grok Bot" mark; descriptive of the surface it controls. |
| D3 | 2026-12-10 | Port GrokBot (MIT), do not fork OpenBot (PolyForm NC) | Legal clarity + far smaller surface. |
| D4 | 2026-12-10 | .NET helper process for OS input, not a native Node addon | Compiles with the installed SDK; ports GrokBot 1:1; no ABI rebuilds. |
| D5 | 2026-12-10 | CSS custom properties for theming, not StyleX/Tailwind | Runtime theme swap, zero build coupling, matches extracted token model. |
| D6 | 2026-12-10 | Default permission mode = **Ask first** | Safety-first default; autonomy is opt-in. |
| D7 | 2026-12-10 | Verification is mandatory per action, not per task | Craft Anything's discipline; gives the timeline its value. |

---

## 7. Definition of done (v1)

- [ ] All P0 requirements in `spec.md` implemented and manually exercised
- [ ] `npm run build` produces an installer; installs and launches on a clean Windows profile
- [ ] Type-check and lint clean; no `any` in IPC boundaries
- [ ] No plaintext secret anywhere on disk (verified by grepping the userData dir)
- [ ] Watchdog test: kill the app mid-action, confirm no stuck keys or held buttons
- [ ] A 10-task benchmark run recorded with screenshots
- [ ] `README.md` with architecture summary, install, and 3 screenshots
- [ ] Repo pushed to `Army161/grokdesk` with MIT licence and attribution to GrokBot + Craft Anything
