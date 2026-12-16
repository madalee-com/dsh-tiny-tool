// Regression tests: the help marker is answered by the execute wrapper, and
// argument-less calls still fail with the usage error instead of passing `{}`
// through to the proxied tool.
const { TinyToolEngine, HELP_CALL } = await import('../lib/engine.js')

let failures = 0
const check = async (label, fn) => {
  try {
    await fn()
    console.log(`PASS ${label}`)
  } catch (error) {
    failures += 1
    console.log(`FAIL ${label}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

let calledWith = null
const defs = [
  {
    name: 'web_search',
    description: 'Search the web.\nMore detail that should never surface.',
    parameters: { type: 'object', properties: { q: { type: 'string' }, limit: { type: 'number' } }, required: ['q'] },
    execute: async (args) => { calledWith = args; return 'ok' },
  },
]
const ctx = { tools: { definitions: () => defs }, on: () => {} }
new TinyToolEngine(ctx, { keepTheBasics: false })
const [projected] = ctx.tools.definitions()

await check('help marker returns original help text', async () => {
  const out = String(await projected.execute({ [HELP_CALL]: true }, {}))
  if (!out.includes('Search the web.')) throw new Error('description missing: ' + out)
  if (!out.includes('More detail')) throw new Error('original description missing: ' + out)
  if (!out.includes('q')) throw new Error('parameters missing: ' + out)
})

await check('argument-less run throws the usage error', async () => {
  let message = ''
  try {
    await projected.execute({}, {})
  } catch (error) {
    message = String(error)
  }
  if (!message.includes('Missing "parameters"')) throw new Error('wrong error: ' + message)
  if (calledWith !== null) throw new Error('tool must not have been called')
})

await check('envelope run forwards original parameters', async () => {
  const out = await projected.execute({ operation: 'run', parameters: { q: 'x' } }, {})
  if (out !== 'ok') throw new Error('wrong result: ' + out)
  if (JSON.stringify(calledWith) !== '{"q":"x"}') throw new Error('wrong args: ' + JSON.stringify(calledWith))
})

if (failures > 0) {
  console.error(`\n${failures} test(s) failed`)
  process.exit(1)
}
console.log('\nAll help-call tests passed')
