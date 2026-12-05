// A drawn figure's hands, read from the forge's own measured points (its `points-<body>` tables, forgepoints.py): per
// move, per view and keyed frame, each point's place in the cell (pixels, y down), its depth along the eye's line (cm
// from the feet, nearer less) and whether the body hides it. A hand stands half a hand on from its wrist along
// the forearm. The figure's card is flat and turned along the eye's right, so a point is laid on the card where the
// picture shows it, then pushed along the line from the eye to its depth: it stands where the drawn hand is seen.
import { PX_PER_M, cardStand, viewOf } from './figures.ts';

type Point = readonly [number, number, number];

/** One body's points table, as the forge publishes it: the points' names, and per move its root in the cell and per
 *  view (the forge's five) and keyed frame each point's [x, y, depth cm, hidden]. */
export interface ForgePoints {
  readonly points: readonly string[];
  readonly anims: Readonly<
    Record<
      string,
      { readonly root: readonly [number, number]; readonly views: readonly (readonly (readonly number[])[])[][] }
    >
  >;
}

/** A figure as its card shows it this frame: its body, move, view, frame and whether mirrored; where its feet are
 *  drawn and where its card stands (`cardStand`), and how many times life size it is drawn. */
export interface ShownFigure {
  readonly body: string;
  readonly anim: string;
  readonly view: number;
  readonly frame: number;
  readonly flip: boolean;
  readonly feet: Point;
  readonly stand: readonly [number, number];
  readonly scale?: number;
}

/** A figure's card as shown: `body`'s `anim` at `frame`, facing `facing`, its feet drawn at `feet`, seen from the eye
 *  at (`x`, `y`), standing no nearer it than `nearest`; in the view and side its card was drawn in (`seen`), where the
 *  page has them. */
export function figureShown(
  body: string,
  anim: string,
  frame: number,
  facing: number,
  feet: Point,
  eye: { readonly x: number; readonly y: number; readonly nearest?: number },
  seen?: { readonly view: number; readonly flip: boolean },
): ShownFigure {
  const { view, flip } = seen ?? viewOf(facing, feet[0], feet[1], eye.x, eye.y);
  const stand = cardStand(feet[0], feet[1], eye.x, eye.y, eye.nearest ?? 0);
  return { body, anim, view, frame, flip, feet, stand: [stand.x, stand.y] };
}

/** How far on from the wrist along the forearm a hand stands (metres): the fist's middle, half a hand, so it stays in
 *  the fist however far the wrist bends it off the forearm's line, as a crack's cocked wrist does. */
export const HAND_M = 0.05;

/** A place in the world laid in place, each frame, rather than made anew. */
type Place = [number, number, number];
const ELBOW: Place = [0, 0, 0];
/** Each table's left elbow and wrist and right elbow and wrist among its points, found once a table. */
const JOINTS = new WeakMap<ForgePoints, readonly number[]>();
function jointsOf(points: ForgePoints): readonly number[] {
  let found = JOINTS.get(points);
  if (!found) JOINTS.set(points, (found = ['elL', 'waL', 'elR', 'waR'].map((name) => points.points.indexOf(name))));
  return found;
}

/** The drawn figure's hands (left, then right) in the world, seen from `eye` with the eye's right along `right`, laid
 *  in `into`; null where the table has not come or lacks the move. Mirrored, the picture's points are mirrored with
 *  it. */
export function shownHands(
  points: ForgePoints | undefined,
  figure: ShownFigure,
  eye: Point,
  right: readonly [number, number],
  into: [Place, Place] = [
    [0, 0, 0],
    [0, 0, 0],
  ],
): readonly [Point, Point] | null {
  const anim = points?.anims[figure.anim];
  const keys = anim?.views[figure.view];
  const frame = keys?.[Math.max(0, Math.min(figure.frame, keys.length - 1))];
  if (!points || !anim || !frame) return null;
  const metres = (figure.scale ?? 1) / PX_PER_M;
  const [rootX, rootY] = anim.root;
  const [feetX, feetY, feetZ] = figure.feet;
  const [standX, standY] = figure.stand;
  // The card stands this far nearer the eye than the feet, the depths' zero; kept off a near eye, farther (less than
  // none).
  const standing = Math.hypot(feetX - eye[0], feetY - eye[1]) - Math.hypot(standX - eye[0], standY - eye[1]);
  const place = (point: readonly number[] | undefined, out: Place): boolean => {
    if (!point) return false;
    const [x = rootX, y = rootY, depth = 0] = point;
    const across = (figure.flip ? rootX - x : x - rootX) * metres;
    const [cardX, cardY, cardZ] = [
      standX + right[0] * across,
      standY + right[1] * across,
      feetZ + (rootY - y) * metres,
    ];
    const [toX, toY, toZ] = [cardX - eye[0], cardY - eye[1], cardZ - eye[2]];
    const push = (standing + depth / 100) / (Math.hypot(toX, toY, toZ) || 1);
    [out[0], out[1], out[2]] = [cardX + toX * push, cardY + toY * push, cardZ + toZ * push];
    return true;
  };
  const joints = jointsOf(points);
  for (const side of [0, 1] as const) {
    const hand = into[side];
    if (!place(frame[joints[side * 2] ?? -1], ELBOW) || !place(frame[joints[side * 2 + 1] ?? -1], hand)) return null;
    // The hand stands half a hand on from the wrist along the forearm.
    const along = [hand[0] - ELBOW[0], hand[1] - ELBOW[1], hand[2] - ELBOW[2]] as const;
    const length = Math.hypot(...along) || 1;
    for (const axis of [0, 1, 2] as const) hand[axis] += (along[axis] / length) * HAND_M;
  }
  return into;
}

/** How long after a failed fetch a body's points table is asked for again (milliseconds). */
const RETRY_MS = 10_000;

/** Each body's points table, fetched from the forge's store as first asked for; none until it has come. */
export class FigurePoints {
  private readonly tables = new Map<string, ForgePoints | null>();
  private readonly store: { table<T>(name: string): Promise<T> };

  constructor(store: { table<T>(name: string): Promise<T> }) {
    this.store = store;
  }

  /** `body`'s table, once it has come. */
  ofBody(body: string): ForgePoints | undefined {
    if (!this.tables.has(body)) {
      this.tables.set(body, null);
      this.store.table<ForgePoints>(`points-${body}`).then(
        (table) => this.tables.set(body, table),
        // Asked again a while after a failed fetch; the keys stand in meanwhile.
        () => setTimeout(() => this.tables.delete(body), RETRY_MS),
      );
    }
    return this.tables.get(body) ?? undefined;
  }
}
