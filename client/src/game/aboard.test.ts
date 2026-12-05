import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import type { GearState } from '../network/gearMessages.ts';
import type { QuestState } from '../network/questMessages.ts';
import type { Cards } from '../player/cards.ts';
import { type Dress, plainDress } from '../player/dressing.ts';
import { IDLE } from '../player/input.ts';
import type { Walker } from '../player/walker.ts';
import { type Body, startMovementRules } from '../rules/movementRules.ts';
import { SLOOP_DECK } from '../ships/deck.ts';
import { Aboard, type HelmRoom } from './aboard.ts';
import { STRANGER_DRESS } from './prologue/shore.ts';
import { QUESTS } from './quests/questBook.ts';

const built = (name: string) =>
  readFile(new URL(`../../../target/wasm32-unknown-unknown/release/${name}`, import.meta.url));
const rules = await startMovementRules(await built('movement_wasm.wasm'));

const TOLLHAVEN = QUESTS.findIndex((quest) => quest.id === 'tollhaven');
const storyAt = (task: string): QuestState => ({
  quest: TOLLHAVEN + 1,
  task: QUESTS[TOLLHAVEN]?.tasks.findIndex((each) => each.id === task) ?? -1,
  counts: [],
  done: [],
  choices: [],
  at: null,
});
const LYING = { x: 0, y: 0, heading: 0, scale: 1, heave: 0, pitch: 0, roll: 0 };

/** The dresses drawn aboard her under way, the story where `story` has it: with the player walking her deck, and
 *  with the player back at her wheel. */
function drawnAboard(story: QuestState | undefined) {
  const room: HelmRoom & { onDeck: { acknowledged: number; body: Body } | null } = {
    onDeck: null,
    words: 0,
    walk: () => undefined,
    leaveHelm: () => undefined,
    takeHelm: () => undefined,
    gearSent: { story } as GearState,
  };
  const you = { id: 1, dress: plainDress('human', 0.3) };
  const walker = {
    player: { view: 'third' },
    you,
    frame: () => undefined,
    figure: () => null,
    ridesIn: () => undefined,
  } as unknown as Walker;
  let drawn: Dress[] = [];
  const forge = { frames: () => 1, card: (_id: number, dress: Dress) => (drawn.push(dress), {}) };
  const aboard = new Aboard({ movement: rules, walker, forge: forge as unknown as Cards }, SLOOP_DECK);
  aboard.leaveHelm(room);
  room.onDeck = { acknowledged: 0, body: walker.player.body };
  aboard.step(1 / 60, 0, IDLE, false, room);
  aboard.figures(LYING, [0, 20, 5], 0, true, false);
  const walking = drawn;
  drawn = [];
  aboard.drop();
  aboard.figures(LYING, [0, 20, 5], 0, true, false);
  return { walking, atHelm: drawn };
}

test('from setting sail out of Tollhaven Kerra is her helmsman, at the wheel while the player walks her deck', () => {
  assert.ok(!drawnAboard(storyAt('portreeve-calder')).walking.includes(STRANGER_DRESS), 'before, a plain hand');
  assert.ok(!drawnAboard(undefined).walking.includes(STRANGER_DRESS), 'before the story’s word, a plain hand');
  const sailing = drawnAboard(storyAt('set-sail'));
  assert.ok(sailing.walking.includes(STRANGER_DRESS), 'Kerra at the wheel');
  assert.ok(!sailing.atHelm.includes(STRANGER_DRESS), 'the player holding the helm stands at it in her place');
  const done = Array.from({ length: TOLLHAVEN + 1 }, (_each, index) => (index === TOLLHAVEN ? 1 : 0));
  const after = drawnAboard({ ...storyAt('set-sail'), quest: 0, done });
  assert.ok(after.walking.includes(STRANGER_DRESS), 'and on after the quest is done');
});

test("the sea's word on the nearest school is said only with the ship at rest and the player busy with nothing", () => {
  const walker = { player: { view: 'third' }, you: { id: 1, dress: plainDress('human', 0.3) } } as unknown as Walker;
  const forge = { frames: () => 1, card: () => ({}) } as unknown as Cards;
  const aboard = new Aboard({ movement: rules, walker, forge }, SLOOP_DECK);
  const roomAt = (pace: number) =>
    ({
      words: 0,
      walk: () => undefined,
      leaveHelm: () => undefined,
      takeHelm: () => undefined,
      gearSent: null,
      lines: { anglers: [], acknowledged: 0 },
      own: 1,
      ownShip: { hull: 0, x: 0, y: 0, pace },
      schools: [[0, -1_000]],
    }) as unknown as HelmRoom;
  aboard.step(1 / 60, 0, IDLE, false, roomAt(0));
  assert.equal(aboard.schoolWords(false), 'A school rises to the north');
  assert.equal(aboard.schoolWords(true), null, 'in a fight, or boarding another deck');
  aboard.step(1 / 60, 0, IDLE, false, roomAt(2));
  assert.equal(aboard.schoolWords(false), null, 'under way');
});
