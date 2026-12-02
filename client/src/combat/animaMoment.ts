// An Anima's moment, as a Super is cast in the games that have one: while the player's own cast charges, its Art's
// sigil lights ring by ring at their feet; at the release every screen sees the sigil flare, a ring burst out across
// the ground and the Art's own flourish (lightning from the sky, the sun called down onto its caster, the lashes rising
// out of dusk in both hands), and the caster's own screen takes a frame of the element round its edge, a push in and a
// small shake. No flash fills the screen, and none comes faster than an Anima can be cast.
import { GLOW_RAMPS, type GlowElement, type GlowLook } from '../elementGlow.ts';
import { SPELLS } from '../network/artMessages.ts';
import type { Lands } from './spellLands.ts';
import { BLAZE, COSMIC, type Frame, type Point, VOLT, apartFrom } from './spellPlaces.ts';
import { sigilSprite, sigilState } from './spellPictures.ts';
import { BODY, CELL_M, LIGHT, groundSprite } from './spellPixels.ts';
import { motionReduced } from '../plus/kit.ts';
import type { Node } from '../ui/node.ts';
import { paintBox } from './barDraw.ts';

/** Each Anima's Art (1 Storm, 2 Divine, 3 Shadow) and element, by its spell. */
const ANIMAS: ReadonlyMap<number, { readonly art: number; readonly look: GlowElement }> = new Map([
  [SPELLS.tempest, { art: 1, look: VOLT }],
  [SPELLS.sunwell, { art: 2, look: BLAZE }],
  [SPELLS.shadowLashes, { art: 3, look: COSMIC }],
]);
/** A cast's charge, as the room holds it (ticks), and how long past it a sigil waits for its release before it lets go
 *  (a cast refused or lost; seconds). */
const CHARGE_TICKS = 18;
const CHARGE_MOST_S = 1;
/** A sigil's cell: three of a figure's pixels, so its 63 cells lie 3 m across. */
const SIGIL_CELL_M = 1.5 * CELL_M;
/** A caster's release is marked once in this long (seconds): a Tempest's later orbs are the same cast. */
const ONE_RELEASE_S = 2;
/** Sparks are thrown only from farther from the eye than this (metres). */
const NEAR_EYE_M = 2;
/** The Sunwell's sun rides this high over its caster's feet and this far along their aim (metres); called down, it
 *  falls onto them from this high. */
const SUN_UP_M = 3.5;
const SUN_AHEAD_M = 1.5;
const CALLED_FROM_M = 14;
/** The caster's screen at each frame after the release: the edge frame's opacity, and the view's push in. */
const EDGE_STEPS = [0.25, 0.25, 0.17, 0.17, 0.09, 0.09] as const;
const PUSH_STEPS = [
  0.05, 0.05, 0.05, 0.05, 0.04, 0.04, 0.04, 0.04, 0.03, 0.03, 0.03, 0.03, 0.02, 0.02, 0.02, 0.02, 0.01, 0.01, 0.01,
  0.01,
] as const;
/** The view's small shake at each frame after the release: a nod of the look, either way and dying (radians). */
const SHAKE_STEPS = [0.006, -0.005, 0.004, -0.003, 0.0025, -0.002, 0.0015, -0.001, 0.0005, -0.0005] as const;
/** Through the caster's own eyes, Linked by their own Sunwell, a faint gold edge from the sun's side: the top's. */
const SUN_EDGE = 0.18;
const FRAME_S = 1 / 60;

/** The Anima a spell is, if it is one. */
export const animaOf = (spell: number) => ANIMAS.get(spell) ?? null;

/** Where the Sunwell's sun rides over its caster's feet at `well`, aiming along `aim`: ahead of them, high in their
 *  view, never straight over their head. */
export function sunAbove(well: Point, aim: number): Point {
  return [well[0] + Math.sin(aim) * SUN_AHEAD_M, well[1] - Math.cos(aim) * SUN_AHEAD_M, well[2] + SUN_UP_M];
}

/** The caster's own screen this frame: the element its edge frame is in (none for none), that frame's opacity (0 to
 *  0.25) and whether it is the top's alone, the view's push in (a share of its zoom), and its shake (the look nodded
 *  down, radians). */
export interface AnimaScreen {
  readonly look: GlowLook;
  readonly edge: number;
  readonly push: number;
  readonly shake: number;
  readonly top?: boolean;
}
/** A screen no Anima takes. */
export const QUIET: AnimaScreen = { look: 0, edge: 0, push: 0, shake: 0 };
/** The caster's screen while their own Sunwell Links them, through their own eyes. */
const SUN_LINKED: AnimaScreen = { look: BLAZE, edge: SUN_EDGE, push: 0, shake: 0, top: true };

/** The caster's screen `seconds` after their own release in `look`. */
export function animaScreen(look: GlowLook, seconds: number): AnimaScreen {
  const frame = Math.floor(seconds / FRAME_S + 1e-6);
  if (frame < 0 || frame >= PUSH_STEPS.length) return QUIET;
  return { look, edge: EDGE_STEPS[frame] ?? 0, push: PUSH_STEPS[frame] ?? 0, shake: SHAKE_STEPS[frame] ?? 0 };
}

/** The caster's screen as it was last shown. */
let edgeShown: AnimaScreen = QUIET;

/** A view pushed in by `push`, a share of its zoom, and its look nodded down by `shake` (radians), the screen last
 *  shown's unless given. */
export function pushedIn<View extends { readonly zoom?: number; readonly pitch?: number }>(
  view: View,
  push: number,
  shake = edgeShown.shake,
): View {
  // Reduced motion keeps the view still; the edge frame still tells of the release.
  if ((push <= 0 && shake === 0) || motionReduced()) return view;
  const zoomed = push > 0 ? { ...view, zoom: (view.zoom ?? 1) * (1 + push) } : view;
  return shake !== 0 && view.pitch !== undefined ? { ...zoomed, pitch: view.pitch + shake } : zoomed;
}

/** The Anima moments of every caster in a fight, frame by frame. */
export class AnimaMoments {
  private sent: object | null = null;
  private charging: { readonly art: number; readonly look: GlowElement; readonly from: number } | null = null;
  private readonly released = new Map<number, number>();
  private flaring: { art: number; look: GlowElement; at: Point; from: number }[] = [];
  private own: { readonly look: GlowElement; readonly from: number } | null = null;
  /** The player's own screen, as the last frame left it. */
  screen: AnimaScreen = QUIET;

  /** Lays one frame's sigils: the player's own charging at `ownFeet` from `sent`, the cast they last sent, and every
   *  release's flaring and fading; through their own eyes, Linked by their own Sunwell (`sunLinked`), its gold edge. */
  frame(frame: Frame, sent: { readonly spell: number } | null, ownFeet: Point | null, sunLinked = false): void {
    const anima = sent && sent !== this.sent ? animaOf(sent.spell) : null;
    this.sent = sent;
    if (anima) this.charging = { ...anima, from: frame.clock };
    const charging = this.charging;
    if (charging && frame.clock - charging.from > CHARGE_MOST_S) this.charging = null;
    else if (charging && ownFeet) {
      const state = sigilState((frame.clock - charging.from) / FRAME_S, CHARGE_TICKS, null);
      if (state !== null)
        groundSprite(frame.ground, sigilSprite(charging.art, state), charging.look, ownFeet, SIGIL_CELL_M);
    }
    this.flaring = this.flaring.filter(({ art, look, at, from }) => {
      const state = sigilState(0, CHARGE_TICKS, (frame.clock - from) / FRAME_S);
      if (state !== null) groundSprite(frame.ground, sigilSprite(art, state), look, at, SIGIL_CELL_M);
      return state !== null;
    });
    for (const [caster, when] of this.released) if (frame.clock - when > ONE_RELEASE_S) this.released.delete(caster);
    const released = this.own ? animaScreen(this.own.look, frame.clock - this.own.from) : QUIET;
    this.screen = released === QUIET && sunLinked && frame.firstPerson ? SUN_LINKED : released;
  }

  /** Marks an Anima `spell` released by `caster`, whose figure stands at `feet` aiming along `aim`: once a cast, its
   *  sigil flares, its ring bursts and its Art's flourish plays; the player's own release takes their screen too. */
  release(frame: Frame, lands: Lands, spell: number, caster: number, feet: Point, aim: number): void {
    const anima = animaOf(spell);
    if (!anima || this.released.has(caster)) return;
    const { clock } = frame;
    // Sparks thrown through the caster's own eyes would hang across the view: only those seen from off are thrown.
    const burst = (from: Point, count: number, look: GlowElement) => {
      if (apartFrom(frame.eye, from) > NEAR_EYE_M) frame.sparks.burst(from, [0, 0], count, look);
    };
    this.released.set(caster, clock);
    this.flaring.push({ ...anima, at: feet, from: clock });
    lands.add('ring', feet, anima.look, clock);
    const lift = (point: Point, up: number): Point => [point[0], point[1], point[2] + up];
    if (anima.look === VOLT) {
      lands.add('pillar', lift(feet, 9), VOLT, clock, { to: feet, seed: caster });
      burst(lift(feet, 0.1), 30, VOLT);
    } else if (anima.look === BLAZE) {
      // The sun called down: a broad shaft onto its caster from on high (through their own eyes it would run through
      // the eye: theirs falls ahead, where the sun will ride), and the light bursting at their feet.
      const sun = sunAbove(feet, aim);
      const onto = caster === frame.own && frame.firstPerson ? lift(sun, -sun[2] + feet[2]) : feet;
      lands.add('pillar', lift(onto, CALLED_FROM_M), BLAZE, clock, { to: onto, size: 1.6 });
      lands.add('pillar', sun, BLAZE, clock, { to: lift(sun, -sun[2] + feet[2]) });
      burst(lift(onto, 0.1), 30, BLAZE);
    }
    // The lashes rise out of dusk in both hands where they are drawn (`animaDrawers.ts` shadowLashes).
    if (caster === frame.own) [this.own, this.charging] = [{ look: anima.look, from: clock }, null];
  }
}

const cssOf = ([red, green, blue]: readonly number[]) =>
  `rgb(${Math.round((red ?? 0) * 255)}, ${Math.round((green ?? 0) * 255)}, ${Math.round((blue ?? 0) * 255)})`;

/** Shows `screen`'s edge frame over the view from now on (`animaEdgeNode` draws it). */
export function showAnimaEdge(screen: AnimaScreen): void {
  edgeShown = screen;
}

/** The edge frame as it was last shown: hard bands 8 pixels each round the view's edge (along its top alone for a
 *  `top` screen), the element's light outside its body, at the screen's opacity; none when it has none. */
export function animaEdgeNode(screen: AnimaScreen = edgeShown): Node | null {
  if (!screen.look || screen.edge <= 0) return null;
  const ramp = GLOW_RAMPS[screen.look];
  const bands = [cssOf(ramp[LIGHT]), cssOf(ramp[BODY])] as const;
  return {
    width: 'grow',
    height: 'grow',
    opacity: screen.edge,
    float: { to: 'screen', z: 1 },
    draw: (ui, box, scale, clip, fade) => {
      const pen = { ui, box, scale, clip, fade };
      bands.forEach((colour, index) => {
        const step = 8 * scale;
        // Along the top alone, each band runs the view's whole width.
        const aside = screen.top ? 0 : index * step;
        const inner = {
          x: box.x + aside,
          y: box.y + index * step,
          width: box.width - 2 * aside,
          height: box.height - 2 * index * step,
        };
        paintBox(pen, { ...inner, height: step }, colour);
        if (screen.top) return;
        paintBox(pen, { ...inner, y: inner.y + inner.height - step, height: step }, colour);
        paintBox(pen, { ...inner, y: inner.y + step, width: step, height: inner.height - 2 * step }, colour);
        paintBox(
          pen,
          {
            ...inner,
            x: inner.x + inner.width - step,
            y: inner.y + step,
            width: step,
            height: inner.height - 2 * step,
          },
          colour,
        );
      });
    },
  };
}
