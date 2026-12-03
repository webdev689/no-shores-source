import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Point2 } from '../overworld/ground.ts';
import { SIDE } from '../overworld/islandView.ts';
import type { Mark } from '../overworld/overworldMarks.ts';
import { maskFromOutlines } from '../overworld/seaRoute.ts';
import type { FootContext } from './foot.ts';
import type { Landmass } from './landmass.ts';
import { Sea } from './sea.ts';
import type { SeaHull } from './seaShips.ts';
import { SeaView } from './seaView.ts';
import { onPhone } from '../player/fingersForTests.ts';

const toward = (dt: number) => ({ feet: [0, 0, 0] as const, dt, ceiling: 3000, heightAt: () => 0 });
const quay: Mark = { id: 'quay', kind: 'social', name: 'The Quay', at: [500, 0, 2] };
const overSide = { focus: [500, 0, 0] as const, yaw: 0, tilt: 0.9, height: 400 };
/** Open sea round a ship well inside the world's frame, with no land. */
const START: Point2 = [1_000_000, 1_000_000];
const MASK = maskFromOutlines([], { leftM: 900_000, topM: 900_000, widthM: 200_000, heightM: 200_000 });
const LANDMASS = { id: 'continent-9', plan: null, nodes: [], outline: [], heightAt: () => -50, mask: MASK };
const HULL = { waterline: { lengthM: 18, beamM: 5, draughtM: 2 }, shown: (hull: number) => hull, marks: {} };

test('the view comes down to the helm over a second, stands there, and goes back up to the sea', () => {
  const view = new SeaView([0, 0], 0);
  assert.equal(view.toHelm(), true);
  for (let step = 0; step < 12; step += 1) view.step(0.1);
  assert.ok(view.atHelm && view.helmShare === 1);
  view.fromHelm();
  assert.ok(view.helmView && !view.atHelm, 'on the way up');
  for (let step = 0; step < 12; step += 1) view.step(0.1);
  assert.equal(view.kind, 'sail');
  view.step(0.1);
  assert.equal(view.helmShare, 0);
});

test('on a phone the view swings round behind the ship as it turns; on a computer it stays where it was turned', () => {
  /** Which way the view looks, level, once the ship has lain east for five seconds. */
  const lookAfterTurningEast = () => {
    const view = new SeaView([0, 0], 0);
    for (let step = 0; step < 50; step += 1) view.turn(0, 0, 0.1, Math.PI / 2);
    const [east, south] = view.shot(toward(0.1)).forward;
    return Math.atan2(east, -south);
  };
  assert.ok(Math.abs(lookAfterTurningEast()) < 1e-6, 'a computer keeps the view the player set');
  let followed = Number.NaN;
  onPhone(() => (followed = lookAfterTurningEast()));
  assert.ok(Math.abs(followed - Math.PI / 2) < 0.01, `a phone's looks east, behind the ship (${followed})`);
});

test('the view flies up over an island side, its landings marked, and back down to the ship', () => {
  const view = new SeaView([0, 0], 0);
  view.flyToSide([quay], overSide);
  assert.equal(view.toHelm(), false, 'no way down to the helm while it flies');
  view.shot(toward(SIDE.flySeconds / 2));
  assert.equal(view.kind, 'fly');
  const landed = view.shot(toward(SIDE.flySeconds));
  assert.equal(view.kind, 'landing');
  assert.deepEqual(view.shot(toward(0.1)).eye, landed.eye, 'it stands over the side');
  assert.deepEqual(view.landingOf('quay'), { id: 'quay', name: 'The Quay' });
  assert.equal(view.landingOf('harbour'), null);
  view.chosen = 'quay';
  view.backToSea();
  assert.equal(view.chosen, null);
  view.shot(toward(5));
  assert.equal(view.kind, 'sail');
});

test('the switch moves between the Oversea and the Sealevel views', () => {
  const view = new SeaView([0, 0], 0);
  assert.equal(view.level, 'oversea');
  assert.equal(view.switchLevel(), true);
  assert.equal(view.level, 'sealevel');
  view.step(10);
  assert.equal(view.closeShare, 1, 'eased down to sea level');
  view.switchLevel('oversea');
  view.step(10);
  assert.equal(view.closeShare, 0);
});

test('the wheel zooms neither view over the ship and never changes the view; a drag still turns the Oversea camera', async () => {
  const sea = new Sea(LANDMASS as unknown as Landmass, [], HULL as unknown as SeaHull, START, 0, {} as FootContext);
  const feet = [...START, 0] as const;
  const eye = () => sea.view.shot({ ...toward(10), feet }).eye;
  const start = eye();
  sea.zoom(3);
  assert.deepEqual(eye(), start, 'the Oversea camera keeps its height and place, wheeled in');
  sea.zoom(-3);
  assert.deepEqual(eye(), start, 'and wheeled out');
  sea.switchLevel('sealevel');
  sea.view.step(10);
  sea.zoom(-5);
  assert.equal(sea.level, 'sealevel', 'never changes the view');
  sea.switchLevel('oversea');
  sea.view.step(10);
  sea.view.drag({ acrossPx: 100, downPx: 0 });
  const turned = eye();
  assert.ok(Math.hypot(turned[0] - start[0], turned[1] - start[1]) > 1, 'turned round the ship');
  assert.ok(Math.abs(turned[2] - start[2]) < 1e-6, 'at the same height');
});

test('the switch acts over the ship alone; flying up over an island takes the view back up, noting a dock', () => {
  const view = new SeaView([0, 0], 0);
  view.switchLevel('sealevel');
  view.flyToSide([quay], overSide, true);
  assert.equal(view.level, 'oversea', 'up over the island from either view');
  assert.equal(view.docked, true);
  assert.equal(view.switchLevel('sealevel'), false, 'no switch while it flies');
  view.flyToSide([quay], overSide);
  assert.equal(view.docked, false, 'gone ashore');
});
