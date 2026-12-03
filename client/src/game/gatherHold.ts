// What E held does (the room's `Gathering` and `Opening`): a node worked, a chest opened or a container searched.
// Begun on E, let go of when E is released, the body stirs or is hurt, or E can do nothing; said done to the room
// once full where the room waits to be told; done once the room no longer stands it for the player, or refuses it.
// The room judges it all; this only shows how far it has been held, and sounds the hold's build-up as the menus'
// holds do.
import { ASKS, type GearAsk, type GearState } from '../network/gearMessages.ts';
import { GATHER_STIR_M, type HeldUse } from './footGear.ts';
import { charge } from './uiSounds.ts';

/** Where the body stands and its health, as a gather reads them each frame. */
export interface Holder {
  readonly at: readonly [number, number];
  readonly health: number;
}

/** A hold under way: what it does, when on the frames' clock it began, where the body stood, its health last frame,
 *  how many asks the room had answered as it began, and whether it has been said done. */
interface Held {
  readonly use: HeldUse;
  readonly since: number;
  readonly at: readonly [number, number];
  health: number;
  readonly answered: number;
  said: boolean;
}

/** Whether the room still stands what a hold does for the player: its node, or its chest or container. */
function stands(gear: GearState, use: HeldUse): boolean {
  if (use.kind === 'node') return gear.nodes.some((node) => node.index === use.index);
  const finds = [...(gear.chests ?? []), ...(gear.searchables ?? [])];
  return finds.some((find) => find.number === use.index);
}

export class GatherHold {
  private held: Held | null = null;
  /** The frames' clock as last read, and what stops the hold's sound. */
  private now = 0;
  private quiet: () => void = () => undefined;
  private readonly letGo: () => void;
  private readonly holder: () => Holder;

  /** `letGo` tells the room a gather is let go of; `holder` reads the body now. */
  constructor(letGo: () => void, holder: () => Holder) {
    this.letGo = letGo;
    this.holder = holder;
  }

  /** E pressed where it does `use` held, if anything, with the gear as it stands. */
  begin(use: HeldUse | undefined, gear: GearState | null): void {
    if (use === undefined) return;
    this.quiet();
    const { at, health } = this.holder();
    this.held = { use, since: this.now, at, health, answered: gear?.answered ?? 0, said: false };
    this.quiet = charge(use.seconds * 1000);
  }

  /** E released: a gather under way is let go of, and the room told, unless its time was full: the room, counting from
   *  its answer, may still be counting to it. */
  release(): void {
    const held = this.held;
    if (!held) return;
    this.held = null;
    this.quiet();
    if (this.now - held.since < held.use.seconds) this.letGo();
  }

  /** How far the hold under way has been held at `now` (0 to 1), or null with none. One whose body stirred or was
   *  hurt since the frame before, or that E can no longer do (`able`), is let go of; one the room refused, or whose
   *  node or find it no longer stands for the player, is done (or was let go there), as is one held well past its
   *  time. */
  share(now: number, able: boolean, gear: GearState | null): number | null {
    this.now = now;
    const held = this.held;
    if (!held) return null;
    const share = (now - held.since) / held.use.seconds;
    const { at, health } = this.holder();
    const stirred = Math.hypot(at[0] - held.at[0], at[1] - held.at[1]) > GATHER_STIR_M;
    const refused = gear !== null && gear.answered !== held.answered && gear.answer !== 0;
    const standing = held.use.stands?.() ?? (gear !== null && stands(gear, held.use));
    if (refused || !standing || share > 1.5) {
      this.held = null;
      this.quiet();
    } else if (!able || stirred || health < held.health) this.release();
    else held.health = health;
    if (this.held && share >= 1 && !held.said) {
      held.said = true;
      held.use.done?.();
    }
    return this.held ? Math.min(1, share) : null;
  }
}

/** The hold of a player on foot, `now` reading their fight and body: let go of by asking the fight's room to stop,
 *  read from the body and the fight's health. */
export function footHold(
  now: () => {
    readonly fight: { askGear(asked: GearAsk): void; readonly own: { readonly health: number } | null };
    readonly body: { readonly x: number; readonly y: number };
  },
): GatherHold {
  const letGo = () => now().fight.askGear({ kind: ASKS.stopGather });
  return new GatherHold(letGo, () => ({ at: [now().body.x, now().body.y], health: now().fight.own?.health ?? 0 }));
}
