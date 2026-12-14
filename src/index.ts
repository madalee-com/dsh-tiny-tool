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
  exemptPatterns: z.array(z.string()).default([]),
  keepTheBasics: z.boolean().default(true),
  hideTools: z.array(z.string()).default([]),
  hideToolsPatterns: z.array(z.string()).default([]),
  hidePatterns: z.array(z.string()).default([]),
}).loose().volatile() as z<TinyToolConfig>

function readField(source: Record<string, unknown>, key: string): unknown {
  const field = source[key]
  if (field !== null && typeof field === 'object' && typeof (field as { get?: unknown }).get === 'function') {
    try {
      const value = (field as { get: () => unknown }).get()
      return value === undefined ? undefined : value
    } catch {
      return undefined
    }
  }
  return field
}

/**
 * The runtime hands `apply` a schema-backed config object: either a reactive
 * proxy exposing `.get()` for the whole snapshot, or per-field accessors.
 * Normalize to a plain snapshot so the engine reads concrete values.
 */
function normalizeConfig(config: unknown): TinyToolConfig {
  const cfg = config as Record<string, unknown> | null
  let raw: Record<string, unknown> = {}
  if (cfg && typeof cfg === 'object' && typeof (cfg as { get?: unknown }).get === 'function') {
    try {
      const whole = (cfg as { get: () => unknown }).get()
      if (whole !== null && typeof whole === 'object') raw = whole as Record<string, unknown>
    } catch {
      // fall through to direct field reads
    }
  }
  if (!Object.keys(raw).length && cfg && typeof cfg === 'object') raw = cfg
  const get = (key: string, fallback: unknown): unknown => {
    const value = readField(raw, key)
    if (value === undefined && cfg && typeof cfg === 'object' && cfg !== raw) {
      const direct = readField(cfg, key)
      if (direct !== undefined) return direct
    }
    return value === undefined ? fallback : value
  }
  return {
    exemptTools: get('exemptTools', []) as string[],
    exemptPrefixes: get('exemptPrefixes', []) as string[],
    keepTheBasics: get('keepTheBasics', true) as boolean,
    hideTools: get('hideTools', []) as string[],
    hideToolsPatterns: get('hideToolsPatterns', []) as string[],
    hidePatterns: get('hidePatterns', []) as string[],
    exemptPatterns: get('exemptPatterns', []) as string[],
  }
}

export function apply(ctx: Context, config: TinyToolConfig = {}) {
  const raw = (config ?? {}) as Record<string, unknown>
  const snapshot = normalizeConfig(config)
  console.error(
    `[dsh-tiny-tool] apply: rawKeys=${Object.keys(raw).join(',')} snapshot=${JSON.stringify(snapshot)}`,
  )
  const engine = new TinyToolEngine(ctx, snapshot)
  provideTinyToolRemote(ctx, engine)
  return engine
}
