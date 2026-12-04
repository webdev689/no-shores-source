import { builtFile } from '../../../server/builtForTests.ts';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { LocalRoom } from '../network/localRoom.ts';
import { courseBytes, faceBytes } from '../network/courseMessages.ts';
import type { SeenShip } from '../network/messages.ts';
import type { Snapshot } from '../network/roomConnection.ts';
import type { Point2 } from '../overworld/ground.ts';
import { COURSE_POINTS, maskFromGrid, maskFromOutlines, type SeaMask } from '../overworld/seaRoute.ts';
import { CLICK_PACE, PLANNED_PACE } from '../overworld/voyage.ts';
import { Passage } from './passage.ts';
import { AHEAD, HELM_TURN } from './seaHelm.ts';
import type { SeaRoom } from './seaRoom.ts';

/** A point `east` and `south` metres from one well inside the world's frame. */
const place = (east: number, south: number): Point2 => [1_000_000 + east, 1_000_000 + south];
/** A square island 10 km a side, its west coast 30 km east of that point. */
const ISLAND: readonly Point2[][] = [
  [place(30_000, -5_000), place(40_000, -5_000), place(40_000, 5_000), place(30_000, 5_000)],
];
const [LEFT, TOP] = place(-100_000, -100_000);
const MASK = maskFromOutlines(ISLAND, { leftM: LEFT, topM: TOP, widthM: 200_000, heightM: 200_000 });

/** A sea room for a passage: what the passage asks of it, kept in the order asked, and its word on its ship, as set. */
function fakeRoom(): {
  room: SeaRoom;
  asked: string[];
  word: { settledShip: SeenShip | null; ownShip: SeenShip | null };
} {
  const asked: string[] = [];
  const word = { settledShip: null as SeenShip | null, ownShip: null as SeenShip | null };
  const room = {
    get settledShip() {
      return word.settledShip;
    },
    get ownShip() {
      return word.ownShip;
    },
    // To the nearest metre, as the room takes a course.
    course: (points: readonly Point2[], pace: number) =>
      asked.push(`course ${JSON.stringify(points.map((point) => point.map(Math.round)))} ×${pace}`),
    face: (heading: number) => asked.push(`face ${heading.toFixed(4)}`),
  } as unknown as SeaRoom;
  return { room, asked, word };
}

test('W sets it sailing straight on short of the coast, A and D turn it onto a new course, S heaves it to', () => {
  const passage = new Passage(ISLAND, () => MASK, place(15_000, 0), Math.PI / 2);
  const { room, asked } = fakeRoom();
  passage.room = room;
  passage.straightOn();
  assert.equal(passage.sailing, true);
  assert.deepEqual(asked, [`course ${JSON.stringify([place(30_000 - AHEAD.shortM, 0)])} ×${passage.pace}`]);
  assert.equal(passage.note, 'Sailing straight on');
  passage.steer(-1, 0.5);
  assert.ok(Math.abs(passage.ship.heading - (Math.PI / 2 - HELM_TURN / 2)) < 1e-12, 'to port');
  assert.equal(asked.length, 2, 'under way, a course along the new heading');
  passage.stop();
  assert.equal(passage.sailing, false);
  assert.equal(passage.stoppedShort, true, 'hove to, to be resumed');
  passage.steer(1, 1);
  assert.match(asked.at(-1) ?? '', /^face /, 'at rest it turns where it lies');
  passage.resume();
  assert.equal(passage.note, 'Sailing straight on', 'resumed straight on, along its heading now');
});

test('turned toward a coast too near, it comes to rest facing it and the voyage line says why', () => {
  const passage = new Passage(ISLAND, () => MASK, place(29_700, 0), 0);
  const { room, asked } = fakeRoom();
  passage.room = room;
  passage.straightOn();
  passage.steer(1, 9);
  assert.equal(passage.sailing, false);
  assert.equal(passage.note, 'Land lies ahead.');
  assert.match(asked.at(-1) ?? '', /^face /);
});

test('straight on toward a coast, it comes to rest short of it and the voyage line says why', () => {
  const passage = new Passage(ISLAND, () => MASK, place(25_000, 0), Math.PI / 2);
  passage.room = fakeRoom().room;
  passage.straightOn();
  for (let second = 0; second < 30 && passage.sailing; second++) passage.advance(1);
  assert.equal(passage.sailing, false);
  assert.ok(Math.abs(passage.ship.x - place(30_000 - AHEAD.shortM, 0)[0]) < 1e-6, `${passage.ship.x}`);
  assert.equal(passage.note, 'Land lies ahead.');
});

test('its course straight on is set again as it nears its end, while the sea lies open', () => {
  const passage = new Passage(ISLAND, () => MASK, place(0, 0), 0);
  const { room, asked } = fakeRoom();
  passage.room = room;
  passage.straightOn();
  for (let second = 0; second < 40 && asked.length < 2; second++) passage.advance(1);
  assert.equal(asked.length, 2, 'set again before it reaches its end');
  assert.ok(passage.ship.y < place(0, -(AHEAD.reachM - AHEAD.renewM))[1] + 1, `${passage.ship.y}`);
  assert.equal(passage.sailing, true);
});

test('while the room has not yet taken its new course, it sails at the pace it last held it to', () => {
  const passage = new Passage(ISLAND, () => MASK, place(0, 0), 0);
  const { room, word } = fakeRoom();
  passage.room = room;
  word.ownShip = { player: 1, ...{ x: 0, y: 0 }, heading: 0, pace: 1, hull: 0, dress: [], name: [], emblem: 0 };
  passage.straightOn();
  passage.advance(1);
  assert.ok(Math.abs(passage.ship.y - (place(0, 0)[1] - 12)) < 1e-6, `held to ×1, 12 m: ${passage.ship.y}`);
});

test("a hull sails its course at its class's way, as the room sails it: a Schooner 1.15 times the Sloop's", () => {
  const passage = new Passage(
    ISLAND,
    () => MASK,
    place(0, 0),
    0,
    (hull) => (hull === 1 ? 1.15 : 1),
  );
  const { room, word } = fakeRoom();
  passage.room = room;
  word.ownShip = { player: 1, ...{ x: 0, y: 0 }, heading: 0, pace: 1, hull: 1, dress: [], name: [], emblem: 0 };
  passage.straightOn();
  passage.advance(1);
  assert.ok(Math.abs(passage.ship.y - (place(0, 0)[1] - 12 * 1.15)) < 1e-6, `13.8 m: ${passage.ship.y}`);
  assert.ok(Math.abs(passage.speed - 12 * 1.15) < 1e-9, 'the speed its time left and its chase reckon by');
});

test("the room's word sets it right: at rest where it has it, or laid there when it drifts off its course", () => {
  const passage = new Passage(ISLAND, () => MASK, place(0, 0), 0);
  const { room, asked, word } = fakeRoom();
  passage.room = room;
  passage.straightOn();
  const [x, y] = place(80, -500);
  word.settledShip = { player: 1, x, y, heading: 0, pace: 60, hull: 0, dress: [], name: [], emblem: 0 };
  passage.advance(0);
  assert.deepEqual([passage.ship.x, passage.ship.y], [x, y], '80 m off its line: laid where the room has it');
  assert.equal(asked.length, 2, 'and its course set again from there');
  word.settledShip = { player: 1, x, y: y - 300, heading: 0, pace: 0, hull: 0, dress: [], name: [], emblem: 0 };
  passage.advance(1);
  assert.equal(passage.sailing, false, 'the room has it at rest short of the end: it rests');
  assert.equal(passage.stoppedShort, true, 'hove to, to be resumed');
  assert.deepEqual([passage.ship.x, passage.ship.y], [x, y - 300]);
});

const built = (name: string) =>
  readFile(builtFile(new URL(`../../../target/wasm32-unknown-unknown/release/${name}`, import.meta.url)));
const roomModule = await WebAssembly.compile(await built('room_wasm.wasm'));
const layoutText = await readFile(new URL('../../../content/world/layout.json', import.meta.url), 'utf8');

test('the sea room turns it at rest to the heading the helm faces it, and holds it where it lies', () => {
  let last: Snapshot | null = null;
  const room = LocalRoom.openSea(roomModule, layoutText, (snapshot) => (last = snapshot), 7);
  const layout = JSON.parse(layoutText) as { continents: { outline: [number, number][] }[] };
  const west = Math.min(...layout.continents.flatMap((continent) => continent.outline.map(([x]) => x)));
  const own = (): SeenShip | undefined => (last as Snapshot | null)?.ships.find((ship) => ship.player === room.player);
  room.send(courseBytes([[west - 5000, 1_500_000]], 10));
  room.pump(1);
  const before = own();
  room.send(faceBytes(2.5));
  room.pump(0.1);
  assert.deepEqual(
    [own()?.x, own()?.y, own()?.heading, own()?.pace],
    [before?.x, before?.y, 2.5, 0],
    'turned, at rest, where it lay',
  );
});

test("watched close it eases down the ladder to the world's own time a step each 0.15 s, and back up to its pace", () => {
  const passage = new Passage(ISLAND, () => MASK, place(0, 0), 0);
  const { room, asked, word } = fakeRoom();
  passage.room = room;
  passage.straightOn();
  const paces = () => asked.map((said) => Number(said.split('×')[1]));
  for (let frame = 0; frame < 60; frame++) passage.advance(0.05, true);
  assert.deepEqual(
    paces(),
    [60, 40, 30, 20, 10, 5, 1],
    "straight on's ×60, then down each step to the world's own time",
  );
  assert.equal(passage.pace, 60, 'the pace it was set at is not changed');
  assert.equal(passage.note, 'Sailing straight on', 'said only once the room has it');
  const before = passage.ship.y;
  passage.advance(1, true);
  assert.ok(Math.abs(before - passage.ship.y - 12) < 1e-6, `its true speed, 12 m a second: ${before - passage.ship.y}`);
  word.settledShip = {
    player: 1,
    x: passage.ship.x,
    y: passage.ship.y,
    heading: 0,
    pace: 1,
    hull: 0,
    dress: [],
    name: [],
    emblem: 0,
  };
  assert.equal(passage.note, 'Sailing straight on · True speed while you watch close.');
  word.settledShip = null;
  asked.length = 0;
  for (let frame = 0; frame < 60; frame++) passage.advance(0.05, false);
  assert.deepEqual(paces(), [5, 10, 20, 30, 40, 60], 'the view risen, back up the ladder to the pace it was set at');
  assert.equal(passage.note, 'Sailing straight on');
});

test('a voyage sails at the pace it was set at: ×200 planned, ×60 clicked; eased to ×1 while watched, then back', () => {
  const passage = new Passage(ISLAND, () => MASK, place(0, 0), 0);
  const { room, asked } = fakeRoom();
  passage.room = room;
  passage.sailTo(place(0, -9_000), PLANNED_PACE);
  for (let frame = 0; frame < 20; frame++) passage.advance(0.05, false);
  assert.equal(passage.pace, PLANNED_PACE);
  assert.match(asked.at(-1) ?? '', /×200$/, 'planned on the map, it eases up to ×200');
  for (let frame = 0; frame < 60; frame++) passage.advance(0.05, true);
  assert.match(asked.at(-1) ?? '', /×1$/, "watched close, the world's own time");
  passage.sailTo(place(0, -9_000));
  for (let frame = 0; frame < 60; frame++) passage.advance(0.05, false);
  assert.equal(passage.pace, CLICK_PACE);
  assert.match(asked.at(-1) ?? '', /×60$/, 'set by a click, back up to ×60 once not watched');
  passage.sailTo(place(0, -9_000), PLANNED_PACE);
  passage.stop();
  passage.resume();
  assert.equal(passage.pace, PLANNED_PACE, 'resumed at the pace it was set at');
});

test('stopped short it stays bound where it was, to be resumed; a voyage let go keeps nothing to resume', () => {
  const passage = new Passage(ISLAND, () => MASK, place(0, 0), 0);
  passage.sailTo(place(0, -9_000));
  passage.stop();
  assert.deepEqual([passage.bound, passage.stoppedShort], [place(0, -9_000), true]);
  passage.letGo();
  passage.resume();
  assert.deepEqual([passage.bound, passage.stoppedShort, passage.course], [null, false, []]);
});

test('a pace step the room refused is asked again once its word comes, until the two agree', () => {
  const passage = new Passage(ISLAND, () => MASK, place(0, 0), 0);
  const { room, asked, word } = fakeRoom();
  passage.room = room;
  passage.straightOn();
  for (let frame = 0; frame < 60; frame++) passage.advance(0.05, true);
  asked.length = 0;
  // The room still sails it at x5: the last step down was refused.
  word.settledShip = {
    player: 1,
    x: passage.ship.x,
    y: passage.ship.y,
    heading: 0,
    pace: 5,
    hull: 0,
    dress: [],
    name: [],
    emblem: 0,
  };
  passage.advance(0.05, true);
  assert.match(asked.at(-1) ?? '', /×1$/, 'the world’s own time asked again');
  assert.equal(passage.note, 'Sailing straight on', 'not said while the room has it at another pace');
  word.settledShip = { ...word.settledShip, pace: 1 };
  asked.length = 0;
  passage.advance(0.05, true);
  assert.deepEqual(asked, [], 'once they agree, nothing more is sent');
});

/** Open water 100 km by 20 km in 2 km cells; the sea east of 60 km locked. */
const OPEN_WIDTH = 50;
const OPEN_HEIGHT = 10;
const openWater: SeaMask = {
  width: OPEN_WIDTH,
  height: OPEN_HEIGHT,
  leftM: 0,
  topM: 0,
  cellM: 2_000,
  land: new Uint8Array(OPEN_WIDTH * OPEN_HEIGHT),
  coastM: new Float32Array(OPEN_WIDTH * OPEN_HEIGHT).fill(1e9),
};
const eastLocked = { at: ([x]: readonly [number, number]) => x >= 60_000, cell: (x: number) => x >= 60_000 };

test('a course into a locked sea is refused, and one in the open sea keeps out of it and off its edge', () => {
  const passage = new Passage([], () => openWater, [10_000, 10_000], 0);
  passage.locked = eastLocked;
  assert.deepEqual(passage.planTo([70_000, 10_000]), { ok: false, why: 'Sea locked.' });
  const course = passage.planTo([54_000, 10_000]);
  assert.ok(course.ok && course.points.every(([x]) => x < 60_000), 'within the open sea');
  passage.sailTo([70_000, 10_000]);
  assert.equal(passage.sailing, false, 'nor set sail for');
});

test('a way that winds past what the sea room takes in one course is not set, and the voyage line says why', () => {
  // A channel snaking down past seventy walls, each open at one end and the next at the other.
  const rows = Array.from({ length: 141 }, (_unused, row) => {
    if (row % 2 === 0) return '.'.repeat(12);
    return (row - 1) % 4 === 0 ? `.${'#'.repeat(11)}` : `${'#'.repeat(11)}.`;
  });
  const heights = rows.flatMap((row) => [...row].map((cell) => (cell === '#' ? 50 : -20)));
  const [leftM, topM] = place(0, 0);
  const mask = maskFromGrid({ width: 12, height: rows.length, leftM, topM, cellM: 1_000, heights }, 1_000);
  const [start, end] = [place(5_500, 500), place(5_500, 140_500)];
  const passage = new Passage([], () => mask, start, 0);
  const { room, asked } = fakeRoom();
  passage.room = room;
  const planned = passage.planTo(end);
  assert.ok(!planned.ok && /Too winding/.test(planned.why), JSON.stringify(planned).slice(0, 120));
  passage.sailTo(end);
  assert.match(passage.note, /Too winding/);
  assert.deepEqual(asked, [], 'nothing sent for the room to refuse');
  // Half the channel is within the course, and sailed.
  const near = passage.planTo(place(5_500, 40_500));
  assert.ok(near.ok && near.points.length - 1 <= COURSE_POINTS.most, 'a nearer place plans');
});
