// A great space's structures and sights as the page draws and lights them: its air one join from its roof to its
// floor, its great lights reaching across it from its doorways, its fires burning in their bowls, its stone standing
// inside the solids the rules lay, nothing in its landings or doorways, its water and its light falling where they
// land, and every style's colossus its own figure.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { meshBuilder } from '../models/model.ts';
import { colossusMesh } from './dungeonColossi.ts';
import { type Look, grandeurMesh } from './dungeonGrandeur.ts';
import { askLayout, type Box, type DungeonLayout, floorOf, type StyleKey } from './dungeonLayout.ts';
import type { SpaceLayout } from './dungeonPieces.ts';
import {
  burningOf,
  CELL_SPACE,
  cellWords,
  GREAT_FIRE,
  GREAT_FIRE_OVER_M,
  type Light,
  NearestLights,
  SIGHT_GLOW_KINDS,
  SPACE_MOOD,
} from './dungeonLight.ts';
import { DUNGEON_SHADER, MOST_LIGHTS } from './dungeonShaders.ts';
import { seenFrom, spaceAt, spacesOf, STOREY_BITS } from './dungeonSpaces.ts';
import { shownOf, SPECTACLE, spectacleQuads } from './dungeonSpectacle.ts';

const roomModule = (() => {
  try {
    return new WebAssembly.Module(readFileSync('client/public/room.wasm'));
  } catch {
    return null;
  }
})();

const STYLES = ['crypt', 'halls', 'sanctum', 'cells', 'caverns', 'mines', 'chalk', 'barrow'] as const;
/** Seed 11 lays Chasms, 2 Descents, 6 a Chasm and a Shaft, and 5 a Crossing, in every style. */
const SEEDS = [11, 2, 6, 5] as const;
const FIRST_SIGHT_GLOW = GREAT_FIRE;
const WINDOW_GLOW = FIRST_SIGHT_GLOW + 4;
const LOOK: Look = { wall: [1, 0], trim: [1, 4], floor: [1, 2], ceiling: [1, 3], water: [-9, 1] };
const NEAR = 1e-3;

type Point = readonly [number, number, number];
const layoutOf = (seed: number, style: StyleKey) => askLayout(roomModule!, { seed, style, name: '' });
const every = function* () {
  for (const style of STYLES) for (const seed of SEEDS) yield [style, seed, layoutOf(seed, style)] as const;
};
const plane = (layout: DungeonLayout) => layout.columns * layout.rows;
/** A doorway's cell's middle at a body's eyes. */
const eyeAt = (layout: DungeonLayout, cell: number): Point => {
  const [storey, flat] = [Math.floor(cell / plane(layout)), cell % plane(layout)];
  const [column, row] = [flat % layout.columns, Math.floor(flat / layout.columns)];
  return [(column + 0.5) * layout.cell, (row + 0.5) * layout.cell, floorOf(layout, storey) + 1.7];
};
const roomOf = (layout: DungeonLayout, space: SpaceLayout) => layout.rooms[space.floor]!;
const middleOf = (layout: DungeonLayout, space: SpaceLayout) => {
  const room = roomOf(layout, space);
  return [(room.x + room.width / 2) * layout.cell, (room.y + room.depth / 2) * layout.cell] as const;
};
/** A space's own sights' lights: those over its floor room. */
const sightLights = (layout: DungeonLayout, space: SpaceLayout, lights: readonly Light[]) => {
  const room = roomOf(layout, space);
  const first = layout.torches.length + layout.fixtures.length;
  return lights.filter((light) => {
    const kind = layout.glows[light.number - first]?.[3] ?? -1;
    const [column, row] = [light.at[0] / layout.cell, light.at[1] / layout.cell];
    const over = column > room.x && row > room.y && column < room.x + room.width && row < room.y + room.depth;
    return kind >= FIRST_SIGHT_GLOW && kind !== WINDOW_GLOW && over;
  });
};
const pointsOf = (mesh: ReturnType<typeof meshBuilder>): Point[] => {
  const { positions } = mesh.model();
  return Array.from({ length: positions.length / 3 }, (_unused, nth) => [
    positions[nth * 3]!,
    positions[nth * 3 + 1]!,
    positions[nth * 3 + 2]!,
  ]);
};
const inBox = ([x, y, z]: Point, box: Box, grown = NEAR) =>
  x >= box[0] - grown &&
  x <= box[2] + grown &&
  y >= box[1] - grown &&
  y <= box[3] + grown &&
  z >= box[4] - grown &&
  z <= box[5] + grown;
/** One space alone, drawing only the sights named. */
const alone = (layout: DungeonLayout, space: SpaceLayout, sights: Partial<NonNullable<SpaceLayout['sights']>>) => {
  const none = { piers: [], colossus: null, braziers: [], spectacle: null, vista: null };
  return { ...layout, spaces: [{ ...space, kind: 2, sights: { ...none, ...sights } }] };
};

test("a great space's air is one join from its roof to its floor, and its floor's lights reach its top", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  let checked = 0;
  for (const [style, seed, layout] of every()) {
    const spaces = spacesOf(layout);
    const lights = burningOf(layout);
    for (const space of layout.spaces ?? []) {
      const [x, y] = middleOf(layout, space);
      // A space is as deep as the dungeon: open from the top storey down to its floor room's.
      const [top, bottom] = [0, roomOf(layout, space).storey ?? 0];
      assert.ok(bottom > top, `${style} ${seed}: a space spans storeys`);
      const joins = (storey: number) =>
        Math.floor(spaceAt(layout, spaces, [x, y, floorOf(layout, storey) + 1]) / 2 ** STOREY_BITS);
      let shared = joins(bottom);
      for (let storey = top; storey < bottom; storey++) shared &= joins(storey);
      assert.notEqual(shared, 0, `${style} ${seed}: one join from storey ${top} to ${bottom}`);
      const high = spaceAt(layout, spaces, [x, y, floorOf(layout, top) + 2]);
      const low = sightLights(layout, space, lights).filter((light) => light.at[2] < floorOf(layout, bottom) + 4);
      for (const light of low) assert.ok(((light.space ?? 0) & high) !== 0, `${style} ${seed}: lit to its top`);
      checked += low.length;
    }
  }
  assert.ok(checked > 20, `floor lights checked: ${checked}`);
});

test("a great space's lights are its sights' own, reaching 14 to 24 m; a buried city's windows light their street", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const seen = new Set<number>();
  for (const [style, seed, layout] of every()) {
    const first = layout.torches.length + layout.fixtures.length;
    for (const light of burningOf(layout)) {
      const kind = layout.glows[light.number - first]?.[3] ?? -1;
      if (kind < FIRST_SIGHT_GLOW) continue;
      assert.equal(light.burning, SIGHT_GLOW_KINDS[kind - FIRST_SIGHT_GLOW], `${style} ${seed}: kind ${kind}`);
      const reach = light.burning.reach;
      assert.ok(kind === WINDOW_GLOW ? reach < 14 : reach >= 14 && reach <= 24, `${style} ${seed}: ${reach} m`);
      seen.add(kind);
    }
  }
  assert.deepEqual([...seen].sort(), [10, 11, 12, 13, 14], 'every sight kind is laid somewhere');
});

test('a great fire burns one flame in its bowl or basket, under its light', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  let braziers = 0;
  for (const [style, seed, layout] of every()) {
    const first = layout.torches.length + layout.fixtures.length;
    const fires = burningOf(layout).filter((light) => layout.glows[light.number - first]?.[3] === GREAT_FIRE);
    const boxes = (layout.spaces ?? []).flatMap((space) => space.sights?.braziers ?? []);
    for (const fire of fires) {
      assert.equal(fire.flames?.length, 1, `${style} ${seed}: one flame`);
      const [flame] = fire.flames!;
      const along = flame!.along ?? [0, 0, 0];
      const base: Point = [flame!.at[0] + along[0] / 2, flame!.at[1] + along[1] / 2, flame!.at[2]];
      assert.ok(Math.abs(base[2] - (fire.at[2] - GREAT_FIRE_OVER_M)) < NEAR, 'its fire under its light');
      assert.ok(Math.hypot(base[0] - fire.at[0], base[1] - fire.at[1]) < NEAR, 'its flame burns round its middle');
      const bowl = boxes.find((box) => inBox(base, box, 0.05));
      if (bowl) braziers += 1;
      else assert.equal(style, 'cells', `${style} ${seed}: a great fire stands in a brazier, or a cell's cresset`);
    }
  }
  assert.ok(braziers >= STYLES.length * 2, `fires in braziers: ${braziers}`);
});

test("from each doorway of a great space its sights' lights are seen, and some burn among the nearest", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  let doorways = 0;
  for (const [style, seed, layout] of every()) {
    const spaces = spacesOf(layout);
    const lights = burningOf(layout);
    const portal = { at: [0, 0, 0], number: 1 + Math.max(...lights.map((light) => light.number)) } as const;
    const picker = new NearestLights(lights, { ...portal, burning: { colour: [0, 0, 0], reach: 0, flicker: 0 } });
    for (const space of layout.spaces ?? []) {
      const own = sightLights(layout, space, lights);
      assert.ok(own.length > 0, `${style} ${seed}: its sights burn`);
      for (const cell of [space.entry, space.exit]) {
        const eye = eyeAt(layout, cell);
        const seen = seenFrom(layout, spaces, eye);
        for (const light of own) assert.ok(((light.space ?? 0) & seen) !== 0, `${style} ${seed}: seen from ${cell}`);
        const nearest = picker.nearest(eye, false, MOST_LIGHTS, seen);
        assert.ok(
          own.some((light) => nearest.includes(light)),
          `${style} ${seed}: one burns among the nearest from ${cell}`,
        );
        doorways += 1;
      }
    }
  }
  assert.ok(doorways >= STYLES.length * 5, `doorways: ${doorways}`);
});

test('a colossus, a great brazier and a pier stand inside the solids the rules lay for them', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const counted = { colossi: 0, braziers: 0, piers: 0 };
  for (const [style, seed, layout] of every())
    for (const space of layout.spaces ?? []) {
      const sights = space.sights!;
      const floor = floorOf(layout, roomOf(layout, space).storey ?? 0);
      if (sights.colossus) {
        const mesh = meshBuilder();
        colossusMesh(mesh, LOOK, sights.colossus, floor);
        const boxes = sights.colossus.parts.map((part) => part.box);
        for (const point of pointsOf(mesh))
          assert.ok(
            boxes.some((box) => inBox(point, box, 0.02)),
            `${style} ${seed} ${sights.colossus.figure}: ${point}`,
          );
        counted.colossi += 1;
      }
      if (sights.braziers.length) {
        const mesh = meshBuilder();
        grandeurMesh(mesh, alone(layout, space, { braziers: sights.braziers }));
        for (const point of pointsOf(mesh))
          assert.ok(
            sights.braziers.some((box) => inBox(point, box)),
            `${style} ${seed}: a brazier at ${point}`,
          );
        counted.braziers += sights.braziers.length;
      }
      for (const pier of sights.piers) {
        const mesh = meshBuilder();
        grandeurMesh(mesh, alone(layout, space, { piers: [pier] }));
        const [x, y] = [(pier.shaft[0] + pier.shaft[2]) / 2, (pier.shaft[1] + pier.shaft[3]) / 2];
        const stone = space.ledges.find((ledge) => x > ledge[0] && x < ledge[2] && y > ledge[1] && y < ledge[3]);
        const points = pointsOf(mesh);
        assert.ok(points.length > 0);
        for (const point of points) {
          assert.ok(point[2] >= floor - NEAR && point[2] <= (stone?.[4] ?? pier.shaft[5]) + NEAR, 'under its stone');
          const standing = inBox(point, pier.foot) || inBox(point, pier.shaft);
          assert.ok(
            standing || point[2] >= pier.shaft[5] - 3,
            `${style} ${seed}: an arch's stub springs from its head`,
          );
        }
        counted.piers += 1;
      }
    }
  assert.ok(counted.colossi > 10 && counted.braziers > 10 && counted.piers > 10, JSON.stringify(counted));
});

test("nothing stands in a great space's doorways or on its landings, and every space is drawn", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  for (const [style, seed, layout] of every()) {
    const mesh = meshBuilder();
    grandeurMesh(mesh, layout);
    const points = pointsOf(mesh);
    assert.ok(points.length > 100, `${style} ${seed}: its sights are drawn`);
    for (const space of layout.spaces ?? []) {
      const clear: Box[] = [space.entry, space.exit].map((cell) => {
        const [x, y, eyes] = eyeAt(layout, cell);
        const [half, feet] = [layout.cell / 2 - 0.05, eyes - 1.7];
        return [x - half, y - half, x + half, y + half, feet + 0.05, feet + 2.5];
      });
      for (const apron of [space.ledges[0], space.ledges.at(-1)])
        if (space.kind === 0 && apron)
          clear.push([apron[0], apron[1], apron[2], apron[3], apron[5] + 0.05, apron[5] + 2]);
      for (const box of clear)
        assert.ok(!points.some((point) => inBox(point, box, -NEAR)), `${style} ${seed}: clear at ${box.join(', ')}`);
    }
  }
});

test("a waterfall's sheet lands in its pool, and a shaft of light falls from its top to its foot", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const counted = { falls: 0, beams: 0 };
  for (const [style, seed, layout] of every())
    for (const shown of shownOf(layout)) {
      const quads = spectacleQuads([shown], [0, 0, 0]);
      const corners = (kind: number) =>
        quads.flatMap((quad) =>
          [0, 1, 2, 3].flatMap((nth) => (quad[nth * 8 + 3] === kind ? [quad.slice(nth * 8, nth * 8 + 3)] : [])),
        );
      if (shown.kind === 'falls') {
        const sheet = corners(SPECTACLE.sheet);
        const footing = sheet.filter((corner) => Math.abs(corner[2]! - shown.foot) < NEAR);
        assert.equal(footing.length, 2, `${style} ${seed}: its sheet reaches its foot`);
        const [x, y] = [(footing[0]![0]! + footing[1]![0]!) / 2, (footing[0]![1]! + footing[1]![1]!) / 2];
        const [poolX, poolY, radius] = shown.pool;
        assert.ok(Math.hypot(x - poolX, y - poolY) < radius, `${style} ${seed}: it falls into its pool`);
        assert.ok(Math.max(...sheet.map((corner) => corner[2]!)) === shown.top, 'from its cleft');
        assert.ok(corners(SPECTACLE.mist).length > 0 && corners(SPECTACLE.rings).length > 0, 'foam and mist');
        counted.falls += 1;
      } else {
        const beam = corners(SPECTACLE.beam).map((corner) => corner[2]!);
        assert.deepEqual([Math.min(...beam), Math.max(...beam)], [shown.foot, shown.top], `${style} ${seed}`);
        assert.equal(corners(SPECTACLE.pool).length, 4, 'its pool of light');
        counted.beams += 1;
      }
    }
  assert.ok(counted.falls >= 4 && counted.beams >= 10, JSON.stringify(counted));
});

test("a great space's faint light is brighter, in its cells' words and in the shader's mood alike", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = layoutOf(2, 'crypt');
  const words = cellWords(layout);
  const space = layout.spaces![0]!;
  const room = roomOf(layout, space);
  const cellOf = (column: number, row: number, storey: number) =>
    storey * plane(layout) + row * layout.columns + column;
  const inside = [0, room.storey ?? 0].map((storey) => cellOf(room.x + 2, room.y + 2, storey));
  const outside = cellOf(Math.floor(layout.arrival.x / layout.cell), Math.floor(layout.arrival.y / layout.cell), 0);
  for (const cell of inside) assert.ok((words[cell]! & CELL_SPACE) !== 0, `cell ${cell} in the space`);
  assert.equal(words[outside]! & CELL_SPACE, 0, 'the arrival lies in none');
  const wgsl = /fn mood_at\([\s\S]*?\n\}/.exec(DUNGEON_SHADER)?.[0] ?? '';
  const script = wgsl
    .replace(/fn (\w+)\(([^)]*)\) -> \w+ \{/, (_whole, name: string, params: string) => {
      return `function ${name}(${params.replace(/: \w+/g, '')}) {`;
    })
    .replace(/if (.*?) \{/g, 'if ($1) {')
    .replace(/\blet /g, 'const ')
    .replace(/(\d)u\b/g, '$1');
  assert.ok(script.includes('function mood_at'));
  const moods = Array.from({ length: 8 }, (_unused, look) => ({ rgb: look + 1 }));
  for (const cell of [...inside, outside]) {
    const shaded = runInNewContext(`${script}\nmood_at(0, 0)`, {
      cell_at: () => cell,
      cell_looks: words,
      view: { moods },
      select: (otherwise: number, chosen: number, which: boolean) => (which ? chosen : otherwise),
      min: Math.min,
      CELL_SPACE,
      SPACE_MOOD,
    }) as number;
    const look = Math.min(words[cell]! & (CELL_SPACE - 1), 7);
    const fill = (words[cell]! & CELL_SPACE) !== 0 ? SPACE_MOOD : 1;
    assert.ok(Math.abs(shaded - (look + 1) * fill) < NEAR, `cell ${cell}`);
  }
});

test("every style's colossus is its own figure, drawn as none of the others", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const colossi = STYLES.flatMap((style) =>
    (layoutOf(6, style).spaces ?? []).flatMap((space) => (space.sights?.colossus ? [space.sights.colossus] : [])),
  );
  const figures = [...new Set(colossi.map((colossus) => colossus.figure))];
  assert.equal(figures.length, 7, figures.join(', '));
  const base = colossi[0]!;
  const drawn = figures.map((figure) => {
    const mesh = meshBuilder();
    colossusMesh(mesh, LOOK, { ...base, figure }, base.parts[0]!.box[4]);
    return Array.from(mesh.model().positions, (value) => value.toFixed(3)).join(',');
  });
  assert.equal(new Set(drawn).size, figures.length, 'no two figures drawn alike');
});
