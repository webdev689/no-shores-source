import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import course from '../../../content/testground/course.json' with { type: 'json' };
import type { GearState } from './gearMessages.ts';
import { LocalRoom } from './localRoom.ts';
import { passageAsk } from './passageRoomDoor.ts';
import { startRoomDoor } from '../../../server/roomDoor.ts';
import { ROOM_TICK_S } from '../sky/worldClock.ts';

const MODULE = new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
const compiled = new WebAssembly.Module(
  await readFile(MODULE).catch(() => {
    throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
  }),
);

test('a character carried into a room in the page, as a passage zone is, comes in with its ammunition full', () => {
  const room = LocalRoom.open(compiled, course.start, course.blocks, () => undefined);
  const kept = JSON.parse(room.keptCharacter() ?? 'null') as { ammo: number };
  assert.ok(room.restore(JSON.stringify({ ...kept, ammo: 360 })), 'given back');
  assert.equal((JSON.parse(room.keptCharacter() ?? 'null') as { ammo: number }).ammo, 720, 'the whole share');
});

test('a room in the page is told the world’s minute as it steps, so its day turns at 09:00 UTC while it runs', () => {
  const realNow = Date.now;
  let now = Date.UTC(2026, 10, 21, 8, 59, 0);
  Date.now = () => now;
  try {
    const heard: GearState[] = [];
    const room = LocalRoom.open(
      compiled,
      course.start,
      course.blocks,
      () => undefined,
      (message) => heard.push(message),
      { stall: course.stall, nodes: course.resources },
    );
    room.pump(1);
    const before = heard.length;
    assert.ok(before > 0, 'the gear is told as the room opens');
    room.pump(1);
    assert.equal(heard.length, before, 'nothing new while the day stands');
    now = Date.UTC(2026, 10, 21, 9, 0, 1);
    room.pump(1);
    assert.ok(heard.length > before, 'the gear is told again as the day turns');
  } finally {
    Date.now = realNow;
  }
});

/** A node's file as the bake writes it, as small as a room opens: a section 100 m square of flat land 10 m up, its
 *  one spawn at its middle; a patrol unless `kind` says (a social space's gate takes a new character). */
function glade(kind = 'patrol'): string {
  const grid = (value: number) => ({
    ...{ width: 4, height: 4, left_m: -2000, top_m: -2000, cell_m: 1000, first_column: 0, first_row: 0 },
    data: Array<number>(16).fill(value),
  });
  const layers = { land: grid(10), lake_level: Array<number>(16).fill(0), rivers: [], roads: [], towns: [] };
  const ground = { ...layers, coast: grid(5000), across: grid(-50), pads: [], seed: 7 };
  const ring = [
    [-50, -50],
    [50, -50],
    [50, 50],
    [-50, 50],
  ];
  return JSON.stringify({
    ...{ id: 'glade', kind, ring, spawns: [[0, 0]], bounds: [-150, -150, 150, 150], boxes: [] },
    ground,
  });
}

test("a node's room in the page stands its player at the landing zone chosen, as the servers do", () => {
  const zone = [30, -20] as const;
  const seen: { x: number; y: number }[] = [];
  const room = LocalRoom.openNode(
    compiled,
    glade(),
    (snapshot) => {
      const own = snapshot.players[0];
      if (own) seen.push({ x: own.body.x, y: own.body.y });
    },
    false,
    { at: [zone[0], zone[1]] },
  );
  room.pump(2);
  const stood = seen.at(-1);
  assert.ok(stood && Math.hypot(stood.x - zone[0], stood.y - zone[1]) < 2, `at the zone: ${JSON.stringify(stood)}`);
});

test('a room in the page that turns its player away does not open, as the servers’ room closes on them', () => {
  // A week long gone (the rules' own tests' first), with the clock at now: its passages have shifted.
  const week = 2_900;
  const web = JSON.parse(startRoomDoor(compiled).passageWeb('continent-1', week)) as { zones: { number: number }[] };
  const ask = passageAsk('continent-1', week, web.zones[0]?.number ?? 0, false, Math.floor(Date.now() / 60_000));
  assert.throws(() => LocalRoom.openPassage(compiled, ask, () => undefined), /The passage has shifted/);
});

test("a development page's picture hook sets the player's own health in the room, and none fells them", () => {
  const room = LocalRoom.openNode(compiled, glade('social'), () => undefined);
  room.pump(0.5);
  const left = () => (JSON.parse(room.keptCharacter() ?? 'null') as { left: { health: number } }).left.health;
  assert.equal(left(), 10_000, 'whole as they arrive');
  assert.equal(room.healthTo(0.25), true);
  room.pump(0.1);
  assert.equal(left(), 2_500, 'a quarter of their most, as the room keeps it');
  assert.equal(room.healthTo(0), true);
  room.pump(0.1);
  assert.equal(left(), 0, 'fallen');
  assert.equal(room.healthTo(Number.NaN), false);
});

test('a room in the page held at an hour keeps its minute, so its day does not turn while the wall runs on', () => {
  const realNow = Date.now;
  let now = Date.UTC(2026, 10, 21, 8, 59, 0);
  Date.now = () => now;
  try {
    const heard: GearState[] = [];
    const room = LocalRoom.openNode(compiled, glade(), () => undefined, false, {
      gear: (message) => heard.push(message),
      held: now,
    });
    room.pump(1);
    const before = heard.length;
    assert.ok(before > 0, 'the gear is told as the room opens');
    now = Date.UTC(2026, 10, 21, 9, 0, 1);
    room.pump(1);
    assert.equal(heard.length, before, 'the day held, the wall past 09:00');
  } finally {
    Date.now = realNow;
  }
});

test('a module without the picture door says so: the sea fight hook needs the scratch module', () => {
  assert.equal(startRoomDoor(compiled).qaHostile(300), null);
});

test("a room in the page held at a moment stands its world time there from its first tick, after a minute's ticks", () => {
  const real = new WebAssembly.Instance(compiled, {});
  const epochs: number[] = [];
  const exports = {
    ...real.exports,
    room_epoch: (unixMs: number) => {
      epochs.push(unixMs);
      (real.exports.room_epoch as (unixMs: number) => void)(unixMs);
    },
  };
  // The room's door reads an instance's exports as they are, so this one records each world start it is told.
  const recorded = Object.create(WebAssembly.Instance.prototype, { exports: { value: exports } }) as WebAssembly.Module;
  const held = Date.UTC(2026, 10, 21, 21, 0, 0);
  let tick = 0n;
  const room = LocalRoom.openNode(recorded, glade('social'), (snapshot) => void (tick = snapshot.tick), false, {
    held,
  });
  assert.equal(epochs[0], held, 'its world time starts at the moment held');
  room.pump(60);
  const worldMs = (epochs.at(-1) ?? 0) + Number(tick) * ROOM_TICK_S * 1000;
  assert.ok(tick > 3000n, `a minute's ticks: ${tick}`);
  assert.ok(Math.abs(worldMs - held) < 1, `its world time still at the moment held: ${worldMs - held} ms off`);
});
