/**
 * dsh-tiny-tool: slim every non-exempt tool schema in the model-visible system
 * prompt down to a trimmed description plus a uniform
 * `{ operation: run|help, parameters }` envelope. `run` forwards the JSON
 * parameters to the real tool; `help` returns the original description and
 * parameter list.
 *
 * The settings form for the `dsh-tiny-tool` entry is generated from the
 * exported `Config` schema below; the client edits it through the settings
 * service under the entry id namespace.
 *
 * @module dsh-tiny-tool
 */
import { Context } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
import { TinyToolEngine, type TinyToolConfig } from './engine.js';
export declare const name = "dsh-tiny-tool";
export declare const inject: string[];
/**
 * Schema for the tiny-tool configuration. The settings page generates its
 * form from this schema under the plugin's entry id (`dsh-tiny-tool`).
 */
export declare const Config: z<TinyToolConfig>;
/**
 * Apply the plugin: envelope every managed tool definition in place (trimmed
 * description, uniform run/help parameters, forwarding execute) and expose the
 * tool catalog to the settings page.
 * @param ctx - the plugin context.
 * @param config - plugin configuration (see TinyToolConfig).
 * @returns the engine instance.
 */
export declare function apply(ctx: Context, config?: TinyToolConfig): TinyToolEngine;
//# sourceMappingURL=index.d.ts.map