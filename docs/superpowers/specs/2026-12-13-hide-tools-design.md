# Hide-Tools Design — dsh-tiny-tool 0.3.0

Follow-up to the operation-envelope work (v0.2.x, `master`).

## Intent and why

The envelope already shrinks each tool's schema, but every registered tool still
enters context. For profiles with many tools — especially large MCP bundles —
the remaining descriptions still cost tokens, and some tools are simply never
needed in a given session.

This feature adds two config options that remove tools from context entirely:

- `hideTools`: exact tool names to hide.
- `hideToolsPatterns`: regex patterns matched against tool names; any match hides.

Hidden tools stay **registered and callable** — their `execute` is untouched and
they can still be invoked programmatically (e.g. by another tool or by name).
They are only kept out of the model-visible context.

## Design

### Mechanism

The engine already intercepts the `definitions()` projection
(`patchDefinitions` → wrapped `rawTools.definitions`). Hiding is a filter on
that projection:

```ts
rawTools.definitions = (scope, toolSet) => {
  const defs = originalDefinitions(scope, toolSet)
  return defs
    .filter((def) => !this.isHidden(def.name))
    .map((def) => this.envelope(def))
}
```

- `isHidden(name)` = `hideTools.has(name)` OR any pattern in
  `hideToolsPatterns` matches `name`.
- Because only the projection is filtered, registration, execution, and any
  name-based invocation are unaffected. The model never sees hidden tools, so
  it cannot call them directly — that is the point.

### Precedence

`hideTools`/`hideToolsPatterns` win over `exemptTools`, `exemptPrefixes`, and
`keepTheBasics`. A tool listed in both `hideTools` and `exemptTools` is hidden.
Hiding is the strongest visibility setting; exemption only governs envelope vs
full schema, and only for tools that remain visible.

### Regex semantics

- Plain JavaScript `RegExp`, built once at apply time.
- Matched with `.test(name)` — partial match, case-sensitive.
  `mnemon_.*` hides every mnemon tool; `^gitea_` hides gitea tools.
- An invalid pattern is skipped with a console warning at apply time rather
  than crashing the plugin; the remaining patterns still apply.

### Configuration schema

```ts
const TinyToolConfigSchema = z.object({
  exemptTools: z.array(z.string()),
  exemptPrefixes: z.array(z.string()),
  keepTheBasics: z.boolean().default(true),
  hideTools: z.array(z.string()).default([]),
  hideToolsPatterns: z.array(z.string()).default([]),
}).loose()
```

The schema is loose, so existing configs stay valid; the two new keys default
to empty lists and hide nothing.

### Out of scope

The tiny-tools config card (`src/client/index.tsx`) is explicitly out of scope.
No changes to the settings card UI, fields, labels, or translations — the card
redesign is a separate effort. The new keys are config-file only for now.

## Non-goals

- Hiding tools from execution or registration — only from context.
- Per-session or per-agent hide lists (config is plugin-global).
- Changing how exempt/basic tools are enveloped.

## Anti-goals

- A hidden tool that still appears in context through another path (e.g. an
  unfiltered projection used elsewhere).
- Silent config loss: invalid patterns must warn, not crash.

## Test plan

- Engine: `isHidden` matrix (exact hit, pattern hit, no match, hidden beats
  exempt, invalid pattern skipped).
- Integration: projected `definitions()` excludes hidden names, keeps others;
  hidden tool's `execute` still reachable by name.
- Config: existing configs without the new keys still load.