# Third-party notices

GrokDesk is MIT licensed. It contains concepts and, in the cases marked below, code derived from the
projects listed here. All attributions are provided in compliance with their licences.

---

## 1. GrokBot — MIT — code derived

**Source:** <https://github.com/pftq/GrokBot>
**Copyright (c) 2025 pftq**

**What GrokDesk takes:**

| GrokDesk | GrokBot origin | Nature |
| --- | --- | --- |
| `src/shared/actions.ts` | `API.cs` → `ParseResponse` | Wire format and extraction strategy reimplemented in TypeScript; the JSON field names (`mouse-x`, `left-click`, `text-input`, `request-response`, …) are preserved for model compatibility. |
| `native/GrokDesk.Input/Screen.cs` | `Live.cs` → `MakeScreenshot`, `GetDpiScale` | Screen capture and DPI scaling, ported to .NET with multi-monitor origins added. |
| `native/GrokDesk.Input/Input.cs` | `Live.cs` → `PerformAction`; `LiveControl.cs` → `LinearSmoothMove`, `mouse_event` | Mouse/keyboard primitives and pacing. `SendKeys` was replaced with `SendInput`/`KEYEVENTF_UNICODE` so non-Latin text and emoji type correctly. |
| `src/main/prompt.ts` | `API.cs` → `systemPrompt`, `instruction` | Prompt structure adapted for a supervised posture. |
| `src/main/run-engine.ts` | `Player.cs` → the main loop | Loop semantics reimplemented as an event-driven, cancellable state machine. |
| context compaction | `API.cs` → overflow handling | Algorithm retained: replay prior explanations as notes, then continue. |

MIT text:

```
MIT License

Copyright (c) 2025 pftq

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 2. Craft Anything — MIT / Apache-2.0 (dual) — design derived

**Source:** <https://github.com/storytold/craft-anything>
**Copyright (c) 2026 ArtCraft Team and the Craft Anything contributors**

**What GrokDesk takes:** the result model for verification — `passed`, `similarity`, `goodEnough`,
`claims[]`, `unknowns[]` — and the rule encoded in `good()` that a comparison which could not be
measured is never treated as a pass. This is implemented independently in `src/main/verify.ts`; no
Rust source is translated or vendored.

GrokDesk is distributed under the MIT option of that dual licence for this derived concept.

---

## 3. CLI-Anything — Apache-2.0 — design derived

**Source:** <https://github.com/HKUDS/CLI-Anything>
**Copyright CLI-Anything contributors**

**What GrokDesk takes:** the connector contract shape (a capability exposed as a small,
machine-readable CLI with JSON output, exit codes and a `SKILL.md`-style descriptor) which informs
the connector design in `spec.md` §5.6. No code is vendored in v1.

Licensed under the Apache License, Version 2.0 — <http://www.apache.org/licenses/LICENSE-2.0>

---

## 4. OpenBot — PolyForm Noncommercial 1.0.0 — study only, no code

**Source:** <https://github.com/nightly-labs/openbot>
**Copyright 2026 Synthetify Labs spółka z ograniczoną odpowiedzialnością**

OpenBot is **not** open source. Its licence permits noncommercial use and study, and forbids
commercial reuse without a separate licence (`licenses@openbot.run`).

**No OpenBot source code, styles, strings or assets are included in GrokDesk.** The project was read
for architectural concepts only — workspaces, durable task queues, typed IPC with a single channel
declaration, permission modes, and the separation of a killable database host process. Those concepts
are implemented independently here. Any resemblance between module *names* reflects the shared
problem domain, not copied expression.

If you intend to reuse OpenBot code, obtain a commercial licence from its authors.

---

## 5. Fonts

GrokDesk references **Inter** and **JetBrains Mono** by family name and falls back to system UI fonts.
No font binaries are bundled in this repository. If you bundle them, both are licensed under the
**SIL Open Font License 1.1**, which permits bundling and requires that the licence travel with the
font files and that reserved font names not be used for modified versions.

The proprietary `XVF` / `XVF Mono` typefaces seen in some desktop agent products are **not** used or
redistributed.

---

## 6. Runtime dependencies

GrokDesk's runtime dependency surface is deliberately small: Electron, React and React DOM, plus the
.NET runtime embedded by `dotnet publish` into `GrokDesk.Input.exe`. Transitive licence texts are
shipped by `electron-builder` inside the packaged app (`LICENSE.electron.txt`,
`LICENSES.chromium.html`) and by the .NET SDK alongside the published host.

Model calls go to the provider you configure (xAI, OpenAI, OpenRouter, or any OpenAI-compatible
endpoint). Your data is subject to that provider's terms. GrokDesk itself sends nothing anywhere
else — there is no telemetry in v1.
