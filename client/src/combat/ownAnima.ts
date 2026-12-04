// The player's own Anima as the page foresees it before the room's word: one that takes the hands holding its caster
// from its release, and the bar's Anima (any of the three) out from then and charging again only from its end; and the
// ability bar's Arts with it.
import type { ArtState } from '../network/artMessages.ts';
import { type FighterView, fighterView, statusesOf } from '../rules/fighters.ts';
import type { AbilityState } from './abilityBar.ts';
import {
  type Foreseen,
  type ForeseenFrom,
  TAKES_HOLD,
  type TakesHold,
  foreseenHold,
  heardHold,
  releasedTo,
} from './animaHold.ts';
import { animaOf } from './animaMoment.ts';
import { abilitiesAt } from './casting.ts';
import type { KeptSpell } from './spellEffects.ts';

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

/** The player's own Anima as the room's snapshots hold it among `spells`, if one is out. */
export function ownAnimaOf(spells: ReadonlyMap<number, KeptSpell>, player: number): KeptSpell | undefined {
  for (const spell of spells.values()) if (spell.caster === player && animaOf(spell.kind) !== null) return spell;
  return undefined;
}

/** The room's last word on the Arts (`arts`, taken at room tick `artsAt`), the room's tick now, and how far the page
 *  runs `ahead` of its word and the room `behind` the page, in ticks. */
interface ArtsHeard {
  readonly arts: ArtState | null;
  readonly artsAt: number;
  readonly tick: number;
  readonly ahead: number;
  readonly behind: number;
}

/** The Arts as the ability bar shows them at room tick `tick`: the room's word `arts` taken at `artsAt`, each share run
 *  on to the room's clock (`abilitiesAt`), and the time left of the player's own Anima while it goes with them: `spell`
 *  as the room's snapshots hold it, else as `anima` foresees it, the page `ahead` of the room's word and the room
 *  `behind` the page's clock. */
export function abilitiesShown(
  spell: KeptSpell | undefined,
  own: FighterView | null,
  anima: OwnAnima,
  room: ArtsHeard,
): AbilityState | null {
  // Out as the room's snapshots hold it, or from the release the page foresees before their word comes. One that
  // holds the hands counts down by its status on the predicted fighter, which runs a round trip ahead of the
  // snapshot's spell: the snapshot's would jump back up as it takes over.
  const held = Math.max(own?.statuses?.tempest ?? 0, own?.statuses?.lashes ?? 0);
  const counted = spell && (TAKES_HOLD.has(spell.kind) ? held : spell.life - spell.age);
  const seen = spell && { left: counted ?? 0, life: spell.life };
  const out = seen ?? anima.foreseenOut(room.tick + room.ahead, room.behind);
  // The room charges no Anima while one is out: it runs on from the last one's end.
  const state = abilitiesAt(room.arts, room.artsAt, room.tick, anima.ended);
  if (!state || out === null) return state;
  // Released, the Anima is spent; a horde's lent Art is full again at once.
  const left = Math.max(0, out.left);
  const animaShare = state.unbounded ? state.animaShare : 0;
  return { ...state, animaShare, out: Math.min(1, left / Math.max(1, out.life)), outLeftS: left / 60 };
}
