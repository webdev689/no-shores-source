import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import course from '../../../content/testground/course.json' with { type: 'json' };
import type { GearState } from './gearMessages.ts';
import { LocalRoom } from './localRoom.ts';

const MODULE = new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
const compiled = new WebAssembly.Module(
  await readFile(MODULE).catch(() => {
    throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
  }),
);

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

test("a node's room in the page stands its player at the landing zone chosen, as the servers do", async () => {
  const text = await readFile(new URL('../../../generated/nodes/saltgrass-downs.json', import.meta.url), 'utf8');
  const node = JSON.parse(text) as {
    readonly spawns: readonly (readonly number[])[];
    readonly landings: readonly { readonly at: readonly number[] }[];
  };
  const zone = node.landings[2]?.at;
  assert.ok(zone && node.landings.length === 3, 'the Downs have their three landing zones');
  const seen: { x: number; y: number }[] = [];
  const room = LocalRoom.openNode(
    compiled,
    text,
    (snapshot) => {
      const own = snapshot.players[0];
      if (own) seen.push({ x: own.body.x, y: own.body.y });
    },
    false,
    { at: [zone[0] ?? 0, zone[1] ?? 0] },
  );
  room.pump(2);
  const stood = seen.at(-1);
  assert.ok(
    stood && Math.hypot(stood.x - (zone[0] ?? 0), stood.y - (zone[1] ?? 0)) < 2,
    `at the zone: ${JSON.stringify(stood)}`,
  );
});
