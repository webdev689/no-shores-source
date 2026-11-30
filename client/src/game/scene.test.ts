import assert from 'node:assert/strict';
import { test } from 'node:test';
import { airOf, type CloseSource, GameScene } from './scene.ts';

test('a middle-ground sampling that fails forgets only itself, never a newer one asked after the land changed', async () => {
  // The scene's own state, as `setLand` leaves it, without its GPU.
  const scene = Object.create(GameScene.prototype) as GameScene;
  const fields = scene as unknown as { terrain: unknown; middle: unknown };
  fields.terrain = { view: { leftM: 0, topM: 0 }, drawn: { showMiddle() {} } };
  fields.middle = null;
  let fail = () => {};
  const failing = (() =>
    new Promise((unused, reject) => (fail = () => reject(new Error('lost'))))) as unknown as CloseSource;
  scene.keepMiddle([0, 0], failing);
  // The land changes; the new land asks round its own focus.
  fields.terrain = { view: { leftM: 0, topM: 0 }, drawn: { showMiddle() {} } };
  fields.middle = null;
  const waiting = (() => new Promise(() => {})) as unknown as CloseSource;
  scene.keepMiddle([5000, 5000], waiting);
  const newer = fields.middle;
  fail();
  await new Promise((done) => setTimeout(done, 0));
  assert.equal(fields.middle, newer, 'the newer sampling is still on its way');
});

test('a place drawn alone takes its own climate’s sky and has no sea; the land its own, the sea the sea’s', () => {
  const alone = { climate: 'woodland', at: [2_695_000, 1_170_000] as const };
  assert.deepEqual(airOf({ bare: alone }, 'temperate-coast'), { climate: 'woodland', sea: false, at: alone.at });
  assert.deepEqual(airOf({}, 'temperate-coast'), { climate: 'temperate-coast', sea: true, at: [0, 0] });
  assert.deepEqual(airOf({ atSea: true }, 'temperate-coast'), { climate: 'sea', sea: true, at: [0, 0] });
  assert.deepEqual(airOf({}, undefined), { climate: 'sea', sea: true, at: [0, 0] });
});

test("on foot the scene's fires are handed the place's solids, which their smoke rises up the face of; at sea none", () => {
  const scene = Object.create(GameScene.prototype) as GameScene;
  const fires = { stops: null as ((...args: never[]) => unknown) | null };
  Object.assign(scene, { fires, terrain: null, stopped: null });
  const wall = [{ minX: 2, minY: -5, maxX: 3, maxY: 5, top: 10, bottom: 0 }];
  const shot = {} as Parameters<GameScene['draw']>[0];
  scene.draw(shot, { width: 1, height: 1 }, 0, 0, [], { blocks: wall });
  const met = (
    fires.stops as unknown as (from: number[], way: number[], reach: number) => { distance: number } | null
  )?.([0, 0, 1], [1, 0, 0], 10);
  assert.ok(met && Math.abs(met.distance - 2) < 1e-9, 'the wall 2 m east meets a ray east');
  scene.draw(shot, { width: 1, height: 1 }, 0, 0, [], {});
  assert.equal(fires.stops, null, 'with no solids, as at sea, none');
});
