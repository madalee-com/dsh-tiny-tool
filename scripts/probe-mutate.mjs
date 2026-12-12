import { Context } from '@deepseek-ai/cordis'
import { SystemPrompt } from '@deepseek-ai/dsh-system-prompt'
import { SystemPrompt } from '@deepseek-ai/dsh-system-prompt'
import { ToolsService, defineTool } from '@deepseek-ai/dsh-tools'

const ctx = new Context()
await ctx.plugin(SystemPrompt)
await ctx.plugin(SystemPrompt)
await ctx.plugin(ToolsService)
ctx.tools.register(defineTool({
  name: 'mutate_probe',
  description: 'Original description sentence one. Sentence two.',
  parameters: { q: { type: 'string' } },
  output: { schema: { type: 'string' } },
  execute: async () => 'ok',
}))

const def = ctx.tools.get('mutate_probe')
console.log('before:', JSON.stringify(def.parameters))
def.parameters = { type: 'object', properties: { command: { type: 'string' } }, required: ['command'] }
def.description = 'Trimmed.'
console.log('after get:', JSON.stringify(def.parameters), '|', def.description)
const defs = ctx.tools.definitions()
const seen = defs.find((d) => d.name === 'mutate_probe')
console.log('definitions() reflects mutation:', JSON.stringify(seen.parameters), '|', seen.description)
const schemas = ctx.tools.schemas()
const schema = schemas.find((s) => s.name === 'mutate_probe')
console.log('schemas() reflects:', JSON.stringify(schema.parameters))