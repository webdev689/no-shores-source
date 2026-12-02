import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Box } from '../ui/quads.ts';
import { chat, helmSealevel, seaAim, useHold, useTap } from './atlasShots.ts';
import { laid, onPhone } from './phoneRig.test.ts';

const inside = (inner: Box, outer: Box): boolean =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

test("a plate's pill covers its whole box, and its words stand inside it, clear of its round ends", () =>
  onPhone(() => {
    const shots = { useTap, useHold, chat, helmSealevel, seaAim };
    for (const [name, shot] of Object.entries(shots))
      for (const [width, height] of [
        [390, 844],
        [844, 390],
      ] as const) {
        const ui = laid(shot, width, height);
        const plates = ui.laid.filter((each) => each.node.picture?.key.startsWith('phone plate'));
        assert.ok(plates.length > 0, `${name} ${width}x${height}: a plate stands`);
        for (const plate of plates) {
          // A node's picture is drawn inside its padding: a plate's has none, so it fills the box.
          const padding = plate.node.padding ?? 0;
          assert.deepEqual(
            [padding].flat().filter((side) => side !== 0),
            [],
            `${name}: the pill fills its plate`,
          );
          const round = plate.box.height / 2;
          const clear = { ...plate.box, x: plate.box.x + round / 2, width: plate.box.width - round };
          for (const words of ui.laid.filter((each) => each.node.text && inside(each.box, plate.box)))
            assert.ok(inside(words.box, clear), `${name} ${width}x${height}: "${words.node.text?.words}" off the ends`);
        }
      }
  }));
