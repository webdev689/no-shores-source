import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULTS } from '../player/binds.ts';
import { PHONE } from '../player/phone.ts';
import { NO_TOUCH } from '../player/touch.ts';
import { fakeRenderer } from '../combat/nodes.test.ts';
import { Interface } from '../ui/ui.ts';
import { buttonAsked } from './controls.ts';
import { Hud } from './hud.ts';
import { NOTHING, PhoneControls } from './phoneControls.ts';
import { phoneNowOf } from './phoneNow.ts';
import { SEA_LESSON, SeaLesson } from './prologue/seaLesson.ts';
import { type Done, Tutorial } from './prologue/tutorial.ts';
import { lessonKeys } from './quests/lessons.ts';
import type { Goal } from './quests/questBook.ts';
import { LEGS } from './quests/waypoint.ts';

function onPhone(run: () => void): void {
  const was = { ...PHONE };
  Object.assign(PHONE, { on: true, width: 390, height: 844 });
  try {
    run();
  } finally {
    Object.assign(PHONE, was);
  }
}

const DONE: Done = {
  ...{ seconds: 0.1, x: 0, y: 0, yaw: 0, speed: 0, rising: false, action: 'idle', arms: 'worn', menu: false },
  ...{ healed: false, parried: false, dodged: false, boarder: 'none', foes: 0, boss: false, bow: 'none' },
  ...{ ranged: false, loosed: false, storm: false, cast: [] },
};

/** The phone's controls as the game shows them, the tracker on `hud` read through `phoneNowOf`. */
const nowOf = (hud: Hud) =>
  phoneNowOf({
    input: { context: 'foot', touchNow: NO_TOUCH },
    hud,
    covered: false,
    speaking: false,
    story: { playing: true },
    arms: null,
    walker: { player: { body: { x: 0, y: 0, z: 0, mode: 'ground' }, mounted: false } } as never,
    offers: { map: false, looking: false, leave: false },
    follow: false,
    using: null,
    shot: null,
    groundAt: () => 0,
  });

test('on a phone a step done by a drawn button asks for that button, and only on a phone', () => {
  assert.equal(buttonAsked('heal'), undefined, 'the PC names the key');
  onPhone(() => {
    assert.equal(buttonAsked('heal'), 'heal');
    assert.equal(buttonAsked('character'), 'character', "the Menu's button opens the Character page");
    assert.equal(buttonAsked('swing'), undefined, 'a tap is no button');
    assert.equal(buttonAsked('forward / left'), undefined, 'the stick is no button');
    assert.equal(buttonAsked('Esc'), undefined, 'a window key is no control');
  });
});

test("the wreck's lesson rings the drawn button it asks for: the drink, the menu, the bow's row, the Storm's", () =>
  onPhone(() => {
    const hud = new Hud();
    hud.tasks.show(new Tutorial('ready').frame(DONE));
    assert.equal(nowOf(hud).taught, 'heal', 'Drink a healing charge rings the drink');
    hud.tasks.show(new Tutorial('equip').frame(DONE));
    assert.equal(nowOf(hud).taught, 'character', 'Open your Character page rings the Menu');
    hud.tasks.show(new Tutorial('feet').frame(DONE));
    assert.equal(nowOf(hud).taught, null, 'the stick is taught by its words');
    hud.tasks.show(null);
    assert.equal(nowOf(hud).taught, null);
    hud.tasks.show(new Tutorial('ready').frame(DONE));
    const was = PHONE.on;
    PHONE.on = false;
    try {
      hud.tasks.show(new Tutorial('ready').frame(DONE));
      assert.equal(nowOf(hud).taught, null, 'the PC rings nothing');
    } finally {
      PHONE.on = was;
    }
  }));

test('the ring stands round the button it names, takes no finger, and goes once the step is done', () =>
  onPhone(() => {
    const phone = new PhoneControls();
    const ui = new Interface(Object.assign(fakeRenderer(), { text: () => undefined }));
    const top = { map: true, chat: true, horse: true, leave: null };
    const lay = () => {
      for (let frame = 0; frame < 3; frame++) {
        ui.frame({ width: 390, height: 844, scale: 1 }, [], 1 / 60);
        ui.draw({ width: 'grow', height: 'grow', children: [phone.node(ui) ?? {}] });
      }
    };
    phone.show({ ...NOTHING, where: 'foot', top, taught: 'character' });
    lay();
    const [menu, ring] = [ui.boxOf('phone:menu'), ui.boxOf('phone:taught')];
    assert.ok(menu && ring, 'a ring is drawn');
    assert.ok(ring.x < menu.x && ring.y < menu.y, 'round the Menu');
    assert.ok(ring.x + ring.width > menu.x + menu.width && ring.y + ring.height > menu.y + menu.height);
    const taken = phone.node(ui)?.children?.find((child) => !!child && child.id === 'phone:taught');
    assert.ok(taken && taken.through, 'it takes no finger');
    phone.show({ ...NOTHING, where: 'foot', top, taught: null });
    lay();
    assert.equal(ui.boxOf('phone:taught'), null, 'none once the step is done');
  }));

test("on a phone the sailing lessons name the touch: the gunnery's hold, drag and let go; the helm's buttons ring", () =>
  onPhone(() => {
    const fire = { kind: 'sail', act: 'fire' } as Goal;
    assert.deepEqual(lessonKeys(fire, 'keys', DEFAULTS), ['Hold', 'Drag', 'Let go']);
    assert.deepEqual(lessonKeys({ kind: 'sail', act: 'steer' } as Goal, 'keys', DEFAULTS), ['Stick']);
    assert.deepEqual(lessonKeys({ kind: 'ride', act: 'mount' } as Goal, 'keys', DEFAULTS), []);
    assert.equal(LEGS.ship, 'Hold Ship to return to your ship', "the way back names the top's Ship button");
  }));

test("the story's sea fight teaches a phone its guns, hold, drag and let go, then the stick, then says no more", () => {
  const lesson = new SeaLesson();
  assert.equal(lesson.frame(false, 0.1), null, 'the PC has its key strip');
  onPhone(() => {
    const fresh = new SeaLesson();
    assert.equal(fresh.frame(false, 0.1), SEA_LESSON.aim);
    assert.equal(fresh.frame(false, 5), SEA_LESSON.aim, 'it waits on the hold');
    assert.equal(fresh.frame(true, 0.1), SEA_LESSON.fire, 'held, the drag and the let go');
    assert.equal(fresh.frame(true, 3), SEA_LESSON.fire);
    assert.equal(fresh.frame(false, 0.1), SEA_LESSON.steer, 'let go, the guns fire; then the stick');
    assert.equal(fresh.frame(true, 0.1), SEA_LESSON.steer, 'aiming again does not bring the guns back');
    assert.equal(fresh.frame(false, 10), null, 'and then nothing');
    assert.equal(fresh.frame(true, 0.1), null);
    for (const words of Object.values(SEA_LESSON)) assert.doesNotMatch(words, /\b(?:press|key|click|mouse)\b/i);
  });
});
