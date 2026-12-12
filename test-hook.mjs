// Minimal test to reproduce the tools/pre-execute hook behavior
import { Context, symbols } from '@deepseek-ai/cordis'
import { scopeOf, scopeTarget } from '@deepseek-ai/dsh-scope'

const ctx = new Context()

// Register a hook on the root context
let hookCalled = false
ctx.on('tools/pre-execute', (exec, next) => {
  console.log('[test] hook called for:', exec.name)
  hookCalled = true
  return next()
})

// Simulate firing the event like the pipeline does
const agent = { id: 'agent-1' }
const carrier = scopeTarget(ctx.tools, agent)
console.log('[test] carrier has filter:', !!carrier[Context.filter])
console.log('[test] scopeOf(ctx):', scopeOf(ctx))

const result = await ctx.waterfall(carrier, 'tools/pre-execute', { name: 'bash' }, () => Promise.resolve({ kind: 'allow' }))
console.log('[test] waterfall result:', result)
console.log('[test] hookCalled:', hookCalled)
