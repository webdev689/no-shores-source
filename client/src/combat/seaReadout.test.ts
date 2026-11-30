// The sea fight's readout is the on-foot display's own build: the ship's plate the vitals' thin bars, its abilities
// the Arts' bar, the card the target plate, so the sea reads as the same display.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COMPANY_TOP, VITAL_SIZES } from '../plus/barFrame.ts';
import { UNDER_COMPASS } from '../plus/compass.ts';
import type { SeaFightModel, SeaWarning, ShipAbility } from '../plus/seaFight.ts';
import { FILLS, TONES } from '../plus/tones.ts';
import { drawLaid } from '../ui/drawLaid.ts';
import type { Node } from '../ui/node.ts';
import { allOf, coloursDrawn, fakeRenderer, laidOf, wordsIn, written } from './nodes.test.ts';
import { withMotionReduced } from './page.test.ts';
import { fuseSpan, SeaFightReadout } from './seaReadout.ts';

/** One of the ship's abilities, ready unless `more` says otherwise. */
const ability = (id: string, icon: ShipAbility['icon'], name: string, more: Partial<ShipAbility> = {}) =>
  ({
    id,
    icon,
    name,
    key: 'C',
    state: 'ready',
    unable: false,
    charge: 1,
    left: 0,
    running: 0,
    laid: false,
    said: 'ready',
    ...more,
  }) as const satisfies ShipAbility;
const MODEL: SeaFightModel = {
  ship: {
    name: 'Your Sloop',
    hull: 0.2,
    sail: 0.5,
    crew: 1,
    fire: false,
    helm: 'Sail 100%',
    // Braced, its guns holding fire, and its burst recharging.
    abilities: [
      ability('port', 'port', 'Port broadside', { unable: true }),
      ability('starboard', 'starboard', 'Starboard broadside', { unable: true }),
      ability('burst', 'burst', 'Burst', { state: 'charging', charge: 0.25, left: 9 }),
      ability('brace', 'brace', 'Brace', { state: 'active', running: 1 }),
      ability('load', 'round', 'Round shot'),
    ],
  },
  card: {
    name: 'Tithe Brig',
    sub: 'Brig - 140 m',
    hull: 0.55,
    sail: 1,
    state: 'afloat',
    hostile: true,
    boardKey: null,
    faction: 1,
    band: 'orange',
  },
  tally: null,
  warn: null,
};
const readoutOf = (model: SeaFightModel | null, now = 0) => {
  const readout = new SeaFightReadout();
  readout.update(model, now);
  return readout;
};
/** The tiles a tree draws (a bar's frame is one), by their keys. */
function tilesDrawn(root: Node): string[] {
  const renderer = fakeRenderer();
  const keys: string[] = [];
  const tiles = renderer.tileTexels;
  renderer.tileTexels = (key, ...rest) => (keys.push(key), tiles(key, ...rest));
  drawLaid(renderer, laidOf(root), 1, {
    clock: 0,
    field: () => null,
    focused: () => false,
    state: () => 'rest',
    fieldScroll: new Map(),
  });
  return keys;
}
const labelled = (root: Node | null, start: string) =>
  allOf(root).find((node) => node.label?.startsWith(start)) ?? null;

test('nothing shows with no fight', () => {
  assert.equal(readoutOf(null).node(), null);
});

test("the ship's plate is the vitals' thin bars, Hull over Sails over Crew, each saying its percent, and the helm's step", () => {
  const readout = readoutOf(MODEL);
  const plate = labelled(readout.node(), 'Your ship');
  assert.deepEqual(
    (plate?.children ?? []).flatMap((child) => (child && child.label ? [[child.label, child.height]] : [])),
    [
      ['Hull: 20%', VITAL_SIZES.base.health],
      ['Sails: 50%', VITAL_SIZES.base.stamina],
      ['Crew: 100%', VITAL_SIZES.base.stamina],
    ],
  );
  assert.equal(labelled(plate, 'Helm')?.text?.words, 'Sail 100%', 'the helm in words under them');
  assert.deepEqual(plate?.float && [plate.float.x, plate.float.y], [28, 14], "at the vitals' corner");
  readout.lay({ length: 333, wide: true, zoom: 1 });
  const wide = labelled(readout.node(), 'Hull');
  assert.deepEqual([wide?.width, wide?.height], [333, VITAL_SIZES.wide.health], 'laid as the vitals are');
});

test("the plate keeps only its bars, the helm's step and the fire's chip: the burst, the brace and the guns stand on the ship's bar", () => {
  const plate = (model: SeaFightModel) => labelled(readoutOf(model).node(), 'Your ship');
  assert.deepEqual(wordsIn(plate(MODEL)), ['Sail 100%'], 'braced and recharging, yet only its step in words');
  assert.ok(MODEL.ship);
  assert.deepEqual(wordsIn(plate({ ...MODEL, ship: { ...MODEL.ship, fire: true } })), ['Sail 100%', 'On fire']);
  const shown = allOf(plate(MODEL));
  assert.equal(
    shown.some((node) => /Boost|Braced|Bow|Stern|broadside/.test(`${node.label ?? ''} ${node.text?.words ?? ''}`)),
    false,
    'no boost ring, brace chip or battery rose',
  );
});

test("on fire, the plate's foot stays over the company's nameplates at the base step and the wide one", () => {
  assert.ok(MODEL.ship);
  const readout = readoutOf({ ...MODEL, ship: { ...MODEL.ship, fire: true } });
  for (const [width, height, wide] of [
    [1280, 720, false],
    [1920, 1080, true],
  ] as const) {
    readout.lay({ length: 333, wide, zoom: 1 });
    const plate = laidOf(readout.node() as Node, width, height).find((each) => each.node.label === 'Your ship');
    assert.ok(plate, `${width} by ${height}: the plate`);
    assert.ok(
      plate.box.y + plate.box.height < COMPANY_TOP,
      `${width} by ${height}: ends at ${plate.box.y + plate.box.height}`,
    );
  }
});

test('a step the helm has no words for lays no line on the plate', () => {
  assert.ok(MODEL.ship);
  const plate = labelled(readoutOf({ ...MODEL, ship: { ...MODEL.ship, helm: '' } }).node(), 'Your ship');
  assert.equal(labelled(plate, 'Helm'), null);
});

test("the helm's step is said to a screen reader as it changes, not as a fight first shows it", () => {
  const said: string[] = [];
  const page = globalThis as { document?: unknown };
  const was = page.document;
  page.document = { ariaNotify: (words: string) => said.push(words) };
  try {
    assert.ok(MODEL.ship);
    const helmAt = (helm: string): SeaFightModel => ({
      ...MODEL,
      ship: { ...(MODEL.ship as NonNullable<SeaFightModel['ship']>), helm },
    });
    const readout = readoutOf(helmAt('Sail 100%'), 0);
    readout.update(helmAt('Sail 100%'), 0.1);
    assert.deepEqual(said, [], 'nothing said as the fight shows it');
    readout.update(helmAt('Sail 50%'), 0.2);
    readout.update(helmAt('Sail 50%'), 0.3);
    assert.deepEqual(said, ['Helm: Sail 50%'], 'once, as it changes');
    readout.update(null, 0.4);
    readout.update(helmAt('Stop'), 0.5);
    assert.deepEqual(said, ['Helm: Sail 50%'], 'a new fight shown without a word');
  } finally {
    page.document = was;
  }
});

test("the ship's bar stands at the Arts' corner at the bottom left, at each step and doubled, its abilities in order", () => {
  const readout = readoutOf(MODEL);
  const bar = () => labelled(readout.node(), 'Your Ship');
  const placed = (node: Node | null) => node?.float && [node.float.at, node.float.anchor, node.float.x, node.float.y];
  assert.deepEqual(placed(bar()), [[0, 1], [0, 1], 28, -22], '28 in and 22 up, as the Arts and weapons');
  assert.deepEqual(
    (bar()?.children ?? []).map((slot) => slot && slot.label?.split(' (')[0]),
    ['Port broadside', 'Starboard broadside', 'Burst', 'Brace', 'Round shot'],
  );
  const ringSide = () => (bar()?.children?.[0] as Node | undefined)?.children?.[0];
  assert.equal((ringSide() as Node | undefined)?.width, 44);
  assert.equal(readout.reach?.right, 28 + 5 * 44 + 4 * 8);
  readout.lay({ length: 333, wide: true, zoom: 1 });
  assert.equal((ringSide() as Node | undefined)?.width, 66, 'the larger step');
  assert.equal(bar()?.gap, 12);
  readout.lay({ length: 333, wide: false, zoom: 2 });
  assert.deepEqual(placed(bar()), [[0, 1], [0, 1], 56, -44], 'doubled past 1440p');
  assert.equal((ringSide() as Node | undefined)?.width, 88);
  assert.equal(readout.reach?.right, 56 + (5 * 44 + 4 * 8) * 2);
  readout.update(null, 1);
  assert.equal(readout.node(), null, 'gone with the readout');
  assert.equal(readout.reach, null);
});

test("the hull's frame flashes blood low as health's does, on for the first half of each 0.9 s", () => {
  const hull = (readout: SeaFightReadout) => tilesDrawn(labelled(readout.node(), 'Hull') ?? {});
  const readout = readoutOf(MODEL, 0);
  assert.ok(hull(readout).includes('bar frame ship hull 12'), 'low: its warning frame');
  readout.update(MODEL, 0.6);
  assert.ok(!hull(readout).includes('bar frame ship hull 12'), 'blinked off');
  readout.update({ ...MODEL, ship: { ...MODEL.ship!, hull: 0.8 } }, 0.7);
  assert.ok(!hull(readout).includes('bar frame ship hull 12'), 'whole enough: none');
  withMotionReduced(true, () => {
    const still = readoutOf(MODEL, 0);
    still.update(MODEL, 0.6);
    assert.ok(hull(still).includes('bar frame ship hull 12'), 'held with reduced motion');
  });
});

test("the card is the target plate under the compass: the faction's emblem framed, its name, one bar in its rank's colour, small words", () => {
  const root = readoutOf(MODEL).node();
  const card = labelled(root, 'Tithe Brig');
  assert.ok(card, 'the card');
  const emblem = allOf(card).find((node) => node.picture?.key === 'emblem 1');
  assert.ok(emblem, "the Grey Tithe's emblem");
  assert.deepEqual(
    wordsIn(card),
    ['Tit', 'he Brig', 'BRIG - 140 M', 'HOSTILE'],
    'the name its first letters and the rest',
  );
  assert.equal(allOf(card).filter((node) => node.role === 'track').length, 1, 'one bar, the hull, as a foe has');
  assert.ok(coloursDrawn(card).has(written(FILLS.orange)), "a Major's orange");
  assert.deepEqual([card.width, card.maxWidth], ['76%', 340], 'as wide as the target plate');
});

test('long class and state words leave the name its first letters, cut short after them', () => {
  const struck = {
    ...MODEL.card!,
    name: 'Tithe Sloop',
    sub: 'Frigate - 1,254 m',
    state: 'struck' as const,
    boardKey: 'E',
  };
  const root = readoutOf({ ...MODEL, ship: null, card: struck }).node();
  assert.ok(root);
  const shown = laidOf(root)
    .filter((each) => each.node.text && each.box.y < 80)
    .map((each) => each.lines.map((line) => line.map((span) => span.words).join('')).join(''));
  assert.match(shown.join(''), /^Tit.*\.\.\./, `the name kept as "Tit..." (${JSON.stringify(shown)})`);
});

test("an ally's card shows no emblem, its name in the players' colour and its bar in their blue", () => {
  const card = labelled(
    readoutOf({ ...MODEL, card: { ...MODEL.card!, name: 'Tithe Schooner', hostile: false, band: 'ally' } }).node(),
    'Tithe Schooner',
  );
  assert.equal(
    allOf(card).some((node) => node.picture?.key.startsWith('emblem')),
    false,
  );
  const named = allOf(card).filter((node) => node.text?.words === 'Tit' || node.text?.words === 'he Schooner');
  assert.deepEqual(
    named.map((node) => node.text?.colour),
    [TONES.ally, TONES.ally],
  );
  assert.ok(card && coloursDrawn(card).has(written(FILLS.ally)));
});

/** A battery run out at the player: the Tithe Brig's port side, chain shot, on its starboard beam. */
const WARN: SeaWarning = {
  id: '1 port',
  name: 'Tithe Brig',
  range: 140.4,
  bearing: 'on your starboard beam',
  load: 'chain',
  tell: 1.3,
  ranFor: 0,
  braceKey: 'C',
  braced: false,
};
const warnedOf = (more: Partial<SeaWarning> = {}) => ({ ...MODEL, warn: { ...WARN, ...more } });
const WARN_LABEL = 'Broadside from the Tithe Brig';

test('the broadside warning stands under the target card at the top, never over the sight; the ships’ plates under both', () => {
  assert.equal(readoutOf({ ...MODEL, card: null }).under, UNDER_COMPASS, 'under the compass with nothing shown');
  const carded = readoutOf(MODEL).under;
  assert.equal(carded, UNDER_COMPASS + 37 + 8, 'under the card');
  for (const braced of [false, true]) {
    const warned = readoutOf(warnedOf({ braced }));
    const root = warned.node();
    const warn = labelled(root, WARN_LABEL);
    assert.deepEqual(warn?.float?.at, [0.5, 0], 'set from the top, not the middle where the sight is');
    assert.equal(warn?.float?.y, carded, 'just under the card');
    const box = root && laidOf(root).find((laid) => laid.node === warn)?.box;
    assert.ok(box, 'laid');
    assert.equal(warned.under, box.y + box.height + 8, `the plates just under it, braced ${braced}`);
    assert.ok(box.y + box.height < 720 / 2 - 40, 'well over the sight');
  }
});

test('the warning is no panel and few words: BROADSIDE large between two signs, then the brace large by its key', () => {
  const warn = labelled(readoutOf(warnedOf()).node(), WARN_LABEL);
  assert.equal(warn?.draw, undefined, 'nothing drawn behind it');
  assert.equal(warn?.fill, undefined);
  assert.deepEqual(wordsIn(warn), ['BROADSIDE', 'C', 'BRACE']);
  const sizeOf = (said: string) => allOf(warn).find((node) => node.text?.words === said)?.text?.size;
  assert.deepEqual([sizeOf('BROADSIDE'), sizeOf('C'), sizeOf('BRACE')], [3, 2, 2]);
  assert.equal(allOf(warn).filter((node) => node.picture?.key === 'broadside sign').length, 2);
  assert.ok(
    allOf(warn).every((node) => !node.text || node.text.words === 'C' || node.text.edge === 'halo'),
    'every word but the keycap’s outlined, read over the sea',
  );
});

test('braced, the warning says so in brass with no key to press', () => {
  const braced = labelled(readoutOf(warnedOf({ braced: true })).node(), WARN_LABEL);
  assert.deepEqual(wordsIn(braced), ['BROADSIDE', 'BRACED']);
  const brace = allOf(braced).find((node) => node.text?.words === 'BRACED');
  assert.equal(brace?.text?.colour, TONES.brassHi);
});

test('the fuse burns in from both ends over the battery’s tell, then flashes with the title as it may fire', () => {
  assert.deepEqual(
    [fuseSpan(100, 1, false), fuseSpan(100, 0.5, true), fuseSpan(100, 0, false), fuseSpan(100, 0, true)],
    [100, 50, 0, 100],
  );
  const fuseLitAt = (now: number, reduced = false) =>
    withMotionReduced(reduced, () => {
      const readout = readoutOf(warnedOf({ ranFor: now }), now);
      const fuse = allOf(labelled(readout.node(), WARN_LABEL)).find((node) => node.height === 4 && node.draw);
      assert.ok(fuse, 'a fuse under the title');
      return coloursDrawn({ ...fuse, width: 100 }).has(written('#ff7a5c'));
    });
  assert.equal(fuseLitAt(0.1), true, 'burning at first');
  assert.equal(fuseLitAt(1.5), false, 'burnt through, dark between flashes');
  assert.equal(fuseLitAt(1.65), true, 'lit on the flash');
  assert.equal(fuseLitAt(1.65, true), false, 'never flashing with reduced motion');
});

test('the title pulses in steps, faster once the tell has burnt, and stands still with reduced motion', () => {
  const colourAt = (now: number, reduced = false) =>
    withMotionReduced(reduced, () => {
      const readout = readoutOf(warnedOf({ ranFor: now }), now);
      return allOf(readout.node()).find((node) => node.text?.words === 'BROADSIDE')?.text?.colour;
    });
  assert.equal(colourAt(0.1), '#ff5a45');
  assert.equal(colourAt(0.3), '#ffc2b8');
  assert.equal(colourAt(1.5), '#ff5a45', 'a quarter second a step once it may fire');
  assert.equal(colourAt(1.65), '#ffc2b8');
  assert.equal(colourAt(0.3, true), '#ff5a45');
});

test('each battery’s warning is said to a screen reader once as it comes, its tell timed from when it ran out', () => {
  const said: string[] = [];
  const page = globalThis as { document?: unknown };
  const was = page.document;
  page.document = { ariaNotify: (words: string) => said.push(words) };
  const line = 'Broadside from the Tithe Brig - 140 m on your starboard beam. Chain shot - tears your sails. C: brace.';
  try {
    const readout = readoutOf(MODEL, 0);
    readout.update(warnedOf(), 0.1);
    readout.update(warnedOf({ braced: true }), 0.2);
    assert.deepEqual(said, [line], 'once while it stands, braced or not');
    readout.update(MODEL, 0.3);
    readout.update(warnedOf(), 0.4);
    assert.deepEqual(said, [line, line], 'and again once it comes back');
    readout.update(warnedOf({ id: '2 starboard', name: 'Tithe Sloop', ranFor: 2.15 }), 2);
    assert.equal(said.length, 3, 'another battery said as it comes');
    const title = allOf(readout.node()).find((node) => node.text?.words === 'BROADSIDE');
    assert.equal(title?.text?.colour, '#ffc2b8', 'run out 2.15 s before it was warned of: flashing as due at once');
  } finally {
    page.document = was;
  }
});

test("the tally says the last volley under the view's middle, a miss dimmed", () => {
  const tallied = (hits: number) =>
    allOf(readoutOf({ ...MODEL, tally: { balls: 6, hits, holed: 0, rig: 0 } }).node()).find((node) =>
      String(node.text?.words ?? '').endsWith('STRUCK'),
    );
  assert.equal(tallied(4)?.text?.words, '4 OF 6 BALLS STRUCK');
  assert.deepEqual([tallied(4)?.text?.colour, tallied(0)?.text?.colour], [TONES.brassHi, '#b3a684']);
  assert.deepEqual(tallied(4)?.float?.at, [0.5, 0.5]);
});

test('past 1440p the warning doubles with the plate and the bar', () => {
  const readout = new SeaFightReadout();
  readout.lay({ length: 320, wide: false, zoom: 2 });
  readout.update(warnedOf(), 0);
  const warn = labelled(readout.node(), WARN_LABEL);
  const sizeOf = (said: string) => allOf(warn).find((node) => node.text?.words === said)?.text?.size;
  assert.deepEqual([sizeOf('BROADSIDE'), sizeOf('BRACE')], [6, 4]);
  const root = readout.node();
  const box = root && laidOf(root, 2560, 1440).find((laid) => laid.node === labelled(root, WARN_LABEL))?.box;
  assert.ok(box);
  assert.equal(readout.under, box.y + box.height + 8, 'the plates still just under it');
});
