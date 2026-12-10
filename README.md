# GrokDesk

**Your desktop, with an agent that actually uses it.**

GrokDesk is a local-first desktop application where an AI agent can see your screen, drive your
mouse and keyboard, and finish real tasks — with every action shown before it fires, a verification
verdict after it lands, and a single key that takes control back.

It is a ground-up merge of two ideas that were each half of a product:

- **the hands** — [`pftq/GrokBot`](https://github.com/pftq/GrokBot)'s supervised computer-use loop
  (screenshot → structured action → execute → repeat), ported to TypeScript and hardened;
- **the cockpit** — the workspace, task-queue and permission model that makes autonomous agents
  manageable.

![Home](shots/ui-home.png)

| Live | Tasks |
| --- | --- |
| ![Live](shots/ui-live.png) | ![Tasks](shots/ui-tasks.png) |

---

## Why it exists

Chat assistants can reason about your screen but cannot click it. Autonomous desktop agents can
click it but run in a terminal with no visibility — one bad misclick and your files are gone.

GrokDesk is built around **supervised autonomy**: the agent drives, you ride shotgun.

- **The screen is the stage.** Live capture is a primary surface, not a log thumbnail.
- **Nothing happens off-camera.** Each action is rendered, with its target, before execution.
- **Unmeasured is never "done".** Every action gets a `pass` / `fail` / `unknown` verdict from a
  before/after screen comparison. If a frame is missing, the verdict is `unknown`, never `pass`.
- **Takeover is one key.** `Esc` stops the loop and releases every held key and mouse button.

---

## Quick start

```pwsh
git clone https://github.com/Army161/grokdesk.git
cd grokdesk
npm install
npm run build:input      # publishes the .NET input host (single file)
npm run dev
```

Then open **Settings → Models & keys**, paste an xAI or OpenAI key, press **Save** (it goes to the
OS vault, never to a config file) and **Verify**.

Requirements: Node ≥ 20.19, .NET SDK ≥ 8 (built with SDK 10), Windows 10/11 x64.

### Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Electron + Vite with HMR |
| `npm run build` | Bundle main, preload and renderer |
| `npm run typecheck` | Type-check node and web projects |
| `npm run build:input` | Publish the single-file .NET input host |
| `npm run package` | Build the NSIS installer |
| `npm run package:dir` | Build an unpacked app in `dist/win-unpacked` |

---

## How it works

```
Electron main ── IPC ──▶ React renderer
      │
      ├── RunEngine ── screenshot ──▶ model ── action JSON ──▶ verify
      │                     │
      │                     └── OpenAI-compatible / xAI endpoint
      │
      └── InputHost (child process, JSON-lines over stdio)
                 └── Win32: capture, SetCursorPos, SendInput, mouse_event
```

The agent loop:

1. capture the screen;
2. send the PNG plus the goal to a vision model;
3. parse one or more action blocks (GrokBot's wire format, parsed tolerantly);
4. gate each action on the permission mode;
5. emit the action to the UI (this is the moment you can stop it);
6. execute it through the input host;
7. re-capture, compare, and record a verdict;
8. repeat.

Context overflow compacts history to a list of the agent's own explanations and continues — the same
approach GrokBot used.

Full detail: [`arch.md`](arch.md) · design: [`design.md`](design.md) · scope: [`spec.md`](spec.md) ·
plan: [`plan.md`](plan.md) · build order: [`buildv1.md`](buildv1.md).

---

## Safety model

| Mode | Behaviour |
| --- | --- |
| Watch | Proposes actions; never executes them |
| **Ask first** (default) | Safe actions run; destructive ones need your approval |
| Auto-approve safe | Everything except destructive patterns |
| Full control | Everything; the Live pane is marked in red |

Guarantees:

- Held keys and buttons are released on stop, crash, or app exit — the input host installs an exit
  handler that calls `release_all`.
- The loop checks a cancellation flag between every action, not once per turn.
- API keys live in the OS vault (DPAPI on Windows). The renderer can set a key and read
  `present / lastVerifiedAt`, never the value.
- Diagnostics exports are redacted of known key formats before they touch disk.

---

## Known limitation: unsigned builds and Smart App Control

Windows 11 ships **Smart App Control**, and some managed machines add a WDAC policy that requires
signed DLLs. On such a machine an unsigned Electron build is terminated at startup, because
`electron.exe`, `libEGL.dll` and `ffmpeg.dll` carry no signature.

If GrokDesk exits immediately with no window and no error:

1. Check **Windows Security → App & browser control → Smart App Control**.
2. Either run on a machine without Smart App Control in enforcement, or code-sign the build
   (`electron-builder` supports `win.certificateFile` / Azure Trusted Signing).

The `GrokDesk.Input.exe` host is published as a **single file** precisely so it does not need to load
an unsigned managed DLL — that is why computer use works even where Electron is blocked.

Two more operational notes:

- If you launch GrokDesk from a parent process that sets `ELECTRON_RUN_AS_NODE=1`, Electron starts as
  plain Node and crashes on `app.isPackaged`. Unset the variable before `npm run dev`.
- The renderer alone runs in a browser for design review: `npx vite --config vite.preview.config.ts --port 5199`.

---

## Project layout

```
src/shared/      IPC contract, domain types, action schema + tolerant parser
src/main/        window, IPC, repositories, vault, model client, input host supervisor,
                 run engine, verification
src/preload/     contextBridge surface
src/renderer/    React 18 + Vite UI, design tokens, five views
native/          GrokDesk.Input — .NET 10 single-file Win32 capture + input host
```

---

## Licence and attribution

GrokDesk is **MIT** licensed (see [`LICENSE`](LICENSE)).

It contains work derived from:

- **GrokBot** © 2025 pftq — MIT. The computer-use loop, action schema, DPI handling, pacing and
  context-compaction strategy. <https://github.com/pftq/GrokBot>
- **Craft Anything** © 2026 ArtCraft Team — MIT / Apache-2.0. The verification model
  (`passed` / `similarity` / `claims` / `unknowns`) and the "unmeasured is never good" rule.
  <https://github.com/storytold/craft-anything>
- **OpenBot** (`nightly-labs/openbot`) — PolyForm Noncommercial 1.0.0. **No code is included.**
  Studied for architecture concepts only: workspaces, task queues, typed IPC, permission modes.
- **CLI-Anything** © CLI-Anything contributors — Apache-2.0. Informed the connector contract design.
  <https://github.com/HKUDS/CLI-Anything>

See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) for full texts and the reasoning.

The visual language was informed by studying the shipped design tokens of a Cursor-class desktop
agent. GrokDesk ships its own palette, its own icon set, and **no proprietary fonts or assets** —
Inter and JetBrains Mono replace them, both under the SIL Open Font License.

"Grok Bot" and related marks belong to their owners. GrokDesk is an independent project.
