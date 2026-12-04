// A Chasm's moving platform on the page: drawn where the room's clock puts it, waiting at each stone and gliding
// between them; a solid of the page's course where it stands; heard grinding as it glides and not as it waits; and a
// rider on it predicted by the page as its room carries them, with nothing snapping back.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import bank from '../../../content/audio/sounds.json' with { type: 'json' };
import { boxesNear } from '../boxesNear.ts';
import { Fighting } from '../combat/fighting.ts';
import { LocalRoom } from '../network/localRoom.ts';
import type { Snapshot } from '../network/roomConnection.ts';
import { startCombatRules } from '../rules/combatRules.ts';
import type { Body, MovementRules } from '../rules/movementRules.ts';
import { ROOM_TICK_S } from '../sky/worldClock.ts';
import { meshBuilder } from '../models/model.ts';
import { askLayout, type Box, type DungeonLayout, seenBlocks } from './dungeonLayout.ts';
import { platformsMesh } from './dungeonJoins.ts';
import type { PlatformLaid, SpaceLayout } from './dungeonPieces.ts';
import {
  GRIND,
  glideOf,
  platformAt,
  platformBlocks,
  platformCues,
  shareAt,
  standPlatforms,
} from './dungeonPlatforms.ts';

const roomModule = (() => {
  try {
    return new WebAssembly.Module(readFileSync('client/public/room.wasm'));
  } catch {
    return null;
  }
})();
const SKIP = 'room.wasm is not built: run `npm run wasm`';
const NEAR = 1e-6;

type Chasm = {
  readonly ask: { readonly patrol: string; readonly name: string; readonly number: number };
  readonly layout: DungeonLayout;
  readonly space: SpaceLayout;
  readonly platform: PlatformLaid;
};

/** The first patrol's dungeon laid with a Chasm. */
function chasmOf(): Chasm {
  for (let nth = 0; nth < 40; nth += 1)
    for (let number = 0; number < 6; number += 1) {
      const ask = { patrol: `patrol-${nth}`, name: 'The Patrol', number };
      const layout = askLayout(roomModule!, ask);
      const space = (layout.spaces ?? []).find((each) => each.platform);
      if (space?.platform) return { ask, layout, space, platform: space.platform };
    }
  throw new Error('no patrol dungeon with a Chasm');
}

const middleOf = ([minX, minY, maxX, maxY]: Box): [number, number] => [(minX + maxX) / 2, (minY + maxY) / 2];
const ticksOf = (seconds: number) => Math.round(seconds / ROOM_TICK_S);

/** Each corner of the platforms as drawn at the room's tick `tick`. */
function drawnAt(layout: DungeonLayout, tick: number): [number, number, number][] {
  const mesh = meshBuilder();
  platformsMesh(mesh, layout, tick);
  const { positions } = mesh.model();
  return Array.from({ length: positions.length / 3 }, (unused, nth) => [
    positions[nth * 3]!,
    positions[nth * 3 + 1]!,
    positions[nth * 3 + 2]!,
  ]);
}

test("a Chasm's platform is a cell's square slab level with its stones, crossing the one gap between two", (context) => {
  if (!roomModule) return context.skip(SKIP);
  const { layout, space, platform } = chasmOf();
  const [near, far] = [space.ledges[platform.after]!, space.ledges[platform.after + 1]!];
  assert.equal(platform.half * 2, layout.cell, 'a cell square');
  assert.deepEqual([platform.bottom, platform.top], [near[4], near[5]], 'as thick as its stone and level with it');
  assert.equal(far[5], near[5], 'level with the far stone too');
  // It waits flush against each stone, touching it and not in it, and the gap between them is too long for a leap.
  const touches = (place: readonly [number, number], stone: Box) => {
    const apart = (axis: number) =>
      Math.max(stone[axis]! - (place[axis]! + platform.half), place[axis]! - platform.half - stone[axis + 2]!);
    return Math.abs(Math.max(apart(0), apart(1))) < NEAR && Math.min(apart(0), apart(1)) < 0;
  };
  assert.ok(touches(platform.from, near) && touches(platform.to, far), 'it waits touching each stone');
  const [gapEast, gapSouth] = [platform.to[0] - platform.from[0], platform.to[1] - platform.from[1]];
  assert.ok(Math.hypot(gapEast, gapSouth) >= 6.8 - layout.cell, 'the open air between is past a leap');
  assert.equal(platform.wait, 2);
  assert.equal(platform.speed, 1.5);
  assert.ok(Math.abs(Math.hypot(gapEast, gapSouth) / glideOf(platform) - 1.5) < NEAR, '1.5 m/s on the whole');
});

test("a Chasm's platform is drawn where the room's clock puts it: waiting, gliding eased, waiting, gliding back", (context) => {
  if (!roomModule) return context.skip(SKIP);
  const { layout, platform } = chasmOf();
  const glide = glideOf(platform);
  const cycle = 2 * (platform.wait + glide);
  const mixed = (share: number): [number, number] =>
    [0, 1].map((axis) => platform.from[axis]! + (platform.to[axis]! - platform.from[axis]!) * share) as [
      number,
      number,
    ];
  // The middle of what is drawn, and its top, at moments through two cycles of the room's clock.
  const moments: [number, number][] = [
    [0, 0],
    [1, 0],
    [platform.wait + glide / 4, 0.15625],
    [platform.wait + glide / 2, 0.5],
    [platform.wait + (3 * glide) / 4, 0.84375],
    [platform.wait + glide + 1, 1],
    [2 * platform.wait + glide + glide / 2, 0.5],
    [cycle + 1, 0],
    [cycle + platform.wait + glide / 2, 0.5],
  ];
  for (const [seconds, share] of moments) {
    const corners = drawnAt(layout, seconds / ROOM_TICK_S);
    assert.ok(corners.length > 0, 'it is drawn');
    const [west, east] = [
      Math.min(...corners.map((corner) => corner[0])),
      Math.max(...corners.map((corner) => corner[0])),
    ];
    const [north, south] = [
      Math.min(...corners.map((corner) => corner[1])),
      Math.max(...corners.map((corner) => corner[1])),
    ];
    const [x, y] = mixed(share);
    assert.ok(Math.abs((west + east) / 2 - x) < 1e-3 && Math.abs((north + south) / 2 - y) < 1e-3, `at ${seconds} s`);
    assert.ok(Math.abs(east - west - 2 * platform.half) < 1e-3, `a cell wide at ${seconds} s`);
    assert.ok(
      Math.abs(Math.max(...corners.map((corner) => corner[2])) - platform.top) < 1e-3,
      `its top at ${seconds} s`,
    );
    assert.ok(
      Math.abs(Math.min(...corners.map((corner) => corner[2])) - platform.bottom) < 1e-3,
      `its bottom at ${seconds} s`,
    );
  }
  // Eased: still at either end of a glide, fastest in its middle, never past 1.5 times its pace on the whole.
  const step = (seconds: number) => {
    const [a, b] = [platformAt(platform, seconds / ROOM_TICK_S), platformAt(platform, seconds / ROOM_TICK_S + 1)];
    return Math.hypot(a[0] - b[0], a[1] - b[1]) / ROOM_TICK_S;
  };
  assert.ok(step(platform.wait) < 0.05 && step(platform.wait + glide - ROOM_TICK_S) < 0.05, 'eased in and out');
  assert.ok(Math.abs(step(platform.wait + glide / 2) - 2.25) < 0.01, 'fastest in its middle');
});

test("a Chasm's platform is a solid of the page's course where it stands, and the binned course finds it there", (context) => {
  if (!roomModule) return context.skip(SKIP);
  const { layout, platform } = chasmOf();
  const blocks = seenBlocks(layout);
  const [block] = platformBlocks(layout);
  assert.ok(block && blocks.includes(block), 'in the course the camera and the shots meet');
  const near = (place: readonly [number, number]) =>
    boxesNear(blocks, place[0] - 0.1, place[1] - 0.1, place[0] + 0.1, place[1] + 0.1);
  for (let asked = 0; asked < 10; asked += 1) near(platform.from);
  for (const [tick, place] of [
    [0, platform.from],
    [ticksOf(platform.wait + glideOf(platform) + 1), platform.to],
    [0, platform.from],
  ] as const) {
    standPlatforms(layout, tick);
    const [x, y] = middleOf([block.minX, block.minY, block.maxX, block.maxY, 0, 0]);
    assert.ok(Math.hypot(x - place[0], y - place[1]) < NEAR, `stood at tick ${tick}`);
    assert.deepEqual([block.bottom, block.top], [platform.bottom, platform.top]);
    assert.ok(near(place).includes(block), `found at its place at tick ${tick}, once the course is binned`);
  }
});

test("a Chasm's platform grinds faintly as each glide starts and on through it, and is still as it waits", (context) => {
  if (!roomModule) return context.skip(SKIP);
  const { layout, platform } = chasmOf();
  assert.ok(GRIND.cue in bank.sounds, 'an existing recording');
  assert.ok(GRIND.gain < 0.5, 'faint');
  const glide = glideOf(platform);
  const cycle = 2 * (platform.wait + glide);
  // Heard frame by frame through two cycles, as the drawer asks for each frame's span of the room's clock.
  const heard: number[] = [];
  for (let tick = 0; tick < ticksOf(2 * cycle); tick += 2)
    for (const cue of platformCues(layout, tick, tick + 2)) {
      heard.push((tick + 2) * ROOM_TICK_S);
      assert.equal(cue.cue, GRIND.cue);
      const [minX, minY, maxX, maxY, , top] = platformAt(platform, tick + 2);
      assert.ok(Math.hypot(cue.at[0] - (minX + maxX) / 2, cue.at[1] - (minY + maxY) / 2) < 0.1, 'from the slab');
      assert.equal(cue.at[2], top);
    }
  const starts = [0, 1, 2, 3].map((nth) => nth * (platform.wait + glide) + platform.wait);
  const gliding = (seconds: number) => starts.some((start) => seconds > start - 0.05 && seconds < start + glide + 0.05);
  assert.ok(heard.length > 0 && heard.every(gliding), `only while it glides: ${heard.join(', ')}`);
  for (const start of starts)
    assert.ok(
      heard.some((seconds) => Math.abs(seconds - start) < 0.05),
      `as the glide at ${start} s starts: ${heard.join(', ')}`,
    );
  const each = Math.ceil(glide / GRIND.everyS);
  assert.equal(heard.length, starts.length * each, 'every so often through each glide');
  assert.deepEqual(platformCues(layout, 100, 99), [], 'none stepping back');
  assert.deepEqual(platformCues(layout, 0, ticksOf(2 * cycle)), [], 'none over a pause');
});

/** A patrol's node file, `id`'s, for a room to open its dungeons from. */
function patrolNode(id: string): string {
  const grid = (value: number) => ({
    ...{ width: 4, height: 4, left_m: -2000, top_m: -2000, cell_m: 1000, first_column: 0, first_row: 0 },
    data: Array<number>(16).fill(value),
  });
  const layers = { land: grid(10), lake_level: Array<number>(16).fill(0), rivers: [], roads: [], towns: [] };
  const ground = { ...layers, coast: grid(5000), across: grid(-50), pads: [], seed: 7 };
  const ring = [
    [-200, -200],
    [200, -200],
    [200, 200],
    [-200, 200],
  ];
  const head = {
    id,
    kind: 'patrol',
    continent: 'continent-1',
    ring,
    spawns: [[0, 180]],
    bounds: [-250, -250, 250, 250],
  };
  return JSON.stringify({ ...head, boxes: [], ground });
}

test('a player crosses a Chasm on its platform, the page predicting each tick as the room carries them', (context) => {
  if (!roomModule) return context.skip(SKIP);
  const { ask, space, platform } = chasmOf();
  const [near, far] = [space.ledges[platform.after]!, space.ledges[platform.after + 1]!];
  let fight: Fighting | null = null;
  const room = LocalRoom.openDungeon(roomModule, patrolNode(ask.patrol), ask.number, (snapshot: Snapshot) =>
    fight?.receive(snapshot),
  );
  const rules = startCombatRules(roomModule);
  assert.ok(rules.setDungeon(ask), 'the page predicts on its dungeon');
  const fighting = new Fighting(rules, room);
  fight = fighting;
  room.clearFoes();
  room.pump(ROOM_TICK_S);
  room.putPlayer(...middleOf(near));
  for (let heard = 0; heard < 2; heard += 1) room.pump(ROOM_TICK_S);
  const steps = fighting.steps({ tickSeconds: ROOM_TICK_S } as unknown as MovementRules);
  const buttons = { swing: false, shoot: false, guard: false, dodge: false, pitch: 0 };
  const cycle = 2 * (platform.wait + glideOf(platform));
  let [body, boarded, carried] = [{} as Body, false, 0];
  for (let tick = 0; tick < ticksOf(2 * cycle) + 120; tick += 1) {
    const own = fighting.own!;
    // The tick the page steps this input at: one past the room's word, heard at once from a room in the page.
    const stepAt = fighting.roomTick + 1;
    const stands = platformAt(platform, stepAt);
    const share = shareAt(platform, stepAt * ROOM_TICK_S);
    const [waitingNear, waitingFar] = [share === 0, share === 1];
    // Onto it as it waits at the near stone, still on it as it glides, off onto the far one as it waits there.
    const target = !boarded && waitingNear ? middleOf(stands) : boarded && waitingFar ? middleOf(far) : null;
    const [east, south] = target ? [target[0] - own.x, target[1] - own.y] : [0, 0];
    const walk = Math.hypot(east, south) > 0.3;
    if (target && !walk && !boarded) boarded = true;
    fighting.press(buttons);
    const controls = { forward: walk ? 1 : 0, sideways: 0, yaw: Math.atan2(east, -south) };
    body = steps.step(body, { ...controls, run: false, jump: false, crouch: false, mounted: false });
    const predicted = JSON.stringify(fighting.own);
    room.pump(ROOM_TICK_S);
    const word = fighting.own!;
    // Every tick, the room's word is the page's own.
    assert.equal(JSON.stringify(word), predicted, `tick ${tick}: no snap`);
    assert.ok(word.z >= near[5] - 1e-9, `tick ${tick}: never falls`);
    if (boarded && !walk && (word.x !== own.x || word.y !== own.y)) {
      carried += 1;
      // Carried, the rider stands on the platform as it is drawn at that tick.
      const [minX, minY, maxX, maxY, , top] = platformAt(platform, fighting.platformTicks[1]);
      assert.ok(word.x >= minX && word.x <= maxX && word.y >= minY && word.y <= maxY, `tick ${tick}: on it`);
      assert.ok(Math.abs(word.z - top) < 1e-9, `tick ${tick}: on its top`);
    }
    if (boarded && waitingFar && !walk) break;
  }
  const own = fighting.own!;
  const onFar = own.x >= far[0] && own.x <= far[2] && own.y >= far[1] && own.y <= far[3];
  assert.ok(onFar && Math.abs(own.z - far[5]) < 1e-9, `on the far stone: ${JSON.stringify(own)}`);
  assert.ok(carried > 60, `carried ${carried} ticks`);
});
