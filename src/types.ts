import { type SavedCamera } from './mariner/cameraState';

export interface MarinerOptions {
  /** The diagram, in Mariner's text format. */
  source: string;
  /** The Mariner renderer to draw with, or '' for the diagram's own. */
  renderer: string;
  /** The view to open at. Without one that is the diagram header's, or else the one that fits the panel. */
  camera?: SavedCamera;
}
