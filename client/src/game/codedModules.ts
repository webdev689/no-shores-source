// The modules made on the page rather than baked, by name, which the events' props drawer draws as it draws a baked
// one (`eventPropsDraw.ts`): a boss ring's pylon, and the dwellings' shells and furniture (`decor/dwellingLooks.ts`).
// Each is made once, the first time it is drawn, into the drawer's vertex layout (`eventPropsPack.ts`).
import { type EventProp, propPoint } from '../city/eventProps.ts';
import { FIRELIGHT, type LampPlace } from '../sky/lamps.ts';
import { DRAWN_MATERIALS, type Material, STRIDE } from './eventPropsPack.ts';

/** A module made on the page: its vertices and triangles, where its crystal's start (none: the count), its size. */
export interface Coded {
  readonly vertices: ArrayBuffer;
  readonly indices: Uint32Array;
  readonly crystalFrom: number;
  readonly size: readonly [number, number, number];
}

const CODED = new Map<string, () => Coded>();
/** The lamps a page-made module burns, in its own frame. */
const LIT = new Map<string, readonly (readonly [number, number, number])[]>();
/** How far a page-made module's lamp lights, metres, and how bright. */
const LAMP_REACH_M = 9;
const LAMP_STRENGTH = 1.2;

/** The page-made module so named, if one is. */
export const codedModule = (name: string): (() => Coded) | undefined => CODED.get(name);

/** Makes `name` a page-made module, made by `make` when first drawn, burning `lamps` in its own frame. */
export function codeModule(
  name: string,
  make: () => Coded,
  lamps: readonly (readonly [number, number, number])[] = [],
): void {
  CODED.set(name, make);
  if (lamps.length > 0) LIT.set(name, lamps);
}

/** The lamps the page-made modules among `props` burn, as fire burns. */
export function codedLamps(props: readonly EventProp[]): LampPlace[] {
  return props.flatMap((prop, index) =>
    (LIT.get(prop.module) ?? []).map((lamp, nth) => ({
      at: propPoint(prop, lamp),
      reachM: LAMP_REACH_M * prop.scale,
      light: FIRELIGHT.map((part) => part * LAMP_STRENGTH) as unknown as [number, number, number],
      seed: index * 0.618 + nth,
    })),
  );
}

/** A box of a module made of boxes: its low and high corners in the module's own frame (x across, y toward its
 *  front, z up), and what it is made of. */
export interface CodedBox {
  readonly low: readonly [number, number, number];
  readonly high: readonly [number, number, number];
  readonly material: Material;
  /** Faces to leave out, as seen from outside the box. */
  readonly skip?: readonly ('west' | 'east' | 'north' | 'south' | 'bottom' | 'top')[];
  /** Whether its faces look in, as a room's walls do from within. */
  readonly inward?: boolean;
  /** How far it rises a metre along x, as a stair's string and rail do: each corner lifted so from its low x, its top
   *  and bottom tilted with it, its ends upright. */
  readonly slope?: number;
}

/** The six faces of a box: the axis it faces along, which way, and its corners' axes. */
const FACES = [
  { name: 'west', axis: 0, sign: -1 },
  { name: 'east', axis: 0, sign: 1 },
  { name: 'north', axis: 1, sign: -1 },
  { name: 'south', axis: 1, sign: 1 },
  { name: 'bottom', axis: 2, sign: -1 },
  { name: 'top', axis: 2, sign: 1 },
] as const;

/** A module of boxes packed for the drawer, `size` its own (each box's reach if none is given). */
export function boxesModule(boxes: readonly CodedBox[], size?: readonly [number, number, number]): Coded {
  const corners: number[] = [];
  const indices: number[] = [];
  for (const box of boxes) {
    const material = Math.max(0, DRAWN_MATERIALS.indexOf(box.material));
    const slope = box.slope ?? 0;
    for (const face of FACES) {
      if (box.skip?.includes(face.name)) continue;
      const outward = box.inward ? -face.sign : face.sign;
      const [first, second] = [0, 1, 2].filter((axis) => axis !== face.axis) as [number, number];
      const plane = face.sign < 0 ? box.low[face.axis] : box.high[face.axis];
      const base = corners.length / 7;
      // A tilted top or bottom faces up the slope's normal; every other face is upright and faces along its axis.
      const normal = [0, 0, 0];
      normal[face.axis] = outward;
      if (face.axis === 2) [normal[0], normal[2]] = [-slope * outward, outward];
      const length = Math.hypot(...normal);
      for (const [one, two] of [
        [box.low[first], box.low[second]],
        [box.high[first], box.low[second]],
        [box.high[first], box.high[second]],
        [box.low[first], box.high[second]],
      ] as const) {
        const point = [0, 0, 0];
        [point[face.axis], point[first], point[second]] = [plane ?? 0, one ?? 0, two ?? 0];
        point[2] = (point[2] ?? 0) + ((point[0] ?? 0) - box.low[0]) * slope;
        corners.push(
          point[0] ?? 0,
          point[1] ?? 0,
          point[2] ?? 0,
          ...normal.map((part) => Math.round(((part ?? 0) / length) * 127)),
          material,
        );
      }
      // Wound so its face looks out along its normal: the first two axes' order turns with the face's way.
      const flip = (face.axis === 1) !== outward < 0;
      indices.push(...(flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]).map((corner) => base + corner));
    }
  }
  const count = corners.length / 7;
  const vertices = new ArrayBuffer(count * STRIDE);
  const view = new DataView(vertices);
  for (let corner = 0; corner < count; corner++) {
    const start = corner * STRIDE;
    for (let axis = 0; axis < 3; axis++) view.setFloat32(start + axis * 4, corners[corner * 7 + axis] ?? 0, true);
    for (let axis = 0; axis < 3; axis++) view.setInt8(start + 12 + axis, corners[corner * 7 + 3 + axis] ?? 0);
    view.setUint8(start + 16, corners[corner * 7 + 6] ?? 0);
  }
  const reach = boxes.reduce(
    ([across, deep, high], box) => [
      Math.max(across, Math.abs(box.low[0]) * 2, Math.abs(box.high[0]) * 2),
      Math.max(deep, Math.abs(box.low[1]) * 2, Math.abs(box.high[1]) * 2),
      Math.max(high, box.high[2] + Math.max(0, (box.slope ?? 0) * (box.high[0] - box.low[0]))),
    ],
    [0, 0, 0],
  );
  const triangles = Uint32Array.from(indices);
  return {
    vertices,
    indices: triangles,
    crystalFrom: triangles.length,
    size: size ?? (reach as [number, number, number]),
  };
}
