import { DECOR_TURNS, type Plot, decorRefusal, pieceOf } from './outpostLaw.ts';
import { PLOT_M } from './outpostLaw.ts';
import type { Ground } from './outpostPlaces.ts';
import { ALL_CONTROLS, type Strip } from '../hints.ts';
import type { EventProp } from '../../city/eventProps.ts';
import { type Decorated, decoratedIn } from '../decor/decorated.ts';
import { gearScreenOpen } from '../gearScreen.ts';
import { chatOpen } from '../social/social.ts';
import { LIFT_FINE, LIFT_STEP, NUDGE_FINE, NUDGE_STEP, TURN_FINE, TURN_STEP } from '../decor/decorLaw.ts';
import { type Holding, liftedBy, sizedBy, turnedBy } from '../decor/decorPlace.ts';

/**
 * The one placer of decorating: a piece being stood in the world, its ghost a metre past its own reach before the
 * player, turned and placed by its keys until it is placed or let go. On an outpost's plot (chosen on the Outposts
 * page's Decorate part) it snaps to a quarter metre and turns in steps of 15 degrees, as the plot keeps it; in a home
 * or a ship's cabin (`decor/dwellingHere.ts`) it is held as DFO's placer held one: turned by 15 degrees or, with Shift,
 * by one; lifted and lowered; nudged; sized; on a grid of a quarter metre or off it. Its spot is the space's law's.
 */

/** The piece being placed, at which site, and its turn in steps; and the accounts' last word on placing it. */
export interface Placing {
  readonly site: string;
  readonly piece: string;
  turn: number;
  said: string | null;
  /** The spot the accounts last refused it at, and whether a placing is on its way to them. */
  saidAt: string;
  sending: boolean;
  /** Whether the law refuses it where its ghost last stood, so Place is not offered. */
  refused: boolean;
  /** In a home or a cabin, how it is held (its turn there in degrees), and the placed piece it is, moved. */
  holding?: Holding;
  readonly moving?: string;
  /** What taking the held piece down and copying it do, where it is a placed piece moved. */
  readonly actions?: {
    readonly takeDown: () => void;
    readonly duplicate: () => void;
    readonly hotbar: (slot: number) => void;
  };
}

/** The strip while a piece is placed: its keys under the moment's name. */
export const PLACING_STRIP: Strip = {
  title: 'Decorating',
  hints: [
    ['[ / ]', 'Turn'],
    ['use', 'Place'],
    ['Esc', 'Let go'],
  ],
};

/** The strip while a piece is held in a home or a cabin: every way it may be held, two to an entry where their keys
 *  pair, so all of them stand within the strip's most entries (`hud.ts`), All controls last. */
export const HOLDING_STRIP: Strip = {
  title: 'Decorating',
  hints: [
    ['use', 'Place'],
    ['[ / ] / PgUp / PgDn', 'Turn · Lift'],
    ["- / = / ; ' P /", 'Size · Nudge'],
    ['Shift / \\', 'Fine · Grid'],
    ['Bksp / Home', 'Take down · Copy'],
    ['1 to 0', 'Hotbar'],
    ['Esc', 'Let go'],
    ALL_CONTROLS,
  ],
};

/** The strip while the piece may not stand where its ghost is: no Place offered. */
const withoutPlace = (strip: Strip): Strip => ({ ...strip, hints: strip.hints.filter(([keys]) => keys !== 'use') });
const REFUSED_STRIP = withoutPlace(PLACING_STRIP);
const HOLDING_REFUSED = withoutPlace(HOLDING_STRIP);

let placing: Placing | null = null;

/** The strip while a piece is placed, Place offered only where it may stand; none while none is. */
export function placingStrip(): Strip | null {
  if (!placing) return null;
  if (placing.holding) return placing.refused ? HOLDING_REFUSED : HOLDING_STRIP;
  return placing.refused ? REFUSED_STRIP : PLACING_STRIP;
}

/** The nudges by key, as the player facing north sees them: their way across the floor's axes, turned with the
 *  player's look as the ghost is placed (`nudgeStep`). */
const NUDGES: Readonly<Record<string, 'left' | 'right' | 'forward' | 'back'>> = {
  ';': 'left',
  "'": 'right',
  p: 'forward',
  '/': 'back',
};

/** The keys a held piece's placer takes from the game's controls, by their bound names (`keyNameOf`). E places and
 *  Escape lets go through the game, which gives each to the placer first (`DwellingHere.use`, `gameKeys.ts`). */
const PLACER_KEYS = new Set([..."0123456789[]-=;'p/\\", 'pageup', 'pagedown', 'backspace', 'home']);

/** Whether a key is the placer's alone now: a piece is held, and no chat or window takes the keys. */
export const placerTakes = (name: string): boolean =>
  !!placing?.holding && PLACER_KEYS.has(name) && !chatOpen() && !gearScreenOpen();

/** The nudge asked last, for the dwelling's placer to step the ghost by (`takeNudge`). */
let nudged: { readonly toward: 'left' | 'right' | 'forward' | 'back'; readonly step: number } | null = null;

/** Turns, lifts, sizes and nudges the ghost a step, or lets it go; keys typed into the chat or a menu's field are
 *  theirs. shortcut: plain keys, not bound controls, so a pad cannot turn a piece; bind them when the pad needs it. */
function heard(event: KeyboardEvent): void {
  if (!placing || chatOpen() || gearScreenOpen()) return;
  const { key } = event;
  if (key === 'Escape') return letGo();
  const holding = placing.holding;
  if (!holding) {
    if (key !== '[' && key !== ']') return;
    placing.turn = (placing.turn + (key === ']' ? 1 : DECOR_TURNS - 1)) % DECOR_TURNS;
    placing.said = null;
    return;
  }
  const fine = event.shiftKey;
  const turn = fine ? TURN_FINE : TURN_STEP;
  const lift = fine ? LIFT_FINE : LIFT_STEP;
  // With Shift held, `[` and `]` arrive as `{` and `}`.
  if (key === '[' || key === '{') placing.holding = { ...holding, turn: turnedBy(holding.turn, -turn) };
  else if (key === ']' || key === '}') placing.holding = { ...holding, turn: turnedBy(holding.turn, turn) };
  else if (key === 'PageUp') placing.holding = { ...holding, lift: liftedBy(holding.lift, lift) };
  else if (key === 'PageDown') placing.holding = { ...holding, lift: liftedBy(holding.lift, -lift) };
  else if (key === '=' || key === '+') placing.holding = { ...holding, size: sizedBy(holding.size, true) };
  else if (key === '-' || key === '_') placing.holding = { ...holding, size: sizedBy(holding.size, false) };
  else if (key === '\\' || key === '|') placing.holding = { ...holding, grid: !holding.grid };
  else if (key === 'Backspace') placing.actions?.takeDown();
  else if (key === 'Home') placing.actions?.duplicate();
  else if (/^[0-9]$/.test(key)) placing.actions?.hotbar((Number(key) + 9) % 10);
  else {
    const toward = NUDGES[key.toLowerCase()] ?? NUDGES[{ ':': ';', '"': "'", '?': '/' }[key] ?? ''];
    if (toward) nudged = { toward, step: fine ? NUDGE_FINE : NUDGE_STEP };
    return;
  }
  event.preventDefault();
}

/** The nudge asked since it was last taken, if any. */
export function takeNudge(): typeof nudged {
  const asked = nudged;
  nudged = null;
  return asked;
}

/** Begins placing a piece at a site; in a home or a cabin, held so, or a placed piece moved. */
export function startPlacing(
  site: string,
  piece: string,
  held?: { holding: Holding; moving?: string; actions?: Placing['actions'] },
): void {
  if (!placing) addEventListener('keydown', heard);
  placing = { site, piece, turn: 0, said: null, saidAt: '', sending: false, refused: false, ...held };
}

/** Lets the piece go. */
export function letGo(): void {
  if (placing) removeEventListener('keydown', heard);
  placing = null;
}

/** The piece being placed, if any. */
export const placingNow = (): Placing | null => placing;

/** Where the ghost of a piece stands for a spot at (`x`, `y`) on a plot's ground, before the player's feet: in metres
 *  from the plot's corner snapped to a quarter, and the law's words where it may not stand (null where it may). */
export function ghostOf(
  placed: Pick<Placing, 'piece' | 'turn'>,
  spot: readonly [number, number],
  plot: Plot,
  ground: Ground,
) {
  const quarter = (value: number) => Math.round(value * 4) / 4;
  const decor = {
    piece: placed.piece,
    x: quarter(spot[0] - (ground.plot[0] - PLOT_M / 2)),
    y: quarter(spot[1] - (ground.plot[1] - PLOT_M / 2)),
    turn: placed.turn,
  };
  return { decor, refusal: decorRefusal(plot, decor), name: pieceOf(placed.piece)?.name ?? 'piece' };
}

/** What the events' props drawer draws where the player stands on `foot`: a home's or a cabin's room and its pieces,
 *  an outpost's plot with the place's own props, or the place's own alone. */
export function propsHere(
  foot: { readonly outpost: Decorated | null },
  besides: readonly EventProp[] | undefined,
  feet: readonly [number, number],
  facing: number,
  z = 0,
): readonly EventProp[] {
  return (decoratedIn(foot) ?? foot.outpost)?.props(besides, feet, facing, z) ?? besides ?? [];
}
