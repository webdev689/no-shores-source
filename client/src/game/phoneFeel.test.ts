import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AttackFeel } from '../combat/attackFeel.ts';
import { BUZZ, Buzzes, buzzesOf } from '../combat/buzzes.ts';
import { EVENT } from '../combat/cues.ts';
import { Hud as FightHud, type HudFrame } from '../combat/hud.ts';
import { keptOffPhone, phoneThreatsOf, THREAT } from '../combat/phoneThreats.ts';
import { viewProjection } from '../editor/orbit.ts';
import type { FightEvent } from '../network/messages.ts';
import { abilityPictures } from '../player/artGlyphs.ts';
import { PHONE } from '../player/phone.ts';
import { arcOf, arcScale, clearOfStick, ROUND, topButtonsOf } from '../player/phoneLayout.ts';
import { CAMERA_REACH, PHONE_CAMERA, phoneView } from '../player/phoneLook.ts';
import { inStickZone, stickHome, TOUCH } from '../player/touch.ts';
import type { CombatRules } from '../rules/combatRules.ts';
import type { FighterView } from '../rules/fighters.ts';
import type { Laid } from '../ui/node.ts';
import { sendBuzzFrom } from '../ui/page.ts';
import type { Interface } from '../ui/ui.ts';
import { NOTHING, PhoneControls } from './phoneControls.ts';
import { CAMERA, cameraReach, LEFT_HANDED, phoneChosen, pinchCamera, VIBRATION } from './phoneChoices.ts';
import { GESTURE } from './phoneGestures.ts';
import { phoneFelt } from './phoneNow.ts';
import { drawnUi, fingersOn, laid, middleOf, onPhone } from './phoneRig.test.ts';
import { FingerPresses, phoneFightNode, PRESSES, thumbColumn } from './phoneSea.ts';
import { phoneOver } from './phoneShots.ts';

const SIZES = [
  [390, 844],
  [844, 390],
] as const;

/** The buzzes the page is asked for while `run` runs, as a worker's are sent to it. */
function buzzed(run: () => void): (readonly number[])[] {
  const sent: (readonly number[])[] = [];
  sendBuzzFrom((pattern) => void sent.push(pattern));
  try {
    run();
  } finally {
    sendBuzzFrom(null as never);
  }
  return sent;
}

/** Runs `run` with the performance clock at `clock.at` seconds, given back after. */
function clocked(run: (clock: { at: number }) => void): void {
  const now = performance.now;
  const clock = { at: 0 };
  performance.now = () => clock.at * 1000;
  try {
    run(clock);
  } finally {
    performance.now = now;
  }
}

const event = (kind: number, striker: number, defender: number, amount = 0): FightEvent => ({
  tick: 1n,
  kind,
  how: 0,
  striker,
  defender,
  amount,
  stroke: 1,
});

const BODY: FighterView = {
  x: 0,
  y: 0,
  z: 0,
  facing: 0,
  mode: 'ground',
  crouched: false,
  aim: 0,
  side: 'players',
  arms: 0,
  health: 100,
  healthMax: 100,
  grace: 100,
  graceMax: 100,
  target: null,
  action: { kind: 'idle' },
  charges: 2,
};

test("a phone buzzes as the player's blow lands, parries, dodges perfectly, is struck, is felled and falls", () =>
  onPhone(() => {
    assert.deepEqual([...buzzesOf([event(EVENT.hit, 1, 7, 12)], 1)], ['landed']);
    assert.deepEqual([...buzzesOf([event(EVENT.hit, 1, 7, 0)], 1)], [], 'a blow for no harm lands nothing');
    assert.deepEqual([...buzzesOf([event(EVENT.parried, 7, 1)], 1)], ['parry']);
    assert.deepEqual([...buzzesOf([event(EVENT.perfect, 7, 1)], 1)], ['perfect']);
    assert.deepEqual([...buzzesOf([event(EVENT.hit, 7, 1, 20)], 1)], ['struck']);
    assert.deepEqual([...buzzesOf([event(EVENT.hit, 7, 9, 20)], 1)], [], "another's blow on another is none");
    for (const [kind, pattern] of Object.entries(BUZZ)) {
      const span = pattern.reduce((sum, each) => sum + each, 0);
      assert.ok(kind === 'fall' || span <= 60, `${kind} lasts ${span} ms`);
    }
    const buzzes = new Buzzes();
    const felled: FighterView = { ...BODY, action: { kind: 'staggered', elapsed: 0, cause: 'felled' } as never };
    const sent = buzzed(() => {
      buzzes.frame([event(EVENT.hit, 7, 1, 20), event(EVENT.hit, 1, 7, 5)], BODY, 1);
      buzzes.frame([], felled, 1);
      buzzes.frame([], felled, 1);
      buzzes.frame([event(EVENT.hit, 7, 1, 90), event(EVENT.killed, 7, 1)], BODY, 1);
    });
    assert.deepEqual(sent, [BUZZ.struck, BUZZ.grace, BUZZ.fall], 'the strongest of a frame, Grace felled once');
    const feel = new AttackFeel({} as CombatRules, 1 / 60);
    const felt = buzzed(() => feel.frame([event(EVENT.parried, 7, 1)], BODY, 1, 1 / 60, new Set()));
    assert.deepEqual(felt, [BUZZ.parry], "the fight's own feel buzzes it each frame");
    PHONE.buzz = false;
    assert.deepEqual(
      buzzed(() => new Buzzes().frame([event(EVENT.parried, 7, 1)], BODY, 1)),
      [],
      'Vibration off buzzes nothing',
    );
    PHONE.on = false;
    PHONE.buzz = true;
    assert.deepEqual(
      buzzed(() => new Buzzes().frame([event(EVENT.parried, 7, 1)], BODY, 1)),
      [],
      'a PC buzzes none',
    );
  }));

test('a finger landing on a drawn button buzzes once under it, at sea as on foot', () =>
  onPhone(() => {
    const presses = new FingerPresses();
    const box = { x: 0, y: 0, width: 50, height: 50 };
    const sent = buzzed(() => {
      presses.lay('one');
      presses.frame([{ id: 1, x: 10, y: 10 }], () => box);
      presses.lay('one');
      presses.frame([{ id: 1, x: 10, y: 10 }], () => box);
    });
    assert.deepEqual(sent, [BUZZ.button]);
    const phone = new PhoneControls();
    phone.show({ ...NOTHING, where: 'foot', top: { map: true, chat: true, horse: true, leave: null } });
    const ui = laid((drawn) => phone.node(drawn) ?? {}, 390, 844);
    const menu = middleOf(ui.boxOf('phone:menu'));
    const page = fingersOn(390, 844, (x, y) => ui.takes(x, y));
    try {
      page.finger('pointerdown', 4, menu.x, menu.y);
      const foot = buzzed(() => {
        page.input.buttonsHeld = phone.held(page.input.touch.taken());
        assert.ok(page.input.frame().pressed('character'), 'the Menu is pressed');
        page.input.buttonsHeld = phone.held(page.input.touch.taken());
        page.input.frame();
      });
      assert.deepEqual(foot, [BUZZ.button], 'buzzed as it landed, not again while held');
    } finally {
      page.done();
    }
  }));

/** A fight's frame at `width` by `height`, the phone's camera behind the player at the origin looking north, with
 *  `foes`. */
function fightFrame(width: number, height: number, foes: readonly FighterView[]): HudFrame {
  const matrix = viewProjection(
    { targetX: 0, targetY: 0, targetZ: 1.7, yaw: 0, pitch: -PHONE_CAMERA.pitch, distance: PHONE_CAMERA.back },
    width / height,
  );
  const marked = foes.map((view, index) => ({
    id: 10 + index,
    name: 'Tithe Warden',
    rank: 1,
    faction: 'The Grey Tithe',
    phase: 1,
    alert: 2,
    level: 5,
    view,
  }));
  return {
    own: BODY,
    foes: marked,
    where: (id) => (id === 1 ? [0, 0, 0] : ((view) => (view ? [view.x, view.y, 0] : null))(foes[id - 10])),
    matrix,
    width,
    height,
    events: [],
    player: 1,
    firstPerson: false,
    lost: null,
    groundAt: null,
  };
}

const foe = (x: number, y: number, winding = false): FighterView => ({
  ...BODY,
  side: 'foes',
  x,
  y,
  ...(winding && {
    target: 1,
    action: { kind: 'telegraph', elapsed: 5, windup: 40, shape: 'lunge', iron: false } as never,
  }),
});

test("foes outside a phone's view within 15 m are marked at its edge, brighter as they near, gold winding up", () =>
  onPhone(() => {
    for (const [width, height] of SIZES)
      for (const left of [false, true]) {
        PHONE.left = left;
        const where = `${width}x${height}${left ? ' left-handed' : ''}`;
        // Beside the player either way, behind, ahead in view, and one too far.
        const foes = [foe(-9, -1), foe(12, 2, true), foe(1, 7), foe(0, -6), foe(-30, 0)];
        const marks = phoneThreatsOf(fightFrame(width, height, foes));
        assert.equal(marks.length, 3, `${where}: the two beside and the one behind, none in view or too far`);
        const [west, east, south] = marks as [(typeof marks)[0], (typeof marks)[0], (typeof marks)[0]];
        assert.ok(west.x < width / 2 && east.x > width / 2, `${where}: each marked on its own side`);
        assert.ok(east.winding && !west.winding && !south.winding, `${where}: the one winding up is marked so`);
        assert.ok(south.strength > west.strength, `${where}: the nearer the brighter`);
        const tops = topButtonsOf(width, height, 5);
        const arc = arcOf(width, height).box;
        for (const mark of marks) {
          const side = mark.winding ? THREAT.threat : THREAT.side;
          const box = { x: mark.x - side / 2, y: mark.y - side / 2, width: side, height: side };
          const home = stickHome(width, height);
          const reach = TOUCH.reach;
          const stick = { x: home.x - reach, y: home.y - reach, width: reach * 2, height: reach * 2 };
          const meets = (other: { x: number; y: number; width: number; height: number }) =>
            box.x < other.x + other.width &&
            other.x < box.x + box.width &&
            box.y < other.y + other.height &&
            other.y < box.y + box.height;
          assert.ok(!meets(stick), `${where}: a mark at ${mark.x},${mark.y} is off the stick`);
          assert.ok(!meets(arc), `${where}: off the arc`);
          for (const top of tops) assert.ok(!meets(top), `${where}: off the top's buttons`);
          assert.ok(box.x >= 0 && box.y >= 0 && box.x + side <= width && box.y + side <= height, `${where}: on view`);
        }
      }
  }));

test("on an interface finer than the page's pixels the marks keep off the stick as the controls draw it", () =>
  onPhone(() => {
    const inward = 2;
    [PHONE.width, PHONE.height] = [390, 844];
    const [width, height] = [390 * inward, 844 * inward];
    const home = stickHome(390, 844);
    const reach = TOUCH.reach * inward;
    // At the view's foot under the stick, drawn twice as large: moved up the side over its reach.
    const kept = keptOffPhone({ x: home.x * inward, y: height - THREAT.inset }, width, height, THREAT.side);
    const top = home.y * inward - reach * 2;
    assert.ok(kept.y + THREAT.side / 2 <= top, `kept at ${kept.x},${kept.y}, over the stick's reach from ${top}`);
  }));

test("the fight's display lays a phone's marks at its edge, and a computer's only its threats' arrows", () => {
  const foes = [foe(-9, -1), foe(12, 2, true)];
  const pictures = (ui: Interface) =>
    ui.laid.flatMap((each: Laid) => (each.node.picture ? [String(each.node.picture.key)] : []));
  const shown = (width: number, height: number) => {
    const fight = new FightHud(abilityPictures);
    fight.update(fightFrame(width, height, foes), 1 / 60);
    return pictures(laid((ui) => fight.node(ui), width, height, 2));
  };
  onPhone(() => {
    const drawn = shown(390, 844);
    // A far mark is two pictures, its fading red and its whole outline; count each mark once.
    assert.equal(
      drawn.filter((key) => key.startsWith('phone threat') && !key.endsWith('fill')).length,
      2,
      'both marked on a phone',
    );
    assert.ok(!drawn.includes('threat arrow'), "no computer's arrow beside them");
  });
  const computer = shown(1280, 720);
  assert.ok(!computer.some((key) => key.startsWith('phone threat')), "a computer's has no phone's marks");
});

test('two fingers on the world pinch the camera nearer or farther, kept, and the gesture finger does nothing', () =>
  onPhone(() =>
    clocked((clock) => {
      const kept = new Map<string, string>();
      const store = {
        getItem: (key: string) => kept.get(key) ?? null,
        setItem: (key: string, value: string) => void kept.set(key, value),
      };
      Object.assign(globalThis, { localStorage: store });
      const page = fingersOn(390, 844, () => false);
      try {
        const { input, finger } = page;
        const before = cameraReach();
        finger('pointerdown', 1, 200, 250);
        finger('pointerdown', 2, 260, 300);
        assert.ok(!inStickZone(260, 300, 390, 844), 'both on the world, off the stick');
        input.frame();
        clock.at = 0.3;
        finger('pointermove', 1, 170, 220);
        finger('pointermove', 2, 290, 330);
        const spread = input.frame();
        const pinch = input.touchNow.pinch;
        assert.ok(pinch !== null && pinch > 1.5, `drawn apart, the pinch grows (${pinch})`);
        assert.ok(!spread.held('guard') && !spread.pressed('guard'), 'held past a tap, no guard rises');
        phoneFelt(new PhoneControls(), { ...NOTHING, where: 'foot' }, input.touchNow, clock.at);
        phoneChosen();
        assert.ok(PHONE.reach < before, 'the camera comes nearer');
        const view = phoneView({ distance: before } as never, 10, PHONE.reach);
        assert.ok(Math.abs(view.distance - PHONE.reach) < 0.05, 'and the view stands there');
        finger('pointerup', 2, 290, 330);
        finger('pointerup', 1, 170, 220);
        const lifted = input.frame();
        assert.ok(
          !lifted.pressed('swing') && !lifted.pressed('dodge') && !lifted.pressed('guard'),
          'its lift neither swings, dodges nor guards',
        );
        assert.equal(input.touchNow.pinch, null, 'the pinch ends with it');
        assert.equal(kept.get('noshores.phoneCamera'), undefined, 'not kept while the fingers pinch');
        phoneFelt(new PhoneControls(), { ...NOTHING, where: 'foot' }, input.touchNow, clock.at);
        assert.equal(
          Number(kept.get('noshores.phoneCamera')),
          Math.round(cameraReach() * 100) / 100,
          'kept once it ends',
        );
        for (let step = 0; step < 20; step++) pinchCamera(0.5);
        assert.equal(cameraReach(), CAMERA_REACH.far, 'pinched together, no farther than its farthest');
        for (let step = 0; step < 20; step++) pinchCamera(2);
        assert.equal(cameraReach(), CAMERA_REACH.near, 'drawn apart, no nearer than its nearest');
      } finally {
        page.done();
        CAMERA.set('middle');
        delete (globalThis as { localStorage?: unknown }).localStorage;
      }
    }),
  ));

/** The marks the phone's layer lays for the gestures, by their picture's key, with how strong each stands. */
function gestureMarks(
  phone: PhoneControls,
  width = 390,
  height = 844,
): { key: string; opacity: number; side: number }[] {
  const ui = drawnUi();
  ui.frame({ width, height, scale: 1 }, [], 1 / 60);
  ui.draw(phone.node(ui) ?? {});
  return ui.laid.flatMap((each) => {
    const key = String(each.node.picture?.key ?? '');
    return /^phone (tap ring|swipe|hold ring)/.test(key)
      ? [{ key, opacity: each.node.opacity ?? 1, side: Math.max(each.box.width, each.box.height) }]
      : [];
  });
}

test('a tap leaves a fading ring where it lands, a swipe a streak along it, a hold a ring as the guard rises', () =>
  onPhone(() =>
    clocked((clock) => {
      const page = fingersOn(390, 844, () => false);
      try {
        const { input, finger } = page;
        const phone = new PhoneControls();
        const frame = () => {
          input.frame();
          phoneFelt(phone, { ...NOTHING, where: 'foot' }, input.touchNow, clock.at);
          return gestureMarks(phone);
        };
        finger('pointerdown', 1, 250, 300);
        finger('pointerup', 1, 250, 300);
        const tapped = frame();
        assert.equal(tapped.length, 1);
        assert.match(tapped[0]?.key ?? '', /^phone tap ring/);
        clock.at = GESTURE.tapS / 2;
        const fading = frame();
        assert.ok((fading[0]?.opacity ?? 1) < (tapped[0]?.opacity ?? 0), 'it fades');
        assert.ok((fading[0]?.side ?? 0) > (tapped[0]?.side ?? 0) && (fading[0]?.side ?? 99) <= GESTURE.tapTo, 'small');
        clock.at = GESTURE.tapS + 0.01;
        assert.deepEqual(frame(), [], 'gone in a quarter second');
        finger('pointerdown', 2, 250, 300);
        clock.at += 0.05;
        finger('pointermove', 2, 310, 300);
        const swiped = frame();
        assert.ok(
          swiped.some((mark) => mark.key.startsWith('phone swipe')),
          'a swipe leaves its streak',
        );
        finger('pointerup', 2, 310, 300);
        clock.at += GESTURE.swipeS + 0.01;
        frame();
        assert.deepEqual(frame(), [], 'gone as quickly');
        finger('pointerdown', 3, 200, 200);
        frame();
        clock.at += 0.3;
        const held = frame();
        assert.ok(
          held.some((mark) => mark.key.startsWith('phone hold ring')),
          'a hold rings the finger',
        );
        assert.ok(
          held.every((mark) => mark.opacity < 1),
          'never solid',
        );
        finger('pointerup', 3, 200, 200);
        frame();
        assert.deepEqual(frame(), [], 'lifted, it goes');
      } finally {
        page.done();
      }
    }),
  ));

test("laid for the left hand, the stick takes the right thumb and the arc, the weapons and the sea's buttons the left", () =>
  onPhone(() => {
    PHONE.left = true;
    for (const [width, height] of SIZES) {
      const where = `${width}x${height}`;
      const home = stickHome(width, height);
      assert.ok(home.x > width / 2 && inStickZone(home.x, home.y, width, height), `${where}: the stick at the right`);
      assert.ok(!inStickZone(width - home.x, home.y, width, height), `${where}: the left foot is no stick's`);
      for (const moment of [
        { fight: false, dead: false, use: false },
        { fight: true, dead: false, use: false, beside: true },
        { fight: false, dead: false, use: true },
      ]) {
        const build = (drawn: Interface) => phoneOver(drawn, { ...moment, left: true });
        const ui = laid(build, width, height);
        const anima = ui.boxOf('phone:anima');
        assert.ok(anima && anima.x < width / 2, `${where}: the Anima's button at the left`);
        const pieces = ['fight-arms', 'hud:rail', PROMPT, 'fight-vitals', 'hud:place'];
        const buttons = ui.laid.filter((each) => each.node.id?.startsWith('phone:') && each.node.id !== 'phone:stick');
        for (const [id, box] of [
          ...pieces.flatMap((id) => ((box) => (box ? [[id, box] as const] : []))(ui.boxOf(id))),
          ...buttons.map((each) => [each.node.id ?? '', each.box] as const),
        ]) {
          assert.ok(clearOfStick(box, width, height), `${where}: ${id} keeps out of the stick's zone`);
          assert.ok(
            box.x >= 0 && box.x + box.width <= width && box.y + box.height <= height,
            `${where}: ${id} on view`,
          );
        }
      }
      const presses = new FingerPresses();
      const ui = laid((drawn) => thumbColumn(drawn, presses, [{ id: 'one', words: 'Sail on' }]), width, height);
      const button = ui.boxOf('one');
      assert.ok(button && button.x < width / 2 && clearOfStick(button, width, height), `${where}: the helm's at left`);
    }
    // A thumb low on the right walks; a finger low on the left swings.
    const page = fingersOn(390, 844, () => false);
    try {
      page.finger('pointerdown', 1, 300, 700);
      page.finger('pointermove', 1, 300, 640);
      page.finger('pointerdown', 2, 80, 700);
      page.finger('pointerup', 2, 80, 700);
      const read = page.input.frame();
      assert.ok(read.held('forward'), 'the right thumb walks');
      assert.ok(read.pressed('swing'), 'the left finger swings');
    } finally {
      page.done();
    }
  }));

test("Large buttons by the thumb stand a fifth larger, clear of the stick; the top's keep clear of the vitals", () =>
  onPhone(() => {
    PHONE.large = true;
    for (const [width, height] of SIZES)
      for (const left of [false, true]) {
        PHONE.left = left;
        const where = `${width}x${height}${left ? ' left-handed' : ''}`;
        const ui = laid(
          (drawn) => phoneOver(drawn, { fight: true, dead: false, use: false, large: true, left }),
          width,
          height,
        );
        const tenet = ui.boxOf('phone:tenetOne');
        // As large as the stick's zone leaves room for (`arcScale`), and larger than at rest wherever a phone has room.
        const size = arcScale(width, height, true);
        assert.ok(size > 1, `${where}: Large grows the arc`);
        assert.ok(tenet && tenet.width >= ROUND * size - 1, `${where}: a Tenet is ${tenet?.width}`);
        const vitals = ui.boxOf('fight-vitals');
        const menu = ui.boxOf('phone:horse');
        assert.ok(
          menu && vitals && menu.x >= vitals.x + vitals.width,
          `${where}: the top's buttons clear of the vitals`,
        );
        const buttons = ui.laid.filter(
          (each) => each.node.id?.startsWith('phone:') && !each.node.id.includes('weapon'),
        );
        for (const each of buttons) {
          if (each.node.id === 'phone:stick') continue;
          assert.ok(clearOfStick(each.box, width, height), `${where}: ${each.node.id} off the stick`);
          assert.ok(
            each.box.x + each.box.width <= width && each.box.y + each.box.height <= height,
            `${where}: on view`,
          );
        }
      }
  }));

test('Settings shows the phone its own choices under Phone, kept, and told to the phone each frame', () =>
  onPhone(() => {
    try {
      VIBRATION.set('off');
      LEFT_HANDED.set('on');
      phoneChosen();
      assert.deepEqual([PHONE.buzz, PHONE.left], [false, true]);
    } finally {
      VIBRATION.set('on');
      LEFT_HANDED.set('off');
      phoneChosen();
    }
    assert.deepEqual(
      [PHONE.buzz, PHONE.left, PHONE.large],
      [true, false, false],
      'on, right-handed, Normal unless chosen',
    );
  }));

const PROMPT = 'hud:prompt';

test("one reader presses every drawn button: a sea's button tapped between two frames, twice by one finger's id", () =>
  onPhone(() => {
    const presses = new FingerPresses();
    const phone = new PhoneControls(presses);
    phone.show({ ...NOTHING, where: 'fight' });
    const pressed: string[] = [];
    const build = (drawn: Interface) => ({
      width: 'grow' as const,
      height: 'grow' as const,
      children: [
        phone.node(drawn) ?? {},
        thumbColumn(drawn, presses, [{ id: 'phone:burst', words: 'Burst', press: () => void pressed.push('burst') }]),
      ],
    });
    const ui = laid(build, 390, 844);
    const page = fingersOn(390, 844, (x, y) => ui.takes(x, y));
    try {
      const burst = middleOf(ui.boxOf('phone:burst'));
      const frame = () => {
        page.input.buttonsHeld = phone.held(page.input.touch.taken());
        page.input.frame();
        ui.frame({ width: 390, height: 844, scale: 1 }, [], 1 / 60);
        ui.draw(build(ui));
      };
      const sent = buzzed(() => {
        for (let tap = 0; tap < 2; tap++) {
          page.finger('pointerdown', 5, burst.x, burst.y);
          page.finger('pointerup', 5, burst.x, burst.y);
          // One frame between the two taps: the first's finger still listed as it was lifted unread.
          frame();
        }
      });
      assert.deepEqual(pressed, ['burst', 'burst'], 'each quick tap bursts, the same id again a fresh press');
      assert.deepEqual(sent, [BUZZ.button, BUZZ.button], 'and buzzes under it');
    } finally {
      page.done();
    }
  }));

test("the phone's controls read the game's one presser: a sea fight's Brace held by its finger, let go off a phone", () =>
  onPhone(() => {
    const phone = new PhoneControls();
    phone.show({ ...NOTHING, where: 'fight' });
    const acted: string[] = [];
    const build = (drawn: Interface) => ({
      width: 'grow' as const,
      height: 'grow' as const,
      children: [
        phone.node(drawn) ?? {},
        phoneFightNode(drawn, PRESSES, {
          aiming: false,
          load: 'round',
          boardable: false,
          act: (id, down) => void acted.push(`${id} ${down}`),
          board: () => undefined,
        }),
      ],
    });
    const ui = laid(build, 390, 844);
    const page = fingersOn(390, 844, (x, y) => ui.takes(x, y));
    try {
      const brace = ui.boxOf('phone:brace');
      assert.ok(brace, 'the sea fight lays its Brace');
      const frame = () => {
        page.input.buttonsHeld = phone.held(page.input.touch.taken());
        page.input.frame();
        ui.frame({ width: 390, height: 844, scale: 1 }, [], 1 / 60);
        ui.draw(build(ui));
      };
      // On its far edge the finger is beside it, not on it.
      page.finger('pointerdown', 6, brace.x + brace.width, brace.y + brace.height / 2);
      frame();
      assert.deepEqual(acted, [], 'a finger past its edge holds nothing');
      page.finger('pointerup', 6, brace.x + brace.width, brace.y + brace.height / 2);
      frame();
      const middle = middleOf(brace);
      page.finger('pointerdown', 7, middle.x, middle.y);
      frame();
      frame();
      assert.deepEqual(acted, ['brace true'], 'held while its finger stays');
      PHONE.on = false;
      phone.held(page.input.touch.taken());
      assert.deepEqual(acted, ['brace true', 'brace false'], 'let go as the phone no longer plays as one');
    } finally {
      page.done();
    }
  }));
