import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Node } from '../../ui/node.ts';
import type { MapShown } from './dungeonMap.ts';
import { paperNode } from './mapPaper.ts';
import { dungeonPaperShot as dungeonPaper } from '../edgeShots.ts';
import { laid, onPhone } from '../phoneRig.test.ts';

const mark = (kind: 'player' | 'stairs', x: number, y: number, name: string | null) =>
  ({ kind, x, y, turn: 0, name, faint: false }) as const;
const shown: MapShown = {
  view: { yaw: 0, pitch: Math.PI / 2, scale: 10, centre: [0, 0, 0] },
  ...{ storey: 0, playerStorey: 0, count: 1, every: false },
  marks: [mark('player', 40, 50, 'You'), mark('stairs', 300, 380, null)],
  paper: { x: 200, y: 100, width: 400, height: 400 },
};

test("the paper's words and marks lie where the parchment holds it, and none under the gauntlets", () => {
  const node = paperNode(shown, 'The Crypt', null, 0, [{ x: 250, y: 350, width: 100, height: 50 }]);
  const children = (node.children ?? []).filter((child): child is Node => typeof child === 'object' && child !== null);
  const pictures = children.filter((child) => child.picture);
  assert.equal(pictures.length, 1, 'the stairs under the hands are not laid');
  assert.deepEqual([pictures[0]?.float?.x, pictures[0]?.float?.y], [240, 150], 'the player, on the paper');
  const words = children[0]?.float;
  assert.deepEqual([words?.x, words?.y], [224, 120], "the dungeon's name in the paper's upper left");
});

test("on a screen whose interface pixel is not a CSS pixel, the marks and words still lie on the paper's ink", () => {
  // At 125% an interface pixel is one of the screen's own, so a CSS pixel is 1.25 of them.
  const node = paperNode(shown, 'The Crypt', null, 0, [], 1.25);
  const children = (node.children ?? []).filter((child): child is Node => typeof child === 'object' && child !== null);
  const player = children.find((child) => child.picture);
  assert.deepEqual([player?.float?.x, player?.float?.y], [300, 188], 'the player at (240, 150) CSS px');
  const words = children[0];
  assert.deepEqual([words?.float?.x, words?.float?.y], [274, 145], "the name in the paper's upper left");
  assert.equal(words?.maxWidth, 452, 'as wide as the paper leaves');
});

test("on a phone a mark's name by the paper's right edge stands on the paper, at the mark's left", () =>
  onPhone(() => {
    const ui = laid(dungeonPaper, 390, 844);
    const down = ui.laid.find((each) => each.node.text?.words === 'Down');
    const paper = ui.laid.find((each) => each.node.fill === '#d9c49a');
    assert.ok(down && paper);
    assert.ok(
      down.box.x >= paper.box.x && down.box.x + down.box.width <= paper.box.x + paper.box.width,
      `"Down" at ${down.box.x}-${down.box.x + down.box.width} on paper ${paper.box.x}-${paper.box.x + paper.box.width}`,
    );
  }));
