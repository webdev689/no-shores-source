import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { MarkDrawer } from '../editor/naval.ts';
import type { FightCaptain, FightOrders, FightVessel, FightView } from '../rules/fightRules.ts';
import { IDLE, Input } from '../player/input.ts';
import { PHONE } from '../player/phone.ts';
import type { Interface } from '../ui/ui.ts';
import { type ClickContext, clickAtSea } from './landingAsk.ts';
import { courseOnPicture, FingerPresses, type Finger, phoneFightNode, thumbColumn } from './phoneSea.ts';
import type { Sea } from './sea.ts';
import { SeaCombat } from './seaCombat.ts';
import { steerAtHelm } from './seaFrames.ts';
import { fightHears, seaPointer } from './seaPointer.ts';
import type { SeaRoom } from './seaRoom.ts';

/** A phone's page 390 by 844: one canvas whose listeners the game's input and the sea's pointer both keep, in the
 *  order they are added, as the page runs them; a finger put down, moved or lifted there; and a clock. */
function phonePage() {
  const page = globalThis as unknown as Record<string, unknown>;
  Object.assign(page, {
    addEventListener: () => undefined,
    document: { pointerLockElement: null, addEventListener: () => undefined },
  });
  const listening = new Map<string, ((event: unknown) => void)[]>();
  const canvas = {
    addEventListener: (kind: string, run: (event: unknown) => void) =>
      listening.set(kind, [...(listening.get(kind) ?? []), run]),
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    setPointerCapture: () => undefined,
    clientWidth: 390,
    clientHeight: 844,
  } as unknown as HTMLCanvasElement;
  const now = performance.now;
  const was = PHONE.on;
  let clock = 0;
  performance.now = () => clock;
  PHONE.on = true;
  const input = new Input(canvas);
  const finger = (kind: string, id: number, x: number, y: number) => {
    const event = { pointerType: 'touch', pointerId: id, clientX: x, clientY: y, offsetX: x, offsetY: y, button: 0 };
    for (const run of listening.get(kind) ?? []) run(event);
  };
  const wait = (seconds: number) => void (clock += seconds * 1000);
  const done = () => {
    PHONE.on = was;
    performance.now = now;
    delete page['addEventListener'];
    delete page['document'];
  };
  return { canvas, input, finger, wait, done };
}

/** What the helm was told each frame: its steer and whether sailing on and heaving to were pressed. */
const helmHeard = () => {
  const told: { steer: number; ahead: boolean; heaveTo: boolean }[] = [];
  const sea = { helm: (steer: number, ahead: boolean, heaveTo: boolean) => void told.push({ steer, ahead, heaveTo }) };
  return { sea: sea as unknown as Pick<Sea, 'helm'>, told };
};

test('at the helm the stick steers as far as it leans, and sets sail or heaves to only leant well ahead or back', () => {
  const { input, finger, done } = phonePage();
  try {
    input.context = 'helm';
    const { sea, told } = helmHeard();
    const frame = () => steerAtHelm(sea, input.frame(), 1 / 60);
    finger('pointerdown', 1, 100, 700);
    finger('pointermove', 1, 150, 690);
    frame();
    assert.ok((told.at(-1)?.steer ?? 0) > 0.9, 'leant hard right, the helm is put over');
    assert.equal(told.at(-1)?.ahead, false, 'a thumb a little above level steering sets no sail');
    finger('pointermove', 1, 115, 700);
    frame();
    assert.ok(Math.abs((told.at(-1)?.steer ?? 0) - 15 / 52) < 1e-9, 'leant a little, a little');
    finger('pointermove', 1, 100, 650);
    frame();
    assert.deepEqual(told.at(-1), { steer: 0, ahead: true, heaveTo: false }, 'leant well ahead it sails on');
    frame();
    assert.equal(told.at(-1)?.ahead, false, 'once, as the pad stick leant ahead presses it once');
    finger('pointermove', 1, 100, 750);
    frame();
    assert.equal(told.at(-1)?.heaveTo, true, 'leant well back it heaves to');
  } finally {
    done();
  }
});

/** A sea whose picture a press meets the water on at `point`, and what the sea heard. */
function seaMet(heard: string[]) {
  return {
    fight: null as unknown,
    boarding: { onDeck: false },
    pointerDown: (x: number, y: number) => heard.push(`down ${x},${y}`),
    pointerMove: () => heard.push('move'),
    pointerUp: (x: number, y: number) => (heard.push(`up ${x},${y}`), { kind: 'sea', point: [x * 10, y * 10, 0] }),
    pointerCancel: () => undefined,
  };
}
const OPEN_SEA: ClickContext = { port: null, coast: 'the coast', isleAt: () => null, regionOf: () => null };

test('a tap on the sea at the helm sails there at sea level as in the Oversea view; the stick neither sails nor looks', () => {
  const { canvas, input, finger, wait, done } = phonePage();
  try {
    const heard: string[] = [];
    const sea = seaMet(heard);
    const clicks: unknown[] = [];
    seaPointer(canvas, input, {
      atSea: () => true,
      overInterface: () => false,
      sea: () => sea as unknown as Sea,
      map: () => null,
      clicked: (pick) => clicks.push(clickAtSea(pick, 'sealevel', OPEN_SEA)),
    });
    finger('pointerdown', 1, 100, 700);
    finger('pointermove', 1, 130, 700);
    finger('pointerup', 1, 130, 700);
    assert.deepEqual(heard, [], "the stick's thumb is the stick's alone");
    finger('pointerdown', 2, 300, 200);
    wait(0.05);
    finger('pointerup', 2, 300, 200);
    assert.deepEqual(heard, ['down 300,200', 'up 300,200']);
    assert.deepEqual(clicks, [{ kind: 'sail', point: [3000, 2000] }], 'the course is set for the point tapped');
    sea.fight = {};
    finger('pointerdown', 3, 300, 200);
    finger('pointerup', 3, 300, 200);
    assert.equal(heard.length, 2, "in a fight the finger is the guns', never the sea's");
    PHONE.on = false;
    const click = { kind: 'sea', point: [1, 2, 0] } as const;
    assert.equal(clickAtSea(click, 'sealevel', OPEN_SEA), null, 'off a phone a click at sea level sets no course');
  } finally {
    done();
  }
});

test('the course set is marked where it lies on the picture, held at the edge while behind, and not without one', () => {
  const shot = { eye: [0, 0, 20] as [number, number, number], yaw: 0, pitch: 0.02, fov: 1, near: 1, far: 5000 };
  const view = { width: 390, height: 844 };
  const ahead = courseOnPicture([0, -300], shot, view);
  assert.ok(
    ahead && Math.abs(ahead.x - 195) < 1 && ahead.y > 422 && ahead.y < 844,
    `ahead, at ${JSON.stringify(ahead)}`,
  );
  const behind = courseOnPicture([0, 300], shot, view);
  assert.ok(behind && behind.y >= 844 - 44 - 1, 'behind the eye it is held at the foot');
  const above = courseOnPicture([0, -300], { ...shot, pitch: 1.2 }, view);
  assert.ok(above && above.y >= 96, 'held at the top, it stands under the compass');
  assert.equal(courseOnPicture(null, shot, view), null);
});

const vessel: FightVessel = {
  ship: [5000, 6000, 0.4, 0, 0, 0, 0, 2],
  pose: [0.2, 0, 0, 0],
  hull: 240,
  max_hull: 240,
  sail: 96,
  max_sail: 96,
  crew: 0,
  max_crew: 0,
  state: 'afloat',
  fires: 0,
  guns: { left: [0, 0], progress: [1, 1], load: 'round', braced: false },
  boost: [0, 1],
};
const captain: FightCaptain = {
  ...vessel,
  id: 1,
  ship: [5400, 5500, 2, 0, 0, 0, 0, 2],
  name: 'Tithe Sloop',
  faction: 1,
  rank: 2,
  mode: 'engage',
  hostile: true,
  run_out: [],
};
const FIRST: FightView = {
  clock: 0,
  player: vessel,
  captain,
  balls: [],
  lay: null,
  events: [],
  over: null,
  fingerprint: '',
};

/** A sea fight as the phone plays it: each frame the fingers are read and the fight hears them, as the sea's frame
 *  has it hear them (`fightHears`), and steps; its orders to the room kept. */
function phoneFight() {
  const phone = phonePage();
  const orders: FightOrders[] = [];
  const room = {
    orders: (sent: FightOrders) => orders.push(sent),
    takeFight: () => null,
    boardable: () => false,
    coloursFly: () => false,
  } as unknown as SeaRoom;
  const fight = new SeaCombat(room, FIRST, { drawInto: () => undefined } as unknown as MarkDrawer, 0);
  phone.input.context = 'fight';
  let time = 0;
  const frames = async (count: number) => {
    for (let frame = 0; frame < count; frame++) {
      phone.wait(1 / 30);
      time += 1 / 30;
      phone.input.frame();
      fightHears(fight, { pad: IDLE, touch: phone.input.touchAlone }, false, 1 / 30);
      fight.frame(1 / 30, time, 1000, (error) => assert.fail(String(error)));
      await new Promise((settled) => setImmediate(settled));
    }
  };
  return { ...phone, fight, orders, frames };
}

test('in a sea fight a finger held brings the guns to bear, dragged turns their aim, and lifted fires', async () => {
  const { fight, orders, frames, finger, done } = phoneFight();
  try {
    finger('pointerdown', 1, 300, 300);
    await frames(1);
    assert.equal(fight.aimingNow, true, 'held, the guns come to bear');
    await frames(45);
    const laid = orders.at(-1)?.aim?.bearing;
    assert.ok(laid === 90 || laid === -90, `laid on a side: ${laid}`);
    assert.equal(orders.at(-1)?.fire, false);
    // Dragged briskly across, the aim swings round to the other side, aiming all the while.
    for (let step = 1; step <= 10; step++) {
      finger('pointermove', 1, 300 + (laid === 90 ? -1 : 1) * step * 30, 300);
      await frames(1);
    }
    await frames(60);
    assert.equal(fight.aimingNow, true);
    assert.equal(orders.at(-1)?.aim?.bearing, -(laid ?? 0), 'the drag swung it to the other side');
    finger('pointerup', 1, 600, 300);
    await frames(2);
    assert.ok(
      orders.slice(-2).some((sent) => sent.fire),
      'lifted, it fires',
    );
    assert.equal(fight.aimingNow, false);
  } finally {
    done();
  }
});

/** The interface as a button reads it: its size, and no click of its own. */
const FAKE_UI = {
  size: { width: 390, height: 844 },
  clicked: () => false,
  focusOn: () => undefined,
} as unknown as Interface;

test("a sea fight's Hold fire drops the aim unfired, and Brace holds while its own finger stays as the stick steers", async () => {
  const { fight, orders, frames, finger, input, done } = phoneFight();
  try {
    const presses = new FingerPresses();
    const boxes = new Map([
      ['phone:hold-fire', { x: 230, y: 600, width: 148, height: 44 }],
      ['phone:brace', { x: 230, y: 700, width: 148, height: 44 }],
    ]);
    const acted: string[] = [];
    const lay = () => {
      // As each frame reads them: the drawn buttons' fingers first, then the input's own read.
      presses.frame(input.touch.taken(), (id) => boxes.get(id) ?? null);
      input.frame();
      phoneFightNode(FAKE_UI, presses, {
        aiming: fight.aimingNow,
        load: 'round',
        boardable: false,
        act: (id, down) => {
          acted.push(`${id} ${down}`);
          fight.act(id, down);
        },
        board: () => undefined,
      });
    };
    finger('pointerdown', 1, 300, 300);
    await frames(45);
    lay();
    assert.equal(fight.aimingNow, true);
    // The interface takes the finger on its button: it is no gesture of the game's.
    input.touch.press(2, 300, 620, 0, 390, 844, true);
    lay();
    assert.deepEqual(acted, ['holdFire true']);
    assert.equal(fight.aimingNow, false, 'the aim is dropped');
    input.touch.lift(2, 300, 620, 0);
    finger('pointerup', 1, 300, 300);
    await frames(3);
    assert.ok(
      orders.every((sent) => !sent.fire),
      'and nothing fires as the aiming finger lifts',
    );
    input.touch.press(3, 300, 720, 0, 390, 844, true);
    lay();
    finger('pointerdown', 4, 100, 700);
    lay();
    lay();
    assert.deepEqual(acted.slice(1), ['brace true'], 'held while the stick goes down');
    input.touch.lift(3, 300, 720, 0);
    lay();
    assert.deepEqual(acted.slice(1), ['brace true', 'brace false'], 'let go as its finger lifts');
  } finally {
    done();
  }
});

test('a button is pressed by a finger landing on it, once, and none is pressed by a finger slid on from elsewhere', () => {
  const presses = new FingerPresses();
  const box = { x: 0, y: 0, width: 50, height: 50 };
  const read = (fingers: Finger[]) => {
    presses.frame(fingers, () => box);
    presses.lay('one');
    return [presses.isPressed('one'), presses.isHeld('one'), presses.isReleased('one')];
  };
  read([]);
  assert.deepEqual(read([{ id: 1, x: 10, y: 10 }]), [true, true, false]);
  assert.deepEqual(read([{ id: 1, x: 12, y: 10 }]), [false, true, false]);
  assert.deepEqual(read([]), [false, false, true]);
  read([{ id: 2, x: 90, y: 90 }]);
  assert.deepEqual(read([{ id: 2, x: 10, y: 10 }]), [false, true, false], 'slid on, it holds but is not pressed');
});

test('the buttons stand by the right thumb, clear of the stick, held upright and sideways', () => {
  for (const size of [
    { width: 390, height: 844 },
    { width: 844, height: 390 },
  ]) {
    const ui = { ...FAKE_UI, size } as unknown as Interface;
    const column = thumbColumn(ui, new FingerPresses(), [{ id: 'one', words: 'One' }]);
    assert.deepEqual(column.float?.at, [1, 1], 'at the foot right');
    const button = column.children?.[1];
    assert.ok(button && typeof button === 'object' && 'children' in button);
    const pressed = button.children?.[0];
    assert.ok(pressed && typeof pressed === 'object' && (pressed.minHeight ?? 0) >= 44, 'a thumb-sized target');
  }
});

test('a held button let go as it is laid no more, and the buttons always shown keep their place as others come', () => {
  const presses = new FingerPresses();
  const told: boolean[] = [];
  const brace = { id: 'phone:brace', words: 'Brace', hold: (down: boolean) => void told.push(down) };
  const box = { x: 0, y: 0, width: 148, height: 44 };
  const side = { ...FAKE_UI, size: { width: 844, height: 390 } } as unknown as Interface;
  const rowsOf = (column: ReturnType<typeof thumbColumn>) =>
    (column.children ?? []).flatMap((row) =>
      row && typeof row === 'object' && 'children' in row && row.gap !== undefined
        ? [(row.children ?? []).map((one) => (one && typeof one === 'object' && 'id' in one ? one.id : ''))]
        : [],
    );
  const fixed = [brace, { id: 'phone:burst', words: 'Burst' }, { id: 'phone:shot', words: 'Shot' }];
  thumbColumn(side, presses, fixed);
  presses.frame([{ id: 9, x: 10, y: 10 }], () => box);
  const aiming = thumbColumn(side, presses, [{ id: 'phone:hold-fire', words: 'Hold fire' }, ...fixed]);
  assert.deepEqual(told, [true], 'held');
  assert.deepEqual(rowsOf(aiming), [['phone:hold-fire'], ['phone:brace', 'phone:burst', 'phone:shot']]);
  presses.frame([{ id: 9, x: 10, y: 10 }], () => box);
  thumbColumn(side, presses, []);
  presses.frame([{ id: 9, x: 10, y: 10 }], () => box);
  assert.deepEqual(told, [true, false], 'gone from the view, it is let go');
});
