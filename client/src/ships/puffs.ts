// The puffs of a sea fight as they live, after DFO's (navalEffects.js): each added where it came from with its own
// start, velocity and life, the least of the picture let go past the budget, smoke carried on the wind, and each
// drawn where its law (`puffLaw.ts`) puts it at any moment. `Effects` says what each of the fight's events throws.
import type { MarkShape } from './markView.ts';
import { along, BLEND_OF, EVICT_RANK, fadeOf, type PuffKind, turnOf } from './puffLaw.ts';

type Point = readonly [number, number, number];
type Colour = readonly [number, number, number];

/** How a mark is drawn: solid and lit (none), blended over what is behind it (`smoke`), as light added unlit
 *  (`glow`), or only as the light it throws on what stands round it (`light`, its reach the mark's radius). */
export type Blend = 'smoke' | 'glow' | 'light';

/** A shape drawn for a moment: where (window metres, its height as drawn), how big, what colour; a sphere unless
 *  said, turned by `yaw` (radians) about the upright. A blended one is a soft round puff facing the eye (or lying on
 *  the water, `flat`), its `alpha` how much it covers. */
export interface Mark {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
  readonly colour: Colour;
  readonly shape?: MarkShape;
  readonly yaw?: number;
  readonly blend?: Blend;
  readonly alpha?: number;
  readonly flat?: boolean;
}

/** A puff: its kind, the point it came from (`anchor`, window metres) and its own start off it (true metres), its
 *  velocity, how fast that dies away (a second: smoke's toward the wind, the rest toward rest), its gravity and lift,
 *  how low it may go, its colour and cover, its width from birth to end (metres), when it began and how long it
 *  lasts (seconds), and whether it lies on the water. */
interface Puff {
  readonly kind: PuffKind;
  readonly anchor: Point;
  readonly from: Point;
  readonly velocity: Point;
  readonly drag: number;
  readonly gravity: number;
  readonly lift: number;
  readonly floor: number;
  readonly colour: Colour;
  readonly alpha: number;
  readonly size: readonly [number, number];
  readonly born: number;
  readonly life: number;
  readonly flat: boolean;
}

export type PuffMaking = Partial<Omit<Puff, 'anchor' | 'born' | 'kind'>> & Pick<Puff, 'colour' | 'life' | 'size'>;

/** The most puffs alive at once (DFO's PARTICLE_BUDGET). */
export const PUFF_BUDGET = 900;
/** The air's speed, metres a second, on a fair day (DFO's WIND_MPS a unit of wind, at one unit). */
export const WIND_MS = 4;

/** The fight's puffs alive, drawn as marks at any moment. */
export class Puffs {
  private puffs: Puff[] = [];
  private seed: number;
  /** The wind the smoke rides: east and south, m/s. */
  private wind: readonly [number, number] = [0, 0];

  constructor(seed: number) {
    this.seed = seed >>> 0 || 1;
  }

  /** A draw in [0, 1): the variety of the spray, not anything the fight decides. */
  protected draw(): number {
    this.seed = (Math.imul(this.seed, 1_664_525) + 1_013_904_223) >>> 0;
    return this.seed / 4_294_967_296;
  }

  protected spread(most: number): number {
    return (this.draw() * 2 - 1) * most;
  }

  /** Adds `count` puffs of `kind` from `anchor` at `now`, each as `make` says; past the budget the least go. */
  add(kind: PuffKind, count: number, anchor: Point, now: number, make: (index: number) => PuffMaking): void {
    for (let index = 0; index < count; index++)
      this.puffs.push({
        from: [0, 0, 0],
        velocity: [0, 0, 0],
        drag: 0,
        gravity: 0,
        lift: 0,
        floor: -Infinity,
        alpha: 1,
        flat: false,
        ...make(index),
        kind,
        anchor,
        born: now,
      });
    if (this.puffs.length > PUFF_BUDGET) this.evict(this.puffs.length - PUFF_BUDGET, now);
  }

  /** Lets go of `count` puffs by `EVICT_RANK`, the lowest rank's first, within a rank the nearest its end. */
  private evict(count: number, now: number): void {
    const order = this.puffs
      .map((puff, index) => ({ index, rank: EVICT_RANK[puff.kind], share: (now - puff.born) / puff.life }))
      .sort((one, other) => one.rank - other.rank || other.share - one.share)
      .slice(0, count);
    const dropped = new Set(order.map(({ index }) => index));
    this.puffs = this.puffs.filter((_puff, index) => !dropped.has(index));
  }

  /** How many puffs are alive. */
  get count(): number {
    return this.puffs.length;
  }

  /** The wind the smoke rides, blowing toward `bearing` (radians clockwise from north). */
  blow(bearing: number): void {
    this.wind = [Math.sin(bearing) * WIND_MS, -Math.cos(bearing) * WIND_MS];
  }

  /** Every puff still showing at `now`, where it is then, drawn `scale` times its size about where it came from;
   *  the spent are let go. Smoke rides the wind; a solid puff shrinks as it goes, a blended one thins. */
  marks(now: number, scale = 1): Mark[] {
    this.puffs = this.puffs.filter((puff) => now - puff.born < puff.life);
    return this.puffs
      .filter((puff) => now >= puff.born)
      .map((puff) => {
        const age = now - puff.born;
        const share = age / puff.life;
        const [windEast, windSouth] = puff.kind === 'smoke' ? this.wind : [0, 0];
        const east = along(puff.velocity[0], windEast, puff.drag, 0, age);
        const south = along(puff.velocity[1], windSouth, puff.drag, 0, age);
        const up = along(puff.velocity[2], 0, puff.drag, puff.lift - puff.gravity, age);
        const grows = puff.kind === 'smoke' ? Math.sqrt(share) : share;
        const width = puff.size[0] + (puff.size[1] - puff.size[0]) * grows;
        const fade = fadeOf(puff.kind, share);
        const blend = BLEND_OF[puff.kind];
        return {
          x: puff.anchor[0] + (puff.from[0] + east) * scale,
          y: puff.anchor[1] + (puff.from[1] + south) * scale,
          z: Math.max(puff.floor, puff.anchor[2] + (puff.from[2] + up) * scale),
          radius: (width / 2) * (blend ? 1 : fade) * scale,
          colour: puff.colour,
          ...(blend ? { blend, alpha: puff.alpha * fade, yaw: turnOf(puff.anchor, puff.from) + share * 0.5 } : {}),
          ...(puff.flat ? { flat: true, ...(blend ? {} : { shape: 'chest' as const, yaw: puff.born * 7 }) } : {}),
        };
      });
  }
}
