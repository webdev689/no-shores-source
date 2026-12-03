import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import notesFile from '../../../../content/explore/notes.json' with { type: 'json' };
import { state } from '../../network/gearForTests.ts';
import { ASKS, type GearAsk } from '../../network/gearMessages.ts';
import type { ForestQuestState } from '../../network/forestMessages.ts';
import type { Placed } from '../../player/figures.ts';
import type { ForestDead, ForestTract } from '../../rules/forestRules.ts';
import { BODY_MODEL, findUse, SEARCH_REACH_M } from '../finds.ts';
import {
  CACHE_DEEPER,
  type DeadBlock,
  ForestDeadShown,
  MARKED_DEEPER,
  NOTE_REACH_M,
  noteAt,
  noteNode,
  noteWords,
  questlineTracker,
} from './forestDead.ts';

const DEAD: readonly ForestDead[] = [
  { at: [0, 0], facing: 0, kind: 'posed', note: 0, look: 1 },
  { at: [10, 0], facing: 1, kind: 'note', note: 4, look: 2 },
  { at: [20, 0], facing: 2, kind: 'search', note: 0, look: 3 },
];
const BLOCK: DeadBlock = {
  tract: { dead: DEAD, marks: { body: [40, 0], cache: [60, 0] } } as unknown as ForestTract,
  depth: 3,
  hub: 'underbough',
  week: 2900,
};
const quest = (from: number, step: ForestQuestState['step'], week = 2900): ForestQuestState => ({
  hub: 'underbough',
  week,
  from,
  step,
});

test("the page's note reach and questline depths are the room's", async () => {
  // Written by `cargo test -p room` (public/page_numbers_tests.rs).
  const written = await readFile(new URL('../../../../target/protocol/room-numbers.json', import.meta.url), 'utf8');
  const room = JSON.parse(written) as Record<string, number>;
  assert.deepEqual(
    [room.bodyModel, room.noteReach, room.markedDeeper, room.cacheDeeper],
    [BODY_MODEL, NOTE_REACH_M, MARKED_DEEPER, CACHE_DEEPER],
  );
});

test('every note reads in a few short plain lines', () => {
  assert.ok(notesFile.notes.length >= 12);
  for (const [place, said] of notesFile.notes.entries()) {
    assert.equal(noteWords(place), said);
    assert.ok(said.split(/\s+/).length <= 40 && !said.includes(String.fromCharCode(0x2014)), said);
  }
  assert.equal(noteWords(notesFile.notes.length), null);
});

test('E beside a body with a note reads it and asks the room, then puts it down; no other body has one', () => {
  assert.equal(noteAt(DEAD, 0, 0), null, 'a body posed where it fell');
  assert.equal(noteAt(DEAD, 20, 0), null, 'a body to search');
  assert.equal(noteAt(DEAD, 10 + NOTE_REACH_M + 0.1, 0), null, 'out of reach');
  assert.equal(noteAt(DEAD, 10 + NOTE_REACH_M - 0.1, 0), 1);
  const shown = new ForestDeadShown(() => undefined);
  const asked: GearAsk[] = [];
  const read = shown.use(BLOCK, 11, 0, (each) => asked.push(each));
  assert.equal(read?.words, 'Read the note');
  read?.run();
  assert.deepEqual(asked, [{ kind: ASKS.forestRead, node: 1 }]);
  const ui = { size: { width: 1280, height: 720 }, safe: { top: 0, right: 0, bottom: 0, left: 0 } };
  const panel = JSON.stringify(shown.layer(ui as never, BLOCK));
  assert.ok(panel.includes(JSON.stringify(notesFile.notes[4]).slice(1, -1)), 'its words in the panel');
  assert.equal(shown.use(BLOCK, 11, 0, () => undefined)?.words, 'Put the note down');
  shown.frame([], BLOCK, null, [10 + NOTE_REACH_M + 2, 0], () => 0);
  assert.equal(shown.layer(ui as never, BLOCK), null, 'put down once walked off');
  assert.ok(JSON.stringify(noteNode('Grey cloaks on the road again.', ui.size)).includes('A NOTE'));
});

test('a body is searched by holding E beside it, named a body', () => {
  const gear = state({
    searchables: [{ number: 3, box: [19.5, -0.5, 20.5, 0.5], foot: 0, top: 0.4, model: BODY_MODEL }],
  });
  const use = findUse([20, -0.5 - SEARCH_REACH_M + 0.1, 0], gear, () => undefined);
  assert.equal(use?.words, 'Hold to search the body');
});

test('the dead lie posed where they fell, and a questline’s marked body for its reader in its block alone', () => {
  const forgotten: number[] = [];
  const shown = new ForestDeadShown((id) => forgotten.push(id));
  const folk: Placed[] = [];
  shown.frame(folk, BLOCK, null, [0, 0], () => 2);
  assert.equal(folk.length, DEAD.length);
  assert.ok(folk.every((one) => one.anim === 'fallen' && one.frame === 0 && one.z === 2));
  assert.deepEqual(
    folk.map((one) => [one.x, one.y, one.facing]),
    DEAD.map((body) => [...body.at, body.facing]),
  );
  shown.frame(folk, BLOCK, quest(1, 'marked', 2899), [0, 0], () => 2);
  assert.equal(folk.length, DEAD.length, "another week's questline marks nothing here");
  shown.frame(folk, BLOCK, quest(1, 'marked'), [0, 0], () => 2);
  assert.equal(folk.length, DEAD.length + 1);
  assert.deepEqual([folk.at(-1)?.x, folk.at(-1)?.y], [40, 0], 'the marked body at its mark');
  assert.deepEqual(shown.waypoint(BLOCK, quest(1, 'marked')), [40, 0]);
  assert.deepEqual(shown.waypoint(BLOCK, quest(-1, 'cache')), [60, 0]);
  assert.equal(shown.waypoint(BLOCK, quest(2, 'marked')), null, 'its mark deeper');
  shown.frame(folk, BLOCK, null, [0, 0], () => 2);
  assert.equal(folk.length, DEAD.length, 'gone with the questline');
  shown.leave();
  assert.equal(folk.length, 0);
  assert.equal(forgotten.length, DEAD.length + 1);
});

test('the tracker leads a questline to its depth, then to its marked body or its cache', () => {
  assert.deepEqual(questlineTracker(quest(1, 'marked'), 2), {
    name: 'Questline',
    task: 'The marked body',
    steps: [{ text: 'Reach depth 3', done: false }, { text: 'Search the marked body' }],
  });
  assert.deepEqual(questlineTracker(quest(1, 'cache'), 5).steps, [
    { text: 'Reach depth 5', done: true },
    { text: 'Open the cache' },
  ]);
  const shown = new ForestDeadShown(() => undefined);
  assert.equal(shown.tracker(BLOCK, quest(1, 'marked', 2899)), null, "another week's");
  assert.equal(shown.tracker(BLOCK, quest(1, 'marked'))?.name, 'Questline');
});
