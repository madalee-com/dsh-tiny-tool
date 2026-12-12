import type { Context } from '@deepseek-ai/cordis';
export type ToolSchema = {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
    execute?: (args: unknown, exec: unknown) => Promise<unknown>;
};
export interface TinyToolConfig {
    /** Tool names to keep fully visible (no envelope). */
    exemptTools?: string[];
    /** Tool name prefixes to keep fully visible (e.g. ['mnemon_']). */
    exemptPrefixes?: string[];
    /**
     * Keep a fixed set of basic tools fully visible under their real name with
     * full parameters and no envelope. Defaults to true.
     */
    keepTheBasics?: boolean;
}
/**
 * The dsh-tiny-tool engine.
 */
export declare class TinyToolEngine {
    private readonly ctx;
    private readonly exemptTools;
    private readonly exemptPrefixes;
    private readonly keepTheBasics;
    /** Names of definitions already enveloped this session. */
    private readonly enveloped;
    constructor(ctx: Context, config?: TinyToolConfig);
    /**
     * Access the raw (unwrapped) ToolsService through the traceable proxy and
     * envelope every managed definition in place: trimmed description, envelope
     * parameters, and a run/help interpreter wrapping the original execute.
     */
    private envelopeCatalog;
    /**
     * Replace a definition's presentation and execute in place. The original
     * execute is captured so `run` can forward the parsed parameters to it.
     */
    private envelope;
    /** True when a tool name should stay fully visible. */
    private isExempt;
}
//# sourceMappingURL=engine.d.ts.map