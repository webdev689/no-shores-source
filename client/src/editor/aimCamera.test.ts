import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AIM_CAM_TAU,
  AIM_EYE,
  type AimAsk,
  AimCamera,
  type AimShip,
  batteryEye,
  endEye,
  type LyingBox,
  mouthsOf,
  segmentBoxEntry,
  toLocal,
  toWorld,
} from './aimCamera.ts';
import { batteryMouths, hullBox, SLOOP_HULL } from '../ships/hulls.ts';
import type { Box } from './shipClear.ts';
import type { SideName } from '../rules/fightRules.ts';

type Point = readonly [number, number, number];
/** The Frigate's hull by its wire number. */
const FRIGATE_HULL = 3;
// Heading north: starboard is east, forward is north (south negative).
const SHIP: AimShip = { x: 100, y: 200, heading: 0, heave: 0, pitch: 0, roll: 0, hull: SLOOP_HULL };
const HOME: Point = [100, 275, 30];
const near = (actual: number, wanted: number, within = 1e-6) => Math.abs(actual - wanted) <= within;
const gap = (one: readonly number[], other: readonly number[]) =>
  Math.hypot(...one.map((value, axis) => value - (other[axis] ?? 0)));
const nearPoint = (actual: readonly number[], wanted: readonly number[], within = 1e-6) =>
  assert.ok(gap(actual, wanted) <= within, `${actual.join(', ')} against ${wanted.join(', ')}`);
const middleOf = (points: readonly Point[]): Point => {
  const sum = points.reduce<Point>(
    (all, point) => [all[0] + point[0], all[1] + point[1], all[2] + point[2]],
    [0, 0, 0],
  );
  return [sum[0] / points.length, sum[1] / points.length, sum[2] / points.length];
};
/** The eye for one of the ship's batteries, from its own hull's mouths, with `others` about it. */
const eyeOf = (side: SideName, ship = SHIP, others: readonly AimShip[] = []) =>
  batteryEye(ship, side, mouthsOf(ship, side, null), others);
const asked = (side: SideName | null, more: Partial<AimAsk> = {}): AimAsk => ({
  home: HOME,
  side,
  ship: SHIP,
  lay: null,
  others: [],
  ...more,
});
const settled = (camera: AimCamera, ask: AimAsk, frames = 180) => {
  let eye = camera.eye(ask, 1 / 60);
  for (let frame = 1; frame < frames; frame++) eye = camera.eye(ask, 1 / 60);
  return eye;
};
/** How far the eye eases out in one frame from home, as DFO's: by 1 - e^(-dt / tau), smoothstepped. */
const ONE_FRAME = 1 - Math.exp(-1 / 60 / AIM_CAM_TAU);

test("over a broadside the eye stands 4 m out past its guns' middle, 3 m toward the stern and 5.5 m up", () => {
  const starboard = middleOf(mouthsOf(SHIP, 'starboard', null));
  nearPoint(eyeOf('starboard'), [starboard[0] + AIM_EYE.outM, starboard[1] + AIM_EYE.aftM, starboard[2] + AIM_EYE.upM]);
  const port = middleOf(mouthsOf(SHIP, 'port', null));
  nearPoint(eyeOf('port'), [port[0] - AIM_EYE.outM, port[1] + AIM_EYE.aftM, port[2] + AIM_EYE.upM]);
});

test('over the bow guns the eye stands 4 m on past them, or farther, clear of the canvas set out beyond', () => {
  const [mouth = [0, 0, 0] as const] = batteryMouths(SLOOP_HULL, 'bow');
  const ahead: Point = [mouth[0] + AIM_EYE.aheadM, mouth[1], mouth[2] + AIM_EYE.upM];
  // Without its canvas, 4 m ahead of its guns: the Sloop's hull ends short of that.
  nearPoint(endEye('bow', mouth, [1, 0, 0], []), ahead);
  nearPoint(toLocal(SHIP, eyeOf('bow')), ahead, 1e-3);
  // A jib set out to 16.25 m forward of its middle, as DFO's own boxes hold its canvas: the eye stands 1.2 m past it.
  const jib: Box = [
    [2, -1, 3],
    [16.2511, 1, 9],
  ];
  const rigged = { ...SHIP, canvas: [jib] };
  nearPoint(toLocal(rigged, eyeOf('bow', rigged)), [16.2511 + AIM_EYE.clearM, mouth[1], mouth[2] + AIM_EYE.upM], 1e-3);
});

test('over the fire barrels the eye stands 5.5 m straight up, lifted clear of anything of its own it would stand in', () => {
  const [mouth = [0, 0, 0] as const] = batteryMouths(SLOOP_HULL, 'stern');
  nearPoint(toLocal(SHIP, eyeOf('stern')), [mouth[0], mouth[1], mouth[2] + AIM_EYE.upM]);
  const box = (low: number, high: number): LyingBox => ({
    middle: [0, 0, (low + high) / 2],
    axes: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    half: [2, 2, (high - low) / 2],
  });
  const middle: Point = [0, 0, 2];
  nearPoint(endEye('stern', middle, [0, -1, 0], [box(5, 9)]), [0, 0, 9 + AIM_EYE.clearM], 1e-9);
  // Lifted out of one into another over it, it is lifted again.
  nearPoint(endEye('stern', middle, [0, -1, 0], [box(9.5, 12), box(5, 9)]), [0, 0, 12 + AIM_EYE.clearM], 1e-9);
});

test('each eye turns and heels with its ship', () => {
  const east = { ...SHIP, heading: Math.PI / 2 };
  const mouths = middleOf(mouthsOf(east, 'starboard', null));
  // Heading east, its starboard side looks south and its stern lies west.
  nearPoint(eyeOf('starboard', east), [mouths[0] - AIM_EYE.aftM, mouths[1] + AIM_EYE.outM, mouths[2] + AIM_EYE.upM]);
  const heeled = { ...SHIP, heading: 0.7, heave: 0.4, pitch: 0.05, roll: -0.08 };
  const local: Point = [3, -2, 5];
  nearPoint(toLocal(heeled, toWorld(heeled, local)), local, 1e-9);
  nearPoint(mouthsOf(heeled, 'bow', null)[0] ?? [], toWorld(heeled, batteryMouths(SLOOP_HULL, 'bow')[0] ?? [0, 0, 0]));
});

test("another ship's hull in the way stops the eye 1.2 m short of it, on its way out from the guns", () => {
  const free = eyeOf('starboard');
  const middle = middleOf(mouthsOf(SHIP, 'starboard', null));
  // A Frigate close alongside to starboard, heading the same way: its port side 7.3 m east of the Sloop's middle.
  const frigate = { ...SHIP, x: 113, hull: FRIGATE_HULL };
  const side = frigate.x + hullBox(FRIGATE_HULL)[0][1];
  const pulled = eyeOf('starboard', SHIP, [frigate]);
  assert.ok(near(pulled[0], side - AIM_EYE.clearM, 1e-9), `${pulled[0]} against ${side - AIM_EYE.clearM}`);
  const share = (pulled[0] - middle[0]) / (free[0] - middle[0]);
  nearPoint(
    pulled,
    [0, 1, 2].map((axis) => (middle[axis] ?? 0) + ((free[axis] ?? 0) - (middle[axis] ?? 0)) * share),
  );
  nearPoint(eyeOf('starboard', SHIP, [{ ...frigate, x: 160 }]), free, 1e-12);
  nearPoint(eyeOf('port', SHIP, [frigate]), eyeOf('port'), 1e-12);
});

test('a segment enters a box where it first meets it grown by the pad, at once if it starts in it, never passing by', () => {
  const box: LyingBox = {
    middle: [10, 0, 0],
    axes: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    half: [2, 2, 2],
  };
  assert.ok(near(segmentBoxEntry([0, 0, 0], [20, 0, 0], box, 1) ?? -1, 7 / 20, 1e-12));
  assert.equal(segmentBoxEntry([10, 0, 0], [20, 0, 0], box, 0), 0);
  assert.equal(segmentBoxEntry([0, 5, 0], [20, 5, 0], box, 0.5), null);
  assert.equal(segmentBoxEntry([0, 0, 0], [5, 0, 0], box, 1), null, 'stopping short');
});

test("the battery's mouths are the lay's where it lays that battery, else the hull's; a ship firing another's guns", () => {
  const lay = { side: 'starboard' as const, launches: [[1, 2, 3, 40, 0, 5]] };
  assert.deepEqual(mouthsOf(SHIP, 'starboard', lay), [[1, 2, 3]]);
  nearPoint(mouthsOf(SHIP, 'port', lay)[0] ?? [], toWorld(SHIP, batteryMouths(SLOOP_HULL, 'port')[0] ?? [0, 0, 0]));
  // The story's Brig fires the Sloop's guns.
  const brig = { ...SHIP, hull: 2, guns: SLOOP_HULL };
  assert.equal(mouthsOf(brig, 'bow', null).length, 1);
  assert.equal(mouthsOf({ ...SHIP, hull: 2 }, 'bow', null).length, 2);
});

test('pressing aim eases the eye out over a fifth of a second, smoothstepped: barely, the first frame', () => {
  const camera = new AimCamera();
  const there = eyeOf('starboard');
  const first = camera.eye(asked('starboard'), 1 / 60);
  const eased = ONE_FRAME * ONE_FRAME * (3 - 2 * ONE_FRAME);
  assert.ok(near(camera.eased, eased, 1e-12));
  nearPoint(
    first,
    [0, 1, 2].map((axis) => (HOME[axis] ?? 0) + ((there[axis] ?? 0) - (HOME[axis] ?? 0)) * eased),
  );
  assert.ok(gap(first, HOME) < 0.02 * gap(there, HOME), 'not a cut');
  nearPoint(settled(camera, asked('starboard'), 120), there, 1e-3);
});

test('let go, it eases home again, and once home the eye is the home eye itself', () => {
  const camera = new AimCamera();
  settled(camera, asked('starboard'));
  const away = [camera.eye(asked(null), 1 / 60), camera.eye(asked(null), 1 / 60)].map((eye) => gap(eye, HOME));
  assert.ok((away[1] ?? 0) < (away[0] ?? 0) && (away[0] ?? 0) > 1, `${away.join(' then ')} m from home`);
  assert.equal(settled(camera, asked(null), 120), HOME);
  assert.equal(camera.eased, 0);
});

test('turned to another battery while aiming, the eye slides there along its ship rather than jumping', () => {
  const camera = new AimCamera();
  const [starboard, stern] = [eyeOf('starboard'), eyeOf('stern')];
  settled(camera, asked('starboard'));
  const first = camera.eye(asked('stern'), 1 / 60);
  assert.ok(near(gap(first, starboard) / gap(stern, starboard), ONE_FRAME, 1e-4), 'a frame of the way');
  nearPoint(settled(camera, asked('stern')), stern, 1e-3);
});

test('the eye rides its ship: moved, turned and heaved, it keeps its place aboard at once', () => {
  const camera = new AimCamera();
  const before = settled(camera, asked('port'));
  const moved = { ...SHIP, x: 130, y: 180, heading: 0.4, heave: 0.6 };
  const after = camera.eye(asked('port', { ship: moved }), 1 / 60);
  nearPoint(toLocal(moved, after), toLocal(SHIP, before), 1e-4);
});

test('a frame takes the battery its look bears on, goes out only while the guns can speak, and lays only aiming', () => {
  const frame = { home: HOME, ship: SHIP, pitch: 0.2, lay: null, others: [] } as const;
  const sides = [0, Math.PI / 2, Math.PI, -Math.PI / 2].map(
    (yaw) => new AimCamera().frame({ ...frame, yaw, aiming: false, speaks: false }, 1 / 60).side,
  );
  assert.deepEqual(sides, ['bow', 'starboard', 'stern', 'port']);
  const silent = new AimCamera().frame({ ...frame, yaw: Math.PI / 2, aiming: true, speaks: false }, 1 / 60);
  assert.equal(silent.eye, HOME, 'a sinking ship never moves its eye');
  assert.ok(silent.look && near(silent.look.bearing, 90), 'yet still lays its look');
  const camera = new AimCamera();
  const aiming = { ...frame, yaw: Math.PI / 2, aiming: true, speaks: true };
  let shown = camera.frame(aiming, 1 / 60);
  for (let step = 0; step < 120; step++) shown = camera.frame(aiming, 1 / 60);
  nearPoint(shown.eye, eyeOf('starboard'), 1e-3);
  assert.deepEqual(shown.look?.ray?.slice(0, 3), [...shown.eye], 'laid from the eye drawn');
  assert.equal(camera.frame({ ...aiming, aiming: false, speaks: false }, 1 / 60).look, null);
});
