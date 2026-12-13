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
import { Context } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
import { TinyToolEngine, type TinyToolConfig } from './engine.js';
export declare const name = "dsh-tiny-tool";
export declare const inject: string[];
/** Settings namespace for plugin configuration. */
export declare const TINY_TOOL_SETTINGS_NS = "tiny-tool-config";
/** Schema for the tiny-tool configuration. */
export declare const TinyToolConfigSchema: z<Schemastery.ObjectS<NoInfer<{
    exemptTools: z<string[], string[], "plain">;
    exemptPrefixes: z<string[], string[], "plain">;
    keepTheBasics: z<boolean, boolean, "defined">;
    hideTools: z<string[], string[], "defined">;
    hideToolsPatterns: z<string[], string[], "defined">;
}>>, Schemastery.ObjectT<NoInfer<{
    exemptTools: z<string[], string[], "plain">;
    exemptPrefixes: z<string[], string[], "plain">;
    keepTheBasics: z<boolean, boolean, "defined">;
    hideTools: z<string[], string[], "defined">;
    hideToolsPatterns: z<string[], string[], "defined">;
}>>, "plain">;
/**
 * Apply the plugin: envelope every managed tool definition in place (trimmed
 * description, uniform run/help parameters, forwarding execute), and register
 * settings for UI config.
 * @param ctx - the plugin context.
 * @param config - plugin configuration (see TinyToolConfig).
 * @returns the engine instance.
 */
export declare function apply(ctx: Context, config?: TinyToolConfig): TinyToolEngine;
//# sourceMappingURL=index.d.ts.map