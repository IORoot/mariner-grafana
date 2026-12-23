import { formattedValueToString, getRawDisplayProcessor, type GrafanaTheme2 } from '@grafana/data';
import { type LiveBatch } from 'mariner-js';
import { toLiveBatch } from './liveBatch';
import { type BindingResult } from './mapBindings';
import { thresholdColours } from './thresholds';

/** Everything the diagram shows beyond its source. */
export interface LiveState {
  readonly values: LiveBatch;
  /** The colour of each object that does not keep the diagram's own, as #rrggbb. Mariner ignores other formats. */
  readonly colours: ReadonlyMap<string, string>;
}

/** A mid grey, which shows up on light and dark backgrounds. */
export const NO_DATA_COLOUR = '#8e8e8e';

interface LiveStateOptions {
  noDataText?: string;
  /** The theme that gives threshold colours their exact shade. Without it, thresholds do not colour anything. */
  thresholdTheme?: GrafanaTheme2;
}

export function toLiveState(
  results: readonly BindingResult[],
  { noDataText = 'no data', thresholdTheme }: LiveStateOptions = {}
): LiveState {
  const values = toLiveBatch(
    results.map((result) => ({
      objectId: result.binding.objectId,
      metric: result.binding.metric,
      text: result.state === 'value' ? format(result) : noDataText,
    }))
  );

  // An object is only neutral when nothing is known about it.
  const withData = new Set(results.flatMap(({ state, binding }) => (state === 'value' ? binding.objectId : [])));
  const colours = thresholdTheme ? thresholdColours(results, thresholdTheme) : new Map<string, string>();
  for (const { binding } of results) {
    if (!withData.has(binding.objectId)) {
      colours.set(binding.objectId, NO_DATA_COLOUR);
    }
  }
  return { values, colours };
}

const format = ({ field, value }: Extract<BindingResult, { state: 'value' }>): string =>
  formattedValueToString((field.display ?? getRawDisplayProcessor())(value));
