import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import type { GearState } from '../network/gearMessages.ts';
import { readFromRoom } from '../network/messages.ts';
import { speaking } from '../speech/dialogue.ts';
import type { Picture } from '../ui/node.ts';
import type { Box } from '../ui/quads.ts';
import { byId, fakeInterface, wordsIn } from '../ui/uiForTests.ts';
import type { UiRenderer } from '../ui/uiRenderer.ts';
import { charactersOpen } from './characters/characterScreen.ts';
import { PAPER } from './dungeonMap/mapPaper.ts';
import { gearScreenOpen, setGearScreenOpen } from './gearScreen.ts';
import { keeperSpeaking } from './npc/npcSpeech.ts';
import { creationOpen } from './prologue/creation.ts';
import { type RankGame, WINDOWS, rankLayer, rankParts } from './rankLayer.ts';
import { NOTICE_S } from './rankNotice.ts';
import { socialUp } from './social/social.ts';
import type { Cue } from './uiSounds.ts';

const module = readFile(new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url))
  .catch(() => {
    throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
  })
  .then((bytes) => WebAssembly.compile(bytes));
const written = readFromRoom(
  new Uint8Array(await readFile(new URL('../../../target/protocol/gear.bin', import.meta.url))),
);
if (written?.kind !== 'gear') throw new Error('gear.bin holds no gear message');
const ship = written.ship;
if (!ship) throw new Error('gear.bin holds no ship');

/** The game as the layer reads it through `rankParts`: the mode played, one room each on foot, at sea and in the story
 *  sending `state.gear`, and each of the game's windows over the view. */
function game(mode = 'foot') {
  const state = {
    mode,
    gear: null as GearState | null,
    time: 0,
    veiled: false,
    controls: false,
    map: false,
    travelling: false,
    aboard: null as string | null,
  };
  const heard: Cue[] = [];
  const here = () => ({ gear: state.gear, ask: () => undefined, forge: null, dress: null });
  const sighted = {
    rejoining: false,
    get gearSent() {
      return state.gear;
    },
  };
  const played: RankGame = {
    playing: {
      flow: {
        get mode() {
          return state.mode;
        },
      },
      foot: {
        rejoining: false,
        get gear() {
          return here();
        },
      },
      sea: {
        sighted,
        get travelling() {
          return state.travelling;
        },
      },
      helmMap: {
        get shown() {
          return state.map;
        },
      },
    },
    hud: {
      get veiled() {
        return state.veiled;
      },
      controls: {
        get open() {
          return state.controls;
        },
      },
    },
    story: {
      get gear() {
        return here();
      },
    },
    aboard: () => state.aboard,
    module,
  };
  const layer = rankLayer({ ...rankParts(played), clock: () => state.time, sound: (cue) => heard.push(cue) });
  const { ui } = fakeInterface(1920, 1080);
  const frame = (seconds = 1 / 60) => {
    state.time += seconds;
    return layer(ui);
  };
  /** Frames enough for a notice standing to have gone. */
  const past = () => {
    for (let age = 0; age <= NOTICE_S + 0.2; age += 0.1) frame(0.1);
  };
  return { state, heard, frame, past };
}

test('a character reaching level 10 is told so over the emblem, its sound played, with what the rules open', async () => {
  const { state, heard, frame, past } = game();
  await module; // after the layer's own wait on it, so its rules are read
  state.gear = { ...written, level: 9, prologueDone: true };
  frame();
  assert.equal(byId(frame(), 'rank-emblem'), undefined, 'no notice for the first message');
  state.gear = { ...written, level: 10, prologueDone: true };
  const shown = frame();
  assert.deepEqual(wordsIn(shown), ['LEVEL UP', '10', 'ELITE SEAS OPEN']);
  assert.deepEqual(heard, ['rankUp']);
  assert.ok(byId(shown, 'xp-bar'), 'the bar stands under it');
  past();
  assert.equal(byId(frame(), 'rank-emblem'), undefined, 'gone once it has stood');
  assert.deepEqual(heard, ['rankUp'], 'played once');
});

test('a rise under a window waits and shows when the play view returns, a ship’s after a character’s', async () => {
  const { state, heard, frame, past } = game('sea');
  await module;
  state.gear = { ...written, level: 6, ship: { ...ship, level: 6 } };
  frame();
  state.map = true;
  state.gear = { ...written, level: 7, ship: { ...ship, level: 7 } };
  for (let second = 0; second < 10; second += 1) assert.equal(frame(1), null, 'nothing over the window');
  assert.deepEqual(heard, []);
  state.map = false;
  assert.deepEqual(wordsIn(frame()), ['LEVEL UP', '7', 'ATTACK AND DEFENCE RISE']);
  past();
  assert.deepEqual(wordsIn(frame()), ['SHIP LEVEL UP', '7', 'THE SHIPYARD SELLS THE SCHOONER']);
  assert.deepEqual(heard, ['rankUp', 'shipRankUp']);
});

test('each of the game’s windows hides the bar and holds a notice: the loading veil, the controls, the map, a voyage', async () => {
  for (const window of ['veiled', 'controls', 'map', 'travelling'] as const) {
    const { state, heard, frame } = game('sea');
    await module;
    state.gear = { ...written, level: 6, ship: { ...ship, level: 6 } };
    assert.ok(byId(frame(), 'xp-bar'), 'the bar in the play view');
    state[window] = true;
    state.gear = { ...written, level: 7, ship: { ...ship, level: 6 } };
    assert.equal(frame(), null, `${window}: hidden`);
    assert.deepEqual(heard, [], `${window}: the notice held`);
    state[window] = false;
    assert.ok(byId(frame(), 'rank-emblem'), `${window}: shown once it is gone`);
  }
});

test('the interface’s own windows hide it: the menu, the social screen, the characters, creation, a map, speech', async () => {
  assert.deepEqual(WINDOWS, [
    gearScreenOpen,
    socialUp,
    charactersOpen,
    creationOpen,
    WINDOWS[4],
    speaking,
    keeperSpeaking,
  ]);
  const { state, frame } = game();
  await module;
  state.gear = { ...written, level: 6 };
  assert.ok(byId(frame(), 'xp-bar'));
  setGearScreenOpen(true);
  assert.equal(frame(), null, 'under the menu');
  setGearScreenOpen(false);
  PAPER.node = { width: 'grow' };
  assert.equal(frame(), null, 'under a dungeon’s map');
  PAPER.node = null;
  assert.ok(byId(frame(), 'xp-bar'));
});

test('a level the story’s room gives on the wreck shows once the play view returns', async () => {
  const { state, heard, frame } = game('story');
  await module;
  state.gear = { ...written, level: 1 };
  frame();
  state.gear = { ...written, level: 2 };
  assert.equal(frame(), null, 'nothing over the story');
  assert.deepEqual(heard, []);
  state.mode = 'foot';
  state.gear = { ...written, level: 2 };
  assert.deepEqual(wordsIn(frame()), ['LEVEL UP', '2', 'ATTACK AND DEFENCE RISE']);
});

test('a page hidden a while holds a standing notice: the first frame back steps a little', async () => {
  const { state, frame } = game();
  await module;
  state.gear = { ...written, level: 6 };
  frame();
  state.gear = { ...written, level: 7 };
  frame();
  assert.ok(byId(frame(60), 'rank-emblem'), 'a minute hidden, still standing');
});

test('at sea the bar is the ship’s only aboard the player’s own', () => {
  const { state } = game('sea');
  const parts = rankParts({
    playing: { flow: { mode: 'sea' }, foot: null, sea: null, helmMap: { shown: false } },
    hud: { veiled: false, controls: { open: false } },
    story: null,
    aboard: () => state.aboard,
    module,
  });
  assert.equal(parts.ownShip(), true);
  state.aboard = 'Ines';
  assert.equal(parts.ownShip(), false);
});

/** How far the bar a frame laid stands filled, in pixels of a 1920 wide view. */
function filledOf(shown: ReturnType<ReturnType<typeof game>['frame']>): number {
  const pictures: { key: string; clip: Box }[] = [];
  const ui = {
    quads: { add: () => undefined },
    picture: (picture: Picture, _box: Box, clip: Box) => pictures.push({ key: picture.key, clip }),
  } as unknown as UiRenderer;
  const screen = { x: 0, y: 0, width: 1920, height: 1080 };
  byId(shown, 'xp-bar')?.draw?.(ui, { x: 0, y: 1077, width: 1920, height: 3 }, 1, screen, 1);
  return pictures.find((each) => each.key === 'xp bar fill')?.clip.width ?? 0;
}

test('a level gained under a window runs the bar only once the play view returns', async () => {
  const { state, frame } = game();
  await module;
  state.gear = { ...written, level: 6, toNext: 0.2, fruitGrowing: null };
  frame();
  frame();
  state.controls = true;
  state.gear = { ...written, level: 7, toNext: 0.3, fruitGrowing: null };
  for (let second = 0; second < 30; second += 1) frame(0.1);
  state.controls = false;
  frame();
  frame(0.1);
  frame(0.1);
  const filled = filledOf(frame(0.1));
  assert.ok(filled > 1500, `running to its end as the view returns, not over already: ${filled}`);
});

test('at sea aboard a company member’s ship the bar is the character’s, aboard the player’s own the ship’s', async () => {
  const { state, frame } = game('sea');
  await module;
  state.gear = { ...written, level: 7, toNext: 0.6, fruitGrowing: null, ship: { ...ship, level: 6, toNext: 0.25 } };
  assert.equal(filledOf(frame()), 480, 'the ship’s');
  state.aboard = 'Ines';
  assert.equal(filledOf(frame()), 1152, 'the character’s');
});
