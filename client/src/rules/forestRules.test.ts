import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { pinned } from '../../../server/pinnedForTests.ts';
import { type ForestTract, readForestTract, startForestDoors } from './forestRules.ts';

const built = new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
const doors = startForestDoors(
  new WebAssembly.Module(
    (() => {
      try {
        return readFileSync(built);
      } catch {
        throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
      }
    })(),
  ),
);

const HUB = 'underbough';
const WEEK = 2_900;

/** The bearing from one point toward another, radians clockwise from north, as the rules take it. */
const bearing = (from: readonly number[], to: readonly number[]): number =>
  Math.atan2((to[0] ?? NaN) - (from[0] ?? NaN), -((to[1] ?? NaN) - (from[1] ?? NaN)));

/** How far apart two bearings are, either way round. */
const turned = (one: number, other: number): number =>
  Math.abs(Math.atan2(Math.sin(one - other), Math.cos(one - other)));

/** A tract as the room module sends it, so one field of it can be spoiled and read again. */
const answerOf = (tract: ForestTract): Record<string, unknown> => ({
  stop: tract.stop,
  climate: tract.climate,
  regionAt: tract.regionAt,
  ground: { placements: tract.placements, blocks: tract.blocks, ring: tract.ring },
  bare: tract.bare.map(({ at, reach }) => [...at, reach]),
  trail: tract.trail,
  trailHalf: tract.trailHalf,
  sites: tract.sites,
  dead: tract.dead,
  marks: tract.marks,
  nodes: tract.nodes,
  pond: tract.pond,
});

const first = (): ForestTract => {
  const tract = doors.tract(HUB, WEEK, 1);
  assert.ok(tract);
  return tract;
};

test('a tract of the forest reads whole, its ground a grid holding where a body arrives', () => {
  const tract = first();
  assert.equal(tract.stop.depth, 1);
  assert.equal(tract.climate, 'temperate-coast');
  assert.deepEqual(tract.regionAt, [2_807_193, 1_207_454], "the Beacon Shore's middle, from regions.json");
  assert.ok(tract.placements.length > 500);
  assert.ok(tract.blocks.length > 100, 'its trees, cliffs and rocks stand as blocks');
  assert.equal(tract.ring.length, 4);
  const heights = doors.heights(HUB, WEEK, 1);
  assert.ok(heights);
  const [west = NaN, north = NaN, cell = NaN, columns = NaN, rows = NaN] = heights;
  const [x, y] = tract.sites.arrive;
  assert.ok(x > west && x < west + cell * columns && y > north && y < north + cell * rows);
});

test("a tract's doors stand at its trail's ends facing into it, and a body arrives facing along it", () => {
  for (let depth = 1; depth <= 7; depth++) {
    const tract = doors.tract(HUB, WEEK, depth);
    assert.ok(tract);
    const { trail, sites } = tract;
    const [start = [NaN, NaN], next = [NaN, NaN]] = trail;
    const [end = [NaN, NaN], before = [NaN, NaN]] = [trail[trail.length - 1], trail[trail.length - 2]];
    assert.deepEqual(sites.wayIn.at, start, `${tract.stop.kind}: its way in`);
    assert.deepEqual(sites.wayOn.at, end, `${tract.stop.kind}: its way on`);
    assert.ok(turned(sites.wayIn.facing, bearing(start, next)) < 1e-9, `${tract.stop.kind}: its way in faces in`);
    assert.ok(turned(sites.wayOn.facing, bearing(end, before)) < 1e-9, `${tract.stop.kind}: its way on faces in`);
    assert.ok(turned(sites.facing, bearing(start, next)) < 0.05, `${tract.stop.kind}: a body faces along the trail`);
  }
});

/** FNV-1a over numbers' bits, little-endian, as the wilds crate's test takes a tract's. */
function fingerprint(numbers: Float64Array): string {
  let hash = 0xcbf29ce484222325n;
  for (const byte of new Uint8Array(numbers.buffer, numbers.byteOffset, numbers.byteLength))
    hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 0x100000001b3n);
  return hash.toString(16).padStart(16, '0');
}

test("the page's WebAssembly lays a tract to the room's own bits", () => {
  const [tract, heights] = [first(), doors.heights(HUB, WEEK, 1)];
  assert.ok(heights);
  const numbers = Float64Array.from([...heights, ...tract.placements.flat()]);
  assert.equal(fingerprint(numbers), pinned('wilds.underbough_2900_1'));
});

test("a tract's dead lie at its spots, the village's three to five, each a kind the page knows", () => {
  for (let depth = 1; depth <= 7; depth++) {
    const tract = doors.tract(HUB, WEEK, depth);
    assert.ok(tract);
    const { dead, marks, stop } = tract;
    assert.ok(stop.kind === 'village' ? dead.length >= 3 && dead.length <= 5 : dead.length <= 2, stop.kind);
    const spots = [...dead.map((body) => body.at), marks.body, marks.cache].map((spot) => spot.join(','));
    assert.equal(new Set(spots).size, spots.length, `${stop.kind}: each at a spot of its own`);
  }
});

test('the next depth stands another tract, and a hub with no forest answers nothing', () => {
  assert.notEqual(doors.tract(HUB, WEEK, 1)?.stop.kind, doors.tract(HUB, WEEK, 2)?.stop.kind);
  assert.equal(doors.tract('nowhere', WEEK, 1), null);
  assert.equal(doors.heights('nowhere', WEEK, 1), null);
});

test("a tract reads whether it is barren and its dungeon's door, which stands off its trail", () => {
  const tracts = [...Array(24).keys()].map((depth) => doors.tract(HUB, WEEK, depth + 1));
  const doored = tracts.filter((tract) => tract?.door);
  assert.ok(doored.length > 0, 'a dungeon in some block');
  for (const tract of tracts) {
    assert.ok(tract);
    if (tract.stop.kind === 'glade') assert.ok(tract.barren, 'a glade is barren');
    if (!['stand', 'glade'].includes(tract.stop.kind)) assert.ok(!tract.barren, tract.stop.kind);
    const { door } = tract;
    if (!door) continue;
    assert.ok(!['village', 'glade'].includes(tract.stop.kind), `no dungeon in a ${tract.stop.kind}`);
    const depth = tract.stop.depth;
    assert.equal(door.tier, depth <= 10 ? 'normal' : depth <= 20 ? 'elite' : 'abyss', `its tier at depth ${depth}`);
    assert.ok(door.module && door.blocks.length > 0, 'its door stands as a module and blocks');
  }
});

test('a week or depth the room module would cut to another is refused', () => {
  for (const [week, depth] of [
    [WEEK, 0],
    [WEEK, -1],
    [WEEK, 1.5],
    [2 ** 32 + WEEK, 1],
    [Number.NaN, 1],
  ] as const)
    assert.throws(() => doors.tract(HUB, week, depth), /depth|week/, `week ${week}, depth ${depth}`);
});

test('a tract that is not one is refused', () => {
  assert.throws(() => readForestTract('{"stop":{}}'), /the forest's/);
  assert.throws(() => readForestTract('{"stop":'), /not JSON \(/);
  assert.equal(readForestTract(''), null);
  const good = answerOf(first());
  assert.ok(readForestTract(JSON.stringify(good)));
  const spoiled: Record<string, (answer: Record<string, unknown>) => unknown> = {
    'no ring': (answer) => ({ ...answer, ground: { ...(answer.ground as object), ring: [] } }),
    'a trail kept clear by nothing': (answer) => ({ ...answer, trailHalf: -1 }),
    'a block inside out': (answer) => ({
      ...answer,
      ground: { ...(answer.ground as object), blocks: [[5, 0, 1, 2, 3]] },
    }),
    'a placement sized below nothing': (answer) => ({
      ...answer,
      ground: { ...(answer.ground as object), placements: [[3, 0, 0, 0, 0, -1, 1]] },
    }),
    'an arrival off its ground': (answer) => ({
      ...answer,
      sites: { ...(answer.sites as object), arrive: [1e6, 1e6] },
    }),
    'a bare ground of no reach': (answer) => ({ ...answer, bare: [[0, 0, 0]] }),
    'a facing in degrees': (answer) => ({ ...answer, sites: { ...(answer.sites as object), facing: 80 } }),
    'its trail run backwards': (answer) => ({ ...answer, trail: [...(answer.trail as unknown[])].reverse() }),
    'a body of a kind unknown': (answer) => ({
      ...answer,
      dead: [{ at: [0, 0], facing: 0, kind: 'lost', note: 0, look: 1 }],
    }),
    'a note of no place among the notes': (answer) => ({
      ...answer,
      dead: [{ at: [0, 0], facing: 0, kind: 'note', note: -1, look: 1 }],
    }),
    'no cache': (answer) => ({ ...answer, marks: { body: [0, 0] } }),
    'a node past its placements': (answer) => ({ ...answer, nodes: [[1e6, 0]] }),
    'a node of a rock': (answer) => ({ ...answer, nodes: [[0, 1]] }),
    'no nodes': (answer) => ({ ...answer, nodes: undefined }),
    'a pond whose water stands under its bed': (answer) => ({
      ...answer,
      pond: { at: [0, 0], level: 4, bed: 5, reach: 5.5 },
    }),
    'a pond of no reach': (answer) => ({ ...answer, pond: { at: [0, 0], level: 5, bed: 4, reach: 0 } }),
    'a pond with no middle': (answer) => ({ ...answer, pond: { level: 5, bed: 4, reach: 5.5 } }),
  };
  for (const [what, spoil] of Object.entries(spoiled))
    assert.throws(() => readForestTract(JSON.stringify(spoil(good))), /the forest's/, what);
});

test("a block's pond reads from its tract, its ground dug to its bed under its middle", () => {
  assert.equal(first().pond, null, 'none in the first block');
  const tract = doors.tract(HUB, WEEK, 7);
  const heights = doors.heights(HUB, WEEK, 7);
  assert.ok(tract?.pond && heights, 'a pond in the seventh block');
  const { at, level, bed, reach } = tract.pond;
  assert.ok(level - bed > 0.5 && level - bed < 1, 'to a body knee, no deeper');
  assert.ok(reach > 5);
  const [west = NaN, north = NaN, cell = NaN, columns = NaN] = heights;
  const cellAt = (x: number, y: number) =>
    heights[5 + Math.floor((y - north) / cell) * columns + Math.floor((x - west) / cell)];
  for (const [across, down] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const)
    assert.equal(cellAt(at[0] + across, at[1] + down), bed, 'its bowl at its bed');
  assert.ok((cellAt(at[0] + 3, at[1] + 1) ?? NaN) > level, 'its shore over its water');
  const planted = tract.placements.filter(([, x, y]) => Math.hypot(x - at[0], y - at[1]) < reach);
  assert.deepEqual(planted, [], 'nothing stands in it');
});

test('a tract reads its nodes: at most three trees and two ferns, each a piece of its own', () => {
  let [trees, ferns] = [0, 0];
  for (let depth = 1; depth <= 7; depth++) {
    const tract = doors.tract(HUB, WEEK, depth);
    assert.ok(tract);
    const count = (growth: number) => tract.nodes.filter(([, each]) => each === growth).length;
    assert.ok(count(0) <= 3 && count(2) <= 2, `${tract.stop.kind}: ${count(0)} trees, ${count(2)} ferns`);
    [trees, ferns] = [trees + count(0), ferns + count(2)];
    assert.equal(new Set(tract.nodes.map(([placement]) => placement)).size, tract.nodes.length, 'each piece once');
  }
  assert.ok(trees > 0 && ferns > 0, 'trees felled and ferns reaped');
});
