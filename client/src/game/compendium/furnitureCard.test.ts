import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Interface } from '../../ui/ui.ts';
import { FAKE_FACE } from '../../ui/uiForTests.ts';
import { QuadList } from '../../ui/quads.ts';
import { widthOf } from '../../ui/text.ts';
import type { UiRenderer } from '../../ui/uiRenderer.ts';
import props from '../../../../content/forged/props.json' with { type: 'json' };
import type { PropTable } from '../../models/tables.ts';
import { codeDwellings } from '../decor/dwellingLooks.ts';
import { fakeWindow } from '../pageForTests.ts';
import { UNIQUE } from '../decor/catalogue.ts';
import { compendiumTabId } from './compendiumPage.ts';
import { furnitureShot } from './compendiumShots.ts';

/** The menu as the game starts it, opened at the Compendium's Furniture tab on a view `width` by `height`. */
function furnitureTab(width: number, height: number) {
  codeDwellings(props as unknown as PropTable);
  fakeWindow();
  Object.assign(globalThis, {
    devicePixelRatio: 1,
    innerWidth: width,
    innerHeight: height,
    setInterval: () => 0,
    requestAnimationFrame: () => 0,
  });
  const ui = new Interface({
    face: FAKE_FACE,
    quads: new QuadList(),
    tileTexels: () => null,
    glyphTexels: () => null,
    picture: () => undefined,
    measure: (words: string, size: number) => widthOf(FAKE_FACE, words, size),
  } as unknown as UiRenderer);
  ui.speak = () => undefined;
  const view = { width, height, scale: 1 };
  const frame = (events: Parameters<Interface['frame']>[1] = []) => {
    ui.frame(view, events, 1 / 60);
    ui.draw(furnitureShot(ui));
  };
  const middleOf = (id: string) => {
    const box = ui.boxOf(id);
    assert.ok(box, `${id} is laid`);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  frame();
  frame();
  const tab = middleOf(compendiumTabId('furniture'));
  frame([
    { kind: 'pointer', ...tab },
    { kind: 'down', ...tab, button: 0 },
    { kind: 'up', ...tab, button: 0 },
  ]);
  frame();
  return { ui, frame, middleOf };
}

const overlaps = (
  one: { x: number; y: number; width: number; height: number },
  two: { x: number; y: number; width: number; height: number },
) => one.x < two.x + two.width && two.x < one.x + one.width && one.y < two.y + two.height && two.y < one.y + one.height;

for (const [width, height] of [
  [1280, 800],
  [1920, 1080],
] as const)
  test(`at ${width} by ${height}, a unique piece's card covers no section's heading, beside it as every tab's card`, () => {
    const { ui, frame, middleOf } = furnitureTab(width, height);
    const headingsLaid = () =>
      Array.from({ length: 12 }, (_none, place) => ui.boxOf(`compendium-furniture-heading-${place}`));
    assert.ok(headingsLaid().filter(Boolean).length >= 10, 'every section heading laid');
    let tested = 0;
    for (const piece of UNIQUE) {
      const id = `compendium-furniture-${piece.id}`;
      const foot = ui.boxOf('gear-foot');
      assert.ok(foot, "the menu's foot laid");
      // From the top, a tile under the fold is scrolled into view, as a player scrolls to it.
      frame([{ kind: 'wheel', x: foot.x + 20, y: foot.y - 20, dy: -10_000 }]);
      frame();
      const unscrolled = ui.boxOf(id);
      assert.ok(unscrolled, `${piece.id} laid`);
      const under = unscrolled.y + unscrolled.height - foot.y;
      if (under > 0) {
        frame([{ kind: 'wheel', x: foot.x + 20, y: foot.y - 20, dy: under + 60 }]);
        frame();
      }
      const tile = ui.boxOf(id);
      assert.ok(tile && tile.y + tile.height <= foot.y, `${piece.id} in view`);
      const headings = headingsLaid();
      frame([{ kind: 'pointer', ...middleOf(id) }]);
      frame();
      frame();
      const card = ui.boxOf('gear-card');
      assert.ok(card, `${piece.id}'s card is laid`);
      // A tile so near the foot that its card cannot stand from its top keeps its card on the screen, as every tab's.
      if (tile.y + card.height + 8 > foot.y) continue;
      tested++;
      assert.ok(!overlaps(card, tile), `${piece.id}'s card stands beside its tile`);
      // A heading's words and rule, inside its padding (4 above, 8 below).
      for (const heading of headings)
        assert.ok(
          !heading || !overlaps(card, { ...heading, y: heading.y + 4, height: heading.height - 12 }),
          `${piece.id}'s card clear of the heading at ${heading?.y}`,
        );
    }
    assert.ok(tested >= 12, `${tested} cards placed`);
  });
