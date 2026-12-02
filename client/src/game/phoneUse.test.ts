import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Controlled, listenForControls } from './gameKeys.ts';
import { PHONE } from '../player/phone.ts';
import { NO_TOUCH } from '../player/touch.ts';
import { onScreen, type Shot } from './camera.ts';
import { PhoneControls } from './phoneControls.ts';
import { phoneNowOf } from './phoneNow.ts';
import { fingersOn, onPhone } from './phoneRig.test.ts';
import { DialogueBox, dialogueWaits } from '../speech/dialogue.ts';
import { Stack } from '../ui/stack.ts';

/** The game as the controls reach it on foot, with a Foot whose `use` is counted. */
function onFoot(input: Controlled['input'], welcome = false) {
  const used: string[] = [];
  const nothing = () => undefined;
  listenForControls({
    playing: {
      flow: { mode: 'foot' },
      sea: null,
      foot: { standing: { kind: 'inside' }, fell: null, use: () => used.push('use') },
      helmMap: { key: () => false, busy: false },
      through: null,
      after: { holding: welcome, press: () => undefined },
    },
    input,
    ui: { typing: false },
    hud: { controls: { open: false, rebinding: { slot: null } } },
    story: null,
    retry: () => null,
    landings: { asking: null },
    change: nothing,
  } as unknown as Controlled);
  return used;
}

test('a tap on a thing the player can use uses it, through the real input to the Foot', () =>
  onPhone(() => {
    const { input, finger, done } = fingersOn(390, 844, () => false);
    try {
      const used = onFoot(input);
      input.usableAt = () => true;
      finger('pointerdown', 1, 200, 300);
      finger('pointerup', 1, 200, 300);
      input.frame();
      assert.deepEqual(used, ['use'], 'the tap used the thing');
      input.frame();
      assert.deepEqual(used, ['use'], 'once');
    } finally {
      done();
    }
  }));

test('a hold begun on a thing the player can use uses it once, as its key held does', () =>
  onPhone(() => {
    const { input, finger, done } = fingersOn(390, 844, () => false);
    const was = performance.now;
    let clock = 1000;
    performance.now = () => clock;
    try {
      const used = onFoot(input);
      input.usableAt = () => true;
      finger('pointerdown', 1, 200, 300);
      input.frame();
      clock += 300;
      input.frame();
      input.frame();
      assert.deepEqual(used, ['use'], 'the hold used the thing once');
    } finally {
      performance.now = was;
      done();
    }
  }));

test("a use whose place is unknown is used by its prompt alone, never by a tap on the player's own figure", () =>
  onPhone(() => {
    Object.assign(PHONE, { width: 390, height: 844 });
    const shot: Shot = { eye: [0, 8, 6], yaw: 0, pitch: 0.6, fov: 1, near: 0.1, far: 500 };
    const nowOf = (using: { at?: readonly [number, number] }) =>
      phoneNowOf({
        input: { context: 'foot', touchNow: NO_TOUCH },
        hud: { usePrompt: { showing: true }, leaving: { held: null }, tasks: { taught: null } } as never,
        covered: false,
        speaking: false,
        story: null,
        arms: null,
        walker: { player: { body: { x: 0, y: 0, z: 0, mode: 'ground' }, mounted: false } } as never,
        offers: { map: false, looking: false, leave: false },
        follow: false,
        using,
        shot,
        groundAt: () => 0,
      });
    const phone = new PhoneControls();
    const own = onScreen(shot, { width: 390, height: 844 }, [0, 0, 1])!;
    phone.show(nowOf({}));
    assert.ok(!phone.usable({ x: own[0], y: own[1] }), "a tap on the player's figure strikes");
    phone.show(nowOf({ at: [3, -4] }));
    const thing = onScreen(shot, { width: 390, height: 844 }, [3, -4, 1])!;
    assert.ok(phone.usable({ x: thing[0], y: thing[1] }), 'a tap on the thing where it stands uses it');
  }));

test('a finger down as the page stops playing as a phone is let go: playing as one again, nothing walks or guards', () => {
  const { input, finger, done } = fingersOn(390, 844, () => false);
  try {
    onPhone(() => {
      finger('pointerdown', 1, 80, 700);
      finger('pointermove', 1, 80, 600);
      finger('pointerdown', 2, 300, 300);
      assert.ok(input.frame().held('forward'), 'the stick walks');
    });
    input.frame();
    onPhone(() => {
      const after = input.frame();
      assert.ok(!after.held('forward'), 'the stale stick walks no more');
      assert.equal(input.touch.kindOf(2), null, 'the gesture finger let go');
    });
  } finally {
    done();
  }
});

test('a tap lifted just before the page stops playing as a phone does not swing once it plays as one again', () => {
  const { input, finger, done } = fingersOn(390, 844, () => false);
  try {
    onPhone(() => {
      input.frame();
      finger('pointerdown', 1, 300, 300);
      finger('pointerup', 1, 300, 300);
    });
    input.frame();
    onPhone(() => assert.ok(!input.frame().pressed('swing'), 'no stale swing'));
  } finally {
    done();
  }
});

test("while the stranger speaks her welcome a finger's Use does nothing, as E does nothing", () =>
  onPhone(() => {
    const { input, finger, done } = fingersOn(390, 844, () => false);
    try {
      const used = onFoot(input, true);
      input.usableAt = () => true;
      finger('pointerdown', 1, 200, 300);
      finger('pointerup', 1, 200, 300);
      input.frame();
      assert.deepEqual(used, []);
    } finally {
      done();
    }
  }));

test('a tap on a thing the player can use while a line of the dialogue waits only moves the line on', () =>
  onPhone(() => {
    const { input, finger, done } = fingersOn(390, 844, () => false);
    const box = new DialogueBox(new Stack(), () => null);
    try {
      const used = onFoot(input);
      input.usableAt = () => true;
      const cast = {
        speakers: { mate: { name: 'First Mate', voice: 'mate', colour: null } },
        voices: { mate: { pitchHz: 120, spreadHz: 10, muffleHz: 1400, volume: 0.3, syllableS: 0.1 } },
      };
      void box.play([{ who: 'mate', say: 'Up.' }], cast, { auto: false });
      assert.ok(dialogueWaits(), 'the line waits');
      finger('pointerdown', 1, 200, 300);
      finger('pointerup', 1, 200, 300);
      assert.ok(input.frame().pressed('continue'), 'the line is moved on');
      assert.deepEqual(used, [], 'and nothing is used');
    } finally {
      box.remove();
      done();
    }
  }));
