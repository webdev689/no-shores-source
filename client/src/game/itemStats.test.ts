import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { item } from '../network/gearForTests.ts';
import { HORSE, KINDS } from '../player/gear.ts';
import { startCombatRules } from '../rules/combatRules.ts';
import { LOADOUT, givenTraits, setItemRules, sheetOf, statsOf } from './itemStats.ts';
import { cardOf, craftOf } from './gearCards.ts';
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

test('an item gives its Craft and each column’s chosen node, bought; a node tried takes its column’s place', () => {
  assert.deepEqual(givenTraits(sword(0)), ['agile', 'light_grip']);
  assert.deepEqual(givenTraits(sword(255, 0)), ['agile'], 'nothing chosen gives its Craft alone');
  assert.deepEqual(givenTraits({ ...sword(1), bought: 0 }), ['agile'], 'a choice not bought gives nothing');
  assert.deepEqual(givenTraits(sword(0), { column: 0, node: 1 }), ['agile', 'heavy_head'], 'tried, bought or not');
  const gullwing = item({ named: 'gullwing', kind: kind('bow'), rarity: 4 });
  assert.deepEqual(givenTraits(gullwing), ['storm_gull'], 'an Atheric always gives its own Craft, in its kind’s place');
  assert.deepEqual(givenTraits(item({ kind: kind('head') })), [], 'armour has no Craft');
});

test("a Craft a trim holds moves its weapon's numbers: Hammering's Grace", () => {
  const pair = item({ kind: kind('double_mace') });
  const plain = statsOf(kind('double_mace'), []);
  const hammering = statsOf(kind('double_mace'), givenTraits(pair));
  assert.ok(plain && hammering);
  assert.ok(Math.abs(hammering.grace - plain.grace * 1.3) < 1e-9, `${hammering.grace} against ${plain.grace}`);
});

test("a weapon's bars lead with its four stats, then what else it does; armour's what a body keeps", () => {
  const labels = (shown: ReturnType<typeof sheetOf>) => shown?.rows.map((row) => row.label);
  assert.deepEqual(labels(sheetOf(sword(0))), ['Damage', 'Speed', 'Reach', 'Mitigation', 'Grace', 'Mend on hit']);
  assert.deepEqual(
    labels(sheetOf(item({ kind: kind('sword') }))),
    ['Damage', 'Speed', 'Reach', 'Mitigation', 'Grace'],
    'none mended',
  );
  const bow = sheetOf(item({ kind: kind('bow') }));
  assert.deepEqual(labels(bow), ['Damage', 'Range', 'Ammo', 'Reload', 'Quick shot', 'Grace', 'Pace aiming']);
  const ammo = bow?.rows.find((row) => row.label === 'Ammo');
  assert.ok(ammo && !ammo.bar && ammo.said === '30', "its ammunition a count, as Destiny's magazine, no bar");
  const hammer = sheetOf(item({ kind: kind('warhammer') }))?.rows ?? [];
  assert.deepEqual(
    hammer.slice(0, 4).map((row) => row.said),
    ['36', '0.90 s', '2.6 m', '67%'],
    'its numbers alone: no tier is shown in the game',
  );
  assert.deepEqual(labels(sheetOf(item({ kind: kind('head') }))), [
    'Grace back',
    'Dodge mend',
    'Grace held',
    'Healing',
  ]);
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

test("an Atheric's own Craft is given only at its own rarity, as the room counts it", () => {
  const kept = item({ named: 'gullwing', kind: kind('bow'), rarity: 3 });
  assert.deepEqual(givenTraits(kept), ['full_draw'], 'a Legendary Gullwing gives no Storm Gull, but a bow’s Craft');
  assert.equal(craftOf(kept)?.name, 'Full Draw', 'and its page names that');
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

test("a weapon's sheet holds its rows alone, with no box under them saying how it is held", () => {
  for (const name of ['sword', 'sword_and_shield', 'greatsword', 'double_pistolet', 'thunderlock', 'bow']) {
    const sheet = sheetOf(item({ kind: kind(name) }));
    assert.deepEqual(Object.keys(sheet ?? {}), ['rows'], name);
  }
});

test("each weapon's stats read as the owner approved them: a shot's aimed damage, swings and reloads in seconds", () => {
  const row = (name: string, label: string) =>
    sheetOf(item({ kind: kind(name) }))?.rows.find((each) => each.label === label);
  const said = (name: string, label: string) => row(name, label)?.said;
  assert.equal(said('sword', 'Speed'), '0.75 s');
  assert.equal(said('warhammer', 'Speed'), '0.90 s');
  assert.equal(said('bow', 'Damage'), '36', 'a ranged Damage tier is its aimed shot');
  assert.equal(said('bow', 'Quick shot'), '18', 'its quick shot half of it, beneath');
  assert.equal(said('crossbow', 'Damage'), '46');
  assert.equal(said('pistolet', 'Damage'), '54');
  assert.equal(said('double_pistolet', 'Damage'), '30');
  assert.equal(said('bow', 'Reload'), '1.8 s');
  assert.equal(said('double_pistolet', 'Reload'), '1.8 s', 'its reload once both have fired');
  assert.equal(said('pistolet', 'Reload'), '1.2 s');
  assert.equal(said('thunderlock', 'Reload'), '2.4 s');
  const share = (name: string, label: string) => row(name, label)?.share ?? 0;
  assert.ok(share('pistolet', 'Reload') > share('bow', 'Reload'), 'a quicker reload, a longer bar');
  assert.ok(share('flail', 'Speed') > share('sword', 'Speed'), 'a quicker swing, a longer bar');
  const quicker = sheetOf(item({ kind: kind('flail') }), statsOf(kind('sword'), []));
  const speed = quicker?.rows.find((each) => each.label === 'Speed');
  assert.equal(speed?.change, '−0.15', 'beside a sword, its swing 0.15 s shorter');
  const slower = sheetOf(item({ kind: kind('warhammer') }), statsOf(kind('flail'), []));
  assert.equal(slower?.rows.find((each) => each.label === 'Speed')?.change, '+0.3', 'a time changes by no zero more');
});

test("no stat's row shows a tier's word, on a card or a page", () => {
  const words = ['Low', 'Balanced', 'High', 'Very High'];
  for (const name of ['warhammer', 'sword_and_shield', 'double_daggers', 'bow', 'pistolet', 'double_pistolet']) {
    const rows = sheetOf(item({ kind: kind(name) }))?.rows ?? [];
    for (const wide of [false, true]) {
      const shown = JSON.stringify(rows.map((each) => statRowNode(each, 1, wide)));
      for (const word of words) assert.ok(!shown.includes(`"${word}`), `${name}: "${word}" shown`);
    }
  }
});
