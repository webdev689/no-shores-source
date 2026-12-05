import { builtFile } from '../../../server/builtForTests.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { type Dressing, dressingOf } from './dungeonDressing.ts';
import { pieceFlames } from './dungeonFlames.ts';
import { placedLandmarks } from './dungeonLandmarks.ts';
import { askLayout, type DungeonLayout, type StyleKey } from './dungeonLayout.ts';
import { COLOUR, dungeonMesh } from './dungeonMesh.ts';
import { type ModuleMesh, type ModulePack, PARTS, placedPoint, readModulePack } from './dungeonModules.ts';
import { boxModule, FULL_PACKS, packOf, propPlansOf, type Vertex, type Written } from './dungeonPacks.test.ts';
import { storeyPlanes } from './dungeonStoreyPlanes.ts';

const GLOW = PARTS.indexOf('glow');
/** Every landmark's module, as the layouts name them. */
const placedLandmarkNames = new Set(
  (
    JSON.parse(readFileSync('content/dungeon/landmarks.json', 'utf8')) as { landmarks: { module: string }[] }
  ).landmarks.map((landmark) => landmark.module),
);
type Point = readonly [number, number, number];

/** A cone of `part` from a ring `radius` wide round `foot` to a tip `tall` over it, leaning `lean` east. */
function cone(foot: Point, tall: number, radius: number, part = GLOW, lean = 0): Written {
  const ring = Array.from({ length: 6 }, (_unused, k): Vertex => {
    const turn = (k / 6) * Math.PI * 2;
    return [foot[0] + Math.cos(turn) * radius, foot[1] + Math.sin(turn) * radius, foot[2], 0, 0, 1, part];
  });
  const tip: Vertex = [foot[0] + lean, foot[1], foot[2] + tall, 0, 0, 1, part];
  const indices = ring.flatMap((_corner, k) => [k, (k + 1) % 6, 6]);
  return { name: 'cone', vertices: [...ring, tip], indices };
}

/** A box every face of which wears `part`. */
const glowBox = (bounds: readonly [number, number, number, number, number, number], part = GLOW): Written => {
  const box = boxModule('box', bounds);
  return {
    ...box,
    vertices: box.vertices.map(([x, y, z, east, south, up]): Vertex => [x, y, z, east, south, up, part]),
  };
};

/** One module of `pieces`, each's corners counted on from the last's. */
function joined(name: string, ...pieces: readonly Written[]): Written {
  let first = 0;
  const indices = pieces.flatMap((piece) => {
    const counted = piece.indices.map((index) => index + first);
    first += piece.vertices.length;
    return counted;
  });
  return { name, vertices: pieces.flatMap((piece) => piece.vertices), indices };
}

const moduleOf = (written: Written, style: StyleKey = 'halls'): ModuleMesh => {
  const pack = readModulePack(packOf([written], { style }));
  const module = pack.modules.get(written.name);
  assert.ok(module);
  return module;
};

test("a piece's pointed glow burns as a fire, its tongues that meet as one, while glass and coals keep their glow", () => {
  const piece = moduleOf(
    joined(
      'halls.test',
      // A candle's flame on its wax.
      cone([0, 0, 0.5], 0.07, 0.013),
      glowBox([-0.02, -0.02, 0.38, 0.02, 0.02, 0.5], PARTS.indexOf('wax')),
      // A brazier's three tongues, leaning, over its coals.
      cone([1, 0, 1], 0.4, 0.07, GLOW, 0.03),
      cone([1.08, 0, 1], 0.3, 0.07, GLOW, -0.02),
      cone([0.94, 0.05, 1], 0.28, 0.07),
      glowBox([0.8, -0.2, 0.9, 1.2, 0.2, 1], PARTS.indexOf('ember')),
      // A lantern's glass, and a lamp's glass a little taller than wide but flat on top.
      glowBox([2, 0, 1, 2.3, 0.3, 1.5]),
      glowBox([3, 0, 1, 3.1, 0.1, 1.3]),
    ),
  );
  const { flames, burnt } = pieceFlames(piece);
  assert.equal(flames.length, 2, 'the candle and the brazier, each one fire');
  const [candle, brazier] = [...flames].sort((one, other) => one.at[0] - other.at[0]);
  assert.ok(candle && brazier);
  assert.deepEqual(
    candle.at.map((value) => Math.round(value * 1000) / 1000),
    [0, 0, 0.5],
  );
  assert.ok(Math.abs(candle.sizeM - 0.07) < 1e-6, 'as tall as its flame');
  assert.ok(Math.abs(brazier.at[2] - 1) < 1e-6 && Math.abs(brazier.sizeM - 0.4) < 1e-6, 'its tallest tongue');
  assert.equal(burnt.size, 6 * 4, "the four flames' triangles, and none of the glass's, the wax's or the coals'");
});

const wasm = await WebAssembly.compile(new Uint8Array(readFileSync(builtFile('client/public/room.wasm'))));

test("a dungeon's landmark burns the game's fire at each of its flames, where it stands, its glass still glowing", () => {
  // Every landmark of every style a candle's flame at (1, 1, 0.9) of its own frame and a lantern's glass by it; and
  // the same with its glass alone.
  const glass = glowBox([2, 1, 0.9, 2.2, 1.2, 1.2]);
  const packsOf = (landmark: readonly Written[]) =>
    new Map<StyleKey, ModulePack>(
      [...FULL_PACKS].map(([style, pack]) => {
        const modules = new Map(pack.modules);
        for (const name of pack.modules.keys())
          if (placedLandmarkNames.has(name)) modules.set(name, moduleOf(joined(name, ...landmark), style));
        return [style, { ...pack, modules }];
      }),
    );
  const [packs, glassOnly] = [packsOf([cone([1, 1, 0.9], 0.08, 0.012), glass]), packsOf([glass])];
  const glowingIn = (layout: DungeonLayout, dressing: Dressing) =>
    dungeonMesh(layout, [56, 2], dressing.lay, dressing)
      .parts.filter((part) => part.archive === COLOUR.glow)
      .reduce((sum, part) => sum + part.count / 3, 0);
  // Real dungeons whose landmarks stand on the top storey and 16 and 24 m under it.
  const layouts = (
    [
      [91_090_765, 'mines'],
      [40_757_908, 'halls'],
      [3_925_567_662, 'caverns'],
    ] as const
  ).map(([seed, style]) => askLayout(wasm, { seed, style, name: 'Lit' }));
  let landmarks = 0;
  for (const layout of layouts) {
    const dressing = dressingOf(layout, packs, 'temperate', propPlansOf(layout));
    const standing = storeyPlanes(layout).flatMap((plane) =>
      placedLandmarks(plane.layout).map((landmark) => ({ ...landmark, floor: plane.floor })),
    );
    landmarks += standing.length;
    assert.equal(dressing.flames.length, standing.length, `${layout.name}: a flame for each landmark`);
    for (const flame of dressing.flames) {
      assert.ok(Math.abs(flame.sizeM - 0.08) < 1e-5, 'sized to its flame');
      const under = standing.some(({ place, floor }) => {
        const [x, y, z] = placedPoint(place, [1, 1, 0.9]);
        return Math.hypot(flame.at[0] - x, flame.at[1] - y, flame.at[2] - z - floor) < 1e-5;
      });
      assert.ok(under, `${layout.name}: ${flame.at.join()} stands on a landmark's piece, raised to its storey's floor`);
    }
    const unlit = dressingOf(layout, glassOnly, 'temperate', propPlansOf(layout));
    assert.equal(unlit.flames.length, 0);
    assert.equal(
      glowingIn(layout, dressing),
      glowingIn(layout, unlit),
      `${layout.name}: the glass glows as before, no flame drawn solid`,
    );
  }
  assert.ok(landmarks >= 4, `${landmarks} landmarks seen`);
});
