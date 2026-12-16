/** The envelope schema shown for every enveloped tool. */
export declare const ENVELOPE_SCHEMA: Record<string, unknown>;
export interface EnvelopeArguments {
    operation: 'run' | 'help';
    /** Undefined when the model omitted "parameters"; the engine defaults it. */
    parameters?: Record<string, unknown>;
}
/**
 * Parse the model's envelope arguments. Throws Error with model-facing
 * messages; callers turn those into tool errors.
 */
export declare function parseEnvelopeArguments(args: unknown): EnvelopeArguments;
/** True when the base tool schema declares any input properties. */
export declare function hasDeclaredProperties(parameters: unknown): boolean;
/** True when the base tool schema declares required properties. */
export declare function hasRequiredParameters(parameters: unknown): boolean;
/** Compose the help text returned for `operation: "help"`. */
export declare function renderHelp(name: string, description: string, parameters: unknown): string;
/** First sentence of a description, used for the trimmed tool description. */
export declare function extractFirstSentence(description: string): string;
//# sourceMappingURL=envelope.d.ts.map