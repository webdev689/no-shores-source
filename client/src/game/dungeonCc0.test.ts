// The owner's CC0 picks as the page wears them over the pieces the rules lay (`dungeonCc0*.ts`): each pick it asks
// for is in the pack and laid somewhere, each lies inside the box it dresses and turns its front where its piece
// faces, a drawn-only one stands clear of every ledge, the floor's walk and every doorway, a dungeon with no pack is
// drawn as it was, and a great space, a room or a chamber adds few enough triangles to the frame. The pack is a
// build's where DUNGEON_MODULES names its folder, else eggs of the picks' sizes (`CC0_EGG_PACK`).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { meshBuilder, type MeshBuilder } from '../models/model.ts';
import { BREAKABLE, CRUMBLE_S } from './dungeonBreakables.ts';
import { type Cc0, cc0Pictures, type Motion } from './dungeonCc0.ts';
import { cc0ChamberCandles, cc0ChamberPick } from './dungeonCc0Chambers.ts';
import { cc0Leaning } from './dungeonCc0Rooms.ts';
import { CC0_SPACE_TRIANGLES, cc0Column, type Worn } from './dungeonCc0Sights.ts';
import { FLAME } from './dungeonChamberShapes.ts';
import { chamberMesh } from './dungeonChambers.ts';
import { cellAt, comingMesh, RUBBLE } from './dungeonCollapses.ts';
import { worksCrossing } from './dungeonCrossings.ts';
import { muralMesh, statueMesh } from './dungeonDress.ts';
import { grandeurMesh } from './dungeonGrandeur.ts';
import { askLayout, type Box, type DungeonLayout, floorOf, ROCK, type StyleKey } from './dungeonLayout.ts';
import { type ModulePack, partPicture, readModulePack } from './dungeonModules.ts';
import { CC0_EGG_PACK, EGG_FRONT_PART } from './dungeonPacks.test.ts';
import type { SpaceLayout } from './dungeonPieces.ts';
import { relicsMesh } from './dungeonRelics.ts';
import { rubbleMesh } from './dungeonRubble.ts';
import { sideWay } from './dungeonShapes.ts';
import kits from '../../../content/dungeon/kits.json' with { type: 'json' };

type Point = readonly [number, number, number];
const roomModule = (() => {
  try {
    return new WebAssembly.Module(readFileSync('client/public/room.wasm'));
  } catch {
    return null;
  }
})();
/** A build's pack where DUNGEON_MODULES names its --out folder, else the eggs. */
const PACK: ModulePack = (() => {
  const folder = process.env.DUNGEON_MODULES;
  if (!folder) return CC0_EGG_PACK;
  const bytes = readFileSync(`${folder}/cc0.modules`);
  return readModulePack(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
})();
const ready = (context: { skip: (why: string) => void }) => {
  if (!roomModule) context.skip('room.wasm is not built: run `npm run wasm`');
  return Boolean(roomModule);
};

const STYLES = ['crypt', 'halls', 'sanctum', 'cells', 'caverns', 'mines', 'chalk', 'barrow'] as const;
/** Twelve dungeons of each style: seeds 1, 2 and 5 lay a Chasm, a Descent and a Shaft, the rest more rooms. */
const LAYOUTS: readonly (readonly [StyleKey, number, DungeonLayout])[] = roomModule
  ? STYLES.flatMap((style) =>
      Array.from({ length: 12 }, (_unused, nth) => {
        const seed = nth + 1;
        return [style, seed, askLayout(roomModule, { seed, style, name: '' })] as const;
      }),
    )
  : [];
const cc0Of = (pack: ModulePack): Cc0 => ({ pack, climate: 'temperate' });
/** A pack with none of the picks: every piece asks for its own and is drawn as it was. */
const EMPTY: ModulePack = { style: 'cc0', modules: new Map() };

const pointsOf = (mesh: MeshBuilder): Point[] => {
  const { positions } = mesh.model();
  return Array.from({ length: positions.length / 3 }, (_unused, nth) => [
    positions[nth * 3]!,
    positions[nth * 3 + 1]!,
    positions[nth * 3 + 2]!,
  ]);
};
const drawn = (lay: (mesh: MeshBuilder) => void) => {
  const mesh = meshBuilder();
  lay(mesh);
  return mesh;
};
const triangles = (mesh: MeshBuilder) => mesh.model().indices.length / 3;
const inBox = ([x, y, z]: Point, box: Box, grown: number) =>
  x >= box[0] - grown &&
  x <= box[2] + grown &&
  y >= box[1] - grown &&
  y <= box[3] + grown &&
  z >= box[4] - grown &&
  z <= box[5] + grown;
const boundsOf = (points: readonly Point[]): Box => [
  Math.min(...points.map((point) => point[0])),
  Math.min(...points.map((point) => point[1])),
  Math.max(...points.map((point) => point[0])),
  Math.max(...points.map((point) => point[1])),
  Math.min(...points.map((point) => point[2])),
  Math.max(...points.map((point) => point[2])),
];
/** Each collapse and rubble of a dungeon as drawn `seconds` after it broke (null standing). */
const breaking = (layout: DungeonLayout, seconds: number | null) =>
  (layout.breakables ?? []).flatMap(([kind, solid, prop], index) => {
    // A Crossing's levers, wheel and flood wear no pick (`dungeonCrossings.ts` draws them).
    if (kind < RUBBLE || worksCrossing(kind)) return [];
    const fallen = seconds === null ? null : Math.min(1, seconds / CRUMBLE_S);
    return [{ kind, solid: solid as Box, index, fallen, ...(kind > RUBBLE ? { prop } : {}) }];
  });
/** Everything in a dungeon that may wear a pick, drawn with `cc0`: its great spaces, its chamber, its murals and
 *  statues, and what comes down standing, falling and lying, as one mesh; and its relics turned two ways. */
function everything(layout: DungeonLayout, cc0: Cc0 | null) {
  const mesh = drawn((into) => {
    grandeurMesh(into, layout, cc0);
    chamberMesh(into, layout, [67, 0], cc0);
    for (const mural of layout.murals ?? []) muralMesh(into, layout, mural, 0, cc0);
    for (const statue of layout.statues ?? []) statueMesh(into, layout, statue, 0, cc0);
    for (const seconds of [null, 0.3, 0.7, CRUMBLE_S])
      for (const shown of breaking(layout, seconds))
        if (shown.kind === RUBBLE) rubbleMesh(into, layout, shown, cc0);
        else comingMesh(into, layout, shown, [67, 0], cc0);
  }).model();
  return [mesh, ...[0, 37].map((step) => relicsMesh(layout, step, cc0))] as const;
}
const countOf = (models: ReturnType<typeof everything>) =>
  models.reduce((sum, model) => sum + (model?.indices.length ?? 0) / 3, 0);
/** Whether two lists of numbers are the same, told without a diff as long as a dungeon's mesh. */
const sameOf = (one: ArrayLike<number> | undefined, two: ArrayLike<number> | undefined): boolean =>
  one?.length === two?.length && Array.from(one ?? []).every((value, nth) => value === two?.[nth]);

test('every pick the page asks for is in the pack and its kits, and each is laid in some dungeon', (context) => {
  if (!ready(context)) return;
  const asked = new Set<string>();
  const modules = new Map(PACK.modules);
  const get = modules.get.bind(modules);
  modules.get = (name: string) => {
    asked.add(name);
    return get(name);
  };
  for (const [, , layout] of LAYOUTS) everything(layout, cc0Of({ style: 'cc0', modules }));
  for (const name of asked) {
    assert.ok(PACK.modules.has(name), `${name} is not in the pack`);
    assert.ok(name in kits.cc0.modules, `${name} is not in the kits`);
  }
  // Each pick the page wears, reached by these dungeons' pieces.
  for (const name of [
    'cc0.colossus.fallen',
    'cc0.colossus.head',
    'cc0.colossus.standing',
    'cc0.bridge.pier',
    'cc0.bridge.span',
    'cc0.bridge.stone',
    'cc0.bridge.rope',
    'cc0.crystal.2',
    'cc0.cave.3',
    'cc0.relief.slab',
    'cc0.relief.ogre',
    'cc0.relief.aurochs',
    'cc0.statue.kneeling',
    'cc0.statue.demon',
    'cc0.relic.1',
    'cc0.relic.2',
    'cc0.mill.wheel',
    'cc0.gear.broken',
    'cc0.chandelier.ring',
    'cc0.chain.coil',
    'cc0.pillar.segment',
    'cc0.pillar.broken',
    'cc0.wall.ruin',
    'cc0.mine.scaffold',
    'cc0.rubble.1',
    'cc0.chapel.altar',
    'cc0.candles',
    'cc0.mine.cart',
    'cc0.mine.winch',
    'cc0.mine.hoist',
    'cc0.mine.lantern',
  ])
    assert.ok(asked.has(name), `${name} is never asked for`);
});

test('with no pack, or a pack lacking every pick, a dungeon is drawn as it was; with the pack it wears them', (context) => {
  if (!ready(context)) return;
  let worn = 0;
  for (const [style, seed, layout] of LAYOUTS) {
    const plain = everything(layout, null);
    const lacking = everything(layout, cc0Of(EMPTY));
    plain.forEach((model, nth) => {
      assert.ok(sameOf(lacking[nth]?.positions, model?.positions), `${style} ${seed}: its points moved`);
      assert.ok(sameOf(lacking[nth]?.indices, model?.indices), `${style} ${seed}: its corners changed`);
      assert.deepEqual(lacking[nth]?.parts, model?.parts, `${style} ${seed}`);
    });
    if (countOf(everything(layout, cc0Of(PACK))) !== countOf(plain)) worn += 1;
  }
  assert.ok(worn > LAYOUTS.length / 2, `the pack is worn in ${worn} of ${LAYOUTS.length}`);
});

/** How far a worn piece may stand past the box it dresses (m): the clamp keeps it inside, so only rounding. */
const FIT_M = 0.01;

test("each room's pick lies inside the box it dresses", (context) => {
  if (!ready(context)) return;
  const cc0 = cc0Of(PACK);
  const counted = { murals: 0, statues: 0, relics: 0, collapses: 0, rubble: 0 };
  for (const [style, seed, layout] of LAYOUTS) {
    for (const mural of layout.murals ?? []) {
      const [plain, worn] = [null, cc0].map((each) => drawn((mesh) => muralMesh(mesh, layout, mural, 0, each)));
      if (triangles(worn!) === triangles(plain!)) continue;
      // A relief stands no further out than the sconces' shelves, inside the panel's frame.
      const bounds = boundsOf(pointsOf(plain!));
      for (const point of pointsOf(worn!)) assert.ok(inBox(point, bounds, FIT_M), `${style} ${seed} mural ${point}`);
      counted.murals += 1;
    }
    for (const statue of layout.statues ?? []) {
      const worn = drawn((mesh) => statueMesh(mesh, layout, statue, 0, cc0));
      const [minX, minY, maxX, maxY, top] = statue.solid;
      const box: Box = [minX, minY, maxX, maxY, statue.at[2], top];
      const plain = drawn((mesh) => statueMesh(mesh, layout, statue, 0));
      if (triangles(worn) === triangles(plain)) continue;
      for (const point of pointsOf(worn)) assert.ok(inBox(point, box, FIT_M), `${style} ${seed} statue ${point}`);
      counted.statues += 1;
    }
    for (const step of [0, 29, 77]) {
      const [plain, worn] = [relicsMesh(layout, step), relicsMesh(layout, step, cc0)];
      if (!worn || worn.indices.length === plain?.indices.length) continue;
      const points = Array.from({ length: worn.positions.length / 3 }, (_unused, nth): Point => [
        worn.positions[nth * 3]!,
        worn.positions[nth * 3 + 1]!,
        worn.positions[nth * 3 + 2]!,
      ]);
      // A relic within its plinth's square across, from its top to 0.4 m over it; a wheel is the wheels' test's.
      const near = ([pointX, pointY, pointZ]: Point) =>
        (layout.relics ?? []).some(({ at: [x, y, z] }) => {
          const across = Math.hypot(pointX - x, pointY - y);
          return across <= 0.31 + FIT_M && pointZ >= z - FIT_M && pointZ <= z + 0.4 + FIT_M;
        });
      const wheels = (layout.spaces ?? []).filter((space) => space.sights?.spectacle?.kind === 'falls');
      if (wheels.length === 0) for (const point of points) assert.ok(near(point), `${style} ${seed} relic ${point}`);
      counted.relics += 1;
    }
    for (const shown of breaking(layout, null)) {
      const plain = drawn((mesh) =>
        shown.kind === RUBBLE ? rubbleMesh(mesh, layout, shown) : comingMesh(mesh, layout, shown, [67, 0]),
      );
      const lay = (seconds: number | null) =>
        drawn((mesh) => {
          const now = { ...shown, fallen: seconds === null ? null : Math.min(1, seconds / CRUMBLE_S) };
          if (shown.kind === RUBBLE) rubbleMesh(mesh, layout, now, cc0);
          else comingMesh(mesh, layout, now, [67, 0], cc0);
        });
      const [standing, lying] = [pointsOf(lay(null)), pointsOf(lay(CRUMBLE_S))];
      if (shown.kind === RUBBLE) {
        if (standing.length === pointsOf(plain).length) continue;
        for (const point of standing) assert.ok(inBox(point, shown.solid, FIT_M), `${style} ${seed} rubble ${point}`);
        // Cleared, it lies low and in the corridor's open cells (a point on a cell's face taken just inside it).
        const middle = [(shown.solid[0] + shown.solid[2]) / 2, (shown.solid[1] + shown.solid[3]) / 2] as const;
        const inward = (value: number, toward: number) => value + Math.sign(toward - value) * 0.02;
        for (const point of lying) {
          assert.ok(point[2] <= shown.solid[4] + 0.25 + FIT_M, `${style} ${seed} rubble lies at ${point}`);
          const cell = cellAt(layout, [inward(point[0], middle[0]), inward(point[1], middle[1]), point[2]]);
          assert.notEqual(layout.cells[cell] ?? ROCK, ROCK, `${style} ${seed} rubble in rock at ${point}`);
        }
        counted.rubble += 1;
        continue;
      }
      const collapse = layout.collapses![shown.prop!]!;
      // A leaning wall's and a scaffold's head leans out past their foot, as drawn procedurally.
      const spare = collapse.kind === BREAKABLE.masonry || collapse.kind === BREAKABLE.scaffold ? 0.3 : FIT_M;
      const across = ([x, y]: Point, box: Box) =>
        Math.hypot(Math.max(box[0] - x, x - box[2], 0), Math.max(box[1] - y, y - box[3], 0));
      const leant = Math.max(...standing.map((point) => across(point, collapse.box)));
      assert.ok(
        leant <= spare,
        `${style} ${seed} ${collapse.kind} stands ${leant} m out, worn ${standing.length !== pointsOf(plain).length}`,
      );
      const ground = collapse.crushed[4];
      for (const point of lying) {
        assert.ok(across(point, collapse.crushed) <= 0.02, `${style} ${seed} ${collapse.kind} lies off its floor`);
        assert.ok(point[2] >= ground - 0.05 && point[2] <= ground + 1, `${style} ${seed} ${collapse.kind} lies high`);
      }
      counted.collapses += 1;
    }
  }
  const { murals, statues, relics, collapses, rubble } = counted;
  assert.ok(murals > 20 && statues > 0 && relics > 10 && collapses > 20 && rubble > 10, JSON.stringify(counted));
});

test("each great space's pick lies inside the solid the rules lay for it", (context) => {
  if (!ready(context)) return;
  const cc0 = cc0Of(PACK);
  const counted = { colossi: 0, piers: 0, gears: 0, columns: 0 };
  for (const [style, seed, layout] of LAYOUTS)
    for (const space of layout.spaces ?? []) {
      const sights = space.sights!;
      const alone = (only: Partial<NonNullable<SpaceLayout['sights']>>) => {
        const none = { piers: [], colossus: null, braziers: [], spectacle: null, vista: null };
        return { ...layout, spaces: [{ ...space, kind: 2, sights: { ...none, ...only } }] };
      };
      if (sights.vista?.kind === 'city') {
        // What the picks add to a buried city stands in a colonnade, from its platform's top (0.4 m over the floor)
        // no higher than a broken column breaks: three quarters of the way to its top.
        const city = alone({ vista: sights.vista });
        const [plain, worn] = [null, cc0].map((each) => pointsOf(drawn((mesh) => grandeurMesh(mesh, city, each))));
        const before = new Set(plain!.map((point) => point.join()));
        const stand = floorOf(layout, layout.rooms[space.floor]?.storey ?? 0) + 0.4;
        const colonnades = sights.vista.buildings.flatMap(([kind, [west, north, east, south], top]): Box[] =>
          kind === 'colonnade' ? [[west, north, east, south, stand, stand + (top - stand) * 0.75]] : [],
        );
        const added = worn!.filter((point) => !before.has(point.join()));
        for (const point of added)
          assert.ok(
            colonnades.some((box) => inBox(point, box, FIT_M)),
            `${style} ${seed}: a column at ${point}`,
          );
        if (added.length > 0) counted.columns += 1;
      }
      if (sights.colossus) {
        const [plain, worn] = [null, cc0].map((each) =>
          drawn((mesh) => grandeurMesh(mesh, alone({ colossus: sights.colossus }), each)),
        );
        if (triangles(worn!) === triangles(plain!)) continue;
        const boxes = sights.colossus.parts.map((part) => part.box);
        // The engine's broken gear stands on its plinth's top, beside its feet.
        const plinth = boxes[0]!;
        const gear: Box = [plinth[0], plinth[1], plinth[2], plinth[3], plinth[5], plinth[5] + 1.4];
        for (const point of pointsOf(worn!))
          assert.ok(
            boxes.some((box) => inBox(point, box, FIT_M)) || inBox(point, gear, FIT_M),
            `${style} ${seed} ${sights.colossus.figure} ${point}`,
          );
        counted.colossi += 1;
        if (sights.colossus.figure === 'engine') counted.gears += 1;
      }
      for (const pier of sights.piers) {
        const worn = drawn((mesh) => grandeurMesh(mesh, alone({ piers: [pier] }), cc0));
        for (const point of pointsOf(worn)) {
          const standing = inBox(point, pier.foot, FIT_M) || inBox(point, pier.shaft, FIT_M);
          assert.ok(standing || point[2] >= pier.shaft[5] - 3, `${style} ${seed}: a pier at ${point}`);
        }
        counted.piers += 1;
      }
    }
  const { colossi, piers, gears, columns } = counted;
  assert.ok(colossi > 10 && piers > 10 && gears > 0 && columns > 0, JSON.stringify(counted));
});

/** A space's floor's walk as the rules lay it (crates/dungeon/src/sights.rs `floor_walk`): from the cell inside its
 *  floor's doorway to its middle, and on to the floor out before its lowest ledge from each wall that ledge stands
 *  against. A Chasm's floor has none. */
function walkOf(layout: DungeonLayout, space: SpaceLayout): [readonly [number, number], readonly [number, number]][] {
  const room = layout.rooms[space.floor]!;
  const cell = layout.cell;
  const interior = [room.x * cell, room.y * cell, (room.x + room.width) * cell, (room.y + room.depth) * cell];
  const middle = [(interior[0]! + interior[2]!) / 2, (interior[1]! + interior[3]!) / 2] as const;
  const [door, ledge] = space.kind === 1 ? [space.exit, space.ledges.at(-1)] : [space.entry, space.ledges[0]];
  if (space.kind === 0 || !ledge) return [];
  const plane = layout.columns * layout.rows;
  const inner = [0, 1, 2, 3]
    .map((side) => sideWay(side))
    .map(([east, south]) => door + east + south * layout.columns)
    .find((next) => next >= 0 && layout.cells[next] === space.floor);
  if (inner === undefined) return [];
  const centre = (number: number) =>
    [
      ((number % plane) % layout.columns) * cell + cell / 2,
      Math.floor((number % plane) / layout.columns) * cell + cell / 2,
    ] as const;
  const walk: [readonly [number, number], readonly [number, number]][] = [[centre(inner), middle]];
  const touches = (one: number, two: number) => (Math.abs(one - two) < 1e-6 ? 1 : 0);
  const outs = [
    [touches(ledge[0], interior[0]!) - touches(ledge[2], interior[2]!), 0],
    [0, touches(ledge[1], interior[1]!) - touches(ledge[3], interior[3]!)],
  ] as const;
  for (const [outX, outY] of outs) {
    if (outX === 0 && outY === 0) continue;
    const face = (low: number, high: number, toward: number) => (toward > 0 ? high : low);
    const spotX = outX === 0 ? (ledge[0] + ledge[2]) / 2 : face(ledge[0], ledge[2], outX) + outX * 1.5;
    const spotY = outY === 0 ? (ledge[1] + ledge[3]) / 2 : face(ledge[1], ledge[3], outY) + outY * 1.5;
    walk.push([middle, [spotX, spotY]]);
  }
  return walk;
}

/** Whether a point lies over or under a box, seen from above. */
const over = ([x, y]: Point, box: Box) => x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3];
/** How far a point lies from a stretch of the walk, across (m). */
const fromStretch = ([x, y]: Point, [[fromX, fromY], [toX, toY]]: readonly [readonly number[], readonly number[]]) => {
  const [alongX, alongY] = [toX! - fromX!, toY! - fromY!];
  const share = Math.min(
    1,
    Math.max(0, ((x - fromX!) * alongX + (y - fromY!) * alongY) / (alongX ** 2 + alongY ** 2 || 1)),
  );
  return Math.hypot(x - fromX! - alongX * share, y - fromY! - alongY * share);
};

test('a mill wheel turns under its waterfall clear of every ledge, the floor’s walk and every doorway', (context) => {
  if (!ready(context)) return;
  const cc0 = cc0Of(PACK);
  let wheels = 0;
  for (const [style, seed, layout] of LAYOUTS)
    for (const space of layout.spaces ?? []) {
      const falls = space.sights?.spectacle;
      if (falls?.kind !== 'falls') continue;
      const only = { ...layout, relics: [], spaces: [space] };
      for (const step of [0, 13, 61]) {
        const model = relicsMesh(only, step, cc0);
        if (!model) continue;
        const points = Array.from({ length: model.positions.length / 3 }, (_unused, nth): Point => [
          model.positions[nth * 3]!,
          model.positions[nth * 3 + 1]!,
          model.positions[nth * 3 + 2]!,
        ]);
        const [wayX, wayY] = sideWay(falls.wall);
        const middle = [(falls.from[0] + falls.to[0]) / 2, (falls.from[1] + falls.to[1]) / 2] as const;
        for (const point of points) {
          // Under its sheet: out from its wall no further than it falls, along it no further than it is wide.
          const out = -((point[0] - middle[0]) * wayX + (point[1] - middle[1]) * wayY);
          const along = Math.abs((point[0] - middle[0]) * wayY - (point[1] - middle[1]) * wayX);
          assert.ok(
            out >= -FIT_M && out <= 2.4 + FIT_M && along <= 1.2,
            `${style} ${seed}: ${out} out, ${along} along`,
          );
          assert.ok(point[2] >= falls.foot - 0.1 - FIT_M, `${style} ${seed}: under its floor`);
          for (const ledge of space.ledges) assert.ok(!over(point, ledge), `${style} ${seed}: under a ledge`);
          for (const stretch of walkOf(layout, space))
            assert.ok(fromStretch(point, stretch) > 0.5, `${style} ${seed}: on the floor's walk`);
          for (const door of [space.entry, space.exit]) {
            const plane = layout.columns * layout.rows;
            const [x, y] = [
              ((door % plane) % layout.columns) * layout.cell,
              Math.floor((door % plane) / layout.columns) * layout.cell,
            ];
            const doorway: Box = [x, y, x + layout.cell, y + layout.cell, 0, 0];
            assert.ok(!over(point, doorway), `${style} ${seed}: in a doorway`);
          }
        }
        wheels += 1;
      }
    }
  assert.ok(wheels > 0, 'some mines waterfall turns a wheel');
});

/** The most triangles the picks may add to a great space, a room or a chamber. */
const MOST_ADDED = 40_000;
/** The chambers' pieces that wear a pick: the pews, the headframe, the hull and the gaol's would not read whole. */
const CHAMBER_WORN = ['altar', 'cage', 'cart', 'lantern', 'post', 'winch'];

test("each chamber piece's pick lies inside its box, and only the pieces it suits wear one", (context) => {
  if (!ready(context)) return;
  const cc0 = cc0Of(PACK);
  const worn = new Map<string, number>();
  for (const [style, seed, layout] of LAYOUTS)
    for (const piece of layout.chamber?.pieces ?? []) {
      const mesh = meshBuilder();
      if (!cc0ChamberPick(mesh, cc0, piece, [0, 4])) continue;
      const points = pointsOf(mesh);
      assert.ok(points.length > 0, `${style} ${seed} ${piece.kind} laid`);
      for (const point of points) assert.ok(inBox(point, piece.box, FIT_M), `${style} ${seed} ${piece.kind} ${point}`);
      worn.set(piece.kind, (worn.get(piece.kind) ?? 0) + 1);
    }
  assert.deepEqual([...worn.keys()].sort(), CHAMBER_WORN, JSON.stringify([...worn]));
});

test('with no pack a chamber is drawn as it was; with it all but the gaol wear picks, 40,000 at most', (context) => {
  if (!ready(context)) return;
  const kinds = new Set<string>();
  for (const [style, seed, layout] of LAYOUTS) {
    const chamber = layout.chamber;
    if (!chamber) continue;
    const [plain, lacking, worn] = [null, cc0Of(EMPTY), cc0Of(PACK)].map((each) =>
      drawn((mesh) => chamberMesh(mesh, layout, [67, 0], each)).model(),
    );
    for (const key of ['positions', 'indices', 'parts'] as const)
      assert.deepEqual(lacking![key], plain![key], `${style} ${seed} ${chamber.kind} ${key}`);
    const added = (worn!.indices.length - plain!.indices.length) / 3;
    assert.equal(added !== 0, chamber.kind !== 'gaol', `${style} ${seed} ${chamber.kind} adds ${added}`);
    assert.ok(added <= MOST_ADDED, `${style} ${seed} ${chamber.kind} adds ${added}`);
    kinds.add(chamber.kind);
  }
  assert.deepEqual([...kinds].sort(), ['chapel', 'gaol', 'pit', 'ship']);
});

test('a great space or a room adds no more than 40,000 triangles wearing the picks', (context) => {
  if (!ready(context)) return;
  const cc0 = cc0Of(PACK);
  const most = { space: 0, room: 0 };
  for (const [style, seed, layout] of LAYOUTS) {
    for (const space of layout.spaces ?? []) {
      const alone = { ...layout, spaces: [space] };
      const [plain, worn] = [null, cc0].map((each) => triangles(drawn((mesh) => grandeurMesh(mesh, alone, each))));
      const added = worn! - plain!;
      most.space = Math.max(most.space, added);
      assert.ok(added <= MOST_ADDED, `${style} ${seed} space ${space.kind} adds ${added}`);
    }
    for (let room = 0; room < layout.rooms.length; room++) {
      const here = <Each extends { readonly room: number }>(list?: readonly Each[]) =>
        (list ?? []).filter((each) => each.room === room);
      const ofRoom = {
        ...layout,
        murals: here(layout.murals),
        statues: here(layout.statues),
        relics: here(layout.relics),
        collapses: layout.collapses,
        spaces: [],
      };
      const lay = (each: Cc0 | null) =>
        (relicsMesh(ofRoom, 0, each)?.indices.length ?? 0) / 3 +
        triangles(
          drawn((mesh) => {
            for (const mural of ofRoom.murals) muralMesh(mesh, layout, mural, 0, each);
            for (const statue of ofRoom.statues) statueMesh(mesh, layout, statue, 0, each);
            for (const shown of breaking(layout, null)) {
              const collapse = shown.prop === undefined ? undefined : layout.collapses?.[shown.prop];
              const inRoom = collapse
                ? collapse.room === room
                : layout.cells[cellAt(layout, [shown.solid[0], shown.solid[1], shown.solid[4]])] === room;
              if (!inRoom) continue;
              if (shown.kind === RUBBLE) rubbleMesh(mesh, layout, shown, each);
              else comingMesh(mesh, layout, shown, [67, 0], each);
            }
          }),
        );
      const added = lay(cc0) - lay(null);
      most.room = Math.max(most.room, added);
      assert.ok(added <= MOST_ADDED, `${style} ${seed} room ${room} adds ${added}`);
    }
  }
  context.diagnostic(`most added: ${JSON.stringify(most)}`);
  assert.ok(most.space > 0 && most.room > 0, JSON.stringify(most));
});

test('a scaffold wears the timber pier in the mines alone; elsewhere it is drawn as it was', () => {
  const still: Motion = { origin: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  const piered = STYLES.filter((style) =>
    cc0Leaning(meshBuilder(), cc0Of(PACK), false, [style, { set: 0, wall: 0 }], still, [
      [0, 0, 0],
      [1, 1, 2],
    ]),
  );
  assert.deepEqual(piered, ['mines']);
});

test("a buried city's broken column is the broken pillar as thick as its foot, whole or cut clean at a course", () => {
  const cc0 = cc0Of(PACK);
  const worn: Worn = {
    pictureOf: cc0Pictures(cc0, { set: 0, wall: 0 }),
    raw: [0, 0],
    budget: { left: CC0_SPACE_TRIANGLES },
  };
  const heights = new Set<string>();
  // A colonnade's columns are 0.84 m across over a foot 1 m wide, and break from 0.8 m to 4.2 m over its platform.
  for (const head of [0.3, 0.8, 1.2, 1.8, 2.6, 3.4, 4.2]) {
    const box: Box = [9.5, 19.5, 10.5, 20.5, 1, 1 + head];
    const mesh = meshBuilder();
    if (!cc0Column(mesh, cc0, box, worn)) {
      assert.ok(head < 1, `a column ${head} m tall wears the pick`);
      continue;
    }
    const points = pointsOf(mesh);
    for (const point of points) assert.ok(inBox(point, box, FIT_M), `${head} m: ${point}`);
    const [west, north, east, south, low, high] = boundsOf(points);
    assert.ok(Math.max(east - west, south - north) > 0.98, `${head} m: as thick as its foot`);
    assert.ok(high - low > head / 2, `${head} m: ${high - low} m tall`);
    heights.add((high - low).toFixed(2));
  }
  assert.equal(heights.size, 3, `whole, or cut at one of its two courses: ${[...heights]}`);
});

test('each pick turns its front where its piece faces: a chamber piece, a candlestick and a statue', (context) => {
  if (!ready(context)) return;
  // The eggs' fronts are marked, a build's picks' are not.
  const cc0 = cc0Of(CC0_EGG_PACK);
  const front = partPicture(EGG_FRONT_PART, { set: 0, wall: 0 }, 'temperate').join();
  /** The way across from a laid pick's middle to its front's middle, none where it shows no front. */
  const facing = (mesh: MeshBuilder): readonly [number, number] | null => {
    const { positions, indices, parts } = mesh.model();
    const middle = (corners: readonly number[]) =>
      [0, 1].map((axis) => corners.reduce((sum, vertex) => sum + positions[vertex * 3 + axis]!, 0) / corners.length);
    const marked = parts.filter((part) => [part.archive, part.record].join() === front);
    const fronts = marked.flatMap((part) => [...indices.subarray(part.start, part.start + part.count)]);
    if (fronts.length === 0) return null;
    const [[frontX, frontY], [x, y]] = [middle(fronts), middle([...indices])];
    const length = Math.hypot(frontX! - x!, frontY! - y!);
    return [(frontX! - x!) / length, (frontY! - y!) / length];
  };
  const faces = (mesh: MeshBuilder, [east, south]: readonly [number, number], what: string) => {
    const way = facing(mesh);
    assert.ok(way && way[0] * east + way[1] * south > 0.9, `${what} faces ${way}, not ${[east, south]}`);
  };
  const counted = { pieces: 0, candlesticks: 0, statues: 0 };
  for (const [style, seed, layout] of LAYOUTS) {
    for (const piece of layout.chamber?.pieces ?? []) {
      const mesh = meshBuilder();
      const worn = cc0ChamberPick(mesh, cc0, piece, [0, 4]);
      if (!worn) continue;
      faces(mesh, sideWay(piece.facing), `${style} ${seed} ${piece.kind}`);
      counted.pieces += 1;
      const candlesticks = meshBuilder();
      if (piece.kind !== 'altar' || !cc0ChamberCandles(candlesticks, cc0, piece, worn[2])) continue;
      faces(candlesticks, sideWay(piece.facing), `${style} ${seed} candlesticks`);
      counted.candlesticks += 1;
    }
    for (const statue of layout.statues ?? []) {
      const mesh = drawn((into) => statueMesh(into, layout, statue, 0, cc0));
      if (!facing(mesh)) continue;
      const [forwardX, forwardY] = statue.facing;
      const ahead = Math.abs(forwardX) > Math.abs(forwardY) ? [Math.sign(forwardX), 0] : [0, Math.sign(forwardY)];
      faces(mesh, [ahead[0]!, ahead[1]!], `${style} ${seed} statue`);
      counted.statues += 1;
    }
  }
  const { pieces, candlesticks, statues } = counted;
  assert.ok(pieces > 10 && candlesticks > 0 && statues > 0, JSON.stringify(counted));
});

/** The glows' kind a chapel's altar's candles burn as (crates/dungeon/src/chamber_pieces.rs). */
const ALTAR_CANDLES_GLOW = 1;

test("a chapel's altar wears a candlestick at each end, and its flames burn at its candles' lights", (context) => {
  if (!ready(context)) return;
  const cc0 = cc0Of(PACK);
  let altars = 0;
  for (const [style, seed, layout] of LAYOUTS) {
    const altar = layout.chamber?.pieces.find((piece) => piece.kind === 'altar');
    if (!altar) continue;
    const [minX, minY, maxX, maxY] = altar.box;
    const lights = layout.glows.filter(
      ([x, y, , kind]) => kind === ALTAR_CANDLES_GLOW && x > minX && x < maxX && y > minY && y < maxY,
    );
    const foot = cc0ChamberPick(meshBuilder(), cc0, altar, [0, 4])?.[2];
    assert.ok(foot !== undefined && lights.length === 2, `${style} ${seed}: its pick and its two lights`);
    const mesh = meshBuilder();
    const wicks = cc0ChamberCandles(mesh, cc0, altar, foot) ?? [];
    assert.equal(wicks.length, 6, `${style} ${seed}: three wicks to a candlestick`);
    const over: Box = [minX, minY, maxX, maxY, foot, Math.max(...lights.map((light) => light[2]))];
    for (const point of pointsOf(mesh)) assert.ok(inBox(point, over, FIT_M), `${style} ${seed} candlestick ${point}`);
    for (const [x, y, z] of lights)
      assert.ok(
        wicks.some((wick) => Math.hypot(wick[0] - x, wick[1] - y, wick[2] - z) < FIT_M),
        `${style} ${seed}: no wick at its light ${[x, y, z]}`,
      );
    const { positions, indices, parts } = drawn((into) => chamberMesh(into, layout, [67, 0], cc0)).model();
    const flames = parts.filter((part) => part.archive === FLAME[0] && part.record === FLAME[1]);
    const burning = flames.flatMap((part) => [...indices.subarray(part.start, part.start + part.count)]);
    const cornerOf = (vertex: number) => [0, 1, 2].map((axis) => positions[vertex * 3 + axis]!);
    for (const light of lights) {
      const near = burning.some(
        (vertex) => Math.hypot(...cornerOf(vertex).map((value, axis) => value - light[axis]!)) < FIT_M,
      );
      assert.ok(near, `${style} ${seed}: no flame at its light ${light}`);
    }
    altars += 1;
  }
  assert.ok(altars > 0, 'some chapel stands its altar');
});
