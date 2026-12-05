import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ASKS, type GearItem, type GearState } from '../network/gearMessages.ts';
import { standing } from '../network/gearForTests.ts';
import { readFile } from 'node:fs/promises';
import {
  CATCH_ZONE_DEG,
  GATHER_CHANCES,
  cardOf,
  flyoutOf,
  inventoryPageOf,
  vaultOf,
  wearIn,
  wornFor,
} from './gearCards.ts';
import words from '../../../content/gear/words.json' with { type: 'json' };

const item = (fields: Partial<GearItem>): GearItem => ({
  id: 1,
  kind: 2,
  rarity: 0,
  level: 1,
  named: null,
  name: 0,
  resource: null,
  breach: false,
  hard: false,
  xp: 0,
  xpMost: 0,
  bought: 0,
  chosen: [],
  bucket: 0,
  at: 0,
  attack: 0,
  defense: 0,
  prestige: 0,
  columns: [],
  price: 0,
  element: 0,
  source: 0,
  ...fields,
});

const state = (fields: Partial<GearState>): GearState => ({
  xp: 0n,
  level: 1,
  prestige: 0,
  defense: 0,
  aurem: 0,
  stocks: [0, 0, 0, 0, 0],
  resources: [],
  items: [],
  vestiges: [],
  drops: [],
  spent: [],
  atMage: false,
  answer: 0,
  answered: 0,
  identified: 0,
  nodes: [],
  wares: [],
  ...fields,
});

const perk = { kind: 3, traits: ['light_grip', 'weighted'], xp: 1, aurem: 0, fragments: 0, essence: 0, resource: 0 };

test('a card names the item and its kind, its main number, its chosen traits, and what it changes over the worn', () => {
  const worn = item({ id: 7, named: 'harbourwarden', rarity: 3, at: 2, attack: 248, level: 20 });
  const carried = item({ id: 8, rarity: 2, attack: 260, level: 20, columns: [perk], chosen: [1], xpMost: 9_000 });
  const card = cardOf(carried, worn);
  assert.equal(card.kind, 'Rare Sword');
  assert.deepEqual(card.big, { label: 'Attack', value: 260 });
  assert.deepEqual(
    card.rows,
    [
      ['Level', '20'],
      ['From', 'The world'],
    ],
    'its growth is the icon’s gauge, not XP',
  );
  const abyss = cardOf(item({ id: 9, rarity: 2, level: 20, source: 4 }));
  assert.deepEqual(abyss.rows.at(-1), ['From', 'An Abyss Dungeon'], 'where it was earned, which its look says');
  const faction = cardOf(item({ id: 10, rarity: 3, level: 20, named: 'veiled_cape', source: 1 }));
  assert.deepEqual(faction.rows.at(-1), ['From', 'The Veiled'], 'a faction’s piece names its faction');
  const helm = cardOf(item({ id: 11, kind: 13, rarity: 3, level: 20, named: 'stormcallers_helm', source: 1 }));
  assert.deepEqual(helm.rows.at(-1), ['From', 'The Stormcallers'], 'its faction named whole, with its article');
  const module = cardOf(item({ id: 12, kind: 25, rarity: 2, level: 20, bucket: 8, source: 4 }));
  assert.ok(!module.rows.some(([label]) => label === 'From'), 'a ship’s module keeps no look of a content');
  assert.deepEqual(
    card.traits.map((trait) => trait.name),
    ['Agile', 'Weighted'],
    "its kind's Craft, then its chosen trait",
  );
  assert.deepEqual(card.compare, { replaces: 'Harbourwarden', rows: [{ label: 'Attack', from: 248, to: 260 }] });
  assert.equal(cardOf(worn, worn).compare, null, 'no comparing a piece with itself');
});

test('a card is set beside any other piece, though it share an id, and on Inspect with neither’s nodes counted', () => {
  const worn = item({ id: 4, attack: 248, at: 2 });
  const ware = item({ id: 4, attack: 260, price: 2_000 });
  assert.equal(cardOf(ware, worn).compare?.replaces, cardOf(worn).name, "a ware's number may be a worn piece's");
  const theirs = item({ id: 9, rarity: 3, attack: 300, columns: [], at: 2 });
  const aside = cardOf(theirs, worn, true).compare;
  assert.equal(aside?.nodesAside, true, 'Inspect never knows the other player’s nodes, so it counts neither’s');
  assert.equal(cardOf(theirs, worn).compare?.nodesAside, undefined);
});

test('a card is set beside the piece worn in its own slot: a module beside the module fitted, a horse beside none', () => {
  const sword = item({ id: 1, kind: 2, at: 2, attack: 200 });
  const guns = item({ id: 2, kind: 24, at: 2 + 7, attack: 40 });
  const gear = state({ items: [sword, guns] });
  assert.equal(wornFor(gear, item({ id: 3, kind: 24, at: 1 })), guns, 'a vaulted Guns module, beside the guns fitted');
  assert.equal(wornFor(gear, item({ id: 4, kind: 25, at: 1 })), null, 'no hull fitted, nothing beside it');
  assert.equal(wornFor(gear, item({ id: 5, kind: 2, at: 1 })), sword);
  const horse = item({ id: 6, kind: 28, at: 0 });
  assert.equal(
    wornFor(state({ items: [item({ id: 7, kind: 28, at: 2 + 11 })] }), horse),
    null,
    'a horse has no numbers',
  );
});

test('a Fruit of Dagon is held to use from the inventory while anything worn can still grow, and grows all of it', () => {
  const column = { kind: 0, traits: [], xp: 1_000, aurem: 0, fragments: 0, essence: 0, resource: 0 };
  const fruitOf = (items: GearItem[]) =>
    inventoryPageOf(state({ stocks: [0, 0, 0, 0, 2], items }))
      .tabs.find((tab) => tab.id === 'consumables')
      ?.cells.find((cell) => cell.key === 'fruit');
  const growing = item({ id: 1, at: 2, columns: [column], xp: 0, xpMost: 1_000 });
  const fruit = fruitOf([growing]);
  assert.deepEqual(fruit?.press?.ask, { kind: ASKS.feed }, 'one ask, for every piece worn');
  assert.deepEqual([fruit?.press?.held, fruit?.press?.label], [true, 'Use'], 'held, its hint a plain verb');
  assert.match(fruit?.words ?? '', /every piece you wear/);
  const full = fruitOf([{ ...growing, xp: 1_000 }]);
  assert.equal(full?.press, null, 'nothing worn can grow');
  assert.match(full?.words ?? '', /Everything worn is fully grown/);
  assert.equal(fruitOf([{ ...growing, at: 0 }])?.press, null, 'a carried piece is not grown');
});

test('a slot’s flyout holds its nine places, and a carried loadout is worn in the slot it is shown under', () => {
  const brace = item({ id: 3, kind: 23, at: 0, bucket: 1 });
  const gear = state({ items: [item({ id: 1, at: 3, kind: 8 }), brace, item({ id: 4, at: 0, bucket: 0 })] });
  const ranged = flyoutOf(gear, 1);
  assert.equal(ranged.worn?.id, 1);
  assert.equal(ranged.cells.length, 9);
  assert.deepEqual(
    ranged.cells.map((each) => each?.id ?? null),
    [3, null, null, null, null, null, null, null, null],
  );
  assert.deepEqual(wearIn(brace)?.ask, { kind: ASKS.wear, item: 3, slot: 1 }, 'a double pistolet, Ranged');
  assert.equal(cardOf(brace).kind, 'Normal Double Pistolet');
  assert.equal(cardOf(item({ kind: 12 })).kind, 'Normal Sword & Shield');
});

test('the inventory: Aurem its one currency, stacks shown only while held, and Vestiges open only in a social space', () => {
  const vestige = { id: 9, rarity: 3, slot: 3, level: 20, vaulted: false, source: 0 };
  const resources = [0, 3, 0, 0, 0, 0, 0, 0, 0];
  const away = inventoryPageOf(state({ aurem: 900, stocks: [4, 0, 6, 7, 2], resources, vestiges: [vestige] }));
  assert.deepEqual(
    away.currencies.map((each) => [each.name, each.count]),
    [['Aurem', 900]],
  );
  const tab = (page: typeof away, id: string) => page.tabs.find((each) => each.id === id)?.cells ?? [];
  assert.equal(tab(away, 'consumables')[0]?.count, 2, 'the Fruit of Dagon');
  assert.deepEqual(
    tab(away, 'materials').map((each) => [each.glyph, each.count]),
    [
      ['weapon-fragments', 4],
      ['weapon-essence', 6],
      ['armor-essence', 7],
      ['resource', 3],
    ],
    'the stocks then the resources, as stacks; none of what is not held',
  );
  const none = inventoryPageOf(state({ stocks: [0, 0, 0, 0, 0] }));
  assert.deepEqual([tab(none, 'consumables'), tab(none, 'materials')], [[], []], 'nothing held, nothing shown');
  const vestiges = away.vestiges;
  assert.equal(vestiges.cells.length, 10, 'ten places');
  assert.deepEqual([vestiges.held, vestiges.most], [1, 10]);
  assert.equal(vestiges.cells[0]?.press, null, 'not identified away from a social space');
  assert.match(vestiges.cells[0]?.words ?? '', /^[A-Z][a-z]+, level 20, from the world\. /, 'where it was earned');
  const abyssVestige = inventoryPageOf(state({ vestiges: [{ ...vestige, source: 4 }] })).vestiges.cells[0];
  assert.match(abyssVestige?.words ?? '', /, from an Abyss Dungeon\./);
  assert.deepEqual(
    away.tabs.map((each) => each.id),
    ['consumables', 'materials'],
    'the Vestiges stand above the shelves, not on one',
  );
  const social = inventoryPageOf(
    state({ atMage: true, vestiges: [vestige, { ...vestige, id: 8, vaulted: true, source: 0 }] }),
  );
  assert.deepEqual(social.vestiges.cells[0]?.press?.ask, { kind: ASKS.identify, item: 9 });
  assert.equal(social.vestiges.cells[1]?.glyph, 'empty', 'a vaulted Vestige is not carried');
  assert.equal(social.vestiges.held, 1);
});

test('the vault keeps weapons, armour and Vestiges, twenty of each, a click from what is carried', () => {
  const vault = vaultOf(
    state({
      atMage: true,
      items: [
        item({ id: 5, at: 1 }),
        item({ id: 6, at: 1, kind: 14 }),
        item({ id: 7, at: 0 }),
        item({ id: 8, at: 2 }),
        // A module carried stands on the ship's tab; one already vaulted shows, to be taken out.
        item({ id: 10, at: 0, kind: 25, bucket: 8 }),
        item({ id: 11, at: 2 + 7, kind: 24, bucket: 7 }),
        item({ id: 12, at: 1, kind: 27, bucket: 10 }),
      ],
      vestiges: [{ id: 9, rarity: 3, slot: 3, level: 20, vaulted: true, source: 0 }],
    }),
  );
  assert.deepEqual(
    vault.kept.map((shelf) => [shelf.name, shelf.held, shelf.most]),
    [
      ['Weapons', 1, 20],
      ['Armour', 2, 20],
      ['Vestiges', 1, 20],
    ],
  );
  assert.deepEqual(vault.kept[0]?.cells[0]?.press?.ask, { kind: ASKS.withdraw, item: 5 });
  assert.deepEqual(vault.kept[2]?.cells[0]?.press?.ask, { kind: ASKS.withdrawVestige, item: 9 });
  // What is carried goes in with a click; what is worn is not offered.
  assert.deepEqual(
    vault.carried[0]?.cells.map((each) => each.press?.ask),
    [{ kind: ASKS.store, item: 7 }],
  );
  assert.equal(vault.carried[1]?.held, 0);
  // What is carried has no cap of its own but the Vestiges' ten: each slot's flyout caps the rest.
  assert.deepEqual(
    vault.carried.map((shelf) => shelf.most),
    [0, 0, 10],
  );
});

test("a vault over its limit (a leaver's chest Vestige kept past it) shows every Vestige and how far over it is", () => {
  const vestiges = Array.from({ length: 23 }, (_unused, id) => ({
    id: id + 1,
    rarity: 2,
    slot: 3,
    level: 6,
    vaulted: true,
    source: 0,
  }));
  const [, , shelf] = vaultOf(state({ atMage: true, vestiges })).kept;
  assert.deepEqual([shelf?.held, shelf?.most, shelf?.cells.length], [23, 20, 23]);
});

test("a rolled piece's card says its set's words for its kind", () => {
  // A Normal sword is Homespun whatever its content; its card reads that set's line for a Sword.
  const card = cardOf(item({ kind: 2, rarity: 0 }), null);
  assert.equal(card.name, 'Homespun Sword');
  assert.equal(card.words, words.sets.Homespun.Sword);
});

test("a Hard Breach piece's card shows its perks at their Forged grade, marked Forged", () => {
  const breachPerk = {
    kind: 3,
    traits: ['vein_strike', 'bloom'],
    xp: 0,
    aurem: 0,
    fragments: 0,
    essence: 0,
    resource: 0,
  };
  const piece = (hard: boolean) =>
    item({ rarity: 3, level: 20, source: 6, breach: true, hard, columns: [breachPerk], chosen: [0] });
  const [, plain] = cardOf(piece(false)).traits;
  const [, forged] = cardOf(piece(true)).traits;
  assert.equal(plain?.words, 'Blows and shots on an Exposed foe strike 15% harder.');
  assert.equal(plain?.note, undefined);
  assert.equal(forged?.words, 'Blows and shots on an Exposed foe strike 20% harder.');
  assert.equal(forged?.note, 'Forged');
  assert.equal(cardOf(piece(true)).name, 'Lattice Sword (Forged)');
});

test('plain clothes show no level, no source and no stats on their card', () => {
  const shirt = item({ id: 13, kind: 14, rarity: 0, level: 1, plain: true, source: 0 });
  const card = cardOf(shirt);
  assert.deepEqual([card.rows, card.big], [[], null]);
  assert.notDeepEqual(cardOf({ ...shirt, plain: false }).rows, [], 'beside a Normal piece of its kind, which has them');
});

test("the materials shelf holds the ship's Timber, Canvas, Iron and Heartwood after the islands' resources", () => {
  const ship = { stocks: [140, 0, 31, 3] } as unknown as GearState['ship'];
  const shelf = (gear: GearState) => inventoryPageOf(gear).tabs.find((tab) => tab.id === 'materials')?.cells ?? [];
  const cells = shelf(state({ stocks: [2, 0, 0, 0, 0], resources: [5], ship }));
  assert.deepEqual(
    cells.map((cell) => [cell.name, cell.count]),
    [
      ['Weapon Fragments', 2],
      ['Brineglass', 5],
      ['Timber', 140],
      ['Iron', 31],
      ['Heartwood', 3],
    ],
    'a stack of none is not shown',
  );
  assert.match(cells[2]?.words ?? '', /ship's guns, hull and sails.*dismantling a hull module/);
  assert.match(cells[4]?.words ?? '', /a Veteran officer's last ones/);
  assert.deepEqual(shelf(state({ stocks: [2, 0, 0, 0, 0] })).length, 1, 'no ship heard, none of its materials');
});

test('a skill’s row says its level and rank, and its bar the XP into the level over the level’s span', () => {
  const skills = inventoryPageOf(state({ standing: standing({ skillXp: [0, 11_800, 99_005, 100_000] }) })).skills;
  assert.deepEqual(
    skills.map((skill) => [skill.title, skill.toNextWords]),
    [
      ['Forestry 0 · Novice', '0 of 10 to 1'],
      ['Quarrying 34 · Apprentice', '240 of 690 to 35'],
      ['Gathering 99 · Expert', '995 of 1,990 to 100'],
      ['Fishing 100 · Master', 'The highest level'],
    ],
  );
  assert.deepEqual(
    skills.map((skill) => skill.toNext),
    [0, 240 / 690, 0.5, 1],
    'empty at none, full at the highest',
  );
  assert.deepEqual(
    inventoryPageOf(state({})).skills.map((skill) => skill.title),
    ['Forestry 0 · Novice', 'Quarrying 0 · Novice', 'Gathering 0 · Novice', 'Fishing 0 · Novice'],
    'a room that sends no skills shows each at none',
  );
});

test('a skill’s card says what it works, where, what it gives, and what its level does by the rules’ numbers', () => {
  const [forestry, quarrying, gathering, fishing] = inventoryPageOf(
    state({ standing: standing({ skillXp: [0, 11_800, 0, 100_000] }) }),
  ).skills;
  assert.deepEqual(quarrying?.about, [
    'Ore, with the pickaxe.',
    "Found in dungeons and the sea's islands.",
    'Gives Iron, Brineglass, Cairn Iron, Sunstone and Rimecrystal.',
    "An island's own resource is rarer, another island's rarest.",
  ]);
  // At 34: 34% more, the tiers 1 + 0.34 and 1 + 0.68 as likely, Aurem 0.12 + 0.08 x 0.34, and so on.
  assert.deepEqual(quarrying?.helps, [
    'Gives 34% more.',
    'Rarer finds 1.34 times as likely, the rarest 1.68 times.',
    'Each gather: Aurem 14.7%, a Vestige 3.0% and gear 1.0%.',
  ]);
  assert.deepEqual(forestry?.helps, [
    'Gives 0% more.',
    'Rarer finds 1.00 times as likely, the rarest 1.00 times.',
    'Each gather: Aurem 12.0%, a Vestige 2.0% and gear 0.5%.',
  ]);
  assert.equal(forestry?.about[2], 'Gives Timber, Heartwood Resin and Windthistle.', "the ship's material first");
  assert.equal(gathering?.about[0], 'Flora, with the sickle.');
  assert.equal(gathering?.about[2], 'Gives Canvas, Goldgrass Seed and Mistbloom.');
  assert.deepEqual(
    fishing?.about,
    ['Water, with the fishing rod.', "Found in the ocean, Explore's ponds and dungeons' water.", 'Gives Bog Pearl.'],
    'one material, so no rarer finds',
  );
  assert.deepEqual(fishing?.helps, [
    'Gives 100% more.',
    'Widens the catch zone to 8.0 degrees either side of the look.',
    'Each gather: Aurem 20.0%, a Vestige 5.0% and gear 2.0%.',
  ]);
  assert.equal(forestry?.helps.length, 3, 'only Fishing has a catch zone');
});

test("the Fishing card's catch zone is the rules' own, at level 0 and 100", async () => {
  const written = await readFile(new URL('../../../target/protocol/skill_chances.json', import.meta.url), 'utf8');
  assert.deepEqual(CATCH_ZONE_DEG, (JSON.parse(written) as { catchZone: number[] }).catchZone);
  const [, , , fishing] = inventoryPageOf(state({ standing: standing({ skillXp: [0, 0, 0, 0] }) })).skills;
  assert.equal(fishing?.helps[1], 'Widens the catch zone to 5.0 degrees either side of the look.');
});

test("a skill card's chances of Aurem, a Vestige and gear are the rules' own", async () => {
  const written = await readFile(new URL('../../../target/protocol/skill_chances.json', import.meta.url), 'utf8').catch(
    () => {
      throw new Error('skill_chances.json is not written: run `cargo test -p room --lib written_for_the_page`');
    },
  );
  const rules = JSON.parse(written) as Record<'aurem' | 'vestige' | 'item', [number, number]>;
  assert.deepEqual(
    GATHER_CHANCES.map(([, base, more]) => [base, more]),
    [rules.aurem, rules.vestige, rules.item],
  );
});
