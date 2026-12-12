# Operation Envelope Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace dsh-tiny-tool's empty-parameter trim stub with a uniform `operation`/`parameters` envelope so every non-exempt tool is callable (`run`) and self-describing (`help`) in one call shape.

**Architecture:** Keep the engine's catalog capture and `tools/change` tracking. Replace the `definitions()`-projection trim with registry-level wrapper substitution: each non-exempt tool's entry is replaced by a delegating wrapper (same name, trimmed description, envelope parameters, `run`/`help` dispatch into the original `execute`). The v0.1.15 reveal-on-call hook and `revealed` set are removed. Exempt tools (`exemptTools`, `exemptPrefixes`, `keepTheBasics`) are never wrapped and keep full schemas.

**Tech Stack:** TypeScript (~ES2022, ESM), `@deepseek-ai/cordis` plugin API, `@deepseek-ai/dsh-tools` (`defineTool`, `ToolsService`), `@deepseek-ai/schemastery` (`z`). Build: `pnpm build` (tsc → `lib/`). Tests: plain node scripts with PASS/RESULT lines (repo convention, e.g. `scripts/verify-fix.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-12-operation-envelope-design.md`

## Global Constraints

- DSH 0.2.0-alpha.1, cordis 4.0.0-rc.0, Node 24; plugin runs inside the host process. No new dependencies.
- Envelope field names are exactly `operation` (enum `["run","help"]`, required) and `parameters` (type `object`); runtime also accepts a JSON string for `parameters`.
- Trimmed description behavior is unchanged from v0.1.15 (first sentence).
- Exemption config (`exemptTools`, `exemptPrefixes`, `keepTheBasics`) behaves exactly as today; exempt tools are never wrapped.
- No DSH core changes. No commits unless asked; no push/publish.

## Review Focus

Failure modes the spec implies that no single task's tests fully exercise:

1. **Exempt tools must appear completely untouched** — a wrapper leaking onto `exemptTools`/basics would silently re-shape core tools. Pinned by Task 3 test "exempt + basics keep full schema".
2. **`operation: "help"` must return the ORIGINAL full description and parameter schema** — returning the trimmed description would defeat discovery. Pinned by Task 3 test "help output contains full description + schema".
3. **`operation: "run"` must pass `parameters` through as the original arguments, unchanged** — silent mutation breaks every proxied tool. Pinned by Task 2 delegation test "base execute receives exactly the parsed parameters".
4. **Malformed input must fail with a message that points at `help`** — a bare crash leaves the model guessing. Pinned by Task 2 rejection tests (exact messages).
5. **A late-registered tool must get wrapped** — static-snapshot-only wrapping leaves new tools as full-schema outliers (v0.1.15 limitation). Pinned by Task 3 test "tool registered after mount is wrapped".

---

### Task 1: Verify wrapper shadowing mechanics (spike)

The design assumes a same-name registration from the plugin layer shadows the original global for all scopes (`ToolsService.register`: "duplicates within one layer fail"; scoped tools shadow globals). Verify before committing to it.

**Files:**
- Create: `scripts/probe-registration.mjs`

**Interfaces:**
- Consumes: nothing (spike).
- Produces: a recorded decision — **Variant B** (wrapper registration) or **Variant A** (inline `tools/execute` interception) — used by Task 3.

- [ ] **Step 1: Write the probe**

Create `scripts/probe-registration.mjs` modeled on `scripts/test-preexecute.mjs`: build a `Context`, register a `defineTool` tool `probe_tool` with a marker `execute`, mount a second registration of the same name with a different marker, then check what `tools.definitions()` / `tools.executable()` resolve and which `execute` runs. Also probe visibility across a child fiber context (`ctx.extend({ fiber: 'x' })`) since production mounts plugins on a fiber while agents view through their own scope chain.

- [ ] **Step 2: Run it**

Run: `node scripts/probe-registration.mjs`
Expected: printed resolution + marker results, no throw.

- [ ] **Step 3: Record the decision and commit**

Decision rule: if the same-name wrapper resolves for the viewing scope(s) the probe covers → **Variant B**. If not → **Variant A**. Append the outcome (one line) to the commit message.

```bash
git add scripts/probe-registration.mjs
git commit -m "chore: probe dsh tool registration layering for envelope shadowing (variant: B)"
```

---

### Task 2: Envelope module (pure functions, TDD)

**Files:**
- Create: `src/envelope.ts`
- Create: `scripts/test-envelope.mjs`

**Interfaces:**
- Consumes: `ToolDefinition` from `@deepseek-ai/dsh-tools`.
- Produces (exact names Task 3 relies on):
  - `export const ENVELOPE_SCHEMA: Record<string, unknown>` — the schema object below.
  - `export function renderHelp(name: string, description: string, parameters: unknown): string`
  - `export function parseEnvelope(args: unknown): { operation: 'run' | 'help'; parameters: Record<string, unknown> }` — throws `Error` with the exact messages below.
  - `export function wrapTool(def: ToolDefinition): ToolDefinition`
  - `export function extractFirstSentence(description: string): string` — moved here from `engine.ts` (same regex/behavior).

**ENVELOPE_SCHEMA (exact):**

```ts
{
  type: 'object',
  properties: {
    operation: {
      type: 'string',
      enum: ['run', 'help'],
      description: 'run: invoke the tool with the JSON arguments in "parameters". help: show this tool\'s full description and parameter list.',
    },
    parameters: {
      description: 'JSON arguments for the tool. Call with operation "help" first to see the parameter list.',
    },
  },
  required: ['operation'],
}
```

(`parameters` carries no `type` so the schema accepts both an object and a JSON string; runtime normalizes.)

**renderHelp template (exact):**

```
${name}
${description}

Parameters:
${JSON.stringify(parameters, null, 2)}

Run with: {"operation": "run", "parameters": { ...matching the schema above... }}
```

**Exact error messages (parseEnvelope):**

- unknown/missing operation: `Invalid operation "${String(operation)}". Valid operations: run, help.`
- `run` with missing `parameters` (base has required params — caller's decision; parseEnvelope itself returns `{}` for missing): no error here; the missing-params deny is composed in `wrapTool`'s execute using `def.parameters?.required`. Message: `Missing "parameters". Call with operation "help" to see the parameter list.`
- unparseable JSON string: `Could not parse "parameters" as JSON: ${message}. Call with operation "help" to see the parameter list.`
- parsed non-object: `"parameters" must be a JSON object. Call with operation "help" to see the parameter list.`

**wrapTool behavior:**

- `name`: unchanged. `description`: `extractFirstSentence(def.description ?? '')`.
- `parameters`: `ENVELOPE_SCHEMA`.
- `output`: `{ schema: {}, render: (args, value) => ... }` — help calls render the string value as one text block; run calls delegate to `def.output.render(parsedParameters, value)`.
- `presentCall`/`presentResult`: when `args.operation === 'run'`, forward with the unwrapped parameters (and the original `result` for presentResult); otherwise omit.
- `isConcurrencySafe`: `(args) => args?.operation === 'run' && def.isConcurrencySafe?.(unwrapped) === true`.
- `timeoutMs`: `def.timeoutMs`.
- `execute(args, exec)`: parse; `help` → return `renderHelp(...)` string; `run` → if `parameters` missing and `def.parameters?.required` is a non-empty array → throw the missing-params Error; otherwise return `def.execute(parsedParameters, exec)` (base errors pass through unchanged).

**Test-first:** write `scripts/test-envelope.mjs` (plain node, `assert`, PASS lines, `RESULT: PASS/FAIL`, `process.exit`) covering:

1. `wrapTool` trims description and sets `parameters` deep-equal to `ENVELOPE_SCHEMA`, `output.schema` deep-equal `{}`.
2. `run` delegates: base `execute` receives exactly the parsed parameters object (deep-equal).
3. JSON-string `parameters` accepted and parsed.
4. `help` returns a string containing the FULL original description and `"queries"` (schema fragment) and `{"operation": "run"`.
5. Rejections with the four exact messages (bogus operation; missing params on a required base; bad JSON; parsed non-object).
6. Base with no required params: missing `parameters` passes `{}` (base returns a sentinel).
7. Base `execute` throwing `Error('validation failed')` → wrapper rejects with `validation failed` (pass-through).

**Steps:**

- [ ] **Step 1: Write the failing test** — `scripts/test-envelope.mjs` with the 7 cases above.
- [ ] **Step 2: Run to verify it fails** — Run: `pnpm build && node scripts/test-envelope.mjs`. Expected: import/symbol errors (`wrapTool` not exported).
- [ ] **Step 3: Implement `src/envelope.ts`** per the Interfaces/behavior blocks above (move `extractFirstSentence` here; keep its regex identical).
- [ ] **Step 4: Run to verify it passes** — `pnpm build && node scripts/test-envelope.mjs`. Expected: `RESULT: PASS`.
- [ ] **Step 5: Commit** — `git add src/envelope.ts scripts/test-envelope.mjs && git commit -m "feat(envelope): add operation-envelope wrapper module with tests"`

---

### Task 3: Engine integration (variant chosen by Task 1)

**Files:**
- Modify: `src/engine.ts` (remove trim/reveal machinery; add wrapping)
- Modify: `src/index.ts:26` (drop vestigial `emptyParameters` from `TinyToolConfigSchema`)
- Test: `scripts/test-engine-envelope.mjs`

**Interfaces:**
- Consumes: `wrapTool`, `ENVELOPE_SCHEMA`, `renderHelp`, `extractFirstSentence` from `./envelope.js`.
- Produces: `TinyToolEngine` with constructor `(ctx, config)` unchanged; config keys `exemptTools`, `exemptPrefixes`, `keepTheBasics` unchanged; no `assemble()`/reveal hook.

**Variant B (wrapper registration — expected):**

- [ ] **Step 1: Write the failing integration test**

`scripts/test-engine-envelope.mjs` (plain node, cordis `Context` + `scopeTarget` from `@deepseek-ai/dsh-scope`, mirroring `scripts/test-preexecute.mjs`): mount the engine, register tools `plain` (params `{type:'object',properties:{q:{type:'string'}},required:['q']}`), `exempted` (config `exemptTools:['exempted']`), and `bash` (in `KEEP_THE_BASICS`). Assert via `tools.definitions()`: `plain` shows envelope parameters; `exempted` and `bash` keep full schema. Assert `plain`'s wrapper `execute`: `run` returns the base sentinel; `help` contains the full description and `"q"`; bogus operation rejects with the exact message. Then register `late` after mount, fire `tools/change`, and assert `late` is wrapped.

- [ ] **Step 2: Implement**

In `src/engine.ts`: delete `REVEAL_DIAGNOSTIC`, `revealed`, `reveal()`, the `tools/pre-execute` handler, `hasRevealHook`, `isSubagentScope`, the `definitions()` override, and `trimDefinition` (now in `envelope.ts`). Keep catalog capture (`snapshotCatalogFromDefs`) and `isExempt`. Add:

```ts
private readonly wrapped = new Set<string>()
private wrapCatalog(): void {
  for (const name of [...this.catalog.keys()]) this.wrapEntry(name)
}
private wrapEntry(name: string): void {
  if (this.wrapped.has(name) || this.isExempt(name)) return
  const base = this.ctx.tools.get(name)
  if (!base) return
  this.ctx.tools.register(wrapTool(base))
  this.wrapped.add(name)
}
```

Constructor: after config parsing, `this.wrapCatalog()`; then `ctx.on('tools/change', () => this.wrapCatalog())` (idempotent via `wrapped`). Known limitation to document: a same-name re-registration keeps the old wrapper (skip-if-wrapped); note it in DESIGN.md.

- [ ] **Step 3: Run to verify it passes** — `pnpm build && node scripts/test-engine-envelope.mjs`. Expected: `RESULT: PASS`. Also `pnpm typecheck`.
- [ ] **Step 4: Commit** — `git add src/engine.ts src/index.ts scripts/test-engine-envelope.mjs && git commit -m "feat(engine): proxy non-exempt tools through the operation envelope"`

**Variant A (fallback — only if Task 1 shows same-name shadowing fails):** keep a projection patch, but project ENVELOPE schemas (trimmed description + `ENVELOPE_SCHEMA` parameters) instead of `{}`; intercept `tools/execute` for managed names: unwrap `exec.arguments.parameters`, call the base `execute` from `ctx.tools.get(name)`, normalize into a success/failure result, and return without `next()`. Document the loss of downstream pipeline policies (e.g. timeout policy) for proxied calls in the commit message. Same test file drives it.

---

### Task 3.5: Verify gate, docs, version

**Files:**
- Modify: `scripts/verify-fix.mjs` (rewrite — currently stale: calls a removed `engine.assemble`)
- Modify: `README.md`, `DESIGN.md`, `package.json` (version `0.2.0`, description string)

**Interfaces:**
- Consumes: both test scripts from Tasks 2–3.
- Produces: `pnpm verify` as the single gate.

- [ ] **Step 1: Rewrite `scripts/verify-fix.mjs`** to run `scripts/test-envelope.mjs` and `scripts/test-engine-envelope.mjs` (spawn `node`, aggregate exit codes), printing the existing `RESULT:` line convention. Run: `pnpm verify`. Expected: `RESULT: PASS`, exit 0.
- [ ] **Step 2: Update docs** — README: describe the envelope surface (`operation: run|help`, JSON `parameters`, help-as-man-page) and config keys (unchanged). DESIGN.md: replace the trim-stub/reveal sections with the envelope architecture; note the v0.1.15 → v0.2.0 behavior change (no reveal-on-call; uniform call shape).
- [ ] **Step 3: Bump `package.json`** to `0.2.0` and update `description`. Run: `pnpm build && pnpm typecheck && pnpm verify`. Expected: all pass.
- [ ] **Step 4: Commit** — `git add scripts/verify-fix.mjs README.md DESIGN.md package.json && git commit -m "docs: document operation envelope surface; bump to 0.2.0"`

---

## Self-Review Notes

- Spec coverage: envelope-for-all-non-exempt → Task 3; trimmed description + help + run proxy → Task 2; config compatibility → Task 3 (unchanged sets); reveal-hook removal → Task 3 Step 2 deletions; late registration → Task 3 test + `tools/change`; docs/version → Task 3.5.
- No task depends on another's internals beyond the Interfaces blocks; Task 3's variant is fully decided by Task 1's recorded outcome.