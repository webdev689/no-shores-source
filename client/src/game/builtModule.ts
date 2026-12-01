// A module built on the page from flat faces (`codedModules.ts` draws it): boxes, frustums, tapered runs and balls,
// each face wound out of its solid and lit as flat. A boss ring's pylon (`bossRingLook.ts`) and the unique pieces of
// decoration (`decor/uniqueLooks.ts`) are built so.
import type { Coded } from './codedModules.ts';
import { DRAWN_MATERIALS, type Material, STRIDE } from './eventPropsPack.ts';

export type Point = readonly [number, number, number];

const materialOf = (material: Material): number => DRAWN_MATERIALS.indexOf(material);

const crossOf = (a: readonly number[], b: readonly number[]): number[] => [
  (a[1] ?? 0) * (b[2] ?? 0) - (a[2] ?? 0) * (b[1] ?? 0),
  (a[2] ?? 0) * (b[0] ?? 0) - (a[0] ?? 0) * (b[2] ?? 0),
  (a[0] ?? 0) * (b[1] ?? 0) - (a[1] ?? 0) * (b[0] ?? 0),
];
export const unit = (a: readonly number[]): number[] => {
  const length = Math.hypot(...a) || 1;
  return a.map((each) => each / length);
};

/** A module being built: its corners (position, normal, glow, material) and triangles, each face wound so (b - a) x
 *  (c - a) points out of its solid. */
export class Built {
  readonly corners: number[] = [];
  readonly triangles: number[] = [];
  /** How brightly what is built next glows (a crystal's core), 0 to 1. */
  glow = 0;

  /** A flat face of three or four corners, wound out from `inside`, a point within its solid. */
  face(material: Material, points: readonly Point[], inside: Point, glow = this.glow): void {
    const [one, two, three] = points;
    if (!one || !two || !three) return;
    let normal = crossOf(
      [two[0] - one[0], two[1] - one[1], two[2] - one[2]],
      [three[0] - one[0], three[1] - one[1], three[2] - one[2]],
    );
    const middle = [0, 1, 2].map((axis) => points.reduce((sum, point) => sum + point[axis] / points.length, 0));
    const outward = [0, 1, 2].reduce((sum, axis) => sum + (middle[axis] - inside[axis]) * normal[axis], 0) >= 0;
    const order = outward ? points : [...points].reverse();
    if (!outward) normal = normal.map((each) => -each);
    const length = Math.hypot(normal[0], normal[1], normal[2]) || 1;
    const first = this.corners.length / 8;
    for (const point of order)
      this.corners.push(...point, ...normal.map((each) => each / length), glow, materialOf(material));
    this.triangles.push(first, first + 1, first + 2);
    if (order.length === 4) this.triangles.push(first, first + 2, first + 3);
  }

  /** A solid of six four-cornered faces: `low`'s four corners round, then `high`'s over them in the same order. */
  hull(material: Material, low: readonly Point[], high: readonly Point[]): void {
    const all = [...low, ...high];
    const inside = [0, 1, 2].map((axis) => all.reduce((sum, point) => sum + point[axis] / all.length, 0)) as unknown;
    for (let k = 0; k < 4; k++)
      this.face(material, [low[k]!, low[(k + 1) % 4]!, high[(k + 1) % 4]!, high[k]!], inside as Point);
    this.face(material, low, inside as Point);
    this.face(material, high, inside as Point);
  }

  /** A box square to the axes, from its low corner to its high. */
  box(material: Material, [xLow, yLow, zLow]: Point, [xHigh, yHigh, zHigh]: Point): void {
    const ring = (z: number): Point[] => [
      [xLow, yLow, z],
      [xHigh, yLow, z],
      [xHigh, yHigh, z],
      [xLow, yHigh, z],
    ];
    this.hull(material, ring(zLow), ring(zHigh));
  }

  /** A frustum round the upright through `at` (the foot's middle if none): `sides` faces from radius `from` at `low`
   *  to `to` at `high`, turned half a side, capped at its top and foot where asked. */
  frustum(
    material: Material,
    sides: number,
    [from, to]: readonly number[],
    [low, high]: readonly number[],
    caps = false,
    [atX, atY]: readonly [number, number] = [0, 0],
  ) {
    const corner = (side: number, radius: number, up: number): Point => {
      const turn = ((side + 0.5) / sides) * 2 * Math.PI;
      return [atX + radius * Math.cos(turn), atY + radius * Math.sin(turn), up];
    };
    const inside: Point = [atX, atY, (low + high) / 2];
    for (let side = 0; side < sides; side++)
      this.face(
        material,
        [corner(side, from, low), corner(side + 1, from, low), corner(side + 1, to, high), corner(side, to, high)],
        inside,
      );
    if (!caps) return;
    for (let side = 0; side < sides; side++) {
      this.face(
        material,
        [[atX, atY, high], corner(side, to, high), corner(side + 1, to, high)],
        [atX, atY, high - 0.01],
      );
      this.face(
        material,
        [[atX, atY, low], corner(side, from, low), corner(side + 1, from, low)],
        [atX, atY, low + 0.01],
      );
    }
  }

  /** A tapered four-sided run from `from` to `to`, `thick` and then `thin` half-widths across, closed at its end. */
  run(material: Material, from: Point, to: Point, thick: number, thin: number): void {
    const along = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    const side = Math.abs(along[2]) / Math.hypot(...along) > 0.9 ? [1, 0, 0] : [0, 0, 1];
    const across = unit(crossOf(along, side));
    const over = unit(crossOf(along, across));
    const square = (middle: Point, half: number): Point[] =>
      [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ].map(
        ([sideways = 0, upward = 0]) =>
          [0, 1, 2].map((k) => middle[k] + (across[k] * sideways + over[k] * upward) * half) as unknown as Point,
      );
    const [foot, end] = [square(from, thick), square(to, thin)];
    const middle = [0, 1, 2].map((k) => (from[k] + to[k]) / 2) as unknown as Point;
    for (let k = 0; k < 4; k++) this.face(material, [foot[k]!, foot[(k + 1) % 4]!, end[(k + 1) % 4]!, end[k]!], middle);
    this.face(material, end, from);
  }

  /** A ball of `radius` round `centre`, eight faces round and six from pole to pole, glowing whole unless told. */
  ball(material: Material, centre: Point, radius: number, glow = 1): void {
    const point = (round: number, high: number): Point => {
      const [turn, tilt] = [(round / 8) * 2 * Math.PI, (high / 6) * Math.PI];
      const across = Math.sin(tilt) * radius;
      return [
        centre[0] + across * Math.cos(turn),
        centre[1] + across * Math.sin(turn),
        centre[2] + Math.cos(tilt) * radius,
      ];
    };
    for (let high = 0; high < 6; high++)
      for (let round = 0; round < 8; round++) {
        const corners = [
          point(round, high),
          point(round + 1, high),
          point(round + 1, high + 1),
          point(round, high + 1),
        ];
        this.face(material, high === 0 ? [corners[0]!, corners[2]!, corners[3]!] : corners, centre, glow);
      }
  }
}

/** A built module packed as the props' drawer takes one (eventPropsPack.ts), its crystal's triangles last, at
 *  `size` across, along and up. */
export function packBuilt({ corners, triangles }: Built, size: Point): Coded {
  const count = corners.length / 8;
  const vertices = new ArrayBuffer(count * STRIDE);
  const view = new DataView(vertices);
  for (let corner = 0; corner < count; corner++) {
    const [start, from] = [corner * STRIDE, corner * 8];
    for (let axis = 0; axis < 3; axis++) {
      view.setFloat32(start + axis * 4, corners[from + axis] ?? 0, true);
      view.setInt8(start + 12 + axis, Math.round((corners[from + 3 + axis] ?? 0) * 127));
    }
    view.setInt8(start + 15, Math.round((corners[from + 6] ?? 0) * 127));
    view.setUint8(start + 16, corners[from + 7] ?? 0);
  }
  const crystal = materialOf('crystal');
  const [plain, lit]: number[][] = [[], []];
  for (let k = 0; k < triangles.length; k += 3) {
    const into = corners[(triangles[k] ?? 0) * 8 + 7] === crystal ? lit : plain;
    into.push(triangles[k] ?? 0, triangles[k + 1] ?? 0, triangles[k + 2] ?? 0);
  }
  return { vertices, indices: Uint32Array.from([...plain, ...lit]), crystalFrom: plain.length, size };
}
