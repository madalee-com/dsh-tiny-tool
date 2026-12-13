# Hide-Tools Implementation Plan — dsh-tiny-tool 0.3.0

Design: `docs/superpowers/specs/2026-12-13-hide-tools-design.md`

## Explicitly out of scope

- **The tiny-tools config card (`src/client/index.tsx`) is out of scope.** No
  changes to the settings card UI, its fields, labels, or translations. The new
  `hideTools` / `hideToolsPatterns` keys are config-file only for now; the card
  redesign is a separate effort.

## Tasks

### 1. Engine filter (`src/engine.ts`)

- Add `hiddenTools: Set<string>` and `hiddenPatterns: RegExp[]` to
  `TinyToolEngine`; populate from `config.hideTools` / `config.hideToolsPatterns`.
  Invalid patterns are skipped with a `console.warn`.
- Add `isHidden(name: string): boolean` — exact match OR pattern match.
- In `patchDefinitions`, filter the projected defs:
  `defs.filter((def) => !this.isHidden(def.name)).map((def) => this.envelope(def))`.

### 2. Config (`src/index.ts`)

- Extend `TinyToolConfigSchema` with
  `hideTools: z.array(z.string()).default([])` and
  `hideToolsPatterns: z.array(z.string()).default([])`.
- Extend the `TinyToolConfig` type accordingly.

### 3. Tests (`scripts/test-envelope.mjs`)

- `isHidden` matrix: exact hit, pattern hit, no match, hidden beats exempt,
  invalid pattern skipped without throwing.
- Integration: projected `definitions()` excludes hidden names and keeps the
  rest; a hidden tool's `execute` still reachable by name.
- Config: a config object without the new keys still loads.

### 4. Docs + version

- README: document `hideTools` / `hideToolsPatterns` under configuration.
- Bump `package.json` to `0.3.0`.

## Verification

```bash
npm run build && npm run verify
```

Optional: `npx dsh --profile <scratch> plugin add <path>` for an end-to-end
smoke test of the envelope behavior.
