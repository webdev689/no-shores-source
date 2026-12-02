import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPELLS, type SeenSpell } from '../network/artMessages.ts';
import type { Fighting } from './fighting.ts';
import { MARK_FLOATS } from './marks.ts';
import { Sparks } from './sparks.ts';
import { SpellEffects } from './spellEffects.ts';
import { SpellLooks } from './spellLooks.ts';
import { pointsOf } from './spellRig.ts';
import type { Statuses } from '../rules/fighters.ts';
import { GRIP_REST, LASH_REACH_M, inWorld } from '../player/animaPoses.ts';
import { CHEST_M } from './spellPlaces.ts';
import { HAND_M, type ForgePoints, type ShownFigure, figureShown, shownHands } from '../player/forgeHands.ts';
import { CARD_NEAREST_M, PX_PER_M } from '../player/figures.ts';

type Point = readonly [number, number, number];

/** The forge's published points (points-male) for the idle, the walk and the cast: each frame's elbows and wrists. */
const POINTS: ForgePoints = {
  'points': ['elL', 'elR', 'waL', 'waR'],
  'anims': {
    'idle': {
      'root': [31, 108],
      'views': [
        [
          [
            [45.7, 34.7, -13, 0],
            [12.7, 36.0, -31, 0],
            [48.5, 51.2, -15, 0],
            [12.5, 52.0, -39, 0],
          ],
        ],
        [
          [
            [48.9, 36.1, -25, 0],
            [10.0, 36.7, -8, 0],
            [52.0, 52.3, -30, 0],
            [6.3, 51.9, -18, 0],
          ],
        ],
        [
          [
            [43.5, 38.0, -39, 0],
            [19.7, 36.7, 9, 0],
            [44.5, 54.4, -44, 0],
            [11.5, 51.2, 11, 0],
          ],
        ],
        [
          [
            [24.3, 38.3, -36, 0],
            [35.5, 36.5, 22, 1],
            [21.6, 54.9, -37, 0],
            [24.3, 48.9, 26, 1],
          ],
        ],
        [
          [
            [12.1, 40.2, -9, 0],
            [51.4, 37.6, -3, 0],
            [8.8, 56.6, -10, 0],
            [50.4, 51.6, 12, 0],
          ],
        ],
      ],
    },
    'walk': {
      'root': [38, 111],
      'views': [
        [
          [
            [59.6, 36.7, -11, 0],
            [17.7, 41.3, -25, 0],
            [67.5, 51.1, -5, 0],
            [17.1, 57.9, -28, 0],
          ],
          [
            [59.8, 36.6, -18, 0],
            [16.1, 38.0, -24, 0],
            [67.2, 51.6, -19, 0],
            [17.1, 54.5, -29, 0],
          ],
          [
            [59.9, 40.4, -23, 0],
            [18.6, 41.3, -26, 0],
            [66.7, 54.9, -31, 0],
            [17.1, 57.9, -28, 0],
          ],
          [
            [59.9, 36.7, -16, 0],
            [16.7, 37.9, -25, 0],
            [67.3, 51.7, -16, 0],
            [17.2, 54.5, -29, 0],
          ],
        ],
        [
          [
            [56.0, 39.0, -37, 0],
            [19.7, 39.1, 1, 0],
            [62.7, 54.2, -40, 0],
            [16.1, 55.5, 0, 0],
          ],
          [
            [52.8, 38.7, -42, 0],
            [19.1, 35.6, 3, 0],
            [56.0, 54.3, -50, 0],
            [16.1, 52.0, -1, 0],
          ],
          [
            [50.5, 42.3, -45, 0],
            [19.8, 39.1, -1, 0],
            [50.4, 57.3, -58, 0],
            [16.2, 55.5, 0, 0],
          ],
          [
            [54.0, 38.8, -40, 0],
            [19.1, 35.5, 1, 0],
            [57.5, 54.6, -48, 0],
            [16.2, 52.0, -1, 0],
          ],
        ],
        [
          [
            [41.8, 40.3, -51, 0],
            [32.4, 37.7, 16, 1],
            [43.5, 56.0, -60, 0],
            [28.0, 53.6, 21, 0],
          ],
          [
            [37.2, 39.5, -51, 0],
            [33.2, 34.2, 18, 1],
            [34.2, 55.1, -60, 0],
            [28.0, 50.2, 20, 0],
          ],
          [
            [33.8, 42.8, -51, 0],
            [31.7, 37.7, 15, 1],
            [26.9, 57.4, -58, 0],
            [28.0, 53.7, 21, 1],
          ],
          [
            [38.7, 39.8, -51, 0],
            [32.6, 34.1, 17, 1],
            [36.3, 55.6, -60, 0],
            [28.0, 50.2, 20, 0],
          ],
        ],
        [
          [
            [25.4, 39.8, -45, 0],
            [48.4, 37.9, 13, 0],
            [21.0, 55.3, -53, 0],
            [45.7, 53.5, 22, 1],
          ],
          [
            [22.0, 38.5, -40, 0],
            [50.0, 34.7, 13, 0],
            [14.7, 53.6, -42, 0],
            [45.7, 50.0, 22, 1],
          ],
          [
            [19.5, 41.5, -36, 0],
            [47.3, 37.9, 13, 0],
            [9.9, 55.1, -33, 0],
            [45.7, 53.5, 22, 1],
          ],
          [
            [23.0, 39.0, -42, 0],
            [49.2, 34.5, 13, 0],
            [16.1, 54.2, -44, 0],
            [45.7, 50.1, 22, 0],
          ],
        ],
        [
          [
            [16.4, 37.8, -23, 0],
            [58.3, 39.7, -7, 0],
            [8.5, 52.6, -22, 0],
            [58.9, 55.2, 4, 0],
          ],
          [
            [16.2, 36.3, -15, 0],
            [59.9, 36.6, -9, 0],
            [8.8, 50.6, -8, 0],
            [58.9, 51.7, 3, 0],
          ],
          [
            [16.1, 39.2, -9, 0],
            [57.4, 39.5, -6, 0],
            [9.3, 51.9, 5, 0],
            [58.9, 55.2, 4, 0],
          ],
          [
            [16.1, 36.9, -18, 0],
            [59.3, 36.4, -8, 0],
            [8.7, 51.3, -11, 0],
            [58.8, 51.7, 3, 0],
          ],
        ],
      ],
    },
    'cast': {
      'root': [44, 109],
      'views': [
        [
          [
            [63.0, 38.4, -21, 0],
            [21.4, 36.0, -16, 0],
            [50.4, 41.7, -38, 1],
            [29.0, 50.6, -21, 0],
          ],
          [
            [73.0, 28.1, -27, 0],
            [26.7, 37.3, -23, 0],
            [59.0, 25.8, -13, 1],
            [31.5, 49.7, -40, 0],
          ],
          [
            [55.4, 31.7, -50, 1],
            [25.2, 39.9, -15, 0],
            [51.7, 37.9, -74, 0],
            [27.8, 51.8, 3, 0],
          ],
          [
            [62.0, 39.0, -41, 0],
            [21.4, 37.8, -16, 0],
            [52.7, 40.7, -63, 0],
            [29.0, 52.5, -11, 0],
          ],
        ],
        [
          [
            [55.3, 40.1, -41, 0],
            [28.2, 33.8, 9, 0],
            [38.6, 41.8, -39, 0],
            [29.9, 49.0, -2, 0],
          ],
          [
            [60.6, 30.7, -57, 0],
            [28.7, 35.4, -2, 0],
            [57.2, 27.4, -31, 1],
            [23.7, 47.8, -18, 0],
          ],
          [
            [37.8, 32.0, -53, 0],
            [30.9, 38.0, 6, 0],
            [24.0, 37.2, -66, 0],
            [39.6, 50.6, 17, 1],
          ],
          [
            [45.8, 40.1, -54, 0],
            [28.2, 35.6, 10, 0],
            [29.4, 40.4, -59, 0],
            [34.3, 51.0, 6, 0],
          ],
        ],
        [
          [
            [40.9, 40.6, -46, 0],
            [44.2, 32.9, 19, 1],
            [30.0, 40.6, -26, 0],
            [39.0, 47.9, 10, 1],
          ],
          [
            [38.5, 31.4, -64, 0],
            [39.6, 34.3, 11, 1],
            [47.7, 28.4, -42, 0],
            [27.8, 45.7, 6, 0],
          ],
          [
            [23.9, 30.5, -36, 0],
            [44.2, 37.3, 14, 1],
            [8.0, 33.9, -29, 0],
            [54.0, 50.9, 13, 0],
          ],
          [
            [28.6, 39.3, -45, 0],
            [44.3, 34.7, 20, 1],
            [14.6, 37.8, -30, 0],
            [45.2, 50.6, 11, 1],
          ],
        ],
        [
          [
            [28.4, 39.5, -34, 0],
            [60.1, 33.9, 9, 0],
            [29.6, 39.0, -7, 1],
            [51.1, 48.0, 9, 1],
          ],
          [
            [19.6, 29.7, -45, 0],
            [53.1, 34.5, 8, 0],
            [36.0, 28.2, -40, 0],
            [41.4, 44.7, 18, 1],
          ],
          [
            [21.8, 28.1, -8, 1],
            [57.5, 38.1, 5, 0],
            [13.1, 30.1, 15, 0],
            [62.5, 52.6, -6, 0],
          ],
          [
            [20.4, 37.1, -19, 0],
            [60.2, 35.7, 9, 0],
            [17.0, 34.6, 7, 1],
            [55.5, 51.3, 3, 0],
          ],
        ],
        [
          [
            [25.0, 37.5, -11, 0],
            [66.6, 36.1, -17, 0],
            [37.6, 37.8, 7, 1],
            [59.0, 49.3, -5, 0],
          ],
          [
            [15.0, 26.6, -10, 0],
            [61.3, 36.0, -9, 0],
            [29.0, 26.8, -24, 0],
            [56.5, 45.2, 12, 0],
          ],
          [
            [32.6, 26.1, 14, 1],
            [62.8, 39.9, -16, 0],
            [36.3, 27.8, 40, 1],
            [60.2, 54.6, -28, 0],
          ],
          [
            [26.0, 34.7, 8, 0],
            [66.6, 37.9, -16, 0],
            [35.3, 32.5, 30, 1],
            [59.0, 52.8, -15, 0],
          ],
        ],
      ],
    },
  },
};

/** An eye 8 m south of the figure, 1.6 m up, looking north: its right is the east. */
const EYE: Point = [0, 8, 1.6];
const RIGHT = [1, 0] as const;
const FEET: Point = [0, 0, 0];

/** Where a point seen from `EYE` lies on the card standing at `stand` (across the eye's right, up), along its ray. */
function onCard(point: Point, stand: readonly [number, number]): readonly [number, number] {
  const ray = [point[0] - EYE[0], point[1] - EYE[1], point[2] - EYE[2]] as const;
  const back = (stand[1] - EYE[1]) / ray[1];
  return [EYE[0] + ray[0] * back - stand[0], EYE[2] + ray[2] * back];
}

/** A wrist's place on the card, metres across from the feet and up, as the forge's points put it in the picture. */
function wristOnCard(anim: string, view: number, frame: number, wrist: number, flip: boolean): [number, number] {
  const move = POINTS.anims[anim];
  const [x = 0, y = 0] = move?.views[view]?.[frame]?.[wrist] ?? [];
  const [rootX, rootY] = move?.root ?? [0, 0];
  return [(flip ? rootX - x : x - rootX) / PX_PER_M, (rootY - y) / PX_PER_M];
}

test('each hand stands where the drawn picture shows it: a hand on from its wrist, seen through the card', () => {
  for (const [anim, frame, facing] of [
    ['idle', 0, Math.PI],
    ['walk', 1, Math.PI],
    ['cast', 2, Math.PI / 2],
    // Turned 5 of 8 from the eye: the picture is the third view's, mirrored.
    ['cast', 2, Math.PI + (5 * Math.PI) / 4],
  ] as const) {
    const shown = figureShown('male', anim, frame, facing, FEET, { x: EYE[0], y: EYE[1] });
    const hands = shownHands(POINTS, shown, EYE, RIGHT);
    assert.ok(hands, `${anim}: the table has the move`);
    for (const [index, hand] of hands.entries()) {
      const seen = onCard(hand, shown.stand);
      const wrist = wristOnCard(anim, shown.view, frame, index + 2, shown.flip);
      const apart = Math.hypot(seen[0] - wrist[0], seen[1] - wrist[1]);
      assert.ok(
        apart <= HAND_M * 1.01,
        `${anim} ${shown.view}${shown.flip ? ' mirrored' : ''}: at the wrist, ${apart}`,
      );
    }
  }
});

test("mirrored, the picture's hands are mirrored with it: the drawn right hand stands on the eye's other side", () => {
  const plain = figureShown('male', 'cast', 2, Math.PI + (3 * Math.PI) / 4, FEET, { x: EYE[0], y: EYE[1] });
  const mirrored = figureShown('male', 'cast', 2, Math.PI + (5 * Math.PI) / 4, FEET, { x: EYE[0], y: EYE[1] });
  assert.deepEqual([plain.view, plain.flip, mirrored.view, mirrored.flip], [3, false, 3, true]);
  const [plainRight, mirroredRight] = [
    shownHands(POINTS, plain, EYE, RIGHT)?.[1],
    shownHands(POINTS, mirrored, EYE, RIGHT)?.[1],
  ];
  assert.ok(plainRight && mirroredRight);
  const [across, mirroredAcross] = [onCard(plainRight, plain.stand)[0], onCard(mirroredRight, mirrored.stand)[0]];
  assert.ok(Math.abs(across + mirroredAcross) < 1e-9 && Math.abs(across) > 0.05, `${across} and ${mirroredAcross}`);
});

test('until the table has come, or where it lacks the move, there are no drawn hands', () => {
  const shown: ShownFigure = figureShown('male', 'hover', 0, Math.PI, FEET, { x: EYE[0], y: EYE[1] });
  assert.equal(shownHands(POINTS, shown, EYE, RIGHT), null, 'no hover in the table');
  assert.equal(shownHands(undefined, { ...shown, anim: 'idle' }, EYE, RIGHT), null, 'no table yet');
});

const NONE: Statuses = {
  crit: 0,
  expose: 0,
  charge: 0,
  haste: 0,
  linked: 0,
  veiled: 0,
  tempest: 0,
  lashes: 0,
  chargeImmune: 0,
};

/** The lashes' marks (or Tempest's, `kind`) for the player's own figure drawn as `shown` (none known with null), the
 *  points `points`, the player doing `action`. */
function lashMarks(
  shown: ShownFigure | null,
  points: ForgePoints | undefined,
  kind: number = SPELLS.shadowLashes,
  action: object = { kind: 'idle' },
): number[] {
  const spells = new SpellEffects();
  const lashes: SeenSpell = {
    ...{ id: 40, kind, caster: 1, art: kind === SPELLS.tempest ? 1 : 3, at: [0, 0, 1.1], heads: null, seeks: null },
    ...{ age: 60, life: 600, radius: 4 },
  };
  spells.take([lashes]);
  const statuses = kind === SPELLS.tempest ? { ...NONE, tempest: 500 } : { ...NONE, lashes: 500 };
  const own = { x: 0, y: 0, z: 0, aim: Math.PI, statuses, action };
  const fight = { roomTick: 100, spells, player: 1, own, others: new Map(), foes: new Map(), castSent: null };
  const figures = new Map(shown ? [[1, { feet: FEET, anim: shown.anim, flip: shown.flip, shown }]] : []);
  const drawn = { foes: new Map(), others: new Map(), figures, right: RIGHT, points: () => points };
  return new SpellLooks(new Sparks(() => 0.5), () => 0.5).marks(fight as unknown as Fighting, EYE, 0, 3, drawn);
}

/** How near any mark's vertex comes to `point`. */
function nearest(marks: readonly number[], point: Point): number {
  let near = Infinity;
  for (let start = 0; start < marks.length; start += MARK_FLOATS) {
    const [x = 0, y = 0, z = 0] = [marks[start], marks[start + 1], marks[start + 2]];
    near = Math.min(near, Math.hypot(x - point[0], y - point[1], z - point[2]));
  }
  return near;
}

test("the lashes leave the drawn figure's own hands at rest, walking and mirrored; the keys stand in without them", () => {
  for (const [anim, frame, facing] of [
    ['idle', 0, Math.PI],
    ['walk', 1, Math.PI],
    ['walk', 3, Math.PI + (5 * Math.PI) / 4],
    ['cast', 1, Math.PI + (7 * Math.PI) / 4],
  ] as const) {
    const shown = figureShown('male', anim, frame, facing, FEET, { x: EYE[0], y: EYE[1] });
    const hands = shownHands(POINTS, shown, EYE, RIGHT);
    assert.ok(hands);
    const marks = lashMarks(shown, POINTS);
    for (const hand of hands) assert.ok(nearest(marks, hand) < 0.03, `${anim} ${frame}: a lash at the drawn hand`);
  }
  const rest = inWorld(FEET, Math.PI, GRIP_REST);
  assert.ok(nearest(lashMarks(null, undefined), rest) < 0.03, "the keys' grip while the page knows no hands");
});

test('while the cast stands in, the storm crackles in the left hand it thrusts out, never the balancing right', () => {
  // A plain heading and a mirrored one: the hand is the picture's left either way.
  for (const facing of [Math.PI + (3 * Math.PI) / 4, Math.PI + (5 * Math.PI) / 4]) {
    const shown = figureShown('male', 'cast', 2, facing, FEET, { x: EYE[0], y: EYE[1] });
    const hands = shownHands(POINTS, shown, EYE, RIGHT);
    assert.ok(hands);
    const marks = lashMarks(shown, POINTS, SPELLS.tempest);
    assert.ok(nearest(marks, hands[0]) < 0.03, `${facing}: the storm at the raised left hand`);
    assert.ok(nearest(marks, hands[1]) > 0.1, `${facing}: none at the right fist, ${nearest(marks, hands[1])}`);
  }
});

test("while the cast stands in, a crack's lash leaves the left hand it throws, whichever hand the swing names", () => {
  const right = { kind: 'attack', stroke: 1, elapsed: 12, strike: 9, end: 24, swing: 'plain', leftHand: false };
  const shown = figureShown('male', 'cast', 2, Math.PI + (5 * Math.PI) / 4, FEET, { x: EYE[0], y: EYE[1] });
  const hands = shownHands(POINTS, shown, EYE, RIGHT);
  assert.ok(hands);
  const marks = lashMarks(shown, POINTS, SPELLS.shadowLashes, right);
  // Landed, the cracking lash runs straight from its grip to its full reach ahead, sagging a little at its middle.
  const tip: Point = [Math.sin(Math.PI) * LASH_REACH_M, -Math.cos(Math.PI) * LASH_REACH_M, CHEST_M];
  const middle = (hand: Point): Point => [
    (hand[0] + tip[0]) / 2,
    (hand[1] + tip[1]) / 2,
    (hand[2] + tip[2]) / 2 - 0.12,
  ];
  assert.ok(nearest(marks, middle(hands[0])) < 0.03, 'the crack from the thrown left hand');
  assert.ok(nearest(marks, middle(hands[1])) > 0.03, 'none from the balancing right fist');
});

/** The middle of every mark's vertices. */
function middleOf(marks: readonly number[]): Point {
  const sum = [0, 0, 0];
  for (let start = 0; start < marks.length; start += MARK_FLOATS)
    for (let axis = 0; axis < 3; axis++) sum[axis] = (sum[axis] ?? 0) + (marks[start + axis] ?? 0);
  const count = Math.max(1, marks.length / MARK_FLOATS);
  return [(sum[0] ?? 0) / count, (sum[1] ?? 0) / count, (sum[2] ?? 0) / count];
}

/** The player's own figure under Tempest, drawn as the cast stands in, and a look at the spells in `seen` each call
 *  (the room's tick on by one, the page's clock at `clock`). */
function tempestLooks(): {
  hands: readonly [Point, Point];
  marks: (seen: SeenSpell[], clock: number, tempest?: number) => number[];
} {
  const shown = figureShown('male', 'cast', 2, Math.PI + (5 * Math.PI) / 4, FEET, { x: EYE[0], y: EYE[1] });
  const hands = shownHands(POINTS, shown, EYE, RIGHT);
  assert.ok(hands);
  const spells = new SpellEffects();
  const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
  const figures = new Map([[1, { feet: FEET, anim: shown.anim, flip: shown.flip, shown }]]);
  const drawn = { foes: new Map(), others: new Map(), figures, right: RIGHT, points: () => POINTS };
  let roomTick = 100;
  const marks = (seen: SeenSpell[], clock: number, tempest = 400) => {
    spells.take(seen);
    const own = { x: 0, y: 0, z: 0, aim: Math.PI, statuses: { ...NONE, tempest }, action: { kind: 'idle' } };
    const fight = { roomTick: roomTick++, spells, player: 1, own, others: new Map(), foes: new Map(), castSent: null };
    return [...looks.marks(fight as unknown as Fighting, EYE, 0, clock, drawn)];
  };
  return { hands, marks };
}

const STORM: SeenSpell = {
  ...{ id: 41, kind: SPELLS.tempest, caster: 1, art: 1, at: [0.3, 0, 2.6], heads: null, seeks: null },
  ...{ age: 60, life: 480, radius: 0 },
};

test('an orb leaves the ball in the drawn hand, and eases onto the room’s path over its first tenth of a second', () => {
  const { hands, marks } = tempestLooks();
  // The room looses it from its own hand, half a metre and more off the drawn one.
  const from: Point = [0.3, 0.2, 2.6];
  const orb: SeenSpell = { ...STORM, id: 42, kind: SPELLS.orb, at: from, age: 0, life: 100 };
  // The orb's own marks, not the storm's in the hand it leaves.
  const orbs = (age: number, clock: number) => {
    const storm = new Set(pointsOf(tempestLooks().marks([STORM], clock)).map((point) => point.join(',')));
    const both = pointsOf(tempestLooks().marks([STORM, { ...orb, age }], clock));
    return both
      .filter((point) => !storm.has(point.join(',')))
      .flatMap((point) => [...point, ...Array<number>(MARK_FLOATS - 3).fill(0)]);
  };
  const leaving = middleOf(orbs(0, 5));
  assert.ok(Math.hypot(...hands[0].map((axis, index) => axis - (leaving[index] ?? 0))) < 0.05, `${leaving}`);
  marks([STORM, orb], 5);
  const onPath = middleOf(orbs(6, 5.1));
  assert.ok(Math.hypot(...from.map((axis, index) => axis - (onPath[index] ?? 0))) < 0.05, `${onPath}`);
});

test("the storm's last pop is where the ball was last drawn", () => {
  const { hands, marks } = tempestLooks();
  marks([STORM], 5);
  // Past the first pop's and the sparks' few frames, the last pop alone is left, the page's own Tempest over too.
  const popped = middleOf(marks([], 5 + 9 / 60, 0));
  assert.ok(Math.hypot(...hands[0].map((axis, index) => axis - (popped[index] ?? 0))) < 0.05, `${popped} ${hands[0]}`);
});

test('through the eyes the storm pops at the aimed hand, sized to be seen a forearm from the eye', () => {
  const spells = new SpellEffects();
  // In its last stretch, on a frame it blinks out: no arcs at the hand, the pop alone.
  spells.take([{ ...STORM, age: 470 }]);
  const fightOf = (tempest: number) =>
    ({
      ...{ roomTick: 100, spells, player: 1, others: new Map(), foes: new Map(), castSent: null },
      own: { x: 0, y: 0, z: 0, aim: Math.PI, statuses: { ...NONE, tempest }, action: { kind: 'idle' } },
    }) as unknown as Fighting;
  const eye: Point = [0, 0, 1.6];
  const hand: Point = [0.3, 0.4, 1.4];
  const view = { hands: [null, hand] as const, firstPerson: true };
  const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
  looks.marks(fightOf(10), eye, 0, 1 / 15 + 0.001 - 1 / 60, null, view);
  // The page's own Tempest ends: what the storm leaves is laid from the next frame.
  looks.marks(fightOf(0), eye, 0, 1 / 15 + 0.001, null, view);
  const marks = looks.marks(fightOf(0), eye, 0, 1 / 15 + 0.001 + 1 / 60, null, view);
  assert.ok(nearest(marks, hand) < 0.15, `the pop round the hand, ${nearest(marks, hand)}`);
});

test("another player's hands nearer than their card is kept off stand at their body, before the card, not behind", () => {
  // Seen in first person a metre off, their card is kept 1.5 m out along the same line.
  const eye: Point = [0, 1, 1.6];
  const shown = figureShown('male', 'idle', 0, Math.PI, FEET, { x: eye[0], y: eye[1], nearest: CARD_NEAREST_M });
  const hands = shownHands(POINTS, shown, eye, RIGHT);
  assert.ok(hands);
  for (const hand of hands) {
    const apart = Math.hypot(hand[0] - eye[0], hand[1] - eye[1]);
    // The body a metre off, its hands drawn as much as 0.45 m before it, never behind the card.
    assert.ok(apart > 0.5 && apart < 1.1, `a hand ${apart} m from the eye`);
  }
});
