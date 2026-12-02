// The held map's own states: how far it is raised, and the voyage chosen on it.
import type { Point2 } from '../overworld/ground.ts';
import type { Course } from './heldMapScene.ts';
import type { MapWater } from './watersWash.ts';

/** Where the map is: down, rising, up, or lowering from a share of the way up with the voyage it was lowered on. */
export type Phase =
  | { readonly kind: 'closed' }
  | { readonly kind: 'opening'; readonly t: number }
  | { readonly kind: 'open' }
  | {
      readonly kind: 'closing';
      readonly t: number;
      readonly from: number;
      readonly sail: Point2 | null;
      readonly travel: MapWater | null;
    };

/** A place chosen on the map: where, its name, the course there and the place's id if it is one. */
export type Choice = {
  readonly at: Point2;
  readonly name: string;
  readonly course: Course;
  readonly place: string | null;
};
