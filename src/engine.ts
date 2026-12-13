// dsh-tiny-tool engine: rewrites managed tool definitions at schema-project
// time so every non-exempt tool is shown under its real name with a trimmed
// description and a uniform `{ operation: run|help, parameters }` envelope.
// `run` forwards the JSON parameters to the original tool; `help` returns the
// original description and parameter list.
// @module dsh-tiny-tool/engine

import type { Context } from '@deepseek-ai/cordis'
import { symbols } from '@deepseek-ai/cordis'
import {
  ENVELOPE_SCHEMA,
  parseEnvelopeArguments,
  renderHelp,
  extractFirstSentence,
} from './envelope.js'
import { hasRequiredParameters } from './envelope.js'

export type ToolSchema = {
  name: string
  description: string
  parameters: Record<string, unknown>
  execute?: (args: unknown, exec: unknown) => Promise<unknown>
  output?: { schema: unknown; render: (args: unknown, value: unknown) => unknown }
}

const KEEP_THE_BASICS_TOOLS = [
  'bash',
  'todo_write',
  'ask_user_question',
  'edit',
  'write',
  'read',
  'present',
  'skill',
  'glob',
  'grep',
] as const

export interface TinyToolConfig {
  /** Tool names to keep fully visible (no envelope). */
  exemptTools?: string[]
  /** Tool name prefixes to keep fully visible (e.g. ['mnemon_']). */
  exemptPrefixes?: string[]
  /**
   * Keep a fixed set of basic tools fully visible under their real name with
   * full parameters and no envelope. Defaults to true.
   */
  keepTheBasics?: boolean
  hideTools?: string[]
  hideToolsPatterns?: string[]
}

/**
 * The dsh-tiny-tool engine.
 */
export class TinyToolEngine {
  private readonly ctx: Context
  private readonly exemptTools = new Set<string>()
  private readonly exemptPrefixes = new Set<string>()
  private readonly keepTheBasics: boolean
  private readonly hiddenTools = new Set<string>()
  private readonly hiddenPatterns: RegExp[] = []

  constructor(ctx: Context, config: TinyToolConfig = {}) {
    this.ctx = ctx
    if (config.exemptTools) {
      for (const name of config.exemptTools) this.exemptTools.add(name)
    }
    if (config.exemptPrefixes) {
      for (const prefix of config.exemptPrefixes) this.exemptPrefixes.add(prefix)
    }
    this.keepTheBasics = config.keepTheBasics !== false
    if (config.hideTools) {
      for (const name of config.hideTools) this.hiddenTools.add(name)
    }
    if (config.hideToolsPatterns) {
      for (const pattern of config.hideToolsPatterns) {
        try {
          this.hiddenPatterns.push(new RegExp(pattern))
        } catch {
          console.warn(`dsh-tiny-tool: ignoring invalid hideToolsPatterns entry: ${pattern}`)
        }
      }
    }
    this.patchDefinitions()
  }

  /**
   * Wrap the raw ToolsService's `definitions()` projection (reached through
   * the traceable proxy's `symbols.original`) so every managed definition is
   * enveloped at project time: trimmed description, envelope parameters, and
   * a run/help interpreter wrapping the original execute. Wrapping at call
   * time covers tools registered after plugin load without extra hooks.
   */
  private patchDefinitions(): void {
    const toolsProxy = (this.ctx as any).tools
    const rawTools = toolsProxy?.[symbols.original] ?? toolsProxy
    if (!rawTools || typeof rawTools.definitions !== 'function') return

    const originalDefinitions = rawTools.definitions.bind(rawTools)
    rawTools.definitions = (scope: unknown, toolSet: unknown) => {
      const defs = originalDefinitions(scope, toolSet)
      if (!Array.isArray(defs)) return defs
      return defs
        .filter((def: ToolSchema) => !this.isHidden(def?.name))
        .map((def: ToolSchema) => this.envelope(def))
    }
  }

  /**
   * Envelope one definition in place: the executor reads the same mutated
   * object, so `run` reaches the original tool with its real arguments.
   */
  private envelope(def: ToolSchema): ToolSchema {
    if (!def?.name || def.name.startsWith('use_') || this.isExempt(def.name)) return def
    const originalExecute = def.execute
    if (typeof originalExecute !== 'function') return def

    const originalDescription = def.description ?? ''
    const originalParameters = def.parameters ?? {}
    def.description = extractFirstSentence(originalDescription)
    def.parameters = ENVELOPE_SCHEMA

    const help = () => renderHelp(def.name, originalDescription, originalParameters)

    def.execute = async (args: unknown, exec: unknown) => {
      // The harness may unwrap the envelope and pass the raw parameters object;
      // a missing `operation` is treated as an implicit run.
      if (args !== null && typeof args === 'object' && !Array.isArray(args) && !('operation' in args)) {
        // The harness may unwrap the envelope and pass `{parameters: {...}}`.
        let params: unknown = args
        const raw = (args as Record<string, unknown>).parameters
        if (raw !== undefined && raw !== null) {
          if (typeof raw === 'string') {
            try {
              params = JSON.parse(raw)
            } catch {
              // keep the original args
            }
          } else if (typeof raw === 'object' && !Array.isArray(raw)) {
            params = raw
          }
        }
        const usable = params !== null && typeof params === 'object' && !Array.isArray(params)
        if (hasRequiredParameters(originalParameters) && (!usable || Object.keys(params as object).length === 0)) {
          throw new Error(`Missing "parameters".\n\n${help()}`)
        }
        return originalExecute(params as Record<string, unknown>, exec)
      }
      let envelope
      try {
        envelope = parseEnvelopeArguments(args)
      } catch (err) {
        throw new Error(`${(err as Error).message}\n\n${help()}`)
      }
      if (envelope.operation === 'help') {
        return help()
      }
      if (hasRequiredParameters(originalParameters) && !envelope.parameters) {
        throw new Error(`Missing "parameters". Call with operation "run" and JSON arguments in "parameters".\n\n${help()}`)
      }
      return originalExecute(envelope.parameters ?? {}, exec)
    }

    if (def.output) {
      const originalOutput = def.output
      def.output = {
        schema: {},
        render: (args: unknown, value: unknown) =>
          typeof value === 'string' && (args as { operation?: unknown } | undefined)?.operation === 'help'
            ? [{ type: 'text' as const, text: value }]
            : originalOutput.render(args, value),
      }
    }

    return def
  }

  /** True when a tool is hidden from context (registered, not listed). */
  private isHidden(name: string): boolean {
    if (this.hiddenTools.has(name)) return true
    return this.hiddenPatterns.some((pattern) => pattern.test(name))
  }

  /** True when a tool name should stay fully visible. */
  private isExempt(name: string): boolean {
    if (this.exemptTools.has(name)) return true
    for (const prefix of this.exemptPrefixes) {
      if (name.startsWith(prefix)) return true
    }
    if (this.keepTheBasics && (KEEP_THE_BASICS_TOOLS as readonly string[]).includes(name)) return true
    return false
  }
}
