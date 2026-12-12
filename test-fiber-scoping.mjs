/**
 * Test: does a hook registered on one child fiber receive events fired from
 * a sibling child fiber through the pipeline? This mimics the real DSH runtime
 * where plugins mount on their own fiber and agents run on separate fibers.
 */
import { Context } from '/home/agotenshi/.npm/_npx/b86ed90107c62dab/node_modules/@deepseek-ai/cordis/lib/index.js'
import { NativeToolExecutor } from '/home/agotenshi/.npm/_npx/b86ed90107c62dab/node_modules/@deepseek-ai/dsh-tool-executor-native/lib/index.js'
import { defineTool } from '/home/agotenshi/.npm/_npx/b86ed90107c62dab/node_modules/@deepseek-ai/dsh-tools/lib/index.js'
import { scopeTarget, scopeOf } from '/home/agotenshi/.npm/_npx/b86ed90107c62dab/node_modules/@deepseek-ai/dsh-scope/lib/index.js'

console.log('=== Test: Hook on plugin fiber vs events from agent fiber ===\n')

// 1. Create root context
const hostCtx = new Context()

// 2. Simulate plugin mounting on its own child fiber
const pluginFiber = hostCtx.extend({ fiber: 'plugin' })
console.log('pluginFiber created')
console.log('hostCtx.events === pluginFiber.events:', hostCtx.events === pluginFiber.events)
console.log('hostCtx.events[symbols.original] === pluginFiber.events[symbols.original]:',
  hostCtx.events[Symbol.for('cordis.original')] === pluginFiber.events[Symbol.for('cordis.original')])
console.log('scopeOf(hostCtx):', scopeOf(hostCtx))
console.log('scopeOf(pluginFiber):', scopeOf(pluginFiber))

// 3. Register a hook on the plugin fiber (like TinyToolEngine does in apply())
let hookReceived = false
pluginFiber.on('tools/pre-execute', (exec, next) => {
  hookReceived = true
  console.log(`[HOOK] Received for tool: ${exec.name}`)
  return next()
})

// 4. Create an agent fiber (sibling of plugin fiber)
const agentFiber = hostCtx.extend({ fiber: 'agent' })
console.log('\nagentFiber created')
console.log('scopeOf(agentFiber):', scopeOf(agentFiber))

// 5. Register a tool on the agent fiber and create executor
agentFiber.tools.register(defineTool({
  name: 'web_search',
  description: 'Search the web.',
  parameters: { queries: { type: 'array', items: { type: 'string' } } },
  output: { schema: { type: 'string' } },
  async execute(args) { return 'ok' },
}))
const executor = new NativeToolExecutor(agentFiber)
console.log('NativeToolExecutor created on agentFiber')

// 6. Fire pre-execute through the pipeline with scopeTarget carrier
console.log('\n--- Firing event through pipeline ---')
const exec = { name: 'web_search', parameters: { queries: ['test'] }, agent: agentFiber }
const carrier = scopeTarget(agentFiber.tools, agentFiber)

console.log('scopeOf(carrier):', scopeOf(carrier))

const result = await agentFiber.events.waterfall(
  carrier,
  'tools/pre-execute',
  exec,
  () => Promise.resolve({ kind: 'allow' })
)

console.log(`\nResult:`, JSON.stringify(result))
console.log(`Hook received on pluginFiber:`, hookReceived)
console.log(`\nExpected: hook should be received (same underlying EventsService)`)
