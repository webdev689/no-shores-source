// Where the player is, as the music and the ambience hear it: Overlook's social space or an explore hub's town, a node
// on an island whose climate sets its sound, the open sea, or a space of a Breach's run (its plan's key), under its
// gate's zone's climate. A continent with no climate of its own, or one not yet named here, sounds as Saltmere's
// temperate coast does, so no place is ever silent for want of a name.

import { isExploreHub } from '../nodes.ts';
import type { NodeKind } from '../worldData.ts';

/** The nine islands' climates, as content/world/layout.json names them. */
export const CLIMATES = [
  'temperate-coast',
  'highland',
  'woodland',
  'desert',
  'savanna',
  'rainforest',
  'steppe',
  'swamp',
  'tundra',
] as const;

export type Climate = (typeof CLIMATES)[number];

export type Place =
  /** A social space; `hub` where it is an explore hub's town, which sounds as its own and not as a port city. */
  | { readonly kind: 'social'; readonly climate: Climate; readonly hub?: true }
  | { readonly kind: 'island'; readonly climate: Climate; readonly node: NodeKind }
  | { readonly kind: 'sea' }
  | { readonly kind: 'breach'; readonly climate: Climate; readonly space: string }
  | {
      readonly kind: 'dungeon';
      readonly climate: Climate;
      /** The dungeon's style where the listener stands, and how its ambience is driven there (`DungeonHeard`). */
      readonly style: string;
      readonly deep: number;
      readonly dread: number;
      readonly lit: number;
      readonly mouth?: number;
      readonly picks?: number;
      readonly hum?: number;
      readonly tithe?: number;
      readonly falls?: number;
    };

const isClimate = (name: string | null | undefined): name is Climate => CLIMATES.some((climate) => climate === name);

/** The place a node stands in, by its kind and its continent's climate; the sea where there is no node. */
export function placeOf(
  world: { readonly continents: readonly { readonly id: string; readonly climate: string | null }[] },
  node: { readonly kind: NodeKind; readonly id: string; readonly continent: string } | null,
): Place {
  if (!node) return { kind: 'sea' };
  const named = world.continents.find((continent) => continent.id === node.continent)?.climate;
  const climate = isClimate(named) ? named : 'temperate-coast';
  if (node.kind !== 'social') return { kind: 'island', climate, node: node.kind };
  return isExploreHub(node) ? { kind: 'social', climate, hub: true } : { kind: 'social', climate };
}
