// The three Animas drawn as they go with their casters, in their Art's element. Tempest: a ball of lightning crackling
// in its caster's raised hand, arcs leaping off it, a ring of static on the ground under them and sparks dropping to
// it as they hover; and each orb it looses, trailing, flaring as it leaves the hand. The Sunwell: its ring of light
// turning round its caster's feet wherever they walk, its sun riding high before them. The Shadow Lashes: two lashes
// of dusk, forked at their ends, hanging from the caster's grips and trailing as they run, flung back over the
// shoulder, cracked straight out at what they strike, and falling back. Through the caster's own eyes the hand's storm
// is the first person's and the lashes leave the first person's fists.
import { SPELLS } from '../network/artMessages.ts';
import { sunAbove } from './animaMoment.ts';
import {
  type Crack,
  HOVER_M,
  LASH_HALF_CONE,
  LASH_REACH_M,
  RAISED_HAND,
  crackFrame,
  crackOf,
  cracking,
  followsFrom,
  gripAt,
  inWorld,
} from '../player/animaPoses.ts';
import { throwsLeft } from '../player/castMoves.ts';
import { FIELD_OF_VIEW } from '../editor/orbit.ts';
import { PLATE_OVER_M } from './plateSight.ts';
import type { Kept, Where } from './spellDrawers.ts';
import type { KeptSpell } from './spellEffects.ts';
import type { Lands } from './spellLands.ts';
import {
  boltLine,
  colourOf,
  groundRing,
  groundStrip,
  groundWidth,
  jagged,
  lineRibbon,
  trailLine,
} from './spellLines.ts';
import { afterimageSprite, reticleSprite } from './spellPictures.ts';
import {
  BLAZE,
  CHEST_M,
  COSMIC,
  type Frame,
  NEAR_SMALL_M,
  type Point,
  type SeenPlayer,
  TICK_S,
  TRAIL_S,
  VOLT,
  apartFrom,
  blinking,
  casterOf,
  lift,
  shareOf,
  strikeOf,
  toward,
  windingOf,
} from './spellPlaces.ts';
import {
  BODY,
  CELL_M,
  GLINTS,
  HOT,
  LIGHT,
  STAR,
  billboard,
  hashOf,
  novaSprite,
  orbSprite,
  stepOf,
  sunSprite,
} from './spellPixels.ts';

/** An orb's afterimage's age (seconds). */
const AFTER_S = 3 / 60;
/** The storm in the hand: its arcs, how far they leap (metres), and how they fade. */
const HAND_ARCS = 3;
const ARC_M = 0.55;
const ARC_LOOK = { core: 0.02, glow: 0.07, opacity: 1 } as const;
/** Through the caster's own eyes the hand is a forearm from the eye: its arcs leap this share as far, and half as
 *  thin again, so the lightning over the aimed hand leaves the view clear for aiming. */
const OWN_ARCS = 0.25;
const OWN_THIN = OWN_ARCS / 2;
const OWN_ARC_LOOK = { core: ARC_LOOK.core * OWN_THIN, glow: ARC_LOOK.glow * OWN_THIN, opacity: 1 } as const;
/** The storm's pop, and its last one (a share of a pop's own size); through the caster's own eyes, at the hand, the
 *  arcs' share of it, so it is seen there rather than left out for standing so near the eye. */
const POP = 0.8;
const LAST_POP = 1.2;
const OWN_POP = POP * OWN_ARCS;
/** Winding down over its last 2 s, an Anima's light dims by this share at most, and a lash's light thins by this
 *  share, its forks shown on this share of its frames at the last. */
const WIND_DIM = 0.6;
const WIND_THIN = 0.5;
const WIND_FORKS = 0.3;
/** Through the player's own eyes a crack's star and sparks near them (`NEAR_SMALL_M`) are drawn this share of their
 *  size. */
const NEAR_CRACK = 0.4;
/** How long an orb eases from the ball in the hand onto the room's path (seconds). */
const EASE_S = 0.1;
/** The first person's hand stands about this far from the eye (metres): an orb leaving it is drawn the arcs' share of
 *  its size there, growing to its own as it flies out. */
const HAND_FROM_EYE_M = 0.6;
/** The diamond over an orb's foe stands clear over its plate: the plate stands `PLATE_OVER_M` over the feet for each
 *  of the head's share, and with its clearance, at its tallest (`hud.ts` PLATE_MOST and PLATE_CLEAR, 60 pixels), takes
 *  this share of a metre for each metre away on the smallest view it is laid on (720 pixels high, the walking lens);
 *  the diamond's own half height (11 cells) and a little air over that. */
const PLATE_PER_M = (60 * 2 * Math.tan(FIELD_OF_VIEW / 2)) / 720;
const DIAMOND_OVER_M = 5.5 * CELL_M + 0.08;
/** The ring of static under a hovering caster (metres), its joints, and how often a spark drops to it (seconds). */
const STATIC_M = 0.9;
const STATIC_JOINTS = 16;
const DROP_EVERY_S = 0.22;
/** The Sunwell: its sun's bob and turn (radians a second), its ring's dashes and their share of each twelfth, the
 *  ring's turn, its inner glow's three bands (metres) pulsing in four steps a second, and a Linked player's beam: a
 *  metre falling onto their head. */
const SUN_BOB = 1.6;
const SUN_TURN = 0.6;
const DASHES = 12;
const DASH_SHARE = 0.55;
const RING_TURN = 0.5;
const BAND_M = 0.2;
const BAND_PULSES = [
  [HOT, LIGHT, BODY],
  [LIGHT, HOT, LIGHT],
  [BODY, LIGHT, HOT],
  [LIGHT, BODY, LIGHT],
] as const;
const BEAM = { core: 0.04, glow: 0.12, opacity: 1 } as const;
/** The warm pool of the Sunwell's light at its caster's feet: its two discs, each its radius (metres), its stop and
 *  its opacity, the inner laid over the outer. */
const POOL = [
  [1.1, BODY, 0.22],
  [0.6, LIGHT, 0.28],
] as const;
const BEAM_M = 1;
const HEAD_M = 1.9;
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
type Joint = [number, number, number];
const joints = (count: number): Joint[] => Array.from({ length: count }, (): Joint => [0, 0, 0]);
const FORK_AT = Math.round(LASH_JOINTS * (1 - FORK_SHARE));
const RESTING = joints(LASH_JOINTS + 1);
const SWUNG = joints(LASH_JOINTS + 1);
const STEM: Point[] = RESTING.slice(0, FORK_AT + 1);
const PRONGS = [joints(LASH_JOINTS - FORK_AT + 1), joints(LASH_JOINTS - FORK_AT + 1)] as const;
/** Each line a lash is laid as, and the storm's ring of static: kept, never made anew. */
const LINES = [STEM, PRONGS[0], PRONGS[1]] as const;
const RING = joints(STATIC_JOINTS + 1);
const FLASH = joints(FLASH_JOINTS + 1);
const set = (joint: Joint, x: number, y: number, z: number): Joint => {
  [joint[0], joint[1], joint[2]] = [x, y, z];
  return joint;
};

/** Whether the eye looks out through `caster`'s own eyes: the player's own, in first person. */
const ownEyes = (frame: Frame, caster: SeenPlayer) => caster.id === frame.own && frame.firstPerson;
/** How big the storm's closing pop is: smaller through the caster's own eyes. */
const lastPop = (frame: Frame, caster: SeenPlayer | undefined) =>
  LAST_POP * (caster && ownEyes(frame, caster) ? OWN_ARCS : 1);

/** Where Tempest's storm crackles for `caster`: through their own eyes at the first person's aimed hand; else at the
 *  drawn figure's hand that its shown move raises (the cast standing in, the left it thrusts out; the forge's hover,
 *  the right), and where the page does not know it yet, at the raised hand as the room holds it, over the figure as
 *  the page draws it (the player's own as predicted) and lifted with it; none where the page knows no caster. */
function stormHand(frame: Frame, caster: SeenPlayer | undefined): Point | null {
  if (!caster) return null;
  if (ownEyes(frame, caster)) return frame.ownHands?.[1] ?? null;
  return (
    caster.hands?.[throwsLeft(caster.anim, false) ? 0 : 1] ??
    lift(inWorld(caster.feet, caster.aim, RAISED_HAND), caster.lift)
  );
}

/** Tempest's storm: a ball crackling in the caster's raised hand as the figure is drawn, arcs off it, a ring of static
 *  under them and sparks dropping to it; through the caster's own eyes, the arcs off the first person's aimed hand.
 *  Where the page knows no caster, it stands where the room holds it (`at`). Where the ball is, is kept for its closing
 *  pop; the player's own storm pops as the page lands them, a prediction's lead before the room lets it go. */
export function storm(frame: Frame, spell: KeptSpell, { at, first, kept }: Where, lands: Lands): void {
  const caster = casterOf(frame, spell);
  if (caster?.id === frame.own && !((caster.statuses?.tempest ?? 0) > 0)) {
    if (kept.mark && !kept.over) lands.add('pop', kept.mark, VOLT, frame.clock, { size: lastPop(frame, caster) });
    kept.over = kept.mark !== null;
    return;
  }
  kept.over = false;
  const feet = caster?.feet ?? lift(at, -CHEST_M - HOVER_M);
  const hovering = lift(feet, caster?.lift ?? 0);
  const mine = caster && ownEyes(frame, caster);
  // A copy: the drawn hand is laid in a buffer each frame, and the pops and the last pop keep where it was.
  const drawn = stormHand(frame, caster);
  const hand = drawn ? lift(drawn, 0) : caster ? null : at;
  if (hand) kept.mark = hand;
  const strike = strikeOf(frame, spell);
  // Over its last 2 s it sputters: its arcs fewer, down to one, and the ball and the arcs dimming.
  const winding = windingOf(frame, spell);
  if (hand && !blinking(frame, spell)) {
    const opacity = 1 - WIND_DIM * winding;
    if (!mine) billboard(frame.out, orbSprite(strike), VOLT, hand, frame.eye, { cell: 0.75 * CELL_M, opacity });
    const [leap, plain] = mine ? [ARC_M * OWN_ARCS, OWN_ARC_LOOK] : [ARC_M, ARC_LOOK];
    const look = { ...plain, opacity };
    const arcs = HAND_ARCS - Math.round((HAND_ARCS - 1) * winding);
    for (let arc = 0; arc < arcs; arc++) {
      const turn = hashOf(strike, arc, 1) * 2 * Math.PI;
      const rise = (hashOf(strike, arc, 2) - 0.3) * leap;
      const out = leap * (0.5 + 0.5 * hashOf(strike, arc, 3));
      const end: Point = [hand[0] + Math.sin(turn) * out, hand[1] - Math.cos(turn) * out, hand[2] + rise];
      const jag = jagged(hand, end, 4, 0.08 * (mine ? OWN_ARCS : 1), strike * 13 + arc);
      boltLine(frame.out, frame.eye, jag, VOLT, look);
    }
  }
  if (first && hand) lands.add('pop', hand, VOLT, frame.clock, { size: mine ? OWN_POP : POP });
  RING.forEach((point, joint) => {
    const angle = (joint / STATIC_JOINTS) * 2 * Math.PI;
    const out = STATIC_M + (hashOf(strike, joint % STATIC_JOINTS) - 0.5) * 0.25;
    set(point, feet[0] + Math.sin(angle) * out, feet[1] - Math.cos(angle) * out, feet[2]);
  });
  groundStrip(frame.ground, RING, groundWidth(frame.eye, feet, 0.08), colourOf(VOLT, BODY, 0.7));
  if (caster && caster.lift > 0.2 && frame.clock - kept.markAt >= DROP_EVERY_S) {
    kept.markAt = frame.clock;
    const turn = hashOf(spell.id, kept.marked++) * 2 * Math.PI;
    const from = lift(hovering, 0.1);
    const to: Point = [feet[0] + Math.sin(turn) * STATIC_M, feet[1] - Math.cos(turn) * STATIC_M, feet[2]];
    lands.add('zap', from, VOLT, frame.clock, { to, seed: spell.id * 11 + kept.marked });
  }
  if (!mine) frame.sparks.trail(lift(hovering, 0.2), VOLT, frame.seconds * 0.5);
}

/** A Tempest orb: a white-hot heart in Volt's steps, its rim broken and arcs thrown off it, an afterimage behind it on
 *  a trail that narrows and darkens, and Volt motes; it pops as it leaves the ball in the hand and eases onto the
 *  room's path over its first `EASE_S`, its trail starting there (through the caster's own eyes drawn small by the
 *  hand, as the pops are); a diamond broken at its corners blinks clear over the plate of the foe it makes for. */
export function orb(frame: Frame, spell: KeptSpell, { at, first, trail, kept }: Where, lands: Lands): void {
  if (first) kept.markAt = frame.clock - spell.age * TICK_S;
  const since = frame.clock - kept.markAt;
  const caster = casterOf(frame, spell);
  const ball = since < EASE_S + TRAIL_S ? stormHand(frame, caster) : null;
  const place = ball && since < EASE_S ? toward(ball, at, since / EASE_S) : at;
  // The trail runs newest first: past the ease, it starts where the orb left the ball.
  let upTo = trail.length;
  if (ball) while (upTo > 0 && (trail[upTo - 1]?.age ?? 0) > since - EASE_S) upTo -= 1;
  const trailed = upTo === trail.length ? trail : trail.slice(0, upTo);
  const strike = strikeOf(frame, spell);
  const sought = frame.foes.find((foe) => foe.id === spell.seeks);
  // Only the player's own orbs show the foe they make for.
  if (sought && spell.caster === frame.own) {
    const over = PLATE_OVER_M * (sought.size ?? 1) + apartFrom(frame.eye, sought.feet) * PLATE_PER_M + DIAMOND_OVER_M;
    billboard(frame.out, reticleSprite(Math.floor(frame.clock * 8)), VOLT, lift(sought.feet, over), frame.eye);
  }
  trailLine(frame.out, frame.eye, trailed, VOLT, TRAIL_S, 1.4);
  const old = trailed.find((point) => point.age >= AFTER_S);
  if (old) billboard(frame.out, afterimageSprite(strike), VOLT, old.at, frame.eye);
  const mine = caster && ownEyes(frame, caster);
  const near = mine ? Math.min(1, (OWN_ARCS * apartFrom(frame.eye, place)) / HAND_FROM_EYE_M) : 1;
  billboard(frame.out, orbSprite(strike), VOLT, place, frame.eye, { cell: near * CELL_M });
  if (first) lands.add('pop', place, VOLT, frame.clock, { size: mine ? OWN_POP : POP });
  frame.sparks.trail(place, VOLT, frame.seconds);
}

/** The Sunwell: twelve dashes turning on its ring at its caster's feet and three bands inside pulsing, its sun riding
 *  high before them, and a beam falling onto each other Linked head within it. */
export function sunwell(frame: Frame, spell: KeptSpell, { at, first, kept }: Where): void {
  const caster = casterOf(frame, spell);
  // The player's own ring stands where the page draws them, never a round trip behind.
  const feet = caster?.feet ?? at;
  const sun = lift(sunAbove(feet, caster?.aim ?? kept.aim), Math.round(Math.sin(frame.clock * SUN_BOB) * 3) * CELL_M);
  kept.mark = sun;
  // Over its last 2 s the sun dims, and the pool at its caster's feet with it.
  const opacity = 1 - WIND_DIM * windingOf(frame, spell);
  if (spell.age < 4) billboard(frame.out, novaSprite(0), BLAZE, sun, frame.eye, { cell: 1.5 * CELL_M });
  else if (!blinking(frame, spell))
    billboard(frame.out, sunSprite(frame.clock * SUN_TURN), BLAZE, sun, frame.eye, { opacity });
  if (first) frame.sparks.burst(sun, [0, 0], 20, BLAZE);
  // A warm pool of its light at its caster's feet, so they see it is with them though its sun rides high ahead.
  POOL.forEach(([radius, stop, alpha]) =>
    groundRing(frame.ground, feet, 0, radius, colourOf(BLAZE, stop, alpha * opacity)),
  );
  const turn = frame.clock * RING_TURN;
  const edge = groundWidth(frame.eye, feet, 0.14);
  for (let dash = 0; dash < DASHES; dash++) {
    const from = turn + (dash / DASHES) * 2 * Math.PI;
    const arc = [from, from + ((2 * Math.PI) / DASHES) * DASH_SHARE] as const;
    groundRing(frame.ground, feet, spell.radius - edge, spell.radius, colourOf(BLAZE, LIGHT, 1), arc);
  }
  const pulse = BAND_PULSES[Math.floor(frame.clock * 4) % BAND_PULSES.length] ?? BAND_PULSES[0];
  const band = groundWidth(frame.eye, feet, BAND_M);
  pulse.forEach((stop, ring) => {
    const outer = spell.radius - edge - ring * band;
    groundRing(frame.ground, feet, outer - band, outer, colourOf(BLAZE, stop, 0.55));
  });
  for (const player of frame.players) {
    const inside = Math.hypot(player.feet[0] - feet[0], player.feet[1] - feet[1]) <= spell.radius;
    // Never on the player's own head: from their camera it would stand in the middle of their view.
    if (!inside || player.id === frame.own || (player.statuses?.linked ?? 0) <= 0) continue;
    const head = lift(player.feet, HEAD_M + player.lift);
    boltLine(frame.out, frame.eye, [lift(head, BEAM_M), head], BLAZE, BEAM);
  }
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
function lashesGone(frame: Frame, spell: KeptSpell, kept: Kept, lands: Lands): void {
  if (!kept.over)
    kept.grips?.forEach((grip, hand) => {
      const near = apartFrom(frame.eye, grip) < 1 ? OWN_ARCS : 1;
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

/** What the Animas leave the frame after the room lets them go: an orb that ends before its time struck, or reached
 *  where it was aimed, and bursts; one spent at its time pops; the storm pops where the ball was last drawn, unless it
 *  already has; the lashes go up in smoke at the grips they were last drawn from, unless they already have; the sun
 *  bursts. */
export function animaEnded(frame: Frame, spell: KeptSpell, last: Point, kept: Kept, lands: Lands): boolean {
  const { clock, sparks } = frame;
  const early = spell.age < spell.life - 2;
  switch (spell.kind) {
    case SPELLS.orb:
      lands.add(early ? 'nova' : 'pop', spell.at, VOLT, clock, { seed: spell.id });
      if (early) sparks.burst(spell.at, [0, 0], 16, VOLT);
      return true;
    case SPELLS.tempest:
      // Where the ball was last drawn, unless it popped as the page landed its caster; the room's hand lowered by the
      // hover only for a storm never drawn.
      if (!kept.over)
        lands.add('pop', kept.mark ?? lift(last, -HOVER_M), VOLT, clock, {
          size: lastPop(frame, casterOf(frame, spell)),
        });
      return true;
    case SPELLS.shadowLashes:
      lashesGone(frame, spell, kept, lands);
      return true;
    case SPELLS.sunwell:
      if (kept.mark) lands.add('impact', kept.mark, BLAZE, clock, { size: 2.5 });
      return true;
    default:
      return false;
  }
}
