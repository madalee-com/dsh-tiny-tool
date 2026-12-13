/**
 * Host remote for the settings page: exposes the live tool catalog so the UI
 * can render one row per tool instead of guessing names from the config.
 */
import type { Context } from '@deepseek-ai/cordis';
export declare const REMOTE_NAMESPACE = "tinyTool";
export declare class TinyToolRemote {
    private readonly ctx;
    constructor(ctx: Context);
    /** Every tool this installation exposes, with its description. */
    tools(): Array<{
        name: string;
        description: string;
    }>;
}
export declare function provideTinyToolRemote(ctx: Context): void;
//# sourceMappingURL=remote.d.ts.map