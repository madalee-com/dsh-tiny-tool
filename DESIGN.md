# dsh-tiny-tool Design Document

## Overview

`dsh-tiny-tool` is a DSH plugin that reduces context token usage by slimming
every non-exempt tool schema in the model-visible system prompt down to a
trimmed description plus one uniform call shape. The model can call any tool
immediately with best-effort JSON, or ask for its full schema with `help`.

## Problem

DSH injects every tool's full description and parameter schema into the system
prompt at assembly time. For profiles with many tools this consumes hundreds or
thousands of tokens before the conversation begins. Hiding the schemas entirely
(old approach) forced a deny-and-retry round-trip: the model had to call a
hidden tool, get denied, wait for re-assembly, and retry — a sequence models
frequently fail to follow, wasting a turn.

## Solution

Replace each non-exempt tool's model-visible schema with a uniform envelope:

```json
{
  "name": "<real tool name>",
  "description": "<first sentence>",
  "parameters": {
    "type": "object",
    "properties": {
      "operation": { "type": "string", "enum": ["run", "help"] },
      "parameters": { "type": "object" }
    },
    "required": ["operation"]
  }
}
```

The real tool definition is rewritten in place: its `execute` becomes an
interpreter that parses the envelope and either returns help text (`help`) or
forwards the parsed JSON to the original tool (`run`). The original definition
is captured in a closure, so `run` always reaches the real tool with its real
arguments.

## Architecture

### Components

```
src/
├── index.ts      # Plugin entry point, exports apply()
├── engine.ts     # TinyToolEngine: in-place definition rewrite
├── envelope.ts   # run/help parsing + help renderer
└── lib/          # Compiled output
```

### Data Flow

```
1. Plugin loads → TinyToolEngine constructor
2. envelopeCatalog() walks ctx.tools definitions
3. For each non-exempt tool: rewrite definition in place
   - description → first sentence
   - parameters → ENVELOPE_SCHEMA
   - execute → interpreter (help | run → original execute)
4. tools/change hook re-runs envelopeCatalog() for late registrations
```

### Exemptions

`exemptTools` (names), `exemptPrefixes` (name prefixes), and `keepTheBasics`
(a fixed basic-tool set, on by default) keep tools fully visible — they are
never rewritten.

## Design Decisions

### Why in-place rewrite instead of a projection layer?

The registry is the single source of truth for what the model sees and what
executes. Rewriting the definition keeps presentation and execution consistent
without a second projection path, and `tools/change` naturally picks up late
registrations.

### Why `run` forwards JSON instead of re-validating?

The envelope carries opaque JSON. Forwarding it to the original tool lets that
tool's own schema produce the validation error, which already guides the retry.
Re-validating in the wrapper would duplicate the tool's contract and drift.

### Why no deny-and-retry?

The old hidden-tool approach denied the first call and relied on the model to
retry after re-assembly. That round-trip is the exact failure mode this version
removes; `help` gives the model the schema in one call.

## Token Savings

Per tool: full schema (~50–200 tokens) → envelope (~15–25 tokens). For a
profile with 50 tools averaging 100 tokens each: ~5000 → ~750–1250 tokens.

## Limitations

1. **Envelope is uniform** — every tool shares one call shape; the model must
   use `help` to learn a tool's real parameters.
2. **`run` does not validate** — argument errors surface from the original
   tool, not the wrapper.
3. **Late registrations** — handled via `tools/change`, but a tool registered
   during the same tick as plugin load may be enveloped only on the next change
   event.

## License

MIT
</parameter>
</content>