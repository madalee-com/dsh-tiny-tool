/**
 * dsh-tiny-tool: slim every non-exempt tool schema in the model-visible system
 * prompt down to a trimmed description plus a uniform
 * `{ operation: run|help, parameters }` envelope. `run` forwards the JSON
 * parameters to the real tool; `help` returns the original description and
 * parameter list.
 *
 * Configurable via settings namespace `tiny-tool-config`.
 *
 * @module dsh-tiny-tool
 */

import { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import { TinyToolEngine, type TinyToolConfig } from './engine.js'

export const name = 'dsh-tiny-tool'
export const inject = ['tools']

/** Settings namespace for plugin configuration. */
export const TINY_TOOL_SETTINGS_NS = 'tiny-tool-config'

/** Schema for the tiny-tool configuration. */
export const TinyToolConfigSchema = z.object({
  exemptTools: z.array(z.string()),
  exemptPrefixes: z.array(z.string()),
  keepTheBasics: z.boolean().default(true),
  hideTools: z.array(z.string()).default([]),
  hideToolsPatterns: z.array(z.string()).default([]),
}).loose()

/**
 * Apply the plugin: envelope every managed tool definition in place (trimmed
 * description, uniform run/help parameters, forwarding execute), and register
 * settings for UI config.
 * @param ctx - the plugin context.
 * @param config - plugin configuration (see TinyToolConfig).
 * @returns the engine instance.
 */
export function apply(ctx: Context, config: TinyToolConfig = {}) {
  const engine = new TinyToolEngine(ctx, config)

  // Register settings namespace for UI configuration
  ctx.inject(['settings'], (settingsCtx: any) => {
    settingsCtx.settings?.register?.(
      TINY_TOOL_SETTINGS_NS,
      TinyToolConfigSchema,
      { base: {} }
    )
  })

  return engine
}