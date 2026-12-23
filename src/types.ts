export interface MarinerOptions {
  /** The diagram, in Mariner's text format. */
  source: string;
  /** The Mariner renderer to draw with, or '' for the diagram's own. */
  renderer: string;
}
