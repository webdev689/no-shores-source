// Two of the Animas drawn as they go with their casters, in their Art's element. Tempest: a ball of lightning
// crackling in its caster's raised hand, arcs leaping off it, a ring of static on the ground under them and sparks
// dropping to it as they hover; and each orb it looses, trailing, flaring as it leaves the hand. Through the caster's
// own eyes the hand's storm is the first person's. The Sunwell: its ring of light turning round its caster's feet
// wherever they walk, its sun riding high before them. The Shadow Lashes are drawn in `lashDrawers.ts`; what every
// Anima leaves as it ends is laid here.
import { SPELLS } from '../network/artMessages.ts';
import { sunAbove } from './animaMoment.ts';
import { HOVER_M, RAISED_HAND, inWorld } from '../player/animaPoses.ts';
import { throwsLeft } from '../player/castMoves.ts';
import { FIELD_OF_VIEW } from '../editor/orbit.ts';
import { PLATE_OVER_M } from './plateSight.ts';
import type { Kept, Where } from './spellDrawers.ts';
import type { KeptSpell } from './spellEffects.ts';
import { lashesGone } from './lashDrawers.ts';
import type { Lands } from './spellLands.ts';
import { boltLine, colourOf, groundRing, groundStrip, groundWidth, jagged, trailLine } from './spellLines.ts';
import { afterimageSprite, reticleSprite } from './spellPictures.ts';
import {
  BLAZE,
  CHEST_M,
  type Frame,
  type Point,
  type SeenPlayer,
  TICK_S,
  TRAIL_S,
  VOLT,
  apartFrom,
  blinking,
  casterOf,
  joints,
  lift,
  ownEyes,
  set,
  strikeOf,
  toward,
  windingOf,
} from './spellPlaces.ts';
import { BODY, CELL_M, HOT, LIGHT, billboard, hashOf, novaSprite, orbSprite, sunSprite } from './spellPixels.ts';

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
/** Winding down over its last 2 s, an Anima's light dims by this share at most. */
const WIND_DIM = 0.6;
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
/** The storm's ring of static: kept, never made anew. */
const RING = joints(STATIC_JOINTS + 1);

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
