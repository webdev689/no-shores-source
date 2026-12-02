import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { isleMarksOf } from '../client/src/game/mapMarks.ts';
import { SEA_KIND, seaBannerOf, seaSchedule, strikeMapOf } from '../client/src/game/seaEventsLaw.ts';
import { readFromRoom } from '../client/src/network/messages.ts';
import { seaRequestText } from '../client/src/network/localRoom.ts';
import islands from '../content/world/islands.json' with { type: 'json' };
import { PUBLIC_PHASE } from '../client/src/network/publicMessages.ts';
import { startWatersRules } from '../client/src/rules/watersRules.ts';
import { startRoomDoor } from './roomDoor.ts';
import { SEA_PORTS, SEA_REQUEST } from './seaPorts.ts';
import layout from '../content/world/layout.json' with { type: 'json' };

const built = (name: string) =>
  readFile(new URL(`../target/wasm32-unknown-unknown/release/${name}.wasm`, import.meta.url)).catch(() => {
    throw new Error(`${name}.wasm is not built: run \`npm run wasm\` first`);
  });

/** Whether the island of continent `id` is named, its sea open. */
const named = (id: string) => id in islands;

/** A minute a convoy starts in the Sunscorch Coves (crates/room/src/sea_events_tests.rs `CONVOY_MINUTE`). */
const CONVOY_MINUTE = 60 * 480_000;

test('the sea opened through WebAssembly runs the scheduled convoy and stands the day’s strike where players sail, as the page reads and marks them', async () => {
  const module = new WebAssembly.Module(await built('room_wasm'));
  const sea = startRoomDoor(module);
  assert.equal(sea.openSea(SEA_REQUEST, 7), true);
  assert.equal(sea.minute(CONVOY_MINUTE), true);
  const player = sea.join();
  sea.tick();
  const seen = readFromRoom(sea.snapshot(player));
  assert.equal(seen?.kind, 'snapshot');
  if (seen?.kind !== 'snapshot') return;
  const event = seen.public;
  assert.equal(event?.kind, seaSchedule('continent-4', CONVOY_MINUTE)?.kind, 'the page’s schedule is the room’s');
  assert.equal(event?.kind, SEA_KIND.convoy);
  assert.equal(event?.phase, PUBLIC_PHASE.running);
  assert.equal(seaBannerOf(event, 'x')?.title, 'The Tithe Convoy');
  const strike = seen.strike ?? null;
  assert.equal(strike?.state, 'waiting');
  // The Tithe's own waters are locked while their islands wait for names: the strike stands in the Tithe's sea off
  // Overlook, where the Journal says it does.
  const rules = startWatersRules(module);
  rules.open(JSON.stringify(layout), SEA_PORTS);
  const water = rules.waterAt(strike?.at ?? [0, 0]);
  assert.equal(water?.holder, 'grey-tithe');
  const journal = JSON.parse(sea.activities(CONVOY_MINUTE)) as { seaStrike: { water: string } };
  assert.equal(layout.continents[water?.continent ?? -1]?.id, journal.seaStrike.water);
  const marks = isleMarksOf([], [], [], { strike, event });
  assert.deepEqual(
    marks.map((mark) => mark.kind),
    ['strike', 'event'],
  );
  assert.deepEqual(marks[0]?.words, strikeMapOf(strike)?.words);
});

test('the page’s own sea, opened as playing alone opens it, locks the unnamed islands’ seas as the page does, so the strike stands where the page sails', async () => {
  const module = new WebAssembly.Module(await built('room_wasm'));
  const sea = startRoomDoor(module);
  assert.equal(sea.openSea(seaRequestText(JSON.stringify(layout), SEA_PORTS), 7), true);
  assert.equal(sea.minute(CONVOY_MINUTE), true);
  const player = sea.join();
  sea.tick();
  const seen = readFromRoom(sea.snapshot(player));
  const strike = seen?.kind === 'snapshot' ? (seen.strike ?? null) : null;
  assert.ok(strike, 'the strike stands');
  const rules = startWatersRules(module);
  rules.open(JSON.stringify(layout), SEA_PORTS);
  const continent = layout.continents[rules.waterAt(strike.at)?.continent ?? -1]?.id ?? '';
  assert.ok(named(continent), `in a named island's sea, ${continent}, which the page sails`);
});
