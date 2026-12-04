// Each spell's look through its life, from the frame it is first seen to the frame after the room lets it go: what it
// shows as it starts, what it does while it lasts, and what it leaves as it lands or ends. The Animas' own drawers,
// going with their casters, are `animaDrawers.ts`'s.
import type { GlowElement } from '../elementGlow.ts';
import { SPELLS } from '../network/artMessages.ts';
import { animaEnded, crack, orb, shadowLashes, storm, sunwell } from './animaDrawers.ts';
import type { KeptSpell } from './spellEffects.ts';
import type { Lands } from './spellLands.ts';
import { boltLine, colourOf, groundRing, groundStrip, groundWidth, jagged, runeRing, trailLine } from './spellLines.ts';
import { bearing, viewOf } from '../player/figures.ts';
import { forgedBird } from './forgedBirds.ts';
import {
  BLAZE,
  CHEST_M,
  CHEST_UP,
  COSMIC,
  type Frame,
  DAGGER_EVERY_TICKS,
  LASH_BOLTS,
  LASH_HALF,
  type Point,
  TRAIL_S,
  VOLT,
  apartFrom,
  blinking,
  casterOf,
  facesLeft,
  lashEnd,
  lashed,
  lift,
  onBody,
  shareOf,
  strikeOf,
  toward,
} from './spellPlaces.ts';
import { GLOW_RAMPS } from '../elementGlow.ts';
import {
  BODY,
  CELL_M,
  FIRE_BIRD,
  GLINTS,
  HOT,
  LIGHT,
  STAR,
  billboard,
  birdSprite,
  bladeSprite,
  hashOf,
  novaSprite,
  puffSprite,
  stepOf,
} from './spellPixels.ts';

/** Quicken's ring at the feet, swelling in three steps (metres), and its joints. */
const QUICKEN_RING_M = [0.8, 1.4, 2] as const;
const RING_JOINTS = 20;
/** Arc Lash: the ticks its bolts take to reach out, its lines over its first ticks, and each third of its life's,
 *  fading; how long a bolt's fork is at most (metres) and how far it turns off its bolt (radians); the width of the
 *  wave it sweeps over the ground (metres). */
const LASH_GROW_TICKS = 6;
const LASH_FLASH_TICKS = 2;
const LASH_FLASH = { core: 0.08, glow: 0.24, opacity: 1 } as const;
const LASH_FORK_M = 1.4;
const LASH_FORK_TURN = 0.7;
const LASH_WAVE_M = 0.3;
const LASH_FADES = [
  { core: 0.05, glow: 0.16, opacity: 1 },
  { core: 0.035, glow: 0.1, opacity: 0.85 },
  { core: 0, glow: 0.06, opacity: 0.6 },
] as const;
/** Mend's embers and the crosses rising off its caster; the Dawnflare's beats a second; the Dawnflare's lane laid this
 *  often (seconds) under its bird, which flies this much higher than its caster's chest,
 *  its cells three of a figure's pixels; Vanish's motes; Quicken's sparks. */
const MEND_EMBERS = 24;
const MEND_CROSSES = 8;
const FLARE_BEATS_HZ = 10;
const LANE_EVERY_S = 1 / 30;
const FLARE_RAISE_M = 0.4;
const FLARE_CELL_M = 1.5 * CELL_M;
const FLARE_NEAR_M = 2;
/** The Dawnflare's flame licking up off its lane at every this many of the lane's pieces, and its trail's width (times
 *  an orb's). */
const FLARE_FLAME_LANES = 5;
const FLARE_TRAIL = 2;
const VANISH_MOTES = 18;
const VANISH_SMOKE = 6;
const QUICKEN_SPARKS = 16;
/** Dusk Daggers: its two rings of blades, the outer and the inner turning against it, each with how many blades, how
 *  far out on the ring they whirl (a share of its radius), their height and their orbit (radians a second); the
 *  blades' own turn; the ticks its edge flashes at each strike; the ticks its blades take to rain in, from how high
 *  (metres) and how far out (times their own ring); how far behind each outer blade its afterimage turns (radians);
 *  the inner ring's dashes, where it stands (a share of the radius) and how fast it turns; the motes rising in it,
 *  how long each takes and how high it rises. */
const BLADE_TIERS = [
  { blades: 8, out: 0.8, up: 0.9, orbit: 3 },
  { blades: 4, out: 0.4, up: 0.55, orbit: -4.5 },
] as const;
const BLADE_UP_M = BLADE_TIERS[0].up;
const BLADE_SPIN = 9;
const STRUCK_TICKS = 2;
const RAIN_TICKS = 12;
const RAIN_UP_M = 4;
const RAIN_OUT = 0.6;
const AFTER_TURN = 0.3;
const DASHES = 10;
const DASHED_AT = 0.55;
const DASH_TURN = -1.5;
const DAGGER_MOTES = 16;
const DAGGER_MOTE_S = 1.4;
const DAGGER_MOTE_M = 1.6;
/** An afterimage's stops: a blade's own in the element's darker two. */
const COSMIC_RAMP = GLOW_RAMPS[COSMIC];
const AFTER_RAMP = [COSMIC_RAMP[0], COSMIC_RAMP[0], COSMIC_RAMP[1], COSMIC_RAMP[1]] as const;

/** What a drawer keeps of each spell from frame to frame: the aim its caster had as it was first seen, the way it last
 *  flew (its caster's aim until it has flown), the place and clock it last left a mark at, and the strikes it has
 *  marked. */
export interface Kept {
  aim: number;
  heading: number;
  mark: Point | null;
  markAt: number;
  marked: number;
  /** Whether its end is drawn already: the player's own storm pops as the page lands them, their lashes go up in
   *  smoke as the page ends them. */
  over: boolean;
  /** Where the lashes' grips were last drawn (left, then right), where they go up in smoke. */
  grips: [[number, number, number], [number, number, number]] | null;
}

/** A spell's place this frame, whether this is its first, where it has been lately (orbs and bolts), and what is kept
 *  of it. */
export interface Where {
  readonly at: Point;
  readonly first: boolean;
  readonly trail: readonly { readonly at: Point; readonly age: number }[];
  readonly kept: Kept;
}

/** Quicken: a ring of static round the caster's feet, and three bolts climbing their front as the haste takes them,
 *  on their figure aloft as a Tempest holds it. */
function quicken(frame: Frame, spell: KeptSpell, { at, first }: Where, lands: Lands): void {
  const step = stepOf(shareOf(spell), QUICKEN_RING_M.length);
  const radius = QUICKEN_RING_M[step] ?? 1;
  const strike = strikeOf(frame, spell);
  const ring: Point[] = [];
  for (let joint = 0; joint <= RING_JOINTS; joint++) {
    const angle = (joint / RING_JOINTS) * 2 * Math.PI;
    const out = radius + (hashOf(strike, joint % RING_JOINTS) - 0.5) * 0.3;
    ring.push([at[0] + Math.sin(angle) * out, at[1] - Math.cos(angle) * out, at[2]]);
  }
  groundStrip(frame.ground, ring, groundWidth(frame.eye, at, 0.24), colourOf(VOLT, BODY, 0.75));
  groundStrip(frame.ground, ring, groundWidth(frame.eye, at, 0.08), colourOf(VOLT, step ? LIGHT : HOT, 1));
  if (!first) return;
  const body = lift(at, casterOf(frame, spell)?.lift ?? 0);
  frame.sparks.burst(lift(body, 0.1), [0, 0], QUICKEN_SPARKS, VOLT);
  // Three bolts climb the caster's front as the haste takes them, from their feet to their chest.
  for (let zap = 0; zap < 3; zap++) {
    const foot = onBody(body, frame.eye, zap / 2, -0.13, 0.2);
    const chest = onBody(body, frame.eye, 0.3 + zap * 0.2, CHEST_UP + 0.1, 0.1);
    lands.add('zap', foot, VOLT, frame.clock, { to: chest, seed: spell.id * 3 + zap });
  }
}

/** Arc Lash: bolts from the caster's chest (aloft as a Tempest holds them) through its cone, white-hot and thick as
 *  they leave, each landing on a foe's chest or fanning out and throwing a fork off its way, a wave of static sweeping
 *  over the cone's ground as they reach, scorching it under them; each foe struck jolts, a ring at its feet and a zap
 *  earthing from its chest. */
function arcLash(frame: Frame, spell: KeptSpell, { at: chest, first, kept }: Where, lands: Lands): void {
  const from = lift(chest, casterOf(frame, spell)?.lift ?? 0);
  const heads = spell.heads ?? [from[0], from[1] - 1, from[2]];
  const bearing = Math.atan2(heads[0] - from[0], -(heads[1] - from[1]));
  const grown = Math.min(1, (spell.age + 1) / LASH_GROW_TICKS);
  const strike = strikeOf(frame, spell);
  const step = stepOf(shareOf(spell), LASH_FADES.length);
  const fade = spell.age < LASH_FLASH_TICKS ? LASH_FLASH : (LASH_FADES[step] ?? LASH_FADES[0]);
  // The bolts find the foes in the cone, each landing on one's chest; the rest fan out through it.
  const struck = lashed(frame.foes, from, bearing, spell.radius + 0.5);
  const reached = grown >= 1 && kept.marked === 0;
  const floor = (point: Point): Point => [point[0], point[1], chest[2] - CHEST_M];
  // The wave: white-hot as it sweeps out, then light, then the element's body, gone over the last third.
  const wave = spell.radius * grown;
  const waveWidth = groundWidth(frame.eye, floor(from), LASH_WAVE_M);
  const waveStop = grown < 1 ? HOT : step === 0 ? LIGHT : BODY;
  if (step < LASH_FADES.length - 1 && wave > waveWidth)
    groundRing(frame.ground, floor(from), wave - waveWidth, wave, colourOf(VOLT, waveStop, 1), [
      bearing - LASH_HALF,
      bearing + LASH_HALF,
    ]);
  const thin = { core: fade.core * 0.6, glow: fade.glow * 0.6, opacity: fade.opacity };
  for (let bolt = 0; bolt < LASH_BOLTS; bolt++) {
    const foe = struck[bolt];
    const end = foe
      ? onBody(foe.feet, frame.eye, 0.3 + hashOf(strike, bolt) * 0.4, CHEST_UP)
      : lashEnd(from, bearing, spell.radius, bolt, strike);
    const line = jagged(from, toward(from, end, grown), 8, 0.28, strike * 31 + bolt);
    boltLine(frame.out, frame.eye, line, VOLT, fade);
    // A fork thrown off the bolt's way at one of its middle joints, struck afresh with it.
    const joint = line[3 + Math.floor(hashOf(strike, bolt, 1) * 3)];
    if (joint && grown >= 0.5) {
      const turn =
        Math.atan2(end[0] - from[0], -(end[1] - from[1])) + (hashOf(strike, bolt, 2) < 0.5 ? -1 : 1) * LASH_FORK_TURN;
      const long = LASH_FORK_M * (0.5 + hashOf(strike, bolt, 3) / 2);
      const tip: Point = [joint[0] + Math.sin(turn) * long, joint[1] - Math.cos(turn) * long, joint[2] - long * 0.3];
      boltLine(frame.out, frame.eye, jagged(joint, tip, 4, 0.15, strike * 17 + bolt), VOLT, thin);
    }
    if (first) lands.add('scorch', floor(from), VOLT, frame.clock, { to: floor(end), seed: spell.id * 7 + bolt });
    if (reached) {
      frame.sparks.burst(end, [0, 0], foe ? 8 : 4, VOLT);
      if (foe) {
        lands.add('impact', onBody(foe.feet, frame.eye, 0.5, CHEST_UP, 0.1), VOLT, frame.clock);
        lands.add('ring', foe.feet, VOLT, frame.clock, { size: 0.5 });
        lands.add('zap', end, VOLT, frame.clock, {
          to: onBody(foe.feet, frame.eye, 0.5, 0, 0.1),
          seed: spell.id + bolt,
        });
      }
    }
  }
  if (reached) kept.marked = 1;
  if (first) {
    lands.add('impact', from, VOLT, frame.clock, { size: 0.7 });
    frame.sparks.burst(from, [Math.sin(bearing), -Math.cos(bearing)], 10, VOLT);
  }
}

/** Mend: a nova over its caster's chest and crosses of light rising off them, on their figure aloft as a Tempest
 *  holds it. */
function mend(frame: Frame, spell: KeptSpell, { at, first }: Where): void {
  const caster = casterOf(frame, spell);
  const feet = caster ? lift(caster.feet, caster.lift) : at;
  // Over the caster's figure and its cast, nearer the eye than both.
  const chest = onBody(feet, frame.eye, 0.5, CHEST_UP, 0.25);
  billboard(frame.out, novaSprite(shareOf(spell)), BLAZE, chest, frame.eye);
  // Crosses of light rising off the healed, cooling as they rise.
  const share = shareOf(spell);
  for (let cross = 0; cross < MEND_CROSSES; cross++) {
    const rise = (share + hashOf(spell.id, cross, 1) * 0.5) % 1;
    const place = onBody(feet, frame.eye, hashOf(spell.id, cross, 2), rise * 1.1, 0.1);
    billboard(frame.out, GLINTS[HOT - stepOf(rise, 3)] ?? STAR, BLAZE, place, frame.eye);
  }
  if (first) frame.sparks.burst(chest, [0, 0], MEND_EMBERS, BLAZE);
}

/** The Dawnflare: the forge's fire bird flying from its caster's chest (aloft as a Tempest holds them) in a flare of
 *  flame, beating its wings, a trail of fire and embers behind it, and a lane of fire burning on the ground beneath it,
 *  flames licking up off it as it passes. */
function dawnflare(frame: Frame, spell: KeptSpell, { at, first, trail, kept }: Where, lands: Lands): void {
  const heads = spell.heads ?? at;
  // At its end, where it heads is where it is: it keeps the way it flew.
  if (Math.hypot(heads[0] - at[0], heads[1] - at[1]) > 1e-3) kept.heading = bearing(at[0], at[1], heads[0], heads[1]);
  const raise = FLARE_RAISE_M + (casterOf(frame, spell)?.lift ?? 0);
  const bird = lift(at, raise);
  const flip = facesLeft(frame.eye, bird, [Math.sin(kept.heading), -Math.cos(kept.heading)]);
  const beat = Math.floor(frame.clock * FLARE_BEATS_HZ) % 4;
  const trailed = trail.map((point) => ({ at: lift(point.at, raise), age: point.age }));
  trailLine(frame.out, frame.eye, trailed, BLAZE, TRAIL_S, FLARE_TRAIL);
  // The forge's bird, turned to the eye as it flies and its cells a figure's own pixels, once it has come; until then
  // the spell's own, coarser and side on.
  const seen = viewOf(kept.heading, bird[0], bird[1], frame.eye[0], frame.eye[1]);
  const forged = forgedBird('fire', seen.view, beat, strikeOf(frame, spell));
  const picture = forged ?? birdSprite(FIRE_BIRD, beat, strikeOf(frame, spell));
  // As it flies out past the camera it would fill the view: its embers alone show there.
  if (apartFrom(frame.eye, bird) > FLARE_NEAR_M)
    billboard(frame.out, picture, BLAZE, bird, frame.eye, {
      flip: forged ? seen.flip : flip,
      cell: forged ? CELL_M / 2 : FLARE_CELL_M,
    });
  frame.sparks.trail(bird, BLAZE, frame.seconds * 3);
  if (first) {
    lands.add('flame', lift(bird, -0.3), BLAZE, frame.clock, { size: 0.9 });
    frame.sparks.burst(bird, [Math.sin(kept.heading), -Math.cos(kept.heading)], 16, BLAZE);
  }
  // The ground burns where it passes, flames licking up off it.
  const ground: Point = [at[0], at[1], at[2] - CHEST_M];
  if (first) [kept.mark, kept.markAt] = [ground, frame.clock];
  if (kept.mark && frame.clock - kept.markAt >= LANE_EVERY_S) {
    lands.add('lane', kept.mark, BLAZE, frame.clock, { to: ground, seed: spell.id * 97 + kept.marked++ });
    if (kept.marked % FLARE_FLAME_LANES === 0) lands.add('flame', ground, BLAZE, frame.clock, { size: 0.6 });
    [kept.mark, kept.markAt] = [ground, frame.clock];
  }
}

/** Where Dusk Daggers' blades whirl at `clock`, `age` ticks into its life about `middle`, `radius` out: each ring's
 *  blades in turn, the outer's first, each with its turn on its orbit; raining in from on high and further out over
 *  their first ticks. */
function bladesOf(
  middle: Point,
  radius: number,
  clock: number,
  age: number,
): { at: Point; angle: number; outer: boolean }[] {
  const fall = Math.max(0, 1 - (age + 1) / RAIN_TICKS);
  return BLADE_TIERS.flatMap(({ blades, out, up, orbit }, tier) =>
    Array.from({ length: blades }, (unused, blade) => {
      const angle = clock * orbit + (blade / blades) * 2 * Math.PI;
      const far = radius * out * (1 + fall * RAIN_OUT);
      const bob = Math.round(Math.sin(clock * 3 + blade + tier) * 2) * CELL_M;
      const high = middle[2] + up + bob + Math.round(fall * fall * RAIN_UP_M * 8) / 8;
      return {
        at: [middle[0] + Math.sin(angle) * far, middle[1] - Math.cos(angle) * far, high] as Point,
        angle,
        outer: tier === 0,
      };
    }),
  );
}

/** Dusk Daggers: a rune ring on the ground, its edge white-hot at each strike, a ring of dashes inside it turning
 *  against the blades and stars rising off its floor; two rings of blades whirling over it, the inner against the
 *  outer, each outer one trailing its afterimage, all raining in as it lands with a burst; at each strike the nearest
 *  blade lunges at each foe inside and slashes across it. */
function duskDaggers(frame: Frame, spell: KeptSpell, { at, first, kept }: Where, lands: Lands): void {
  const struck = spell.age % DAGGER_EVERY_TICKS < STRUCK_TICKS;
  runeRing(frame.ground, at, spell.radius, COSMIC, { struck, eye: frame.eye });
  const dashed = spell.radius * DASHED_AT;
  const edge = groundWidth(frame.eye, at, 0.1);
  const turn = frame.clock * DASH_TURN;
  for (let dash = 0; dash < DASHES; dash++) {
    const from = turn + (dash / DASHES) * 2 * Math.PI;
    const arc = [from, from + Math.PI / DASHES] as const;
    groundRing(frame.ground, at, dashed - edge, dashed, colourOf(COSMIC, struck ? LIGHT : BODY, 1), arc);
  }
  const blades = bladesOf(at, spell.radius, frame.clock, spell.age);
  if (first) {
    lands.add('ring', at, COSMIC, frame.clock, { size: spell.radius / 3.6 });
    frame.sparks.burst(lift(at, 0.2), [0, 0], 20, COSMIC);
  }
  // At each strike the nearest blade lunges at each foe inside, and a slash crosses it.
  const strike = Math.floor(spell.age / DAGGER_EVERY_TICKS) + 1;
  if (struck && kept.marked < strike) {
    kept.marked = strike;
    for (const foe of frame.foes) {
      if (Math.hypot(foe.feet[0] - at[0], foe.feet[1] - at[1]) > spell.radius) continue;
      const slant = hashOf(spell.id, strike, foe.id) < 0.5 ? -1 : 1;
      // Across the figure and a little past it either side: about 1.2 m.
      const [from, to] = [0, 1].map((end) =>
        onBody(foe.feet, frame.eye, end, CHEST_UP + slant * (end - 0.5) * 0.35, 0.1),
      );
      if (from && to) lands.add('slash', toward(from, to, -0.35), COSMIC, frame.clock, { to: toward(from, to, 1.35) });
      const chest = onBody(foe.feet, frame.eye, 0.5, CHEST_UP, 0.1);
      const nearest = blades.reduce((best, blade) =>
        apartFrom(chest, blade.at) < apartFrom(chest, best.at) ? blade : best,
      );
      lands.add('slash', nearest.at, COSMIC, frame.clock, { to: chest });
      frame.sparks.burst(chest, [0, 0], 6, COSMIC);
    }
  }
  // Stars rising off its floor, cooling as they rise.
  for (let mote = 0; mote < DAGGER_MOTES; mote++) {
    const rise = (frame.clock / DAGGER_MOTE_S + hashOf(spell.id, mote, 1)) % 1;
    const angle = hashOf(spell.id, mote, 2) * 2 * Math.PI;
    const out = Math.sqrt(hashOf(spell.id, mote, 3)) * spell.radius * 0.85;
    const place: Point = [
      at[0] + Math.sin(angle) * out,
      at[1] - Math.cos(angle) * out,
      at[2] + 0.1 + rise * DAGGER_MOTE_M,
    ];
    billboard(frame.out, GLINTS[HOT - stepOf(rise, 3)] ?? STAR, COSMIC, place, frame.eye);
  }
  if (blinking(frame, spell)) return;
  const laid = blades.flatMap((blade) => {
    const own = { at: blade.at, spin: frame.clock * BLADE_SPIN + blade.angle, after: false };
    if (!blade.outer) return [own];
    const back = blade.angle - AFTER_TURN * Math.sign(BLADE_TIERS[0].orbit);
    const far = Math.hypot(blade.at[0] - at[0], blade.at[1] - at[1]);
    const behind: Point = [at[0] + Math.sin(back) * far, at[1] - Math.cos(back) * far, blade.at[2]];
    return [{ at: behind, spin: own.spin - AFTER_TURN * BLADE_SPIN, after: true }, own];
  });
  // Far blades first, so the near ones stand over them.
  laid.sort((first, second) => apartFrom(frame.eye, second.at) - apartFrom(frame.eye, first.at));
  for (const blade of laid)
    billboard(frame.out, bladeSprite(blade.spin), blade.after ? AFTER_RAMP : COSMIC, blade.at, frame.eye);
}

/** Vanish: a puff of dusk where its caster stood (aloft as a Tempest holds them), motes and smoke thrown off it. */
function vanish(frame: Frame, spell: KeptSpell, { at, first }: Where, lands: Lands): void {
  const stood = lift(at, casterOf(frame, spell)?.lift ?? 0);
  const puff = lift(stood, 0.9);
  billboard(frame.out, puffSprite(shareOf(spell), spell.id), COSMIC, puff, frame.eye, { opacity: 0.9 });
  if (!first) return;
  frame.sparks.burst(puff, [0, 0], VANISH_MOTES, COSMIC);
  for (let smoke = 0; smoke < VANISH_SMOKE; smoke++) {
    const turn = hashOf(spell.id, smoke, 1) * 2 * Math.PI;
    const out = 0.3 + hashOf(spell.id, smoke, 2) * 0.6;
    const place: Point = [
      stood[0] + Math.sin(turn) * out,
      stood[1] - Math.cos(turn) * out,
      stood[2] + 0.3 + smoke * 0.2,
    ];
    lands.add('smoke', place, COSMIC, frame.clock, { seed: spell.id * 7 + smoke });
  }
}

/** Each spell's drawer, by its kind. */
export const DRAWERS: Readonly<Record<number, (frame: Frame, spell: KeptSpell, where: Where, lands: Lands) => void>> = {
  [SPELLS.tempest]: storm,
  [SPELLS.quicken]: quicken,
  [SPELLS.arcLash]: arcLash,
  [SPELLS.sunwell]: sunwell,
  [SPELLS.mend]: mend,
  [SPELLS.dawnflare]: dawnflare,
  [SPELLS.shadowLashes]: shadowLashes,
  [SPELLS.duskDaggers]: duskDaggers,
  [SPELLS.vanish]: vanish,
  [SPELLS.orb]: orb,
  [SPELLS.crack]: crack,
};
/** The spells that leave a trail. */
export const TRAILED = new Set<number>([SPELLS.orb, SPELLS.dawnflare]);

/** What a spell leaves the frame after the room lets it go, `last` where it was last drawn and `kept` what its drawer
 *  kept: the Animas' and their orbs' as `animaEnded` lays them; the Dawnflare bursts in flame, a ring of fire under it,
 *  and Dusk Daggers' ring pops as it goes, its blades flying apart. */
export function ended(frame: Frame, spell: KeptSpell, last: Point, kept: Kept, lands: Lands): void {
  if (animaEnded(frame, spell, last, kept, lands)) return;
  const { clock, sparks } = frame;
  switch (spell.kind) {
    case SPELLS.dawnflare:
      lands.add('flame', lift(last, FLARE_RAISE_M - 0.3), BLAZE, clock, { size: 1.2 });
      lands.add('ring', [last[0], last[1], last[2] - CHEST_M], BLAZE, clock, { size: 0.5 });
      sparks.burst(lift(last, FLARE_RAISE_M), [0, 0], 20, BLAZE);
      break;
    case SPELLS.duskDaggers:
      // Its blades fly apart from where they whirled, in a burst of stars.
      lands.add('pop', lift(last, BLADE_UP_M), COSMIC, clock, { size: 2 });
      sparks.burst(lift(last, BLADE_UP_M), [0, 0], 24, COSMIC);
      for (const blade of bladesOf(last, spell.radius, clock, spell.life))
        lands.add('slash', blade.at, COSMIC, clock, {
          to: [last[0] + (blade.at[0] - last[0]) * 1.6, last[1] + (blade.at[1] - last[1]) * 1.6, blade.at[2] + 0.6],
        });
      break;
  }
}

/** A spell landing on foe `defender`, its caster's, where `feet` stands as drawn: the impact star, and a fire's burst
 *  and embers where the Dawnflare burns it. */
export function landed(frame: Frame, kinds: ReadonlySet<number>, feet: Point, look: GlowElement, lands: Lands): void {
  const chest = onBody(feet, frame.eye, 0.5, CHEST_UP, 0.1);
  if (kinds.has(SPELLS.dawnflare)) {
    lands.add('flame', lift(feet, 0.2), BLAZE, frame.clock, { size: 1.3 });
    frame.sparks.burst(chest, [0, 0], 12, BLAZE);
  }
  // An orb's end, Arc Lash's bolts and the daggers' slashes mark their own hits.
  const marked = [SPELLS.orb, SPELLS.arcLash, SPELLS.duskDaggers].some((kind) => kinds.has(kind));
  if (!marked || kinds.has(SPELLS.dawnflare)) lands.add('impact', chest, look, frame.clock);
}
