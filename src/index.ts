import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import { TinyToolEngine, type TinyToolConfig } from './engine.js'
import { provideTinyToolRemote } from './remote.js'

export const name = 'dsh-tiny-tool'
export const inject = ['tools']

/**
 * Schema for the tiny-tool configuration. The settings page generates its
 * form from this schema under the plugin's entry id (`dsh-tiny-tool`).
 */
export const Config: z<TinyToolConfig> = z.object({
  exemptTools: z.array(z.string()),
  exemptPrefixes: z.array(z.string()),
  keepTheBasics: z.boolean().default(true),
  hideTools: z.array(z.string()).default([]),
  hideToolsPatterns: z.array(z.string()).default([]),
}).loose().volatile() as z<TinyToolConfig>

/**
 * The runtime may hand `apply` a schema-backed config object whose fields are
 * reactive accessors (`.get()`) rather than plain values. Normalize to a plain
 * snapshot so the engine reads concrete values.
 */
function normalizeConfig(config: unknown): TinyToolConfig {
  const raw = (config ?? {}) as Record<string, unknown>
  const get = (key: string, fallback: unknown): unknown => {
    const field = raw[key]
    if (field !== null && typeof field === 'object' && typeof (field as { get?: unknown }).get === 'function') {
      try {
        const value = (field as { get: () => unknown }).get()
        return value === undefined ? fallback : value
      } catch {
        return fallback
      }
    }
    return field === undefined ? fallback : field
  }
  return {
    exemptTools: get('exemptTools', []) as string[],
    exemptPrefixes: get('exemptPrefixes', []) as string[],
    keepTheBasics: get('keepTheBasics', true) as boolean,
    hideTools: get('hideTools', []) as string[],
    hideToolsPatterns: get('hideToolsPatterns', []) as string[],
  }
}

export function apply(ctx: Context, config: TinyToolConfig = {}) {
  const raw = (config ?? {}) as Record<string, unknown>
  const snapshot = normalizeConfig(config)
  console.error(
    `[dsh-tiny-tool] apply: rawKeys=${Object.keys(raw).join(',')} snapshot=${JSON.stringify(snapshot)}`,
  )
  provideTinyToolRemote(ctx)
  return new TinyToolEngine(ctx, snapshot)
}
