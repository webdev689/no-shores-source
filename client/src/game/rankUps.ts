// A character's or a ship's rank-up as the page reads it from the room's gear messages, which send only the level:
// the rise found by comparing two messages of one room, and the notice's last line, what the level opens by the
// rules' own word (the gates, the Breach's tiers, the emblems earned by level and the hulls the shipyard sells by
// level); and the share of the XP bar along the foot of the view.
import emblems from '../../../content/gear/emblems.json' with { type: 'json' };
import type { GearState } from '../network/gearMessages.ts';
import type { GearShip } from '../network/shipMessages.ts';
import { LEVEL_BY_XP } from '../rules/fleetRules.ts';
import { type Gates, gatesAt } from './activities.ts';
import { type BreachTier, breachPlanOf } from './breachPlan.ts';
import { SHIPYARD } from './harbour/harbourModel.ts';

/** A level risen: whose, from which and to which. */
export interface Rise {
  readonly kind: 'character' | 'ship';
  readonly from: number;
  readonly to: number;
}

/** The levels last heard, so a rise is read between two messages of the room the player plays in. */
export class RankWatch {
  private source: object | null = null;
  private last: GearState | null = null;
  /** The message held while the room rejoined, which is no word of the room joined again. */
  private stale: GearState | null = null;

  /** The rises `gear` tells of over the room `source`'s last message, the character's before the ship's; none for the
   *  first message of a room, the same message read again, or while it `rejoining`s and its first after. */
  look(source: object | null, gear: GearState | null, rejoining: boolean): Rise[] {
    if (source !== this.source) [this.source, this.last, this.stale] = [source, null, null];
    if (rejoining) [this.last, this.stale] = [null, gear];
    if (!gear || gear === this.stale || gear === this.last) return [];
    const last = this.last;
    this.last = gear;
    if (!last) return [];
    const rises: Rise[] = [];
    if (gear.level > last.level) rises.push({ kind: 'character', from: last.level, to: gear.level });
    const [ship, was] = [gear.ship, last.ship];
    if (ship && was && ship.level > was.level) rises.push({ kind: 'ship', from: was.level, to: ship.level });
    return rises;
  }
}

/** What the rules shut to a character by level: the gates' reasons, and the Breach's tiers. */
export interface LevelRules {
  readonly gates: (level: number) => Gates;
  readonly breach: readonly BreachTier[];
}

/** The room module's rules for a character past the prologue or not. */
export function levelRules(module: WebAssembly.Module, prologue: boolean): LevelRules {
  return { gates: (level) => gatesAt(module, level, prologue), breach: breachPlanOf(module).tiers };
}

/** A gate's reason as the notice says it opened: "Elite seas open at level 10." as "ELITE SEAS OPEN". */
const opened = (reason: string): string => reason.replace(/ at level \d+\.$/, '').toUpperCase();

/** What opens at `level` that was shut a level below: a sea, a playlist, the week's dungeon or a Breach's tier, in
 *  that order; none for nothing. */
function gateOpened(level: number, rules: LevelRules): string | null {
  const [now, before] = [rules.gates(level), rules.gates(level - 1)];
  const opens = (was: string | null | undefined, still: string | null | undefined) => Boolean(was) && !still;
  const sea = before.seas.find((was, tier) => opens(was, now.seas[tier]));
  if (sea) return opened(sea);
  const playlist = before.playlists.find((was, place) => opens(was, now.playlists[place]));
  if (playlist) return opened(playlist);
  // The week's dungeons shut saying only their level, so they are named as their entrances name them.
  if (opens(before.weekElite, now.weekElite)) return 'THE ELITE DUNGEON OF THE WEEK OPENS';
  if (opens(before.weekAbyss, now.weekAbyss)) return 'THE ABYSS DUNGEON OF THE WEEK OPENS';
  const tier = rules.breach.find((each) => each.opens === level);
  return tier ? `A BREACH AT ${tier.name.toUpperCase()} OPENS` : null;
}

/** The emblem a character earns at `level`, as its source says; none for none. */
const emblemAt = (level: number): string | null => {
  const earned = emblems.emblems.find(
    ({ source }) => source.kind === 'level' && 'level' in source && source.level === level,
  );
  return earned ? `${earned.name.toUpperCase()} EMBLEM EARNED` : null;
};

/** The levels from the highest risen to down to the first past `from`. */
const risen = (from: number, to: number): number[] =>
  Array.from({ length: Math.max(0, to - from) }, (_unused, step) => to - step);

/** A character's notice's last line for a rise from `from` to `to`: the highest thing opened by the rules, a gate
 *  before an emblem at one level; else the plain rise. Rules not yet read name the emblems alone. */
export function characterLine(from: number, to: number, rules: LevelRules | null): string {
  for (const level of risen(from, to)) {
    const said = (rules && gateOpened(level, rules)) ?? emblemAt(level);
    if (said) return said;
  }
  return 'ATTACK AND DEFENCE RISE';
}

/** A ship's notice's last line: the finest hull the shipyard sells from a level risen to; else the plain rise. */
export function shipLine(from: number, to: number): string {
  const hull = SHIPYARD.hulls.findLast((each) => each.level > from && each.level <= to && each.level > 1);
  return hull ? `THE SHIPYARD SELLS THE ${hull.name.toUpperCase()}` : 'SHIP POWER RISES';
}

const kept = (share: number): number => Math.min(1, Math.max(0, share));

/** How full a character's bar stands: toward the next level to 20, then toward the next Fruit of Dagon. */
export const characterShare = (gear: GearState): number => kept(gear.fruitGrowing ?? gear.toNext ?? 0);

/** How full a ship's bar stands, and whether it stands still: past its XP levels, full, as its XP buys no level. */
export const shipShare = (ship: GearShip): { readonly share: number; readonly still: boolean } =>
  ship.level >= LEVEL_BY_XP ? { share: 1, still: true } : { share: kept(ship.toNext), still: false };
