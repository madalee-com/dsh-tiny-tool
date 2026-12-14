const REMOTE_METHODS = '@deepseek-ai/dsh-typert-protocol/remote-methods';
export const REMOTE_NAMESPACE = 'tinyTool';
export class TinyToolRemote {
    ctx;
    engine;
    constructor(ctx, engine) {
        this.ctx = ctx;
        this.engine = engine;
    }
    /** Every tool this installation exposes, including hidden ones, so the
     * settings page can render a row per tool and un-hide them again. */
    tools() {
        const catalog = this.engine?.catalog;
        if (Array.isArray(catalog) && catalog.length > 0)
            return catalog;
        try {
            const schemas = this.ctx.tools?.schemas?.();
            if (!Array.isArray(schemas))
                return [];
            return schemas
                .map((schema) => ({
                name: typeof schema?.name === 'string' ? schema.name : '',
                description: typeof schema?.description === 'string' ? schema.description : '',
            }))
                .filter((entry) => entry.name !== '');
        }
        catch {
            return [];
        }
    }
}
export function provideTinyToolRemote(ctx, engine) {
    Object.defineProperty(TinyToolRemote.prototype, REMOTE_METHODS, {
        value: Object.freeze({
            version: 1,
            methods: [Object.freeze({ method: 'tools', invocation: Object.freeze({ kind: 'direct' }) })],
        }),
        enumerable: false,
        configurable: true,
        writable: false,
    });
    const remote = new TinyToolRemote(ctx, engine);
    Reflect.set(remote, 'typertRemote', Object.freeze({
        service: remote,
        serviceKey: REMOTE_NAMESPACE,
        namespace: REMOTE_NAMESPACE,
    }));
    ctx.provide(REMOTE_NAMESPACE, remote);
}
//# sourceMappingURL=remote.js.map