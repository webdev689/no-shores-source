import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clearedGround } from '../city/cityGround.ts';
import type { CityPlan, Solid } from '../city/plan.ts';
import { castOf } from '../nature/cast.ts';
import { formsOf } from '../nature/flora.ts';
import { firstForms, formKinds, PLANTED_FLOATS, scatterTile, TILE_M } from '../nature/scatter.ts';

/** A house's footing, a stone block 8 by 10 m turned 30 degrees, at a point. */
const footing = (east: number, south: number): Solid => ({
  shape: 'block',
  at: [east, south, 26],
  size: [8, 10, 3.5],
  turn: Math.PI / 6,
  lean: 0,
  roll: 0,
  material: 'stone',
});

/** A town's ground as the city keeps it clear: houses either side of a 6 m street, and a market square. */
const PLAN = {
  pads: [],
  landmark: [],
  social: { solids: [] },
  works: [footing(10_040, 20_030), footing(10_090, 20_070), footing(10_150, 20_030)],
  ways: [
    {
      kind: 'Street',
      width: 6,
      points: [
        [10_000, 20_050, 29],
        [10_250, 20_050, 29],
      ],
    },
  ],
  squares: [
    {
      kind: 'Market',
      ring: [
        [10_190, 20_060],
        [10_214, 20_060],
        [10_214, 20_080],
        [10_190, 20_080],
      ],
      level: 29,
    },
  ],
} as unknown as CityPlan;

test("no wild tree's crown stands over a house, a street or a square, and the wood grows up to them", () => {
  const cleared = clearedGround(PLAN);
  const cast = castOf('temperate-coast');
  const [forms, kinds, first] = [formsOf(cast, 'temperate-coast'), formKinds(cast), firstForms(cast)];
  // each kind's reach at size 1, read here from its baked forms' spreads
  const spreadOf = (kind: number) =>
    Math.max(
      ...forms.slice(first[kind], (first[kind] ?? 0) + (cast.kinds[kind]?.forms ?? 0)).map((form) => form.spread),
    );
  const ground = { sample: () => ({ height: 29, slope: 0.05, water: 'dry', mark: 0 }) as const, cleared, snowM: 2300 };
  const square = PLAN.squares?.[0]?.ring ?? [];
  const [west, east] = [Math.min(...square.map((point) => point[0])), Math.max(...square.map((point) => point[0]))];
  const [north, south] = [Math.min(...square.map((point) => point[1])), Math.max(...square.map((point) => point[1]))];
  const over: string[] = [];
  let grown = 0;
  for (let tileY = Math.floor(19_950 / TILE_M); tileY <= Math.floor(20_150 / TILE_M); tileY++)
    for (let tileX = Math.floor(9_950 / TILE_M); tileX <= Math.floor(10_300 / TILE_M); tileX++) {
      const planted = scatterTile(cast, 'tall', tileX, tileY, ground);
      for (let start = 0; start < planted.length; start += PLANTED_FLOATS) {
        grown++;
        const [x, y] = [tileX * TILE_M + planted[start + 1]!, tileY * TILE_M + planted[start + 2]!];
        const crown = spreadOf(kinds[planted[start]!]!) * planted[start + 5]!;
        for (const house of PLAN.works) {
          const [cosine, sine] = [Math.cos(house.turn), Math.sin(house.turn)];
          const [offEast, offSouth] = [x - house.at[0], y - house.at[1]];
          const [across, along] = [offEast * cosine + offSouth * sine, -offEast * sine + offSouth * cosine];
          if (Math.abs(across) < house.size[0] / 2 + crown && Math.abs(along) < house.size[1] / 2 + crown)
            over.push(`a crown of ${crown.toFixed(1)} m over a house at ${across.toFixed(1)}, ${along.toFixed(1)}`);
        }
        const off = Math.abs(y - 20_050);
        if (x > 10_000 && x < 10_250 && off < 3 + crown)
          over.push(`a crown of ${crown.toFixed(1)} m ${off.toFixed(1)} m off the street`);
        if (x > west - crown && x < east + crown && y > north - crown && y < south + crown)
          over.push(`a crown of ${crown.toFixed(1)} m over the market`);
      }
    }
  assert.deepEqual(over.slice(0, 5), [], `${over.length} of ${grown}`);
  assert.ok(grown > 30, `the wood grows round them: ${grown}`);
});
