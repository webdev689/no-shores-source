import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { meshBuilder } from '../models/model.ts';
import type { PropTable } from '../models/tables.ts';
import { cellAt } from './dungeonCells.ts';
import { blockOf, type DigStorey, digOf, LAUNDER_M, LEDGER_PROPS, SLEEPER_HALF_M } from './dungeonDig.ts';
import { layDig } from './dungeonDigMesh.ts';
import { pitMesh } from './dungeonPitMesh.ts';
import { coldRooms } from './dungeonDread.ts';
import { askLayout, type Box, type DungeonLayout, readDungeon, storeyAt, storeyUnder } from './dungeonLayout.ts';
import { placedLandmarks } from './dungeonLandmarks.ts';
import { burningOf, LIGHT_KINDS } from './dungeonLight.ts';
import { COLOUR, dungeonMesh, ROLE } from './dungeonMesh.ts';
import { landmarkStoreys, storeyPlanes } from './dungeonStoreyPlanes.ts';

const roomModule = (() => {
  try {
    return new WebAssembly.Module(readFileSync('client/public/room.wasm'));
  } catch {
    return null;
  }
})();
const props = JSON.parse(readFileSync('content/forged/props.json', 'utf8')) as PropTable;

/** The first story mission's run as the room module lays it, and the same read afresh (no layout kept between). */
function mission(module: WebAssembly.Module): [DungeonLayout, DungeonLayout] {
  const layout = askLayout(module, { mission: 'mission-1', name: 'Under the Downs' });
  return [layout, readDungeon(JSON.stringify(layout)) as DungeonLayout];
}

/** The block a point (x, y, z) of a layout lies in. */
const blockAt = (layout: DungeonLayout, [x, y, z]: readonly number[]) =>
  blockOf(layout, storeyAt(layout, z ?? 0) * layout.columns * layout.rows + cellAt(layout, x ?? 0, y ?? 0));

test("the dig is laid from the run's layout alone, the same each time, and in no other dungeon", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const [layout, again] = mission(roomModule);
  const [dig, twice] = [digOf(layout), digOf(again)];
  assert.ok(dig && twice);
  assert.deepEqual(JSON.parse(JSON.stringify(twice)), JSON.parse(JSON.stringify(dig)));
  assert.equal(digOf(askLayout(roomModule, { seed: 11, style: 'caverns', name: '' })), null);
  const plain = askLayout(roomModule, { seed: 11, style: 'caverns', name: '' });
  const lit = plain.torches.length + plain.fixtures.length + plain.glows.length + (plain.relics?.length ?? 0);
  assert.equal(burningOf(plain).length, lit);
});

test("the Tithe's lamps thin out going deeper, and more of the torches stand cold, never a fight's or the dig's", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const [layout] = mission(roomModule);
  const dig = digOf(layout);
  assert.ok(dig);
  const blocks = layout.mission?.squares.length ?? 0;
  const lamps = Array.from({ length: blocks }, () => 0);
  // The ledgers' post's lantern stands at the dig; count the sets' lanterns alone.
  for (const lamp of dig.lamps) lamps[blockAt(layout, lamp)]! += 1;
  const sets = Array.from({ length: blocks }, () => 0);
  for (const storey of dig.storeys)
    for (const set of storey.sets) sets[blockAt(layout, [...set.at, storey.floor])]! += 1;
  const share = lamps.map((count, block) => count / Math.max(1, sets[block] ?? 0));
  assert.ok(share[0]! >= 0.99, `every set at the top hangs a lantern: ${share}`);
  assert.ok(share[0]! > share[1]! && share[1]! > share[3]!, `fewer the deeper: ${share}`);
  assert.equal(lamps[4], 0, 'none on the way into the dig but its own post');
  const cold = coldRooms(layout);
  const posts = (layout.mission?.fights ?? []).filter((fight) => !fight.boss).map((fight) => fight.room);
  const kept = [layout.wayIn.room, layout.end, ...posts];
  for (const room of [layout.wayIn.room, ...posts]) assert.ok(!cold.has(room), `room ${room} must be lit to be read`);
  assert.ok(cold.has(layout.end), "the dig's torches stand cold: its pit's light is the strongest there");
  const coldIn = Array.from({ length: blocks }, () => [0, 0]);
  layout.rooms.forEach((_room, number) => {
    const cell = layout.cells.indexOf(number);
    const block = blockOf(layout, cell);
    if (block < 0 || kept.includes(number)) return;
    coldIn[block]![1]! += 1;
    if (cold.has(number)) coldIn[block]![0]! += 1;
  });
  const [top, deep] = [
    coldIn[0]!,
    coldIn.slice(2).reduce((sum, [one, two]) => [sum[0]! + one!, sum[1]! + two!], [0, 0]),
  ];
  assert.equal(top[0], 0, 'no torch stands cold at the top');
  assert.ok(deep[0]! / Math.max(1, deep[1]!) > 0.3, `cold deep down: ${JSON.stringify(coldIn)}`);
  const lit = burningOf(layout);
  const first = layout.torches.length + layout.fixtures.length + layout.glows.length;
  assert.equal(
    lit.length,
    first + dig.lamps.length + 10,
    "each lantern, the ledgers' and the pit's nine cold lights burn",
  );
  assert.deepEqual(
    lit.slice(first).map((light) => light.number),
    lit.slice(first).map((_light, index) => first + index),
  );
  assert.equal(lit.at(-1)?.burning, LIGHT_KINDS.hum);
});

test("the dig's pit lies under its canvas in the dig's chamber, clear of the portal, its ledgers in the chamber", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const [layout] = mission(roomModule);
  const dig = digOf(layout);
  const room = layout.rooms[layout.end];
  const pits = dig?.storeys.filter((storey) => storey.pit) ?? [];
  assert.equal(pits.length, 1);
  const storey = pits[0]!;
  const pit = storey.pit!;
  assert.ok(room);
  assert.equal(storey.storey, room.storey ?? 0);
  const [west, north] = [room.x * layout.cell, room.y * layout.cell];
  const inside = ([x, y]: readonly number[]) =>
    x! > west && x! < west + room.width * layout.cell && y! > north && y! < north + room.depth * layout.cell;
  for (const corner of [-1, 1]) assert.ok(inside([pit.at[0] + corner * pit.half[0], pit.at[1] + corner * pit.half[1]]));
  for (const [, x, y] of pit.crates) assert.ok(inside([x, y]), 'its crates stand in the chamber');
  assert.ok(inside(pit.lectern) && inside(pit.post));
  const portal = Math.hypot(layout.portal.x - pit.at[0], layout.portal.y - pit.at[1]);
  assert.ok(portal > Math.max(...pit.half) + 1, `the way home is clear of it: ${portal}`);
  assert.equal(dig?.hum?.[2], storey.floor + 0.3, 'its hum under the canvas');
  // It lies on the cells the rules keep solid, and the floor over them is dug away.
  const dug = layout.mission?.pit;
  assert.ok(dug, 'the rules dig the pit');
  const [west2, north2, east2, south2] = dug.span;
  assert.deepEqual(
    [pit.at, pit.half],
    [
      [(west2 + east2) / 2, (north2 + south2) / 2],
      [(east2 - west2) / 2, (south2 - north2) / 2],
    ],
  );
  assert.ok(layout.boxes.some((solid) => solid.slice(0, 4).every((side, nth) => side === dug.span[nth])));
  const drawn = dungeonMesh(layout, [0, 0]);
  const floorOver = drawn.parts.some((part) => {
    if (part.record !== ROLE.floor) return false;
    for (let nth = part.start; nth < part.start + part.count; nth += 3) {
      const corners = [0, 1, 2].map((corner) => drawn.indices[nth + corner]! * 3);
      const [x, y, z] = [0, 1, 2].map(
        (axis) => corners.reduce((sum, start) => sum + drawn.positions[start + axis]!, 0) / 3,
      );
      if (Math.abs(z! - storey.floor) < 0.01 && x! > west2 && x! < east2 && y! > north2 && y! < south2) return true;
    }
    return false;
  });
  assert.ok(!floorOver, 'no floor drawn over the hollow');
  // Two cold lights seep under each edge of its canvas, low and just out past the kerb, so they pool on the floor
  // round it; and one lights its hollow.
  assert.equal(dig?.seeps.length, 9);
  for (const [x, y, z] of dig!.seeps.slice(0, 8)) {
    assert.ok(z > storey.floor && z < storey.floor + pit.kerb, 'low, under the canvas hem');
    const outX = Math.abs(x - pit.at[0]) - pit.half[0];
    const outY = Math.abs(y - pit.at[1]) - pit.half[1];
    assert.ok(Math.max(outX, outY) > 0 && Math.max(outX, outY) < 0.4, 'just out past its edge');
  }
  for (const side of [-1, 1])
    for (const axis of [0, 1])
      assert.equal(
        dig!.seeps
          .slice(0, 8)
          .filter(
            (seep) =>
              Math.sign(seep[axis]! - pit.at[axis]!) === side &&
              Math.abs(seep[axis]! - pit.at[axis]!) > pit.half[axis]!,
          ).length,
        2,
        'two on each edge',
      );
  assert.ok(dig!.seeps[8]![2] < storey.floor, 'down in the hollow');
  assert.ok(Math.abs(pit.slipped[0]) === 1 && Math.abs(pit.slipped[1]) === 1, 'one corner of the canvas slipped');
  // Drawn, it wears canvas, rope, the cold light and the ledgers' crates.
  const plane = storeyPlanes(layout)[storey.storey]!;
  const mesh = meshBuilder();
  layDig(mesh, plane, storey, { timber: [67, 0] }, props);
  const archives = new Set(mesh.model().parts.map((part) => part.archive));
  for (const colour of [COLOUR.canvas, COLOUR.rope, COLOUR.hum, COLOUR.lanternGlass, COLOUR.frost])
    assert.ok(archives.has(colour), `the dig wears ${colour}`);
  assert.ok(props[LEDGER_PROPS.crate] && props[LEDGER_PROPS.lectern], 'the ledgers stand as forged props');
});

test('going deeper, water runs in channels and frost grows near the dig; each cave block has one side way caved in', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const [layout] = mission(roomModule);
  const dig = digOf(layout);
  assert.ok(dig);
  const blocks = layout.mission?.squares.length ?? 0;
  const count = (pick: (storey: DigStorey) => readonly { at?: readonly number[]; from?: readonly number[] }[]) => {
    const counts = Array.from({ length: blocks }, () => 0);
    for (const storey of dig.storeys)
      for (const each of pick(storey)) counts[blockAt(layout, [...(each.at ?? each.from ?? []), storey.floor])]! += 1;
    return counts;
  };
  const channels = count((storey) => storey.channels);
  assert.deepEqual(channels.slice(0, 2), [0, 0], 'no channel in the first two blocks');
  assert.ok(
    channels.slice(2).every((each) => each > 0),
    `water runs in every deeper block: ${channels}`,
  );
  const frost = count((storey) => storey.frost);
  assert.deepEqual(frost.slice(0, 3), [0, 0, 0]);
  assert.ok(frost[4]! > frost[3]! && frost[3]! > 0, `frost thickest at the dig: ${frost}`);
  const falls = count((storey) => storey.falls);
  assert.ok(
    falls.slice(0, 4).every((each) => each >= 1) && falls[4] === 0,
    `a side way caved in each cave block: ${falls}`,
  );
  const rails = count((storey) => storey.rails);
  assert.ok(
    rails.every((each) => each > 0),
    `rails all the way down: ${rails}`,
  );
  const tools = dig.storeys
    .flatMap((storey) => storey.laid)
    .filter((each) => ['pick', 'shovel', 'bucket'].includes(each.kind));
  assert.ok(tools.length >= 20, `picks, shovels and buckets lie about: ${tools.length}`);
});

test("the pit's dressing stands where no body walks: hugging the pit's solid, or off every walk across the chamber", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const [layout] = mission(roomModule);
  const storey = digOf(layout)!.storeys.find((each) => each.pit)!;
  const pit = storey.pit!;
  const room = layout.rooms[layout.end]!;
  const plane = layout.columns * layout.rows;
  const level = room.storey ?? 0;
  const { cell } = layout;
  // The rules' own cells: open where a body may stand, the end room's those it walks in.
  const cellOf = (x: number, y: number) => level * plane + Math.floor(y / cell) * layout.columns + Math.floor(x / cell);
  const open = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < layout.columns * cell && y < layout.rows * cell && layout.cells[cellOf(x, y)]! >= -1;
  const [west, north, east, south] = layout.mission!.pit!.span;
  // How far out of the pit's solid a point stands (negative inside it).
  const outOfPit = (x: number, y: number) => Math.max(west - x, x - east, north - y, y - south);
  // Where a body's middle may stand: its whole width on open cells and off the pit's solid.
  const STEP = 0.1;
  const [fromX, fromY] = [room.x * cell, room.y * cell];
  const [columns, rows] = [Math.round((room.width * cell) / STEP), Math.round((room.depth * cell) / STEP)];
  const placeOf = (node: number) => [
    fromX + ((node % columns) + 0.5) * STEP,
    fromY + (Math.floor(node / columns) + 0.5) * STEP,
  ];
  const stands = (node: number) => {
    const [x, y] = placeOf(node) as [number, number];
    const round = [-1, 0, 1].flatMap((east) => [-1, 0, 1].map((south) => [x + east * BODY_M, y + south * BODY_M]));
    return (
      outOfPit(x, y) > BODY_M && round.every(([x, y]) => open(x!, y!) && layout.cells[cellOf(x!, y!)] === layout.end)
    );
  };
  // The chamber's openings: each doorway's mouth and the portal's, a body's width in.
  const nodeAt = (x: number, y: number) => Math.floor((y - fromY) / STEP) * columns + Math.floor((x - fromX) / STEP);
  const mouths: number[] = [];
  for (let row = 0; row < room.depth; row++)
    for (let column = 0; column < room.width; column++) {
      const [x, y] = [(room.x + column + 0.5) * cell, (room.y + row + 0.5) * cell];
      for (const [east, southward] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const [nextX, nextY] = [x + east * cell, y + southward * cell];
        if (!open(nextX, nextY) || layout.cells[cellOf(nextX, nextY)] === layout.end) continue;
        mouths.push(nodeAt(x + east * (cell / 2 - 0.5), y + southward * (cell / 2 - 0.5)));
      }
    }
  const toMiddle = Math.sign(pit.at[1] - layout.portal.y) || 1;
  mouths.push(nodeAt(layout.portal.x, layout.portal.y + toMiddle * 0.5));
  assert.ok(mouths.length >= 3, `the chamber's openings: ${mouths.length}`);
  // The shortest walk between each two openings, eight ways from each spot.
  const walked = new Set<number>();
  for (const start of mouths) {
    const far = new Float64Array(columns * rows).fill(Infinity);
    const back = new Int32Array(columns * rows).fill(-1);
    far[start] = 0;
    const waiting = [start];
    while (waiting.length > 0) {
      waiting.sort((one, two) => far[two]! - far[one]!);
      const node = waiting.pop()!;
      const [column, row] = [node % columns, Math.floor(node / columns)];
      for (const [east, southward] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        const [nextColumn, nextRow] = [column + east!, row + southward!];
        if (nextColumn < 0 || nextRow < 0 || nextColumn >= columns || nextRow >= rows) continue;
        const next = nextRow * columns + nextColumn;
        const step = far[node]! + Math.hypot(east!, southward!);
        if (step >= far[next]! || !stands(next)) continue;
        if (far[next] === Infinity) waiting.push(next);
        [far[next], back[next]] = [step, node];
      }
    }
    for (const end of mouths) for (let node = end; node !== -1 && node !== start; node = back[node]!) walked.add(node);
  }
  assert.ok(walked.size > 100, 'walks across the chamber');
  // Every piece drawn at a body's height either hugs the pit's solid, within a body's width of it, or keeps a body's
  // width and a hand off every walk.
  const mesh = meshBuilder();
  pitMesh(mesh, pit, [67, 0], [1, 1], props);
  const { positions } = mesh.model();
  const met: string[] = [];
  for (let nth = 0; nth < positions.length; nth += 3) {
    const [x, y, up] = [positions[nth]!, positions[nth + 1]!, positions[nth + 2]!];
    if (up < 0 || up > 2 || outOfPit(x, y) < HUG_M) continue;
    const nearest = Math.min(...[...walked].map((node) => Math.hypot(placeOf(node)[0]! - x, placeOf(node)[1]! - y)));
    if (nearest < BODY_M + 0.1) met.push(`${x.toFixed(2)},${y.toFixed(2)},${up.toFixed(2)} ${nearest.toFixed(2)}`);
  }
  assert.deepEqual(met.slice(0, 6), [], `${met.length} points a body walks into`);
});

/** A body's half width in the rules (crates/combat/src/tuning.rs `BODY_RADIUS`), and how far out of the pit's solid a
 *  piece may stand and still be inside the width of a body pressed against it (m). */
const BODY_M = 0.35;
const HUG_M = 0.3;

test("no timber set's post stands in a channel's launder, which runs between the rails and the posts", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const [layout] = mission(roomModule);
  let crossed = 0;
  for (const storey of digOf(layout)!.storeys)
    for (const channel of storey.channels) {
      const middle = [(channel.from[0] + channel.to[0]) / 2, (channel.from[1] + channel.to[1]) / 2];
      const set = storey.sets.find((each) => Math.hypot(each.at[0] - middle[0]!, each.at[1] - middle[1]!) < 0.01);
      // The launder's band across the way, and the rails' sleepers' ends, against each post's (a mast's, the widest).
      const [inner, outer] = [Math.abs(channel.off) - LAUNDER_M.tie, Math.abs(channel.off) + LAUNDER_M.tie];
      assert.ok(inner >= SLEEPER_HALF_M, `the launder clear of the sleepers: ${inner}`);
      if (!set) continue;
      crossed++;
      assert.ok(outer <= set.half - 0.13, `a post at ${set.half} m in the launder out to ${outer} m`);
    }
  assert.ok(crossed > 0, 'sets stand over channelled ways');
});

test('no frost grows on the walls the ledgers stand against, so none of it stands through them', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const [layout] = mission(roomModule);
  const storey = digOf(layout)!.storeys.find((each) => each.pit)!;
  const [, x, y] = storey.pit!.crates[0]!;
  const near = storey.frost.filter(
    (each) => Math.hypot(each.at[0] - x, each.at[1] - y) < layout.cell * 0.75 + each.width / 2,
  );
  assert.deepEqual(near, [], 'frost by the ledgers');
});

test("each landmark is on the storey of its own solids, never read off the pit's solid after them", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const [layout] = mission(roomModule);
  const pit = layout.mission?.pit;
  assert.ok(pit && layout.landmarks.length > 0, 'a pit and landmarks');
  assert.deepEqual(layout.boxes.at(-1)?.slice(0, 4), pit.span, "the pit's solid ends the boxes");
  // Each landmark's storey by where its first solid stands among the boxes.
  const own = placedLandmarks(layout).map(({ solids: [first] }) => {
    const solid = layout.boxes.find((box) => box[0] === first?.[0] && box[1] === first[1] && box[2] === first[2]);
    assert.ok(solid, 'its solid among the boxes');
    return storeyUnder(layout, solid[4] + 0.01);
  });
  assert.deepEqual(landmarkStoreys(layout), own);
  // The pit's solid on a storey no landmark is on still leaves each its own.
  const away = (layout.floors ?? []).findIndex((_floor, storey) => !own.includes(storey));
  assert.ok(away >= 0, 'a storey without a landmark');
  const floor = layout.floors![away]!;
  const moved: Box = [...pit.span, floor, floor + pit.kerb];
  assert.deepEqual(landmarkStoreys({ ...layout, boxes: [...layout.boxes.slice(0, -1), moved] }), own);
});
