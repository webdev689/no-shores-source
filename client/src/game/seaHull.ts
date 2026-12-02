// What the sea's ships are drawn by: the player's ship's waterline, the fight's marks, each hull's model as it comes,
// each hull's way by the room's own rules, and every hull warmed behind the sea's veil.
import type { Gpu } from '../gpu.ts';
import { HULL_NAMES } from '../ships/hulls.ts';
import { MarkView } from '../ships/markView.ts';
import type { Waterline } from '../ships/shipMesh.ts';
import type { ShipModels } from '../ships/shipModels.ts';
import type { SeaHull } from './seaShips.ts';

/** The sea's hull: `hulls` the room's builds of each hull, none until its module has come. */
export function seaHullOf(
  gpu: Gpu,
  waterline: Waterline,
  shipModels: ShipModels,
  hulls: () => readonly { readonly way: number }[] | null,
): SeaHull {
  return {
    waterline,
    marks: new MarkView(gpu),
    shown: (hull) => shipModels.shown(hull),
    way: (hull) => hulls()?.[hull]?.way ?? 1,
    warm: () => Promise.all(HULL_NAMES.map((name) => shipModels.load(HULL_NAMES.indexOf(name)))),
  };
}
