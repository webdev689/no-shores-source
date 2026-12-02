import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Hud as FightHud } from '../combat/hud.ts';
import { fakeRenderer } from '../combat/nodes.test.ts';
import { abilityPictures } from '../player/artGlyphs.ts';
import { KINDS, WORN } from '../player/gear.ts';
import { Input } from '../player/input.ts';
import { PHONE } from '../player/phone.ts';
import { TOP_BUTTON, clearOfStick } from '../player/phoneLayout.ts';
import { inStickZone, stickHome } from '../player/touch.ts';
import type { Node } from '../ui/node.ts';
import { Interface } from '../ui/ui.ts';
import { onScreen, type Shot } from './camera.ts';
import { NOTHING, PhoneControls, type PhoneNow, USE_REACH } from './phoneControls.ts';
import { phoneCalmShot, phoneDeadShot, phoneFightShot, phoneUseShot } from './phoneShots.ts';
import { PROMPT_ID } from './usePrompt.ts';

const SIZES = [
  [390, 844],
  [360, 640],
  [844, 390],
] as const;

/** An interface on a renderer that lays words and draws nothing, over a view `width` by `height`. */
function drawnUi(): Interface {
  return new Interface(Object.assign(fakeRenderer(), { text: () => undefined }));
}

/** `build`'s tree laid `frames` times in a view `width` by `height`, as the game lays each frame by the last. */
function laid(build: (ui: Interface) => Node, width: number, height: number, frames = 4): Interface {
  const ui = drawnUi();
  for (let frame = 0; frame < frames; frame++) {
    ui.frame({ width, height, scale: 1 }, [], 1 / 60);
    ui.draw(build(ui));
  }
  return ui;
}

/** Runs `run` as on a phone, giving the page its own back after. */
function onPhone(run: () => void): void {
  const was = { ...PHONE };
  PHONE.on = true;
  try {
    run();
  } finally {
    Object.assign(PHONE, was);
  }
}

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
              other === each || !meets(each.box, other.box),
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

/** A page as the phone's fingers reach it: a canvas the input listens on, its fingers put down, moved and lifted. */
function fingersOn(width: number, height: number, takes: (x: number, y: number) => boolean) {
  const page = globalThis as unknown as Record<string, unknown>;
  Object.assign(page, { addEventListener: () => undefined, document: { pointerLockElement: null } });
  const listening = new Map<string, (event: unknown) => void>();
  const canvas = {
    addEventListener: (kind: string, run: (event: unknown) => void) => listening.set(kind, run),
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    clientWidth: width,
    clientHeight: height,
  } as unknown as HTMLCanvasElement;
  const input = new Input(canvas, () => false, { takes });
  const finger = (kind: string, id: number, x: number, y: number) =>
    listening.get(kind)?.({ pointerType: 'touch', pointerId: id, clientX: x, clientY: y });
  const done = () => {
    delete page['addEventListener'];
    delete page['document'];
  };
  return { input, finger, done };
}

/** The phone's controls on foot over a fight's display that shows an Art, both Tenets ready, and both loadouts. */
function footControls(width: number, height: number) {
  const fight = new FightHud(abilityPictures);
  const own = {
    x: 0,
    y: 0,
    z: 0,
    facing: 0,
    mode: 'ground',
    crouched: false,
    aim: 0,
    side: 'players',
    arms: 0,
    health: 80,
    healthMax: 100,
    grace: 100,
    graceMax: 100,
    target: null,
    action: { kind: 'idle' },
    charges: 2,
  } as const;
  const item = (kind: string, slot: number) => ({
    id: slot + 1,
    kind: KINDS.indexOf(kind as (typeof KINDS)[number]),
    rarity: 1,
    named: null,
    name: 0,
    bucket: slot,
    at: WORN + slot,
    element: 0,
  });
  const gear = { items: [item('sword', 0), item('crossbow', 1)], ammo: 4, ammoMost: 24 };
  fight.update(
    {
      own,
      foes: [],
      where: () => [0, 0, 0],
      matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
      width,
      height,
      events: [],
      player: 1,
      firstPerson: false,
      lost: null,
      groundAt: null,
      abilities: { art: 1, animaShare: 1, tenets: [1, 1] },
      arms: { gear: gear as never, loadout: 0, drawn: true, dress: null },
    },
    1 / 60,
  );
  const phone = new PhoneControls();
  const now: PhoneNow = {
    ...NOTHING,
    where: 'foot',
    arms: fight.phoneArms,
    top: { map: true, chat: true, horse: true, leave: 0 },
  };
  phone.show(now);
  const ui = laid(
    (drawn) => ({ width: 'grow', height: 'grow', children: [fight.node(drawn), phone.node(drawn) ?? {}] }),
    width,
    height,
  );
  return { ui, phone, fight };
}

const middleOf = (box: { x: number; y: number; width: number; height: number } | null) =>
  box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : { x: -1, y: -1 };

test('a finger on a Tenet casts it while a thumb walks the stick, and lets it go as it lifts', () =>
  onPhone(() => {
    const [width, height] = [390, 844];
    const { ui, phone } = footControls(width, height);
    const page = fingersOn(width, height, (x, y) => ui.takes(x, y));
    try {
      const { input, finger } = page;
      const frame = () => {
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
    const { ui, phone, fight } = footControls(width, height);
    const page = fingersOn(width, height, (x, y) => ui.takes(x, y));
    try {
      const { input, finger } = page;
      const heard: string[] = [];
      input.onButtons((pressed) => heard.push(...pressed));
      const tap = (id: string) => {
        const spot = middleOf(ui.boxOf(id));
        finger('pointerdown', 9, spot.x, spot.y);
        finger('pointerup', 9, spot.x, spot.y);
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

test("on an interface finer than the page's pixels the buttons stay a finger's, and the stick stands under the thumb", () =>
  onPhone(() => {
    const [width, height] = [390, 844];
    const inward = 1.2;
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
