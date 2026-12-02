// A patrol zone's patrol tasks on foot, after Destiny 2's patrol beacons (the room's `patrol_tasks.rs`): E at a patrol
// beacon takes one, the tracker shows it and its count while no public event's or passage's stands there, and a toast
// says so when it is done.
import { ASKS, type GearAsk, type GearState } from '../network/gearMessages.ts';
import type { Use } from './footGear.ts';
import type { Quest } from './tasks.ts';

/** How near a patrol beacon a player stands to take a task at it, metres: a metre short of the room's reach. */
export const BEACON_OFFER_M = 3;

/** Each task by its number among the room's (`room::patrol_tasks::TASKS`), in words. */
export const TASK_WORDS = ['Fell 12 foes', 'Fell an Elite or stronger', 'Gather 2 resource nodes'] as const;

/** E at a patrol beacon within reach of (x, y): takes a task there, another where one is held. */
export function beaconUse(x: number, y: number, gear: GearState | null, ask: (asked: GearAsk) => void): Use | null {
  const beacon = gear?.beacons?.find((each) => Math.hypot(each.x - x, each.y - y) <= BEACON_OFFER_M);
  if (!beacon) return null;
  const words = gear?.patrol ? 'Take another patrol' : 'Take a patrol';
  return { words, run: () => ask({ kind: ASKS.takePatrol, node: beacon.number }), at: [beacon.x, beacon.y] };
}

/** The tracker's patrol: the task held and its count; none with none held. */
export function patrolTracked(gear: GearState | null | undefined): Quest | null {
  const held = gear?.patrol;
  const words = held && TASK_WORDS[held.task];
  if (!held || !words) return null;
  return { name: 'Patrol', task: words, steps: [{ text: words, count: `${held.count}/${held.target}` }] };
}

/** The toasts for patrol tasks done: one each time the room's count of them rises, with what it paid (a third of a
 *  first tier bounty at the player's level, as the room pays it). */
export class PatrolNews {
  private done: number | null = null;

  hear(gear: GearState | null | undefined): string[] {
    const done = gear?.patrolsDone;
    if (done === undefined) return [];
    const before = this.done;
    this.done = done;
    if (before === null || done <= before) return [];
    const [earned, aurem] = [Math.floor((gear?.bountyXp ?? 0) / 3), Math.floor((gear?.bountyAurem ?? 0) / 3)];
    return [`Patrol done: ${earned} XP, ${aurem} Aurem`];
  }
}
