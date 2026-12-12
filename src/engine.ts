// dsh-tiny-tool engine: rewrites managed tool definitions in place so every
// non-exempt tool is shown under its real name with a trimmed description and
// a uniform `{ operation: run|help, parameters }` envelope. `run` forwards the
// JSON parameters to the original tool; `help` returns the original description
// and parameter list.
// @module dsh-tiny-tool/engine

import type { Context } from '@deepseek-ai/cordis'
import { symbols } from '@deepseek-ai/cordis'
import {
  ENVELOPE_SCHEMA,
  parseEnvelopeArguments,
  renderHelp,
  hasRequiredParameters,
  extractFirstSentence,
} from './envelope.js'

export type ToolSchema = {
  name: string
  description: string
  parameters: Record<string, unknown>
  execute?: (args: unknown, exec: unknown) => Promise<unknown>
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
}

/**
 * The dsh-tiny-tool engine.
 */
export class TinyToolEngine {
  private readonly ctx: Context
  private readonly exemptTools = new Set<string>()
  private readonly exemptPrefixes = new Set<string>()
  private readonly keepTheBasics: boolean
  /** Names of definitions already enveloped this session. */
  private readonly enveloped = new Set<string>()

  constructor(ctx: Context, config: TinyToolConfig = {}) {
    this.ctx = ctx
    if (config.exemptTools) {
      for (const name of config.exemptTools) this.exemptTools.add(name)
    }
    if (config.exemptPrefixes) {
      for (const prefix of config.exemptPrefixes) this.exemptPrefixes.add(prefix)
    }
    this.keepTheBasics = config.keepTheBasics !== false
    this.envelopeCatalog()
    // Envelope tools registered after apply().
    ;(ctx.on as any)('tools/change', () => this.envelopeCatalog())
  }

  /**
   * Access the raw (unwrapped) ToolsService through the traceable proxy and
   * envelope every managed definition in place: trimmed description, envelope
   * parameters, and a run/help interpreter wrapping the original execute.
   */
  private envelopeCatalog(): void {
    const toolsProxy = (this.ctx as any).tools
    const rawTools = toolsProxy?.[symbols.original] ?? toolsProxy
    if (!rawTools || typeof rawTools.definitions !== 'function') return

    let defs: unknown
    try {
      defs = rawTools.definitions(undefined)
    } catch {
      return // best-effort; definitions() may fail from a child fiber
    }
    if (!Array.isArray(defs)) return

    for (const def of defs as ToolSchema[]) {
      if (!def?.name || def.name.startsWith('use_')) continue
      if (this.isExempt(def.name)) continue
      if (this.enveloped.has(def.name)) continue
      this.envelope(def)
    }
  }

  /**
   * Replace a definition's presentation and execute in place. The original
   * execute is captured so `run` can forward the parsed parameters to it.
   */
  private envelope(def: ToolSchema): void {
    const name = def.name
    const originalExecute = def.execute
    if (typeof originalExecute !== 'function') return
    const originalDescription = def.description ?? ''
    const originalParameters = def.parameters ?? {}

    def.description = extractFirstSentence(originalDescription)
    def.parameters = ENVELOPE_SCHEMA

    def.execute = async (args: unknown, exec: unknown) => {
      const envelope = parseEnvelopeArguments(args)
      if (envelope.operation === 'help') {
        return renderHelp(name, originalDescription, originalParameters)
      }
      if (hasRequiredParameters(originalParameters) && !envelope.parameters) {
        throw new Error('Missing "parameters". Call with operation "help" to see the parameter list.')
      }
      return originalExecute(envelope.parameters ?? {}, exec)
    }

    this.enveloped.add(name)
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