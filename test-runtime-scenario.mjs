/**
 * Test that mimics the exact runtime scenario:
 * - Root context with our plugin mounted (hook registered on root)
 * - Fiber child context with NativeToolExecutor pipeline
 * - Fire pre-execute event through pipeline, verify hook denies web_search
 */
import { Context, symbols } from '/home/agotenshi/.npm/_npx/b86ed90107c62dab/node_modules/@deepseek-ai/cordis/lib/index.js'
import { ToolExecutionPipeline } from '/home/agotenshi/.npm/_npx/b86ed90107c62dab/node_modules/@deepseek-ai/dsh-tools/lib/pipeline.js'

// 1. Create root context (simulates Cordis host root)
const rootCtx = new Context()

// 2. Mount our plugin on root context (simulates plugin onMount)
// Simulate what dsh-tiny-tool's TinyToolEngine does:
const catalog = new Map()
const revealed = new Set(['bash', 'todo_write']) // basic tools pre-revealed

// Register hook on root context (like engine constructor does)
let hookReceived = false
rootCtx.on('tools/pre-execute', (exec, next) => {
  hookReceived = true
  console.log('[TEST] Hook received event for:', exec.name)
  if (!catalog.has(exec.name)) return next()
  if (revealed.has(exec.name)) return next()
  const entry = catalog.get(exec.name)
  if (entry && Object.keys(entry.parameters).length === 0) { revealed.add(exec.name); return next() }
  return { kind: 'deny', reason: `${exec.name} is now enabled; call it again with arguments.` }
})

// Populate catalog with web_search (non-trivial params)
catalog.set('web_search', {
  name: 'web_search',
  description: 'Search the web.',
  parameters: { queries: { type: 'array', required: true, items: { type: 'string' } } },
})

console.log('[TEST] Hook registered on rootCtx')
console.log('[TEST] catalog has web_search:', catalog.has('web_search'))
console.log('[TEST] revealed set:', [...revealed])

// 3. Create fiber child context (simulates Cordis fiber creation)
const fakeFiber = { name: 'test-fiber', _hooks: {}, effect: (fn) => fn(), _disposables: { clear() {} } }
const fiberCtx = rootCtx.extend({ fiber: fakeFiber })
console.log('[TEST] fiberCtx created, inherits from rootCtx')

// Verify events propagate from child to root
let eventReceivedFromChild = false
rootCtx.on('test/propagation', (msg) => { eventReceivedFromChild = true; console.log('[TEST] Root received event from child:', msg) })
console.log('[TEST] rootCtx.events === fiberCtx.events:', rootCtx.events === fiberCtx.events)
console.log('[TEST] rootCtx.events._hooks keys:', Object.keys(rootCtx.events._hooks))
const propResult = await fiberCtx.waterfall(undefined, 'test/propagation', 'hello-from-child', () => Promise.resolve('default'))
console.log('[TEST] Event propagated from child to root:', eventReceivedFromChild)

// 4. Create pipeline on fiber context (simulates NativeToolExecutor)
const pipeline = new ToolExecutionPipeline(fiberCtx)
console.log('[TEST] Pipeline created on fiberCtx')

// 5. Fire pre-execute event through pipeline (simulates tool execution)
hookReceived = false
const exec = { name: 'web_search', parameters: {}, agent: { ctx: { tools: rootCtx.tools } } }
const result = await pipeline.prepare(exec)
console.log('[TEST] Hook received event:', hookReceived)
console.log('[TEST] Pipeline result:', JSON.stringify(result))

if (!hookReceived) {
  console.error('FAIL: Hook did not receive pre-execute event from fiber context')
  process.exit(1)
}
if (result.kind !== 'deny') {
  console.error('FAIL: Pipeline did not deny web_search (expected deny, got', result.kind, ')')
  process.exit(1)
}
console.log('PASS: Hook on root received event from fiber pipeline and denied web_search')
