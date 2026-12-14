/**
 * Host remote for the settings page: exposes the live tool catalog so the UI
 * can render one row per tool instead of guessing names from the config.
 */
import type { Context } from '@deepseek-ai/cordis';
import type { TinyToolEngine } from './engine.js';
export declare const REMOTE_NAMESPACE = "tinyTool";
export declare class TinyToolRemote {
    private readonly ctx;
    private readonly engine?;
    constructor(ctx: Context, engine?: TinyToolEngine | undefined);
    /** Every tool this installation exposes, including hidden ones, so the
     * settings page can render a row per tool and un-hide them again. */
    tools(): Array<{
        name: string;
        description: string;
    }>;
}
export declare function provideTinyToolRemote(ctx: Context, engine?: TinyToolEngine): void;
//# sourceMappingURL=remote.d.ts.map