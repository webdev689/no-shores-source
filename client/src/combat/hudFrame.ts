// What the fight's display (`hud.ts`) is drawn from each frame, and the keycaps it shows.
import type { FightEvent } from '../network/messages.ts';
import type { FighterView } from '../rules/fighters.ts';
import type { Block, Body } from '../rules/movementRules.ts';
import { ABILITY_KEYS, type AbilityState } from './abilityBar.ts';
import type { MarkedFoe } from './foeBars.ts';
import type { PlaceShown } from './banner.ts';
import type { CrosshairFrame } from './reticle.ts';
import type { PlatedPlayer } from './playerPlates.ts';
import { type ArmsShown, LOADOUT_KEYS, type WeaponRows } from './weapons.ts';
import type { Node } from '../ui/node.ts';

/** What the display is drawn from each frame: the player's fighter, the foes, every fighter's place by number, how the
 *  camera projects a point, the canvas's size in CSS pixels, the fight's events since the last frame, whether the view
 *  is the player's own eyes, why the link to the room was lost (null while it holds), and whether it is joining the
 *  room again. */
export interface HudFrame {
  readonly own: FighterView | null;
  readonly foes: readonly MarkedFoe[];
  readonly where: (id: number) => readonly [number, number, number] | null;
  readonly matrix: ArrayLike<number>;
  readonly width: number;
  readonly height: number;
  readonly events: readonly FightEvent[];
  readonly player: number;
  readonly firstPerson: boolean;
  readonly lost: string | null;
  readonly rejoining?: boolean;
  /** Whether the room stands the fallen again only as they ask (the game's rooms, `footRevive.ts`), whose own death
   *  screen tells of it: then no veil does. */
  readonly asksToRespawn?: boolean;
  /** The crosshair: a ranged one while it aims or is out in first person, the melee one while a melee weapon is
   *  drawn. */
  readonly crosshair?: CrosshairFrame | null;
  /** A life skill's act under way: its meter, which stands over the crosshair in its place
   *  (`game/skills/actMeter.ts`). */
  readonly actMeter?: Node | null;
  /** What stands over the crosshair besides it, drawn by its own maker: a line's reel meter (`reelMeter.ts`). */
  readonly overCrosshair?: Node | null;
  /** The shots left, beside the crosshair, while the Ranged loadout is drawn; null while they are not shown. */
  readonly ammo?: number | null;
  /** The Ranged loadout's capacity, by which few shots left read as low; null unknown. */
  readonly ammoMost?: number | null;
  /** Whether a press of the player's guard now could open a parry window (Fighting's parryOpen), and how many ticks
   *  that window stays open, as the rules give it (Fighting's parryWindow); with none, no ring shows. */
  readonly parryOpen?: boolean;
  readonly parryWindow?: number;
  /** The blocks of the place, which no plate over a figure is seen through. */
  readonly blocks?: readonly Block[];
  /** The land's height under a point (null where none is known), which no plate over a figure is seen through either;
   *  null for a place with no land of its own. */
  readonly groundAt: ((x: number, y: number) => number | null) | null;
  /** The Art's abilities as the bar shows them (Fighting's abilities); none hides the bar. */
  readonly abilities?: AbilityState | null;
  /** The player's body while they ride, whose boost's ring stands in the Art's place; none on foot. */
  readonly rider?: Body | null;
  /** Whether the player has just stepped onto an Ammo box they cannot take, their ammunition full (DropsShown's
   *  ammoFull). */
  readonly ammoFull?: boolean;
  /** The loadouts as the weapons' rows show them; none hides them. */
  readonly arms?: ArmsShown | null;
  /** The place's banner, its compass marks, its call and its foul water as the display shows them; none where the
   *  place shows none. */
  readonly place?: PlaceShown | null;
  /** Where the houses' quests' next goal stands in the room (x, y), which the compass marks; none for none. */
  readonly questAt?: readonly [number, number] | null;
  /** Every other player as their plate over their head is drawn; none for none. */
  readonly players?: readonly PlatedPlayer[];
}

/** The keycaps of the Art's abilities (the Anima's, then each Tenet's), of the two loadouts and of a rider's boost: a
 *  key's name, or a pad's button with `pad:` before it. */
export interface HudKeys {
  readonly arts: readonly [string, string, string];
  readonly loadouts: readonly [string, string];
  readonly boost: string;
}

/** The keys the game binds at first, for a display given none. */
export const FIRST_KEYS: HudKeys = { arts: ABILITY_KEYS, loadouts: LOADOUT_KEYS, boost: 'Space' };

/** What a phone's right thumb's buttons wear (`Hud.phoneArms`): the Art's abilities' faces (the Anima's, then each
 *  Tenet's; none without an Art, or while riding), which can be cast now and what a screen reader says of each; a
 *  rider's boost's face, whether it is ready, and its words; the healing charges' diamonds and how many are held; and
 *  the loadouts as their rows show them. */
export interface PhoneArms {
  readonly arts: readonly [Node, Node, Node] | null | undefined;
  readonly ready: readonly [boolean, boolean, boolean] | null;
  readonly artWords: readonly string[];
  readonly boost: { readonly face: Node; readonly ready: boolean; readonly words: string } | null;
  readonly drink: { readonly node: Node; readonly held: number };
  readonly weapons: WeaponRows['shown'];
}
