import assert from 'node:assert/strict';
import { test } from 'node:test';
import { packFires } from '../cinema/flames.ts';
import { PART, PART_KINDS } from '../cinema/flamesShader.ts';
import type { Fire } from '../cinema/flameParts.ts';
import { plumePuffs, SIGN_READS_M } from '../cinema/plumes.ts';
import { drawChart } from './chartPicture.ts';
import { HOARD, isleUses } from './isleLaw.ts';
import type { IsleHeld } from './isles.ts';
import { isleMarksOf } from './mapMarks.ts';
import { isleInks } from '../heldmap/mapLetters.ts';
import { ASKS, type GearAsk, type GearState } from '../network/gearMessages.ts';
import type { SeenIsle } from '../network/seaHarbour.ts';
import { clothVertices, flagGrowth, flagsOf, grown, windDeg } from './isleFlags.ts';
import { beaconsOf } from '../islands/isleBeacons.ts';
import { LEAST_PX } from '../sky/glowPoints.ts';
import { MODULE_NAMES } from '../islands/isleModules.ts';
import type { IsleShown } from '../islands/islePlan.ts';
import { flagGrid } from '../ships/flag.ts';
import { SAIL_COLUMNS, SAIL_ROWS } from '../ships/sails.ts';

const pole = MODULE_NAMES.indexOf('common.sign.flagpole');

test('a flag flies from the top of every flagpole an island places, at its world place, turned as the pole is', () => {
  const isle = {
    id: 1,
    at: [10_000, 20_000],
    plan: {
      placements: [
        [pole, 5, 6, 2, Math.PI / 2, 1, 1],
        [MODULE_NAMES.indexOf('common.camp.fire'), 0, 0, 0, 0, 1, 1],
      ],
    },
  } as unknown as IsleShown;
  const flags = flagsOf([isle]);
  assert.equal(flags.length, 1, 'the pole flies one, the fire none');
  const [x, y, z] = flags[0]?.at ?? [0, 0, 0];
  // The hoist on the pole's east side turned a quarter clockwise faces south.
  assert.ok(
    Math.abs(x - 10_005) < 1e-9 && Math.abs(y - 20_006.14) < 1e-9 && Math.abs(z - 13.8) < 1e-9,
    `${x} ${y} ${z}`,
  );
});

test("a flag's cloth streams the way the wind blows, from the eye, its normals unit long", () => {
  const masthead = [100, 200, 12] as const;
  const grid = flagGrid(masthead, 24, windDeg([0, 6]), 3);
  const into = new Float32Array(SAIL_COLUMNS * SAIL_ROWS * 8);
  clothVertices(grid, [90, 190, 2], into, 0);
  const fly = (SAIL_COLUMNS - 1) * 8 + (SAIL_ROWS - 1) * SAIL_COLUMNS * 8;
  assert.ok((into[fly + 1] ?? 0) > 10 + 2, 'the fly out to the south with a south wind, measured from the eye');
  for (let vertex = 0; vertex < SAIL_COLUMNS * SAIL_ROWS; vertex++) {
    const normal = into.subarray(vertex * 8 + 3, vertex * 8 + 6);
    assert.ok(Math.abs(Math.hypot(...normal) - 1) < 1e-5, `vertex ${vertex}`);
  }
});

const camp: Fire = { at: [0, 0, 5], sizeM: 0.8, seed: 9, signal: 'camp' };

test("a camp's plume climbs some 300 m and leans with the wind, widening as it goes", () => {
  const puffs = plumePuffs(camp, 40, [4, 0]);
  const top = Math.max(...puffs.map((puff) => puff.position[2]));
  assert.ok(top > 250, `its top ${top} m up`);
  const high = puffs.filter((puff) => puff.position[2] > 100);
  assert.ok(
    high.every((puff) => puff.position[0] > 10),
    'blown east, downwind',
  );
  assert.ok(
    high.every((puff) => puff.radius > 6),
    'wide aloft',
  );
  assert.deepEqual(plumePuffs(camp, 40, [4, 0]), puffs, 'the same from the same seed and moment');
});

test('a sign fire is drawn as far as an island, its plume and a beacon its light; a plain fire is not', () => {
  const into = new Float32Array(4096 * 12);
  const eye = [9_000, 0, 2] as const;
  const kinds = (fire: Fire) => {
    const { shown, glows } = packFires([fire], 10, [3, 0], eye, into);
    return Array.from({ length: shown + glows }, (unused, part) => (into[part * 12 + 3] ?? 0) % PART_KINDS);
  };
  assert.deepEqual(kinds({ ...camp, signal: undefined } as Fire), [], 'a camp fire with no sign is gone at 9 km');
  const smoke = kinds(camp);
  assert.ok(smoke.filter((kind) => kind === PART.plume).length >= 20, 'its plume read from 9 km');
  const beacon = kinds({ ...camp, signal: 'beacon' });
  assert.ok(beacon.includes(PART.glow), 'a beacon throws its light; its far flame is a glowing point');
  assert.deepEqual(kinds({ ...camp, at: [0, SIGN_READS_M + eye[0] + 10, 5] }), [], 'none past an island');
});

const seen = (kind: SeenIsle['kind']): SeenIsle => ({ id: 2, seed: '77', at: [0, 0], kind, continent: 1, found: true });

test("the map names each island's kind, and marks an X where each chart set leads", () => {
  const charts = [
    { seed: '1', at: [500, 600] as const },
    { seed: '2', at: null },
  ];
  const marks = isleMarksOf([{ ...seen('storehouse'), at: [10, 10] }, seen('cove')], [], charts);
  assert.deepEqual(
    marks.map((mark) => [mark.kind, mark.at]),
    [
      ['storehouse', [10, 10]],
      ['cove', [0, 0]],
      ['chart', [500, 600]],
    ],
  );
  const inks = isleInks(marks, (x, y) => [x + 100, y + 100], { width: 2000, height: 2000 }, 1);
  assert.deepEqual(
    inks.map((ink) => ink.kind),
    ['storehouse', 'cove', 'chart'],
    'each ink names its kind',
  );
});

test("a chart opens as its island's coast on parchment, an X at its cache and the words", () => {
  const ring = Array.from({ length: 16 }, (unused, step) => {
    const angle = (step / 16) * Math.PI * 2;
    return [Math.sin(angle) * 80, -Math.cos(angle) * 80] as const;
  });
  const svg = drawChart({ ring, cache: [20, -10], reach: 80 }, '1234');
  assert.match(svg, /^<svg /);
  assert.equal((svg.match(/<polygon /g) ?? []).length, 2, 'its coast, haloed');
  assert.doesNotMatch(svg, /<text/, "its words are the card's, in the game's face");
  // The X's middle: the cache scaled as the coast is, 68 units to the reach, about the picture's middle.
  assert.match(svg, /M112 80\.5L122 90\.5/);
  assert.equal(drawChart({ ring, cache: [20, -10], reach: 80 }, '1234'), svg, 'the same chart each time');
});

test('E on a storehouse opens its hoard once, and holding a chart of the island digs at its mark', () => {
  const held = {
    seen: { ...seen('storehouse'), at: [1000, 2000] },
    plan: { wrecks: [], door: { at: [0, 30], facing: 0, style: null }, hoard: [50, 0], cache: [-50, 0] },
    chart: { held: false, dug: false },
  } as unknown as IsleHeld;
  const gear = { gear: { scavenged: [], answered: 1, charts: [] } as unknown as GearState };
  const uses = isleUses(held, () => undefined, gear, { continent: 'continent-4', seas: 'normal' });
  const asked: GearAsk[] = [];
  const ask = (each: GearAsk) => asked.push(each);
  assert.equal(uses(1000, 2030, ask), null, 'a storehouse has no door');
  assert.equal(uses(1052.4, 2000, ask), null, "past the room's reach of it");
  const hoard = uses(1051, 2000, ask);
  assert.equal(hoard?.words, 'Open the hoard');
  hoard?.run();
  assert.deepEqual(asked, [{ kind: ASKS.openHoard }]);
  gear.gear = { scavenged: [HOARD], answered: 2, charts: [] } as unknown as GearState;
  assert.equal(uses(1051, 2000, ask), null, 'opened for them');
  assert.equal(uses(950, 2000, ask), null, 'no chart, no dig');
  gear.gear = {
    scavenged: [HOARD],
    answered: 2,
    charts: [{ seed: '77', at: [0, 0] }],
  } as unknown as GearState;
  const dig = uses(951, 2000, ask);
  assert.equal(dig?.words, 'Dig');
  assert.deepEqual([dig?.hold?.kind, dig?.hold?.seconds, dig?.hold?.stands?.()], ['dig', 3, true]);
  const marks = uses.marks?.(() => 1) ?? [];
  assert.equal(marks.length, 1, 'the glass over the mark, the hoard opened');
  assert.equal(held.chart.held, true, 'its mound stands while the chart is held');
  gear.gear = { scavenged: [HOARD], answered: 3, answer: 0, charts: [] } as unknown as GearState;
  uses.marks?.(() => 1);
  assert.deepEqual([held.chart.held, held.chart.dug], [false, true], 'dug: the chest comes up where it stood');
});

test('a far flag is drawn no smaller than its floor on screen, and its own size near', () => {
  // A view 60° tall looking north along the sea: a point's height on screen is its height over its distance.
  const focal = 1 / Math.tan(Math.PI / 6);
  const fromEye = new Float32Array([1, 0, 0, 0, 0, 0, 0, -1, 0, focal, 0, 0, 0, 0, 0, 0]);
  const atFar = flagGrowth(fromEye, [0, -6000, 12], [0, 0, 2]);
  const atNear = flagGrowth(fromEye, [0, -80, 12], [0, 0, 2]);
  assert.ok(atFar > 5, `grown ${atFar} times at 6 km`);
  assert.equal(atNear, 1, 'its true size at 80 m');
  const grid = new Float32Array([0, 0, 10, 2, 0, 9]);
  grown(grid, [0, 0, 10], 3);
  assert.deepEqual(Array.from(grid), [0, 0, 10, 6, 0, 7], 'grown about the point given');
});

test("a storehouse's beacon is a glowing point at its fire basket, as a far lantern is", () => {
  const tower = MODULE_NAMES.indexOf('common.storehouse.tower');
  const isle = { id: 1, at: [1000, 2000], plan: { placements: [[tower, 4, 5, 20, 0, 1, 1]] } } as unknown as IsleShown;
  const [beacon] = beaconsOf([isle]);
  assert.deepEqual(beacon?.at, [1004, 2005, 32.2]);
  assert.ok((beacon?.sizeM ?? 0) >= 3, 'a brazier, wider than a lantern');
  assert.ok((beacon?.leastPx ?? 0) > LEAST_PX, 'drawn larger far off than a lantern is');
});

test('a plume is pale and lit by the sky by day, and lit from below by its fire at night', () => {
  const day = plumePuffs(camp, 40, [4, 0], 1);
  assert.ok(day.every((puff) => puff.light === 1 && puff.fire === 0));
  const night = plumePuffs(camp, 40, [4, 0], 0);
  const low = night.filter((puff) => puff.position[2] < 30);
  assert.ok(
    low.some((puff) => puff.fire > 0.3),
    'its foot glows from the fire',
  );
  assert.ok(
    night.filter((puff) => puff.position[2] > 150).every((puff) => puff.fire === 0),
    'its top is dark',
  );
});

test("played alone, the room's word on the gear in the page's worker offers the dig", () => {
  const held = {
    seen: { ...seen('cove'), at: [0, 0] },
    plan: { wrecks: [], door: { at: [0, 300], facing: 0, style: 'caverns' }, hoard: null, cache: [10, 0] },
    chart: { held: false, dug: false },
  } as unknown as IsleHeld;
  const alone = { scavenged: [], answered: 1, charts: [{ seed: '77', at: null }] } as unknown as GearState;
  const uses = isleUses(held, () => undefined, { gear: null, alone }, { continent: 'continent-4', seas: 'normal' });
  assert.equal(uses(10.5, 0, () => undefined)?.words, 'Dig');
});

test("the room's refusal of the hoard is said under it, and a wrong chart's dug mark says nothing is buried", () => {
  const held = {
    seen: { ...seen('storehouse'), at: [0, 0] },
    plan: { wrecks: [], door: { at: [0, 300], facing: 0, style: null }, hoard: [0, 0], cache: [40, 0] },
    chart: { held: true, dug: false, wrong: false },
  } as unknown as IsleHeld;
  const gear = { gear: { scavenged: [], answered: 4, answer: 0, charts: [] } as unknown as GearState };
  const uses = isleUses(held, () => undefined, gear, { continent: 'continent-4', seas: 'normal' });
  uses(1, 0, () => undefined)?.run();
  gear.gear = { scavenged: [], answered: 5, answer: 196, charts: [] } as unknown as GearState;
  assert.equal(uses(1, 0, () => undefined)?.under, 'Not while its guards stand.');
  gear.gear = { scavenged: [], answered: 6, answer: 199, charts: [] } as unknown as GearState;
  uses.marks?.(() => 0);
  assert.deepEqual([held.chart.dug, held.chart.wrong], [false, true]);
  const there = uses(40.5, 0, () => undefined);
  assert.deepEqual([there?.words, there?.idle], ['Nothing buried here.', true]);
});
