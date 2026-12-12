# Operation Envelope Design — dsh-tiny-tool 0.2.0

Branch: `command-envelope` (off `master` @ 4a92183, v0.1.15)

## Intent and why

v0.1.15 trims each tool to a first-sentence description with `parameters: {}`,
then relies on a `tools/pre-execute` deny-and-retry round-trip: the first call
to a tool with required parameters is denied once, the full schema is
registered in the caller's scope, and the model must notice the denial, wait
for re-assembly, and retry with arguments. In practice models frequently fail
to follow that instruction sequence, wasting a turn and producing confused
retries.

The new version keeps the same hook surface over every non-exempt tool but
replaces the empty-parameter stub with one uniform call shape for all tools:

```json
{
  "command": "run | help",
  "parameters": { "...": "JSON arguments for the original tool" }
}
```

- `command: "help"` returns the original tool's full description and parameter
  list, mapped into the envelope's JSON shape (a man page for the proxy call).
- `command: "run"` parses `parameters` and proxies the call into the original
  tool's `execute`, passing the parsed JSON as its arguments.

No deny/re-assemble round-trip. The model can call `run` immediately with
best-effort JSON; wrong arguments fail with the original tool's own validation
error, which already guides the retry.

## Goals

- One uniform call shape (`operation`/`parameters`-style envelope) for every
  non-exempt tool; trimmed description retained exactly as in v0.1.15.
- `help` is one call away for every tool, replacing the removed
  `tool_describe` bridge.
- Token savings comparable to v0.1.15 (envelope schema is small and fixed).
- Config compatibility: `exemptTools`, `exemptPrefixes`, `keepTheBasics`
  behave as today.

## Non-goals

- New discovery/search tooling (no `tool_search`; `help` subsumes describe).
- Changes to DSH core or to how exempt tools are presented.
- Reworking the trim hook itself (the `definitions()`-projection strategy and
  subagent handling stay as-is unless the wrapper approach below replaces
  them — see Decisions).

## Anti-goals

- Breaking or silently re-shaping arguments of exempt/basic tools.
- A wrapper that changes error semantics: proxied calls must surface the
  original tool's errors unchanged.

## Approaches considered

1. **Envelope + delegating wrapper (chosen).** Each non-exempt tool's registry
   entry is replaced by a wrapper that presents the envelope schema and
   dispatches `help`/`run` into the original definition. The executor keeps
   full pipeline behavior (policies, post-execute, projection) because the
   wrapper *is* the registered definition.
2. **Keep deny-and-retry reveal (rejected).** It is the exact instruction-
   following failure mode this version exists to remove.
3. **Trim descriptions but pass through original parameter schemas (rejected).**
   No token savings on the schema side — the point of the plugin.
4. **Separate bridge tools (`tool_describe`/`tool_search`) (rejected).**
   Already removed in 0.1.15; an extra tool call per discovery, and `help`
   inside the envelope is strictly cheaper.

## Decisions (builder-settled, flagged for review)

These are my calls, made so a sensible builder can proceed; each is marked so
Madalee can override during review.

- **Wrapper mechanism.** Replace each non-exempt tool's global registration
  with a delegating wrapper at apply time (and on `tools/change` for late
  registrations — this also fixes v0.1.15's static-catalog limitation). The
  wrapper keeps the original name, trimmed description, envelope parameters,
  a permissive output schema (must accept both the original tool's canonical
  value and the help text), and forwards `presentCall`/`presentResult` with
  the unwrapped arguments. **Verification step:** confirm that registering the
  same name from the plugin's layer shadows the original for all scopes
  ("duplicates within one layer fail"; scoped tools shadow globals). Fallback
  if same-name shadowing is not possible: intercept in `tools/execute`,
  unwrap, call the original `execute` inline, and return the normalized
  result (accepting the loss of downstream pipeline policies for proxied
  calls).
- **Envelope field name: `operation`** (values `run` | `help`), chosen over
  `command` to avoid mental collision with tools that take their own command
  argument. `parameters` carries the JSON arguments; runtime accepts both a
  JSON object and a JSON string.
- **Help output** is rendered text: original full description, the original
  parameter JSON Schema, and a one-line example of the envelope call.
- **Error handling:** unknown `operation` → deny listing valid values; `run`
  with missing/unparseable `parameters` → deny pointing at `help`; original
  tool errors pass through unchanged.
- **Removed in this version:** the `tools/pre-execute` reveal-on-call hook and
  the `revealed` set (no longer needed — `help`/`run` cover discovery); the
  `definitions()`-projection patch becomes unnecessary if the wrapper approach
  holds, since the registry itself now presents the envelope.
- **Subagents** see the envelope uniformly (no full-schema exemption); the
  `isSubagentScope` special case goes away with the projection patch.

## Left to the builder

- Verify the registration/shadowing mechanics against the installed
  `@deepseek-ai/dsh-tools` (0.2.2-rc.1) before committing to the wrapper
  design; if it fails, implement the documented fallback.
- Exact help/error copy; envelope schema shape within the value-schema DSL.
- Extend `scripts/verify-fix.mjs` (or add a sibling script) covering:
  envelope trimming, `help` output mapping, `run` delegation, argument
  pass-through, and error paths; plus the root `test-*.mjs` scenario harness
  if applicable.
- Update README.md and DESIGN.md for the new surface; bump to 0.2.0.