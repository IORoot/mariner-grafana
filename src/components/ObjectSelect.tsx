import React from 'react';
import { Combobox } from '@grafana/ui';
import { type DiagramObject } from '../mariner/diagramObjects';

interface Props {
  id?: string;
  objects: readonly DiagramObject[];
  /** The id of the chosen object, or '' for none. It need not be in the diagram. */
  value: string;
  onChange: (objectId: string) => void;
}

/** Chooses one object of the diagram by its id. */
export const ObjectSelect = ({ id, objects, value, onChange }: Props) => (
  <Combobox
    id={id}
    options={objects.map((object) => ({ value: object.id, label: object.id, description: object.description }))}
    value={value || null}
    placeholder="Choose an object"
    onChange={(option) => onChange(option.value)}
  />
);
