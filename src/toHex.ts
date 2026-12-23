import { colorManipulator } from '@grafana/data';

/** Mariner reads only #rrggbb. By way of rgb(), because asHexString leaves #rgb as it is. */
export const toHex = (colour: string): string =>
  colorManipulator.asHexString(colorManipulator.asRgbString(colour)).slice(0, 7);
