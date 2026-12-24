/** Stands for every object and link in place of an object's id. It cannot be an id in a diagram. */
export const ALL_OBJECTS = '*';

/** What the editors call it. */
export const ALL_OBJECTS_NAME = 'All objects';

/** What the editors call the object of a row, which can be none. */
export const objectName = (objectId: string): string =>
  objectId === ALL_OBJECTS ? ALL_OBJECTS_NAME : objectId || 'No object';
