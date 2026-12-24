export type Aggregation = 'last' | 'mean' | 'max' | 'sum';

/** One row of the binding table: which series feed one metric of one object. */
export interface Binding {
  /** The id of an object or link in the diagram, or `ALL_OBJECTS`. */
  objectId: string;
  /** The series label to match on, e.g. `instance`. */
  labelName: string;
  /** The value that label must have. Empty means the object id, which is all that counts for `ALL_OBJECTS`. */
  labelValue: string;
  /** Only use series from this query. Empty or absent means every query. */
  refId?: string;
  /** The name the value is shown under on the object. It does not select series. */
  metric: string;
  /** How several matching series become one number. Absent means `last`. */
  aggregation?: Aggregation;
  /** With `ALL_OBJECTS`: whether an object without a matching series is marked as having no data. */
  showNoData?: boolean;
  /** The threshold steps whose switch is not at its default. By default only the top step overrides the colour. */
  stepOverrides?: StepOverride[];
}

/** Whether a threshold step gives the object its colour. */
export interface StepOverride {
  /** The value the step starts at. The base step has a name, because Grafana saves neither -Infinity nor null. */
  step: number | 'base';
  on: boolean;
}
