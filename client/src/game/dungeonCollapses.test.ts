import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { startRoomDoor } from '../../../server/roomDoor.ts';
import { meshBuilder } from '../models/model.ts';
import { modelBuffers } from '../city/cityModels.ts';
import { countingGpu } from '../gpuForTests.ts';
import type { PropTable } from '../models/tables.ts';
import {
  BREAK_CUES,
  BREAKABLE,
  breakableMoving,
  breakablesKey,
  breakablesMesh,
  BreaksSeen,
  CRUMBLE_S,
  smashedProp,
} from './dungeonBreakables.ts';
import { DungeonView } from './dungeonView.ts';
import {
  comingMesh,
  dustOf,
  fallingPillars,
  landsAfter,
  ringLight,
  RUBBLE,
  stone,
  tremorAt,
} from './dungeonCollapses.ts';
import { rubbleMesh } from './dungeonRubble.ts';
import { worksCrossing } from './dungeonCrossings.ts';
import { planeKits } from './dungeonDressing.ts';
import { type Box, type DungeonLayout, ROCK, seenBlocks, seenBreakables, standWallBlocks } from './dungeonLayout.ts';
import type { CollapseLaid } from './dungeonPieces.ts';
import { burningOf, NearestLights, quenched } from './dungeonLight.ts';
import { COLOUR } from './dungeonMesh.ts';
import { FULL_PACKS, propPlansOf } from './dungeonPacks.test.ts';
import { seenCourse } from './footGround.ts';
import type { Opened } from './footPlace.ts';
import type { NodeInfo } from './worldData.ts';
import type { Block } from '../rules/movementRules.ts';

const MODULE = new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
const compiled = new WebAssembly.Module(
  await readFile(MODULE).catch(() => {
    throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
  }),
);
const door = startRoomDoor(compiled);

/** 180 forged dungeons, each style in turn, as the room-wasm door lays them. */
const STYLES = ['crypt', 'halls', 'cells', 'sanctum', 'caverns', 'mines'] as const;
const LAYOUTS: readonly DungeonLayout[] = Array.from({ length: 180 }, (_unused, nth) => {
  const ask = { seed: Math.imul(nth + 1, 2_654_435_761) >>> 0, style: STYLES[nth % STYLES.length], name: 'Test' };
  return JSON.parse(door.layout(JSON.stringify(ask))) as DungeonLayout;
});

/** Each collapse of every dungeon, with its dungeon and its number among the breakables. */
const COLLAPSES = LAYOUTS.flatMap((layout) => {
  const breakables = layout.breakables ?? [];
  return (layout.collapses ?? []).map((collapse, number) => ({
    layout,
    collapse,
    number,
    index: breakables.findIndex(
      ([kind, , its]) => kind >= BREAKABLE.pillar && kind <= BREAKABLE.scaffold && its === number,
    ),
  }));
});

/** Every point of a mesh. */
function points(model: { readonly positions: ArrayLike<number> }): [number, number, number][] {
  return Array.from({ length: model.positions.length / 3 }, (_unused, nth) => [
    model.positions[nth * 3] ?? 0,
    model.positions[nth * 3 + 1] ?? 0,
    model.positions[nth * 3 + 2] ?? 0,
  ]);
}

/** A collapse drawn `seconds` after it broke (null standing). */
function drawn({ layout, collapse, number, index }: (typeof COLLAPSES)[number], seconds: number | null) {
  const mesh = meshBuilder();
  const fallen = seconds === null ? null : Math.min(1, seconds / CRUMBLE_S);
  comingMesh(mesh, layout, { kind: collapse.kind, solid: collapse.box, index, fallen, prop: number }, [67, 0]);
  return mesh.model();
}

/** How far a point lies outside a box across (m), 0 inside. */
const outside = ([x, y]: readonly number[], [minX, minY, maxX, maxY]: Box) =>
  Math.hypot(Math.max(minX - (x ?? 0), (x ?? 0) - maxX, 0), Math.max(minY - (y ?? 0), (y ?? 0) - maxY, 0));

test("every kind comes down in some dungeon, each the breakable its room breaks, last but a Crossing's", () => {
  const kinds = new Set(COLLAPSES.map(({ collapse }) => collapse.kind));
  assert.deepEqual([...kinds].sort(), [5, 6, 7, 8], 'a pillar, a chandelier, a leaning wall and a scaffold');
  for (const { layout, collapse, number, index } of COLLAPSES) {
    const breakables = layout.breakables ?? [];
    const [count, crossings] = [
      layout.collapses?.length ?? 0,
      breakables.filter(([kind]) => worksCrossing(kind)).length,
    ];
    assert.equal(
      index,
      breakables.length - crossings - count + number,
      "the collapses last but a Crossing's, in order",
    );
    assert.deepEqual(breakables[index], [collapse.kind, collapse.box, number]);
  }
  assert.ok(
    LAYOUTS.some((layout) => (layout.breakables ?? []).some(([kind]) => kind === RUBBLE)),
    'rubble',
  );
});

test('the camera, the shots and a body meet what stands and pass where it fell, a chandelier never in the way', () => {
  let checked = 0;
  for (const layout of LAYOUTS) {
    const breakables = layout.breakables ?? [];
    const falls = breakables.flatMap(([kind], index) => (kind >= RUBBLE && !worksCrossing(kind) ? [index] : []));
    if (falls.length === 0) continue;
    let seen: readonly Block[] = [];
    const opened = { boxes: seenBlocks(layout), dungeon: { layout } } as unknown as Opened;
    const course = seenCourse(opened, {} as NodeInfo, (blocks) => (seen = blocks));
    const meets = (box: Box) =>
      seen.some((block) =>
        [block.minX, block.minY, block.maxX, block.maxY, block.bottom, block.top].every(
          (value, place) => value === box[place],
        ),
      );
    for (const index of falls) {
      const [kind, box] = breakables[index]!;
      assert.equal(meets(box), kind !== BREAKABLE.chandelier, `kind ${kind} met while it stands`);
      assert.equal(seenBreakables(layout)[index]?.length, kind === BREAKABLE.chandelier ? 0 : 1);
    }
    const bits = Array.from({ length: Math.ceil(breakables.length / 8) }, () => 0);
    for (const index of falls) bits[index >> 3]! |= 1 << (index & 7);
    course.setBroken(bits);
    for (const index of falls) assert.ok(!meets(breakables[index]![1]), 'passed once down');
    checked += falls.length;
  }
  assert.ok(checked > 200, `${checked} checked`);
});

test("a pillar that comes down is its own among the layout's, drawn by itself and never by a kit piece", () => {
  const pillars = COLLAPSES.filter(({ collapse }) => collapse.kind === BREAKABLE.pillar);
  assert.ok(pillars.length > 30, `${pillars.length} pillars`);
  for (const { layout, collapse } of pillars) {
    const own = layout.frames.length * 2 + (collapse.pillar ?? -1);
    assert.deepEqual(layout.boxes[own], collapse.box, "its box the layout's own");
    assert.ok(fallingPillars(layout).has(collapse.pillar ?? -1));
  }
  // Where a pack would stand a kit pillar, it stands none at one that comes down; a dungeon may have no other.
  const halls = pillars.filter(({ layout }) => layout.style === 'halls' || layout.style === 'crypt').slice(0, 4);
  assert.ok(halls.length > 0);
  let rest = 0;
  for (const { layout } of halls) {
    const fallen = fallingPillars(layout);
    const kitted = planeKits(layout, FULL_PACKS, propPlansOf(layout)).flatMap(({ plane, fitted }) =>
      [...fitted.pillars].map((own) => plane.pillars[own]),
    );
    rest += kitted.length;
    assert.ok(
      kitted.every((pillar) => !fallen.has(pillar ?? -1)),
      'none that comes down',
    );
  }
  assert.ok(rest > 0, 'the rest kitted');
});

test('what comes down stands in its own box, falls as the room judged and lies within the floor it crushed', () => {
  for (const each of COLLAPSES) {
    const { collapse } = each;
    const [floor, top] = [collapse.box[4], collapse.box[5]];
    const standing = points(drawn(each, null));
    // A leaning wall's head leans out past its foot; a chandelier's chains run up to the ceiling over it.
    const spare = collapse.kind === BREAKABLE.masonry || collapse.kind === BREAKABLE.scaffold ? 0.3 : 0.02;
    const stands = Math.max(...standing.map((point) => outside(point, collapse.box)));
    assert.ok(stands <= spare, `kind ${collapse.kind} stands ${stands} m out of its box`);
    assert.ok(Math.max(...standing.map(([, , z]) => z)) >= top - 0.1, 'as tall as its box');
    const lying = points(drawn(each, CRUMBLE_S));
    const off = Math.max(...lying.map((point) => outside(point, collapse.crushed)));
    assert.ok(off <= 0.02, `kind ${collapse.kind} lies ${off} m off the floor it crushed`);
    const ground = collapse.crushed[4];
    const [lowest, highest] = [Math.min(...lying.map(([, , z]) => z)), Math.max(...lying.map(([, , z]) => z))];
    assert.ok(
      lowest >= ground - 0.05 && highest <= ground + 1,
      `kind ${collapse.kind} lies from ${lowest - ground} to ${highest - ground}`,
    );
    assert.ok(Math.min(...standing.map(([, , z]) => z)) >= Math.min(floor, ground) - 0.05);
    // It falls the way the room says: its middle lying is off its box's middle that way.
    if (collapse.fall !== null && collapse.kind === BREAKABLE.pillar) {
      const [east, south] = [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ][collapse.fall]!;
      const middle = (list: number[][], axis: number) =>
        list.reduce((sum, point) => sum + point[axis]!, 0) / list.length;
      const moved =
        (middle(lying, 0) - middle(standing, 0)) * east! + (middle(lying, 1) - middle(standing, 1)) * south!;
      assert.ok(moved > 1, `fell ${moved} m its way`);
    }
  }
});

test('a pillar topples in about 0.8 s and lies as drums; a chandelier drops in about 0.45 s, its candles out', () => {
  const pillar = COLLAPSES.find(({ collapse }) => collapse.kind === BREAKABLE.pillar)!;
  const ring = COLLAPSES.find(({ collapse }) => collapse.kind === BREAKABLE.chandelier)!;
  const highest = (each: (typeof COLLAPSES)[number], seconds: number) =>
    Math.max(...points(drawn(each, seconds)).map(([, , z]) => z)) - each.collapse.crushed[4];
  const tall = pillar.collapse.box[5] - pillar.collapse.box[4];
  assert.ok(highest(pillar, 0.4) > tall * 0.6, 'quicker as it goes: still high half way');
  assert.ok(highest(pillar, 0.75) < tall * 0.4, 'nearly down by 0.75 s');
  assert.ok(highest(pillar, 1.2) < 1, 'lying');
  assert.ok(landsAfter(pillar.collapse) >= 0.7 && landsAfter(pillar.collapse) <= 0.9);
  const lying = drawn(pillar, CRUMBLE_S);
  const falling = drawn(pillar, 0.4);
  assert.ok(lying.positions.length > falling.positions.length, 'broken into drums as it lands');
  assert.ok(highest(ring, 0.3) > 1, 'still dropping at 0.3 s');
  assert.ok(highest(ring, 0.5) < 0.5, 'down by 0.5 s');
  // Its light burns while it hangs, with a flame on each candle, and is out once it is down.
  const lights = burningOf(ring.layout).filter((light) => light.collapse === ring.number);
  assert.equal(lights.length, 1);
  assert.deepEqual(lights[0]!.at, ringLight(ring.collapse).at);
  assert.equal(lights[0]!.flames?.length, 8);
  const out = quenched(burningOf(ring.layout), new Set([ring.number]));
  const dark = out.find((light) => light.collapse === ring.number)!;
  assert.equal(dark.burning.reach, 0);
  assert.deepEqual(dark.flames, []);
  const portal = { at: [0, 0, -100] as const, number: out.length, burning: dark.burning };
  const picked = new NearestLights(out, portal).nearest(dark.at, false, 64);
  assert.ok(!picked.some((light) => light.collapse === ring.number), 'it lights nothing');
});

test('its dust rises over the floor it crushes as it lands, and it shakes the view near it then, a little', () => {
  for (const each of COLLAPSES.filter((_each, nth) => nth % 7 === 0)) {
    const { layout, collapse, number, index } = each;
    const lands = landsAfter(collapse) / CRUMBLE_S;
    const shownAt = (fallen: number | null) => [
      { kind: collapse.kind, solid: collapse.box, index, fallen, prop: number },
    ];
    const [early] = dustOf(layout, shownAt(lands / 2));
    assert.equal(early?.fallen, 0, 'no dust before it lands');
    const [after] = dustOf(layout, shownAt(lands + 0.05));
    assert.ok((after?.fallen ?? 0) > 0 && (after?.solid[0] ?? 0) === collapse.crushed[0], 'over its floor once landed');
    const [minX, minY, maxX, maxY, floor] = collapse.crushed;
    const near = [(minX + maxX) / 2 + 2, (minY + maxY) / 2, floor + 1.6] as const;
    const far = [(minX + maxX) / 2 + 13, (minY + maxY) / 2, floor + 1.6] as const;
    const landing = shownAt(lands + 0.01);
    assert.ok(tremorAt(layout, landing, near) > 0.1 && tremorAt(layout, landing, near) < 0.5, 'a little, near');
    assert.equal(tremorAt(layout, landing, far), 0, 'nothing past 12 m');
    assert.equal(tremorAt(layout, shownAt(lands / 2), near), 0, 'nothing before it lands');
    assert.equal(tremorAt(layout, shownAt(1), near), 0, 'nothing from one lying already');
    assert.equal(tremorAt(layout, landing, [near[0], near[1], floor - 8 + 1.6]), 0, 'nothing on another storey');
  }
});

test('what comes down and rubble are heard as a wall breaking, once, and lie at once when first heard broken', () => {
  for (const kind of [RUBBLE, 5, 6, 7, 8]) assert.equal(BREAK_CUES[kind], BREAK_CUES[BREAKABLE.wall]);
  const { layout, index } = COLLAPSES[0]!;
  const laid = layout.breakables ?? [];
  const bits = Array.from({ length: Math.ceil(laid.length / 8) }, () => 0);
  bits[index >> 3]! |= 1 << (index & 7);
  const seen = new BreaksSeen();
  seen.frame(laid, [], 0);
  assert.deepEqual(
    seen.frame(laid, bits, 1).broke.map((each) => each.cue),
    ['amb.rock.fall'],
  );
  assert.deepEqual(seen.frame(laid, bits, 1.1).broke, [], 'once');
  const first = new BreaksSeen().frame(laid, bits, 5);
  assert.equal(first.shown[index]?.fallen, 1, 'down already: lying, no fall');
  assert.deepEqual(first.broke, []);
});

test('rubble stands as a heap with a lit crack, and clears to a low spill along its corridor, never into rock', () => {
  let heaps = 0;
  for (const layout of LAYOUTS) {
    (layout.breakables ?? []).forEach(([kind, box], index) => {
      if (kind !== RUBBLE) return;
      heaps += 1;
      const drawnAt = (fallen: number | null) => {
        const mesh = meshBuilder();
        rubbleMesh(mesh, layout, { kind, solid: box, index, fallen });
        return mesh.model();
      };
      const standing = drawnAt(null);
      assert.ok(
        standing.parts.some((part) => part.archive === COLOUR.ember),
        'its crack lit',
      );
      assert.ok(Math.max(...points(standing).map(([, , z]) => z)) > box[5] - 0.4, 'up past a head');
      // Its light no wider across the corridor than the 0.12 m its stones leave open either side of the crack.
      const lit = standing.parts.filter((part) => part.archive === COLOUR.ember);
      const corners = lit.flatMap(({ start, count }) => [...standing.indices.slice(start, start + count)]);
      const spreads = [0, 1].map((axis) => {
        const along = corners.map((corner) => standing.positions[corner * 3 + axis]!);
        return Math.max(...along) - Math.min(...along);
      });
      assert.ok(Math.max(...spreads) < 0.12 + 1e-4, 'its light in the crack');
      const cleared = drawnAt(1);
      assert.ok(!cleared.parts.some((part) => part.archive === COLOUR.ember), 'its crack gone');
      const plane = layout.columns * layout.rows;
      const storey = Math.round(-box[4] / (layout.storeyM ?? 8));
      for (const [x, y, z] of points(cleared)) {
        assert.ok(z <= box[4] + 0.35, 'low');
        const cell = storey * plane + Math.floor(y / layout.cell) * layout.columns + Math.floor(x / layout.cell);
        assert.notEqual(layout.cells[cell], ROCK, 'on open floor');
      }
    });
  }
  assert.ok(heaps > 30, `${heaps} heaps`);
});

test('a smashed wooden piece leaves its splinters in its footprint, turned by where it stood, not its number', () => {
  const solid = [10, 10, 11.2, 10.6, 0, 0.9] as const;
  const lay = (box: Box, index: number) => {
    const mesh = meshBuilder();
    smashedProp(mesh, [41, 3], box, index, BREAKABLE.wood, 1);
    return points(mesh.model());
  };
  assert.deepEqual(lay(solid, 3), lay(solid, 40), 'the same where it stood, whatever its number');
  const moved = lay([20, 10, 21.2, 10.6, 0, 0.9], 3).map(([x, y, z]) => [x - 10, y, z]);
  assert.notDeepEqual(moved, lay(solid, 3), 'another place lies otherwise');
  const inside = lay(solid, 3).filter((point) => outside(point, solid) === 0);
  assert.ok(inside.length > 7 * 8, 'a heap in its footprint');
  assert.ok(
    inside.every(([, , z]) => z <= 0.1),
    'a low one',
  );
  const crate = lay([10, 10, 10.6, 10.6, 0, 0.6], 3).length;
  assert.ok(lay(solid, 3).length > crate, 'a larger piece smashes into more');
});

test("the alcoves' cracked walls, after the pots, lie flat by their own bits", () => {
  let walls = 0;
  for (const layout of LAYOUTS) {
    const breakables = layout.breakables ?? [];
    const first = breakables.findIndex(([kind]) => kind !== BREAKABLE.wall);
    breakables.forEach(([kind, box], index) => {
      if (kind !== BREAKABLE.wall || index < first) return;
      walls += 1;
      const block = seenBlocks(layout).find((each) =>
        [each.minX, each.minY, each.maxX, each.maxY, each.bottom].every((value, place) => value === box[place]),
      )!;
      const bits = Array.from({ length: Math.ceil(breakables.length / 8) }, () => 0);
      standWallBlocks(layout, bits);
      assert.equal(block.top, box[5], 'standing');
      bits[index >> 3]! |= 1 << (index & 7);
      standWallBlocks(layout, bits);
      assert.equal(block.top, block.bottom, 'flat once its own bit says broken');
      standWallBlocks(layout, []);
    });
  }
  assert.ok(walls > 100, `${walls} alcove walls`);
});

test('a collapse laid is read whole as the layout gives it', () => {
  const { collapse } = COLLAPSES[0]!;
  const keys: (keyof CollapseLaid)[] = ['kind', 'room', 'box', 'fall', 'crushed', 'pillar'];
  assert.deepEqual(Object.keys(collapse).sort(), [...keys].sort());
});

/** The breakables as seen at `seconds` after the one at `index` broke, a second in. */
function fallingAt(seen: BreaksSeen, layout: DungeonLayout, index: number, seconds: number) {
  const laid = layout.breakables ?? [];
  const bits = Array.from({ length: Math.ceil(laid.length / 8) }, () => 0);
  bits[index >> 3]! |= 1 << (index & 7);
  return seen.frame(laid, bits, 1 + seconds).shown;
}

test('while one comes down only it is built again, and what rests drawn with it is the whole as it was', () => {
  let moments = 0;
  for (const { layout, index } of COLLAPSES.filter((_each, nth) => nth % 9 === 0)) {
    const seen = new BreaksSeen();
    seen.frame(layout.breakables ?? [], [], 0);
    const resting = breakablesKey(fallingAt(seen, layout, index, 0));
    for (const seconds of [0.1, 0.4, 0.8, 1.2]) {
      const shown = fallingAt(seen, layout, index, seconds);
      const moving = shown.filter((each) => breakableMoving(each, shown));
      assert.deepEqual(
        moving.map((each) => each.index),
        [index],
        'only what falls moves',
      );
      assert.equal(breakablesKey(shown), resting, 'what rests is not built again while it falls');
      const spots = (pieces: typeof shown) => points(breakablesMesh(layout, pieces)).map((point) => point.join());
      const rest = shown.filter((each) => !breakableMoving(each, shown));
      assert.deepEqual([...spots(rest), ...spots(moving)].sort(), spots(shown).sort(), 'drawn as the whole was');
      moments += 1;
    }
  }
  assert.ok(moments > 40, `${moments} moments`);
});

test('each frame of a fall writes only what moves, over the buffers it already has while they hold it', () => {
  // A painter's worker that never answers, as the page's would not yet have.
  Object.assign(globalThis, {
    Worker: class {
      addEventListener(): void {}
      postMessage(): void {}
      terminate(): void {}
    },
  });
  const { layout, index } = COLLAPSES.find(({ collapse }) => collapse.kind === BREAKABLE.pillar)!;
  const { gpu } = countingGpu();
  const device = gpu.device as unknown as {
    createBuffer: (asked: { size: number }) => unknown;
    queue: { writeBuffer: (buffer: unknown, offset: number, bytes: ArrayBufferLike) => void };
  };
  const [made, written]: number[][] = [[], []];
  const create = device.createBuffer;
  device.createBuffer = (asked) => (made.push(asked.size), create(asked));
  device.queue.writeBuffer = (_buffer, _offset, bytes) => void written.push(bytes.byteLength);
  const view = new DungeonView(gpu);
  view.set(layout, { climate: 'temperate', season: 'summer' }, [56, 2], {} as PropTable);
  const seen = new BreaksSeen();
  view.setBreakables(seen.frame(layout.breakables ?? [], [], 0).shown);
  view.setBreakables(fallingAt(seen, layout, index, 0));
  let largest = 0;
  for (const seconds of [0.1, 0.4, 0.8, 1.2]) {
    [made.length, written.length] = [0, 0];
    const shown = fallingAt(seen, layout, index, seconds);
    view.setBreakables(shown);
    const packed = modelBuffers(
      [
        breakablesMesh(
          layout,
          shown.filter((each) => breakableMoving(each, shown)),
        ),
      ],
      () => 0,
    );
    const sizes = [packed.vertices.byteLength, packed.indices.buffer.byteLength];
    assert.deepEqual(written, sizes, `only what moves is written at ${seconds} s`);
    if (Math.max(...sizes) <= largest) assert.deepEqual(made, [], `no buffer made at ${seconds} s`);
    largest = Math.max(largest, ...sizes);
  }
});

test('a stone faces every side outward whichever way it is turned, so none is culled from outside', () => {
  for (const turn of [0, Math.PI / 4 + 0.1, Math.PI / 2, (3 * Math.PI) / 4 - 0.1, Math.PI, -Math.PI / 2]) {
    const mesh = meshBuilder();
    const middle = [2, 3, 1] as const;
    stone(mesh, [0, 0], middle, [1.2, 0.8, 0.6], turn, () => 0.5);
    const model = mesh.model();
    const corner = (index: number) => [0, 1, 2].map((axis) => model.positions[index * 3 + axis]!);
    for (let nth = 0; nth < model.indices.length; nth += 3) {
      const [one, two, three] = [0, 1, 2].map((which) => corner(model.indices[nth + which]!));
      const [side, other] = [
        two!.map((value, axis) => value - one![axis]!),
        three!.map((value, axis) => value - one![axis]!),
      ];
      const facing = [
        side[1]! * other[2]! - side[2]! * other[1]!,
        side[2]! * other[0]! - side[0]! * other[2]!,
        side[0]! * other[1]! - side[1]! * other[0]!,
      ];
      const out = [0, 1, 2].map((axis) => (one![axis]! + two![axis]! + three![axis]!) / 3 - middle[axis]!);
      const dot = facing.reduce((sum, value, axis) => sum + value * out[axis]!, 0);
      assert.ok(dot > 0, `turned ${turn.toFixed(2)}: a face wound inward`);
    }
  }
});
