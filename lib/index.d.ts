import type { Context } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
import { TinyToolEngine, type TinyToolConfig } from './engine.js';
export declare const name = "dsh-tiny-tool";
export declare const inject: string[];
/**
 * Schema for the tiny-tool configuration. The settings page generates its
 * form from this schema under the plugin's entry id (`dsh-tiny-tool`).
 */
export declare const Config: z<TinyToolConfig>;
export declare function apply(ctx: Context, config?: TinyToolConfig): TinyToolEngine;
//# sourceMappingURL=index.d.ts.map