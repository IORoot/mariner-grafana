import { type LiveBatch, type MarinerMap } from 'mariner-js';

/**
 * The id of the node or link whose label is at a spot on the page. Mariner's labels let the mouse through to whatever
 * is behind them, and do not say whose they are. Those of the nodes come first, in the order of the map. Those of the
 * links follow in that order too, but only for a link with a name of its own or live values.
 * `collapsed` holds the ids of collapsed containers, as what is inside those has no label.
 */
export const labelledObject = (
  host: HTMLElement,
  { nodes, links }: MarinerMap,
  values: LiveBatch,
  collapsed: readonly string[],
  { clientX, clientY }: Pick<MouseEvent, 'clientX' | 'clientY'>
): string | undefined => {
  const labels = [...host.querySelectorAll('[data-mariner="label"]')];
  // The last, as a label that is placed by hand can lie over an earlier one.
  const hit = [...labels].reverse().find((label) => {
    const { left, right, top, bottom } = label.getBoundingClientRect();
    // Mariner makes the ones it has no room for inert. The panel can hide them all.
    const hidden = label.hasAttribute('inert') || getComputedStyle(label).visibility === 'hidden';
    return !hidden && clientX >= left && clientX <= right && clientY >= top && clientY <= bottom;
  });
  if (!hit) {
    return undefined;
  }
  const parents = new Map(nodes.map(({ id, parent }) => [id, parent]));
  /** What is drawn for a node: itself, or the outermost collapsed container it is in. */
  const drawnFor = (id: string): string => {
    let drawn = id;
    for (let around = parents.get(id); around !== undefined; around = parents.get(around)) {
      drawn = collapsed.includes(around) ? around : drawn;
    }
    return drawn;
  };
  const isInside = ({ from, to }: MarinerMap['links'][number]) =>
    from !== undefined &&
    to !== undefined &&
    drawnFor(from) === drawnFor(to) &&
    (drawnFor(from) !== from || drawnFor(to) !== to);

  const labelledNodes = nodes.filter(({ id }) => drawnFor(id) === id);
  const labelledLinks = links.filter((link) => (link.label || Object.hasOwn(values, link.id)) && !isInside(link));
  const index = labels.indexOf(hit);
  // With another number of labels than expected, there is no telling which link one is for.
  const isAsExpected = labels.length === labelledNodes.length + labelledLinks.length;
  return (labelledNodes[index] ?? (isAsExpected ? labelledLinks[index - labelledNodes.length] : undefined))?.id;
};
