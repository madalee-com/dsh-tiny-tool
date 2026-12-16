// Operation-envelope helpers shared by the engine: the model-facing schema,
// argument parsing for `run`/`help`, and the help renderer.
// @module dsh-tiny-tool/engine

/** The envelope schema shown for every enveloped tool. */
export const ENVELOPE_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    operation: { type: 'string', enum: ['run', 'help'], required: true },
    parameters: { type: 'object' },
  },
  required: ['operation'],
}

export interface EnvelopeArguments {
  operation: 'run' | 'help'
  /** Undefined when the model omitted "parameters"; the engine defaults it. */
  parameters?: Record<string, unknown>
}

/**
 * Parse the model's envelope arguments. Throws Error with model-facing
 * messages; callers turn those into tool errors.
 */
export function parseEnvelopeArguments(args: unknown): EnvelopeArguments {
  if (typeof args !== 'object' || args === null || Array.isArray(args)) {
    throw new Error('Envelope arguments must be an object with "operation".')
  }
  const record = args as Record<string, unknown>
  const operation = record.operation
  if (operation !== 'run' && operation !== 'help') {
    throw new Error(`Invalid operation "${String(operation)}". Valid operations: run, help.`)
  }
  const parameters = record.parameters
  if (parameters === undefined || parameters === null) {
    return { operation }
  }
  if (typeof parameters === 'string') {
    let parsed: unknown
    try {
      parsed = JSON.parse(parameters)
    } catch (error) {
      throw new Error(
        `Could not parse "parameters" as JSON: ${(error as Error).message}. Call with operation "help" to see the parameter list.`,
      )
    }
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('"parameters" must be a JSON object. Call with operation "help" to see the parameter list.')
    }
    return { operation, parameters: parsed as Record<string, unknown> }
  }
  if (typeof parameters !== 'object' || Array.isArray(parameters)) {
    throw new Error('"parameters" must be a JSON object. Call with operation "help" to see the parameter list.')
  }
  return { operation, parameters: parameters as Record<string, unknown> }
}

/** True when the base tool schema declares any input properties. */
export function hasDeclaredProperties(parameters: unknown): boolean {
  const props = (parameters as { properties?: unknown } | undefined)?.properties
  return typeof props === 'object' && props !== null && !Array.isArray(props)
    && Object.keys(props).length > 0
}

/** True when the base tool schema declares required properties. */
export function hasRequiredParameters(parameters: unknown): boolean {
  return Array.isArray((parameters as { required?: unknown } | undefined)?.required)
    && ((parameters as { required?: unknown[] }).required?.length ?? 0) > 0
}

/** Compose the help text returned for `operation: "help"`. */
export function renderHelp(name: string, description: string, parameters: unknown): string {
  return [
    name,
    description,
    '',
    'Parameters:',
    JSON.stringify(parameters, null, 2),
    '',
    'Run with: {"operation": "run", "parameters": { ...matching the schema above... }}',
  ].join('\n')
}

/** First sentence of a description, used for the trimmed tool description. */
export function extractFirstSentence(description: string): string {
  const match = description.match(/^([^.*!?]*[.!?])/)
  return match?.[1] ?? ''
}