// Whole snapshots from those a room on land sends a player: each holds only the players and foes that changed since
// the snapshot its `base` names (one this page showed, and so holds), and those gone since; the rest stand as they
// stood then. What happened (the fight's events, the balls stopped) comes again in each snapshot until a later one is
// shown, so each is handed on once: only what is newer than the last snapshot handed on. A snapshot older than that,
// or built on one no longer held, is passed over; the room sends the next whole. The zone's events come only when they
// stand otherwise than the base's counted on (`countedOn`, as crates/room/src/public/seen.rs `counted_on`); left out,
// they are the base's, counted on. The ships parked and the horses come only as they change: none is the base's.
import { BODY_FLOATS, bodyOf } from '../rules/movementRules.ts';
import { type Changes, type FromRoomMessage, type SeenFoe, type SeenPlayer, foeOf } from './messages.ts';
import type { PublicEvent } from './publicMessages.ts';

type Snapshot = Extract<FromRoomMessage, { kind: 'snapshot' }>;

/** How many ticks of snapshots are held to build on: twice the two seconds the room keeps. */
const HELD_TICKS = 240n;

interface Held {
  readonly players: ReadonlyMap<number, SeenPlayer>;
  readonly foes: ReadonlyMap<number, SeenFoe>;
  readonly public: PublicEvent | null;
  readonly ships: Snapshot['ships'];
  readonly horses: Snapshot['horses'];
}

/** The zone's events `elapsed` ticks on, told nothing new: the countdown, the heroic window's and the next wave's run
 *  down to 0; the rest held, the next event's ticks among them (to the minute). */
function countedOn(event: PublicEvent | null, elapsed: bigint): PublicEvent | null {
  if (!event) return null;
  const down = (count: number) => Math.max(0, count - Number(elapsed));
  const { ticksLeft, heroicTicks, nextWaveTicks } = event;
  return { ...event, ticksLeft: down(ticksLeft), heroicTicks: down(heroicTicks), nextWaveTicks: down(nextWaveTicks) };
}

/** `numbers` with `changes` laid over them, a copy. */
function changed(numbers: Float64Array, changes: Changes): Float64Array {
  const laid = Float64Array.from(numbers);
  let next = 0;
  for (let index = 0; index < laid.length; index++)
    if ((changes.bits[index >> 3] ?? 0) & (1 << (index & 7))) laid[index] = changes.numbers[next++] ?? 0;
  return laid;
}

/** A player sent as the numbers of their fighter that changed, laid over the fighter `held` had; null with none. */
function laidOver(seen: SeenPlayer, held: SeenPlayer | undefined): SeenPlayer | null {
  if (!seen.changes || !held?.fighter) return null;
  const fighter = changed(held.fighter, seen.changes);
  const { player, acknowledged, standing, anim, frame, facing, work } = seen;
  const body = bodyOf(Array.from(fighter.subarray(0, BODY_FLOATS)));
  const working = work === undefined ? {} : { work };
  return { player, acknowledged, standing, anim, frame, facing, ...working, fighter, body };
}

const byNumber = <T>(kept: ReadonlyMap<number, T>): T[] =>
  [...kept.entries()].sort(([one], [two]) => one - two).map(([, each]) => each);

export class SnapshotKeeper {
  private readonly held = new Map<bigint, Held>();
  private last = -1n;

  /** `snapshot` made whole, with only what happened since the last handed on; null for one to pass over. */
  whole(snapshot: Snapshot): Snapshot | null {
    if (snapshot.tick <= this.last) return null;
    const base = snapshot.base === 0n ? null : this.held.get(snapshot.base);
    if (snapshot.base !== 0n && !base) return null;
    const players = new Map(base?.players);
    const foes = new Map(base?.foes);
    for (const gone of snapshot.gonePlayers) players.delete(gone);
    for (const gone of snapshot.goneFoes) foes.delete(gone);
    for (const seen of snapshot.players) {
      const made = seen.changes ? laidOver(seen, players.get(seen.player)) : seen;
      if (!made) return null;
      players.set(seen.player, made);
    }
    for (const foe of snapshot.foes) {
      const held = foes.get(foe.id)?.numbers;
      if (foe.changes && !held) return null;
      // A foe's name crosses with it each time, beside the numbers that changed.
      const named = foe.name ? { name: foe.name } : {};
      foes.set(foe.id, foe.changes && held ? { ...foeOf(foe.id, changed(held, foe.changes)), ...named } : foe);
    }
    const shown = snapshot.public ?? countedOn(base?.public ?? null, snapshot.tick - snapshot.base);
    // A land room sends the ships parked by its island only as they change: none on a built snapshot is the base's.
    const ships = base && snapshot.ships.length === 0 ? base.ships : snapshot.ships;
    const horses = base && !snapshot.horses?.length ? base.horses : snapshot.horses;
    this.held.set(snapshot.tick, { players, foes, public: shown, ships, horses });
    for (const tick of this.held.keys()) if (tick + HELD_TICKS < snapshot.tick) this.held.delete(tick);
    const since = this.last;
    this.last = snapshot.tick;
    return {
      ...snapshot,
      base: 0n,
      gonePlayers: [],
      goneFoes: [],
      players: byNumber(players),
      foes: byNumber(foes),
      public: shown,
      ships,
      horses,
      events: snapshot.events.filter((event) => event.tick > since),
      shots: snapshot.shots.filter((shot) => shot.stopped === 0n || shot.stopped > since),
    };
  }
}
