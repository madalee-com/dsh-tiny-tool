// Standalone test: verify tools/pre-execute hook behavior across scoped contexts
import { Context } from '@deepseek-ai/cordis'
import { scopeOf, scopeTarget } from '@deepseek-ai/dsh-scope'

const root = new Context()

// Track whether our hook fires
let hookFired = false
let hookCallCount = 0
let gate

// Register a hook on the ROOT context (like the plugin does)
root.on('tools/pre-execute', (exec, next) => {
    hookFired = true
    hookCallCount++
    console.log('[test] hook fired for:', exec.name)
    return { kind: 'deny', reason: 'denied by test hook' }
}, { prepend: true })

// Simulate what the native executor pipeline does: fire on a scoped carrier
// Create a child context with a scope tag (like an agent scope)
const scopedChild = root.extend({})

// Fire the event on the scoped carrier like pipeline.js does
const carrier = scopeTarget(root.tools, 'agent-1')
console.log('[test] scopeOf(root):', scopeOf(root))
console.log('[test] scopeOf(scopedChild):', scopeOf(scopedChild))

try {
    gate = await root.waterfall(carrier, 'tools/pre-execute', { name: 'web_search' }, () => Promise.resolve({ kind: 'allow' }))
    console.log('[test] gate result:', JSON.stringify(gate))
} catch (e) {
    console.log('[test] error:', e.message)
}

console.log('[test] hookFired:', hookFired, 'callCount:', hookCallCount)
if (hookFired && gate && gate.kind === 'deny') {
    console.log('[test] PASS: hook fired and returned deny')
} else if (!hookFired) {
    console.log('[test] FAIL: hook did not fire')
} else {
    console.log('[test] FAIL: hook fired but returned wrong decision:', gate?.kind)
}
