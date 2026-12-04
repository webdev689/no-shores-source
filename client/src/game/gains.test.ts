import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARTS } from './artsCards.ts';
import { DROPPED, type GearItem, type GearShip, type GearState, gearOf } from '../network/gearMessages.ts';
import { standing } from '../network/gearForTests.ts';
import { gainsOf, lootNotices } from './gains.ts';
import { TRIUMPHS } from '../plus/titles.ts';
import * as flatbuffers from 'flatbuffers';
import { Gear } from '../../../generated/messages/ts/overlook/wire.ts';

const item = (id: number, rarity: number, place = 0): GearItem => ({
  id,
  kind: 2,
  rarity,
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
  at: place,
  attack: 0,
  defense: 0,
  prestige: 0,
  columns: [],
  price: 0,
  element: 0,
  source: 0,
});

const state = (fields: Partial<GearState>): GearState => ({
  xp: 0n,
  level: 1,
  prestige: 0,
  defense: 0,
  aurem: 100,
  stocks: [0, 0, 0, 0, 0],
  resources: [0, 0, 0],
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

test('a dismantle gains its Aurem, fragments and essence, and the piece gone is no gain', () => {
  const before = state({ items: [item(4, 3)] });
  const after = state({ aurem: 300, stocks: [3, 0, 2, 0, 0] });
  assert.deepEqual(
    gainsOf(before, after).map((each) => [each.key, each.name, each.count]),
    [
      ['aurem', 'Aurem', 200],
      ['stock-0', 'Weapon Fragments', 3],
      ['stock-2', 'Weapon Essence', 2],
    ],
  );
});

test('a new item, a Vestige and a resource are gains; a piece moved or a count spent is not', () => {
  const vestige = { id: 2, rarity: 2, slot: 0, level: 5, vaulted: false, source: 0 };
  const before = state({ items: [item(4, 1)], resources: [5, 0, 0], stocks: [4, 0, 0, 0, 1] });
  const after = state({
    aurem: 40,
    items: [item(4, 1, 1), item(9, 4)],
    vestiges: [vestige],
    resources: [5, 2, 0],
    stocks: [1, 0, 0, 0, 1],
  });
  const gains = gainsOf(before, after);
  assert.deepEqual(
    gains.map((each) => [each.key, each.count, each.rarity]),
    [
      ['resource-1', 2, null],
      ['item-9', 1, 4],
      ['vestige-2', 1, 2],
    ],
  );
  assert.equal(gains[1]?.item?.id, 9, 'the item itself, for its picture');
  assert.equal(gains[2]?.name, 'Rare Vestige');
});

test('an emblem newly kept is a gain', () => {
  const gains = gainsOf(state({ emblems: [0] }), state({ emblems: [0, 3] }));
  assert.deepEqual(
    gains.map((each) => [each.key, each.emblem]),
    [['emblem-3', 3]],
  );
});

test('an Ammo box taken gains its shots', () => {
  const before = state({ ammo: 6, ammoMost: 24, ammoShare: 0.25 });
  const boxed = state({ ammo: 12, ammoMost: 24, ammoShare: 0.5 });
  assert.deepEqual(
    gainsOf(before, boxed).map((each) => [each.key, each.name, each.count, each.glyph]),
    [['ammo', 'Ammo', 6, 'ammo-box']],
  );
});

test('Shapes gained and a cosmetic newly kept are gains, each with a picture of its own', () => {
  const gains = gainsOf(state({ shapes: 2, cosmetics: [0] }), state({ shapes: 6, cosmetics: [0, 1, 25] }));
  assert.deepEqual(
    gains.map((each) => [each.key, each.name, each.count]),
    [
      ['shapes', 'Shapes', 4],
      ['cosmetic-1', 'Harbour Blue', 1],
      ['cosmetic-25', 'Wraith Mist', 1],
    ],
  );
  assert.ok(gains.every((each) => each.icon?.startsWith('<svg')));
  assert.deepEqual(gainsOf(state({ shapes: 6 }), state({ shapes: 1 })), [], 'Shapes spent are no gain');
});

test('a chest opened shows its tier in four pips, the XP it gave and the reputation', () => {
  const chest = {
    id: 9,
    rarity: 0,
    slot: 0,
    at: [0, 0, 0] as const,
    kind: 3,
    from: [0, 0, 0] as const,
    flying: 0,
    tier: 3,
    poured: false,
  };
  const before = state({
    xp: 1_000n,
    drops: [chest],
    standing: { pledge: 2, reputation: [0, 400, 0], packages: [], artLevels: [], artXp: [], artOwned: [], skillXp: [] },
  });
  const after = state({
    xp: 4_200n,
    drops: [],
    standing: {
      pledge: 2,
      reputation: [0, 3_600, 0],
      packages: [],
      artLevels: [],
      artXp: [],
      artOwned: [],
      skillXp: [],
    },
  });
  const shown = gainsOf(before, after).map((gain) => [gain.name, gain.count, gain.pips ?? null]);
  assert.deepEqual(shown, [
    ['Heroic chest', 1, 3],
    ['XP', 3_200, null],
    ['Lamplighters reputation', 3_200, null],
  ]);
});

test('letters newly in the mail are told as sent there, counted together; those already waiting are not', () => {
  const letter = (id: number) => ({ id, from: 0, crowded: false, vestige: null, item: null });
  const before = state({ mail: [letter(1)] });
  const after = state({ mail: [letter(1), letter(5), letter(6)] });
  const sent = gainsOf(before, after).filter((gained) => gained.key === 'mail');
  assert.deepEqual(
    sent.map((gained) => gained.count),
    [2],
  );
  assert.ok(sent[0]?.icon, 'under the Postmaster’s mark');
  assert.deepEqual(gainsOf(after, state({ mail: [letter(6)] })), [], 'a letter taken is no gain');
});

test('XP, reputation and an Art’s progress are short lines; a level, a fragment and the ship’s materials are rows', () => {
  const before = state({
    xp: 1000n,
    standing: {
      pledge: 1,
      reputation: [10, 0, 0],
      packages: [0, 0, 0],
      artLevels: [1, 1, 1],
      artXp: [5, 0, 0],
      artOwned: [0, 0, 0],
      skillXp: [0, 0, 0, 0],
    },
    ship: { xp: 50n, stocks: [1, 1, 1, 1], fleet: [], dresses: [] } as unknown as GearState['ship'],
  });
  const after = state({
    xp: 1250n,
    standing: {
      pledge: 1,
      reputation: [35, 0, 0],
      packages: [0, 0, 0],
      artLevels: [1, 2, 1],
      artXp: [45, 0, 0],
      artOwned: [0, 0, 1],
      skillXp: [0, 0, 0, 0],
    },
    ship: { xp: 80n, stocks: [3, 1, 1, 1], fleet: [], dresses: [] } as unknown as GearState['ship'],
  });
  const shown = gainsOf(before, after).map((gain) => [gain.name, gain.count, gain.compact]);
  assert.deepEqual(shown, [
    ['XP', 250, true],
    ['Stormcallers reputation', 25, true],
    ['Storm XP', 40, true],
    ['Divine level 2', 1, false],
    [ARTS[2]?.core[0]?.name, 1, false],
    ['Timber', 2, false],
    ['Ship XP', 30, true],
  ]);
});

test('a life skill’s XP is a line; a level gained is a row, with its rank’s word where the rank changed', () => {
  const skilled = (skillXp: number[]) => state({ standing: standing({ skillXp }) });
  const gained = (before: number[], after: number[]) =>
    gainsOf(skilled(before), skilled(after)).map((gain) => [gain.name, gain.count, gain.compact, gain.word]);
  assert.deepEqual(
    gained([11_600, 0, 0, 0], [11_645, 0, 0, 0]),
    [['Forestry XP', 45, true, 'Forestry XP']],
    '"+45 Forestry XP", short of the next level',
  );
  assert.deepEqual(gained([12_200, 0, 0, 0], [12_260, 0, 0, 0]), [
    ['Forestry XP', 60, true, 'Forestry XP'],
    ['Forestry 35', 1, false, null],
  ]);
  // 25, 50, 75 and 100 begin Apprentice, Journeyman, Expert and Master.
  const levels = (before: number[], after: number[]) =>
    gained(before, after).flatMap(([name, , compact]) => (compact ? [] : [name]));
  assert.deepEqual(levels([6_240, 24_990, 56_200, 99_990], [6_260, 25_010, 56_260, 100_000]), [
    'Forestry 25 · Apprentice',
    'Quarrying 50 · Journeyman',
    'Gathering 75 · Expert',
    'Fishing 100 · Master',
  ]);
  assert.deepEqual(levels([24_000, 0, 0, 0], [26_100, 0, 0, 0]), ['Forestry 51 · Journeyman'], 'past a rank at once');
  assert.deepEqual(levels([0, 0, 0, 100_000], [0, 0, 0, 100_000]), [], 'nothing grown, nothing told');
});

test('a ship handed over or bought and a ship’s dress bought are gains; a ship sailed again is not', () => {
  const ship = (fields: Partial<GearShip>): GearShip => ({
    xp: 0n,
    level: 1,
    prestige: 0,
    attack: 0,
    defense: 0,
    toNext: 0,
    toNextNeeds: 0,
    stocks: [],
    hands: 10,
    handsMost: 10,
    officers: [],
    offers: [],
    trim: [],
    pledge: 0,
    fleet: [],
    sailed: 0,
    dresses: [],
    ...fields,
  });
  const sloop = { hull: 0, name: [255, 255], named: false, dress: [] };
  const brig = { ...sloop, hull: 2 };
  const handed = gainsOf(state({ ship: ship({}) }), state({ ship: ship({ fleet: [sloop] }) }));
  assert.deepEqual(
    handed.map((each) => [each.key, each.name, each.glyph]),
    [['hull-0', 'Sloop', 'hull']],
  );
  const bought = gainsOf(
    state({ ship: ship({ fleet: [sloop], dresses: [0] }) }),
    state({ ship: ship({ fleet: [sloop, brig], sailed: 2, dresses: [0, 1] }) }),
  );
  assert.deepEqual(
    bought.map((each) => [each.key, each.name]),
    [
      ['hull-2', 'Brig'],
      ['dress-1', 'Tar Black'],
    ],
  );
  assert.ok(bought[1]?.icon?.startsWith('<svg'));
  const sailed = gainsOf(
    state({ ship: ship({ fleet: [sloop, brig], sailed: 2 }) }),
    state({ ship: ship({ fleet: [sloop, brig], sailed: 0 }) }),
  );
  assert.deepEqual(sailed, [], 'sailing another kept ship gains nothing');
  assert.deepEqual(gainsOf(state({}), state({ ship: ship({ fleet: [sloop] }) })), [], 'nor the first word on the ship');
});

test('a chest opened or a container searched is named, with no count, over the Aurem it gave', () => {
  const chest = { number: 7, at: [0, 0, 0] as const, facing: 0, vault: false };
  const wardrobe = { number: 9, box: [0, 0, 1, 1] as const, foot: 0, top: 1.8, model: 41003 };
  const before = state({ aurem: 100, chests: [chest], searchables: [wardrobe] });
  const opened = gainsOf(before, state({ aurem: 130, chests: [], searchables: [wardrobe], opened: 7 }));
  assert.deepEqual(
    opened.map((each) => [each.name, each.bare ?? false]),
    [
      ['Chest', true],
      ['Aurem', false],
    ],
  );
  assert.ok(opened[0]?.icon?.startsWith('<svg'), 'its mark beside it');
  const searched = gainsOf(before, state({ aurem: 108, chests: [chest], searchables: [], opened: 9 }));
  assert.equal(searched[0]?.name, 'Searched the wardrobe');
  const moved = gainsOf(before, state({ aurem: 100, chests: [{ ...chest, number: 8 }], searchables: [wardrobe] }));
  assert.deepEqual(moved, [], 'a chest that moved on gave nothing');
  const vaulted = state({ aurem: 100, chests: [{ ...chest, vault: true }], searchables: [] });
  const vault = gainsOf(vaulted, state({ aurem: 250, chests: [], searchables: [], opened: 7 }));
  assert.equal(vault[0]?.name, 'Vault chest', "a dungeon's vault's chest named as the finer one");
  const hid = state({ aurem: 100, chests: [{ ...chest, vault: true, hidden: true }], searchables: [] });
  const hidden = gainsOf(hid, state({ aurem: 400, chests: [], searchables: [], opened: 7 }));
  assert.equal(hidden[0]?.name, 'Hidden vault', "the hidden vault's chest named as the best");
});

test('a chest that moved on while a kill paid Aurem is no gain: only the room naming it opened makes one', () => {
  const chest = { number: 7, at: [0, 0, 0] as const, facing: 0, vault: false };
  const before = state({ aurem: 100, chests: [chest], searchables: [] });
  const moved = state({ aurem: 110, chests: [{ ...chest, number: 8 }], searchables: [] });
  assert.deepEqual(
    gainsOf(before, moved).map((each) => each.name),
    ['Aurem'],
    "the kill's Aurem, no chest",
  );
});

test('only the finest pieces and Vestiges found are noticed at the foot too, each with the key to the inventory', () => {
  const found = (rarity: number, compact = false, key = `item-${rarity}`) =>
    ({
      key,
      name: `Piece ${rarity}`,
      count: 1,
      rarity,
      glyph: 'item',
      tint: 0,
      item: null,
      emblem: null,
      icon: null,
      compact,
      word: null,
    }) as const;
  const notices = lootNotices([found(1), found(2), found(3), found(4), found(4, true)]);
  assert.deepEqual(
    notices.map((notice) => notice.title),
    ['Piece 3', 'Piece 4'],
  );
  // A Legendary dye or barding bought, or a ship's dress, is no find: it stands in the feed alone.
  const bought = lootNotices([
    { ...found(3, false, 'cosmetic-25'), name: 'Dye' },
    { ...found(4, false, 'dress-1'), name: 'Dress' },
    { ...found(3, false, 'vestige-3'), name: 'Vestige' },
  ]);
  assert.deepEqual(
    bought.map((notice) => notice.title),
    ['Vestige'],
    'the Vestige alone',
  );
  assert.equal(notices[0]?.key, 'inventory');
  assert.ok(notices[0]?.icon?.svg.includes('<svg'), "the rarity's crystal for a piece with no glyph");
});

test('an item found as itself is told as it is taken off the ground, never as it drops', () => {
  const lying = {
    ...{ id: 7, rarity: 0, slot: 0, at: [0, 0, 0] as const, kind: DROPPED.item, from: [0, 0, 0] as const },
    ...{ flying: 0, tier: 0, poured: false, item: item(0, 0) },
  };
  const dropped = state({ drops: [lying] });
  assert.deepEqual(gainsOf(state({}), dropped), [], 'lying, it is no gain');
  const taken = gainsOf(dropped, state({ items: [item(12, 0)] }));
  assert.deepEqual(
    taken.map((each) => [each.key, each.rarity]),
    [['item-12', 0]],
    'taken, it comes in as every new item does',
  );
});

test('a bounty taken and a quest acquired are gains, named and under their pictures, with no count', () => {
  const bounty = (place: number, held: boolean, faction = 0) => ({
    words: 'Defeat 12 foes',
    target: 12,
    count: 0,
    held,
    paid: false,
    pool: 0,
    name: `Bounty ${place}`,
    tier: 1,
    place,
    faction,
    tale: '',
  });
  const road = (offered: number) => ({ quest: 1, task: 0, counts: [0], done: [0], choices: [], at: null, offered });
  const before = state({ day: 4, bounties: [bounty(0, false), bounty(1, true), bounty(6, false, 2)], quest: road(3) });
  const after = state({ day: 4, bounties: [bounty(0, true), bounty(1, true), bounty(6, true, 2)], quest: road(0) });
  const gains = gainsOf(before, after);
  assert.deepEqual(
    gains.map((each) => [each.key, each.count, each.bare, each.bounty ?? each.banner]),
    [
      ['quest-house', 1, true, 'story-crown'],
      ['bounty-0', 1, true, 0],
      ['bounty-6', 1, true, 2],
    ],
    'the quest under its banner; each bounty newly held under its poster, the one held before not again',
  );
  assert.equal(gains[1]?.name, 'Bounty 0');
  const newDay = gainsOf(
    state({ day: 3, bounties: [bounty(0, false)] }),
    state({ day: 4, bounties: [bounty(0, true)] }),
  );
  assert.deepEqual(newDay, [], "a new day's board is no bounty taken");
  const boardHeard = gainsOf(state({ day: 4 }), state({ day: 4, bounties: [bounty(0, true)] }));
  assert.deepEqual(boardHeard, [], 'nor the first word with a board');
  const stillOffered = gainsOf(state({ quest: road(3) }), state({ quest: { ...road(3), task: 1 } }));
  assert.deepEqual(stillOffered, [], 'a quest still waiting on its keeper is not acquired');
});

test('a word with an empty board, then the board, takes no bounty; an Atheric bounty held is one, under the lamp', () => {
  const held = {
    words: 'Defeat 12 foes',
    ...{ target: 12, count: 0, held: true, paid: false, pool: 0, name: 'Bounty 0', tier: 1, place: 0, faction: 0 },
    tale: '',
  };
  assert.deepEqual(gainsOf(state({ day: 4, bounties: [] }), state({ day: 4, bounties: [held] })), []);
  const lantern = { id: 'lanternfall', step: 0, count: 0, finished: false };
  const found = gainsOf(state({ athericBounties: [] }), state({ athericBounties: [lantern] }));
  assert.deepEqual(
    found.map((each) => [each.key, each.name, each.rarity, each.bare]),
    [
      ['atheric-lanternfall', 'Lanternfall', 4, true],
      ['atheric-find-lanternfall', 'Cold Lantern', 4, true],
    ],
  );
  assert.ok(found[0]?.icon?.includes('<svg'), "the passages' lamp");
  const counted = gainsOf(
    state({ athericBounties: [lantern] }),
    state({ athericBounties: [{ ...lantern, count: 3 }] }),
  );
  assert.deepEqual(counted, [], 'a step counted is no bounty taken');
});

test('an Atheric quest’s find and each piece it gathers are told by name with their words at the foot of the screen', () => {
  const stave = { id: 'gullwing', step: 0, count: 0, finished: false };
  const found = gainsOf(state({ athericBounties: [] }), state({ athericBounties: [stave] }));
  assert.deepEqual(
    found.map((each) => each.key),
    ['atheric-gullwing', 'atheric-find-gullwing'],
  );
  assert.deepEqual(
    lootNotices(found).map((notice) => [notice.title, notice.line]),
    [['Storm-Split Stave', 'Bowwood split by lightning. It hums when the weather turns.']],
  );
  const reef = { id: 'the_reefwall', step: 0, count: 0, finished: false, pieces: [] };
  const iron = gainsOf(
    state({ athericBounties: [reef] }),
    state({ athericBounties: [{ ...reef, count: 1, pieces: ['reef_iron'] }] }),
  );
  assert.deepEqual(
    lootNotices(iron).map((notice) => notice.title),
    ['Reef Iron'],
  );
});

test('a triumph done and a title earned are each told once, under their seal, and nothing done before is', () => {
  const first = TRIUMPHS.findIndex((each) => each.title === 1);
  // The Vale's triumphs all done but the first, which is then done and earns its title.
  const counts = (done: number) =>
    TRIUMPHS.map((each, place) => (place === first ? done : each.title === 1 ? each.triumph.target : 0));
  const before = state({ triumphs: counts(0), titles: [] });
  const after = state({ triumphs: counts(TRIUMPHS[first]?.triumph.target ?? 1), titles: [1] });
  const told = gainsOf(before, after).map((each) => [each.key, each.name, each.seal]);
  assert.deepEqual(told, [
    [`triumph-${first}`, `Triumph: ${TRIUMPHS[first]?.triumph.name}`, 1],
    ['title-1', 'Title earned: Valebreaker', 1],
  ]);
  assert.deepEqual(gainsOf(after, after), [], 'nothing new');
  assert.deepEqual(gainsOf(state({}), after), [], 'a first word with none before tells nothing');
});

/** A gear word as the room sends it, holding only the triumphs' progress and the titles earned. */
function wireGear(triumphs: readonly number[], titles: readonly number[]): GearState {
  const builder = new flatbuffers.Builder(64);
  const counts = Gear.createTriumphsVector(builder, [...triumphs]);
  const earned = Gear.createTitlesVector(builder, [...titles]);
  Gear.startGear(builder);
  Gear.addTriumphs(builder, counts);
  Gear.addTitles(builder, earned);
  builder.finish(Gear.endGear(builder));
  return gearOf(Gear.getRootAsGear(new flatbuffers.ByteBuffer(builder.asUint8Array())));
}

test("a claimed character's record landing after a starting one's blank record tells nothing, a step of play does", () => {
  const blank = wireGear(
    TRIUMPHS.map(() => 0),
    [],
  );
  const whole = TRIUMPHS.map(({ title, triumph }) => (title === 0 ? triumph.target : 0));
  const landed = wireGear(whole, [0]);
  assert.deepEqual(gainsOf(blank, landed), [], 'a record that lands whole is no gain');
  const first = TRIUMPHS.findIndex((each) => each.title === 2);
  const step = wireGear(
    TRIUMPHS.map((each, place) => (place === first ? each.triumph.target : 0)),
    [],
  );
  assert.deepEqual(
    gainsOf(blank, step).map((each) => each.key),
    [`triumph-${first}`],
    "a new character's first triumph is told",
  );
  // An Elite playlist run at Elite moves three counts at once and finishes one: told.
  const run = ['below-the-waterline', 'many-doors', 'regular-hand'];
  const played = wireGear(
    TRIUMPHS.map(({ triumph }) => (run.includes(triumph.id) ? 1 : 0)),
    [],
  );
  assert.deepEqual(
    gainsOf(blank, played).map((each) => each.key),
    [`triumph-${TRIUMPHS.findIndex((each) => each.triumph.id === 'below-the-waterline')}`],
    'a first run moving several counts tells the one it finished',
  );
});
