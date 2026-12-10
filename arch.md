# GrokDesk — Architecture

> **Version:** 1.0 · Derived from a full read of `pftq/GrokBot` (MIT), `nightly-labs/openbot` (PolyForm NC — ideas only), `storytold/craft-anything` (MIT/Apache-2.0), and `Army161/CLI-Anything` (Apache-2.0).

---

## 1. System overview

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Electron main process (Node 20+, TypeScript)                                 │
│                                                                              │
│  ┌────────────┐  ┌──────────────┐  ┌───────────────┐  ┌──────────────────┐   │
│  │ Window &   │  │ IPC router   │  │ Agent loop    │  │ Repositories     │   │
│  │ app life   │  │ (typed, 1    │  │ (RunEngine)   │  │ (JSON doc store) │   │
│  │            │  │  declaration)│  │               │  │                  │   │
│  └────────────┘  └──────┬───────┘  └───────┬───────┘  └──────────────────┘   │
│                          │                  │                                │
│  ┌────────────┐  ┌───────┴───────┐  ┌───────┴────────┐  ┌────────────────┐   │
│  │ Vault      │  │ Model client  │  │ InputHost      │  │ Verifier       │   │
│  │ (DPAPI)    │  │ (fetch, SSE)  │  │ (child proc)   │  │ (pixel diff)   │   │
│  └────────────┘  └───────────────┘  └───────┬────────┘  └────────────────┘   │
└──────────────────────────────────────────────┼───────────────────────────────┘
                        typed preload bridge   │ JSON-lines over stdio
┌───────────────────────────────┐              │
│ Renderer (React 18 + Vite)    │   ┌──────────▼──────────────────────────────┐
│  rail · panes · views         │   │ GrokDesk.Input.exe  (.NET 10)           │
│  subscribes to run events     │   │  capture · move · click · type · key    │
└───────────────────────────────┘   │  scroll · window · watchdog             │
                                    └─────────────────┬───────────────────────┘
                                                      │ Win32 (user32/gdi32)
                                                      ▼
                                              the real desktop
```

**The single most important boundary:** OS input never happens in the renderer, and never through a
Node native addon. It happens in one long-lived .NET child process that the main process supervises.
That process is the only code with `unsafe`-equivalent permission to drive the OS, it is killable, and
it releases every held key and button when it dies.

---

## 2. Process model

| Process | Language | Responsibility | Lifetime |
| --- | --- | --- | --- |
| **Electron main** | TypeScript | window, IPC, repositories, run engine, model HTTP, verification | app |
| **Renderer** | React 18 | presentation + local UI state; zero direct Node access | app |
| **Input host** | C# / .NET 10 | screen capture + Win32 input, JSON-lines command loop | spawned on first computer-use, killed after 60s idle |
| **Model provider** | remote HTTPS | vision reasoning | per request |

Context isolation is on, `nodeIntegration` off, and every IPC handler validates the sender frame
before decoding the payload.

---

## 3. Module map

```
src/
  shared/
    contract.ts        IPC channel declarations (single source of truth)
    types.ts           domain types shared by main + renderer
    actions.ts         action schema + tolerant parser (GrokBot port)
  main/
    index.ts           app bootstrap, window, lifecycle
    ipc.ts             handler registration; sender validation
    store.ts           atomic JSON repositories (workspaces, tasks, runs, settings)
    vault.ts           safeStorage secret vault
    model.ts           OpenAI-compatible / xAI / Anthropic adapter with streaming
    input-host.ts      child-process supervisor + typed request/response
    capture.ts         screenshot orchestration, DPI mapping
    run-engine.ts      the agent loop (§6)
    verify.ts          screenshot comparison + CheckResult
    prompt.ts          system + instruction prompts (GrokBot lineage)
  preload/
    index.ts           contextBridge surface
    index.d.ts         the typed window.grokdesk
  renderer/
    index.html
    src/
      main.tsx
      App.tsx
      styles/tokens.css, base.css
      components/*     primitives (Button, Pill, Pane, Kbd, ...)
      views/Home.tsx, Live.tsx, Tasks.tsx, Workspaces.tsx, Settings.tsx
      state/useRuns.ts
native/
  GrokDesk.Input/      .NET console project
    Program.cs, Screen.cs, Input.cs, Protocol.cs, Watchdog.cs
```

---

## 4. The merge, expressed as code lineage

| GrokDesk module | Ported from | What changed |
| --- | --- | --- |
| `native/GrokDesk.Input/Screen.cs` | GrokBot `Live.cs` (`MakeScreenshot`, `GetDpiScale`) | returns scale + virtual-desktop origin, not just a bitmap; multi-monitor |
| `native/GrokDesk.Input/Input.cs` | GrokBot `Live.cs` (`PerformAction`), `LiveControl.cs` (`LinearSmoothMove`, `mouse_event`) | adds `SendInput` for Unicode text (GrokBot used `SendKeys`, which drops non-ASCII); adds scroll and window focus; explicit release-all |
| `shared/actions.ts` | GrokBot `API.cs` (`ParseResponse`) | schema is key-order independent and validated field-by-field; multiple blocks per reply preserved; text before/after captured as `explanation` |
| `main/prompt.ts` | GrokBot `API.cs` (`systemPrompt`, `instruction`) | rewritten for a "supervised" posture; requests a short plan before acting; keeps the check-in contract |
| `main/run-engine.ts` | GrokBot `Player.cs` (the `while(true)` loop) | event-driven, cancellable between every action, emits UI events, persists each action |
| memory compaction | GrokBot `API.cs` (context-overflow note replay) | same algorithm: replay only past explanations, then continue |
| `main/verify.ts` | Craft Anything `CheckResult` / `good()` | adapted: an unmeasured comparison is never `passed` |
| `main/ipc.ts` | OpenBot's typed-IPC architecture (*idea*) | independent implementation: one channel table, `tsc`-checked preload surface |
| tasks/workspaces | OpenBot's cockpit concepts (*idea*) | minimal durable model, own schema |

---

## 5. Action schema

GrokBot's wire format is preserved for fidelity, because models already produce it well:

```jsonc
{
  "mouse-x": 812, "mouse-y": 431,
  "shift-down": false, "alt-down": false, "control-down": false,
  "left-click": true, "right-click": false, "hold-click": false,
  "text-input": "", "enter-key": false, "backspace-key": false,
  "escape-key": false, "request-response": false
}
```

**Normalised internal action** (`shared/actions.ts`) adds three verbs the original lacked, all
optional so the GrokBot schema still parses:

```ts
type Action = {
  move?: { x: number; y: number }
  click?: { button: 'left' | 'right' | 'middle'; hold?: boolean }
  type?: { text: string }
  key?: Array<'enter' | 'tab' | 'escape' | 'backspace' | 'up' | 'down' | 'left' | 'right'>
  mods?: Array<'shift' | 'alt' | 'control' | 'win'>
  scroll?: { dx: number; dy: number }
  wait?: { ms: number }
  requestResponse?: boolean
}
```

Parsing rules: scan for balanced `{...}` spans containing `"mouse-x"`, parse each leniently, skip
invalid spans without failing the whole reply, cap at 12 actions per turn, and treat any leftover text
as the model's explanation to the user. Invalid JSON never crashes the run — it produces a `repair`
notice and one retry.

---

## 6. The run loop

```
            ┌──────────────────────────────────────────────────────────┐
            │                                                          │
  start ──► capture ──► build prompt (system + history + PNG) ──► model │
            ▲                                                          │
            │                                                          ▼
            │                                                    parse actions
            │                                                          │
            │                                    ┌─────────────────────┴──────┐
            │                                    ▼                            ▼
            │                            for each action:                  no actions
            │                            ┌───────────────┐                    │
            │                            │ guard (mode)  │  blocked ──► needs_input
            │                            │ ring preview  │
            │                            │ execute       │
            │                            │ re-capture    │
            │                            │ verify        │
            │                            └───────┬───────┘
            │                                    │
            └────────── next turn ◄────── cancelled? ──► stop ──► release all input
```

**Cancellation** is checked between every action and every await. `RunEngine.stop()` sets a flag,
asks the input host to release all held state, and aborts the in-flight fetch.

**Check-in**: if an action carries `request-response`, or `turnsSinceHuman >= maxNonResponse`
(default 12), the run transitions to `needs_input` and emits an event; the UI surfaces the question
and the run resumes when the user replies. This is GrokBot's `consecutiveNonResponses` behaviour,
preserved.

---

## 7. Input host protocol

Newline-delimited JSON over stdin/stdout. One request, one response, correlated by `id`.

```jsonc
// → request
{ "id": 7, "cmd": "input.click", "args": { "button": "left", "x": 812, "y": 431 } }

// ← response
{ "id": 7, "ok": true, "result": { "moved": true, "clicked": "left" }, "elapsedMs": 18 }

// ← on failure
{ "id": 7, "ok": false, "error": { "code": "E_SCREEN", "message": "capture failed" } }
```

Commands: `ping`, `screen.info`, `screen.capture`, `input.move`, `input.click`, `input.type`,
`input.key`, `input.mods`, `input.scroll`, `input.release_all`, `window.focus`, `window.active`.

Guarantees:
- Every command has a 5s timeout in the supervisor; a timeout kills and respawns the host.
- The host installs a `ProcessExit` / `Ctrl+C` handler and calls `release_all()` — a stuck Shift key
  is a worse bug than a crashed app.
- Text is sent with `SendInput` + `KEYEVENTF_UNICODE`, so emoji and non-Latin scripts work.
- Coordinates are **physical pixels of the captured frame**. The host converts to logical using the
  monitor's scale factor and the virtual-desktop origin it reported at capture time.

---

## 8. Verification model

Adapted directly from Craft Anything's `CheckResult`, which encodes the single most useful rule in
agent tooling: **an unmeasured comparison is never a pass.**

```ts
type Verdict = {
  passed: boolean                    // changed OR explicitly unchanged-with-reason
  similarity?: number                // 0..1, only when both frames exist
  goodEnough: number                 // threshold, default 0.02 (2% pixel delta)
  claims: Array<{ name: string; passed: boolean; detail: string }>
  unknowns: string[]                 // non-empty ⇒ cannot be 'passed'
  note: string
}
```

Per action the engine compares the frame before and after:

1. Downscale both to 256×144 greyscale.
2. Mean absolute difference → `delta`.
3. `passed = delta >= goodEnough` for actions that should change the screen.
4. For `wait`/`move`-only actions, `unchanged` is the expected outcome and `passed` means "no error".
5. If either frame is missing → `unknowns: ["frame unavailable"]`, and `passed` stays `false`.

The timeline renders `pass/fail/unknown` per row, never a bare "done".

---

## 9. Storage

`userData/grokdesk/`:

```
settings.json            non-secret settings
secrets.json             safeStorage-encrypted blobs only
workspaces.json          workspace records
tasks.json               task queue
runs/<runId>.json        run record + action timeline
screenshots/<yyyymmdd>/  PNGs (pruned, default 7 days)
logs/main.log            redacted diagnostics
```

All writes are atomic (write to `.tmp`, `fsync`, rename) and serialized through a per-file mutex.
The logical schema is `spec.md` §8; the physical store is a document store behind repository
interfaces so a SQLite adapter can replace it without touching callers.

---

## 10. IPC contract

One declaration file, `src/shared/contract.ts`:

```ts
export const channels = {
  'app:info':        { kind: 'request', in: null,               out: 'AppInfo' },
  'store:snapshot':  { kind: 'request', in: null,               out: 'Snapshot' },
  'run:start':       { kind: 'request', in: 'StartRunInput',    out: 'RunSummary' },
  'run:stop':        { kind: 'request', in: { runId: 'string' },out: 'void' },
  'run:event':       { kind: 'event',   out: 'RunEvent' },
  'secret:set':      { kind: 'request', in: 'SecretInput',      out: 'void' },
  'input:capture':   { kind: 'request', in: null,               out: 'CaptureResult' }
} as const
```

The preload builds `window.grokdesk` from this table; the main process registers handlers from the
same table; a type test fails the build if a channel exists in one place and not the other. Every
handler runs `assertSender(event)` first.

---

## 11. Secrets

- `safeStorage.encryptString` (DPAPI on Windows, Keychain on macOS) → base64 in `secrets.json`.
- The renderer may write a secret and may read only `{ name, present: boolean, lastVerifiedAt }`.
- A secret value is never returned over IPC, never logged, and is redacted from the diagnostics
  bundle by matching known formats (`xai-…`, `sk-…`, `Bearer …`).
- The model client resolves the key inside the main process at request time.

---

## 12. Security boundaries

| Boundary | Control |
| --- | --- |
| Renderer → main | contextIsolation, no nodeIntegration, sender validation, typed decode |
| Main → OS input | single supervised child, allow-listed command set, 5s timeout, watchdog release |
| App → disk | atomic writes, no path from user input without `path.resolve` containment check |
| Model → dangerous action | permission mode gate + destructive-pattern regex + hard blocks |
| App → network | only the configured provider base URL; no telemetry in v1 |

---

## 13. Failure modes

| Failure | Detection | Recovery |
| --- | --- | --- |
| Input host crashes | child `exit` event | respawn once; surface `input unavailable`; release state |
| Input host hangs | 5s command timeout | kill, respawn, mark action `failed` |
| Model returns junk | parser yields 0 actions | one repair turn, then `failed` with the raw reply |
| Screen capture black | frame variance < 0.5 | retry once, then warn `screen looks blank` |
| Context overflow | token estimate > limit | compact history to explanations (GrokBot algorithm) |
| App killed mid-action | process exit | host watchdog releases all keys/buttons |
| Provider 401 | HTTP status | stop run, open Settings with the key field focused |

---

## 14. Performance budgets

| Path | Budget | How |
| --- | --- | --- |
| capture → preview | 150ms | host writes PNG once, main reads file rather than piping base64 when > 1MB |
| action dispatch | 25ms | persistent host process, no spawn per action |
| IPC round trip | 5ms | structured clone only, no JSON strings |
| run event → UI paint | 16ms | events batched per animation frame |

---

## 15. Attribution

GrokDesk contains code derived from **GrokBot** (© 2025 pftq, MIT) — the computer-use loop, action
schema, DPI handling and pacing. Craft Anything's verification model (© 2026 ArtCraft Team,
MIT/Apache-2.0) informed `verify.ts`. No OpenBot source is included; its license (PolyForm
Noncommercial 1.0.0) permits study only. Full texts in `THIRD_PARTY_NOTICES.md`.
