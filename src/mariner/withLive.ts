import { type MarinerMap } from 'mariner-js';
import { type LiveState } from '../mapping/liveState';

/**
 * A copy of the map that shows this live state. Ids that are not in the map are left out.
 *
 * The values could go through the view's `update` instead, but it hides each new metric until a further call shows it,
 * and Mariner draws the whole diagram again on every call: with 60 metrics that stopped the page for 8 seconds.
 * This way there is one call for everything. Mariner's store of values stays empty, so nothing in it goes stale
 * and its list of metrics does not open on a click.
 */
export const withLive = (map: MarinerMap, { values, colours }: LiveState): MarinerMap => {
  const metricsById = new Map(Object.entries(values));
  const liveOf = (id: string) => {
    const metrics = Object.entries(metricsById.get(id) ?? {});
    return (
      metrics.length > 0 && {
        live: Object.fromEntries(
          metrics.map(([name, value]) => [name, typeof value === 'object' ? value : { value }] as const)
        ),
      }
    );
  };

  return {
    ...map,
    nodes: map.nodes.map((node) => {
      const colour = colours.get(node.id);
      return {
        ...node,
        ...liveOf(node.id),
        ...(colour && { colors: { ...node.colors, body: colour, accent: colour, light: colour } }),
      };
    }),
    links: map.links.map((link) => {
      const color = colours.get(link.id);
      return { ...link, ...liveOf(link.id), ...(color && { color }) };
    }),
  };
};

export const sameLive = (a: LiveState | undefined, b: LiveState): boolean =>
  a !== undefined && JSON.stringify([a.values, [...a.colours]]) === JSON.stringify([b.values, [...b.colours]]);
