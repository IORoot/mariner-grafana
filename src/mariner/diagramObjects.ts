import { getEntityType, type MarinerMap } from 'mariner-js';

/** Something in a diagram that can be bound to data: a node, or a link between two. */
export interface DiagramObject {
  readonly id: string;
  /** What the diagram calls it, or else what it is. */
  readonly description: string;
  /** Whether it is a platform that others stand on, such as a zone. A server that can hold others is not. */
  readonly isArea: boolean;
}

/** Everything in the diagram that has an id, nodes before links. */
export const diagramObjects = ({ nodes, links }: MarinerMap): DiagramObject[] => [
  ...nodes.map(({ id, label, type }) => ({
    id,
    description: label || type,
    isArea: getEntityType(type)?.platform ?? false,
  })),
  ...links.map(({ id, label }) => ({ id, description: label || 'link', isArea: false })),
];
