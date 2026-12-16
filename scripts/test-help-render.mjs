// Regression test: the `help` marker path must render the help text as a text
// block. The pre-execute unwrap answers help with a bare `{[HELP_CALL]:true}`
// marker (operation is absent), so the enveloped output.render must recognize
// the marker. Otherwise the help STRING falls through to the tool's own
// renderer, which treats it as a failed result (e.g. gitea
// "<name> failed: unknown error"). See the 2026-12-16 help-render bug.
const { TinyToolEngine, HELP_CALL } = await import('../lib/engine.js')

let failures = 0
const check = (label, cond) => {
  console.log(cond ? `PASS ${label}` : `FAIL ${label}`)
  if (!cond) failures += 1
}

// A gitea-like tool: structured `{ok,...}` results and a renderer that reports
// "<name> failed: <error||'unknown error'>" for anything without ok===true.
const defs = [{
  name: 'gitea_like',
  description: 'Issue management facade. Full description that help must surface.',
  parameters: { type: 'object', properties: { action: { type: 'string' } }, required: ['action'] },
  output: {
    schema: { type: 'object' },
    render: (_args, value) => {
      if (!value || typeof value !== 'object' || value.ok !== true) {
        return [{ type: 'text', text: `gitea_like failed: ${value?.error || 'unknown error'}` }]
      }
      return [{ type: 'text', text: 'ok' }]
    },
  },
  execute: async (args) => ({ ok: true, data: { action: args?.action } }),
}]

const handlers = []
const ctx = { tools: { definitions: () => defs }, on: (event, handler) => handlers.push({ event, handler }) }
new TinyToolEngine(ctx, { keepTheBasics: false })
const [projected] = ctx.tools.definitions()
const pre = handlers.find((h) => h.event === 'tools/pre-execute').handler

// 1. Pre-execute converts {operation:"help"} into the HELP_CALL marker.
const exec = { name: 'gitea_like', arguments: { operation: 'help' } }
await pre(exec, async () => ({ kind: 'allow' }))
check('pre-execute produced the HELP_CALL marker', exec.arguments[HELP_CALL] === true)
check('pre-execute stripped operation', exec.arguments.operation === undefined)

// 2. Execute answers the marker with the help text.
const helpValue = await projected.execute(exec.arguments, {})
check('execute returns help text', typeof helpValue === 'string' && helpValue.includes('Full description'))

// 3. Render (marker path) must emit the help as text, not report failure.
const rendered = projected.output.render(exec.arguments, helpValue)
const text = rendered?.[0]?.text ?? ''
check('render emits help text (marker path)', text.includes('Full description'))
check('render does NOT report failure (marker path)', !text.includes('failed'))

// 4. Direct envelope path (no pre-execute unwrap) must also render help.
const direct = projected.output.render({ operation: 'help' }, helpValue)
check('render emits help text (direct path)', (direct?.[0]?.text ?? '').includes('Full description'))

// 5. A normal run result still routes to the tool's own renderer.
const runValue = await projected.execute({ operation: 'run', parameters: { action: 'issue_list' } }, {})
const runRender = projected.output.render({ action: 'issue_list' }, runValue)
check('run result renders via tool renderer', (runRender?.[0]?.text ?? '') === 'ok')

if (failures > 0) {
  console.error(`\n${failures} test(s) failed`)
  process.exit(1)
}
console.log('\nAll help-render tests passed')