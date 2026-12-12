import { Context } from '@deepseek-ai/cordis'
import { SystemPrompt } from '@deepseek-ai/dsh-system-prompt'
import { ToolsService, defineTool } from '@deepseek-ai/dsh-tools'

const ctx = new Context()
await ctx.plugin(SystemPrompt)
await ctx.plugin(ToolsService)

const calls = []
ctx.tools.register(defineTool({
  name: 'wrap_probe',
  description: 'Probe tool.',
  parameters: { q: { type: 'string' } },
  output: { schema: { type: 'string' } },
  execute: async (args) => { calls.push(args); return `ran:${args.q}` },
}))

const def = ctx.tools.get('wrap_probe')
console.log('definition identity stable:', ctx.tools.get('wrap_probe') === def)

// Mutate in place: wrap execute
const original = def.execute
def.execute = async (args, exec) => {
  calls.push(['envelope', args])
  if (args?.operation === 'help') return 'help text'
  return original(args.parameters, exec)
}

console.log('definitions() sees mutation:', JSON.stringify(ctx.tools.definitions().find(d => d.name === 'wrap_probe')?.parameters).slice(0, 60))

const r1 = await def.execute({ operation: 'help' }, {})
const r2 = await def.execute({ operation: 'run', parameters: { q: 'x' } }, {})
console.log('help:', r1, '| run:', r2)
console.log('call log:', JSON.stringify(calls))