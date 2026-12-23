import { type LiveBatch } from 'mariner-js';

export interface FormattedMetric {
  objectId: string;
  metric: string;
  /** The value and unit as Grafana formats them. Absent sends nothing for the metric. */
  text?: string;
}

// Mariner draws `up` as a dot rather than text, and the other two as link bandwidth.
const RESERVED_METRICS = new Set(['up', 'bw-up', 'bw-down']);

/** The name a metric has inside Mariner. Use it wherever a view method takes a metric name. */
export function marinerMetricName(metric: string): string {
  return RESERVED_METRICS.has(metric) ? `${metric}:` : metric;
}

/**
 * Builds one update for the view. If two items name the same metric of the same object, the later one wins.
 * Mariner keeps a value until it is replaced or removed, so leaving a metric out does not clear it.
 */
export function toLiveBatch(items: readonly FormattedMetric[]): LiveBatch {
  // Maps, because ids are free text and one such as `constructor` would hit an object's own prototype.
  const objects = new Map<string, Map<string, string>>();
  for (const { objectId, metric, text } of items) {
    if (text === undefined) {
      continue;
    }
    const metrics = objects.get(objectId) ?? new Map<string, string>();
    objects.set(objectId, metrics.set(marinerMetricName(metric), text));
  }
  return Object.fromEntries([...objects].map(([id, metrics]) => [id, Object.fromEntries(metrics)]));
}
