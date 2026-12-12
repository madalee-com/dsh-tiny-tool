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

console.log(ok ? '\nRESULT: PASS' : '\nRESULT: FAIL')
process.exit(ok ? 0 : 1)
