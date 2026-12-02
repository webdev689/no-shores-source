// The player's own Anima as the page foresees it before the room's word: one that takes the hands holding its caster
// from its release, and the bar's Anima out from then and charging again only from its end.
import { fighterView, statusesOf } from '../rules/fighters.ts';
import { type Foreseen, type ForeseenFrom, type TakesHold, foreseenHold, heardHold, releasedTo } from './animaHold.ts';

export class OwnAnima {
  /** A sent Anima that takes the hands, from the tick it holds them until the room's word past its release shows
   *  whether it did. */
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
      this.taking = releasedTo(fighterView(fighter), mounted) ? { ...taking, released: true } : null;
    return this.taking?.released ? this.taking : null;
  }

  /** Takes the room's word on the player at room tick `tick`, acknowledging input `acknowledged`, their fighter
   *  `whole`: past the release it says whether the Anima took hold. Whether inputs are still held to it, replayed or
   *  new. */
  heard(tick: number, acknowledged: number, whole: Float64Array): boolean {
    const taking = this.taking;
    if (taking) this.taking = heardHold(taking, tick, acknowledged, statusesOf(whole)[taking.status] ?? 0);
    return this.taking !== null;
  }

  /** Takes whether a snapshot at room tick `tick` holds the player's Anima out: the room sends no word as one ends,
   *  so its end is the first snapshot without it. */
  seenOut(out: boolean, tick: number): void {
    if (this.seen && !out) this.ended = tick;
    this.seen = out;
  }

  /** The ticks left of an Anima foreseen out at room tick `tick`, of its whole `life`, before the room's snapshots
   *  hold it; null with none foreseen. */
  foreseenOut(tick: number): { readonly left: number; readonly life: number } | null {
    const taking = this.taking?.released ? this.taking : null;
    return taking && { left: taking.ticks - (tick - taking.from), life: taking.ticks };
  }
}
