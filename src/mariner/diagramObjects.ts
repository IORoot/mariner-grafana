import { type MarinerMap } from 'mariner-js';

/** Something in a diagram that can be bound to data: a node, or a link between two. */
export interface DiagramObject {
  readonly id: string;
  /** What the diagram calls it, or else what it is. */
  readonly description: string;
}

/** Everything in the diagram that has an id, nodes before links. */
export const diagramObjects = ({ nodes, links }: MarinerMap): DiagramObject[] => [
  ...nodes.map(({ id, label, type }) => ({ id, description: label || type })),
  ...links.map(({ id, label }) => ({ id, description: label || 'link' })),
];
