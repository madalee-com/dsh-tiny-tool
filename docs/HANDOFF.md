# Handoff — dsh-tiny-tool (2026-12-13)

Repo: `/home/agotenshi/Saturn/dsh-tiny-tool` (package `dsh-tiny-tool`, current version **0.3.0**, pushed to `origin/master`).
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
