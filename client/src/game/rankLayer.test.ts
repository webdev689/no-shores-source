import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import type { GearState } from '../network/gearMessages.ts';
import { readFromRoom } from '../network/messages.ts';
import { FAKE_FACE, byId, fakeInterface, laidOf, laidWith, wordsIn } from '../ui/uiForTests.ts';
import { rankLayer } from './rankLayer.ts';
import { NOTICE_S, RankNotices, rankNoticeNode } from './rankNotice.ts';
import type { Cue } from './uiSounds.ts';
import { XpBar, barTall } from './xpBar.ts';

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

/** The game's parts as the layer reads them: one room on foot or at sea sending `gear`, the view free or covered. */
function game(atSea = false) {
  const state = { gear: null as GearState | null, covered: false, time: 0 };
  const heard: Cue[] = [];
  const foot = {
    rejoining: false,
    get gear() {
      return { gear: state.gear, ask: () => undefined, forge: null, dress: null };
    },
  };
  const sea = {
    rejoining: false,
    get gearSent() {
      return state.gear;
    },
  };
  const layer = rankLayer({
    foot: () => foot,
    sea: () => sea,
    atSea: () => atSea,
    covered: () => state.covered,
    module,
    clock: () => state.time,
    sound: (cue) => heard.push(cue),
  });
  const { ui } = fakeInterface(1920, 1080);
  const frame = (seconds = 1 / 60) => {
    state.time += seconds;
    return layer(ui);
  };
  return { state, heard, frame };
}

test('a character reaching level 10 is told so over the emblem, its sound played, with what the rules open', async () => {
  const { state, heard, frame } = game();
  await module; // after the layer's own wait on it, so its rules are read
  state.gear = { ...written, level: 9, prologueDone: true };
  frame();
  assert.equal(byId(frame(), 'rank-emblem'), undefined, 'no notice for the first message');
  state.gear = { ...written, level: 10, prologueDone: true };
  const shown = frame();
  assert.deepEqual(wordsIn(shown), ['LEVEL UP', '10', 'ELITE SEAS OPEN']);
  assert.deepEqual(heard, ['rankUp']);
  assert.ok(byId(shown, 'xp-bar'), 'the bar stands under it');
  for (let second = 0; second < NOTICE_S; second += 0.5) frame(0.5);
  assert.equal(byId(frame(), 'rank-emblem'), undefined, 'gone once it has stood');
  assert.deepEqual(heard, ['rankUp'], 'played once');
});

test('a rise under a window waits and shows when the play view returns, a ship’s after a character’s', async () => {
  const { state, heard, frame } = game(true);
  await module;
  state.gear = { ...written, level: 6, ship: { ...ship, level: 6 } };
  frame();
  state.covered = true;
  state.gear = { ...written, level: 7, ship: { ...ship, level: 7 } };
  for (let second = 0; second < 10; second += 1) assert.equal(frame(1), null, 'nothing over the window');
  assert.deepEqual(heard, []);
  state.covered = false;
  assert.deepEqual(wordsIn(frame()), ['LEVEL UP', '7', 'ATTACK AND DEFENCE RISE']);
  for (let second = 0; second <= NOTICE_S; second += 0.5) frame(0.5);
  assert.deepEqual(wordsIn(frame()), ['SHIP LEVEL UP', '7', 'THE SHIPYARD SELLS THE SCHOONER']);
  assert.deepEqual(heard, ['rankUp', 'shipRankUp']);
});

test('levels gained before a notice shows show once, at the last, its line the highest thing opened', () => {
  const said: string[] = [];
  const notices = new RankNotices(
    (rise) => `${rise.from}-${rise.to}`,
    () => undefined,
    (words) => said.push(words),
  );
  notices.hear([{ kind: 'character', from: 3, to: 4 }]);
  notices.hear([{ kind: 'character', from: 4, to: 6 }]);
  assert.deepEqual(notices.frame(0, true), null, 'held');
  assert.deepEqual(notices.frame(0, false)?.notice, { kind: 'character', level: 6, line: '3-6' });
  assert.deepEqual(said, ['LEVEL UP. Level 6. 3-6.']);
});

test('the bar eases to a gain, runs a level to its end and starts again, and snaps to another’s bar', () => {
  const bar = new XpBar();
  bar.set('character', 0.2, false, false);
  assert.equal(bar.share, 0.2, 'the first share at once');
  bar.set('character', 0.5, false, false);
  bar.frame(0.3);
  assert.ok(bar.share > 0.2 && bar.share < 0.5, 'easing');
  bar.frame(0.3);
  assert.equal(bar.share, 0.5);
  bar.set('character', 0.1, false, true);
  bar.frame(0.6);
  assert.equal(bar.share, 0, 'run to its end, then from nothing');
  bar.frame(0.6);
  assert.equal(bar.share, 0.1, 'to the new level’s share');
  bar.set('ship', 1, true, false);
  assert.equal(bar.share, 1, 'the ship’s, at once');
  assert.equal(barTall(1080), 3);
  assert.equal(barTall(540), 2);
  assert.equal(barTall(2160), 6);
});

test('no line of the emblem crosses a row of the words, and the rule runs out both sides of the title', () => {
  for (const [width, height] of [
    [1920, 1080],
    [1280, 720],
  ] as const)
    for (const [kind, age] of [
      ['character', 2],
      ['ship', 2],
      // Still growing in, its bands must stand where the rows do.
      ['character', 0.25],
    ] as const) {
      const node = rankNoticeNode(
        { notice: { kind, level: 10, line: 'ELITE SEAS OPEN' }, age },
        { width, height },
        FAKE_FACE,
      );
      const laid = laidOf(node, width, height);
      const emblem = laidWith(laid, 'rank-emblem');
      const words = laidWith(laid, 'rank-words');
      if (!emblem || !words) return assert.fail('the emblem and the words laid');
      // The emblem's cleared bands, as its picture is keyed: each band's middle and half, shares of its side.
      const bands = (emblem.node.picture?.key ?? '')
        .split(' ')
        .slice(3)
        .map((band) => band.split(',').map(Number));
      const middle = emblem.box.y + emblem.box.height / 2;
      const rows = laid.filter((each) => each.parent === words);
      assert.equal(rows.length, 3, 'the title, the level and the line');
      const across = emblem.box.x + emblem.box.width / 2;
      // Each row's words (the title's own, not its rules) inside a cleared band.
      const shown = rows.map((row) => laid.find((each) => each.parent === row && each.node.text) ?? row);
      for (const row of shown) {
        const side = emblem.box.height;
        const inside = bands.some(
          ([centre = 0, half = 0, wide = 0]) =>
            row.box.y >= middle + (centre - half) * side - 0.5 &&
            row.box.y + row.box.height <= middle + (centre + half) * side + 0.5 &&
            row.box.x >= across - wide * side - 0.5 &&
            row.box.x + row.box.width <= across + wide * side + 0.5,
        );
        assert.ok(inside, `${kind} at ${height}: a row at ${row.box.y} stands in a cleared band`);
      }
      const title = rows[0];
      const rules = laid.filter((each) => each.parent === title && each.node.height === 1);
      assert.equal(rules.length, 2, 'a rule each side');
      // Drawn out from the words as they come, it runs well past the emblem once it stands.
      assert.ok(
        age < 1 || rules.every((rule) => rule.box.width > emblem.box.width * 0.5),
        'running well past the emblem',
      );
    }
});
