// A drawn figure's hands, read from the forge's own measured points (its `points-<body>` tables, forgepoints.py): per
// move, per view and keyed frame, each point's place in the cell (pixels, y down), its depth along the eye's line (cm
// from the feet, nearer less) and whether the body hides it. A hand stands a hand's length on from its wrist along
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
 *  at (`x`, `y`), standing no nearer it than `nearest`. */
export function figureShown(
  body: string,
  anim: string,
  frame: number,
  facing: number,
  feet: Point,
  eye: { readonly x: number; readonly y: number; readonly nearest?: number },
): ShownFigure {
  const { view, flip } = viewOf(facing, feet[0], feet[1], eye.x, eye.y);
  const stand = cardStand(feet[0], feet[1], eye.x, eye.y, eye.nearest ?? 0);
  return { body, anim, view, frame, flip, feet, stand: [stand.x, stand.y] };
}

/** A hand's length, from the wrist to the fist's knuckles (metres). */
export const HAND_M = 0.1;

/** The drawn figure's hands (left, then right) in the world, seen from `eye` with the eye's right along `right`; null
 *  where the table has not come or lacks the move. Mirrored, the picture's points are mirrored with it. */
export function shownHands(
  points: ForgePoints | undefined,
  figure: ShownFigure,
  eye: Point,
  right: readonly [number, number],
): readonly [Point, Point] | null {
  const anim = points?.anims[figure.anim];
  const keys = anim?.views[figure.view];
  const frame = keys?.[Math.max(0, Math.min(figure.frame, keys.length - 1))];
  if (!points || !anim || !frame) return null;
  const metres = (figure.scale ?? 1) / PX_PER_M;
  const [rootX, rootY] = anim.root;
  const [feetX, feetY, feetZ] = figure.feet;
  const [standX, standY] = figure.stand;
  // The card stands this far nearer the eye than the feet, the depths' zero.
  const standing = Math.hypot(feetX - standX, feetY - standY);
  const pointAt = (name: string): Point | null => {
    const point = frame[points.points.indexOf(name)];
    if (!point) return null;
    const [x = rootX, y = rootY, depth = 0] = point;
    const across = (figure.flip ? rootX - x : x - rootX) * metres;
    const card: Point = [standX + right[0] * across, standY + right[1] * across, feetZ + (rootY - y) * metres];
    const [toX, toY, toZ] = [card[0] - eye[0], card[1] - eye[1], card[2] - eye[2]];
    const far = Math.hypot(toX, toY, toZ) || 1;
    const push = (standing + depth / 100) / far;
    return [card[0] + toX * push, card[1] + toY * push, card[2] + toZ * push];
  };
  const hand = (wrist: string, elbow: string): Point | null => {
    const [from, to] = [pointAt(elbow), pointAt(wrist)];
    if (!from || !to) return null;
    const along = [to[0] - from[0], to[1] - from[1], to[2] - from[2]] as const;
    const length = Math.hypot(...along) || 1;
    return [
      to[0] + (along[0] / length) * HAND_M,
      to[1] + (along[1] / length) * HAND_M,
      to[2] + (along[2] / length) * HAND_M,
    ];
  };
  const [left, rightHand] = [hand('waL', 'elL'), hand('waR', 'elR')];
  return left && rightHand ? [left, rightHand] : null;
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
