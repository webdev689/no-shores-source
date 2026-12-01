import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { item } from '../network/gearForTests.ts';
import { HORSE, KINDS } from '../player/gear.ts';
import { startCombatRules } from '../rules/combatRules.ts';
import { LOADOUT, givenTraits, setItemRules, sheetOf, statsOf } from './itemStats.ts';
import { cardOf, intrinsicOf } from './gearCards.ts';
import { INK } from './gearNodes.ts';
import { statRowNode } from './statBars.ts';
import type { StatRow } from './itemStats.ts';

const MODULE = new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
const rules = startCombatRules(
  new WebAssembly.Module(
    await readFile(MODULE).catch(() => {
      throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
    }),
  ),
);
setItemRules(rules);

const kind = (name: string) => KINDS.indexOf(name as (typeof KINDS)[number]);
const column = (kindOf: number, traits: readonly string[]) => ({
  kind: kindOf,
  traits,
  xp: 0,
  aurem: 0,
  fragments: 0,
  essence: 0,
  resource: 0,
});
/** A sword whose handling offers Light Grip and Heavy Head, the one at `chosen` bought and chosen, and an upgrade. */
const sword = (chosen: number, bought = 1 << chosen) =>
  item({
    kind: kind('sword'),
    rarity: 3,
    columns: [column(1, ['light_grip', 'heavy_head']), column(0, [])],
    bought,
    chosen: [chosen, 255],
  });

test("an item's numbers are the room's, moved by the traits it gives", () => {
  const plain = statsOf(kind('sword'), []);
  const light = statsOf(kind('sword'), ['light_grip']);
  assert.ok(plain && light);
  assert.equal(plain.loadout, LOADOUT.melee);
  assert.equal(light.hitGrace, plain.hitGrace + 3, 'Light Grip: each blow it lands mends 3 of your Grace');
  assert.equal(statsOf(kind('bow'), [])?.loadout, LOADOUT.ranged);
  assert.equal(statsOf(0, []), null, 'no kind is no item');
});

test('an item gives its intrinsic and each column’s chosen node, bought; a node tried takes its column’s place', () => {
  assert.deepEqual(givenTraits(sword(0)), ['light_grip']);
  assert.deepEqual(givenTraits(sword(255, 0)), [], 'nothing chosen gives nothing');
  assert.deepEqual(givenTraits({ ...sword(1), bought: 0 }), [], 'a choice not bought gives nothing');
  assert.deepEqual(givenTraits(sword(0), { column: 0, node: 1 }), ['heavy_head'], 'tried, bought or not');
  const gullwing = item({ named: 'gullwing', kind: kind('bow'), rarity: 4 });
  assert.deepEqual(givenTraits(gullwing), ['storm_gull'], 'an Atheric always gives its intrinsic');
});

test("a weapon's bars name what it does in a fight, a bow's with its ammunition, armour's what a body keeps", () => {
  const labels = (shown: ReturnType<typeof sheetOf>) => shown?.rows.map((row) => row.label);
  assert.deepEqual(labels(sheetOf(sword(0))), ['Damage', 'Speed', 'Reach', 'Grace', 'Mend on hit']);
  assert.deepEqual(
    labels(sheetOf(item({ kind: kind('sword') }))),
    ['Damage', 'Speed', 'Reach', 'Grace'],
    'none mended',
  );
  const bow = sheetOf(item({ kind: kind('bow') }));
  assert.deepEqual(labels(bow), ['Damage', 'Aimed', 'Fire rate', 'Grace', 'Pace aiming', 'Ammo']);
  const ammo = bow?.rows.at(-1);
  assert.ok(ammo && !ammo.bar && ammo.said === '30', "its ammunition a count, as Destiny's magazine, no bar");
  assert.ok(bow?.notes.includes('Two-handed'), JSON.stringify(bow?.notes));
  assert.ok(sheetOf(item({ kind: kind('thunderlock') }))?.notes.includes('Strikes at once'), 'a gun strikes at once');
  assert.deepEqual(labels(sheetOf(item({ kind: kind('head') }))), [
    'Grace back',
    'Dodge mend',
    'Grace held',
    'Healing',
  ]);
  assert.ok(sheetOf(item({ kind: kind('sword_and_shield') }))?.notes.includes('Blocks with its shield'));
  assert.equal(sheetOf(item({ kind: HORSE })), null, 'a horse has no stats');
  assert.equal(sheetOf(item({ kind: kind('torso'), plain: true })), null, 'nor have plain clothes');
  assert.equal(sheetOf(item({ kind: 25 })), null, "a ship's hull is the ship's, not a body's");
  for (const row of sheetOf(item({ kind: kind('warhammer') }))?.rows ?? [])
    assert.ok(row.share > 0 && row.share <= 1, `${row.label} stands within its bar: ${row.share}`);
});

test('beside another, each bar says what changes, signed', () => {
  const light = sheetOf(sword(0), statsOf(kind('sword'), []));
  const mend = light?.rows.find((row) => row.label === 'Mend on hit');
  assert.ok(mend && mend.from === 0 && mend.value === 3, 'Light Grip mends 3 where the plain sword mends none');
  assert.match(mend.change, /^\+3$/, 'it rose');
  assert.equal(light?.rows.find((row) => row.label === 'Speed')?.change, '', 'no change, no words');
  const heavy = sheetOf(sword(0), null, givenTraits(sword(0), { column: 0, node: 1 }));
  const plain = sheetOf(sword(0));
  assert.ok((heavy?.rows[0]?.value ?? 0) > (plain?.rows[0]?.value ?? 0), "Heavy Head's Damage, tried");
  const armour = sheetOf(item({ kind: kind('head') }), statsOf(kind('sword'), []));
  assert.ok(
    armour?.rows.every((row) => row.from === null),
    'a helm is never set beside a sword',
  );
});

test('without the rules, an item has no bars, and its card shows none', () => {
  setItemRules(null);
  try {
    assert.equal(sheetOf(sword(0)), null);
  } finally {
    setItemRules(rules);
  }
});

test("an Atheric's intrinsic is given only at its own rarity, as the room counts it", () => {
  const kept = item({ named: 'gullwing', kind: kind('bow'), rarity: 3 });
  assert.deepEqual(givenTraits(kept), [], 'a Legendary Gullwing gives no Storm Gull');
  assert.equal(intrinsicOf(kept), null, 'and its page names none');
  assert.deepEqual(givenTraits({ ...kept, rarity: 4 }), ['storm_gull']);
});

test('numbers laid out otherwise than the page reads them are not read: no bars, never misread', () => {
  setItemRules({ itemStats: () => new Float64Array(16) });
  try {
    assert.equal(statsOf(kind('sword'), []), null);
  } finally {
    setItemRules(rules);
  }
});

test('a pair of pistolets is a pair of shots, not of blows', () => {
  const notes = (name: string) => sheetOf(item({ kind: kind(name) }))?.notes ?? [];
  assert.ok(
    notes('double_pistolet').some((note) => /shots/.test(note)),
    JSON.stringify(notes('double_pistolet')),
  );
  assert.ok(notes('double_swords').some((note) => /blows/.test(note)));
});

test('a weapon whose finish moves the body while drawn shows it, and shows what it costs beside one that does not', () => {
  const finished = (finish: string) =>
    item({ kind: kind('sword'), columns: [column(2, [finish])], bought: 1, chosen: [0] });
  const labels = (shown: ReturnType<typeof sheetOf>) => shown?.rows.map((row) => row.label) ?? [];
  assert.ok(!labels(sheetOf(sword(0))).includes('Grace held'), 'a plain sword moves no body');
  const reckless = sheetOf(finished('reckless'), statsOf(kind('sword'), ['honed']));
  const held = reckless?.rows.find((row) => row.label === 'Grace held');
  assert.ok(held && held.change.startsWith('−'), 'Reckless takes Grace as it gives harm');
  const balanced = sheetOf(finished('balanced'))?.rows.find((row) => row.label === 'Dodge mend');
  const body = statsOf(kind('head'), []);
  assert.ok(balanced && body && balanced.value > body.dodgeMend, 'Balanced: a perfect dodge mends more');
});

test("on Inspect neither piece's nodes count: their swords stand equal, though the looking player's has Light Grip", () => {
  const mine = sword(0);
  const theirs = item({ kind: kind('sword'), rarity: 3, columns: [], at: 2 });
  const mend = (card: ReturnType<typeof cardOf>) => card.sheet?.rows.find((row) => row.label === 'Mend on hit');
  assert.equal(mend(cardOf(theirs, mine, true)), undefined, 'nodes aside, neither sword mends on a hit');
  assert.match(
    mend(cardOf(theirs, mine))?.change ?? '',
    /^−/,
    'with the player’s own nodes counted it would read worse',
  );
});

test('a bar names its change in green where it is better and red where worse, more Grace better on each', () => {
  const spanColour = (row: StatRow) => {
    const node = statRowNode(row, 1, true);
    const spans = JSON.stringify(node);
    return spans.includes(INK.gain) ? 'gain' : spans.includes(INK.loss) ? 'loss' : 'none';
  };
  const light = sheetOf(sword(0), statsOf(kind('sword'), []));
  assert.ok(light);
  const mendOf = (sheet: NonNullable<typeof light>) => sheet.rows.find((row) => row.label === 'Mend on hit');
  assert.equal(spanColour(mendOf(light) as StatRow), 'gain', 'a blow that mends Grace is better');
  const tried = sheetOf(
    sword(0),
    statsOf(kind('sword'), givenTraits(sword(0))),
    givenTraits(sword(0), { column: 0, node: 1 }),
  );
  assert.ok(tried);
  assert.equal(spanColour(mendOf(tried) as StatRow), 'loss', 'mending none in its place is worse');
  assert.equal(
    spanColour(tried.rows.find((row) => row.label === 'Damage') as StatRow),
    'gain',
    'striking harder is better',
  );
  const back = tried.rows.find((row) => row.label === 'Grace back');
  assert.ok(back, "Heavy Head's cost shows: its Grace back");
  assert.equal(spanColour(back), 'loss', 'Grace mending slower is worse');
});

test('a hand left free says nothing; a shield, a pair and both hands each say so', () => {
  const notes = (name: string) => sheetOf(item({ kind: kind(name) }))?.notes ?? [];
  assert.deepEqual(notes('sword'), []);
  assert.deepEqual(notes('sword_and_shield'), ['Blocks with its shield']);
  assert.deepEqual(notes('greatsword'), ['Two-handed']);
});
