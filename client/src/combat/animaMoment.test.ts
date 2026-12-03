import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPELLS } from '../network/artMessages.ts';
import { animaEdgeNode, animaOf, animaScreen, pushedIn, QUIET, showAnimaEdge, sunAbove } from './animaMoment.ts';
import { coloursDrawn } from './nodes.test.ts';

test('the Animas are Tempest, the Sunwell and the Shadow Lashes, each in its Art and element', () => {
  assert.deepEqual(animaOf(SPELLS.tempest), { art: 1, look: 2 });
  assert.deepEqual(animaOf(SPELLS.sunwell), { art: 2, look: 1 });
  assert.deepEqual(animaOf(SPELLS.shadowLashes), { art: 3, look: 3 });
  assert.equal(animaOf(SPELLS.quicken), null);
  assert.equal(animaOf(SPELLS.orb), null, "an orb is the Tempest's, not an Anima of its own");
});

test("a release takes its caster's screen in held steps: the edge frame for 6 frames, the push in back over 20", () => {
  const after = (frame: number) => animaScreen(3, frame / 60);
  assert.deepEqual([after(0).look, after(0).edge, after(0).push], [3, 0.25, 0.05]);
  assert.equal(after(1).edge, 0.25, 'held');
  assert.ok(after(4).edge < after(2).edge && after(4).edge > 0);
  assert.equal(after(6).edge, 0, 'the frame gone after six');
  assert.ok(after(6).push > 0 && after(6).push < 0.05);
  assert.ok(after(19).push > 0);
  assert.deepEqual(after(20), QUIET);
  for (let frame = 0; frame < 20; frame++) assert.ok(after(frame).edge <= 0.25, 'never past a quarter');
});

test('a view pushed in zooms by its share, and one not pushed is the same view', () => {
  const view: { yaw: number; zoom?: number } = { yaw: 1, zoom: 2 };
  assert.equal(pushedIn(view, 0), view);
  assert.deepEqual(pushedIn(view, 0.05), { yaw: 1, zoom: 2.1 });
  assert.equal(pushedIn<{ yaw: number; zoom?: number }>({ yaw: 0 }, 0.05).zoom, 1.05);
});

test('a release gives the view a small shake over its first frames, none with reduced motion', () => {
  const shakes = Array.from({ length: 12 }, (_unused, frame) => animaScreen(2, frame / 60).shake);
  assert.ok(shakes[0] !== 0 && shakes.some((shake) => shake > 0) && shakes.some((shake) => shake < 0), 'either way');
  assert.ok(
    shakes.every((shake) => Math.abs(shake) <= 0.01),
    'small: half a degree at most',
  );
  assert.equal(shakes[11], 0, 'still again');
  const view = { yaw: 1, pitch: 0.2 };
  assert.ok(Math.abs(pushedIn(view, 0, 0.004).pitch - 0.204) < 1e-9, 'the look nodded');
  assert.equal(pushedIn(view, 0, 0), view);
  const reduced = globalThis.matchMedia;
  globalThis.matchMedia = (() => ({ matches: true })) as unknown as typeof globalThis.matchMedia;
  try {
    assert.equal(pushedIn(view, 0.05, 0.004), view, 'still under reduced motion');
  } finally {
    globalThis.matchMedia = reduced;
  }
});

test("the Sunwell's sun stands 3.5 m up and 1.5 m along its caster's aim", () => {
  const [x, y, z] = sunAbove([2, 2, 1], Math.PI / 2);
  assert.ok(Math.abs(x - 3.5) < 1e-9 && Math.abs(y - 2) < 1e-9, 'aiming east, east of the well');
  assert.equal(z, 4.5);
});

test('the caster’s screen takes a frame of the element round its edge at the release’s opacity, and none when quiet', () => {
  assert.equal(animaEdgeNode(QUIET), null);
  const screen = animaScreen(2, 0);
  const edge = animaEdgeNode(screen);
  assert.equal(edge?.opacity, 0.25);
  const drawn = edge ? coloursDrawn({ width: 'grow', height: 'grow', children: [edge] }, 200, 100) : new Set();
  assert.deepEqual([...drawn], ['rgba(159,227,255,0.25)', 'rgba(70,190,255,0.25)'], 'Volt’s light outside its body');
  showAnimaEdge(screen);
  assert.equal(animaEdgeNode()?.opacity, 0.25, 'shown from now on');
  showAnimaEdge(QUIET);
  assert.equal(animaEdgeNode(), null);
});
