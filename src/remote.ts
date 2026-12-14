/**
 * Host remote for the settings page: exposes the live tool catalog so the UI
 * can render one row per tool instead of guessing names from the config.
 */
import type { Context } from '@deepseek-ai/cordis'
import type { TinyToolEngine } from './engine.js'

const REMOTE_METHODS = '@deepseek-ai/dsh-typert-protocol/remote-methods'
export const REMOTE_NAMESPACE = 'tinyTool'

export class TinyToolRemote {
  constructor(private readonly ctx: Context, private readonly engine?: TinyToolEngine) {}

  /** Every tool this installation exposes, including hidden ones, so the
   * settings page can render a row per tool and un-hide them again. */
  tools(): Array<{ name: string; description: string }> {
    const catalog = this.engine?.catalog
    if (Array.isArray(catalog) && catalog.length > 0) return catalog
    try {
      const schemas = (this.ctx as any).tools?.schemas?.()
      if (!Array.isArray(schemas)) return []
      return schemas
        .map((schema: any) => ({
          name: typeof schema?.name === 'string' ? schema.name : '',
          description: typeof schema?.description === 'string' ? schema.description : '',
        }))
        .filter((entry: { name: string }) => entry.name !== '')
    } catch {
      return []
    }
  }
}

export function provideTinyToolRemote(ctx: Context, engine?: TinyToolEngine): void {
  Object.defineProperty(TinyToolRemote.prototype, REMOTE_METHODS, {
    value: Object.freeze({
      version: 1,
      methods: [Object.freeze({ method: 'tools', invocation: Object.freeze({ kind: 'direct' }) })],
    }),
    enumerable: false,
    configurable: true,
    writable: false,
  })
  const remote = new TinyToolRemote(ctx, engine)
  Reflect.set(remote, 'typertRemote', Object.freeze({
    service: remote,
    serviceKey: REMOTE_NAMESPACE,
    namespace: REMOTE_NAMESPACE,
  }))
  ctx.provide(REMOTE_NAMESPACE, remote)
}
