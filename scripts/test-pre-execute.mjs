// Regression tests for the run-envelope unwrap installed on `tools/pre-execute`.
//
// The harness runs argument-aware policy hooks (e.g. PowerContext host-Scope
// routing) BEFORE tool.execute, so they would see the raw model arguments
// `{operation, parameters}` and deny the call before the engine's execute
// wrapper can unwrap it. These tests pin the handler's rewrite contract:
// only run envelopes of enveloped tools are unwrapped; help, bare params,
// malformed payloads, and exempt/hidden/basic/use_ tools pass through.
import assert from 'node:assert'
import { TinyToolEngine } from '../lib/engine.js'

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
    tools: { definitions: () => [] },
  }
  new TinyToolEngine(ctx, { keepTheBasics: true, ...config })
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
  if (nextCalls !== 1) throw new Error('handler must continue the policy chain exactly once')
  if (result !== 'ALLOW') throw new Error('handler must return the next() decision')
  return exec
}

const enveloped = (name, parameters) => ({
  name,
  arguments: Object.freeze({ operation: 'run', parameters: Object.freeze(parameters) }),
})

await check('run envelope is unwrapped before policy hooks run', async () => {
  const exec = await run(buildEngine(), enveloped('mcp__powercontext__list_atomic_memories', { scope_id: 'scp_x' }))
  assert.deepEqual(exec.arguments, { scope_id: 'scp_x' })
})

await check('help calls keep their envelope', async () => {
  const exec = { name: 'mcp__powercontext__list_atomic_memories', arguments: Object.freeze({ operation: 'help', parameters: Object.freeze({}) }) }
  await run(buildEngine(), exec)
  assert.equal(exec.arguments.operation, 'help')
})

await check('bare parameters are left untouched', async () => {
  const exec = { name: 'web_search', arguments: Object.freeze({ query: 'x' }) }
  await run(buildEngine(), exec)
  assert.deepEqual(exec.arguments, { query: 'x' })
})

await check('run without parameters is left to the execute wrapper', async () => {
  const exec = { name: 'web_search', arguments: Object.freeze({ operation: 'run' }) }
  await run(buildEngine(), exec)
  assert.equal(exec.arguments.operation, 'run')
})

await check('string parameters are parsed', async () => {
  const exec = { name: 'web_search', arguments: Object.freeze({ operation: 'run', parameters: '{"query":"x"}' }) }
  await run(buildEngine(), exec)
  assert.deepEqual(exec.arguments, { query: 'x' })
})

await check('unparseable string parameters are left untouched', async () => {
  const exec = { name: 'web_search', arguments: Object.freeze({ operation: 'run', parameters: '{bad' }) }
  await run(buildEngine(), exec)
  assert.equal(exec.arguments.parameters, '{bad')
})

await check('non-object parameters are left untouched', async () => {
  const exec = { name: 'web_search', arguments: Object.freeze({ operation: 'run', parameters: Object.freeze([1, 2]) }) }
  await run(buildEngine(), exec)
  assert.deepEqual(exec.arguments.parameters, [1, 2])
})

await check('exempt tools keep their raw arguments', async () => {
  const exec = await run(buildEngine({ exemptTools: ['web_search'] }), enveloped('web_search', { query: 'x' }))
  assert.equal(exec.arguments.operation, 'run')
})

await check('hidden tools keep their raw arguments', async () => {
  const exec = await run(buildEngine({ hideTools: ['secret_tool'] }), enveloped('secret_tool', { query: 'x' }))
  assert.equal(exec.arguments.operation, 'run')
})

await check('basic tools keep their raw arguments', async () => {
  const exec = await run(buildEngine(), enveloped('bash', { command: 'ls' }))
  assert.equal(exec.arguments.operation, 'run')
})

await check('use_ prefixed tools keep their raw arguments', async () => {
  const exec = await run(buildEngine(), enveloped('use_web_search', { query: 'x' }))
  assert.equal(exec.arguments.operation, 'run')
})

await check('engine builds when ctx has no event system', () => {
  new TinyToolEngine({ tools: { definitions: () => [] } }, {})
})

if (failures > 0) {
  console.error(`\n${failures} test(s) failed`)
  process.exit(1)
}
console.log('\nAll pre-execute unwrap tests passed')
