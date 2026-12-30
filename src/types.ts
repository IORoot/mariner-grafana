import { type ThresholdsConfig } from '@grafana/data';
import { type ObjectLink } from './links/objectLink';
import { type Binding } from './mapping/binding';
import { type SavedCamera } from './mariner/cameraState';

export interface MarinerOptions {
  /** The diagram, in Mariner's text format. */
  source: string;
  /** The Mariner renderer to draw with, or '' for the diagram's own. */
  renderer: string;
  /** Which series feed which objects. A list, because Grafana merges option changes and would bring back deleted keys. */
  bindings: Binding[];
  /** What a click on an object opens. A list for the same reason. An object opens its first, or else the first for all objects. */
  links: ObjectLink[];
  /** Whether thresholds may colour objects at all. */
  thresholdColours: boolean;
  /** Whether the diagram has its labels, which hold the live values too. */
  showLabels: boolean;
  /** Whether the mouse wheel zooms the diagram. Off, the wheel scrolls the dashboard. Absent in panels saved before it. */
  wheelZoom?: boolean;
  /** The view to open at. Without one that is the diagram header's, or else the one that fits the panel. */
  camera?: SavedCamera;
}

/** What the panel tells its option editors, which cannot see the field config themselves. */
export interface MarinerInstanceState {
  /** The thresholds that apply to each binding, in the order of the bindings. */
  thresholds: Array<ThresholdsConfig | undefined>;
}
