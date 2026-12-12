/**
 * Integration test: load actual dsh-tiny-tool plugin, mount on Cordis host,
 * register a web_search tool, create fiber with NativeToolExecutor, and fire
 * pre-execute event through the pipeline (mimicking real runtime).
 */
import { Context } from '/home/agotenshi/.npm/_npx/b86ed90107c62dab/node_modules/@deepseek-ai/cordis/lib/index.js'
import { NativeToolExecutor } from '/home/agotenshi/.npm/_npx/b86ed90107c62dab/node_modules/@deepseek-ai/dsh-tool-executor-native/lib/index.js'
import { defineTool } from '/home/agotenshi/.npm/_npx/b86ed90107c62dab/node_modules/@deepseek-ai/dsh-tools/lib/index.js'
import { scopeTarget, scopeOf } from '/home/agotenshi/.npm/_npx/b86ed90107c62dab/node_modules/@deepseek-ai/dsh-scope/lib/index.js'
import { apply as tinyToolApply, inject as tinyToolInject } from '/home/agotenshi/Saturn/dsh-tiny-tool/dist/index.mjs'

console.log('=== Integration Test: dsh-tiny-tool pre-execute hook ===\n')

// 1. Create Cordis host context
const hostCtx = new Context()
console.log('hostCtx created:', !!hostCtx)

// 2. Mount dsh-tiny-tool plugin
tinyToolApply(hostCtx, {})
console.log('Plugin mounted on hostCtx')

// 3. Register a web_search tool with non-trivial parameters on host
hostCtx.tools.register(defineTool({
  name: 'web_search',
  description: 'Search the web for information.',
  parameters: {
    queries: {
      type: 'array',
      items: { type: 'string' },
      minItems: 1,
    },
    maxResults: { type: 'number' },
  },
  output: { schema: { type: 'string' } },
  async execute(args) {
    return JSON.stringify({ results: [] })
  },
}))
console.log('web_search tool registered')

// 4. Create a fiber context (simulating an agent session)
const fiberCtx = hostCtx.extend({ fiber: 'test-fiber' })
console.log('fiberCtx created')
console.log('fiberCtx.events === hostCtx.events:', fiberCtx.events === hostCtx.events)
console.log('scopeOf(hostCtx):', scopeOf(hostCtx))
console.log('scopeOf(fiberCtx):', scopeOf(fiberCtx))

// 5. Create NativeToolExecutor on fiber (this creates a ToolExecutionPipeline)
const executor = new NativeToolExecutor(fiberCtx)
console.log('NativeToolExecutor created on fiber')

// 6. Simulate a tool call through the pipeline
console.log('\n--- Simulating tool call ---')
const exec = { name: 'web_search', parameters: { queries: ['test'] }, agent: fiberCtx }
const carrier = scopeTarget(fiberCtx.tools, fiberCtx)

console.log('carrier[Context.filter]:', typeof carrier[Symbol.for('cordis.filter')])
console.log('scopeOf(carrier):', scopeOf(carrier))

// Fire the pre-execute event through the pipeline's event service
const result = await fiberCtx.events.waterfall(
  carrier,
  'tools/pre-execute',
  exec,
  () => Promise.resolve({ kind: 'allow' })
)

console.log(`\nResult:`, JSON.stringify(result))
console.log(`Expected: { "kind": "deny" } (non-trivial params, unrevealed tool)`)

// 7. Check catalog contents
const defs = hostCtx.tools.definitions()
console.log('\n--- Catalog ---')
console.log('Catalog size:', defs.length)
for (const def of defs) {
  const paramCount = Object.keys(def.parameters ?? {}).length
  console.log(`  ${def.name}: ${paramCount} parameters`)
}

console.log('\n=== Test complete ===')
