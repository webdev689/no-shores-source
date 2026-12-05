// The Shadow Lashes drawn as they go with their caster: two wisps of dusk in Cosmic's pixels, forked at their ends,
// hanging from the caster's grips and trailing as they run, flung back over the shoulder, cracked straight out at
// what they strike, and falling back; through the caster's own eyes they leave the first person's fists. Their look
// steps and holds as a figure's frames do. And each crack as it lands.
import {
  type Crack,
  LASH_HALF_CONE,
  LASH_REACH_M,
  crackFrame,
  crackOf,
  cracking,
  followsFrom,
  gripAt,
  inWorld,
} from '../player/animaPoses.ts';
import { throwsLeft } from '../player/castMoves.ts';
import { PX_PER_M } from '../player/figures.ts';
import type { Kept, Where } from './spellDrawers.ts';
import type { KeptSpell } from './spellEffects.ts';
import type { Lands } from './spellLands.ts';
import { colourOf, lineRibbon } from './spellLines.ts';
import {
  CHEST_M,
  COSMIC,
  type Frame,
  type Joint,
  NEAR_SMALL_M,
  type Point,
  apartFrom,
  blinking,
  casterOf,
  joints,
  lift,
  ownEyes,
  set,
  shareOf,
  windingOf,
} from './spellPlaces.ts';
import {
  BODY,
  CELL_M,
  DARK,
  GLINTS,
  HOT,
  LIGHT,
  MOTES,
  STAR,
  billboard,
  hashOf,
  stepOf,
  wispSprite,
} from './spellPixels.ts';

/** Over their last 2 s the lashes thin by this share, this share of their glow breaks off (their licks dying away
 *  with it), and their forks show on this share of their frames at the last. */
const WIND_THIN = 0.5;
const WIND_RAGGED = 0.35;
const WIND_FORKS = 0.3;
/** Through the player's own eyes a crack's star and sparks near them (`NEAR_SMALL_M`) are drawn this share of their
 *  size. */
const NEAR_CRACK = 0.4;
/** A grip within a metre of the eye puffs this share of its size, as the storm pops at the first person's hand. */
const NEAR_GRIP = 0.25;

/** The lashes' look steps this many times a second and holds between, as a figure's frames do: their sway, their
 *  wavering glow and licks, the light running down them and the stars in them, their wisps and forks. */
const HELD_HZ = 12;
/** A figure's pixel (metres): the lashes are measured in them. */
const PIXEL_M = 1 / PX_PER_M;
/** A lash's stem from the hand in three stretches, each to its share of the stem: how wide its glow and its body of
 *  dusk stand there (figure pixels), so it tapers in steps; the light running down it is a pixel across. Its prongs
 *  are the thinnest. Through the caster's own eyes a lash stands this share as wide. */
export const STRETCHES = [
  { to: 0.4, glow: 5, body: 3 },
  { to: 0.75, glow: 4, body: 2 },
  { to: 1, glow: 3, body: 2 },
] as const;
export const PRONG = { glow: 2, body: 1 } as const;
export const CORE_PIXELS = 1;
const OWN_THIN = 0.6;
/** The glow wavers a pixel wider or narrower stretch by stretch, struck afresh each frame. Licks of glow rise off this
 *  share of the stem's joints each frame, each up to this long (figure pixels), leaning back toward the hand this much
 *  for each metre up. A prong's far half breaks up into dots. Each layer over the body is laid this much nearer the
 *  eye (metres), so the body never hides what is laid on it. */
const WAVER_EACH = 0.25;
const LICKS = 0.45;
const LICK_PIXELS = 10;
const LICK_LEAN = 0.5;
const DOTTED_FROM = 0.5;
const NEARER_M = 0.01;
/** Light runs down the body from the hand this many joints a frame, this many joints long with a white-hot head, one
 *  run every this many joints; stars stand in the body of this share of its stretches each frame. */
const PULSE_SPEED = 2;
const PULSE_LONG = 3;
const PULSE_GAP = 12;
const SPECKS = 0.4;
/** Wisps curling up off each lash at once, each holding each of its four stages this many frames; stars twinkling
 *  over each, each held a frame at each of its three stops; none within this far of the eye (metres). */
const WISPS = 4;
const WISP_HOLD = 2;
const STARS = 2;
const CLEAR_OF_EYE_M = 1.2;
/** Each prong flicks aside by up to this much at its middle (metres), struck afresh every other frame. */
const FLICK_M = 0.12;
/** A crack holds this many poses winding up to its blow, holds its blow until its follow-through, and recoils in this
 *  many; each pose leaves the one before it as an afterimage, a dark smear two pixels wide, this see-through. */
const WIND_POSES = 4;
const RECOIL_POSES = 3;
const SMEAR_PIXELS = 2;
export const SMEARED = 0.7;
/** The colours a lash is laid in: its element's four stops whole, its glow and its afterimage see-through. */
const STOPS = [DARK, BODY, LIGHT, HOT].map((stop) => colourOf(COSMIC, stop, 1));
const GLOW = colourOf(COSMIC, BODY, 0.55);
const SMEAR = colourOf(COSMIC, DARK, SMEARED);

/** A lash: its joints, its length at rest (metres), the share of it that forks, how far each prong spreads, and the
 *  least it stands across far off. */
const LASH_JOINTS = 24;
const LASH_M = 2.8;
const FORK_SHARE = 1 / 3;
const FORK_M = 0.4;
const LASH_LEAST = 0.0024;
/** Through the caster's own eyes a lash at rest drapes this far ahead of the knuckles (metres) down to the ground, and
 *  uncoils from them over this long as it is cast (ticks). */
const DRAPE_M = 3;
const UNCOIL_TICKS = 18;
/** A crack: it rolls out onto its line from this share of the way to its blow, the hand's end first and the tip this
 *  much later, a wave this high running along it, rising from nothing at the hand over this share of the lash so the
 *  lash never leaves the fist; it recoils in an S this wide over its follow-through; and an arc of
 *  dusk flashes across its cone at its full reach for its first ticks from the blow, laid in this many joints. */
const ROLL_FROM = 0.5;
const ROLL_LAG = 1.5;
const WAVE_M = 0.25;
const WAVE_RISES = 0.25;
const RECOIL_M = 0.45;
const FLASH_TICKS = 4;
const FLASH_JOINTS = 16;
/** Where a lash's joints are laid each frame, at rest, swung and its pose before, its stem and its two prongs, the
 *  two ends of a stretch laid nearer the eye, a lick's, and a picture's place: kept, never made anew. */
const FORK_AT = Math.round(LASH_JOINTS * (1 - FORK_SHARE));
const RESTING = joints(LASH_JOINTS + 1);
const SWUNG = joints(LASH_JOINTS + 1);
const BEFORE = joints(LASH_JOINTS + 1);
const STEM: Point[] = RESTING.slice(0, FORK_AT + 1);
const PRONGS = [joints(LASH_JOINTS - FORK_AT + 1), joints(LASH_JOINTS - FORK_AT + 1)] as const;
const SPAN = joints(2);
const LICK = joints(2);
const PLACE: Joint = [0, 0, 0];
/** The arc a crack flashes: kept, never made anew. */
const FLASH = joints(FLASH_JOINTS + 1);

/** How one lash is laid this frame: its seed, the frame of its look (`HELD_HZ`), the share of its width it stands at,
 *  whether its blow lands now (white-hot), how much of its glow breaks off, and whether it forks. */
interface LashLook {
  readonly seed: number;
  readonly beat: number;
  readonly thin: number;
  readonly hot: boolean;
  readonly ragged: number;
  readonly forked: boolean;
}

/** A lash at rest from `grip`, lying away along (`wayX`, `wayY`) (a unit across the ground) and curling to `side` (+1
 *  the caster's right), down on the ground beneath it (`groundAt`, else level with `feet`), swaying by `clock`,
 *  `coiled` of its length out (0 to 1): laid in `RESTING`. Through the caster's own eyes (`mine`) it drapes forward
 *  from the knuckles and down to the ground `DRAPE_M` ahead, where a level look sees it; else it drops at once and
 *  trails. */
function lashAtRest(
  grip: Point,
  [wayX, wayY]: readonly [number, number],
  side: number,
  ground: { readonly feet: number; readonly at: Frame['groundAt'] },
  clock: number,
  coiled: number,
  mine: boolean,
): Joint[] {
  const [acrossX, acrossY] = [-wayY * side, wayX * side];
  RESTING.forEach((point, joint) => {
    const share = (joint / LASH_JOINTS) * coiled;
    const along = (mine ? DRAPE_M : LASH_M * 0.85) * share;
    const sway = (Math.sin(clock * 2.2 + share * 6 + side) * 0.18 + 0.25) * share * (mine ? 0.5 : 1);
    const [x, y] = [grip[0] + wayX * along + acrossX * sway, grip[1] + wayY * along + acrossY * sway];
    const floor = (ground.at?.(x, y, ground.feet) ?? ground.feet) + 0.03;
    const fallen = mine ? share ** 1.5 : Math.min(1, share / 0.3) * (2 - Math.min(1, share / 0.3));
    set(point, x, y, grip[2] + (floor - grip[2]) * fallen);
  });
  return RESTING;
}

/** The crack's pose shown, and the pose before it (none at its first): held in steps winding up to its blow, the blow
 *  held until its follow-through, and recoiling in steps, as a figure's frames step; each step shows the pose at its
 *  middle. */
export function heldCrack(crack: Crack): { now: Crack; before: Crack | null } {
  const { share, lands } = crack;
  const falls = followsFrom(lands);
  const posedAt = (to: number): Crack => ({ ...crack, share: to });
  const wound = (step: number) => posedAt(((step + 0.5) / WIND_POSES) * lands);
  if (share < lands) {
    const pose = Math.floor((share / lands) * WIND_POSES);
    return { now: wound(pose), before: pose > 0 ? wound(pose - 1) : null };
  }
  if (share < falls) return { now: posedAt(lands), before: wound(WIND_POSES - 1) };
  const back = (share - falls) / Math.max(1e-6, 1 - falls);
  const pose = Math.min(RECOIL_POSES - 1, Math.floor(back * RECOIL_POSES));
  const recoiled = (step: number) => posedAt(falls + ((step + 0.5) / RECOIL_POSES) * (1 - falls));
  return { now: recoiled(pose), before: pose > 0 ? recoiled(pose - 1) : posedAt(lands) };
}

/** A lash cracking from `grip` along (`aheadX`, `aheadY`) (a unit across the ground), laid in `into`: flung back and
 *  up over the shoulder through its first frames (through the caster's own eyes, `mine`, held up and out ahead of the
 *  knuckles, never back past the eye), then rolling out onto its line to `tip` as a wave from the hand, the tip
 *  snapping last on the blow; straight out from its blow, and recoiling in an S back to `rest` over its
 *  follow-through. */
function lashCracking(
  grip: Point,
  [aheadX, aheadY]: readonly [number, number],
  crack: Crack,
  tip: Point,
  rest: readonly Point[],
  mine: boolean,
  into: Joint[],
): Joint[] {
  const { share, lands } = crack;
  const falls = followsFrom(lands);
  const out = Math.hypot(tip[0] - grip[0], tip[1] - grip[1]);
  const rolled = (share / lands - ROLL_FROM) / (1 - ROLL_FROM);
  into.forEach((point, joint) => {
    const along = joint / LASH_JOINTS;
    // Straight out from the grip to the tip, laid as plain numbers: this runs for every joint, every frame.
    const outX = grip[0] + (tip[0] - grip[0]) * along;
    const outY = grip[1] + (tip[1] - grip[1]) * along;
    const outZ = grip[2] + (tip[2] - grip[2]) * along;
    if (share >= falls) {
      const back = Math.min(1, (share - falls) / Math.max(1e-6, 1 - falls));
      const [restX = outX, restY = outY, restZ = outZ] = rest[joint] ?? [];
      // Across the aim, to the right one way along the lash and the left the other, swelling and dying away.
      const swing = RECOIL_M * Math.sin(2 * Math.PI * along) * Math.sin(Math.PI * back);
      const [x, y] = [outX + (restX - outX) * back, outY + (restY - outY) * back];
      set(point, x - aheadY * swing, y + aheadX * swing, outZ + (restZ - outZ) * back);
      return;
    }
    if (share >= lands) {
      set(point, outX, outY, outZ - 0.12 * Math.sin(along * Math.PI));
      return;
    }
    let [x, y, z] = [0, 0, 0];
    if (mine) {
      const forth = out * along * 0.6;
      [x, y, z] = [grip[0] + aheadX * forth, grip[1] + aheadY * forth, grip[2] + out * along * 0.35];
    } else {
      // Swung from behind and low over the top toward ahead: the tip turns through the upright plane along the aim.
      const lag = (0.12 + (share / lands) * 0.75) * Math.PI - along * 0.9;
      const reach = LASH_M * 0.8 * along;
      const forth = -Math.cos(lag) * reach;
      [x, y, z] = [grip[0] + aheadX * forth, grip[1] + aheadY * forth, grip[2] + Math.sin(lag) * reach];
    }
    const roll = Math.min(1, Math.max(0, rolled * (1 + ROLL_LAG) - along * ROLL_LAG));
    const wave = WAVE_M * Math.sin(Math.PI * roll) * Math.min(1, along / WAVE_RISES);
    set(point, x + (outX - x) * roll, y + (outY - y) * roll, z + (outZ - z) * roll + wave);
  });
  return into;
}

/** The arc of dusk a crack flashes across its cone at its full reach, round `chest` about `aim`, its first
 *  `FLASH_TICKS` from the blow. */
function crackFlash(frame: Frame, chest: Point, aim: number): void {
  FLASH.forEach((point, joint) => {
    const turn = aim + LASH_HALF_CONE * ((joint / FLASH_JOINTS) * 2 - 1);
    set(point, chest[0] + Math.sin(turn) * LASH_REACH_M, chest[1] - Math.cos(turn) * LASH_REACH_M, chest[2]);
  });
  lineRibbon(frame.out, frame.eye, FLASH, PIXEL_M, STOPS[LIGHT] ?? GLOW, LASH_LEAST / 2);
}

/** `point` brought `metres` nearer the eye, laid in `into`. */
function towardEye(eye: Point, point: Point, metres: number, into: Joint): Joint {
  const share = metres / (Math.hypot(eye[0] - point[0], eye[1] - point[1], eye[2] - point[2]) || 1);
  return set(
    into,
    point[0] + (eye[0] - point[0]) * share,
    point[1] + (eye[1] - point[1]) * share,
    point[2] + (eye[2] - point[2]) * share,
  );
}

/** One stretch of a lash from `from` to `to`, `pixels` figure pixels across in `colour`, laid `nearer` the eye. */
function laySpan(
  frame: Frame,
  from: Point,
  to: Point,
  pixels: number,
  colour: readonly [number, number, number, number],
  nearer: number,
): void {
  const [start, end] = [SPAN[0], SPAN[1]];
  if (!start || !end) return;
  towardEye(frame.eye, from, nearer, start);
  towardEye(frame.eye, to, nearer, end);
  lineRibbon(frame.out, frame.eye, SPAN, pixels * PIXEL_M, colour, pixels > CORE_PIXELS ? LASH_LEAST : LASH_LEAST / 2);
}

/** A lick of glow rising off a lash at `from`, leaning back toward `hand`, `pixels` figure pixels long and two
 *  across. */
function layLick(frame: Frame, from: Point, hand: Point, pixels: number, thin: number): void {
  const [base, tip] = [LICK[0], LICK[1]];
  if (!base || !tip) return;
  const length = pixels * PIXEL_M;
  const [backX, backY] = [hand[0] - from[0], hand[1] - from[1]];
  const back = (LICK_LEAN * length) / (Math.hypot(backX, backY) || 1);
  set(base, from[0], from[1], from[2]);
  set(tip, from[0] + backX * back, from[1] + backY * back, from[2] + length);
  laySpan(frame, base, tip, 2 * thin, GLOW, 0);
}

/** A star of one pixel at `stop`, `along` the way from `from` to `to`, a little nearer the eye than the body. */
function layMote(frame: Frame, from: Point, to: Point, along: number, stop: number, thin: number): void {
  const mote = MOTES[stop];
  if (!mote) return;
  const [x, y, z] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  set(PLACE, from[0] + x * along, from[1] + y * along, from[2] + z * along);
  billboard(frame.out, mote, COSMIC, towardEye(frame.eye, PLACE, 2 * NEARER_M, PLACE), frame.eye, {
    cell: PIXEL_M * thin,
  });
}

/** One line of a lash (its stem, or a prong from joint `first` of the whole lash on), stretch by stretch: a glow
 *  wavering afresh each frame round a body of dusk tapering in steps, with stars in it and light running down it from
 *  the hand, and licks of glow rising off it (its body lit, its light white-hot and whole, as its blow lands). A prong
 *  has no light, stars or licks, and its far half breaks up into dots of light. Within `CLEAR_OF_EYE_M` of the eye it
 *  is its body and light alone: no glow, star or lick stands there. */
function layLine(frame: Frame, line: readonly Point[], first: number, look: LashLook): void {
  const { seed, beat, thin, hot } = look;
  const prong = first > 0;
  const hand = line[0];
  for (let joint = 0; joint + 1 < line.length; joint++) {
    const [from, to] = [line[joint], line[joint + 1]];
    if (!from || !to || !hand) continue;
    const whole = first + joint;
    const stretch = prong ? PRONG : (STRETCHES.find(({ to: end }) => joint / FORK_AT < end) ?? PRONG);
    if (prong && joint / (line.length - 1) >= DOTTED_FROM) {
      if ((whole + beat) % 2 === 0) laySpan(frame, from, to, stretch.body * thin, STOPS[hot ? HOT : LIGHT] ?? GLOW, 0);
      continue;
    }
    const chance = hashOf(seed, whole, beat);
    const waver = chance < WAVER_EACH ? -1 : chance >= 1 - WAVER_EACH ? 1 : 0;
    const clear = apartFrom(frame.eye, from) > CLEAR_OF_EYE_M;
    if (clear && hashOf(seed, whole, beat, 3) >= look.ragged)
      laySpan(frame, from, to, (stretch.glow + waver) * thin, GLOW, 0);
    laySpan(frame, from, to, stretch.body * thin, STOPS[hot ? LIGHT : DARK] ?? GLOW, 0);
    if (prong) continue;
    const running = (((whole - beat * PULSE_SPEED) % PULSE_GAP) + PULSE_GAP) % PULSE_GAP;
    if (hot || running < PULSE_LONG)
      laySpan(
        frame,
        from,
        to,
        CORE_PIXELS * thin,
        STOPS[hot || running === PULSE_LONG - 1 ? HOT : LIGHT] ?? GLOW,
        NEARER_M,
      );
    const speck = hashOf(seed, whole, beat, 6);
    if (!hot && speck < SPECKS && clear)
      layMote(frame, from, to, hashOf(seed, whole, beat, 7), speck < SPECKS / 3 ? HOT : LIGHT, thin);
    const licked = hashOf(seed, whole, beat, 4);
    if (licked < LICKS * (1 - look.ragged) && clear)
      layLick(frame, from, hand, 3 + Math.floor(hashOf(seed, whole, beat, 5) * (LICK_PIXELS - 2)), thin);
  }
}

/** A lash laid along `points` as `look` says: its stem, and its last stretch split into two prongs flicking aside,
 *  struck afresh every other frame, a light flickering at each tip; laid whole, its fork flickered out, unless
 *  `forked`. */
function layLash(frame: Frame, points: readonly Point[], look: LashLook): void {
  const end = points[points.length - 1];
  const from = points[FORK_AT];
  if (!end || !from) return;
  for (let joint = 0; joint <= FORK_AT; joint++) STEM[joint] = points[joint] ?? from;
  layLine(frame, STEM, 0, look);
  const [alongX, alongY] = [end[0] - from[0], end[1] - from[1]];
  const length = Math.hypot(alongX, alongY) || 1;
  PRONGS.forEach((prong, index) => {
    if (index > 0 && !look.forked) return;
    const side = index === 0 ? -1 : 1;
    const flick = (hashOf(look.seed, side, Math.floor(look.beat / 2)) - 0.5) * 2 * FLICK_M;
    prong.forEach((joint, step) => {
      const point = points[FORK_AT + step] ?? end;
      const share = step / Math.max(1, prong.length - 1);
      const spread = look.forked ? FORK_M * side * share + flick * Math.sin(Math.PI * share) : 0;
      set(joint, point[0] - (alongY / length) * spread, point[1] + (alongX / length) * spread, point[2]);
    });
    layLine(frame, prong, FORK_AT, look);
    const tip = prong[prong.length - 1];
    const glint = (look.beat + index) % 2 === 0 ? GLINTS[LIGHT] : MOTES[HOT];
    if (tip && glint && apartFrom(frame.eye, tip) > CLEAR_OF_EYE_M)
      billboard(frame.out, glint, COSMIC, towardEye(frame.eye, tip, 2 * NEARER_M, PLACE), frame.eye, {
        cell: PIXEL_M,
      });
  });
}

/** The wisps curling up off a lash laid along `points`, and the stars twinkling on it: each wisp rising off a joint
 *  chosen afresh each time it comes, through its four stages; each star a cross of light, then a glint cooling a stop
 *  a frame. None stands within `CLEAR_OF_EYE_M` of the eye. */
function layWisps(frame: Frame, points: readonly Point[], look: LashLook): void {
  const { seed, beat } = look;
  for (let wisp = 0; wisp < WISPS; wisp++) {
    const turn = beat + wisp * WISP_HOLD;
    const [life, stage] = [Math.floor(turn / (4 * WISP_HOLD)), Math.floor((turn % (4 * WISP_HOLD)) / WISP_HOLD)];
    const curl = Math.floor(hashOf(seed, wisp, life, 1) * 8);
    const point = points[2 + Math.floor(hashOf(seed, wisp, life) * (LASH_JOINTS - 3))];
    if (!point || apartFrom(frame.eye, point) < CLEAR_OF_EYE_M) continue;
    const middle: Point = [point[0], point[1], point[2] + (5.5 + stage * 2) * CELL_M * look.thin];
    billboard(frame.out, wispSprite(stage, curl), COSMIC, middle, frame.eye, {
      cell: CELL_M * look.thin,
      flip: curl % 2 === 1,
    });
  }
  for (let star = 0; star < STARS; star++) {
    const turn = beat + star * 2 + seed;
    const [life, stop] = [Math.floor(turn / 4), turn % 4];
    const point = points[1 + Math.floor(hashOf(seed, star, life, 2) * (LASH_JOINTS - 2))];
    const shown = [STAR, GLINTS[LIGHT], GLINTS[BODY]][stop];
    if (!point || !shown || apartFrom(frame.eye, point) < CLEAR_OF_EYE_M) continue;
    const up = (hashOf(seed, star, life, 3) * 6 - 1) * CELL_M;
    billboard(frame.out, shown, COSMIC, towardEye(frame.eye, lift(point, up), 3 * NEARER_M, PLACE), frame.eye, {
      cell: CELL_M * look.thin,
    });
  }
}

/** A crack's afterimage laid along `points`, the pose before the one shown: a dark smear two pixels wide, every other
 *  stretch of it left out. */
function laySmear(frame: Frame, points: readonly Point[], thin: number): void {
  for (let joint = 0; joint + 1 < points.length; joint += 2) {
    const [from, to] = [points[joint], points[joint + 1]];
    if (from && to) laySpan(frame, from, to, SMEAR_PIXELS * thin, SMEAR, 0);
  }
}

/** Whether lashes `seed` show their forks on `beat`: always, until over their last 2 s (`winding`) the forks flicker,
 *  shown on a share of the beats that falls to `WIND_FORKS` at the last. */
export const forkedOn = (seed: number, beat: number, winding: number): boolean =>
  hashOf(seed, beat, 5) >= (1 - WIND_FORKS) * winding;

/** The Shadow Lashes going up in smoke at the grips they were last drawn from, once: as the page ends the player's
 *  own, else as the room lets them go; small by the eye, through the caster's own. */
export function lashesGone(frame: Frame, spell: KeptSpell, kept: Kept, lands: Lands): void {
  if (!kept.over)
    kept.grips?.forEach((grip, hand) => {
      const near = apartFrom(frame.eye, grip) < 1 ? NEAR_GRIP : 1;
      lands.add('smoke', grip, COSMIC, frame.clock, { seed: spell.id * 3 + hand, size: 1.4 * near });
      lands.add('pop', grip, COSMIC, frame.clock, { size: 1.2 * near });
    });
  kept.over = true;
}

/** The Shadow Lashes in their caster's hands: each grip at the drawn figure's hand (the first person's fists through
 *  the caster's own eyes; the figure's keys where the page does not know its hands), each lash at rest trailing behind
 *  the way the figure faces, or cracking from the hand the shown move throws as the caster's swing goes, out to the
 *  struck foe nearest the aim its blow had or its full reach ahead, its pose before left as a smear. As they rise each
 *  hand puffs once, there. The player's own end as the page ends them. */
export function shadowLashes(frame: Frame, spell: KeptSpell, { first, kept }: Where, lands: Lands): void {
  const caster = casterOf(frame, spell);
  if (!caster) return;
  const lashes = caster.statuses?.lashes ?? 0;
  if (caster.id === frame.own && lashes <= 0 && !cracking(lashes, caster.action)) {
    lashesGone(frame, spell, kept, lands);
    return;
  }
  kept.over = false;
  if (blinking(frame, spell)) return;
  const mine = ownEyes(frame, caster);
  const crack = crackOf(caster.action);
  const aim = frame.crackAims.get(caster.id) ?? caster.aim;
  const ahead = [Math.sin(aim), -Math.cos(aim)] as const;
  const struck = frame.foes.find((foe) => foe.id === crackStruck(frame, caster.id));
  const chest = lift(caster.feet, CHEST_M + caster.lift);
  const tip: Point = struck
    ? lift(struck.feet, CHEST_M)
    : [chest[0] + ahead[0] * LASH_REACH_M, chest[1] + ahead[1] * LASH_REACH_M, chest[2]];
  // The crack leaves the hand the shown move throws: the first person's and the keys' own, the drawn figure's by its
  // move (the cast standing in throws the left).
  const throwing = crack && (mine || !caster.hands ? crack.left : throwsLeft(caster.anim, crack.left));
  const action = caster.action;
  const flashing = action?.kind === 'attack' && crack ? action.elapsed - action.strike : -1;
  // Through the caster's own eyes it lies on the ground: at the chest it would stand on the horizon as a line.
  if (flashing >= 0 && flashing < FLASH_TICKS) crackFlash(frame, mine ? lift(caster.feet, 0.05) : chest, aim);
  // Through the caster's own eyes a lash at rest lies ahead, where they can see it; else it trails behind the figure.
  const way = mine ? ahead : ([-Math.sin(caster.facing), Math.cos(caster.facing)] as const);
  const ground = { feet: caster.feet[2], at: frame.groundAt };
  // Through the caster's own eyes they uncoil from the fists as they are cast.
  const coiled = mine ? Math.min(1, (spell.age + 1) / UNCOIL_TICKS) : 1;
  const body = lift(caster.feet, caster.lift);
  const beat = Math.floor(frame.clock * HELD_HZ);
  // Over their last 2 s they fray: thinning, their glow breaking up, their forks flickering.
  const winding = windingOf(frame, spell);
  const thin = (1 - WIND_THIN * winding) * (mine ? OWN_THIN : 1);
  const forked = forkedOn(spell.id, beat, winding);
  const grips = (kept.grips ??= [
    [0, 0, 0],
    [0, 0, 0],
  ]);
  for (const left of [false, true]) {
    const drawn = mine ? frame.ownHands?.[left ? 0 : 1] : caster.hands?.[left ? 0 : 1];
    const grip = drawn ?? inWorld(body, crack ? aim : caster.facing, gripAt(left, crack));
    set(grips[left ? 0 : 1], grip[0], grip[1], grip[2]);
    const rest = lashAtRest(grip, way, left ? -1 : 1, ground, beat / HELD_HZ, coiled, mine);
    const swinging = crack && throwing === left ? crack : null;
    const posed = swinging && heldCrack(swinging);
    const points = posed ? lashCracking(grip, ahead, posed.now, tip, rest, mine, SWUNG) : rest;
    // Through the caster's own eyes the afterimage would stand as a slab before the view.
    if (posed?.before && !mine) laySmear(frame, lashCracking(grip, ahead, posed.before, tip, rest, mine, BEFORE), thin);
    const hot = !!swinging && crackFrame(swinging) === 2;
    const look = { seed: spell.id * 2 + (left ? 1 : 0), beat, thin, hot, forked };
    layLash(frame, points, { ...look, ragged: WIND_RAGGED * winding });
    layWisps(frame, points, { ...look, ragged: 0 });
    // The lashes rise out of dusk in both hands; through the caster's own eyes the dusk would stand against the eye.
    if (first && !mine) {
      lands.add('pop', grip, COSMIC, frame.clock);
      lands.add('smoke', grip, COSMIC, frame.clock, { seed: spell.id * 3 + (left ? 1 : 0), size: 1.6 });
      frame.sparks.burst(grip, [0, 0], 14, COSMIC);
    }
  }
}

/** The foe the newest crack of `caster`'s struck nearest its aim, if it struck one. */
function crackStruck(frame: Frame, caster: number): number | null {
  return frame.cracks.get(caster) ?? null;
}

/** A lash's crack: as it lands, its tip flashes white-hot where it reaches, sparks of dusk thrown off it, and a star
 *  there where it struck nothing: each foe it strikes has its one star where the hit lands (`landed`). */
export function crack(frame: Frame, spell: KeptSpell, { first }: Where, lands: Lands): void {
  const struck = frame.foes.find((foe) => foe.id === spell.seeks);
  const tip = struck ? lift(struck.feet, CHEST_M) : spell.heads;
  if (!tip) return;
  // Through the player's own eyes one near them is drawn small and thin, or it would cross the whole view.
  const near = frame.firstPerson && apartFrom(frame.eye, tip) < NEAR_SMALL_M ? NEAR_CRACK : 1;
  const star = GLINTS[HOT - stepOf(shareOf(spell), 3)] ?? STAR;
  if (spell.age < 4) billboard(frame.out, star, COSMIC, tip, frame.eye, { cell: near * CELL_M });
  if (!first) return;
  frame.sparks.burst(tip, [0, 0], 12, COSMIC, 1, near);
  if (!struck) lands.add('impact', tip, COSMIC, frame.clock, { size: 0.6 });
}
