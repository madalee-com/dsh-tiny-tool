/**
 * Focused test: reproduce the catalog population + preExecute path.
 * Simulates what happens when web_search (with real params) is in the catalog.
 */
import { Context } from '@deepseek-ai/cordis';

// Minimal mock of the engine's catalog + preExecute logic
class MockEngine {
  catalog = new Map()
  revealed = new Set(['bash', 'read']) // basic tools are revealed
  exemptTools = new Set()

  constructor(ctx) {
    this.ctx = ctx
    // Register hook like the real engine does
    ctx.on('tools/pre-execute', (exec, next) => this.preExecute(exec, next), { prepend: true })
  }

  isTrivialParameters(params) {
    if (params == null) return true
    if (typeof params !== 'object' || Array.isArray(params)) return false
    const obj = params
    if (Array.isArray(obj.required) && obj.required.length > 0) return false
    const props = obj.properties
    if (props && typeof props === 'object' && !Array.isArray(props)) {
      if (Object.keys(props).length > 0) return false
    }
    return true
  }

  async preExecute(exec, next) {
    const name = exec.name
    console.log(`[mock] preExecute for: ${name}, catalog.has: ${this.catalog.has(name)}, revealed: ${this.revealed.has(name)}`)
    if (!this.catalog.has(name)) { console.log('[mock] -> catalog miss, ALLOW'); return next() }
    if (this.revealed.has(name)) { console.log('[mock] -> revealed, ALLOW'); return next() }
    const entry = this.catalog.get(name)
    if (entry && this.isTrivialParameters(entry.parameters)) {
      this.revealed.add(name)
      console.log(`[mock] -> trivial params, ALLOW + reveal`)
      return next()
    }
    console.log(`[mock] -> DENY (non-trivial params)`)
    return { kind: 'deny', reason: `${name} is now enabled with its full parameters; call it again with arguments.` }
  }

  populateCatalog(defs) {
    for (const d of defs) {
      if (!d?.name) continue
      this.catalog.set(d.name, {
        name: d.name,
        description: d.description ?? '',
        parameters: d.parameters ?? d.output?.schema?.properties ?? {},
      })
    }
    console.log(`[mock] catalog populated: ${[...this.catalog.keys()]}`)
  }
}

async function main() {
  const root = new Context()
  const engine = new MockEngine(root)

  // Simulate catalog snapshot from real tool definitions
  const mockDefs = [
    { name: 'web_search', description: 'Search the web for information.', parameters: { type: 'object', properties: { query: { type: 'string', description: 'Search query' } }, required: ['query'] } },
    { name: 'web_fetch', description: 'Fetch a URL.', parameters: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] } },
    { name: 'bash', description: 'Run a bash command.', parameters: {} },
  ]
  engine.populateCatalog(mockDefs)

  console.log('\n=== Test 1: Call web_search (non-trivial params, not revealed) ===')
  const r1 = await root.waterfall({ id: 'carrier' }, 'tools/pre-execute', { name: 'web_search' }, () => Promise.resolve({ kind: 'allow' }))
  console.log('Result:', JSON.stringify(r1))

  console.log('\n=== Test 2: Call web_fetch (non-trivial params, not revealed) ===')
  const r2 = await root.waterfall({ id: 'carrier' }, 'tools/pre-execute', { name: 'web_fetch' }, () => Promise.resolve({ kind: 'allow' }))
  console.log('Result:', JSON.stringify(r2))

  console.log('\n=== Test 3: Call bash (revealed basic tool) ===')
  const r3 = await root.waterfall({ id: 'carrier' }, 'tools/pre-execute', { name: 'bash' }, () => Promise.resolve({ kind: 'allow' }))
  console.log('Result:', JSON.stringify(r3))

  console.log('\n=== Test 4: Call unknown_tool (not in catalog) ===')
  const r4 = await root.waterfall({ id: 'carrier' }, 'tools/pre-execute', { name: 'unknown_tool' }, () => Promise.resolve({ kind: 'allow' }))
  console.log('Result:', JSON.stringify(r4))
}

main().catch(e => { console.error(e); process.exit(1) })
