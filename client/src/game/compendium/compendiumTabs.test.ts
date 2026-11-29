import assert from 'node:assert/strict';
import { test } from 'node:test';
import { item, state } from '../../network/gearForTests.ts';
import { ASKS, type GearAsk, type GearState } from '../../network/gearMessages.ts';
import { EMBLEMS } from '../../plus/emblemArt.ts';
import { TITLES, TRIUMPHS } from '../../plus/titles.ts';
import type { Node } from '../../ui/node.ts';
import type { UiEvent } from '../../ui/ui.ts';
import { byId, fakeInterface, nodesOf, wordsIn } from '../../ui/uiForTests.ts';
import { sizesOf } from '../gearNodes.ts';
import { COMPENDIUM_TABS, Compendium, type CompendiumTab, compendiumTabId } from './compendiumPage.ts';
import { Lore } from './lore.ts';
import { SAMPLE_LORE, storage } from './loreForTests.ts';
import { SEAL_BACK, TITLE_WEAR, sealId } from './titlesTab.ts';

/** The Compendium drawn frame by frame in the menu's window over `gear`: the last tree built, the asks it made, the
 *  cards it offered by their press, and steps of frames hearing events. */
function compendiumOf(gear: GearState, width = 1280) {
  const { ui, step } = fakeInterface(width, 900);
  const read = new Lore(
    storage(),
    () => 'arlo-fan',
    () => 0,
    SAMPLE_LORE,
  );
  const compendium = new Compendium({ kept: () => gear }, read);
  const sizes = sizesOf(width, 900, 1);
  const asked: GearAsk[] = [];
  let cards = new Map<string, () => Node>();
  let built: Node = {};
  const tree = (): Node => {
    cards = new Map();
    const page = compendium.page(
      {
        ui,
        sizes,
        room: { width: width - 120, height: 700 },
        holds: null as never,
        card: (id, content) => cards.set(id, content),
      },
      { ask: (each) => asked.push(each) },
    );
    return {
      width: 'grow',
      height: 'grow',
      children: [{ role: 'window', solid: true, width, height: 900, float: { to: 'screen', z: 20 }, children: [page] }],
    };
  };
  const frame = (events: UiEvent[] = []) => step(() => (built = tree()), events);
  const click = (id: string) => {
    const box = ui.boxOf(id);
    assert.ok(box, `${id} is laid`);
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    frame([
      { kind: 'pointer', x, y },
      { kind: 'down', x, y, button: 0 },
      { kind: 'up', x, y, button: 0 },
    ]);
    frame();
  };
  const open = (tab: CompendiumTab) => click(compendiumTabId(tab));
  /** The words of the card a press offers. */
  const cardOf = (id: string) => {
    const content = cards.get(id);
    assert.ok(content, `${id} offers a card`);
    return wordsIn(content());
  };
  frame();
  frame();
  return { ui, compendium, read, asked, frame, click, open, cardOf, tree: () => built };
}

/** Each title's place in the triumphs' progress, its first triumph's. */
const firstOf = (title: number) => TRIUMPHS.findIndex((each) => each.title === title);
/** Every triumph's progress, each title's done whole where `whole` says, and one count along. */
const progress = (whole: readonly number[], along: readonly (readonly [number, number])[] = []): number[] => {
  const counts = TRIUMPHS.map(({ title, triumph }) => (whole.includes(title) ? triumph.target : 0));
  for (const [place, count] of along) counts[place] = count;
  return counts;
};

test("its tabs run across its top in Destiny's order, each with how many of its things are found, the Titles first", () => {
  const { tree } = compendiumOf(state({ titles: [0], triumphs: progress([0]) }));
  const tabs = COMPENDIUM_TABS.map((tab) => byId(tree(), compendiumTabId(tab)));
  assert.deepEqual(
    tabs.map((tab) => tab?.label?.split(':')[0]),
    ['Titles', 'Lore', 'Emblems', 'Weapons', 'Armour', 'Ship', 'Cosmetics', 'Materials'],
  );
  assert.equal(tabs[0]?.role, 'primary', 'the Titles open first, lit');
  assert.match(tabs[0]?.label ?? '', new RegExp(`^Titles: 1 of ${TITLES.length} found, new$`));
  assert.ok(wordsIn(tree()).includes(`1/${TITLES.length}`));
  // The Plain Sail is everyone's from the start.
  assert.match(tabs[2]?.label ?? '', new RegExp(`^Emblems: 1 of ${EMBLEMS.length} found$`));
});

test('a tab is chosen with a click, or with the arrows from the focused tab, as the menu’s tabs are', () => {
  const { ui, tree, open, frame } = compendiumOf(state({}));
  open('emblems');
  assert.equal(byId(tree(), compendiumTabId('emblems'))?.role, 'primary');
  ui.focusOn(compendiumTabId('emblems'));
  frame([{ kind: 'key', key: 'ArrowRight' }]);
  frame();
  assert.equal(byId(tree(), compendiumTabId('weapons'))?.role, 'primary', 'stepped right');
  assert.ok(ui.focused(compendiumTabId('weapons')), 'the focus goes with it');
  frame([{ kind: 'key', key: 'ArrowLeft' }]);
  frame();
  assert.equal(byId(tree(), compendiumTabId('emblems'))?.role, 'primary', 'and back');
});

test("the seals show each title's progress, its title once earned and a mark while worn; Titles wears the diamond until it is seen", () => {
  const deep = TITLES[0];
  const vale = TITLES[1];
  assert.ok(deep && vale);
  const gear = state({ titles: [0], title: 0, triumphs: progress([0], [[firstOf(1), 1]]) });
  const { tree, click, frame, compendium } = compendiumOf(gear);
  const said = wordsIn(tree());
  assert.ok(said.includes(`${deep.triumphs.length}/${deep.triumphs.length}`));
  assert.ok(said.includes(deep.title.toUpperCase()), 'the title earned, in capitals');
  assert.ok(said.includes(`1/${vale.triumphs.length}`), "another seal's progress");
  assert.ok(said.includes('WORN'));
  assert.ok(compendium.marked(), 'the menu tab marked');
  assert.match(byId(tree(), sealId(deep.id))?.label ?? '', /earned, worn, new$/);
  click(sealId(deep.id));
  frame();
  assert.ok(!compendium.marked(), 'seen once its page opens');
  assert.ok(!(byId(tree(), compendiumTabId('titles'))?.label ?? '').endsWith('new'));
});

test("a seal's page shows its title's progress bar and its triumphs, each its count or a tick; wearing sends the title's number", () => {
  const vale = TITLES[1];
  assert.ok(vale);
  const first = firstOf(1);
  const unworn = compendiumOf(state({ titles: [1], triumphs: progress([1]) }));
  unworn.click(sealId(vale.id));
  let said = wordsIn(unworn.tree());
  assert.ok(said.includes(vale.seal.toUpperCase()) && said.includes(vale.words));
  assert.equal(byId(unworn.tree(), 'title-progress')?.label, `${vale.title}: 7 of 7 triumphs`);
  assert.equal(nodesOf(unworn.tree()).filter((node) => node.picture?.key === 'triumph tick').length, 7);
  unworn.click(TITLE_WEAR);
  assert.deepEqual(unworn.asked, [{ kind: ASKS.wearTitle, item: 2 }], 'its number plus one');
  const worn = compendiumOf(state({ titles: [1], title: 1, triumphs: progress([1]) }));
  worn.click(sealId(vale.id));
  worn.click(TITLE_WEAR);
  assert.deepEqual(worn.asked, [{ kind: ASKS.wearTitle, item: 0 }], 'taken off');
  const along = compendiumOf(state({ triumphs: progress([], [[first + 6, 120]]) }));
  along.click(sealId(vale.id));
  said = wordsIn(along.tree());
  assert.ok(said.includes('120/300'), "a count's progress");
  assert.ok(said.includes('0/7') && !byId(along.tree(), TITLE_WEAR), 'no wearing before it is earned');
  assert.ok(along.compendium.back(), 'Escape steps back to the seals');
  along.frame();
  assert.ok(along.ui.boxOf(sealId(vale.id)) && !along.ui.boxOf(SEAL_BACK));
  assert.equal(along.compendium.back(), false, 'then leaves');
});

test("emblems stand by their source, kept ones found; a card says where one comes from, and a kept one's press wears it", () => {
  const level = EMBLEMS.findIndex((each) => each.id === 'deckhand');
  const lightless = EMBLEMS.findIndex((each) => each.id === 'lightless');
  const { tree, open, click, asked, cardOf } = compendiumOf(state({ emblems: [level] }));
  open('emblems');
  const said = wordsIn(tree());
  for (const heading of [
    'THE START AND THE FOUNDER',
    'LEVELS',
    'THE ISLANDS',
    'THE BREACH',
    'THE PLAYLISTS',
    'THE TAILOR',
  ])
    assert.ok(said.includes(heading), heading);
  assert.match(byId(tree(), 'compendium-emblem-deckhand')?.label ?? '', /found$/);
  assert.match(byId(tree(), 'compendium-emblem-lightless')?.label ?? '', /not found$/);
  const card = cardOf('compendium-emblem-lightless');
  assert.ok(card.includes('Not found yet. A chance with each Abyss playlist run finished.'), card.join(' | '));
  assert.ok(lightless >= 0);
  click('compendium-emblem-lightless');
  assert.deepEqual(asked, [], 'one not kept wears nothing');
  click('compendium-emblem-deckhand');
  assert.deepEqual(asked, [{ kind: ASKS.wearEmblem, item: level }]);
});

test('weapons are found by kind and place once collected or held at Magic, and named ones by their id; each card names its true source', () => {
  const gear = state({
    collected: ['item:elite:sword', 'named:the_drowned_oath'],
    items: [item({ id: 9, kind: 8, rarity: 2, source: 4 }), item({ id: 10, kind: 9, rarity: 0, source: 0 })],
  });
  const { tree, open, cardOf } = compendiumOf(gear);
  open('weapons');
  const found = (id: string) => /, found$/.test(byId(tree(), id)?.label ?? '');
  assert.ok(found('compendium-elite-sword'), 'collected');
  assert.ok(found('compendium-abyss-bow'), 'a Rare bow from the Abyss, held');
  assert.ok(!found('compendium-world-crossbow'), 'a Normal piece counts for nothing');
  assert.ok(!found('compendium-dungeon-sword'), 'its own place only');
  assert.ok(found('compendium-named-the_drowned_oath'));
  const said = wordsIn(tree());
  assert.ok(said.includes('ELITE DUNGEONS') && said.includes('1 OF 18'), "a place's 18 kinds");
  assert.ok(
    cardOf('compendium-elite-sword').includes(
      'Dropped in Elite Dungeons at Normal and at Elite: the Elite Dungeon of the week and the Elite Playlist.',
    ),
  );
  assert.ok(
    cardOf('compendium-named-seawall').includes('Not yet found in the world.'),
    'a named piece no source gives',
  );
  assert.ok(cardOf('compendium-named-lanternfall').some((line) => line.includes('Cold Lantern in Saltmere')));
  assert.ok(cardOf('compendium-named-squallbreak').some((line) => line.startsWith('Sold by Stormcallers')));
});

test("armour holds each place's four pieces, then the houses', the Atherics and the named; ship, cosmetics and materials count what is kept", () => {
  const gear = state({
    collected: ['item:breach:torso', 'material:resource:brineglass'],
    aurem: 120,
    cosmetics: [16],
    ship: { fleet: [{ hull: 1, name: [], named: false, dress: [] }], dresses: [], stocks: [3] } as never,
  });
  const { tree, open, cardOf } = compendiumOf(gear);
  open('armour');
  assert.match(byId(tree(), 'compendium-breach-torso')?.label ?? '', /found$/);
  assert.ok(wordsIn(tree()).includes("THE HOUSES' PIECES AND CAPES"));
  assert.equal(byId(tree(), 'compendium-world-cloak'), undefined, 'a cloak is never rolled from a place');
  open('ship');
  assert.match(byId(tree(), 'compendium-hull-1')?.label ?? '', /found$/);
  assert.match(byId(tree(), 'compendium-hull-2')?.label ?? '', /not found$/);
  open('cosmetics');
  assert.match(byId(tree(), 'compendium-coat-bay')?.label ?? '', /found$/, 'a coat kept');
  assert.match(byId(tree(), 'compendium-dye-own_colours')?.label ?? '', /found$/, 'the start dye');
  open('materials');
  assert.match(byId(tree(), 'compendium-material-aurem')?.label ?? '', /found$/);
  assert.ok(cardOf('compendium-material-aurem').includes('Found. 120 held.'));
  assert.match(byId(tree(), 'compendium-material-resource-0')?.label ?? '', /found$/, 'once held, though none now');
  assert.match(byId(tree(), 'compendium-material-resource-1')?.label ?? '', /not found$/);
  assert.match(byId(tree(), 'compendium-material-ship-0')?.label ?? '', /found$/);
  assert.equal(byId(tree(), 'compendium-material-resource-1')?.opacity, 0.55, 'one never held stands dim');
});

test('an earned seal opens with the focus on its Wear press, so Enter wears it; without a Lore no title waits unseen', () => {
  const vale = TITLES[1];
  assert.ok(vale);
  const { ui, click, asked, frame } = compendiumOf(state({ titles: [1], triumphs: progress([1]) }));
  click(sealId(vale.id));
  assert.ok(ui.focused(TITLE_WEAR), 'its Wear press');
  frame([{ kind: 'key', key: 'Enter' }]);
  assert.deepEqual(asked, [{ kind: ASKS.wearTitle, item: 2 }]);
  const kept = state({ titles: [1] });
  assert.equal(new Compendium({ kept: () => kept }, null).marked(), false);
});
