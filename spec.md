# GrokDesk — Product Specification

> **Version:** 1.0 (v1 scope) · **Status:** Approved for build · **See also:** `plan.md`, `arch.md`, `design.md`, `buildv1.md`

---

## 1. Product definition

**GrokDesk is a local-first desktop application in which one or more AI agents can see your screen,
control your mouse and keyboard, and complete real tasks — with every action visible, inspectable and
interruptible.**

One sentence for the store listing: *Put an agent on your desktop. Watch it work. Take the wheel
anytime.*

### 1.1 The problem

Existing tools split into two unsatisfying halves:

- **Chat assistants** (including browser-based Grok) can reason about a task but cannot *do* it. You
  copy, paste, and click on their behalf.
- **Autonomous desktop agents** (like the original GrokBot) can do it, but they run in a terminal
  window with no visibility: you cannot see what they will click, cannot pause them, and one bad
  misclick can cost you a file.

GrokDesk closes that gap with a **supervised autonomy** model: the agent drives, the human rides
shotgun, and the interface is designed around that relationship.

### 1.2 The merge thesis

GrokDesk is deliberately assembled from three proven parts:

| Part | Source | Contribution |
| --- | --- | --- |
| **The hands** | `pftq/GrokBot` (MIT) | The screenshot → structured-action → execute → repeat loop; action schema; DPI-correct input; human-like pacing; context compaction. |
| **The cockpit** | `nightly-labs/openbot` (PolyForm NC — *architecture inspiration only*) | Workspaces, task queues, per-agent state, connector model, local-first storage, permission modes. |
| **The judgement** | `storytold/craft-anything` (MIT/Apache) | The *study → brief → act → compare → refine* loop and the discipline of producing a verifiable verdict for every attempt. |
| **The wiring** | `Army161/CLI-Anything` (Apache-2.0) | Agent-native connectors as CLI contracts, so a capability can be added without an MCP server or a bespoke API key. |

None of the three alone is a product. Together they are: **hands + cockpit + judgement + wiring.**

---

## 2. Users

| Persona | Context | What they need | Success looks like |
| --- | --- | --- | --- |
| **The operator** (primary) | Solo dev/ops, Windows or macOS, 1–3 monitors | Delegate repetitive GUI work: installers, dashboards, CRM data entry, QA passes | Hands off a task, comes back to a completed result and a readable timeline |
| **The builder** (secondary) | Ships agent workflows | A queue, reusable recipes, connectors, logs | Runs 5 tasks in parallel across 2 workspaces |
| **The cautious user** (must not be lost) | Nervous about autonomy | Hard stops, approval gates, a visible permission mode | Never surprised by an action |

Non-users for v1: enterprises needing multi-tenant policy, phone users, teams.

---

## 3. Jobs to be done

1. "I have a boring GUI task that I do every week. Do it for me, and let me check your work."
2. "Something is broken on my machine and I don't know why. Look at my screen and figure it out."
3. "I want to record how I do something once, then have the agent repeat it."
4. "I don't trust it. Show me exactly what it's about to click."

---

## 4. Scope

### 4.1 In scope for v1

Chat with any OpenAI-compatible/xAI/Anthropic model · supervised computer-use loop · task queue ·
workspaces · connector registry · secret vault · action timeline with verification verdicts ·
screenshot evidence · session memory with compaction · permission modes · keyboard-first command
palette · dark and light themes · packaging for Windows.

### 4.2 Explicitly out of scope for v1

Team sharing / multi-user · mobile and watch clients · cloud-hosted agents · voice calls · phone/SMS ·
in-app commerce or checkout flows · a browser-extension store · macOS notarisation (build works,
signing deferred) · plugin marketplace with payments.

---

## 5. Functional requirements

Priority: **P0** = v1 blocker, **P1** = v1 target, **P2** = post-v1.

### 5.1 Application shell

| ID | Requirement | Pri |
| --- | --- | --- |
| FR-1.1 | Frameless window, custom titlebar, drag regions, min size 960×640, bounds restored per display | P0 |
| FR-1.2 | Left rail with 5 destinations: Home, Live, Tasks, Workspaces, Settings | P0 |
| FR-1.3 | Collapsible context pane (260 ↔ 48px), auto-collapse under 1180px | P1 |
| FR-1.4 | Global command palette (`⌘/Ctrl+K`): navigate, new task, stop agent, toggle theme, switch workspace | P0 |
| FR-1.5 | Dark theme default, light theme complete, follows OS when set to `system` | P0 |
| FR-1.6 | Status bar: active agent, model, action count, tokens, screen resolution, connection state | P1 |

### 5.2 Chat

| ID | Requirement | Pri |
| --- | --- | --- |
| FR-2.1 | Streaming responses with interrupt (`Stop`) | P0 |
| FR-2.2 | Markdown, fenced code with highlight + copy, tables, math | P1 |
| FR-2.3 | Attach files (image, pdf, text, csv) to a message; images passed to vision models | P1 |
| FR-2.4 | Model selector per conversation, persisted per agent | P0 |
| FR-2.5 | `thinking` streamed into a separate collapsible block | P1 |
| FR-2.6 | Conversation list per workspace, rename/delete/search | P1 |
| FR-2.7 | Token estimate in composer; context-usage indicator | P2 |

### 5.3 Computer use — the Live loop

| ID | Requirement | Pri |
| --- | --- | --- |
| FR-3.1 | Capture the screen on each turn; send as PNG to the vision model | P0 |
| FR-3.2 | Parse one or more structured actions from the model reply, in order | P0 |
| FR-3.3 | Execute actions: cursor move, left/right click (down/up/hold), type text, keys (enter/backspace/escape/tab/arrows), modifier hold (shift/alt/ctrl/win), scroll, wait | P0 |
| FR-3.4 | DPI-aware coordinate mapping (physical ↔ logical) with multi-monitor offset support | P0 |
| FR-3.5 | Human-like pacing: randomised intra-action micro-delays, configurable pre-click delay 0–1000ms | P1 |
| FR-3.6 | **Action ring**: preview the target of the next action before it executes | P0 |
| FR-3.7 | **Takeover**: single key/button returns control to the human within one action frame | P0 |
| FR-3.8 | Pace control: 500/1000/2000ms or manual step-through | P1 |
| FR-3.9 | Per-action verification: post-action screenshot compared to pre-action screenshot; verdict `changed` / `unchanged` / `error` | P0 |
| FR-3.10 | Agent check-in: model can request a human reply; auto check-in every N non-response turns | P1 |
| FR-3.11 | Emergency stop (`Esc` twice, or toolbar) cancels the loop and releases all held keys/buttons | P0 |
| FR-3.12 | Never send input to our own window: guard against self-clicking the app surface | P0 |
| FR-3.13 | Session memory persisted; on context overflow, compact to a notes list and continue (GrokBot's algorithm) | P1 |
| FR-3.14 | Record-and-teach: capture a human session as a reusable recipe | P2 |

### 5.4 Tasks

| ID | Requirement | Pri |
| --- | --- | --- |
| FR-4.1 | Create a task with title, prompt, workspace, agent, permission mode | P0 |
| FR-4.2 | Queue with states: `queued → running → verifying → done / failed / cancelled / needs_input` | P0 |
| FR-4.3 | Concurrency limit (default 1 live computer-use task; chat tasks unlimited) | P0 |
| FR-4.4 | Pause / resume / cancel from list and detail | P0 |
| FR-4.5 | Detail drawer: full action timeline, screenshots, artifacts, verdict | P1 |
| FR-4.6 | Retry with previous context | P1 |
| FR-4.7 | Scheduled/recurring tasks (cron) | P2 |

### 5.5 Workspaces

| ID | Requirement | Pri |
| --- | --- | --- |
| FR-5.1 | Create a workspace bound to a directory; store permission scope, notes, agents | P0 |
| FR-5.2 | Switch active workspace; per-workspace conversation and task lists | P0 |
| FR-5.3 | Per-workspace `GROKDESK.md` memory file injected into prompts | P1 |
| FR-5.4 | File browser + shared artifact folder | P1 |
| FR-5.5 | Archive / delete with confirmation | P1 |

### 5.6 Connectors

| ID | Requirement | Pri |
| --- | --- | --- |
| FR-6.1 | Registry of connectors with `kind: native | cli | mcp` | P1 |
| FR-6.2 | Discover CLI-Anything skills from a configured path and expose as connectors | P1 |
| FR-6.3 | Connector health check on open; status dot in UI | P1 |
| FR-6.4 | Secret handling delegated to the vault; connector never sees the raw key in the transcript | P0 |
| FR-6.5 | User-defined MCP server add/edit/remove | P2 |

### 5.7 Settings & secrets

| ID | Requirement | Pri |
| --- | --- | --- |
| FR-7.1 | Add/edit/remove model providers (xAI, OpenAI, Anthropic, custom base URL) | P0 |
| FR-7.2 | API keys stored in the OS keychain (DPAPI on Windows), never in plaintext config | P0 |
| FR-7.3 | Write-only secret fields; show `last verified` timestamp only | P0 |
| FR-7.4 | Computer-use settings: pacing, max actions per turn, check-in interval, screenshot retention | P1 |
| FR-7.5 | Safety settings: permission mode default, blocked apps list, confirmation for destructive verbs | P0 |
| FR-7.6 | Data settings: export all data, delete all data, clear screenshots | P1 |
| FR-7.7 | Diagnostics: open log folder, copy environment report (secrets redacted) | P1 |

---

## 6. Permission & safety model

This is the most important subsystem in the product. It is specified before implementation, not after.

### 6.1 Modes

| Mode | Behaviour | Default |
| --- | --- | --- |
| **Watch** | Agent may capture the screen and propose actions. It may not execute them. Every action needs approval. | — |
| **Ask first** | Non-destructive actions run automatically; anything matching a destructive pattern requires a single-click approval. | **✓ default** |
| **Auto-approve safe** | All actions run automatically except those matching a hard-block pattern. | — |
| **Full control** | Everything runs. Danger border on the pane, danger pill in the chrome, persistent warning in the status bar. | — |

### 6.2 Hard blocks (not user-overridable in v1)

The loop refuses, regardless of mode, to send input to: our own window; the OS security dialogs;
password managers' autofill confirmation; and any action whose `text_input` contains a high-entropy
string that matches a stored secret. Typing a stored API key is blocked and logged as redacted.

### 6.3 Destructive pattern detection

A rule set evaluated against the action + the model's stated intent: delete/format/shutdown/uninstall
verbs, `rm -rf`, `format x:`, Explorer delete confirmation dialogs, and terminal windows where the
command contains `del`, `rmdir`, `Remove-Item`, `Format-Volume`. Matches force an approval step in
`Ask first`/`Auto-approve safe`.

### 6.4 Guarantees

- Held keys and mouse buttons are **always** released on stop, crash, or window close (a watchdog in
  the input host releases `Shift/Alt/Ctrl/Win` and any stuck button on process exit).
- The loop checks a `cancelled` flag between every action, never only per turn.
- Every executed action is appended to an append-only, tamper-evident log before execution.

---

## 7. Non-functional requirements

| ID | Requirement | Target |
| --- | --- | --- |
| NFR-1 | Cold start to interactive | < 3.0s |
| NFR-2 | Screen capture → preview render | < 150ms |
| NFR-3 | Input action dispatch latency (UI → OS) | < 25ms |
| NFR-4 | Idle memory | < 400MB |
| NFR-5 | Crash-free sessions | > 99% |
| NFR-6 | All data local by default; network only to configured model providers and connectors | enforced |
| NFR-7 | Secrets never written to disk in plaintext, never logged, redacted from every export | enforced |
| NFR-8 | Renderer sandboxed, `contextIsolation: true`, `nodeIntegration: false`, strict CSP, IPC sender validated | enforced |
| NFR-9 | Works offline for browsing existing data; degrades clearly when a model is unreachable | — |
| NFR-10 | Windows 10/11 x64 first-class; macOS arm64/x64 builds; Linux experimental | — |

---

## 8. Data model (v1)

```
workspace      id, name, path, color, permission_mode, notes, created_at, last_active_at
conversation   id, workspace_id, title, model, created_at, updated_at
message        id, conversation_id, role, content, thinking, model, tokens_in, tokens_out, created_at
task           id, workspace_id, title, prompt, agent, permission_mode, state, priority,
               started_at, ended_at, error, verdict, parent_task_id
run            id, task_id, attempt, state, tokens_in, tokens_out, cost_estimate
action         id, run_id, seq, at, kind, payload_json, result, verdict, screenshot_before,
               screenshot_after, duration_ms
artifact       id, run_id, path, kind, bytes, created_at
connector      id, kind, name, command, args, env_refs, status, last_checked_at
secret         id, name, kind, last_verified_at          (value lives in OS keychain only)
setting        key, value_json
event          id, at, level, kind, payload_json          (append-only diagnostic log)
```

Storage: SQLite (single file in `app.getPath('userData')`), WAL mode, forward-only migrations.
Screenshots stored as files under `screenshots/<yyyy-mm-dd>/`, pruned by retention policy (default 7
days), never inside the DB.

---

## 9. Success metrics

| Metric | Target |
| --- | --- |
| Task completion rate on a 10-task GUI benchmark | ≥ 7/10 |
| Median time to first successful run after install | < 5 min |
| Actions executed without a verification verdict | 0 |
| Session-crash induced stuck-input incidents | 0 |
| Users who can locate the takeover control without docs | 100% |

---

## 10. Open questions

1. Do we ship a bundled local model fallback for offline mode, or is "no model" acceptable in v1?
   → v1: acceptable, with a clear empty state.
2. Should `Full control` be hidden behind a typed acknowledgement, or merely bordered?
   → v1: border + pill + one confirmation on first enable, persisted.
3. Multi-monitor: capture all displays, or the display containing the cursor?
   → v1: display containing the window, with a picker in Live.
