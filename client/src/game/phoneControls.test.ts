import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PHONE } from '../player/phone.ts';
import { TOP_BUTTON, clearOfStick } from '../player/phoneLayout.ts';
import { inStickZone, stickHome } from '../player/touch.ts';
import type { Node } from '../ui/node.ts';
import { onScreen, type Shot } from './camera.ts';
import { NOTHING, PhoneControls, USE_REACH } from './phoneControls.ts';
import { phoneCalmShot, phoneDeadShot, phoneFightShot, phoneUseShot } from './phoneShots.ts';
import { PROMPT_ID } from './usePrompt.ts';
import { drawnUi, fingersOn, footControls, laid, middleOf, onPhone } from './phoneRig.test.ts';

const SIZES = [
  [390, 844],
  [360, 640],
  [844, 390],
] as const;

/** The arc's buttons, pressed inside their round: two meet only where their rounds do. */
const ARC = ['phone:anima', 'phone:tenetOne', 'phone:tenetTwo', 'phone:heal'];
const discs = (each: { node: { id?: string } }) => ARC.includes(each.node.id ?? '');
const roundApart = (one: { box: Box }, other: { box: Box }) =>
  Math.hypot(
    one.box.x + one.box.width / 2 - other.box.x - other.box.width / 2,
    one.box.y + one.box.height / 2 - other.box.y - other.box.height / 2,
  ) >=
  (one.box.width + other.box.width) / 2;
type Box = { x: number; y: number; width: number; height: number };
const meets = (one: { x: number; y: number; width: number; height: number }, other: typeof one) =>
  one.x < other.x + other.width &&
  other.x < one.x + one.width &&
  one.y < other.y + other.height &&
  other.y < one.y + one.height;

test("a phone's HUD stands whole on its view, upright and sideways, clear of the stick's zone and the buttons", () =>
  onPhone(() => {
    for (const [width, height] of SIZES)
      for (const [moment, build] of [
        ['calm', phoneCalmShot],
        ['fight', phoneFightShot],
        ['use', phoneUseShot],
      ] as const) {
        const ui = laid(build, width, height);
        const named = (id: string) => ui.boxOf(id);
        const where = `${moment} at ${width}x${height}`;
        const pieces = ['fight-vitals', 'fight-compass', 'fight-arms', 'hud:rail', 'hud:place', PROMPT_ID];
        if (moment === 'fight') pieces.push('fight-target');
        const shown = pieces.flatMap((id) => {
          const box = named(id);
          return box ? [[id, box] as const] : [];
        });
        assert.ok(
          shown.some(([id]) => id === 'fight-vitals'),
          `${where}: the vitals stand`,
        );
        assert.ok(named('hud:rail-tracker'), `${where}: the quest tracker stands, the last to give way`);
        const buttons = ui.laid.filter((each) => each.node.id?.startsWith('phone:') && each.node.id !== 'phone:stick');
        assert.ok(buttons.length >= 7, `${where}: the arc's and the top's buttons stand (${buttons.length})`);
        for (const [id, box] of [...shown, ...buttons.map((each) => [each.node.id ?? '', each.box] as const)]) {
          assert.ok(box.x >= 0 && box.y >= 0, `${where}: ${id} stands on the view`);
          assert.ok(box.x + box.width <= width && box.y + box.height <= height, `${where}: ${id} stands on the view`);
          assert.ok(clearOfStick(box, width, height), `${where}: ${id} keeps out of the stick's zone`);
        }
        for (const each of buttons) {
          assert.ok(
            each.box.width >= TOP_BUTTON && each.box.height >= TOP_BUTTON,
            `${where}: ${each.node.id} is a finger's`,
          );
          // A weapon's press stands over its own row, as large.
          const over = each.node.id?.startsWith('phone:weapon') ? 'fight-arms' : '';
          for (const [id, box] of shown)
            assert.ok(id === over || !meets(each.box, box), `${where}: ${each.node.id} stands clear of ${id}`);
          for (const other of buttons)
            assert.ok(
              other === each || !meets(each.box, other.box) || (discs(each) && discs(other) && roundApart(each, other)),
              `${where}: ${each.node.id} clear of ${other.node.id}`,
            );
        }
        assert.equal(named('hud:hints'), null, `${where}: no key strip`);
      }
  }));

test('fallen on a phone, Respawn and Follow are presses under the fallen words, and nothing else of the fight', () =>
  onPhone(() => {
    for (const [width, height] of SIZES) {
      const ui = laid(phoneDeadShot, width, height);
      const respawn = ui.laid.find((each) => each.node.id === 'hud:respawn');
      const follow = ui.laid.find((each) => each.node.id === 'phone:follow');
      assert.ok(respawn?.node.press, `${width}x${height}: Respawn is a press`);
      assert.ok(follow && respawn && follow.box.y >= respawn.box.y + respawn.box.height, 'Follow stands under it');
      assert.equal(ui.boxOf('phone:anima'), null, 'no Art is cast fallen');
      assert.equal(ui.boxOf('phone:stick'), null, 'no stick');
    }
  }));

test('a finger on a Tenet casts it while a thumb walks the stick, and lets it go as it lifts', () =>
  onPhone(() => {
    const [width, height] = [390, 844];
    const { ui, phone, relay } = footControls(width, height);
    const page = fingersOn(width, height, (x, y) => ui.takes(x, y));
    try {
      const { input, finger } = page;
      const frame = () => {
        relay();
        input.buttonsHeld = phone.held(input.touch.taken());
        return input.frame();
      };
      const home = stickHome(width, height);
      finger('pointerdown', 1, home.x, home.y);
      finger('pointermove', 1, home.x, home.y - 50);
      const tenet = middleOf(ui.boxOf('phone:tenetOne'));
      assert.ok(!inStickZone(tenet.x, tenet.y, width, height));
      finger('pointerdown', 2, tenet.x, tenet.y);
      const cast = frame();
      assert.ok(cast.pressed('tenetOne') && cast.held('tenetOne'), 'the Tenet is cast');
      assert.ok(cast.held('forward'), 'while the stick walks');
      assert.ok(!cast.pressed('swing') && !cast.pressed('guard'), 'a button is no swing nor guard');
      const kept = frame();
      assert.ok(kept.held('tenetOne') && !kept.pressed('tenetOne'), 'held, it stays down');
      finger('pointerup', 2, tenet.x, tenet.y);
      assert.ok(frame().released('tenetOne'), 'lifted, it lets go');
      const drink = middleOf(ui.boxOf('phone:heal'));
      finger('pointerdown', 3, drink.x, drink.y);
      finger('pointerup', 3, drink.x, drink.y);
      assert.ok(frame().pressed('heal'), 'a quick tap on the drink drinks');
    } finally {
      page.done();
    }
  }));

test("a tap on a weapon's row draws that loadout or puts the drawn one away; the top's buttons are heard as keys", () =>
  onPhone(() => {
    const [width, height] = [844, 390];
    const { ui, phone, fight, relay } = footControls(width, height);
    const page = fingersOn(width, height, (x, y) => ui.takes(x, y));
    try {
      const { input, finger } = page;
      const heard: string[] = [];
      input.onButtons((pressed) => heard.push(...pressed));
      const tap = (id: string) => {
        const spot = middleOf(ui.boxOf(id));
        finger('pointerdown', 9, spot.x, spot.y);
        finger('pointerup', 9, spot.x, spot.y);
        relay();
        input.buttonsHeld = phone.held(input.touch.taken());
        return input.frame();
      };
      assert.equal(fight.phoneArms.weapons.inHand, 0);
      assert.ok(tap('phone:weapon-1').pressed('ranged'), 'the other row takes up the Ranged loadout');
      assert.ok(tap('phone:weapon-0').pressed('ready'), 'the drawn one is put away');
      for (const [id, action] of [
        ['phone:menu', 'character'],
        ['phone:map', 'landMap'],
        ['phone:chat', 'chat'],
        ['phone:horse', 'mount'],
      ] as const) {
        heard.length = 0;
        tap(id);
        assert.deepEqual(heard, [action], `${id} is heard as ${action}`);
      }
    } finally {
      page.done();
    }
  }));

test('a tap on what the use prompt offers, or on the prompt, uses it and strikes nothing; elsewhere it swings', () =>
  onPhone(() => {
    const [width, height] = [390, 844];
    Object.assign(PHONE, { width, height });
    const shot: Shot = { eye: [0, 8, 6], yaw: 0, pitch: 0.6, fov: 1, near: 0.1, far: 500 };
    const phone = new PhoneControls();
    phone.show({ ...NOTHING, where: 'foot', use: { shot, at: [0, 0, 1] } });
    // The prompt laid where the HUD would lay it, which the controls read as last laid.
    const prompt: Node = {
      id: PROMPT_ID,
      role: 'chip',
      width: 120,
      height: 40,
      float: { to: 'screen', x: 20, y: 300 },
    };
    laid((drawn) => ({ width: 'grow', height: 'grow', children: [phone.node(drawn) ?? {}, prompt] }), width, height, 1);
    assert.ok(phone.usable({ x: 60, y: 320 }), 'a tap on the prompt uses it');
    // The thing's point as the shot projects it.
    const seen = onScreen(shot, { width, height }, [0, 0, 1]);
    assert.ok(seen, 'the thing stands on the view');
    const near = { x: seen[0], y: seen[1] + USE_REACH / 2 };
    assert.ok(phone.usable({ x: near.x + 20, y: near.y }), 'a tap near it uses it');
    assert.ok(!phone.usable({ x: near.x, y: near.y + 2 * USE_REACH }), 'a tap well away does not');
    const page = fingersOn(width, height, () => false);
    try {
      const { input, finger } = page;
      input.usableAt = phone.usable;
      finger('pointerdown', 1, near.x, near.y);
      finger('pointerup', 1, near.x, near.y);
      const used = input.frame();
      assert.ok(used.pressed('use') && !used.pressed('swing'), 'used, never struck');
      finger('pointerdown', 2, 300, 120);
      finger('pointerup', 2, 300, 120);
      const swung = input.frame();
      assert.ok(swung.pressed('swing') && !swung.pressed('use'), 'elsewhere a tap swings');
    } finally {
      page.done();
    }
  }));

test("on an interface coarser than the page's pixels (Auto on a 2.625 phone) the buttons stay a finger's, the stick under the thumb", () =>
  onPhone(() => {
    const [width, height] = [390, 844];
    // A phone's interface is never finer than its CSS pixel (`interfaceScale`): Auto there rounds up.
    const inward = 0.875;
    const phone = new PhoneControls();
    const ring = { x: 100, y: 700, knobX: 120, knobY: 680, reach: 52 };
    phone.show({ ...NOTHING, where: 'foot', ring, top: { map: true, chat: true, horse: true, leave: null } });
    const ui = drawnUi();
    for (let frame = 0; frame < 2; frame++) {
      ui.frame({ width: width * inward, height: height * inward, scale: 1, ratio: inward }, [], 1 / 60);
      ui.draw(phone.node(ui) ?? {});
    }
    for (const id of ['phone:menu', 'phone:map', 'phone:chat', 'phone:horse']) {
      const box = ui.boxOf(id);
      assert.ok(box && box.width / inward >= TOP_BUTTON - 1e-9, `${id} is ${(box?.width ?? 0) / inward} CSS px`);
    }
    const stick = ui.laid.find((each) => each.node.id === 'phone:stick');
    const [rim] = stick?.node.children ?? [];
    const drawn = ui.laid.find((each) => each.node === rim)?.box;
    assert.ok(drawn, 'the ring is drawn');
    assert.ok(Math.abs(drawn.x + drawn.width / 2 - ring.x * inward) <= 1, 'round the thumb, in the interface pixels');
  }));

test('a hold begun on a usable thing holds Use to its end, though the thing is gone mid-hold', () =>
  onPhone(() => {
    const page = fingersOn(390, 844, () => false);
    try {
      const { input, finger } = page;
      const now = performance.now;
      let clock = 0;
      performance.now = () => clock;
      try {
        let usable = true;
        input.usableAt = () => usable;
        finger('pointerdown', 1, 300, 300);
        input.frame();
        clock += 300;
        const held = input.frame();
        assert.ok(held.held('use') && !held.held('guard'), 'held on it, it holds Use');
        usable = false;
        clock += 100;
        const after = input.frame();
        assert.ok(after.held('use') && !after.pressed('guard') && !after.held('guard'), 'and never turns to a guard');
        finger('pointerup', 1, 300, 300);
        assert.ok(input.frame().released('use'));
      } finally {
        performance.now = now;
      }
    } finally {
      page.done();
    }
  }));

test('a thumb slid from the Anima onto the First Tenet holds it without casting it', () =>
  onPhone(() => {
    const [width, height] = [390, 844];
    const { ui, phone, relay } = footControls(width, height);
    const page = fingersOn(width, height, (x, y) => ui.takes(x, y));
    try {
      const { input, finger } = page;
      const frame = () => {
        relay();
        [input.buttonsHeld, input.buttonsSlid] = [phone.held(input.touch.taken()), phone.slid];
        return input.frame();
      };
      const [anima, tenet] = [middleOf(ui.boxOf('phone:anima')), middleOf(ui.boxOf('phone:tenetOne'))];
      finger('pointerdown', 2, anima.x, anima.y);
      assert.ok(frame().pressed('anima'), 'the Anima is cast');
      finger('pointermove', 2, tenet.x, tenet.y);
      const slid = frame();
      assert.ok(slid.held('tenetOne'), 'the Tenet is held');
      assert.ok(!slid.pressed('tenetOne'), 'but not cast');
      assert.ok(slid.released('anima'), 'the Anima let go');
      assert.ok(!frame().pressed('tenetOne'), 'nor cast after');
    } finally {
      page.done();
    }
  }));

test("with Large on, a finger in the corner between two of the arc's discs presses neither; on a disc it presses", () =>
  onPhone(() => {
    PHONE.large = true;
    for (const [width, height] of SIZES) {
      const { ui, phone, relay } = footControls(width, height);
      const [anima, tenet] = [ui.boxOf('phone:anima'), ui.boxOf('phone:tenetTwo')];
      assert.ok(anima && tenet, 'both stand');
      // The corner where their square boxes come nearest, half way between the two.
      const corner = { x: (anima.x + tenet.x + tenet.width) / 2, y: (anima.y + tenet.y + tenet.height) / 2 };
      const held = phone.held([{ id: 1, ...corner, fresh: true }]);
      assert.ok(!held.has('anima') && !held.has('tenetTwo'), `${width}x${height}: neither at the corner`);
      relay();
      phone.held([]);
      relay();
      const pressed = phone.held([{ id: 2, ...middleOf(tenet), fresh: true }]);
      assert.ok(pressed.has('tenetTwo') && !pressed.has('anima'), `${width}x${height}: the Tenet on its disc`);
    }
  }));

test("the top's buttons wear pictures, their words said to a screen reader, and Map is lit while the map is up", () =>
  onPhone(() => {
    const ui = laid((drawn) => phoneCalmShot(drawn), 390, 844);
    for (const [id, label] of [
      ['phone:menu', 'Open the menu'],
      ['phone:map', 'Open the map'],
      ['phone:chat', 'Open the chat'],
      ['phone:horse', 'Whistle for your horse'],
      ['phone:leave', 'Hold to sail back to your ship'],
    ]) {
      const button = ui.laid.find((each) => each.node.id === id);
      assert.equal(button?.node.label, label, `${id} says ${label}`);
      const inside = ui.laid.filter((each) => each.parent === button);
      assert.ok(
        inside.some((each) => String(each.node.picture?.key).startsWith('phone mark')),
        `${id} wears a picture`,
      );
      assert.ok(!inside.some((each) => each.node.text), `${id} draws no words`);
    }
    const phone = new PhoneControls();
    const lit = (mapUp: boolean) => {
      phone.show({ ...NOTHING, where: 'foot', top: { map: true, mapUp, chat: true, horse: false, leave: null } });
      const drawn = laid((each) => phone.node(each) ?? {}, 390, 844, 2);
      const map = drawn.laid.find((each) => each.node.id === 'phone:map');
      return {
        label: map?.node.label,
        // Lit as a held button stands (`phoneDiscs.ts`).
        lit: drawn.laid.some((each) => each.parent === map && / held /.test(String(each.node.picture?.key))),
      };
    };
    assert.deepEqual(lit(false), { label: 'Open the map', lit: false });
    assert.deepEqual(lit(true), { label: 'Close the map', lit: true });
  }));
