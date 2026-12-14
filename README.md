# dsh-tiny-tool

Slim every non-exempt tool schema in the DSH system prompt down to a trimmed
description plus one uniform call shape, so the model spends far fewer tokens on
tool discovery and always knows how to call any tool.

## What it does

Every tool the model sees is reduced to:

```json
{
  "name": "<real tool name>",
  "description": "<first sentence of the real description>",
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

- `operation: "run"` — forwards the JSON in `parameters` to the real tool's
  arguments. Wrong arguments fail with the tool's own validation error.
- `operation: "help"` — returns the tool's full description, its real parameter
  schema, and a one-line example call. A man page, one call away.

No extra bridge tools, no deny-and-retry round-trip: the model can call any
tool immediately with best-effort JSON, or ask `help` first.

## Installation

### Via dsh plugin install

```bash
dsh plugin --profile web install github:madalee-com/dsh-tiny-tool
```

### Manual installation

Add to your DSH profile's `package.json`:

```json
{
  "dependencies": {
    "dsh-tiny-tool": "file:/path/to/dsh-tiny-tool"
  },
  "dsh": {
    "profile": {
      "bundles": ["dsh-tiny-tool"]
    }
  }
}
```

## Configuration

Add the cordis patch directly to your profile's `cordis.patch.yml` (e.g. `~/.dsh/profiles/web/cordis.patch.yml`):

```yaml
- insert:
    - id: dsh-tiny-tool
      name: 'dsh-tiny-tool'
      config:
        exemptTools:
          - bash
          - read
          - write
```

Tools in `exemptTools` keep their full descriptions and parameters — they are
not wrapped in the envelope.

`exemptPatterns` exempts every tool whose name matches a listed regex pattern
(partial match, case-sensitive):

```yaml
config:
  exemptPatterns:
    - gitea_
```

`keepTheBasics` (default `true`) keeps a fixed set of basic tools (`bash`,
`read`, `write`, `edit`, `glob`, `grep`, `present`, `skill`, `todo_write`,
`ask_user_question`) fully visible. Set it to `false` to envelope everything
that is not explicitly exempted.

`hideTools` removes tools from context entirely — they stay registered and
callable, but never appear in the model-visible tool list:

```yaml
config:
  hideTools:
    - mcp__plugin_github_github__repo_search
```

`hidePatterns` does the same for regex patterns matched against tool names
(partial match, case-sensitive):

```yaml
config:
  hidePatterns:
    - ^gitea_
```

## Building

```bash
npm install
npm run build
npm run verify
```

## License

MIT