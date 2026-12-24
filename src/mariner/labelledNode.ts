import { type MarinerMap } from 'mariner-js';

/**
 * The id of the node whose label is at a spot on the page. Mariner's labels let the mouse through to whatever is
 * behind them, and do not say whose they are. The nodes' labels come first, in the order of the map.
 * `collapsed` holds the ids of collapsed containers, as the nodes inside those have no label.
 */
export const labelledNode = (
  host: HTMLElement,
  { nodes }: MarinerMap,
  collapsed: readonly string[],
  { clientX, clientY }: Pick<MouseEvent, 'clientX' | 'clientY'>
): string | undefined => {
  const labels = [...host.querySelectorAll('[data-mariner="label"]')];
  const index = labels.findIndex((label) => {
    const { left, right, top, bottom } = label.getBoundingClientRect();
    // Mariner makes the ones it has no room for inert. The panel can hide them all.
    const hidden = label.hasAttribute('inert') || getComputedStyle(label).visibility === 'hidden';
    return !hidden && clientX >= left && clientX <= right && clientY >= top && clientY <= bottom;
  });
  if (index < 0) {
    return undefined;
  }
  const parents = new Map(nodes.map(({ id, parent }) => [id, parent]));
  const isInside = (id: string): boolean => {
    const parent = parents.get(id);
    return parent !== undefined && (collapsed.includes(parent) || isInside(parent));
  };
  return nodes.filter(({ id }) => !isInside(id))[index]?.id;
};
