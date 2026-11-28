// A patrol zone's patrol tasks as the gear message carries them (crates/protocol field_wire): its patrol beacons, each
// by its number, which the ask that takes a task names; the task the player holds; and how many they have done there.
import type { Gear } from '../../../generated/messages/ts/overlook/wire/gear.ts';

/** A patrol beacon, by its number among the zone's, and where it stands. */
export interface GearBeacon {
  readonly number: number;
  readonly x: number;
  readonly y: number;
}

/** The patrol task held: its number among the room's tasks (`room::patrol_tasks::TASKS`), its count and its target. */
export interface GearPatrol {
  readonly task: number;
  readonly count: number;
  readonly target: number;
}

/** What the gear state holds of patrol tasks; none outside a zone with them. */
export interface PatrolState {
  readonly beacons?: readonly GearBeacon[];
  readonly patrol?: GearPatrol | null;
  readonly patrolsDone?: number;
}

/** The patrol tasks a gear message carries: two numbers a beacon, three the task held. */
export function patrolOf(gear: Gear): Required<PatrolState> {
  const numbers = Array.from(gear.beaconsArray() ?? []);
  const beacons = Array.from({ length: Math.floor(numbers.length / 2) }, (unused, number) => ({
    number,
    x: numbers[number * 2] ?? 0,
    y: numbers[number * 2 + 1] ?? 0,
  }));
  const [task, count, target] = Array.from(gear.patrolArray() ?? []);
  const patrol = task === undefined ? null : { task, count: count ?? 0, target: target ?? 0 };
  return { beacons, patrol, patrolsDone: gear.patrolsDone() };
}
