# GrokDesk — Build v1

> **Execution order.** Each step has a hard acceptance criterion. Do not start step *n+1* until step
> *n* passes. Commands are Windows `pwsh` from the repo root.

---

## Step 0 — Prerequisites

```pwsh
node -v          # >= 20.19
npm -v
dotnet --version # >= 8 (we build net10.0 with SDK 10)
```

**Accept:** all three print a version. `dotnet build` works offline for a trivial project.

---

## Step 1 — Scaffold and install

```pwsh
npm install
```

Creates `node_modules` with Electron, Vite, React, electron-vite.

**Accept:** `node_modules/electron/dist/electron.exe` exists and `npx electron --version` prints a
version.

---

## Step 2 — Shared contract and domain types

Files: `src/shared/types.ts`, `src/shared/contract.ts`, `src/shared/actions.ts`.

**Accept:**
- `parseActions()` turns a GrokBot-style reply with **two** JSON blocks plus trailing prose into 2
  normalised actions and the prose.
- Malformed JSON inside one block does not throw.
- `tsc -p tsconfig.node.json --noEmit` passes.

---

## Step 3 — The input host (independent, testable alone)

Files: `native/GrokDesk.Input/*.csproj`, `Program.cs`, `Screen.cs`, `Input.cs`, `Watchdog.cs`.

```pwsh
npm run build:input
```

**Accept:**
- `echo '{"id":1,"cmd":"screen.info"}' | dotnet run --project native/GrokDesk.Input` returns JSON with
  width, height, scale and monitor count.
- `screen.capture` returns a readable PNG path and its byte size > 100kB.
- `input.move` then `input.click` move and click the real cursor.
- Sending `input.mods {win:true}` then killing the process leaves **no** stuck modifier.
- Unknown command returns `{ok:false,error:{code:"E_UNKNOWN"}}` and does not exit.

**This is the riskiest step. It must be verified before anything depends on it.**

---

## Step 4 — Main process skeleton

Files: `src/main/index.ts`, `window.ts`, `ipc.ts`, `store.ts`, `vault.ts`, `src/preload/index.ts`.

**Accept:**
- `npm run dev` opens a frameless 1200×820 window showing the shell.
- `window.grokdesk.getSnapshot()` resolves with settings + empty collections.
- A renderer call with a made-up channel name is rejected by `tsc`.
- DevTools shows no CSP violation and no `nodeIntegration` leak (`window.require === undefined`).

---

## Step 5 — Design system

Files: `src/renderer/styles/tokens.css`, `base.css`, `src/renderer/src/components/*`.

**Accept:**
- Every token in `design.md` §5 exists as a CSS custom property.
- Toggling `data-theme="light"` recolours the app without a reload.
- Keyboard focus ring is visible on every control (tab through the shell).
- No hard-coded hex outside `tokens.css` (grep the diff).

---

## Step 6 — Shell and navigation

Files: `App.tsx`, `components/Rail.tsx`, `Titlebar.tsx`, `StatusBar.tsx`, `CommandPalette.tsx`.

**Accept:**
- Five rail destinations route correctly; `⌘/Ctrl+1..5` switch them.
- `⌘/Ctrl+K` opens the palette, fuzzy-filters, `Enter` navigates, `Esc` closes.
- Titlebar drags the window; buttons inside it do not.

---

## Step 7 — Chat

Files: `src/main/model.ts`, `views/Home.tsx`, `components/Composer.tsx`, `MessageList.tsx`.

**Accept:**
- With a valid xAI or OpenAI key in Settings, a message streams token-by-token.
- `Stop` aborts within 200ms and keeps the partial text.
- Without a key, the composer shows a clear "add a key" state, not a crash.
- The key is written to the vault and the file on disk contains no plaintext key (grep it).

---

## Step 8 — Computer use: capture and preview

Files: `src/main/capture.ts`, `src/main/input-host.ts`, `views/Live.tsx`.

**Accept:**
- Live pane shows a real screenshot of the desktop within 500ms of opening.
- Resolution/scale label matches the OS display settings.
- Killing the input host shows a recoverable error and respawns on next capture.

---

## Step 9 — The agent loop

Files: `src/main/run-engine.ts`, `prompt.ts`, `verify.ts`.

**Accept:**
- Given "open Notepad and type hello", the run executes ≥ 3 actions and stops.
- Each action row shows a verification verdict (`pass` / `fail` / `unknown`), never a bare "done".
- `Esc` (takeover) stops the loop within one action.
- Cancelling mid-run releases held modifiers (verify with a key-state probe).
- Context overflow triggers compaction rather than an error.

---

## Step 10 — Tasks and workspaces

Files: `src/main/store.ts` extensions, `views/Tasks.tsx`, `views/Workspaces.tsx`.

**Accept:**
- Queueing 3 tasks runs them one at a time (computer-use concurrency 1) and all appear in history.
- Pause/cancel work from both the list and the detail drawer.
- Workspace switch scopes the conversation and task lists.

---

## Step 11 — Settings and safety

Files: `views/Settings.tsx`.

**Accept:**
- Provider + key add/edit/verify round-trips.
- Permission mode persists and is reflected in the Live pane's border and pill.
- Destructive-pattern gate blocks a simulated `delete` intent in `Ask first` and requires approval.
- "Export diagnostics" produces a bundle with all secrets redacted.

---

## Step 12 — Package

```pwsh
npm run package:dir   # unpacked, fast
npm run package       # NSIS installer
```

**Accept:**
- `dist/win-unpacked/GrokDesk.exe` launches with the input host bundled.
- Installer installs, launches, and shuts down cleanly.
- No `node_modules` path is required at runtime.

---

## Step 13 — Publish

```pwsh
git init; git add -A; git commit -m "feat: GrokDesk v0.1.0"
gh repo create Army161/grokdesk --public --source=. --push
gh release create v0.1.0 dist/*.exe --title "GrokDesk v0.1.0" --notes-file CHANGELOG.md
```

**Accept:** repo is public, README renders, release asset downloads and runs.

---

## Risk register for this build

| Risk | Step | Mitigation |
| --- | --- | --- |
| .NET `System.Drawing` P/Invoke or screen capture fails | 3 | Fall back to `Graphics.CopyFromScreen`; test on the real machine before writing dependent code |
| Electron download blocked by network/proxy | 1 | Retry with `ELECTRON_MIRROR`; fall back to `npm i electron --build-from-source=false` |
| Model returns action JSON in an unexpected shape | 9 | Tolerant parser + repair turn; log the raw reply to `logs/main.log` |
| DPI scaling mismatch on 125%/150% displays | 8 | Host reports scale; verifier asserts the cursor lands within 4px of target |
| `safeStorage` unavailable in dev on Windows | 7 | Detect `isEncryptionAvailable()`; if false, refuse to save and explain (never write plaintext) |

---

## Status board

| Step | State |
| --- | --- |
| 0 Prerequisites | ✅ Node 24.22.3, npm 11.13.0, .NET SDK 10.0.301 |
| 1 Scaffold | ✅ |
| 2 Contract | ✅ |
| 3 Input host | ✅ |
| 4 Main skeleton | ✅ |
| 5 Design system | ✅ |
| 6 Shell | ✅ |
| 7 Chat | ✅ |
| 8 Capture/preview | ✅ |
| 9 Agent loop | ✅ |
| 10 Tasks/workspaces | ✅ |
| 11 Settings/safety | ✅ |
| 12 Package | ✅ |
| 13 Publish | ✅ |
