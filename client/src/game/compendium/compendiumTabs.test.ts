import { builtFile } from '../../../../server/builtForTests.ts';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import items from '../../../../content/gear/items.json' with { type: 'json' };
import { item, state } from '../../network/gearForTests.ts';
import { ASKS, type GearAsk, type GearItem, type GearState } from '../../network/gearMessages.ts';
import { readFromRoom } from '../../network/messages.ts';
import { EMBLEMS } from '../../plus/emblemArt.ts';
import { TITLES, TRIUMPHS } from '../../plus/titles.ts';
import type { Node } from '../../ui/node.ts';
import type { UiEvent } from '../../ui/ui.ts';
import { byId, fakeInterface, nodesOf, wordsIn } from '../../ui/uiForTests.ts';
import { sizesOf } from '../gearNodes.ts';
import { COMPENDIUM_TABS, Compendium, type CompendiumTab, compendiumTabId } from './compendiumPage.ts';
import { Lore } from './lore.ts';
import { SAMPLE_LORE, storage } from './loreForTests.ts';
import { TAKE_OUT_PRICES } from './athericsTab.ts';
import { NOT_FOUND, UNFOUND_GROUND } from './collection.ts';
import { SEAL_BACK, TITLE_WEAR, sealId } from './titlesTab.ts';
import props from '../../../../content/forged/props.json' with { type: 'json' };
import type { PropTable } from '../../models/tables.ts';
import { codeDwellings } from '../decor/dwellingLooks.ts';
import { piecePicture } from '../decor/piecePicture.ts';

/** The Compendium drawn frame by frame in the menu's window over `gear`: the last tree built, the asks it made, the
 *  cards it offered by their press, and steps of frames hearing events. */
function compendiumOf(
  gear: GearState | (() => GearState),
  width = 1280,
  asking = true,
  picture?: (item: GearItem) => null,
) {
  const { ui, step } = fakeInterface(width, 900);
  const read = new Lore(
    storage(),
    () => 'arlo-fan',
    () => 0,
    SAMPLE_LORE,
  );
  const compendium = new Compendium({ kept: typeof gear === 'function' ? gear : () => gear }, read);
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
      { ...(asking && { ask: (each: GearAsk) => asked.push(each) }), ...(picture && { picture }) },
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
    [
      'Titles',
      'Lore',
      'Emblems',
      'Atherics',
      'Weapons',
      'Armour',
      'Ship',
      'Cosmetics',
      'Furniture',
      'Fish',
      'Materials',
    ],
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
  assert.equal(byId(tree(), compendiumTabId('atherics'))?.role, 'primary', 'stepped right');
  assert.ok(ui.focused(compendiumTabId('atherics')), 'the focus goes with it');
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
  assert.deepEqual(unworn.asked, [{ kind: 101, item: 2 }], 'the wear-title ask with its number plus one');
  const worn = compendiumOf(state({ titles: [1], title: 1, triumphs: progress([1]) }));
  worn.click(sealId(vale.id));
  worn.click(TITLE_WEAR);
  assert.deepEqual(worn.asked, [{ kind: 101, item: 0 }], 'taken off');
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
  const said = wordsIn(tree());
  assert.ok(said.includes('ELITE DUNGEONS') && said.includes('1/18'), "a place's 18 kinds");
  assert.ok(
    cardOf('compendium-elite-sword').includes(
      'Dropped in Elite Dungeons at Normal and at Elite: the Elite Dungeon of the week and the Elite Playlist.',
    ),
  );
  assert.deepEqual(
    cardOf('compendium-named-seawall').filter((line) => /found/i.test(line)),
    [NOT_FOUND],
    'a named piece no source gives says it is not found, once',
  );
  assert.equal(byId(tree(), 'compendium-named-the_drowned_oath'), undefined, 'an Atheric stands in its own tab alone');
  assert.ok(cardOf('compendium-named-squallbreak').some((line) => line.startsWith('Sold by the Stormcallers')));
});

test("armour holds each place's four pieces, then the houses' and the named; ship, cosmetics and materials count what is kept", () => {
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
  assert.ok(cardOf('compendium-dress-deepwater').includes('Traded for fish by the Angler in Overlook.'));
  open('cosmetics');
  assert.match(byId(tree(), 'compendium-coat-bay')?.label ?? '', /found$/, 'a coat kept');
  assert.match(byId(tree(), 'compendium-dye-own_colours')?.label ?? '', /found$/, 'the start dye');
  open('materials');
  assert.match(byId(tree(), 'compendium-material-aurem')?.label ?? '', /found$/);
  assert.ok(cardOf('compendium-material-aurem').includes('Found. 120 held.'));
  assert.match(byId(tree(), 'compendium-material-resource-0')?.label ?? '', /found$/, 'once held, though none now');
  assert.match(byId(tree(), 'compendium-material-resource-1')?.label ?? '', /not found$/);
  assert.match(byId(tree(), 'compendium-material-ship-0')?.label ?? '', /found$/);
  // Unfound reads as unknown: a flat dark silhouette with no rarity's colour; found stands on its rarity's ground.
  const unfound = byId(tree(), 'compendium-material-resource-1');
  assert.equal(unfound?.fill, UNFOUND_GROUND, 'one never held stands as a silhouette');
  assert.equal(unfound?.picture, undefined, 'no ground of a rarity');
  assert.match(byId(tree(), 'compendium-material-aurem')?.picture?.key ?? '', /^compendium ground /, 'a found one');
});

test('an earned seal opens with the focus on its Wear press, so Enter wears it; without a Lore no title waits unseen', () => {
  const vale = TITLES[1];
  assert.ok(vale);
  const { ui, click, asked, frame } = compendiumOf(state({ titles: [1], triumphs: progress([1]) }));
  click(sealId(vale.id));
  assert.ok(ui.focused(TITLE_WEAR), 'its Wear press');
  frame([{ kind: 'key', key: 'Enter' }]);
  assert.deepEqual(asked, [{ kind: 101, item: 2 }], 'the wear-title ask, numbered as the rules read it');
  const kept = state({ titles: [1] });
  assert.equal(new Compendium({ kept: () => kept }, null).marked(), false);
});

test("with no room to ask (at sea), an earned seal offers no Wear press and a kept emblem's card no Click to wear", () => {
  const vale = TITLES[1];
  assert.ok(vale);
  const level = EMBLEMS.findIndex((each) => each.id === 'deckhand');
  const { tree, click, open, cardOf } = compendiumOf(
    state({ titles: [1], triumphs: progress([1]), emblems: [level] }),
    1280,
    false,
  );
  click(sealId(vale.id));
  assert.equal(byId(tree(), TITLE_WEAR), undefined, 'no Wear press');
  open('emblems');
  const card = cardOf('compendium-emblem-deckhand');
  assert.ok(!card.some((line) => /Wear|Click/.test(line)), card.join(' | '));
});

test("an emblem's card says where it comes from once: its own words win where its source says the same", () => {
  const level = EMBLEMS.findIndex((each) => each.id === 'deckhand');
  const { open, cardOf } = compendiumOf(state({ emblems: [level] }));
  open('emblems');
  const card = cardOf('compendium-emblem-deckhand');
  assert.equal(card.filter((line) => /level 10/i.test(line)).length, 1, card.join(' | '));
});

test("a module kind found once is found from the rules' record, though no longer held", () => {
  const { tree, open } = compendiumOf(state({ collected: ['module:guns:rare'] }));
  open('ship');
  assert.match(byId(tree(), 'compendium-module-guns-2')?.label ?? '', /, found$/);
  assert.match(byId(tree(), 'compendium-module-guns-3')?.label ?? '', /not found$/);
});

test('the tabs are sorted by icon, each its icon over its name at 1x, so all nine fit at 1280 and narrow', () => {
  for (const width of [1280, 760]) {
    const { tree } = compendiumOf(state({}), width);
    for (const tab of COMPENDIUM_TABS) {
      const node = byId(tree(), compendiumTabId(tab));
      assert.ok(
        node?.children?.some(
          (child) => child && child.children?.some((icon) => icon && icon.picture?.key === `compendium tab ${tab}`),
        ),
        tab,
      );
      const named = nodesOf(node ?? {}).find((each) => each.text?.words === tab.toUpperCase());
      assert.equal(named?.text?.size, 1, `${tab} at 1x`);
    }
  }
});

test('a piece with no forge picture shows its kind drawn, never its initials; the same sample piece is asked for each frame', () => {
  const asked: GearItem[] = [];
  const { tree, open, frame } = compendiumOf(state({}), 1280, true, (item) => {
    asked.push(item);
    return null;
  });
  open('weapons');
  const sword = byId(tree(), 'compendium-elite-sword');
  assert.ok(
    nodesOf(sword ?? {}).some((node) => node.picture?.key.startsWith('kind glyph 2 ')),
    'a drawn sword',
  );
  assert.ok(!wordsIn(sword ?? {}).includes('S'), 'no initials');
  const before = asked.length;
  frame();
  const swords = asked.filter((item) => item.kind === 2 && item.source === 3);
  assert.ok(before > 0 && swords.length >= 2 && swords.every((item) => item === swords[0]), 'one piece kept a look');
});

test('Recently found stands beside a mostly empty page on a wide menu, newest first, and not on a narrow one', () => {
  const gear = state({ collected: ['item:elite:sword', 'named:the_drowned_oath', 'material:aurem'], aurem: 5 });
  const wide = compendiumOf(gear);
  const recent = byId(wide.tree(), 'compendium-recent');
  assert.ok(recent, 'beside the Titles');
  const tiles = nodesOf(recent).flatMap((node) => (node.id?.startsWith('recent-') ? [node.id] : []));
  assert.deepEqual(tiles, [
    'recent-compendium-material-aurem',
    'recent-compendium-named-the_drowned_oath',
    'recent-compendium-elite-sword',
  ]);
  assert.equal(byId(compendiumOf(gear, 900).tree(), 'compendium-recent'), undefined, 'narrow');
});

test('the seals stand as shields in a grid of Lore-sized tiles, the new diamond at the top middle of its seal', () => {
  const { tree } = compendiumOf(state({ titles: [0], triumphs: progress([0]) }));
  const deep = TITLES[0];
  assert.ok(deep);
  const tile = byId(tree(), sealId(deep.id));
  assert.ok(
    nodesOf(tile ?? {}).some((node) => node.picture?.key.startsWith(`seal shield ${deep.id} true`)),
    'gold shield',
  );
  const vale = byId(tree(), sealId(TITLES[1]?.id ?? ''));
  assert.ok(
    nodesOf(vale ?? {}).some((node) => node.picture?.key.startsWith('seal shield valebreaker false')),
    'gunmetal',
  );
  assert.equal(tile?.width, vale?.width);
  const mark = nodesOf(tile ?? {}).find((node) =>
    node.children?.some((child) => child && child.picture?.key === 'lore new'),
  );
  assert.deepEqual(mark?.float?.anchor, [0.5, 0], 'top middle');
});

test("the Compendium reads the room's own gear message: its record, its titles and the one worn", async () => {
  // title_wire_tests.rs writes it with the rules' own keys: Saltwarden and Fathomless earned, Saltwarden worn, a Magic
  // Elite bow, Rare guns and the named Gullwing held.
  const bytes = await readFile(builtFile(new URL('../../../../target/protocol/gear_titles.bin', import.meta.url)));
  const message = readFromRoom(new Uint8Array(bytes));
  if (message?.kind !== 'gear') return assert.fail('a gear message');
  const { tree, open, click } = compendiumOf(message);
  const salt = TITLES.find((title) => title.id === 'saltwarden');
  assert.ok(salt);
  assert.match(byId(tree(), sealId(salt.id))?.label ?? '', /earned, worn/);
  open('weapons');
  assert.match(byId(tree(), 'compendium-elite-bow')?.label ?? '', /, found$/);
  open('atherics');
  assert.match(byId(tree(), 'compendium-named-gullwing')?.label ?? '', /, found$/);
  click(compendiumTabId('ship'));
  assert.match(byId(tree(), 'compendium-module-guns-2')?.label ?? '', /, found$/);
});

test('each tab holds its icon, name and count inside its frame, clear of its edges, wide and narrow', () => {
  for (const width of [1280, 760]) {
    const { ui } = compendiumOf(state({}), width);
    for (const tab of COMPENDIUM_TABS) {
      const frame = ui.boxOf(compendiumTabId(tab));
      const icon = ui.boxOf(`${compendiumTabId(tab)}-icon`);
      assert.ok(frame && icon, `${tab} laid at ${width}`);
      assert.ok(icon.y >= frame.y + 4, `${tab}'s icon stands clear of its top at ${width}`);
      assert.ok(icon.x >= frame.x + 4 && icon.x + icon.width <= frame.x + frame.width - 4, `${tab}'s icon inside`);
    }
  }
});

test('the Atherics stand in four sections, every one of the catalogue, each card saying where it comes from', () => {
  const gear = state({ collected: ['named:the_drowned_oath'] });
  const { tree, open, cardOf } = compendiumOf(gear);
  open('atherics');
  const said = wordsIn(tree());
  for (const heading of ['MELEE', 'RANGED', 'ARMOUR', 'SHIP']) assert.ok(said.includes(heading), heading);
  for (const named of items.items.filter((each) => each.rarity === 'atheric'))
    assert.ok(byId(tree(), `compendium-named-${named.id}`), named.id);
  assert.match(byId(tree(), 'compendium-named-the_drowned_oath')?.label ?? '', /, found$/);
  assert.match(byId(tree(), 'compendium-named-wreckhide')?.label ?? '', /not found$/);
  const words = (id: string) => cardOf(`compendium-named-${id}`).join(' | ');
  assert.match(words('wreckhide'), /Drops in the Elite Dungeons\. Shape may sell it\./);
  assert.match(words('the_ninth_wave'), /Drops in the Abyss Dungeons\./);
  assert.match(words('brass_chorus'), /outside the dungeons: patrols, the sea, missions and public events/);
  assert.match(words('krakens_roar'), /Drops in sea salvage\./);
  assert.doesNotMatch(words('krakens_roar'), /Shape/, 'Shape sells no ship module');
  assert.match(
    words('gullwing'),
    /Its own Atheric quest: the Storm-Split Stave, found as the Spire fills in the Waking/,
  );
  assert.match(
    words('driftwalkers'),
    /Drift Soles, found in the flotsam of a ship you sank, Elite or stronger, from level 20\./,
  );
  assert.match(words('the_reefwall'), /Its own Atheric quest, from the Armorsmith from level 22\./);
  assert.match(words('deepwatch'), /from the Mage from level 24\./);
  assert.match(words('saltfang'), /Its own Atheric quest\./, 'a hidden mission tells its own');
  assert.doesNotMatch(words('gullwing'), /Shape/, "a quest's Atheric Shape never sells");
  assert.match(
    words('lanternfall'),
    /Its own Atheric quest: the Cold Lantern, found in a questline's cache in Underbough's forest, from level 27\./,
  );
  for (const named of items.items.filter((each) => (each as { given?: string }).given === 'steward'))
    assert.match(words(named.id), /The Steward, in the Hard Drowned Vale, now and then\./);
  open('weapons');
  open('ship');
  assert.equal(byId(tree(), 'compendium-named-krakens_roar'), undefined, 'kept once, in the Atherics');
});

test("a found Atheric's card says its cost and a click takes one out; one never found offers no click", () => {
  const gear = state({ collected: ['named:the_last_bell', 'named:krakens_roar'] });
  const { open, click, asked, cardOf } = compendiumOf(gear);
  open('atherics');
  const bell = cardOf('compendium-named-the_last_bell');
  assert.ok(bell.includes('Taking one out costs 10,000 Aurem and 3 Weapon Essence.'), bell.join(' | '));
  assert.ok(bell.includes('Take one out'), bell.join(' | '));
  assert.ok(cardOf('compendium-named-krakens_roar').includes('Taking one out costs 6,000 Aurem and 3 Heartwood.'));
  const crown = cardOf('compendium-named-crown_of_the_drowned');
  assert.ok(crown.includes('Taking one out costs 6,000 Aurem and 3 Armour Essence.'));
  assert.ok(!crown.includes('Take one out'), 'never found: no click');
  click('compendium-named-crown_of_the_drowned');
  assert.deepEqual(asked, []);
  click('compendium-named-the_last_bell');
  assert.deepEqual(asked, [{ kind: ASKS.takeOut, named: 'the_last_bell' }]);
  const atSea = compendiumOf(gear, 1280, false);
  atSea.open('atherics');
  assert.ok(!atSea.cardOf('compendium-named-the_last_bell').includes('Take one out'), 'no room to ask, no click');
});

test('a quick second click takes no second copy out: the page waits for the room to answer the first', () => {
  let gear = state({ collected: ['named:the_last_bell'], answered: 4 });
  const { open, click, asked } = compendiumOf(() => gear);
  open('atherics');
  click('compendium-named-the_last_bell');
  click('compendium-named-the_last_bell');
  assert.equal(asked.length, 1, 'one copy while the room has not answered');
  gear = { ...gear, answered: 5 };
  click('compendium-named-the_last_bell');
  assert.equal(asked.length, 2, 'the room answered: the next click takes another');
});

test("the take-out prices a card says are the rules' own, as the protocol's tests write them", async () => {
  const written = await readFile(
    builtFile(new URL('../../../../target/protocol/take_out.json', import.meta.url)),
    'utf8',
  );
  assert.deepEqual(JSON.parse(written), { ...TAKE_OUT_PRICES });
});

test('furniture shows every piece by where it comes from: a unique one dark until found, an ordinary one lit, held', async () => {
  // furniture_wire_tests.rs writes it: three beds and a chair held, the Squall Banner found, 1,000 Aurem.
  const bytes = await readFile(builtFile(new URL('../../../../target/protocol/gear_furniture.bin', import.meta.url)));
  const gear = readFromRoom(new Uint8Array(bytes));
  if (gear?.kind !== 'gear') return assert.fail('gear');
  const { tree, open, cardOf } = compendiumOf(gear);
  open('furniture');
  const words = wordsIn(tree());
  assert.ok(words.includes("THE STORMCALLERS' RANK-UP PACKAGES"), 'each unique source its own section');
  assert.ok(words.includes("THE DUNGEONS' HIDDEN VAULTS"));
  assert.ok(words.includes('HOLLIS THORNE, THE CABINETMAKER'), 'the ordinary pieces under their seller');
  assert.ok(words.includes('1/3'), "the Stormcallers' three, one found");
  assert.match(byId(tree(), 'compendium-furniture-squall-banner')?.label ?? '', /, found$/);
  const bell = byId(tree(), 'compendium-furniture-drowned-bell');
  assert.match(bell?.label ?? '', /not found$/);
  assert.equal(bell?.fill, UNFOUND_GROUND, 'dark until found');
  assert.ok(cardOf('compendium-furniture-drowned-bell').includes(NOT_FOUND));
  assert.ok(cardOf('compendium-furniture-drowned-bell').includes('The Breaches'), 'saying where it comes from');
  assert.match(byId(tree(), 'compendium-furniture-crate')?.label ?? '', /, found$/, 'an ordinary piece, never locked');
  assert.ok(cardOf('compendium-furniture-bed').includes('Found. 3 held.'));
  assert.ok(cardOf('compendium-furniture-bed').includes('Hollis Thorne, the Cabinetmaker'));
  assert.match(byId(tree(), compendiumTabId('furniture'))?.label ?? '', /^Furniture: 46 of 75 found$/);
});

test("each piece's tile is its own model's picture, a locked one's darkened as every locked entry's is", () => {
  codeDwellings(props as unknown as PropTable);
  const { tree, open } = compendiumOf(state({ uniques: ['squall-banner'] }));
  open('furniture');
  const pictureIn = (id: string) =>
    nodesOf(byId(tree(), `compendium-furniture-${id}`)).find((node) => node.picture?.key.startsWith('furniture piece '))
      ?.picture;
  for (const id of ['squall-banner', 'drowned-bell', 'bed']) {
    const picture = pictureIn(id);
    assert.equal(picture?.key, piecePicture(id)?.key, `${id} shows its own picture`);
    assert.equal(picture?.source, piecePicture(id)?.source, `${id} the one picture`);
  }
  assert.equal(pictureIn('squall-banner')?.tint, undefined, 'a found piece in its own colours');
  assert.equal(pictureIn('bed')?.tint, undefined, 'an ordinary piece, never locked, in its own colours');
  assert.ok(pictureIn('drowned-bell')?.tint, 'a locked piece darkened');
  assert.deepEqual(
    wordsIn(byId(tree(), 'compendium-furniture-squall-banner')),
    ['◆◆◆'],
    'its rarity, no letters for it',
  );
});
