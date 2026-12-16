# Handoff — dsh-tiny-tool (2026-12-13)

Repo: `/home/agotenshi/Saturn/dsh-tiny-tool` (package `dsh-tiny-tool`, current version **0.4.6**, pushed to `origin/master`).
DSH host install: `/home/agotenshi/.npm-global/lib/node_modules/@deepseek-ai/dsh/`. Web GUI: `http://127.0.0.1:3080`.

## What this session built

1. **Operation envelope (v0.2.x)** — replaced the v0.1.15 trim-then-deny stub with a uniform `{ operation: run|help, parameters }` envelope. Design doc: `docs/superpowers/specs/2026-12-12-operation-envelope-design.md`; plan: `docs/superpowers/plans/2026-12-12-operation-envelope.md`.
2. **Envelope bug fixes (v0.2.1–0.2.3)** — implicit run when `operation` missing, help text in error messages, permissive output schema, harness unwrapping.
3. **Token savings (v0.2.2)** — blanked the envelope property descriptions.
4. **hideTools / hideToolsPatterns (v0.3.0)** — hide tools from context while keeping them registered/callable. Spec: `docs/superpowers/specs/2026-12-13-hide-tools-design.md`; plan: `docs/superpowers/plans/2026-12-13-hide-tools.md`. **Config-card UI redesign was explicitly out of scope** — the tiny-tools settings card is due for a redesign in a future session.

## Files and key functions

- `src/engine.ts` — the whole plugin: `TinyToolEngine.patchDefinitions` wraps `rawTools.definitions` (filter hidden → `envelope`); `envelope()` mutates the def in place (trimmed description, envelope params, wrapped `execute`, permissive output). The `execute` wrapper handles: explicit envelope, harness-unwrapped `{parameters: …}`, and bare params as implicit run. Help text built via `renderHelp(name, description, parameters)`; error paths append help.
- `src/envelope.ts` — `ENVELOVE_SCHEMA`, `parseEnvelopeArguments`, `renderHelp`, `extractFirstSentence`, `hasRequiredParameters`.
- `scripts/test-envelope.mjs`, `scripts/verify-envelope.mjs` — unit + behavioral tests (run via `npm run verify`).
- `docs/superpowers/` — design specs and plans for both features.

## Testing approach

- **Unit/behavioral**: `npm run build && npm run verify` (two plain-node scripts; no test framework).
- **Live**: scratch dsh profile with the plugin added; the user restarts the dsh host when needed (the agent cannot restart the host itself). Live verification of the v0.2.x envelope was done this session; **v0.3.0 hideTools is unit-tested only — live check pending**.
- Call-shape note: the harness may pass `{operation, parameters}` or bare params; both are handled.

## Open items for next session

- Live-verify `hideTools`/`hideToolsPatterns` in a scratch profile.
- Tiny-tools settings card redesign (out of scope last session).

## Addendum — 2026-12-15 (later same day)

- **MCP powercontext failure — root cause + fix.** powercontext-dsh registers a `tools/pre-execute` policy hook that inspects raw `exec.arguments` before dispatch (host-Scope routing, secret refusal, mutating-op approval). The tiny-tool envelope `{operation, parameters}` has no top-level `scope_id`, so every enveloped call was denied before the engine's `execute` unwrap ran. Fix: `TinyToolEngine.installPreExecuteUnwrap()` (src/engine.ts) rewrites run-envelope args to the inner parameters in a pre-execute listener; help/bare/exempt/hidden/basic/`use_` calls pass through. Tests: `scripts/test-pre-execute.mjs` (12 checks, in `npm run verify`). Assumption: cordis runs waterfall listeners in registration order and the bundle loads tiny-tool before powercontext.
- **Empty-`parameters` fix.** A `run` with `parameters: {}` on a tool that declares required params now throws `Missing "parameters"` plus the full schema help instead of passing `{}` through to the server. Live path: the pre-execute hook unwraps first, so the bare-branch required-params check fires; direct wrapper calls hit the envelope-branch check.
- Settings card redesign, live checks of powercontext call / `hideTools` / `hidePatterns` / empty-params error all still pending a host restart (agent cannot restart the host).

## Addendum — 2026-12-16 (powercontext saga resolved)

- **Live outcome**: user confirmed the settings UI redesign works and powercontext now behaves correctly after exemption.
- **Final resolution for policy-gated MCP tools**: powercontext is excluded via `exemptPatterns: [engram_.*, mcp__powercontext__.*]` in `~/.dsh/profiles/web/cordis.patch.yml` (backup `cordis.patch.yml.pre-exempt-*` alongside). Those tools project natively (real names/descriptions/params). Rationale: provider pre-execute guards and bridge schema validation want raw args, and the envelope hid required fields behind opaque `parameters` — zero benefit for policy-gated tools.
- **Engine changes this cycle** (commits `9e475c9`, `62d638a`, `307fc85`, `c22198a` — local, NOT pushed):
  - pre-execute unwrap listener registers with `{ prepend: true }` so it runs before every other policy hook.
  - empty-parameter `run` on a tool that declares inputs is denied pre-policy with `Missing "parameters"` + full help (`pristineSchemas` map) instead of a provider scope denial.
  - `help` envelope keeps inner params alongside the HELP_CALL marker so policy hooks still see required keys; the wrapper answers with the original help text.
  - debugging logs added mid-saga were removed in `c22198a`.
- **Deploy state**: released **0.4.9** (fix: help renders as text via the marker path instead of falling through to the tool renderer and reporting "failed: unknown error"; regression test `scripts/test-help-render.mjs`; pushed to `origin/master`); profile `web` installs `github:madalee-com/dsh-tiny-tool` (default branch) via pnpm; a dsh restart is needed to load the new engine.
- Tests: `npm run verify` (test-envelope, test-pre-execute, test-help-call, verify-envelope) all PASS; typecheck clean.
- Still open: live check of `hideTools`/`hidePatterns`; push commits when the user confirms.
