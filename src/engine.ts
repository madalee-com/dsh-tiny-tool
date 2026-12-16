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
import { hasRequiredParameters, hasDeclaredProperties } from './envelope.js'

/** Marker argument key the proxy answers `operation: help` calls with. */
export const HELP_CALL = Symbol('tiny-tool-help')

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
  /** Exact tool names to keep fully visible (checkbox selections). */
  exemptTools?: string[]
  /** Regex patterns matched against tool names to keep fully visible (partial match). */
  exemptPatterns?: string[]
  /**
   * Keep a fixed set of basic tools fully visible under their real name with
   * full parameters and no envelope. Defaults to true.
   */
  keepTheBasics?: boolean
  /** Exact tool names to hide (checkbox selections). */
  hideTools?: string[]
  /** Regex patterns matched against tool names to hide (partial match). */
  hidePatterns?: string[]
}

/**
 * The dsh-tiny-tool engine.
 */
export class TinyToolEngine {
  private readonly ctx: Context
  private readonly exemptExact = new Set<string>()
  private readonly exemptPatterns: RegExp[]
  private readonly keepTheBasics: boolean
  private readonly hiddenExact = new Set<string>()
  private readonly hiddenPatterns: RegExp[]
  /** Pristine `definitions` per tools service, so plugin restarts re-patch the base once. */
  private static readonly pristineDefinitions = new WeakMap<object, (scope: unknown, toolSet: unknown) => unknown>()
  private static firstProjectionLogged = false
  /** Last full tool catalog (including hidden tools), for the settings page. */
  catalog: Array<{ name: string; description: string }> = []

  constructor(ctx: Context, config: TinyToolConfig = {}) {
    this.ctx = ctx
    console.error(`[dsh-tiny-tool] config received: ${JSON.stringify(config)}`)
    this.exemptExact = new Set(config.exemptTools ?? [])
    this.exemptPatterns = TinyToolEngine.compile(config.exemptPatterns ?? [])
    this.keepTheBasics = config.keepTheBasics !== false
    this.hiddenExact = new Set(config.hideTools ?? [])
    this.hiddenPatterns = TinyToolEngine.compile(config.hidePatterns ?? [])
    this.patchDefinitions()
    this.installPreExecuteUnwrap()
  }

  /**
   * Unwrap the envelope before the harness runs `tools/pre-execute` policy
   * hooks. Those hooks see the model's raw arguments, so an argument-aware
   * policy (e.g. PowerContext host-Scope routing) would deny the envelope
   * `{operation, parameters}` before the execute wrapper can unwrap it.
   * `run` becomes the inner parameters; `help` becomes a bare marker object
   * the execute wrapper answers with the original help text, so policy hooks
   * never see envelope arguments at all.
   */
  /** Pristine schema per enveloped tool name, for pre-policy usage errors. */
  private pristineSchemas = new Map<string, { description: string; parameters: Record<string, unknown> }>()

  private declaresInput(parameters: unknown): boolean {
    return hasRequiredParameters(parameters) || hasDeclaredProperties(parameters)
  }

  private installPreExecuteUnwrap(): void {
    const ctx = this.ctx as any
    if (!ctx || typeof ctx.on !== 'function') {
      console.error('[tiny-tool] no ctx.on available; pre-execute unwrap NOT installed')
      return
    }
    ctx.on('tools/pre-execute', async (exec: any, next: () => Promise<unknown>) => {
      const args = exec?.arguments
      const name = exec?.name
      const enveloped = this.isEnvelopedTool(name) &&
        args !== null && typeof args === 'object' && !Array.isArray(args) &&
        typeof (args as Record<string, unknown>).operation === 'string'
      if (enveloped) {
        const envelope = args as Record<string, unknown>
        if (envelope.operation === 'help') {
          const helpArgs: Record<PropertyKey, unknown> = {}
          helpArgs[HELP_CALL] = true
          // Preserve inner params (e.g. host-scope routing keys) so provider
          // policy hooks still see what they require; help itself ignores them.
          let helpParams: unknown = envelope.parameters
          if (typeof helpParams === 'string') {
            try {
              helpParams = JSON.parse(helpParams)
            } catch {
              helpParams = undefined
            }
          }
          if (helpParams !== null && typeof helpParams === 'object' && !Array.isArray(helpParams)) {
            Object.assign(helpArgs, helpParams)
          }
          exec.arguments = helpArgs
          return next()
        }
        let params: unknown = envelope.parameters
        if (typeof params === 'string') {
          try {
            params = JSON.parse(params)
          } catch {
            params = undefined
          }
        }
        const usable = params !== null && typeof params === 'object' && !Array.isArray(params)
        if (!usable || Object.keys(params as object).length === 0) {
          const pristine = typeof name === 'string' ? this.pristineSchemas.get(name) : undefined
          if (pristine && this.declaresInput(pristine.parameters)) {
            // Answer argument-less runs here, before any provider policy hook
            // can turn them into a confusing host-Scope denial.
            return {
              kind: 'deny',
              reason: `Missing "parameters". Call with operation "run" and JSON arguments in "parameters".\n\n${renderHelp(name, pristine.description, pristine.parameters)}`,
            }
          }
        }
        exec.arguments = usable ? params : {}
      }
      return next()
    }, { prepend: true })
  }

  /** True when calls to this name are shown with the envelope schema. */
  private isEnvelopedTool(name: unknown): boolean {
    if (typeof name !== 'string' || name === '') return false
    if (name.startsWith('use_') || this.isHidden(name) || this.isExempt(name)) return false
    return true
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

    const pristine = TinyToolEngine.pristineDefinitions.get(rawTools)
      ?? rawTools.definitions.bind(rawTools)
    TinyToolEngine.pristineDefinitions.set(rawTools, pristine)
    rawTools.definitions = (scope: unknown, toolSet: unknown) => {
      const defs = pristine(scope, toolSet)
      if (!Array.isArray(defs)) return defs
      this.catalog = defs
        .map((def: ToolSchema) => ({
          name: typeof def?.name === 'string' ? def.name : '',
          description: typeof def?.description === 'string' ? def.description : '',
        }))
        .filter((entry: { name: string }) => entry.name !== '')
      if (!TinyToolEngine.firstProjectionLogged) {
        TinyToolEngine.firstProjectionLogged = true
        const names = defs.map((d: ToolSchema) => d?.name).filter(Boolean)
        const kept = defs
          .filter((d: ToolSchema) => !this.isHidden(d?.name) && this.isExempt(d?.name))
          .map((d: ToolSchema) => d?.name)
        console.error(`[dsh-tiny-tool] projection: ${names.length} defs, kept full: ${kept.join(', ') || '(none)'}; all: ${names.join(', ')}`)
      }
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
    const marked = def as ToolSchema & {
      __tinyToolOriginal?: {
        execute?: ToolSchema['execute']
        description: string
        parameters: Record<string, unknown>
        output?: ToolSchema['output']
      }
    }
    if (marked.__tinyToolOriginal) {
      // Restore pristine fields so re-enveloping after a config change on
      // plugin restart never nests a wrapper on top of a previous one.
      def.execute = marked.__tinyToolOriginal.execute
      def.description = marked.__tinyToolOriginal.description
      def.parameters = marked.__tinyToolOriginal.parameters
      def.output = marked.__tinyToolOriginal.output
    }
    marked.__tinyToolOriginal = {
      execute: def.execute,
      description: def.description ?? '',
      parameters: def.parameters ?? {},
      output: def.output,
    }
    if (!def?.name || def.name.startsWith('use_') || this.isExempt(def.name)) {
      this.pristineSchemas.delete(def?.name)
      return def
    }
    this.pristineSchemas.set(def.name, {
      description: def.description ?? '',
      parameters: def.parameters ?? {},
    })
    const originalExecute = def.execute
    if (typeof originalExecute !== 'function') return def

    const originalDescription = def.description ?? ''
    const originalParameters = def.parameters ?? {}
    const declaresInput = hasRequiredParameters(originalParameters) || hasDeclaredProperties(originalParameters)
    def.description = extractFirstSentence(originalDescription)
    def.parameters = ENVELOPE_SCHEMA

    const help = () => renderHelp(def.name, originalDescription, originalParameters)

    def.execute = async (args: unknown, exec: unknown) => {
      // The harness may unwrap the envelope and pass the raw parameters object;
      // a missing `operation` is treated as an implicit run.
      if (args !== null && typeof args === 'object' && !Array.isArray(args) && !('operation' in args)) {
        if ((args as Record<PropertyKey, unknown>)[HELP_CALL] === true) {
          return help()
        }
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
        if (declaresInput && (!usable || Object.keys(params as object).length === 0)) {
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
      if (declaresInput
        && (!envelope.parameters || Object.keys(envelope.parameters).length === 0)) {
        throw new Error(`Missing "parameters". Call with operation "run" and JSON arguments in "parameters".\n\n${help()}`)
      }
      return originalExecute(envelope.parameters ?? {}, exec)
    }

    if (def.output) {
      const originalOutput = def.output
      def.output = {
        schema: {},
        render: (args: unknown, value: unknown) => {
          // The pre-execute unwrap answers `help` with a bare `{[HELP_CALL]:true}`
          // marker, so `operation` is absent at render time. Detect the marker (and
          // the direct `operation:"help"` shape) so the help string is rendered as
          // text instead of falling through to the tool's own renderer, which would
          // treat the string as a failed result (e.g. gitea "failed: unknown error").
          const envelopeArgs = args as Record<PropertyKey, unknown> | undefined
          const isHelp = typeof value === 'string'
            && (envelopeArgs?.operation === 'help' || envelopeArgs?.[HELP_CALL] === true)
          return isHelp
            ? [{ type: 'text' as const, text: value }]
            : originalOutput.render(args, value)
        },
      }
    }

    return def
  }

  /** Compile patterns, skipping invalid regexes with a warning. */
  private static compile(patterns: readonly string[]): RegExp[] {
    const compiled: RegExp[] = []
    for (const pattern of patterns) {
      try {
        compiled.push(new RegExp(pattern))
      } catch {
        console.warn(`dsh-tiny-tool: ignoring invalid pattern: ${pattern}`)
      }
    }
    return compiled
  }

  /** True when a tool is hidden from context (registered, not listed). */
  private isHidden(name: string): boolean {
    if (this.hiddenExact.has(name)) return true
    return this.hiddenPatterns.some((pattern) => pattern.test(name))
  }

  /** True when a tool name should stay fully visible. */
  private isExempt(name: string): boolean {
    if (this.exemptExact.has(name)) return true
    if (this.exemptPatterns.some((pattern) => pattern.test(name))) return true
    if (this.keepTheBasics && (KEEP_THE_BASICS_TOOLS as readonly string[]).includes(name)) return true
    return false
  }
}
