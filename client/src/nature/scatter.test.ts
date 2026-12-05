import assert from 'node:assert/strict';
import { test } from 'node:test';
import { castOf } from './cast.ts';
import type { GroundAt, GroundSampler } from './ground.ts';
import type { Cast } from './kinds.ts';
import {
  formKinds,
  growthAt,
  LANDMARK_SCALE,
  PLANTED_FLOATS,
  type ScatterGround,
  scatterTile,
  TILE_M,
} from './scatter.ts';

const FLAT: GroundAt = { height: 40, slope: 0.05, water: 'dry', mark: 0 };

const groundOf = (
  sample: GroundSampler,
  cleared = (_east: number, _south: number) => false,
  snowM = 2000,
): ScatterGround => ({
  sample,
  cleared,
  snowM,
});

/** Every plant of a layer over a square of tiles, with its kind's name and world point. */
function plantsOver(cast: Cast, ground: ScatterGround, tiles = 6, origin = [5000, 7000]) {
  const kinds = formKinds(cast);
  const plants: { name: string; x: number; y: number; layer: 'tall' | 'low' }[] = [];
  for (let down = 0; down < tiles; down++) {
    for (let across = 0; across < tiles; across++) {
      const [tileX, tileY] = [(origin[0] ?? 0) + across, (origin[1] ?? 0) + down];
      const tall = scatterTile(cast, 'tall', tileX, tileY, ground);
      const low = scatterTile(cast, 'low', tileX, tileY, ground, tall);
      for (const [layer, planted] of [
        ['tall', tall],
        ['low', low],
      ] as const) {
        for (let offset = 0; offset < planted.length; offset += PLANTED_FLOATS) {
          plants.push({
            name: cast.kinds[kinds[planted[offset] ?? 0] ?? 0]?.name ?? '',
            x: tileX * TILE_M + (planted[offset + 1] ?? 0),
            y: tileY * TILE_M + (planted[offset + 2] ?? 0),
            layer,
          });
        }
      }
    }
  }
  return plants;
}

test('a tile scatters the same plants every time and on every machine, and its neighbour others', () => {
  const cast = castOf('woodland');
  const ground = groundOf(() => FLAT);
  const first = scatterTile(cast, 'tall', 61_234, 48_765, ground);
  assert.ok(first.length > 0);
  assert.deepEqual(scatterTile(cast, 'tall', 61_234, 48_765, ground), first);
  assert.notDeepEqual(scatterTile(cast, 'tall', 61_235, 48_765, ground), first);
});

test('nothing grows on water, roads, towns, ports or cleared ground', () => {
  const sample: GroundSampler = (x, y) => {
    if (x < 5000 * TILE_M + 100) return { ...FLAT, water: 'sea', height: -3 };
    if (Math.abs(y - (7000 * TILE_M + 150)) < 6) return { ...FLAT, mark: 3 };
    if (x > 5000 * TILE_M + 300) return { ...FLAT, water: x > 5000 * TILE_M + 340 ? 'lake' : 'river' };
    return FLAT;
  };
  const cleared = (x: number, y: number) => Math.hypot(x - (5000 * TILE_M + 200), y - (7000 * TILE_M + 300)) < 40;
  for (const biome of ['rainforest', 'swamp', 'temperate-coast']) {
    const plants = plantsOver(castOf(biome), groundOf(sample, cleared));
    assert.ok(plants.length > 50, `${biome} grows on the dry ground`);
    for (const { x, y, name } of plants) {
      const here = sample(x, y);
      assert.equal(here.water, 'dry', `${biome} ${name} at ${x}, ${y} stands in water`);
      assert.equal(here.mark, 0, `${biome} ${name} stands on a road`);
      assert.ok(!cleared(x, y), `${biome} ${name} stands on cleared ground`);
    }
  }
});

test('rocks stand only on steep ground, and above the snow line nothing else grows', () => {
  const cast = castOf('highland');
  const rocks = (plants: { name: string }[]) => plants.filter(({ name }) => name === 'granite').length;
  const flat = plantsOver(
    cast,
    groundOf(() => FLAT),
  );
  assert.equal(rocks(flat), 0);
  const steep = plantsOver(
    cast,
    groundOf(() => ({ ...FLAT, slope: 0.5 })),
  );
  assert.ok(rocks(steep) > 10, `${rocks(steep)} rocks on steep ground`);
  const high = plantsOver(
    cast,
    groundOf(() => ({ ...FLAT, height: 2400, slope: 0.5 }), undefined, 2000),
  );
  assert.ok(high.length > 0);
  assert.ok(
    high.every(({ name }) => name === 'granite'),
    'only rocks above the snow line',
  );
});

test('the casts grow thickest in the rainforest and thinnest in the desert', () => {
  const ground = groundOf(() => FLAT);
  const tall = (biome: string) => plantsOver(castOf(biome), ground, 8).filter(({ layer }) => layer === 'tall').length;
  const counts = Object.fromEntries(
    ['rainforest', 'woodland', 'temperate-coast', 'savanna', 'desert'].map((biome) => [biome, tall(biome)]),
  );
  assert.ok((counts.rainforest ?? 0) > (counts.woodland ?? 0), JSON.stringify(counts));
  assert.ok((counts.woodland ?? 0) > (counts['temperate-coast'] ?? 0), JSON.stringify(counts));
  assert.ok((counts['temperate-coast'] ?? 0) > (counts.savanna ?? 0), JSON.stringify(counts));
  assert.ok((counts.savanna ?? 0) > (counts.desert ?? 0), JSON.stringify(counts));
});

test('a dry biome grows its palms only by water, and grows thicker there', () => {
  const cast = castOf('desert');
  const far = plantsOver(
    cast,
    groundOf(() => FLAT),
    8,
  );
  const near = plantsOver(
    cast,
    groundOf(() => ({ ...FLAT, freshM: 20 })),
    8,
  );
  const palms = (plants: { name: string }[]) => plants.filter(({ name }) => name === 'date palm').length;
  assert.equal(palms(far), 0);
  assert.ok(palms(near) > 20, `${palms(near)} palms by the water`);
  const others = (plants: { name: string }[]) => plants.length - palms(plants);
  assert.ok(others(near) > others(far) * 2, `${others(near)} by water, ${others(far)} away from it`);
});

test('low plants keep off the feet of the tall ones in their tile', () => {
  const cast = castOf('rainforest');
  const ground = groundOf(() => FLAT);
  for (let tile = 0; tile < 6; tile++) {
    const tall = scatterTile(cast, 'tall', 900 + tile, 400, ground);
    const low = scatterTile(cast, 'low', 900 + tile, 400, ground, tall);
    const kinds = formKinds(cast);
    for (let offset = 0; offset < low.length; offset += PLANTED_FLOATS) {
      for (let other = 0; other < tall.length; other += PLANTED_FLOATS) {
        const foot = (cast.kinds[kinds[tall[other] ?? 0] ?? 0]?.footM ?? 0) * (tall[other + 5] ?? 1);
        const apart = Math.hypot(
          (low[offset + 1] ?? 0) - (tall[other + 1] ?? 0),
          (low[offset + 2] ?? 0) - (tall[other + 2] ?? 0),
        );
        assert.ok(apart >= foot, `a low plant ${apart} m from a trunk ${foot} m round`);
      }
    }
  }
});

test('each plant stands on the ground it was given, sunk a little on a slope', () => {
  const cast = castOf('temperate-coast');
  const ground = groundOf((x) => ({ ...FLAT, height: 30 + x * 0.001, slope: 0.3 }));
  const tall = scatterTile(cast, 'tall', 1000, 1000, ground);
  assert.ok(tall.length > 0);
  for (let offset = 0; offset < tall.length; offset += PLANTED_FLOATS) {
    const x = 1000 * TILE_M + (tall[offset + 1] ?? 0);
    const foot = tall[offset + 3] ?? 0;
    const height = 30 + x * 0.001;
    assert.ok(foot < height && foot > height - 2, `foot ${foot} under ground ${height}`);
  }
});

test("a tile's plants run form by form, each form's in rank order, so the thinned-out far ones end each run", () => {
  // The densest of a row of tiles: a single tile may fall in a clearing.
  const tall = Array.from({ length: 24 }, (_unused, step) => step)
    .map((step) =>
      scatterTile(
        castOf('woodland'),
        'tall',
        4321 + step,
        8765,
        groundOf(() => FLAT),
      ),
    )
    .reduce((most, each) => (each.length > most.length ? each : most));
  assert.ok(tall.length > PLANTED_FLOATS * 10);
  for (let offset = PLANTED_FLOATS; offset < tall.length; offset += PLANTED_FLOATS) {
    const [form, before] = [tall[offset] ?? 0, tall[offset - PLANTED_FLOATS] ?? 0];
    assert.ok(form >= before);
    if (form === before) assert.ok((tall[offset + 8] ?? 0) >= (tall[offset - PLANTED_FLOATS + 8] ?? 0));
  }
});

test('a far tile holds just the trees its thinning leaves, the very ones the whole tile grows', () => {
  const cast = castOf('woodland');
  const ground = groundOf(() => FLAT);
  const kinds = formKinds(cast);
  const far = { beyondM: 3000, keepBelow: 0.25 };
  let [whole, kept] = [0, 0];
  for (let tile = 0; tile < 20; tile++) {
    const all = scatterTile(cast, 'tall', 61_000 + tile, 48_765, ground);
    const sparse = scatterTile(cast, 'tall', 61_000 + tile, 48_765, ground, null, far);
    const wanted: number[] = [];
    for (let offset = 0; offset < all.length; offset += PLANTED_FLOATS) {
      const kind = cast.kinds[kinds[all[offset] ?? 0] ?? 0];
      if ((kind?.reachM ?? 0) > far.beyondM && (all[offset + 8] ?? 1) < far.keepBelow)
        wanted.push(...all.subarray(offset, offset + PLANTED_FLOATS));
    }
    assert.deepEqual([...sparse], wanted.map(Math.fround));
    [whole, kept] = [whole + all.length, kept + sparse.length];
  }
  assert.ok(kept > 0 && kept < whole / 3, `${kept} of ${whole} floats kept far off`);
});

test('a planted kind stands where it is planted, on cleared ground too, in its own layer', () => {
  const cast = castOf('temperate-coast');
  const [tileX, tileY] = [5000, 7000];
  const corner = [tileX * TILE_M, tileY * TILE_M] as const;
  const planted = (x: number, y: number) =>
    x === tileX && y === tileY
      ? [
          { kind: 'oak', at: [corner[0] + 20.5, corner[1] + 33.25] as const },
          { kind: 'gorse', at: [corner[0] + 40, corner[1] + 12] as const },
          { kind: 'cactus', at: [corner[0] + 50, corner[1] + 50] as const },
        ]
      : [];
  // Every scattered plant is cleared away: only what is planted stands.
  const ground = {
    ...groundOf(
      () => FLAT,
      () => true,
    ),
    planted,
  };
  const kinds = formKinds(cast);
  const standing = (layer: Float32Array) =>
    Array.from({ length: layer.length / PLANTED_FLOATS }, (_unused, index) => {
      const offset = index * PLANTED_FLOATS;
      const kind = cast.kinds[kinds[layer[offset] ?? 0] ?? 0];
      const foot = FLAT.height - FLAT.slope * (kind?.footM ?? 0) * (layer[offset + 5] ?? 0) - 0.1;
      assert.ok(Math.abs((layer[offset + 3] ?? 0) - foot) < 1e-4, `the ${kind?.name} stands on the ground`);
      return [kind?.name, layer[offset + 1], layer[offset + 2]];
    });
  const tall = scatterTile(cast, 'tall', tileX, tileY, ground);
  assert.deepEqual(standing(tall), [['oak', 20.5, 33.25]]);
  assert.deepEqual(standing(scatterTile(cast, 'low', tileX, tileY, ground, tall)), [['gorse', 40, 12]]);
  assert.deepEqual(scatterTile(cast, 'tall', tileX, tileY, ground), tall, 'the same every time');
});

test("a plant planted with its foot, turn and scale stands on the caller's ground, where the ground grows nothing", () => {
  const cast = castOf('tundra');
  const tree = cast.kinds.find((kind) => kind.layer === 'tall' && kind.swayM > 0);
  assert.ok(tree, 'the tundra grows trees');
  const [tileX, tileY] = [-3, 11];
  const spot = [tileX * TILE_M + 10, tileY * TILE_M + 20] as const;
  // The land's sampler says sea there: an island's ground is the caller's own.
  const sea: GroundAt = { height: -20, slope: 0, water: 'sea', mark: 0 };
  const ground: ScatterGround = {
    ...groundOf(() => ({ ...FLAT, slope: 0 })),
    sample: () => sea,
    grows: false,
    planted: (x, y) =>
      x === tileX && y === tileY ? [{ kind: tree.name, at: spot, z: 7.5, turn: 1.25, scale: 2 }] : [],
  };
  const plants = scatterTile(cast, 'tall', tileX, tileY, ground);
  assert.equal(plants.length, PLANTED_FLOATS, 'the one planted, and nothing the sea or the ground would grow');
  assert.deepEqual([plants[1], plants[2], plants[4]], [10, 20, Math.fround(1.25)]);
  assert.ok(Math.abs((plants[3] ?? 0) - (7.5 - 0.1)) < 1e-5, 'on its own foot, sunk as any is');
  const unscaled = scatterTile(cast, 'tall', tileX, tileY, {
    ...ground,
    planted: (x, y) => (x === tileX && y === tileY ? [{ kind: tree.name, at: spot, z: 7.5 }] : []),
  });
  assert.ok(Math.abs((plants[5] ?? 0) - 2 * (unscaled[5] ?? 0)) < 1e-5, 'twice as wide');
  assert.ok(Math.abs((plants[6] ?? 0) - 2 * (unscaled[6] ?? 0)) < 1e-5, 'twice as tall');
  // Growing, the same flat dry ground scatters plants of its own round the one planted.
  const grown = scatterTile(cast, 'tall', tileX, tileY, {
    ...ground,
    grows: true,
    sample: () => ({ ...FLAT, slope: 0 }),
  });
  assert.ok(grown.length > PLANTED_FLOATS);
});

test('a tree planted grown past its kind on a slope is sunk by its drawn trunk, so its downhill side meets the ground', () => {
  const cast = castOf('tundra');
  const tree = cast.kinds.find((kind) => kind.layer === 'tall' && kind.swayM > 0);
  assert.ok(tree, 'the tundra grows trees');
  const [tileX, tileY] = [4, 9];
  const spot = [tileX * TILE_M + 30, tileY * TILE_M + 30] as const;
  const bank: GroundAt = { height: 12, slope: 0.5, water: 'dry', mark: 0 };
  const ground: ScatterGround = {
    ...groundOf(() => bank),
    grows: false,
    planted: (x, y) => (x === tileX && y === tileY ? [{ kind: tree.name, at: spot, scale: 1.7 }] : []),
  };
  const plants = scatterTile(cast, 'tall', tileX, tileY, ground);
  const width = plants[5] ?? 0;
  assert.ok(Math.abs((plants[3] ?? 0) - (12 - 0.5 * tree.footM * width - 0.1)) < 1e-4, `its foot at ${plants[3]}`);
});

test('a tree planted grown as a landmark is never thinned out far off, where one of its own size is', () => {
  const cast = castOf('temperate-coast');
  const [tileX, tileY] = [5000, 7000];
  const corner = [tileX * TILE_M, tileY * TILE_M] as const;
  // Oaks across the tile, each planted at its kind's size and again grown past it, as a great oak's crown is.
  const spots = Array.from(
    { length: 40 },
    (_unused, number) => [corner[0] + 1 + number * 1.5, corner[1] + 30] as const,
  );
  const plantedAt = (scale?: number) => (x: number, y: number) =>
    x === tileX && y === tileY
      ? spots.map((spot) => ({ kind: 'oak', at: spot, z: 12, ...(scale ? { scale } : {}) }))
      : [];
  const ground = (scale?: number): ScatterGround => ({
    ...groundOf(() => FLAT),
    grows: false,
    planted: plantedAt(scale),
  });
  const far = { beyondM: 1000, keepBelow: 0.25 };
  const count = (plants: Float32Array) => plants.length / PLANTED_FLOATS;
  const own = scatterTile(cast, 'tall', tileX, tileY, ground(), null, far);
  assert.ok(count(own) > 0 && count(own) < 20, `${count(own)} of 40 at their kind's size kept far off`);
  const grown = scatterTile(cast, 'tall', tileX, tileY, ground(1.7), null, far);
  assert.equal(count(grown), count(own), "a wood's great tree thinned as any");
  const great = scatterTile(cast, 'tall', tileX, tileY, ground(3.3), null, far);
  assert.ok(3.3 >= LANDMARK_SCALE && 1.7 < LANDMARK_SCALE);
  assert.equal(count(great), 40, 'every one grown as a landmark');
  for (let offset = 0; offset < great.length; offset += PLANTED_FLOATS)
    assert.equal(great[offset + 8], 0, 'ranked first, so no thinning drops it');
});

test('no tree, shrub or grass grows where the land is drawn wholly rock, from a slope of 0.55', () => {
  for (const biome of ['temperate-coast', 'highland', 'woodland', 'savanna', 'rainforest', 'steppe']) {
    const cast = castOf(biome);
    for (const kind of cast.kinds) {
      if (kind.name.includes('rock') || kind.name.includes('boulder') || kind.name.includes('granite')) continue;
      const grows = (slope: number) => growthAt(kind, { height: 50, slope, water: 'dry', mark: 0 }, 0.5, 2300);
      assert.equal(grows(0.56), 0, `${biome}'s ${kind.name} on bare rock`);
      if (kind.growth.slopes[0] === 0 && !kind.growth.byWater?.only)
        assert.ok(grows(0.1) > 0, `${biome}'s ${kind.name} on gentle ground`);
    }
  }
});

test("the ground's own trees keep their feet off the trees planted in their tile, as a wood planted over it", () => {
  const cast = castOf('temperate-coast');
  const kinds = formKinds(cast);
  const footOf = (plants: Float32Array, offset: number) =>
    (cast.kinds[kinds[plants[offset] ?? 0] ?? 0]?.footM ?? 0) * (plants[offset + 5] ?? 1);
  let met = 0;
  for (let tile = 0; tile < 8; tile++) {
    const [tileX, tileY] = [1200 + tile, 300];
    // A wood planted every 7 m over the tile, oaks and pines in turn, on ground that grows its own groves.
    const wood = Array.from({ length: Math.floor(TILE_M / 7) ** 2 }, (_unused, nth) => ({
      kind: nth % 3 === 0 ? 'pine' : 'oak',
      at: [
        tileX * TILE_M + 3.5 + (nth % Math.floor(TILE_M / 7)) * 7,
        tileY * TILE_M + 3.5 + Math.floor(nth / Math.floor(TILE_M / 7)) * 7,
      ] as const,
    }));
    const ground: ScatterGround = {
      ...groundOf(() => FLAT),
      planted: (x, y) => (x === tileX && y === tileY ? wood : []),
    };
    const plants = scatterTile(cast, 'tall', tileX, tileY, ground);
    const isPlanted = (offset: number) =>
      wood.some(
        ({ at }) =>
          Math.hypot(
            at[0] - tileX * TILE_M - (plants[offset + 1] ?? 0),
            at[1] - tileY * TILE_M - (plants[offset + 2] ?? 0),
          ) < 1e-3,
      );
    // Far off, a tile holds only trees the whole tile grows, though its planted ones thin out.
    const sparse = scatterTile(cast, 'tall', tileX, tileY, ground, null, { beyondM: 3000, keepBelow: 0.25 });
    for (let offset = 0; offset < sparse.length; offset += PLANTED_FLOATS) {
      const [east, south] = [sparse[offset + 1] ?? 0, sparse[offset + 2] ?? 0];
      let grown = false;
      for (let other = 0; other < plants.length; other += PLANTED_FLOATS)
        grown ||= plants[other + 1] === east && plants[other + 2] === south;
      assert.ok(grown, `a far tile's tree at ${east}, ${south} is the whole tile's`);
    }
    for (let offset = 0; offset < plants.length; offset += PLANTED_FLOATS) {
      if (isPlanted(offset)) continue;
      for (let other = 0; other < plants.length; other += PLANTED_FLOATS) {
        if (!isPlanted(other)) continue;
        const apart = Math.hypot(
          (plants[offset + 1] ?? 0) - (plants[other + 1] ?? 0),
          (plants[offset + 2] ?? 0) - (plants[other + 2] ?? 0),
        );
        if (apart < footOf(plants, offset) + footOf(plants, other)) met += 1;
      }
    }
  }
  assert.equal(met, 0, "the ground's own trees standing in a planted one's trunk");
});
