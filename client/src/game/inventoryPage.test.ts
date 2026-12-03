import assert from 'node:assert/strict';
import { test } from 'node:test';
import { standing, state } from '../network/gearForTests.ts';
import type { Node } from '../ui/node.ts';
import { byId, fakeInterface, nodesOf, wordsIn } from '../ui/uiForTests.ts';
import { sizesOf } from './gearNodes.ts';
import { inventoryPage } from './inventoryPage.ts';
import type { MenuContext } from './menuPage.ts';

/** The inventory drawn frame by frame at `shelf` in a menu's room 1280 wide, the card shown floated over it as the
 *  menu floats it; `point` brings the pointer over what an id names. */
function inventoryOf(shelf: string) {
  const { ui, step } = fakeInterface(1280, 900);
  const room = { width: 1280 - 2 * 32 - 2 * 2, height: 600 };
  const gear = state({ standing: standing({ skillXp: [0, 11_800, 58_000, 100_000] }) });
  let card: Node | null = null;
  let chosen = shelf;
  const context = {
    ui,
    gear,
    sizes: sizesOf(1280, 900, 1),
    room,
    ask: () => undefined,
    card: (id: string, content: () => Node) => {
      if (ui.hovered(id) || (ui.focused(id) && ui.keyFocused)) card = content();
    },
  } as unknown as MenuContext;
  let built: Node = {};
  const page = (): Node => {
    card = null;
    const drawn = inventoryPage(context, chosen, (shown) => (chosen = shown));
    const floated: Node | null = card && { ...(card as Node), id: 'card', float: { to: 'screen', z: 30 } };
    return { width: room.width, direction: 'column', children: [drawn, floated] };
  };
  step(() => (built = page()));
  step(() => (built = page()));
  const point = (id: string) => {
    const box = ui.boxOf(id);
    assert.ok(box, `${id} is laid`);
    step(() => (built = page()), [{ kind: 'pointer', x: box.x + box.width / 2, y: box.y + box.height / 2 }]);
    step(() => (built = page()));
  };
  return { ui, point, tree: () => built, chosen: () => chosen };
}

test('the inventory’s shelves are Consumables, Materials and Skills, the skills with no count', () => {
  const { tree } = inventoryOf('consumables');
  const shelves = nodesOf(tree()).filter((node) => node.id?.startsWith('shelf-'));
  assert.deepEqual(
    shelves.map((node) => [node.id, node.label]),
    [
      ['shelf-consumables', 'Consumables, 0'],
      ['shelf-materials', 'Materials, 0'],
      ['shelf-skills', 'Skills'],
    ],
  );
  assert.equal(byId(tree(), 'skill-0'), undefined, 'no skills while another shelf shows');
});

test('the Skills shelf is four rows, each its words over a bar, not a grid of cells', () => {
  const { ui, tree } = inventoryOf('skills');
  const rows = [0, 1, 2, 3].map((place) => byId(tree(), `skill-${place}`));
  assert.deepEqual(
    rows.map((row) => wordsIn(row)),
    [
      ['Forestry 0 · Novice', '0 of 10 to 1'],
      ['Quarrying 34 · Apprentice', '240 of 690 to 35'],
      ['Gathering 76 · Expert', '240 of 1,530 to 77'],
      ['Fishing 100 · Master', 'The highest level'],
    ],
  );
  assert.ok(
    rows.every((row) => nodesOf(row).filter((node) => node.role === 'track').length === 1),
    'a bar each',
  );
  const fill = (place: number) => nodesOf(byId(tree(), `skill-${place}`)).find((node) => node.fill)?.width;
  assert.deepEqual([0, 3].map(fill), ['0%', '100%'], 'empty at none, full at the highest');
  const top = (id: string) => ui.boxOf(id)?.y ?? -1;
  assert.ok(top('skill-0') < top('skill-1') && top('skill-2') < top('skill-3'), 'one under another');
  assert.equal(nodesOf(tree()).filter((node) => node.id?.startsWith('cell-')).length, 0, 'no cells on it');
});

test('a skill’s row pointed at shows its card: what it works, where, what it gives and what its level does', () => {
  const { point, tree } = inventoryOf('skills');
  assert.equal(byId(tree(), 'card'), undefined, 'no card until a row is pointed at');
  point('skill-1');
  const said = wordsIn(byId(tree(), 'card'));
  for (const words of [
    'Quarrying',
    'Level 34 · Apprentice',
    'Ore, with the pickaxe.',
    "Found in dungeons and the sea's islands.",
    'Gives 34% more.',
    'Rarer finds 1.34 times as likely, the rarest 1.68 times.',
  ])
    assert.ok(said.includes(words), words);
});
