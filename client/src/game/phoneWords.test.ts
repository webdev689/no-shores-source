import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BIND_IDS, DEFAULTS } from '../player/binds.ts';
import { BINDS } from '../player/input.ts';
import { PHONE } from '../player/phone.ts';
import { touchActs } from '../player/touchControls.ts';
import { NO_TOUCH } from '../player/touch.ts';
import { allOf, fakeInterface, wordsIn } from '../combat/nodes.test.ts';
import { weaponWords } from '../combat/weapons.ts';
import type { GearItem } from '../network/gearMessages.ts';
import { askedKey, boundCap, boundWord, hudKeys, noKey, touchWord, withKey } from './controls.ts';
import { HINTS as GEAR_HINTS, SHELF_HINTS } from './gearHints.ts';
import { hintsNode, pressNode } from './gearNodes.ts';
import { HINTS, footStrip, hintsFor, keysOf, keysShown, withMapAndChat } from './hints.ts';
import { Hud } from './hud.ts';
import { castPrompt } from './prologue/stormTeaching.ts';
import { type Done, Tutorial, reminder } from './prologue/tutorial.ts';
import { lessonKeys } from './quests/lessons.ts';
import type { Goal } from './quests/questBook.ts';
import { promptChip } from './usePrompt.ts';
import { noticeNode } from './obtained.ts';

/** What a phone names a control by, if anything: how a finger does it. */
const TOUCH_WORDS = new Set(['Tap', 'Hold', 'Swipe', 'Drag', 'Stick', 'Full stick', 'Let go']);
/** A word that names a key or a pad's button. */
const KEYISH = /^(?:[A-Z0-9]|Esc|Enter|Space|Shift|Ctrl|Alt|Tab|LB|RB|LT|RT|Start|View|pad:.*|.*(?:arrow|button))$/;

function onPhone(run: () => void): void {
  const was = PHONE.on;
  PHONE.on = true;
  try {
    run();
  } finally {
    PHONE.on = was;
  }
}

test('on a phone no control is named by a key or a pad button, only by how a finger does it', () =>
  onPhone(() => {
    for (const device of ['keys', 'pad'] as const)
      for (const id of BIND_IDS)
        for (const word of [boundWord(id, device), boundCap(id, device), askedKey(id, true, device)])
          assert.ok(word === '' || TOUCH_WORDS.has(word), `${id} on the ${device} is "${word}"`);
    assert.equal(boundWord('swing'), 'Tap');
    assert.equal(boundWord('guard'), 'Hold');
    assert.equal(boundWord('dodge'), 'Swipe');
    assert.equal(boundWord('anima'), '', 'a drawn button shows itself');
    assert.equal(withKey('Enter Saltmere', 'use'), 'Enter Saltmere', 'a press names no key: the finger presses it');
    assert.equal(noKey(), '');
    assert.deepEqual(hudKeys(), { arts: ['', '', ''], loadouts: ['', ''], boost: '' });
    assert.equal(touchWord('guard|swing'), 'Tap', "a ranged weapon's fire is a tap");
    assert.equal(touchWord('swing|guard'), '', 'and it aims itself');
  }));

test("on a phone the key strip's, the lessons' and the tutorial's controls are the touches", () =>
  onPhone(() => {
    for (const hints of Object.values(HINTS))
      for (const [, , names] of hintsFor(hints, BINDS.device, BINDS.now))
        for (const word of keysOf(names, BINDS.device, BINDS.now, true))
          assert.ok(TOUCH_WORDS.has(word), `${names} is "${word}"`);
    const melee = withMapAndChat(
      footStrip({
        worn: 1,
        drawn: true,
        ranged: false,
        aiming: false,
        daggers: false,
        mounted: false,
        mode: 'ground',
        free: false,
      }),
    );
    assert.deepEqual(
      hintsFor(melee.hints, 'keys', DEFAULTS).map(([keys, words]) => `${keys} ${words}`),
      ['Tap Swing', 'Hold Guard or parry', 'Swipe Dodge'],
      'only the gestures, the rest being buttons',
    );
    const dead = keysShown(
      { kind: 'inside' },
      {
        ...{ worn: 0, drawn: false, ranged: false, aiming: false },
        ...{ daggers: false, mounted: false, mode: 'ground', free: false },
      },
      { canRespawn: true },
    );
    assert.deepEqual(hintsFor(dead.hints, 'keys', DEFAULTS), [], 'fallen, Respawn is a press of its own');
    assert.deepEqual(lessonKeys({ kind: 'ride', act: 'gallop' } as Goal, 'keys', DEFAULTS), ['Full stick']);
    assert.deepEqual(lessonKeys({ kind: 'ride', act: 'boost' } as Goal, 'keys', DEFAULTS), [], "the arc's boost");
    // Finding their feet, a phone walks and runs: it has no jump and no turning of the view by hand.
    const done: Done = {
      ...{ seconds: 0.1, x: 0, y: 0, yaw: 0, speed: 0, rising: false, action: 'idle', arms: 'worn', menu: false },
      ...{ healed: false, parried: false, dodged: false, boarder: 'none', foes: 0, boss: false, bow: 'none' },
      ...{ ranged: false, loosed: false, storm: false, cast: [] },
    };
    const feet = new Tutorial('feet').frame(done);
    assert.deepEqual(
      feet.steps.map((step) => [step.text, step.keys ?? []]),
      [
        ['Move', ['Stick']],
        ['Run', ['Full stick']],
      ],
    );
    assert.equal(reminder(), 'Hold to parry a blow as it lands; swipe to dodge it');
    assert.equal(castPrompt('arcLash'), 'Cast Arc Lash');
    assert.equal(castPrompt('tempest'), 'Release Tempest');
  }));

test("on a phone the menu's footer hints and its presses name no key; a hint only a key does is left out", () =>
  onPhone(() => {
    const all = [...Object.values(GEAR_HINTS), ...Object.values(SHELF_HINTS)];
    for (const hints of all) {
      const said = wordsIn(hintsNode(hints ?? []));
      for (const word of said) assert.ok(!KEYISH.test(word), `"${word}" names a key`);
    }
    assert.deepEqual(
      wordsIn(
        hintsNode([
          ['Click', 'Swap'],
          ['Right-click / details', 'Details'],
          ['Esc', 'Dismiss'],
        ]),
      ),
      ['Tap', 'Swap', 'Hold', 'Details'],
    );
    assert.deepEqual(wordsIn(pressNode('press-close', 'Close', 'button', 'Esc')), ['Close'], "Close's cap is gone");
  }));

test('on a phone the use prompt says Tap, a weapon row says tap to draw, and a notice drops the sentence of a key', () =>
  onPhone(() => {
    assert.deepEqual(wordsIn(promptChip('Speak with the Quartermaster', null)), [
      'Tap',
      'Speak with the Quartermaster',
    ]);
    const item = { kind: 0, element: 0 } as unknown as GearItem;
    const row = { slot: 1, item, name: 'Portwatch Crossbow', rarity: 1, key: '', shots: null, most: null, low: false };
    assert.equal(weaponWords({ ...row, empty: false }, false, true), 'Tap to draw: Portwatch Crossbow');
    const notice = { title: 'Saber', line: 'Rare. Press {key} to open your inventory.', icon: null, key: 'inventory' };
    const said = wordsIn(noticeNode(notice, { width: 390, height: 844 }, 1));
    assert.ok(said.includes('Rare.') && !said.some((word) => word.includes('Press')), said.join(' | '));
  }));

test('on a phone the HUD shows no key strip and the fight no crosshair; a hold on a usable thing holds Use', () =>
  onPhone(() => {
    const hud = new Hud();
    hud.veil(null);
    hud.strip(HINTS.landMap && { title: 'Map', hints: HINTS.landMap });
    assert.ok(!allOf(hud.node(fakeInterface(390, 844))).some((node) => node.id === 'hud:hints'), 'no strip');
    const usable = () => true;
    const held = touchActs(
      { ...NO_TOUCH, holding: true, pressing: true, from: { x: 10, y: 10 } },
      'foot',
      false,
      usable,
    );
    assert.ok(held.held.has('use') && !held.held.has('guard'), 'held on a thing to gather, it holds Use');
    const guarded = touchActs({ ...NO_TOUCH, holding: true, pressing: true, from: { x: 10, y: 10 } }, 'foot', false);
    assert.ok(guarded.held.has('guard') && !guarded.held.has('use'), 'held elsewhere it guards');
  }));
