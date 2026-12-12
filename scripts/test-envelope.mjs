import assert from 'node:assert'
import {
  ENVELOPE_SCHEMA,
  parseEnvelopeArguments,
  renderHelp,
  hasRequiredParameters,
  extractFirstSentence,
} from '../lib/envelope.js'

let failures = 0
const check = (label, fn) => {
  try {
    fn()
    console.log(`PASS ${label}`)
  } catch (error) {
    failures += 1
    console.log(`FAIL ${label}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

check('ENVELOPE_SCHEMA is an object schema with run/help enum', () => {
  assert.equal(ENVELOPE_SCHEMA.type, 'object')
  const props = ENVELOPE_SCHEMA.properties
  assert.deepEqual(props.operation.enum, ['run', 'help'])
  assert.equal(props.operation.required, true)
  assert.equal(props.parameters.type, 'object')
  assert.deepEqual(ENVELOPE_SCHEMA.required, ['operation'])
})

check('parseEnvelopeArguments: run passes parameters through', () => {
  const parsed = parseEnvelopeArguments({ operation: 'run', parameters: { path: '/tmp' } })
  assert.equal(parsed.operation, 'run')
  assert.deepEqual(parsed.parameters, { path: '/tmp' })
})

check('parseEnvelopeArguments: run without parameters leaves them undefined', () => {
  const parsed = parseEnvelopeArguments({ operation: 'run' })
  assert.equal(parsed.operation, 'run')
  assert.equal(parsed.parameters, undefined)
})

check('parseEnvelopeArguments: help ignores parameters', () => {
  const parsed = parseEnvelopeArguments({ operation: 'help', parameters: { x: 1 } })
  assert.equal(parsed.operation, 'help')
})

check('parseEnvelopeArguments: JSON string parameters are parsed', () => {
  const parsed = parseEnvelopeArguments({ operation: 'run', parameters: '{"path":"/tmp"}' })
  assert.deepEqual(parsed.parameters, { path: '/tmp' })
})

check('parseEnvelopeArguments: rejects unknown operation', () => {
  assert.throws(() => parseEnvelopeArguments({ operation: 'bogus' }), /Invalid operation "bogus"/)
})

check('parseEnvelopeArguments: rejects missing operation', () => {
  assert.throws(() => parseEnvelopeArguments({}), /Invalid operation "undefined"/)
})

check('parseEnvelopeArguments: rejects non-object arguments', () => {
  assert.throws(() => parseEnvelopeArguments('run'), /Envelope arguments must be an object/)
})

check('parseEnvelopeArguments: rejects malformed JSON string', () => {
  assert.throws(
    () => parseEnvelopeArguments({ operation: 'run', parameters: '{bad' }),
    /Could not parse "parameters" as JSON/,
  )
})

check('parseEnvelopeArguments: rejects JSON string that is an array', () => {
  assert.throws(
    () => parseEnvelopeArguments({ operation: 'run', parameters: '[1,2]' }),
    /"parameters" must be a JSON object/,
  )
})

check('hasRequiredParameters reflects the schema', () => {
  assert.equal(hasRequiredParameters({ required: ['path'] }), true)
  assert.equal(hasRequiredParameters({}), false)
  assert.equal(hasRequiredParameters(undefined), false)
})

check('renderHelp includes name, description, schema and example', () => {
  const help = renderHelp('web_search', 'Search the web.', { type: 'object', properties: { q: { type: 'string' } } })
  assert.ok(help.includes('web_search'))
  assert.ok(help.includes('Search the web.'))
  assert.ok(help.includes('"q"'))
  assert.ok(help.includes('{"operation": "run"'))
})

check('extractFirstSentence trims at first sentence', () => {
  assert.equal(extractFirstSentence('Do X. More text.'), 'Do X.')
  assert.equal(extractFirstSentence('No period here'), '')
})

if (failures > 0) {
  console.error(`\n${failures} test(s) failed`)
  process.exit(1)
}
console.log('\nAll envelope tests passed')