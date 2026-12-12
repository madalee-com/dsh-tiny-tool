// Spike v2: original tool on host layer; wrapper registered from an injected plugin fiber; which wins per scope?
import { Context } from '@deepseek-ai/cordis'
import { SystemPrompt } from '@deepseek-ai/dsh-system-prompt'
import { ToolsService, defineTool } from '@deepseek-ai/dsh-tools'
import { scopeOf } from '@deepseek-ai/dsh-scope'

const hostCtx = new Context()
await hostCtx.plugin(SystemPrompt)
await hostCtx.plugin(ToolsService)
const agentCtx = hostCtx.extend({ fiber: 'agent' })

const tool = (marker) => defineTool({
  name: 'probe_tool',
  description: 'probe.',
  parameters: { q: { type: 'string' } },
  output: { schema: { type: 'string' } },
  execute: async () => marker,
})

hostCtx.tools.register(tool('host'))

let pluginTools = null
await hostCtx.inject(['tools'], (ctx) => { pluginTools = ctx.tools })
if (!pluginTools) { console.log('[probe] injection failed: ctx.tools unavailable in plugin fiber'); process.exit(1) }

try {
  pluginTools.register(tool('child'))
  console.log('[probe] plugin-layer registration: OK')
} catch (e) {
  console.log('[probe] plugin-layer registration FAILED:', e.message)
}

const run = async (label, ctx) => {
  const def = ctx.tools.get('probe_tool', scopeOf(ctx))
  const result = def ? await def.execute({}, { signal: AbortSignal.timeout(1000) }) : '<none>'
  console.log(`[probe] ${label}: executed=${JSON.stringify(result)}`)
}
await run('global(hostCtx)', hostCtx)
await run('agent scope', agentCtx)
console.log('[probe] done')