// The player's own Anima as the page foresees it before the room's word: one that takes the hands holding its caster
// from its release, and the bar's Anima (any of the three) out from then and charging again only from its end.
import { fighterView, statusesOf } from '../rules/fighters.ts';
import { type Foreseen, type ForeseenFrom, type TakesHold, foreseenHold, heardHold, releasedTo } from './animaHold.ts';

export class OwnAnima {
  /** A sent Anima, from the tick it is released (holding the hands, if it takes them) until the room's word past its
   *  release shows whether it did. */
  private taking: Foreseen | null = null;
  /** The room tick the player's own Anima was last seen ending, and whether the last snapshot held one out. */
  ended = 0;
  private seen = false;

  /** Foresees the Anima a cast of `spell` sent (`foreseenHold`). */
  sent(spell: number, from: ForeseenFrom): void {
    this.taking = foreseenHold(spell, from) ?? this.taking;
  }

  /** The hold an input stepped at room tick `tick` is predicted under, from `fighter` as predicted before it, riding
   *  or not. At the release the room lets go an Anima its fighter cannot take (staggered, drinking, a rider...): so
   *  does the page, by its fighter as predicted then. */
  holdsAt(tick: number, fighter: Float64Array, mounted: boolean): TakesHold | null {
    const taking = this.taking;
    if (taking && !taking.released && tick >= taking.from)
      // A rider is released no Anima that takes the hands, but the Sunwell all the same.
      this.taking = releasedTo(fighterView(fighter), mounted && taking.status !== null)
        ? { ...taking, released: true }
        : null;
    // The Sunwell foreseen out holds no one.
    const out = this.taking;
    return out?.released && out.status ? { status: out.status, ticks: out.ticks } : null;
  }

  /** Takes the room's word on the player at room tick `tick`, acknowledging input `acknowledged`, their fighter
   *  `whole`: past the release it says whether the Anima took hold. Whether inputs are still held to it, replayed or
   *  new. */
  heard(tick: number, acknowledged: number, whole: Float64Array): boolean {
    const taking = this.taking;
    // The Sunwell holds no status: the room's word past its release ends its foresight, its snapshots holding it.
    const held = taking?.status ? (statusesOf(whole)[taking.status] ?? 0) : 0;
    if (taking) this.taking = heardHold(taking, tick, acknowledged, held);
    return this.taking !== null;
  }

  /** Takes whether a snapshot at room tick `tick` holds the player's Anima out: the room sends no word as one ends,
   *  so its end is the first snapshot without it. */
  seenOut(out: boolean, tick: number): void {
    if (this.seen && !out) this.ended = tick;
    this.seen = out;
  }

  /** The ticks left of an Anima foreseen out at room tick `tick`, of its whole `life`, before the room's snapshots
   *  hold it; null with none foreseen. The Sunwell, holding no status, is drawn and ends on the room's clock, `behind`
   *  the page's by the inputs the room has not taken: it counts down on that clock, full until the room releases it. */
  foreseenOut(tick: number, behind: number): { readonly left: number; readonly life: number } | null {
    const taking = this.taking?.released ? this.taking : null;
    const now = taking?.status ? tick : tick - behind;
    return taking && { left: Math.min(taking.ticks, taking.ticks - (now - taking.from)), life: taking.ticks };
  }
}
