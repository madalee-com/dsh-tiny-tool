import type { Context } from '@deepseek-ai/cordis';
/** Marker argument key the proxy answers `operation: help` calls with. */
export declare const HELP_CALL: unique symbol;
export type ToolSchema = {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
    execute?: (args: unknown, exec: unknown) => Promise<unknown>;
    output?: {
        schema: unknown;
        render: (args: unknown, value: unknown) => unknown;
    };
};
export interface TinyToolConfig {
    /** Exact tool names to keep fully visible (checkbox selections). */
    exemptTools?: string[];
    /** Regex patterns matched against tool names to keep fully visible (partial match). */
    exemptPatterns?: string[];
    /**
     * Keep a fixed set of basic tools fully visible under their real name with
     * full parameters and no envelope. Defaults to true.
     */
    keepTheBasics?: boolean;
    /** Exact tool names to hide (checkbox selections). */
    hideTools?: string[];
    /** Regex patterns matched against tool names to hide (partial match). */
    hidePatterns?: string[];
}
/**
 * The dsh-tiny-tool engine.
 */
export declare class TinyToolEngine {
    private readonly ctx;
    private readonly exemptExact;
    private readonly exemptPatterns;
    private readonly keepTheBasics;
    private readonly hiddenExact;
    private readonly hiddenPatterns;
    /** Pristine `definitions` per tools service, so plugin restarts re-patch the base once. */
    private static readonly pristineDefinitions;
    private static firstProjectionLogged;
    /** Last full tool catalog (including hidden tools), for the settings page. */
    catalog: Array<{
        name: string;
        description: string;
    }>;
    constructor(ctx: Context, config?: TinyToolConfig);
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
    private pristineSchemas;
    private declaresInput;
    private installPreExecuteUnwrap;
    /** True when calls to this name are shown with the envelope schema. */
    private isEnvelopedTool;
    /**
     * Wrap the raw ToolsService's `definitions()` projection (reached through
     * the traceable proxy's `symbols.original`) so every managed definition is
     * enveloped at project time: trimmed description, envelope parameters, and
     * a run/help interpreter wrapping the original execute. Wrapping at call
     * time covers tools registered after plugin load without extra hooks.
     */
    private patchDefinitions;
    /**
     * Envelope one definition in place: the executor reads the same mutated
     * object, so `run` reaches the original tool with its real arguments.
     */
    private envelope;
    /** Compile patterns, skipping invalid regexes with a warning. */
    private static compile;
    /** True when a tool is hidden from context (registered, not listed). */
    private isHidden;
    /** True when a tool name should stay fully visible. */
    private isExempt;
}
//# sourceMappingURL=engine.d.ts.map