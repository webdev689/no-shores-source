// The rod on foot, as the page plays it: E offers a cast where the look meets water the rules take, the line is played
// ahead of the room input by input (`linePrediction.ts`), and the room's word on each line sets it and tells how it
// ended. The room decides every catch (crates/room/src/angling.rs).
import type { RodTick } from '../../combat/fighting.ts';
import type { SeenAngler } from '../../network/anglerMessages.ts';
import { WEAPON_CAUGHT } from '../../network/anglerMessages.ts';
import type { FishingRules } from '../../rules/fishingRules.ts';
import type { Use } from '../footGear.ts';
import { type ActView, actView } from './fishAct.ts';
import { CAST, REEL, STRIKE, caughtWords, endWords, sizeWords } from './fishWords.ts';
import { LinePrediction } from './linePrediction.ts';
import type { EventProp } from '../../city/eventProps.ts';
import { ribbon } from '../../combat/tracers.ts';
import { castOf, figureTip, floatOf, linePoints, lineRibbon, sagOf } from './fishWorld.ts';

type Point = readonly [number, number, number];

/** The rod's buttons in an input (crates/room/src/angling.rs `ROD_HELD`, `ROD_PUT_AWAY`). */
export const ROD_HELD = 1;
export const ROD_PUT_AWAY = 2;

/** Where the player stands this frame, as the page judges a cast: their feet, the look, whether they keep the rod,
 *  ride, may use E at all, stand in a social space or a home, on the Test Ground, and whether a menu is open. */
export interface AnglerHere {
  readonly feet: readonly [number, number, number];
  readonly yaw: number;
  readonly pitch: number;
  readonly rod: boolean;
  readonly mounted: boolean;
  readonly able: boolean;
  readonly social: boolean;
  readonly pond: boolean;
  readonly menu: boolean;
}

/** What a line's end tells the player: the toast's words, and for a fish its number, size and whether it is the
 *  biggest of its kind yet. */
export interface LineTold {
  readonly words: string;
  readonly fish: number | null;
  readonly size: string | null;
  readonly record: boolean;
  readonly weapon: boolean;
}

/** The deed a line shows, its ring's share (null for none), for the prompt. */
export function lineDeed(view: ActView): { readonly words: string; readonly held: number | null } | null {
  if (view.phase === 'wind') return { words: CAST, held: view.wind };
  if (view.phase === 'tug') return { words: STRIKE, held: null };
  if (view.phase === 'haul') return { words: REEL, held: view.fill };
  return null;
}

/** What the room's word on an ended line tells, or nothing; `weaponWord` names a weapon brought up. */
export function told(seen: SeenAngler, weaponWord: () => string): LineTold | null {
  const view = actView(seen.act);
  if (view.phase !== 'done') return null;
  const ended = endWords(view.ending);
  if (ended !== null) return { words: ended, fish: null, size: null, record: false, weapon: false };
  if (view.ending !== 'landed' || seen.caught < 0) return null;
  if (seen.caught === WEAPON_CAUGHT)
    return { words: weaponWord(), fish: null, size: null, record: false, weapon: true };
  const words = caughtWords(seen.caught, seen.trophy);
  return { words, fish: seen.caught, size: sizeWords(seen.sizeCm), record: seen.record, weapon: false };
}

export class FootFishing {
  readonly line: LinePrediction;
  /** Whether the player holds Use for the rod this frame, and held it at the last input. */
  private rodHeld = false;
  private wasHeld = false;
  private castable = false;
  private putAway = false;
  /** The room's word on the player's own line, every line it tells of, and the lines whose end has been told. */
  own: SeenAngler | null = null;
  private anglers: readonly SeenAngler[] = [];
  /** Where the player's feet stood as they cast, and the player's number. */
  private castFrom: readonly [number, number, number] = [0, 0, 0];
  private player = -1;
  /** The rod's tip in first person as the hands draw it this frame, in the world; none in third person. */
  ownTip: Point | null = null;
  private readonly toldOf = new Set<string>();

  private readonly rules: FishingRules;

  constructor(rules: FishingRules) {
    this.rules = rules;
    this.line = new LinePrediction(rules);
  }

  /** Each input's part (`Fighting.angling`): a press of Use for the rod casts where the page judged it may, a line
   *  out steps on, and the input carries the rod's buttons. */
  readonly tick = (sequence: number, yaw: number, swing: boolean): RodTick => {
    const held = this.rodHeld;
    const pressed = held && !this.wasHeld;
    this.wasHeld = held;
    if (!this.line.out && pressed && this.castable) this.line.cast(sequence, swing, yaw);
    else if (this.line.out) this.line.step(sequence, held, swing, yaw);
    const away = this.putAway && this.line.out ? ROD_PUT_AWAY : 0;
    return { rod: (held ? ROD_HELD : 0) | away, out: this.line.out };
  };

  /** The room's word: every line it tells of, the player's own among them, after it took input `acknowledged`. */
  heard(anglers: readonly SeenAngler[], player: number, acknowledged: number): void {
    this.own = anglers.find((angler) => angler.player === player) ?? null;
    [this.anglers, this.player] = [anglers, player];
    this.line.heard(this.own?.act ?? null, acknowledged);
  }

  /** One frame: whether the look meets water a cast takes here, and the Use to offer: a cast, the strike or the reel
   *  while the line is out (its words empty while it flies and waits), or none. A menu open puts the line away. */
  offer(here: AnglerHere): Use | null {
    const free = here.able && here.rod && !here.mounted && !here.menu;
    const spot = free ? this.rules.fishSpot(here.feet, here.yaw, here.pitch, here.social, here.pond) : -1;
    this.castable = spot === 0;
    this.putAway = here.menu;
    const act = this.line.act;
    if (!this.line.out) this.castFrom = here.feet;
    if (!this.line.out && !this.castable) return null;
    const deed = this.line.out && act ? lineDeed(actView(act)) : { words: CAST, held: null };
    return {
      words: deed?.words ?? '',
      run: () => undefined,
      ...(deed?.held === null || deed?.held === undefined ? {} : { held: deed.held }),
    };
  }

  /** Whether Use is held for the rod this frame: E held while the rod's Use is the one offered. */
  hold(held: boolean): void {
    this.rodHeld = held;
  }

  /** Every line near as the world shows it, at `now` seconds: each float a prop, each line ribbon marks seen from
   *  `eye`; the player's own as the page plays it, its rod's tip at `ownTip` (the first person's) or the figure's. */
  world(eye: Point, now: number, ownTip: Point | null, pond: boolean): { props: EventProp[]; marks: number[] } {
    const props: EventProp[] = [];
    const marks: number[] = [];
    const others = this.anglers.filter((angler) => angler.player !== this.player);
    const own = this.line.act ? [{ act: this.line.act, from: this.own?.from ?? this.castFrom, tip: ownTip }] : [];
    for (const line of [...own, ...others.map((angler) => ({ act: angler.act, from: angler.from, tip: null }))]) {
      const view = actView(line.act);
      const tip = line.tip ?? figureTip(line.from, view.castYaw);
      const landing = castOf(line.from, view.castYaw, view.throwM, null);
      const surface = this.rules.waterAt(landing.at[0], landing.at[1], pond);
      const float = floatOf(view, tip, castOf(line.from, view.castYaw, view.throwM, surface), now);
      if (!float) continue;
      props.push({ module: 'fishing-float', at: float.at, turn: 0, scale: 1, rise: 1 - float.sunk, lid: 0, glow: 1 });
      const length = Math.hypot(float.at[0] - tip[0], float.at[1] - tip[1], float.at[2] - tip[2]);
      ribbon(marks, eye, lineRibbon(linePoints(tip, float.at, sagOf(view, length))));
    }
    return { props, marks };
  }

  /** What the room's word on the player's line tells, once each line. */
  takeTold(weaponWord: () => string): LineTold | null {
    const own = this.own;
    if (!own) return null;
    const key = `${own.from.join(',')}:${own.act[5]}:${own.act[6]}`;
    const said = this.toldOf.has(key) ? null : told(own, weaponWord);
    if (said) this.toldOf.add(key);
    return said;
  }
}
