import { Group } from 'three';

// Index only Motmot-owned groups. A numeric hint cannot keep an old scene
// alive. Always check the object identity at that offset before using it.
export const location = Symbol('scene offset');
export type IndexedGroup = Group & { [location]: number };

export function componentGroup(): IndexedGroup {
  const group = new Group() as IndexedGroup;
  group[location] = -1;
  return group;
}
