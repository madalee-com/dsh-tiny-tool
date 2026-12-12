import { Context } from '@deepseek-ai/cordis'
import { SystemPrompt } from '@deepseek-ai/dsh-system-prompt'
import { ToolsService, defineTool } from '@deepseek-ai/dsh-tools'

const ctx = new Context()
await ctx.plugin(SystemPrompt)
await ctx.plugin(ToolsService)

const variants = {
  object: {
    operation: { type: 'string', enum: ['run', 'help'], required: true },
    parameters: { type: 'object', additionalProperties: true },
  },
  json: {
    operation: { type: 'string', enum: ['run', 'help'], required: true },
    parameters: { type: 'json' },
  },
}

for (const [name, parameters] of Object.entries(variants)) {
  try {
    const tool = defineTool({ name: `probe_${name}`, description: 'P.', parameters, output: { schema: { type: 'string' } }, execute: async () => 'ok' })
    ctx.tools.register(tool)
    const schema = ctx.tools.schemas().find((s) => s.name === `probe_${name}`)
    console.log(name, 'OK:', JSON.stringify(schema.parameters))
  } catch (error) {
    console.log(name, 'FAIL:', error?.message ?? String(error))
  }
}
