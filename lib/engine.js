// dsh-tiny-tool engine: rewrites managed tool definitions in place so every
// non-exempt tool is shown under its real name with a trimmed description and
// a uniform `{ operation: run|help, parameters }` envelope. `run` forwards the
// JSON parameters to the original tool; `help` returns the original description
// and parameter list.
// @module dsh-tiny-tool/engine
import { symbols } from '@deepseek-ai/cordis';
import { ENVELOPE_SCHEMA, parseEnvelopeArguments, renderHelp, hasRequiredParameters, extractFirstSentence, } from './envelope.js';
const KEEP_THE_BASICS_TOOLS = [
    'bash',
    'todo_write',
    'ask_user_question',
    'edit',
    'write',
    'read',
    'present',
    'skill',
    'glob',
    'grep',
];
/**
 * The dsh-tiny-tool engine.
 */
export class TinyToolEngine {
    ctx;
    exemptTools = new Set();
    exemptPrefixes = new Set();
    keepTheBasics;
    /** Names of definitions already enveloped this session. */
    enveloped = new Set();
    constructor(ctx, config = {}) {
        this.ctx = ctx;
        if (config.exemptTools) {
            for (const name of config.exemptTools)
                this.exemptTools.add(name);
        }
        if (config.exemptPrefixes) {
            for (const prefix of config.exemptPrefixes)
                this.exemptPrefixes.add(prefix);
        }
        this.keepTheBasics = config.keepTheBasics !== false;
        this.envelopeCatalog();
        ctx.on('tools/change', () => this.envelopeCatalog());
    }
    /**
     * Access the raw (unwrapped) ToolsService through the traceable proxy and
     * envelope every managed definition in place: trimmed description, envelope
     * parameters, and a run/help interpreter wrapping the original execute.
     */
    envelopeCatalog() {
        const toolsProxy = this.ctx.tools;
        const rawTools = toolsProxy?.[symbols.original] ?? toolsProxy;
        if (!rawTools || typeof rawTools.definitions !== 'function')
            return;
        let defs;
        try {
            defs = rawTools.definitions(undefined);
        }
        catch {
            return; // best-effort; definitions() may fail from a child fiber
        }
        if (!Array.isArray(defs))
            return;
        for (const def of defs) {
            if (!def?.name || def.name.startsWith('use_'))
                continue;
            if (this.isExempt(def.name))
                continue;
            if (this.enveloped.has(def.name))
                continue;
            this.envelope(def);
        }
    }
    /**
     * Replace a definition's presentation and execute in place. The original
     * execute is captured so `run` can forward the parsed parameters to it.
     */
    envelope(def) {
        const name = def.name;
        const originalExecute = def.execute;
        if (typeof originalExecute !== 'function')
            return;
        const originalDescription = def.description ?? '';
        const originalParameters = def.parameters ?? {};
        def.description = extractFirstSentence(originalDescription);
        def.parameters = ENVELOPE_SCHEMA;
        def.execute = async (args, exec) => {
            const envelope = parseEnvelopeArguments(args);
            if (envelope.operation === 'help') {
                return renderHelp(name, originalDescription, originalParameters);
            }
            if (hasRequiredParameters(originalParameters) && !envelope.parameters) {
                throw new Error('Missing "parameters". Call with operation "help" to see the parameter list.');
            }
            return originalExecute(envelope.parameters ?? {}, exec);
        };
        this.enveloped.add(name);
    }
    /** True when a tool name should stay fully visible. */
    isExempt(name) {
        if (this.exemptTools.has(name))
            return true;
        for (const prefix of this.exemptPrefixes) {
            if (name.startsWith(prefix))
                return true;
        }
        if (this.keepTheBasics && KEEP_THE_BASICS_TOOLS.includes(name))
            return true;
        return false;
    }
}
//# sourceMappingURL=engine.js.map