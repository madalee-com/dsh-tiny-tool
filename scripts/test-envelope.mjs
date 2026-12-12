// Unit tests for the operation-envelope helper (src/envelope.ts -> lib/envelope.js).
// Run: node scripts/test-envelope.mjs
import assert from 'node:assert'
import {
  ENVELOPE_SCHEMA,
  parseEnvelopeArguments,
  renderHelp,
  extractFirstSentence,
  hasRequiredParameters,
} from '../lib/envelope.js'

let failures = 0
const check = (name, fn) => {
  try {
    fn()
    console.log(`PASS ${name}`)
  } catch (error) {
    failures += 1
    console.log(`FAIL ${name}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

const base = {
  name: 'web_search',
  description: 'Search the web. Extra detail here.',
  parameters: { type: 'object', properties: { queries: { type: 'array', items: { type: 'string' } } }, required: ['queries'] },
  output: { schema: { type: 'string' }, render: () => [{ type: 'text', text: 'rendered' }] },
}

check('ENVELOPE_SCHEMA has required operation enum and parameters object', () => {
  assert.equal(ENVELOPE_SCHEMA.type, 'object')
  assert.deepEqual(ENVELOPE_SCHEMA.properties.operation.enum, ['run', 'help'])
  assert.equal(ENVELOPE_SCHEMA.properties.operation.required, true)
  assert.equal(ENVELOPE_SCHEMA.properties.parameters.type, 'object')
})

check('parseEnvelopeArguments accepts run with object parameters', () => {
  const parsed = parseEnvelopeArguments({ operation: 'run', parameters: { queries: ['x'] } })
  assert.equal(parsed.operation, 'run')
  assert.deepEqual(parsed.parameters, { queries: ['x'] })
})

check('parseEnvelopeArguments defaults missing parameters to {}', () => {
  const parsed = parseEnvelopeArguments({ operation: 'run' })
  assert.deepEqual(parsed.parameters, {})
})

check('parseEnvelopeArguments accepts a JSON string parameters', () => {
  const parsed = parseEnvelopeArguments({ operation: 'run', parameters: '{"queries":["x"]}' })
  assert.deepEqual(parsed.parameters, { queries: ['x'] })
})

check('parseEnvelopeArguments rejects unknown operation', () => {
  assert.throws(
    () => parseEnvelopeArguments({ operation: 'bogus' }),
    { message: 'Invalid operation "bogus". Valid operations: run, help.' },
  )
})

check('parseEnvelopeArguments rejects missing operation', () => {
  assert.throws(
    () => parseEnvelopeArguments({}),
    { message: 'Invalid operation "undefined". Valid operations: run, help.' },
  )
})

check('parseEnvelopeArguments rejects non-object arguments', () => {
  assert.throws(
    () => parseEnvelopeArguments('run'),
    { message: 'Envelope arguments must be an object with "operation".' },
  )
})

check('parseEnvelopeArguments rejects malformed JSON string', () => {
  assert.throws(
    () => parseEnvelopeArguments({ operation: 'run', parameters: '{bad' }),
    (error) =>
      error.message.startsWith('Could not parse "parameters" as JSON:') &&
      error.message.endsWith('Call with operation "help" to see the parameter list.'),
  )
})

check('parseEnvelopeArguments rejects JSON string that is an array', () => {
  assert.throws(
    () => parseEnvelopeArguments({ operation: 'run', parameters: '[1,2]' }),
    { message: '"parameters" must be a JSON object. Call with operation "help" to see the parameter list.' },
  )
})

check('parseEnvelopeArguments rejects array parameters', () => {
  assert.throws(
    () => parseEnvelopeArguments({ operation: 'run', parameters: [1, 2] }),
    { message: '"parameters" must be a JSON object. Call with operation "help" to see the parameter list.' },
  )
})

check('hasRequiredParameters reflects the base schema', () => {
  assert.equal(hasRequiredParameters({ required: ['q'] }), true)
  assert.equal(hasRequiredParameters({}), false)
  assert.equal(hasRequiredParameters(undefined), false)
})

check('renderHelp includes name, full description, schema and example call', () => {
  const help = renderHelp('web_search', base.description, base.parameters)
  assert.ok(help.includes('web_search'))
  assert.ok(help.includes(base.description))
  assert.ok(help.includes('"queries"'))
  assert.ok(help.includes('{"operation": "run"'))
})

process.exit(failures > 0 ? 1 : 0)