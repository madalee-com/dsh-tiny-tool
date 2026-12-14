import z from '@deepseek-ai/schemastery';
import { TinyToolEngine } from './engine.js';
import { provideTinyToolRemote } from './remote.js';
export const name = 'dsh-tiny-tool';
export const inject = ['tools'];
/**
 * Schema for the tiny-tool configuration. The settings page generates its
 * form from this schema under the plugin's entry id (`dsh-tiny-tool`).
 */
export const Config = z.object({
    exemptTools: z.array(z.string()),
    exemptPrefixes: z.array(z.string()),
    exemptPatterns: z.array(z.string()).default([]),
    keepTheBasics: z.boolean().default(true),
    hideTools: z.array(z.string()).default([]),
    hideToolsPatterns: z.array(z.string()).default([]),
    hidePatterns: z.array(z.string()).default([]),
}).loose().volatile();
function readField(source, key) {
    const field = source[key];
    if (field !== null && typeof field === 'object' && typeof field.get === 'function') {
        try {
            const value = field.get();
            return value === undefined ? undefined : value;
        }
        catch {
            return undefined;
        }
    }
    return field;
}
/**
 * The runtime hands `apply` a schema-backed config object: either a reactive
 * proxy exposing `.get()` for the whole snapshot, or per-field accessors.
 * Normalize to a plain snapshot so the engine reads concrete values.
 */
function normalizeConfig(config) {
    const cfg = config;
    let raw = {};
    if (cfg && typeof cfg === 'object' && typeof cfg.get === 'function') {
        try {
            const whole = cfg.get();
            if (whole !== null && typeof whole === 'object')
                raw = whole;
        }
        catch {
            // fall through to direct field reads
        }
    }
    if (!Object.keys(raw).length && cfg && typeof cfg === 'object')
        raw = cfg;
    const get = (key, fallback) => {
        const value = readField(raw, key);
        if (value === undefined && cfg && typeof cfg === 'object' && cfg !== raw) {
            const direct = readField(cfg, key);
            if (direct !== undefined)
                return direct;
        }
        return value === undefined ? fallback : value;
    };
    return {
        exemptTools: get('exemptTools', []),
        exemptPrefixes: get('exemptPrefixes', []),
        keepTheBasics: get('keepTheBasics', true),
        hideTools: get('hideTools', []),
        hideToolsPatterns: get('hideToolsPatterns', []),
        hidePatterns: get('hidePatterns', []),
        exemptPatterns: get('exemptPatterns', []),
    };
}
export function apply(ctx, config = {}) {
    const raw = (config ?? {});
    const snapshot = normalizeConfig(config);
    console.error(`[dsh-tiny-tool] apply: rawKeys=${Object.keys(raw).join(',')} snapshot=${JSON.stringify(snapshot)}`);
    const engine = new TinyToolEngine(ctx, snapshot);
    provideTinyToolRemote(ctx, engine);
    return engine;
}
//# sourceMappingURL=index.js.map