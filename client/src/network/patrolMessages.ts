// The patrol tasks' part of the gear state, which `patrolTasks.ts` reads: the gear message carries none of it, so the
// state holds none.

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
