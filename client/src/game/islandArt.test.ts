import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rgbaOf } from '../art/sheet.ts';
import type { Point2 } from '../overworld/ground.ts';
import { offCoast, type Scene, sceneSheet } from './islandArt.ts';
import { BRASS, type Emblem, METALS } from './islandEmblems.ts';

const CHART = {
  outline: [
    [-500, -400],
    [400, -500],
    [600, 300],
    [-300, 500],
  ] as const,
  harbour: [400, 200] as const,
  ship: [700, 300] as const,
};
const SCENES: readonly Scene[] = [
  { kind: 'island', id: 'saltmere', chart: CHART },
  ...[null, 0, 1, 2].map((tier): Scene => ({ kind: 'emblem', id: 'saltgrass-downs', emblem: 'patrol', tier })),
];

test('every tile paints its whole sheet, the same each time', () => {
  for (const scene of SCENES) {
    const sheet = sceneSheet(scene, 147, 93);
    const named = JSON.stringify(scene).slice(0, 40);
    assert.equal(sheet.cells.length, 147 * 93, named);
    assert.ok(
      sheet.cells.every((ink) => /^#[0-9a-f]{6}$/.test(ink)),
      `${named}: every texel inked, none left clear`,
    );
    assert.deepEqual(sceneSheet(scene, 147, 93).cells, sheet.cells, `${named}: the same each time`);
    assert.equal(rgbaOf(sheet).length, 147 * 93 * 4);
  }
});

test("a place's tile is its emblem drawn large on its tier's ground: each tier, each emblem and each place its own", () => {
  const painted = (emblem: Emblem, tier: number | null, id = 'krakens-grotto') =>
    sceneSheet({ kind: 'emblem', id, emblem, tier }, 147, 93).cells.join('');
  const tiers = [null, 0, 1, 2].map((tier) => painted('dungeon', tier));
  assert.equal(new Set(tiers).size, 4, 'the brass ground and each tier’s apart');
  const emblems: readonly Emblem[] = ['port', 'playlist', 'patrol', 'elite', 'dungeon', 'outpost', 'story'];
  assert.equal(new Set(emblems.map((emblem) => painted(emblem, null))).size, emblems.length, 'no two emblems alike');
  assert.notEqual(painted('dungeon', 0, 'one'), painted('dungeon', 0, 'other'), 'two places’ motes lie apart');
  // The emblem is drawn large: where the anchor and the arch differ spans most of the tile's height, and none of it
  // is the metal laid whole, for it is blended into the ground.
  const [anchor, arch] = (['port', 'dungeon'] as const).map(
    (emblem) => sceneSheet({ kind: 'emblem', id: 'overlook-social', emblem, tier: null }, 147, 93).cells,
  );
  const differ = anchor?.flatMap((ink, cell) => (ink === arch?.[cell] ? [] : [cell])) ?? [];
  const rows = differ.map((cell) => Math.floor(cell / 147));
  assert.ok(differ.length > 1500, `${differ.length} texels apart`);
  assert.ok(
    Math.min(...rows) < 15 && Math.max(...rows) > 75,
    `apart from row ${Math.min(...rows)} to ${Math.max(...rows)}`,
  );
  assert.ok(!differ.some((cell) => BRASS.slice(2).includes(anchor?.[cell] ?? '')), 'its metal never laid whole');
});

test("an Elite Dungeon's braziers and their fire stand solid, never seen through", () => {
  const sheet = sceneSheet({ kind: 'emblem', id: 'krakens-grotto', emblem: 'elite', tier: 1 }, 147, 93).cells;
  const flame = sheet.filter((ink) => ink === '#f09a30').length;
  assert.ok(flame > 20, `${flame} texels of the fire's own body, laid whole`);
  const iron = METALS[1]?.slice(1) ?? [];
  assert.ok(
    sheet.some((ink) => iron.includes(ink)),
    'the braziers in the gold laid whole',
  );
});

test('the coast’s distances, measured by buckets, are those of measuring every leg, to the last bit', () => {
  // A ragged coast of 60 legs, long and short, over a sheet 90 by 50, some of it off the sheet's edge.
  const coast = Array.from({ length: 60 }, (_none, leg): Point2 => {
    const turn = (leg / 60) * 2 * Math.PI;
    const reach = 18 + 9 * Math.sin(leg * 2.7) + (leg % 7 === 0 ? 14 : 0);
    return [45 + reach * 1.6 * Math.cos(turn), 25 + reach * Math.sin(turn)];
  });
  const field = offCoast(coast, 90, 50);
  for (let y = 0; y < 50; y++)
    for (let x = 0; x < 90; x++) {
      let nearest = Number.POSITIVE_INFINITY;
      coast.forEach((from, leg) => {
        const to = coast[(leg + 1) % coast.length] ?? from;
        const [alongX, alongY] = [to[0] - from[0], to[1] - from[1]];
        const length = alongX * alongX + alongY * alongY;
        const share =
          length > 0 ? Math.max(0, Math.min(1, ((x - from[0]) * alongX + (y - from[1]) * alongY) / length)) : 0;
        const [apartX, apartY] = [x - from[0] - share * alongX, y - from[1] - share * alongY];
        nearest = Math.min(nearest, apartX * apartX + apartY * apartY);
      });
      assert.equal(field[y * 90 + x], Math.sqrt(nearest), `${x}, ${y}`);
    }
});
