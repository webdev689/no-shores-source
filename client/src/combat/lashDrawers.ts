// The Shadow Lashes drawn as they go with their caster: two lashes of dusk, forked at their ends, hanging from the
// caster's grips and trailing as they run, flung back over the shoulder, cracked straight out at what they strike, and
// falling back; through the caster's own eyes they leave the first person's fists. And each crack as it lands.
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
import { BODY, CELL_M, GLINTS, HOT, LIGHT, STAR, billboard, hashOf, stepOf } from './spellPixels.ts';

/** Over their last 2 s the lashes' light thins by this share, their forks shown on this share of their frames at the
 *  last. */
const WIND_THIN = 0.5;
const WIND_FORKS = 0.3;
/** Through the player's own eyes a crack's star and sparks near them (`NEAR_SMALL_M`) are drawn this share of their
 *  size. */
const NEAR_CRACK = 0.4;
/** A grip within a metre of the eye puffs this share of its size, as the storm pops at the first person's hand. */
const NEAR_GRIP = 0.25;

/** A lash: its joints, its length at rest (metres), how wide it and its core are across (two figure pixels and one),
 *  the share of it that forks, how far each prong spreads, and the least it stands across far off. */
const LASH_JOINTS = 18;
const LASH_M = 2.8;
export const LASH_WIDE = CELL_M;
export const LASH_CORE = CELL_M / 2;
const FORK_SHARE = 1 / 3;
const FORK_M = 0.4;
const LASH_LEAST = 0.0024;
/** Through the caster's own eyes a lash at rest drapes this far ahead of the knuckles (metres) down to the ground, and
 *  uncoils from them over this long as it is cast (ticks). */
const DRAPE_M = 3;
const UNCOIL_TICKS = 18;
/** A crack: it rolls out onto its line from this share of the way to its blow, the hand's end first and the tip this
 *  much later, a wave this high running along it; it recoils in an S this wide over its follow-through; and an arc of
 *  dusk flashes across its cone at its full reach for its first ticks from the blow, laid in this many joints. */
const ROLL_FROM = 0.5;
const ROLL_LAG = 1.5;
const WAVE_M = 0.25;
const RECOIL_M = 0.45;
const FLASH_TICKS = 4;
const FLASH_JOINTS = 16;
/** Where a lash's joints are laid each frame, at rest and swung, its stem and its two prongs: kept, never made anew. */
const FORK_AT = Math.round(LASH_JOINTS * (1 - FORK_SHARE));
const RESTING = joints(LASH_JOINTS + 1);
const SWUNG = joints(LASH_JOINTS + 1);
const STEM: Point[] = RESTING.slice(0, FORK_AT + 1);
const PRONGS = [joints(LASH_JOINTS - FORK_AT + 1), joints(LASH_JOINTS - FORK_AT + 1)] as const;
/** Each line a lash is laid as, and the storm's ring of static: kept, never made anew. */
const LINES = [STEM, PRONGS[0], PRONGS[1]] as const;
const FLASH = joints(FLASH_JOINTS + 1);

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

/** A lash cracking from `grip` along (`aheadX`, `aheadY`) (a unit across the ground), laid in `SWUNG`: flung back and
 *  up over the shoulder through its first frames (through the caster's own eyes, `mine`, held up and out ahead of the
 *  knuckles, never back past the eye), then rolling out onto its line to `tip` as a wave from the hand, the tip
 *  snapping last on the blow; straight out from its blow, and recoiling in an S back to `rest` over its
 *  follow-through. */
function lashCracking(
  grip: Point,
  aheadX: number,
  aheadY: number,
  crack: Crack,
  tip: Point,
  rest: readonly Point[],
  mine: boolean,
): Joint[] {
  const { share, lands } = crack;
  const falls = followsFrom(lands);
  const out = Math.hypot(tip[0] - grip[0], tip[1] - grip[1]);
  const rolled = (share / lands - ROLL_FROM) / (1 - ROLL_FROM);
  SWUNG.forEach((point, joint) => {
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
    const wave = WAVE_M * Math.sin(Math.PI * roll);
    set(point, x + (outX - x) * roll, y + (outY - y) * roll, z + (outZ - z) * roll + wave);
  });
  return SWUNG;
}

/** The arc of dusk a crack flashes across its cone at its full reach, round `chest` about `aim`, its first
 *  `FLASH_TICKS` from the blow. */
function crackFlash(frame: Frame, chest: Point, aim: number): void {
  FLASH.forEach((point, joint) => {
    const turn = aim + LASH_HALF_CONE * ((joint / FLASH_JOINTS) * 2 - 1);
    set(point, chest[0] + Math.sin(turn) * LASH_REACH_M, chest[1] - Math.cos(turn) * LASH_REACH_M, chest[2]);
  });
  lineRibbon(frame.out, frame.eye, FLASH, LASH_CORE, colourOf(COSMIC, LIGHT, 1), LASH_LEAST / 2);
}

/** A lash laid along `points`: its body two figure pixels across in dusk, its core one in the element's light
 *  (white-hot as it cracks), its last stretch split into two prongs; `fray` of its width as it winds down, and laid
 *  whole, its fork flickered out, unless `forked`. */
function layLash(frame: Frame, points: readonly Point[], hot: boolean, fray = 1, forked = true): void {
  const end = points[points.length - 1];
  const from = points[FORK_AT];
  if (!end || !from) return;
  const [wide, core] = [LASH_WIDE * fray, LASH_CORE * fray];
  if (!forked) {
    lineRibbon(frame.out, frame.eye, points, wide, colourOf(COSMIC, BODY, 1), LASH_LEAST);
    lineRibbon(frame.out, frame.eye, points, core, colourOf(COSMIC, hot ? HOT : LIGHT, 1), LASH_LEAST / 2);
    return;
  }
  for (let joint = 0; joint <= FORK_AT; joint++) STEM[joint] = points[joint] ?? from;
  const [alongX, alongY] = [end[0] - from[0], end[1] - from[1]];
  const length = Math.hypot(alongX, alongY) || 1;
  PRONGS.forEach((prong, index) => {
    const side = index === 0 ? -1 : 1;
    prong.forEach((joint, step) => {
      const point = points[FORK_AT + step] ?? end;
      const spread = (FORK_M * side * step) / Math.max(1, prong.length - 1);
      set(joint, point[0] - (alongY / length) * spread, point[1] + (alongX / length) * spread, point[2]);
    });
  });
  for (const line of LINES) {
    lineRibbon(frame.out, frame.eye, line, wide, colourOf(COSMIC, BODY, 1), LASH_LEAST);
    lineRibbon(frame.out, frame.eye, line, core, colourOf(COSMIC, hot ? HOT : LIGHT, 1), LASH_LEAST / 2);
  }
}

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
 *  struck foe nearest the aim its blow had or its full reach ahead. As they rise each hand puffs once, there. The
 *  player's own end as the page ends them. */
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
  const [east, south] = [Math.sin(aim), -Math.cos(aim)];
  const struck = frame.foes.find((foe) => foe.id === crackStruck(frame, caster.id));
  const chest = lift(caster.feet, CHEST_M + caster.lift);
  const tip: Point = struck
    ? lift(struck.feet, CHEST_M)
    : [chest[0] + east * LASH_REACH_M, chest[1] + south * LASH_REACH_M, chest[2]];
  // The crack leaves the hand the shown move throws: the first person's and the keys' own, the drawn figure's by its
  // move (the cast standing in throws the left).
  const throwing = crack && (mine || !caster.hands ? crack.left : throwsLeft(caster.anim, crack.left));
  const action = caster.action;
  const flashing = action?.kind === 'attack' && crack ? action.elapsed - action.strike : -1;
  // Through the caster's own eyes it lies on the ground: at the chest it would stand on the horizon as a line.
  if (flashing >= 0 && flashing < FLASH_TICKS) crackFlash(frame, mine ? lift(caster.feet, 0.05) : chest, aim);
  // Through the caster's own eyes a lash at rest lies ahead, where they can see it; else it trails behind the figure.
  const way = mine ? ([east, south] as const) : ([-Math.sin(caster.facing), Math.cos(caster.facing)] as const);
  const ground = { feet: caster.feet[2], at: frame.groundAt };
  // Through the caster's own eyes they uncoil from the fists as they are cast.
  const coiled = mine ? Math.min(1, (spell.age + 1) / UNCOIL_TICKS) : 1;
  const body = lift(caster.feet, caster.lift);
  // Over their last 2 s they fray: their light thinning and their forks flickering, held four frames at a time.
  const winding = windingOf(frame, spell);
  const fray = 1 - WIND_THIN * winding;
  const forked = hashOf(spell.id, Math.floor(frame.clock * 15), 5) >= (1 - WIND_FORKS) * winding;
  const grips = (kept.grips ??= [
    [0, 0, 0],
    [0, 0, 0],
  ]);
  for (const left of [false, true]) {
    const drawn = mine ? frame.ownHands?.[left ? 0 : 1] : caster.hands?.[left ? 0 : 1];
    const grip = drawn ?? inWorld(body, crack ? aim : caster.facing, gripAt(left, crack));
    set(grips[left ? 0 : 1], grip[0], grip[1], grip[2]);
    const rest = lashAtRest(grip, way, left ? -1 : 1, ground, frame.clock, coiled, mine);
    const swinging = crack && throwing === left ? crack : null;
    const points = swinging ? lashCracking(grip, east, south, swinging, tip, rest, mine) : rest;
    layLash(frame, points, !!swinging && crackFrame(swinging) === 2, fray, forked);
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
