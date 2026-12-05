import { builtFile } from '../../../server/builtForTests.ts';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { startRoomDoor } from '../../../server/roomDoor.ts';
import {
  BREAK_CUES,
  BREAKABLE,
  BreaksSeen,
  breakablesMesh,
  brokenAt,
  CRUMBLE_S,
  doorwayOf,
} from './dungeonBreakables.ts';
import { type DungeonLayout, seenBlocks, standWallBlocks } from './dungeonLayout.ts';
import { seenCourse } from './footGround.ts';
import type { Opened } from './footPlace.ts';
import type { NodeInfo } from './worldData.ts';
import type { Block } from '../rules/movementRules.ts';
import { Reveal, REVEAL } from './dungeonMap/mapReveal.ts';
import { readStoreys } from './dungeonMap/mapStoreys.ts';
import { box, COLOUR, lookAt } from './dungeonMesh.ts';
import { layBreakDust } from '../combat/breakDust.ts';
import { meshBuilder } from '../models/model.ts';
import { EVENT } from '../combat/cues.ts';

const MODULE = builtFile(new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url));
const compiled = new WebAssembly.Module(await readFile(MODULE));

/** A seeded dungeon as the room-wasm door lays it, its breakables with it. */
const layout = JSON.parse(
  startRoomDoor(compiled).layout(JSON.stringify({ seed: 1_626_091_779, style: 'sanctum', name: 'The Cloisters' })),
) as DungeonLayout;
/** The hidden vault's walls, the breakables' first; the alcoves' follow the pots. */
const walls = (layout.breakables ?? []).slice(
  0,
  (layout.breakables ?? []).findIndex(([kind]) => kind !== BREAKABLE.wall),
);

/** The highest point and the pictures a mesh's parts wear. */
function measured(shown: Parameters<typeof breakablesMesh>[1]) {
  const model = breakablesMesh(layout, shown);
  let top = -Infinity;
  for (let vertex = 2; vertex < model.positions.length; vertex += 3) top = Math.max(top, model.positions[vertex] ?? 0);
  return { top, archives: new Set(model.parts.map((part) => part.archive)), parts: model.parts };
}

test("every dungeon's hidden vault stands its cracked walls, which the layout names first", () => {
  assert.ok(walls.length > 0, 'a wall at least');
  assert.deepEqual(
    (layout.breakables ?? []).slice(0, walls.length).map(([kind]) => kind),
    walls.map(() => BREAKABLE.wall),
    'the walls first',
  );
});

test("a standing wall is drawn in its room's own wall picture, cracked dark from its foot to near its lintel", () => {
  const seen = new BreaksSeen();
  const { shown, broke } = seen.frame(layout.breakables ?? [], [], 0);
  assert.deepEqual(broke, [], 'nothing heard');
  const [kind, wall] = walls[0] ?? [0, [0, 0, 0, 0, 0, 0]];
  const drawn = measured([{ kind, solid: wall, index: 0, fallen: null }]);
  assert.ok(Math.abs(drawn.top - wall[5]) < 1e-6, 'up to its frame');
  assert.ok(drawn.archives.has(COLOUR.crack), 'its cracks');
  const stone = drawn.parts.filter((part) => part.archive >= 0);
  assert.ok(stone.length > 0, 'its stone');
  // The stone is the one the doorway's room wears, from the book the dungeon is drawn from.
  const looks = new Set(layout.frames.map(([cell]) => `${lookAt(layout, cell).set}.${lookAt(layout, cell).wall}`));
  assert.ok(
    stone.every((part) => looks.has(`${part.archive}.${part.record}`)),
    "a doorway's own wall",
  );
  assert.equal(shown[0]?.fallen, null, 'it stands');
});

test('a wall the snapshot says broke falls over its crumble, is heard, and lies as low rubble until it stands again', () => {
  const seen = new BreaksSeen();
  const laid = layout.breakables ?? [];
  seen.frame(laid, [], 0);
  const broke = seen.frame(laid, [1], 10);
  assert.deepEqual(
    broke.broke.map((each) => each.cue),
    [BREAK_CUES[BREAKABLE.wall]],
  );
  assert.equal(broke.shown[0]?.fallen, 0, 'it begins to fall');
  const [kind, wall] = walls[0] ?? [0, [0, 0, 0, 0, 0, 0]];
  const falling = measured([{ kind, solid: wall, index: 0, fallen: 0.3 }]);
  assert.ok(!falling.archives.has(COLOUR.crack), 'its cracks gone');
  const dust: number[] = [];
  layBreakDust(dust, [wall[0] + 4, wall[1], wall[4] + 1.6], [{ kind, solid: wall, index: 0, fallen: 0.3 }]);
  assert.ok(dust.length > 0, 'soft dust among the marks while it falls');
  const settled: number[] = [];
  layBreakDust(settled, [wall[0] + 4, wall[1], wall[4] + 1.6], [{ kind, solid: wall, index: 0, fallen: 1 }]);
  assert.deepEqual(settled, [], 'none once it has settled');
  const later = seen.frame(laid, [1], 10 + CRUMBLE_S + 0.1);
  assert.equal(later.shown[0]?.fallen, 1, 'settled');
  assert.deepEqual(later.broke, [], 'heard once');
  const rubble = measured([{ kind, solid: wall, index: 0, fallen: 1 }]);
  assert.ok(rubble.top <= wall[4] + 0.3, `low at its foot: ${rubble.top - wall[4]}`);
  const rubbleModel = breakablesMesh(layout, [{ kind, solid: wall, index: 0, fallen: 1 }]);
  for (let vertex = 0; vertex < rubbleModel.positions.length; vertex += 3) {
    const [x, y] = [rubbleModel.positions[vertex] ?? 0, rubbleModel.positions[vertex + 1] ?? 0];
    const off = Math.hypot(Math.max(wall[0] - x, x - wall[2], 0), Math.max(wall[1] - y, y - wall[3], 0));
    assert.ok(off <= 1.2, `within about a metre of its foot: ${off}`);
  }
  assert.equal(seen.frame(laid, [], 20).shown[0]?.fallen, null, 'standing again');
});

test('a wall already broken as the dungeon is first heard lies as rubble at once, unheard', () => {
  const seen = new BreaksSeen();
  const first = seen.frame(layout.breakables ?? [], [1], 0);
  assert.equal(first.shown[0]?.fallen, 1);
  assert.deepEqual(first.broke, []);
  assert.ok(brokenAt([0b100, 1], 2) && brokenAt([0, 1], 8) && !brokenAt([1], 1));
});

test("the page's break event and a shot's reach on a breakable are the room's", async () => {
  // Written by `cargo test -p room` (page_numbers_tests.rs).
  const written = await readFile(
    builtFile(new URL('../../../target/protocol/room-numbers.json', import.meta.url)),
    'utf8',
  );
  const room = JSON.parse(written) as { broke: number; chestOpened: number };
  assert.equal(EVENT.broke, room.broke);
  assert.equal(EVENT.chestOpened, room.chestOpened, "the first of the place's events, as the fight splits them");
});

test('the held map shows nothing of the hidden vault from before its walls, and all of it once walked into', () => {
  const [, wall] = walls[0] ?? [0, [0, 0, 0, 0, 0, 0]];
  const { cell, out } = doorwayOf(layout, wall);
  const column = cell % layout.columns;
  const row = Math.floor(cell / layout.columns) % layout.rows;
  const room = layout.cells[cell] ?? -1;
  const vault = layout.cells.flatMap((each, index) => (each === room ? [index] : []));
  const [east, south] = out;
  const [x, y] = [(column + 0.5 + east / 2) * layout.cell, (row + 0.5 + south / 2) * layout.cell];
  const reveal = new Reveal(layout, readStoreys(layout));
  reveal.tick([x + east * 1.5, y + south * 1.5, wall[4]], REVEAL.everyS);
  assert.equal(vault.filter((each) => reveal.cells.has(each)).length, 0, 'stood before its walls, nothing of it');
  reveal.tick([(column + 0.5) * layout.cell, (row + 0.5) * layout.cell, wall[4]], REVEAL.everyS);
  assert.equal(vault.filter((each) => reveal.cells.has(each)).length, vault.length, 'walked into, all of it');
});

test('a prop that smashes stands as its own model, and smashed flies apart into its own planks that lie low at its foot', () => {
  const props = (layout.breakables ?? []).filter(([kind]) => kind === BREAKABLE.wood);
  assert.ok(props.length > 0, 'crates, chairs and tables smash');
  const [kind, solid, prop] = props[0] ?? [0, [0, 0, 0, 0, 0, 0]];
  assert.ok(prop !== undefined && layout.props[prop], 'it names its prop');
  // A stand-in model: a box of the prop's own picture.
  const stand = meshBuilder();
  box(stand, [41, 3], [-0.3, -0.3, 0], [0.3, 0.3, 0.8]);
  const models = layout.props.map(() => stand.model());
  const shownAt = (fallen: number | null) => ({ kind, solid, index: walls.length, fallen, prop });
  const standing = breakablesMesh(layout, [shownAt(null)], models);
  assert.ok(
    standing.parts.every((part) => part.archive === 41),
    'its own model',
  );
  const lying = breakablesMesh(layout, [shownAt(1)], models);
  let top = -Infinity;
  for (let vertex = 2; vertex < lying.positions.length; vertex += 3) top = Math.max(top, lying.positions[vertex] ?? 0);
  assert.ok(top <= solid[4] + 0.1, `its pieces lie flat: ${top - solid[4]}`);
  for (let vertex = 0; vertex < lying.positions.length; vertex += 3) {
    const [x, y] = [lying.positions[vertex] ?? 0, lying.positions[vertex + 1] ?? 0];
    const off = Math.hypot(Math.max(solid[0] - x, x - solid[2], 0), Math.max(solid[1] - y, y - solid[3], 0));
    assert.ok(off <= 1.1, `settled at its foot: ${off}`);
  }
  assert.ok(
    lying.parts.every((part) => part.archive === 41),
    'in its own picture',
  );
  const seen = new BreaksSeen();
  const laid = layout.breakables ?? [];
  seen.frame(laid, [], 0);
  const index = laid.indexOf(props[0]!);
  const bits = Array.from({ length: Math.ceil(laid.length / 8) }, (unused, byte) =>
    byte === index >> 3 ? 1 << (index & 7) : 0,
  );
  assert.deepEqual(
    seen.frame(laid, bits, 1).broke.map((each) => each.cue),
    [BREAK_CUES[BREAKABLE.wood]],
    'heard as wood',
  );
});

test('a dungeon walked into straight from another is heard afresh, its walls never drawn breaking', () => {
  const seen = new BreaksSeen();
  seen.frame(layout.breakables ?? [], [], 0);
  const other = [...(layout.breakables ?? [])];
  const first = seen.frame(other, [1], 1);
  assert.deepEqual(first.broke, [], 'nothing heard');
  assert.equal(first.shown[0]?.fallen, 1, 'lying as it was found');
});

test('the camera and the shots keep short of a standing cracked wall, and pass where it fell', () => {
  const [, wall] = walls[0] ?? [0, [0, 0, 0, 0, 0, 0]];
  const blocks = seenBlocks(layout);
  const block = blocks.find(
    (each) => each.minX === wall[0] && each.minY === wall[1] && each.maxX === wall[2] && each.maxY === wall[3],
  );
  assert.ok(block && block.top === wall[5] && block.bottom === wall[4], 'standing, up to its frame');
  standWallBlocks(layout, [1]);
  assert.equal(block.top, block.bottom, 'laid flat once broken');
  standWallBlocks(layout, [0]);
  assert.equal(block.top, wall[5], 'standing again');
  assert.ok(seenBlocks(layout).includes(block), 'the same wall every time it is asked');
});

test('a pot stands in fired clay and shatters into clay shards; a barrel stands in timber and iron and smashes into planks', () => {
  const solid = [10, 10, 10.4, 10.4, 0, 0.5] as const;
  const pot = breakablesMesh(layout, [{ kind: BREAKABLE.clay, solid, index: 3, fallen: null }]);
  assert.ok(
    pot.parts.every((part) => part.archive === COLOUR.clay),
    'in clay',
  );
  const shards = breakablesMesh(layout, [{ kind: BREAKABLE.clay, solid, index: 3, fallen: 1 }]);
  assert.ok(shards.parts.every((part) => part.archive === COLOUR.clay) && shards.positions.length > 0, 'clay shards');
  let top = -Infinity;
  for (let vertex = 2; vertex < shards.positions.length; vertex += 3)
    top = Math.max(top, shards.positions[vertex] ?? 0);
  assert.ok(top <= 0.1, 'lying low');
  const barrel = breakablesMesh(layout, [{ kind: BREAKABLE.barrel, solid, index: 4, fallen: null }], [], [67, 2]);
  assert.deepEqual(
    new Set(barrel.parts.map((part) => `${part.archive}.${part.record}`)),
    new Set(['67.2', '93.0']),
    'its staves in the timber, its hoops in iron',
  );
  assert.equal(BREAK_CUES[BREAKABLE.clay], 'amb.dungeon.rubble');
});

test('what the camera and the crosshair meet drops a prop as it is smashed, and holds a pot or barrel while it stands', () => {
  const breakables = layout.breakables ?? [];
  const smashing = breakables.findIndex(([kind]) => kind === BREAKABLE.wood);
  const vessel = breakables.findIndex(([kind]) => kind === BREAKABLE.clay || kind === BREAKABLE.barrel);
  assert.ok(smashing >= 0 && vessel >= 0, 'a prop and a vessel that smash');
  const same = (block: Block, [minX, minY, maxX, maxY, bottom, top]: readonly number[]) =>
    [block.minX, block.minY, block.maxX, block.maxY, block.bottom, block.top].every(
      (value, place) => value === [minX, minY, maxX, maxY, bottom, top][place],
    );
  let seen: readonly Block[] = [];
  // As a dungeon's `Foot` opens it (footEntries.ts): its boxes `seenBlocks`, its layout the room-wasm door's.
  const opened = { boxes: seenBlocks(layout), dungeon: { layout } } as unknown as Opened;
  const course = seenCourse(opened, {} as NodeInfo, (blocks) => (seen = blocks));
  const holds = (index: number) => seen.some((block) => same(block, breakables[index]![1]));
  assert.ok(holds(smashing) && holds(vessel), 'both met while they stand');
  const bits = Array.from({ length: Math.ceil(breakables.length / 8) }, () => 0);
  for (const index of [smashing, vessel]) bits[index >> 3]! |= 1 << (index & 7);
  course.setBroken(bits);
  assert.ok(!holds(smashing), 'the smashed prop met no more');
  assert.ok(!holds(vessel), 'nor the smashed vessel');
});
