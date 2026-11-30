import type { CombatRules } from '../rules/combatRules.ts';

/** How far above or below the feet a thing's foot may lie for the player to take or use it, metres
 *  (crates/combat/src/sight.rs REACH_HEIGHT): one a storey over or under is out of reach. */
export const REACH_HEIGHT_M = 2;

type Point3 = readonly [number, number, number];

/** The rules of the room the player stands in on foot, which judge reach as that room does; none before one. */
type Judge = Pick<CombatRules, 'reaches' | 'reachesSolid' | 'reachesBox' | 'groundAt'>;
let judged: Judge | null = null;

/** Judges every later reach by these rules: those of the room on foot just entered, its course and ground kept. */
export function judgeReachBy(rules: Judge | null): void {
  judged = rules;
}

/** Whether the player with their feet at `feet` reaches a thing with its foot at `foot`, as the room judges it: on
 *  their level with nothing solid between; with no rules yet, on their level. */
export function reaches(feet: Point3, foot: Point3): boolean {
  return judged ? judged.reaches(feet, foot) : Math.abs(feet[2] - foot[2]) <= REACH_HEIGHT_M;
}

/** The same of a thing standing as a box (west, north, east, south, its foot and its top), maybe solid itself. */
export function reachesBox(feet: Point3, held: readonly [number, number, number, number, number, number]): boolean {
  return judged ? judged.reachesBox(feet, held) : Math.abs(feet[2] - held[4]) <= REACH_HEIGHT_M;
}

/** Whether the player reaches a thing with no height of its own lying on the ground at (x, y), as the room lays it: a
 *  resource node, a chapter of lore, a wreck's heap, a puzzle's point. */
export function reachesGround(feet: Point3, x: number, y: number): boolean {
  return judged ? judged.reaches(feet, [x, y, judged.groundAt(x, y)]) : true;
}

/** Whether the player reaches a thing on the ground at (x, y) that stands as solids of its own over its foot, as a
 *  wreck's hull over its heap does, as the room lays it. */
export function reachesSolid(feet: Point3, x: number, y: number): boolean {
  return judged ? judged.reachesSolid(feet, [x, y, judged.groundAt(x, y)]) : true;
}

/** Whether the player reaches a thing standing with its foot at `foot` as solids of its own over it, as a passage's
 *  lamp, dead lamp or reliquary does; with no rules yet, on their level. */
export function reachesStanding(feet: Point3, foot: Point3): boolean {
  return judged ? judged.reachesSolid(feet, foot) : Math.abs(feet[2] - foot[2]) <= REACH_HEIGHT_M;
}
