// The player's own hits as the page foresees them: each foe its prediction of their swing hits, told as the room
// would tell it on the tick the blow lands, and the room's word on that hit marked felt when it comes, so the hit's
// flash, sound and hold play once, as it lands (`feltNow`).
import { SPELLS, type SeenSpell } from '../network/artMessages.ts';
import type { FightEvent } from '../network/messages.ts';
import type { ForeseenHit } from '../rules/combatRules.ts';
import { EVENT, HOW } from './cues.ts';

/** How long past the room tick a hit was foreseen at its room's word is waited for, in ticks. */
const WAIT = 60;
/** The most foreseen hits kept for a frame to take: a hidden tab draws none to take them. */
const KEPT_MOST = 256;

export class Foresight {
  private foreseen: FightEvent[] = [];
  private awaited: {
    readonly defender: number;
    readonly stroke: number;
    readonly tick: number;
    readonly how: number;
  }[] = [];

  /** Keeps `hits` of `player`'s swing, foreseen on a tick expected at room tick `tick`; whether any were. */
  foresee(hits: readonly ForeseenHit[], player: number, tick: number): boolean {
    for (const { defender, damage, stroke, crit } of hits) {
      const [kind, how, amount] = [EVENT.hit, HOW.swing, damage];
      this.foreseen.push({ tick: BigInt(tick), kind, how, striker: player, defender, amount, stroke, crit });
      this.awaited.push({ defender, stroke, tick, how });
    }
    this.foreseen = this.foreseen.slice(-KEPT_MOST);
    return hits.length > 0;
  }

  /** Keeps the hits of `player`'s crack of the Shadow Lashes on `defenders`, foreseen as it lands at room tick
   *  `tick`, each of `damage` before the gear's power: told as a spell's hit, as the room tells it. */
  foreseeCrack(defenders: readonly number[], player: number, tick: number, damage: number): void {
    for (const defender of defenders) {
      const [kind, how] = [EVENT.hit, HOW.spell];
      const event = {
        tick: BigInt(tick),
        kind,
        how,
        striker: player,
        defender,
        amount: damage,
        stroke: 0,
        crack: true,
      };
      this.foreseen.push(event);
      this.awaited.push({ defender, stroke: 0, tick, how });
    }
    this.foreseen = this.foreseen.slice(-KEPT_MOST);
  }

  /** The room's `event`, told in the snapshot `word` (its tick and spells), marked felt if it is its word on a hit of
   *  `player`'s foreseen. */
  felt(
    event: FightEvent,
    player: number,
    word: { readonly tick: bigint; readonly spells: readonly SeenSpell[] },
  ): FightEvent {
    if (event.kind !== EVENT.hit || event.striker !== player) return event;
    // The room tells a crack's hit as any spell's (a Dusk Dagger's too): it is the crack's only on a tick the room
    // shows the player's crack landing, aged a tick in the step it landed.
    const cracked = word.spells.some(
      (spell) =>
        spell.kind === SPELLS.crack && spell.caster === player && word.tick + 1n - BigInt(spell.age) === event.tick,
    );
    // A crack's word answers only a crack foreseen, never a swing's; a shot's (stroke 0 too) never a crack's.
    const answers = (each: { readonly how: number }) =>
      each.how === HOW.spell ? event.how === HOW.spell && cracked : event.how !== HOW.spell;
    const kept = this.awaited.findIndex(
      (each) => each.defender === event.defender && each.stroke === event.stroke && answers(each),
    );
    if (kept < 0) return event;
    this.awaited.splice(kept, 1);
    return { ...event, felt: true };
  }

  /** Lets go of each hit whose room's word has not come by room tick `now`: the room judged it otherwise. */
  expire(now: number): void {
    this.awaited = this.awaited.filter((each) => each.tick + WAIT >= now);
  }

  /** The hits foreseen since last taken, handed over once: what the room will tell of them, but for their damage,
   *  which is the blow's before the gear's power. */
  take(): FightEvent[] {
    const foreseen = this.foreseen;
    this.foreseen = [];
    return foreseen;
  }
}
