import React from 'react';
import { Combobox } from '@grafana/ui';
import { ALL_OBJECTS, ALL_OBJECTS_NAME } from '../allObjects';
import { type DiagramObject } from '../mariner/diagramObjects';

interface Props {
  id?: string;
  objects: readonly DiagramObject[];
  /** Whether all objects can be chosen at once, as `ALL_OBJECTS`. */
  offerAll?: boolean;
  /** The id of the chosen object, or '' for none. It need not be in the diagram. */
  value: string;
  onChange: (objectId: string) => void;
}

const ALL_OPTION = {
  value: ALL_OBJECTS,
  label: ALL_OBJECTS_NAME,
  description: 'every object and connection, except areas',
};

/** Chooses one object of the diagram by its id. */
export const ObjectSelect = ({ id, objects, offerAll, value, onChange }: Props) => (
  <Combobox
    id={id}
    options={[
      ...(offerAll ? [ALL_OPTION] : []),
      ...objects.map((object) => ({ value: object.id, label: object.id, description: object.description })),
    ]}
    value={value || null}
    placeholder="Choose an object"
    onChange={(option) => onChange(option.value)}
  />
);
