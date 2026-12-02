import assert from 'node:assert/strict';
import { test } from 'node:test';
import { letterSpacing } from '../ui/text.ts';
import type { Laid } from '../ui/node.ts';
import { QuadList } from '../ui/quads.ts';
import type { Interface } from '../ui/ui.ts';
import { FAKE_FACE } from '../ui/uiForTests.ts';
import type { UiRenderer } from '../ui/uiRenderer.ts';
import { dead, felled } from './atlasShots.ts';
import { phoneFightShot } from './phoneShots.ts';
import { laid, onPhone } from './phoneRig.test.ts';

const SIZES = [
  [390, 844],
  [360, 640],
  [844, 390],
] as const;

/** The words laid this frame: the nodes' own and those the nodes that draw themselves draw. */
function drawnWords(ui: Interface): string[] {
  const said: string[] = [];
  const renderer = {
    face: FAKE_FACE,
    quads: new QuadList(),
    tileTexels: () => null,
    glyphTexels: () => null,
    picture: () => undefined,
    text: (words: string) => void said.push(words),
  } as unknown as UiRenderer;
  for (const each of ui.laid) {
    each.node.draw?.(renderer, each.box, 1, each.clip, 1);
    const words = each.node.text?.words;
    if (typeof words === 'string') said.push(words);
  }
  return said;
}

/** Where the drawn letters of the text in `each` stand across: its box less the spacing after its last letter. */
function lettersOf(each: Laid): { left: number; right: number } {
  const text = each.node.text;
  const trailing = text ? letterSpacing(text.size ?? 1, text.tracking ?? 1) : 0;
  const padding = each.node.padding ?? 0;
  const before = typeof padding === 'number' ? padding : (padding[3] ?? padding[1] ?? padding[0]);
  return { left: each.box.x + before, right: each.box.x + each.box.width - trailing };
}

test('fallen on a phone, no toast said before the fall stands over it; standing, the toast shows', () =>
  onPhone(() => {
    for (const [width, height] of SIZES) {
      assert.ok(
        drawnWords(laid(phoneFightShot, width, height))
          .join(' ')
          .includes('Tithe Warden is enraged'),
        'standing',
      );
      assert.ok(
        !drawnWords(laid(dead, width, height))
          .join(' ')
          .includes('Tithe Warden is enraged'),
        `${width}x${height}`,
      );
    }
  }));

test("Fallen's ornaments stand inside the safe area, a margin from its sides, and its word in the view's middle", () =>
  onPhone(() => {
    for (const [width, height] of SIZES) {
      const ui = laid(dead, width, height);
      const [left, right] = [ui.boxOf('death-rule-left'), ui.boxOf('death-rule-right')];
      // Both or neither: a view too narrow for them drops both.
      assert.equal(!left, !right, `${width}x${height}: both rules or none`);
      if (left)
        assert.ok(left.x >= ui.safe.left + 12 && left.width > 0, `${width}x${height}: the left rule at ${left.x}`);
      if (right) assert.ok(right.x + right.width <= width - ui.safe.right - 12, `${width}x${height}: the right rule`);
      const word = ui.laid.find((each) => each.node.text?.words === 'FALLEN');
      assert.ok(word);
      const { left: from, right: to } = lettersOf(word);
      assert.ok(Math.abs((from + to) / 2 - width / 2) <= 1, `${width}x${height}: FALLEN's letters at ${from}-${to}`);
    }
  }));

test('fallen on a phone, Respawn and Follow next are one width, one over the other on one axis', () =>
  onPhone(() => {
    for (const [width, height] of SIZES) {
      const ui = laid(dead, width, height);
      const [respawn, follow] = [ui.boxOf('hud:respawn'), ui.boxOf('phone:follow')];
      assert.ok(respawn && follow, `${width}x${height}`);
      assert.deepEqual([follow.x, follow.width], [respawn.x, respawn.width], `${width}x${height}`);
      assert.ok(follow.y >= respawn.y + respawn.height, 'Follow next under Respawn');
    }
  }));

test("Grace Felled's band and its letters stand in the view's middle", () =>
  onPhone(() => {
    for (const [width, height] of SIZES) {
      const ui = laid(felled, width, height);
      const band = ui.boxOf('grace-felled');
      assert.ok(band, `${width}x${height}`);
      assert.ok(Math.abs(band.x + band.width / 2 - width / 2) <= 1, `${width}x${height}: band ${band.x}+${band.width}`);
      const words = ui.laid.find((each) => each.node.text?.words === 'GRACE FELLED');
      assert.ok(words);
      const { left, right } = lettersOf(words);
      assert.ok(Math.abs((left + right) / 2 - width / 2) <= 1, `${width}x${height}: its letters at ${left}-${right}`);
    }
  }));
