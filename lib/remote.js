const REMOTE_METHODS = '@deepseek-ai/dsh-typert-protocol/remote-methods';
export const REMOTE_NAMESPACE = 'tinyTool';
export class TinyToolRemote {
    ctx;
    constructor(ctx) {
        this.ctx = ctx;
    }
    /** Every tool this installation exposes, with its description. */
    tools() {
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
export function provideTinyToolRemote(ctx) {
    Object.defineProperty(TinyToolRemote.prototype, REMOTE_METHODS, {
        value: Object.freeze({
            version: 1,
            methods: [Object.freeze({ method: 'tools', invocation: Object.freeze({ kind: 'direct' }) })],
        }),
        enumerable: false,
        configurable: true,
        writable: false,
    });
    const remote = new TinyToolRemote(ctx);
    Reflect.set(remote, 'typertRemote', Object.freeze({
        service: remote,
        serviceKey: REMOTE_NAMESPACE,
        namespace: REMOTE_NAMESPACE,
    }));
    ctx.provide(REMOTE_NAMESPACE, remote);
}
//# sourceMappingURL=remote.js.map