// Where a player stands on foot besides a node's own spawns: the address's `&spawn=` (a way to look at one place).
import type { NodeInfo } from './worldData.ts';

/** The arriving node with `&spawn=<east>,<south>[,<bearing in degrees>]` as its spawn, and the facing asked. */
export function askedArrival(node: NodeInfo, search: string): { node: NodeInfo; facing: number | null } {
  const asked = new URLSearchParams(search).get('spawn')?.split(',').map(Number) ?? [];
  if (asked.length < 2 || !asked.every(Number.isFinite)) return { node, facing: null };
  const facing = asked[2] === undefined ? null : (asked[2] * Math.PI) / 180;
  return { node: { ...node, spawns: [[asked[0], asked[1]]] }, facing };
}
