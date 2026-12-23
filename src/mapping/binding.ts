export type Aggregation = 'last' | 'mean' | 'max' | 'sum';

/** One row of the binding table: which series feed one metric of one object. */
export interface Binding {
  /** The id of an object or link in the diagram. */
  objectId: string;
  /** The series label to match on, e.g. `instance`. */
  labelName: string;
  /** The value that label must have. Empty means the object id. */
  labelValue: string;
  /** Only use series from this query. Empty or absent means every query. */
  refId?: string;
  /** The name the value is shown under on the object. It does not select series. */
  metric: string;
  /** How several matching series become one number. Absent means `last`. */
  aggregation?: Aggregation;
}
