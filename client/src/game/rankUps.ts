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

/** Whether a message is of the player's own character: a land room first sends the stand-in it joins with, then the
 *  account's, which it marks claimed; a message that says nothing of it (the sea's) is the player's own. */
const claimed = (gear: GearState): boolean => gear.quest?.claimed !== false;

/** The levels heard, so a rise is read between two messages of the room the player plays in, and only past the
 *  highest each has stood at since the page loaded: levels past 20 come and go with the armour or the modules worn. */
export class RankWatch {
  private source: object | null = null;
  private last: GearState | null = null;
  /** The message held while the room rejoined, which is no word of the room joined again. */
  private stale: GearState | null = null;
  /** The highest level heard of the character, and of each ship by the hull sailed, since the page loaded. */
  private highest = 0;
  private readonly highestShips = new Map<number, number>();
  /** The message before the one this look heard, of the same character in the same room; none where it heard no new
   *  message, or one that only set where the levels stand. */
  previous: GearState | null = null;

  /** The rises `gear` tells of over the room `source`'s last message, the character's before the ship's; none for the
   *  first message of a room, the same message read again, while it `rejoining`s and its first after, the first
   *  message of the player's own character after its stand-in's, or a level no higher than one heard before. */
  look(source: object | null, gear: GearState | null, rejoining: boolean): Rise[] {
    this.previous = null;
    if (source !== this.source) [this.source, this.last, this.stale] = [source, null, null];
    if (rejoining) [this.last, this.stale] = [null, gear];
    if (!gear || gear === this.stale || gear === this.last) return [];
    const last = this.last;
    this.last = gear;
    const rises: Rise[] = [];
    if (last && (claimed(last) || !claimed(gear))) {
      this.previous = last;
      const from = Math.max(last.level, this.highest);
      if (gear.level > from) rises.push({ kind: 'character', from, to: gear.level });
      // A ship is compared only with itself: another hull sailed is a ship of its own levels.
      const [ship, was] = [gear.ship, last.ship?.sailed === gear.ship?.sailed ? last.ship : null];
      const shipFrom = ship && was && Math.max(was.level, this.highestShips.get(ship.sailed) ?? 0);
      if (ship && shipFrom && ship.level > shipFrom) rises.push({ kind: 'ship', from: shipFrom, to: ship.level });
    }
    if (claimed(gear)) {
      this.highest = Math.max(this.highest, gear.level);
      const ship = gear.ship;
      if (ship) this.highestShips.set(ship.sailed, Math.max(this.highestShips.get(ship.sailed) ?? 0, ship.level));
    }
    return rises;
  }
}

/** What the rules shut to a character by level: the gates' reasons, and the Breach's tiers. */
export interface LevelRules {
  readonly gates: (level: number) => Gates;
  readonly breach: readonly BreachTier[];
  /** Whether the character has played the prologue, which every Breach asks first. */
  readonly prologue: boolean;
}

/** The room module's rules for a character past the prologue or not. */
export function levelRules(module: WebAssembly.Module, prologue: boolean): LevelRules {
  return { gates: (level) => gatesAt(module, level, prologue), breach: breachPlanOf(module).tiers, prologue };
}

/** A gate's reason as the notice says it opened: "Elite seas open at level 10." as "ELITE SEAS OPEN". */
const opened = (reason: string): string => reason.replace(/ at level \d+\.$/, '').toUpperCase();

/** What opens at `level` that was shut a level below, to this character as they stand: a sea, a playlist, the week's
 *  dungeon or a Breach's first tier, in that order; none for nothing. A Breach's later tier is never named: it opens
 *  only once its first is won, which the page is not told. */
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
  const [first] = [...rules.breach].sort((one, other) => one.opens - other.opens);
  return rules.prologue && first?.opens === level ? `A BREACH AT ${first.name.toUpperCase()} OPENS` : null;
}

/** The emblem a character (`level`) or its ship (`ship_level`) earns at `level`, as its source says; none for none. */
const emblemAt = (level: number, kind: 'level' | 'ship_level' = 'level'): string | null => {
  const earned = emblems.emblems.find(
    ({ source }) => source.kind === kind && 'level' in source && source.level === level,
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

/** A ship's notice's last line: the finest hull the shipyard sells from a level risen to; else the highest ship's
 *  emblem earned; else the plain rise. */
export function shipLine(from: number, to: number): string {
  const hull = SHIPYARD.hulls.findLast((each) => each.level > from && each.level <= to && each.level > 1);
  if (hull) return `THE SHIPYARD SELLS THE ${hull.name.toUpperCase()}`;
  return (
    risen(from, to)
      .map((level) => emblemAt(level, 'ship_level'))
      .find(Boolean) ?? 'SHIP POWER RISES'
  );
}

const kept = (share: number): number => Math.min(1, Math.max(0, share));

/** How full a character's bar stands: toward the next level to 20, then toward the next Fruit of Dagon. */
export const characterShare = (gear: GearState): number => kept(gear.fruitGrowing ?? gear.toNext ?? 0);

/** How full a ship's bar stands, and whether it stands still: past its XP levels, full, as its XP buys no level. */
export const shipShare = (ship: GearShip): { readonly share: number; readonly still: boolean } =>
  ship.level >= LEVEL_BY_XP ? { share: 1, still: true } : { share: kept(ship.toNext), still: false };

/** The bar as a message shows it: whose, its share, whether it stands still, and whether it ran to its end. */
export interface BarShown {
  readonly kind: Rise['kind'];
  readonly share: number;
  readonly still: boolean;
  readonly rose: boolean;
}

/** The bar `gear` shows after the message before it (`was`): it runs to its end for a level by XP, a ship's last XP
 *  level among them, or past 20 for a Fruit of Dagon grown; a level from the armour or the modules worn moves it not at
 *  all. At sea it is the ship's sailed, where that is the player's own (`ownShip`). */
export function barOf(gear: GearState, was: GearState | null, ownShip: boolean): BarShown {
  const ship = ownShip ? gear.ship : null;
  if (ship) {
    const { share, still } = shipShare(ship);
    const before = was?.ship?.sailed === ship.sailed ? was.ship : null;
    return { kind: 'ship', share, still, rose: !!before && before.level < LEVEL_BY_XP && ship.level > before.level };
  }
  const [growing, grew] = [gear.fruitGrowing ?? null, was?.fruitGrowing ?? null];
  const rose =
    was !== null && (growing !== null && grew !== null ? gear.xp > was.xp && growing < grew : gear.level > was.level);
  return { kind: 'character', share: characterShare(gear), still: false, rose };
}
