// Regression tests for the envelope rewrite installed on `tools/pre-execute`.
//
// The harness runs argument-aware policy hooks (e.g. PowerContext host-Scope
// routing) BEFORE tool.execute, so they must never see the raw model envelope
// `{operation, parameters}`. `run` becomes the inner parameters; `help`
// becomes a bare marker the execute wrapper answers; everything else passes.
import assert from 'node:assert'
import { TinyToolEngine, HELP_CALL } from '../lib/engine.js'

let failures = 0
const check = async (label, fn) => {
  try {
    await fn()
    console.log(`PASS ${label}`)
  } catch (error) {
    failures += 1
    console.log(`FAIL ${label}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

function buildEngine(config = {}) {
  const handlers = []
  const ctx = {
    on(event, handler) {
      handlers.push({ event, handler })
    },
    tools: { definitions: () => [
      { name: 'web_search', description: 'Search.', parameters: { type: 'object' }, execute: async () => 'x' },
      { name: 'dtt_exempt', description: 'Full.', parameters: { type: 'object' }, execute: async () => 'x' },
      { name: 'bash', description: 'Shell.', parameters: { type: 'object' }, execute: async () => 'x' },
      { name: 'secret_tool', description: 'Hidden.', parameters: { type: 'object' }, execute: async () => 'x' },
      { name: 'use_x', description: 'Legacy.', parameters: { type: 'object' }, execute: async () => 'x' },
    ] },
  }
  new TinyToolEngine(ctx, { keepTheBasics: true, exemptTools: ['dtt_exempt'], hideTools: ['secret_tool'], ...config })
  const pre = handlers.filter(h => h.event === 'tools/pre-execute').map(h => h.handler)
  if (pre.length !== 1) throw new Error(`expected exactly one tools/pre-execute handler, got ${pre.length}`)
  return pre[0]
}

async function run(handler, exec) {
  let nextCalls = 0
  const result = await handler(exec, async () => {
    nextCalls += 1
    return 'ALLOW'
  })
  assert.equal(nextCalls, 1, 'handler must continue the policy chain exactly once')
  assert.equal(result, 'ALLOW', 'handler must return the next() decision')
  return exec
}

const handler = buildEngine()
const envelope = (name, parameters) => ({ name, arguments: Object.freeze({ operation: 'run', parameters: Object.freeze(parameters) }) })

await check('run envelope is unwrapped before policy hooks run', async () => {
  const exec = await run(handler, envelope('web_search', { q: 'x' }))
  assert.deepEqual(exec.arguments, { q: 'x' })
})

await check('string parameters are parsed', async () => {
  const exec = { name: 'web_search', arguments: { operation: 'run', parameters: '{"q":"x"}' } }
  await run(handler, exec)
  assert.deepEqual(exec.arguments, { q: 'x' })
})

await check('run without usable parameters becomes an empty object', async () => {
  const exec = await run(handler, { name: 'web_search', arguments: { operation: 'run' } })
  assert.deepEqual(exec.arguments, {})
  const exec2 = await run(handler, { name: 'web_search', arguments: { operation: 'run', parameters: '[1]' } })
  assert.deepEqual(exec2.arguments, {})
})

await check('help envelope becomes a marker object', async () => {
  const exec = await run(handler, { name: 'web_search', arguments: { operation: 'help', parameters: {} } })
  assert.equal(exec.arguments[HELP_CALL], true)
  assert.equal('operation' in exec.arguments, false)
})

await check('bare params pass through untouched', async () => {
  const exec = { name: 'web_search', arguments: { q: 'x' } }
  await run(handler, exec)
  assert.deepEqual(exec.arguments, { q: 'x' })
})

await check('non-object arguments pass through untouched', async () => {
  const exec = { name: 'web_search', arguments: 'raw' }
  await run(handler, exec)
  assert.equal(exec.arguments, 'raw')
})

await check('exempt, hidden, basic, and use_ tools are not rewritten', async () => {
  for (const name of ['dtt_exempt', 'secret_tool', 'bash', 'use_x']) {
    const exec = await run(handler, envelope(name, { q: 'x' }))
    assert.equal(exec.arguments.operation, 'run', `${name} must keep its envelope`)
  }
})

if (failures > 0) {
  console.error(`\n${failures} test(s) failed`)
  process.exit(1)
}
console.log('\nAll pre-execute rewrite tests passed')
