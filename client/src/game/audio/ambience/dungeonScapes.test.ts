import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import listed from '../../../../../content/audio/freesound.json' with { type: 'json' };
import { DREAD_ROLES, coldRooms } from '../../dungeonDread.ts';
import { askLayout, storeysOf } from '../../dungeonLayout.ts';
import { recorded } from '../../../soundSamples.ts';
import { scapeOf } from './scapeOf.ts';
import { dungeonHeardAt } from './dungeonHeard.ts';
import type { QuestState } from '../../../network/questMessages.ts';
import { clearedFights } from '../../bossMoments.ts';
import { QUESTS } from '../../quests/questBook.ts';
import { DUNGEON_SCAPES } from './dungeonScapes.ts';
import { DUNGEON_AMBIENCES, ambienceOf, dungeonAmbienceOf, underground } from './law.ts';

const roomModule = (() => {
  try {
    return new WebAssembly.Module(readFileSync('client/public/room.wasm'));
  } catch {
    return null;
  }
})();

const scapes = Object.values(DUNGEON_SCAPES);
const recordingsOf = (scape: (typeof scapes)[number]) => [
  ...scape.beds.map((layer) => layer.recorded),
  ...scape.voices.map((voice) => voice.recorded),
];

test("each style's ambience is detailed: its own air, the drone and the torch, many voices, its own room", () => {
  for (const key of DUNGEON_AMBIENCES) {
    const scape = DUNGEON_SCAPES[key];
    assert.equal(scapeOf(key), scape);
    assert.ok(underground(key), `${key}: no hour or weather reaches it`);
    const beds = scape.beds.map((layer) => layer.recorded);
    assert.ok(beds.length >= 5, `${key}: its beds`);
    assert.ok(beds.includes('amb.breach.drone') && beds.includes('amb.dungeon.torch'), key);
    assert.ok(scape.voices.length >= 10, `${key}: its voices`);
    for (const voice of scape.voices)
      assert.ok(voice.at === 'cave' || voice.at === 'picks', `${key}: ${voice.recorded} round the ear or the picks'`);
  }
  // A dig sounds in its style's own room.
  const styles = DUNGEON_AMBIENCES.filter((key) => !key.endsWith('.dig')).map((key) => DUNGEON_SCAPES[key]);
  assert.equal(new Set(styles.map((scape) => JSON.stringify(scape.room))).size, styles.length, 'no two rooms alike');
  assert.equal(
    DUNGEON_SCAPES['dungeon.sanctum'].room.seconds,
    Math.max(...scapes.map((scape) => scape.room.seconds)),
    "the temple's tail the longest",
  );
});

test('every sound a dungeon plays is a Freesound cue the owner picked, and every amb.dungeon cue is played', () => {
  const cues = new Map(listed.cues.map((cue) => [cue.id, cue]));
  const played = new Set(scapes.flatMap(recordingsOf));
  for (const id of played) {
    assert.ok(cues.has(id), `${id} is listed`);
    assert.ok(recorded(id), `${id} is picked and published, so it sounds`);
  }
  for (const id of cues.keys()) if (id.startsWith('amb.dungeon.')) assert.ok(played.has(id), `${id} is played`);
});

test('the deep, the dread and the torch drive their layers alone: none drives the air of a style', () => {
  for (const scape of scapes) {
    const [air] = scape.beds;
    assert.equal(air?.drive, undefined, `${scape.title}: its own air always`);
    const driven = (drive: string) => scape.voices.filter((voice) => voice.drive === drive).length;
    assert.ok(driven('dread') >= 3 && driven('deep') >= 2, scape.title);
  }
});

test("a style's ambience: the passages' chalk as the caverns, their barrow as the crypt, an unknown style as the crypt", () => {
  assert.equal(dungeonAmbienceOf('mines'), 'dungeon.mines');
  assert.equal(dungeonAmbienceOf('chalk'), 'dungeon.caverns');
  assert.equal(dungeonAmbienceOf('barrow'), 'dungeon.crypt');
  assert.equal(dungeonAmbienceOf('nowhere'), 'dungeon.crypt');
  const place = { kind: 'dungeon', climate: 'swamp', style: 'halls', deep: 0.2, dread: 0, lit: 1 } as const;
  assert.equal(ambienceOf(place), 'dungeon.halls');
});

test('where the listener stands: its style, deeper by its storey, dread in a room of dread, unlit in a cold room', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  let [dreadSeen, coldSeen, deepest] = [false, false, 0];
  for (const seed of [11, 23, 37, 41, 59, 61, 73, 89]) {
    const layout = askLayout(roomModule, { seed, style: 'crypt', name: '' });
    const cold = coldRooms(layout);
    const plane = layout.columns * layout.rows;
    layout.rooms.forEach((room, number) => {
      // One of the room's own cells: a ring's middle is rock.
      const index = layout.cells.indexOf(number);
      const [storey, inPlane] = [Math.floor(index / plane), index % plane];
      const z = -storey * (layout.storeyM ?? 8);
      const [column, row] = [inPlane % layout.columns, Math.floor(inPlane / layout.columns)];
      const point = [(column + 0.5) * layout.cell, (row + 0.5) * layout.cell, z] as const;
      const heard = dungeonHeardAt(layout, point);
      assert.equal(heard.dread, DREAD_ROLES.has(room.role) ? 1 : 0, `${room.name}`);
      assert.equal(heard.lit, cold.has(number) ? 0 : 1, `${room.name}`);
      assert.ok(Math.abs(heard.deep - (0.2 + 0.8 * Math.min(1, storey / 4))) < 1e-9, `${room.name}`);
      [dreadSeen, coldSeen] = [dreadSeen || heard.dread === 1, coldSeen || heard.lit === 0];
      deepest = Math.max(deepest, heard.deep);
    });
    assert.ok(storeysOf(layout) >= 1);
  }
  assert.ok(dreadSeen && coldSeen && deepest > 0.5, 'dread rooms, cold rooms and deep storeys are heard');
});

test("a mission's dig: wind at its mouth, the next post's picks until it is come into, the hum near the pit", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const fights = layout.mission?.fights ?? [];
  const middle = (room: number) => {
    const found = layout.rooms[room]!;
    const z = -(found.storey ?? 0) * (layout.storeyM ?? 8);
    return [(found.x + found.width / 2) * layout.cell, (found.y + found.depth / 2) * layout.cell, z] as const;
  };
  const quiet = { fighting: false, fallen: false };
  const mouth = dungeonHeardAt(layout, [layout.arrival.x, layout.arrival.y, 0], quiet);
  assert.ok((mouth.mouth ?? 0) > 0.9 && mouth.hum === 0 && mouth.tithe === 1, 'the wind at the mouth');
  assert.deepEqual(mouth.dig?.picks?.slice(0, 2), middle(fights[0]!.room).slice(0, 2), "the first post's picks");
  const first = dungeonHeardAt(layout, middle(fights[0]!.room), { fighting: true, fallen: false });
  assert.equal(first.picks, 0, 'a fight begun stops them');
  const after = dungeonHeardAt(layout, middle(fights[0]!.room), quiet);
  assert.deepEqual(after.dig?.picks?.slice(0, 2), middle(fights[1]!.room).slice(0, 2), 'come into, the next post');
  const again = dungeonHeardAt(layout, [layout.arrival.x, layout.arrival.y, 0], { ...quiet, trip: {} });
  assert.deepEqual(again.dig?.picks?.slice(0, 2), middle(fights[0]!.room).slice(0, 2), 'a new trip hears it afresh');
  const end = middle(layout.end);
  const atPit = dungeonHeardAt(layout, end, quiet);
  assert.ok((atPit.hum ?? 0) > 0.8 && atPit.mouth === 0 && atPit.dig?.pit, 'the hum at the pit');
  const fallen = dungeonHeardAt(layout, end, { fighting: false, fallen: true });
  assert.ok(fallen.hum === 0 && fallen.dig?.pit === null, 'quiet once its boss has fallen');
  const plain = dungeonHeardAt(askLayout(roomModule, { seed: 11, style: 'caverns', name: '' }), [5, 5, 0], quiet);
  assert.deepEqual([plain.mouth, plain.picks, plain.hum, plain.tithe, plain.dig], [0, 0, 0, 0, undefined]);
  // Its beds and voices are driven by the dig alone.
  for (const scape of [DUNGEON_SCAPES['dungeon.caverns.dig'], DUNGEON_SCAPES['dungeon.mines.dig']]) {
    assert.ok(scape.beds.some((layer) => layer.at === 'pit' && layer.drive === 'hum'));
    assert.ok(scape.voices.filter((voice) => voice.at === 'picks').every((voice) => voice.drive === 'picks'));
  }
});

test("a great space's waterfall is heard from the stretch of it nearest, louder nearer, and in no other space", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  let heard = 0;
  for (const style of ['caverns', 'mines', 'crypt'] as const) {
    const layout = askLayout(roomModule, { seed: 1, style, name: '' });
    const falls = (layout.spaces ?? []).flatMap((space) =>
      space.sights?.spectacle?.kind === 'falls' ? [space.sights.spectacle] : [],
    );
    assert.equal(falls.length > 0, style !== 'crypt', `${style}: a waterfall only in the caverns and the mines`);
    const far = dungeonHeardAt(layout, [layout.arrival.x, layout.arrival.y, 0]);
    for (const { pool, top, foot } of falls) {
      const beside = dungeonHeardAt(layout, [pool[0] + 2, pool[1], foot + 1.7]);
      assert.ok((beside.falls ?? 0) > 0.9, `${style}: loud by its pool`);
      assert.deepEqual(beside.fallsAt, [pool[0], pool[1], foot + 1.7], 'its water falling beside the ear');
      const above = dungeonHeardAt(layout, [pool[0], pool[1] + 10, top + 30]);
      assert.equal(above.fallsAt?.[2], top, 'from above, its cleft');
      assert.ok((far.falls ?? 0) < (beside.falls ?? 0), `${style}: quieter far from it`);
      heard += 1;
    }
    if (!falls.length) assert.deepEqual([far.falls, far.fallsAt], [0, null], `${style}: no waterfall heard`);
  }
  assert.ok(heard > 0, 'a waterfall was heard');
  for (const key of ['dungeon.caverns', 'dungeon.mines'] as const)
    assert.ok(
      DUNGEON_SCAPES[key].beds.some((layer) => layer.at === 'falls' && layer.drive === 'falls'),
      key,
    );
});

test("only the mission's dig lays the dig's beds: a plain cave or mine fetches and loops none of them", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const quiet = { fighting: false, fallen: false };
  const heardIn = (layout: ReturnType<typeof askLayout>, where: readonly [number, number, number]) =>
    ambienceOf({ kind: 'dungeon', climate: 'highland', ...dungeonHeardAt(layout, where, quiet) });
  const digBeds = (key: ReturnType<typeof ambienceOf>) =>
    (DUNGEON_SCAPES[key as keyof typeof DUNGEON_SCAPES]?.beds ?? []).filter(
      (layer) =>
        layer.at === 'pit' || [layer.drive].flat().some((drive) => ['mouth', 'hum', 'tithe'].includes(drive ?? '')),
    );
  for (const style of ['caverns', 'mines'] as const) {
    const plain = askLayout(roomModule, { seed: 11, style, name: '' });
    const key = heardIn(plain, [plain.arrival.x, plain.arrival.y, 0]);
    assert.equal(key, `dungeon.${style}`);
    assert.deepEqual(digBeds(key), [], `a plain ${style} dungeon lays no dig bed`);
  }
  const mission = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const key = heardIn(mission, [mission.arrival.x, mission.arrival.y, 0]);
  assert.ok(key.endsWith('.dig') && digBeds(key).length === 4, `the mission's dig lays its own: ${key}`);
});

test("a post its company has cleared is heard no more, by the story's own catch-up, even before the listener comes", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const fights = layout.mission?.fights ?? [];
  const storyAt = (id: string, counts = [0]): QuestState => {
    const quest = QUESTS.findIndex((each) => each.tasks.some((task) => task.id === id));
    const task = QUESTS[quest]?.tasks.findIndex((each) => each.id === id) ?? -1;
    return { quest: quest + 1, task, counts, done: [], choices: [], at: null };
  };
  const centre = (room: number) => {
    const found = layout.rooms[room]!;
    return [(found.x + found.width / 2) * layout.cell, (found.y + found.depth / 2) * layout.cell] as const;
  };
  const mouth = [layout.arrival.x, layout.arrival.y, 0] as const;
  const heardAt = (story: QuestState) =>
    dungeonHeardAt(layout, mouth, { fighting: false, fallen: false, trip: {}, cleared: clearedFights(story) });
  // The first post cleared by those ahead: a trailing player at the mouth hears the second post's diggers.
  assert.deepEqual(heardAt(storyAt('the-second-post')).dig?.picks?.slice(0, 2), centre(fights[1]!.room));
  // Its own clear met in the task at hand counts too.
  assert.deepEqual(heardAt(storyAt('the-first-post', [1])).dig?.picks?.slice(0, 2), centre(fights[1]!.room));
  // Every post cleared, as at Hask's fight: no picks anywhere, and never again that trip.
  const trip = {};
  const late = { fighting: false, fallen: false, trip, cleared: clearedFights(storyAt('bailiff-hask')) };
  assert.equal(dungeonHeardAt(layout, mouth, late).dig?.picks, null);
  assert.equal(dungeonHeardAt(layout, mouth, { fighting: false, fallen: false, trip }).dig?.picks, null, 'never again');
});
