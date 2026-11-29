import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Picture } from '../ui/node.ts';
import type { Box } from '../ui/quads.ts';
import type { UiRenderer } from '../ui/uiRenderer.ts';
import { XpBar, barTall } from './xpBar.ts';

/** What the bar draws in a frame: each flat box with its colour, and each picture by its key, box and clip. */
function drawn(bar: XpBar) {
  const quads: { box: Box; rgba: readonly number[] }[] = [];
  const pictures: { key: string; box: Box; clip: Box }[] = [];
  const ui = {
    quads: { add: (box: Box, rgba: readonly number[]) => quads.push({ box, rgba }) },
    picture: (picture: Picture, box: Box, clip: Box) => pictures.push({ key: picture.key, box, clip }),
  } as unknown as UiRenderer;
  const box = { x: 0, y: 1077, width: 1920, height: 3 };
  const screen = { x: 0, y: 0, width: 1920, height: 1080 };
  bar.node({ width: 1920, height: 1080 }, true).draw?.(ui, box, 1, screen, 1);
  const filled = pictures.find((each) => each.key === 'xp bar fill')?.clip.width ?? 0;
  // The flash: a near-white box across the whole bar.
  const flash = quads.find(({ box: drawnBox, rgba }) => drawnBox.width === 1920 && rgba[0] === 1 && (rgba[3] ?? 0) > 0);
  const point = pictures.find((each) => each.key === 'xp bar point')?.box ?? null;
  const notches = quads.filter(({ box: drawnBox }) => drawnBox.width === 1 && drawnBox.height === 3);
  return { filled, flash: Boolean(flash), point, notches: notches.length };
}

test('a level runs the fill to its end, flashes there across the whole bar, then starts again from the new share', () => {
  const bar = new XpBar();
  bar.set('character', 0.5, false, false);
  bar.set('character', 0.2, false, true);
  bar.frame(0.3);
  const running = drawn(bar);
  assert.ok(running.filled > 960 && running.filled < 1920 && !running.flash, 'running to its end');
  bar.frame(0.3);
  assert.deepEqual([drawn(bar).filled, drawn(bar).flash], [1920, true], 'flashing, at its end');
  bar.frame(0.45);
  bar.frame(0.6);
  assert.deepEqual([drawn(bar).filled, drawn(bar).flash], [384, false], 'the new level’s share');
});

test('a level flashes even where the new share is nothing, and a bar that then stands full stays full', () => {
  const bar = new XpBar();
  bar.set('character', 0.5, false, false);
  bar.set('character', 0, false, true);
  bar.frame(0.6);
  bar.frame(1 / 60);
  assert.equal(drawn(bar).flash, true);
  bar.frame(0.45);
  assert.deepEqual([drawn(bar).filled, drawn(bar).flash], [0, false]);
  const ship = new XpBar();
  ship.set('ship', 0.9, false, false);
  ship.set('ship', 1, true, true);
  for (let step = 0; step < 30; step += 1) {
    ship.frame(0.05);
    assert.ok(ship.share >= 0.9, 'never emptied on its way to full');
  }
  assert.equal(ship.share, 1);
});

test('the leading point rises from the bar’s foot, whole on the screen, and the notches stand at each tenth', () => {
  const bar = new XpBar();
  bar.set('character', 0.25, false, false);
  const { point, notches } = drawn(bar);
  if (!point) return assert.fail('a leading point');
  assert.equal(point.x + point.width / 2, 480, 'at the leading edge');
  assert.equal(point.y + point.height, 1080, 'its foot on the bar’s');
  assert.ok(point.y >= 0 && point.height > 3, 'above the bar, on the screen');
  assert.equal(notches, 9);
  bar.set('ship', 0, false, false);
  assert.equal(drawn(bar).point, null, 'none at nothing');
});

test('the bar eases to a gain, snaps to a fall and to another’s bar', () => {
  const bar = new XpBar();
  bar.set('character', 0.2, false, false);
  assert.equal(bar.share, 0.2, 'the first share at once');
  bar.set('character', 0.5, false, false);
  bar.frame(0.3);
  assert.ok(bar.share > 0.2 && bar.share < 0.5, 'easing');
  bar.frame(0.3);
  assert.equal(bar.share, 0.5);
  bar.set('character', 0.3, false, false);
  assert.equal(bar.share, 0.3, 'a fall at once');
  bar.set('ship', 1, true, false);
  assert.equal(bar.share, 1, 'the ship’s, at once');
  assert.deepEqual([barTall(1080), barTall(540), barTall(2160)], [3, 2, 6]);
});

test('a second level mid-run folds into the one run, and a gain heard mid-run is where it starts again from', () => {
  const bar = new XpBar();
  bar.set('character', 0.5, false, false);
  bar.set('character', 0.2, false, true);
  bar.frame(0.3);
  const midway = bar.share;
  bar.set('character', 0.1, false, true);
  bar.frame(1 / 60);
  assert.ok(bar.share >= midway, 'not started over from where it stood');
  bar.set('character', 0.4, false, false);
  bar.frame(0.3);
  assert.equal(drawn(bar).flash, true, 'one flash at its end');
  bar.frame(0.45);
  bar.frame(0.6);
  assert.equal(drawn(bar).filled, 768, 'from the last share heard');
});
