import { useEffect, useState } from 'react';
import { parse } from 'mariner-js';
import { diagramObjects, type DiagramObject } from '../mariner/diagramObjects';

/**
 * The objects in a diagram source, for use in an option editor.
 * While the source has a mistake these are the last ones known, and undefined if there were none yet.
 */
export const useDiagramObjects = (source: string): DiagramObject[] | undefined => {
  const [objects, setObjects] = useState<DiagramObject[]>();

  useEffect(() => {
    let current = true;
    parse(source).then(
      (map) => current && setObjects(diagramObjects(map)),
      // The source editor says what is wrong with it.
      () => {}
    );
    return () => {
      current = false;
    };
  }, [source]);

  return objects;
};
