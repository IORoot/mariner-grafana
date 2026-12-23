import { parse, ParseError, rendererNames } from 'mariner-js';

/** Why a diagram source cannot be drawn. */
export interface SourceProblem {
  readonly message: string;
  /** Where the mistake is, both counted from 1. Absent if it is not at one spot, as with an unknown renderer. */
  readonly line?: number;
  readonly column?: number;
}

export const toSourceProblem = (error: Error): SourceProblem => {
  if (!(error instanceof ParseError)) {
    return { message: error.message };
  }
  const { message, line, column } = error;
  // Mariner starts the message with the location too.
  const prefix = `${line}:${column}: `;
  return { message: message.startsWith(prefix) ? message.slice(prefix.length) : message, line, column };
};

/** Checks a source without drawing it. `renderer` is the one that is used in place of the diagram's own, if any. */
export const findSourceProblem = async (source: string, renderer?: string): Promise<SourceProblem | undefined> => {
  try {
    const { header } = await parse(source);
    // Mariner only looks at this when it draws.
    if (!renderer && header?.renderer && !rendererNames().includes(header.renderer)) {
      return { message: `Unknown renderer "${header.renderer}"` };
    }
    return undefined;
  } catch (error) {
    return toSourceProblem(error instanceof Error ? error : new Error(String(error)));
  }
};

export const describeProblem = ({ message, line, column }: SourceProblem): string =>
  line === undefined ? message : `Line ${line}, column ${column}: ${message}`;
