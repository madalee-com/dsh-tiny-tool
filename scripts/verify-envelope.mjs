import assert from 'node:assert'
import { TinyToolEngine } from '../lib/engine.js'

// Behavioral check for the call-time envelope rewrite: projecting definitions
// through the engine wraps managed tools (trimmed description + {operation,
// parameters}); exempt/keep-the-basics tools keep their full schema; the
// execute wrapper forwards run params.

const searchSchema = { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] }
const exemptSchema = { type: 'object', properties: { a: { type: 'string' } }, required: ['a'] }

const defs = [
  { name: 'web_search', description: 'Search the web. Extra detail here.', parameters: searchSchema, execute: async (args) => `ran:${args.query}` },
  { name: 'dtt_exempt', description: 'Exempted tool.', parameters: exemptSchema, execute: async (args) => `exempt:${args.a}` },
  { name: 'bash', description: 'Run a bash command.', parameters: exemptSchema, execute: async () => 'bash' },
]

const ctx = { tools: { definitions: () => defs }, on: () => {} }
const engine = new TinyToolEngine(ctx, { keepTheBasics: true, exemptTools: ['dtt_exempt'] })

const projected = ctx.tools.definitions()

let ok = true
const check = (label, cond) => {
  console.log(cond ? 'OK:' : 'FAIL:', label)
  if (!cond) ok = false
}

const search = projected.find(t => t.name === 'web_search')
const exempt = projected.find(t => t.name === 'dtt_exempt')
const bash = projected.find(t => t.name === 'bash')

check('search description trimmed', search.description === 'Search the web.')
check('search parameters is envelope', !!search.parameters.properties.operation && !!search.parameters.properties.parameters)
check('exempt description untouched', exempt.description === 'Exempted tool.')
check('exempt parameters untouched', JSON.stringify(exempt.parameters) === JSON.stringify(exemptSchema))
check('bash (keepTheBasics) untouched', JSON.stringify(bash.parameters) === JSON.stringify(exemptSchema))

const help = await search.execute({ operation: 'help' }, {})
check('help returns full description', help.includes('Search the web. Extra detail here.'))
check('help includes run example', help.includes('{"operation": "run"'))

const run = await search.execute({ operation: 'run', parameters: { query: 'x' } }, {})
check('run forwards params', run === 'ran:x')

let threw = false
let msg = ''
try { await search.execute({ operation: 'run' }, {}) } catch (err) { threw = true; msg = String(err) }
check('missing params throws', threw)
check('error message points to run + parameters', msg.includes('run'))
check('error message includes full help', msg.includes('Parameters:'))

let threwEmpty = false
let msgEmpty = ''
try { await search.execute({ operation: 'run', parameters: {} }, {}) } catch (err) { threwEmpty = true; msgEmpty = String(err) }
check('empty params throws', threwEmpty)
check('empty params error points to run + parameters', msgEmpty.includes('run'))
check('empty params error includes full help', msgEmpty.includes('Parameters:'))

// hide-tools projection checks (fresh defs, fresh engine)
const hideDefs = [
  { name: 'web_search', description: 'Search the web. Extra.', parameters: searchSchema, execute: async () => 'w' },
  { name: 'gitea_list', description: 'List repos.', parameters: exemptSchema, execute: async () => 'g' },
  { name: 'bash', description: 'Run a command.', parameters: exemptSchema, execute: async () => 'b' },
  { name: 'keep_me', description: 'Stay exempt.', parameters: exemptSchema, execute: async () => 'k' },
]
const hideCtx = { tools: { definitions: () => hideDefs }, on: () => {} }
new TinyToolEngine(hideCtx, {
  keepTheBasics: true,
  exemptTools: ['gitea_list', 'keep_me'],
  hideTools: ['web_search', 'gitea_list'],
  hidePatterns: ['^bash$'],
})
const hideProjected = hideCtx.tools.definitions()
check('hideTools removes exact name', !hideProjected.some(t => t.name === 'web_search'))
check('hidePatterns removes match', !hideProjected.some(t => t.name === 'bash'))
check('hidden beats exempt', !hideProjected.some(t => t.name === 'gitea_list'))
check('hidden beats keepTheBasics', !hideProjected.some(t => t.name === 'bash'))
check('unhidden exempt keeps full schema', hideProjected.some(t => t.name === 'keep_me' && JSON.stringify(t.parameters) === JSON.stringify(exemptSchema)))
check('hidden tool still executable by name', hideDefs.some(t => t.name === 'web_search'))

// invalid pattern is ignored, not fatal
const badCtx = { tools: { definitions: () => [...defs] }, on: () => {} }
new TinyToolEngine(badCtx, { hidePatterns: ['[invalid('] })
check('invalid pattern does not throw', badCtx.tools.definitions().length > 0)

// Loose schemas: properties declared but no `required` — an empty run must
// surface usage instead of reaching the proxied tool.
const looseSchema = { type: 'object', properties: { handoff_id: { type: 'string' } } }
const looseDefs = [
  { name: 'loose_tool', description: 'Loose.', parameters: looseSchema, execute: async (args) => `loose:${JSON.stringify(args)}` },
  { name: 'noargs_tool', description: 'No args.', parameters: { type: 'object' }, execute: async () => 'noargs-ok' },
]
const looseCtx = { tools: { definitions: () => looseDefs }, on: () => {} }
new TinyToolEngine(looseCtx, { keepTheBasics: false })
const looseProjected = looseCtx.tools.definitions()
const loose = looseProjected.find(t => t.name === 'loose_tool')
const noargs = looseProjected.find(t => t.name === 'noargs_tool')

let looseThrew = false
let looseMsg = ''
try { await loose.execute({ operation: 'run' }, {}) } catch (err) { looseThrew = true; looseMsg = String(err) }
check('loose schema: run without params throws', looseThrew)
check('loose schema: error includes full help', looseMsg.includes('Parameters:'))
check('loose schema: run with params forwards', (await loose.execute({ operation: 'run', parameters: { handoff_id: 'h1' } }, {})) === 'loose:{"handoff_id":"h1"}')
check('no-arg tool: empty run forwards', (await noargs.execute({ operation: 'run' }, {})) === 'noargs-ok')

console.log(ok ? '\nRESULT: PASS' : '\nRESULT: FAIL')
process.exit(ok ? 0 : 1)
