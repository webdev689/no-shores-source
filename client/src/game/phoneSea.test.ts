import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sideForBearing } from '../editor/aim.ts';
import type { MarkDrawer } from '../editor/naval.ts';
import type { FightCaptain, FightOrders, FightVessel, FightView } from '../rules/fightRules.ts';
import { IDLE, Input } from '../player/input.ts';
import { PHONE } from '../player/phone.ts';
import type { Interface } from '../ui/ui.ts';
import { type ClickContext, clickAtSea } from './landingAsk.ts';
import { stickZoneOf } from '../player/touch.ts';
import { DialogueBox, dialogueWaits as dialogueWaitsNow } from '../speech/dialogue.ts';
import { Stack } from '../ui/stack.ts';
import { startPhone } from './phoneNow.ts';
import { drawnUi, laid, middleOf, onPhone } from './phoneRig.test.ts';
import {
  courseOnPicture,
  FingerPresses,
  type Finger,
  PRESSES,
  phoneFightNode,
  phoneHelmNode,
  thumbColumn,
} from './phoneSea.ts';
import { NOTHING, PhoneControls } from './phoneControls.ts';
import type { ConsoleState } from './shipConsole.ts';
import type { Sea } from './sea.ts';
import { SeaCombat } from './seaCombat.ts';
import { seaLayer, type SeaScreenGame } from './seaScreen.ts';
import { steerAtHelm } from './seaFrames.ts';
import { fightHears, seaPointer } from './seaPointer.ts';
import type { SeaRoom } from './seaRoom.ts';
import { MapLegend } from '../heldmap/mapLegend.ts';
import { LEGEND_PLAYED } from '../heldmap/mapLegend.ts';
import { FLORA_PLAYED } from '../nature/floraPictures.ts';
import { allOf, wordsIn } from '../combat/nodes.test.ts';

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
  guns: { left: [0, 0, 0, 0], progress: [1, 1, 1, 1], load: 'round', braced: false, barrels: 4 },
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

test('in a sea fight a finger held lays the battery the view looks over, dragged turns the look, and lifted fires', async () => {
  const { fight, orders, frames, finger, done } = phoneFight();
  try {
    finger('pointerdown', 1, 300, 300);
    await frames(1);
    assert.equal(fight.aimingNow, true, 'held, the guns come to bear');
    await frames(45);
    const laid = orders.at(-1)?.aim?.bearing ?? Number.NaN;
    assert.ok(Math.abs(laid) < 1e-6, `looking along the keel, its bow guns: ${laid}`);
    assert.equal(orders.at(-1)?.fire, false);
    // Dragged across, the look turns with the view onto a broadside, aiming all the while.
    for (let step = 1; step <= 10; step++) {
      finger('pointermove', 1, 300 + step * 30, 300);
      await frames(1);
    }
    await frames(60);
    assert.equal(fight.aimingNow, true);
    const turned = orders.at(-1)?.aim?.bearing ?? Number.NaN;
    assert.ok(['port', 'starboard'].includes(sideForBearing(turned)), `the drag turned it abeam: ${turned}`);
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

test('at the helm, or aiming in a sea fight, a quick drag on the sea neither sails, heaves to nor steers', () => {
  const { input, finger, wait, done } = phonePage();
  try {
    input.context = 'helm';
    const { sea, told } = helmHeard();
    finger('pointerdown', 1, 300, 300);
    wait(0.05);
    finger('pointermove', 1, 300, 240);
    steerAtHelm(sea, input.frame(), 1 / 60);
    assert.deepEqual(told.at(-1), { steer: 0, ahead: false, heaveTo: false }, 'dragged up, no sail is set');
    finger('pointerup', 1, 300, 240);
    input.frame();
    input.context = 'fight';
    finger('pointerdown', 2, 250, 300);
    wait(0.05);
    finger('pointermove', 2, 320, 300);
    const read = input.frame();
    assert.ok(!read.held('fightRight') && !read.pressed('sailsUp'), 'the aim dragged puts no helm over');
  } finally {
    done();
  }
});

test('a second finger while the guns are aimed leaves the aim, and the aiming finger lifted fires', async () => {
  const { fight, orders, frames, finger, done } = phoneFight();
  try {
    finger('pointerdown', 1, 300, 300);
    await frames(45);
    finger('pointerdown', 2, 250, 200);
    await frames(2);
    assert.equal(fight.aimingNow, true, 'still aimed');
    finger('pointerup', 1, 300, 300);
    await frames(2);
    assert.ok(
      orders.slice(-2).some((sent) => sent.fire),
      'lifted, it fires',
    );
  } finally {
    done();
  }
});

test("held sideways on a small phone the sea fight's buttons stand clear of the stick's zone, mirrored too", () => {
  for (const [width, height] of [
    [667, 375],
    [640, 360],
    [844, 390],
    [390, 844],
  ] as const)
    for (const left of [false, true]) {
      const was = PHONE.left;
      PHONE.left = left;
      try {
        const fight = { aiming: true, load: 'round', boardable: true, act: () => undefined, board: () => undefined };
        const view = (each: Interface) => ({
          ...({ width: 'grow', height: 'grow' } as const),
          children: [phoneFightNode(each, new FingerPresses(), fight)],
        });
        const ui = laid(view, width, height);
        const zone = stickZoneOf(width, height, left);
        for (const id of ['phone:hold-fire', 'phone:board', 'phone:brace', 'phone:burst', 'phone:shot']) {
          const box = ui.boxOf(id);
          assert.ok(box, id);
          const clear = left ? box.x + box.width <= zone.x : box.x >= zone.x + zone.width;
          assert.ok(clear && box.x >= 0 && box.x + box.width <= width, `${id} at ${box.x} on ${width}x${height}`);
        }
      } finally {
        PHONE.left = was;
      }
    }
});

test("under a window a finger presses none of the sea's buttons beneath it", () => {
  const page = phonePage();
  const world = globalThis as unknown as Record<string, unknown>;
  Object.assign(world, { matchMedia: () => ({ matches: false }), location: { search: '' } });
  try {
    const stack = new Stack();
    const phone = startPhone(page.canvas, stack, page.input);
    PHONE.on = true;
    let left = 0;
    stack.add((ui) => thumbColumn(ui, PRESSES, [{ id: 'phone:leave', words: 'Leave the helm', press: () => left++ }]));
    const ui = drawnUi();
    const frame = () => {
      phone.before();
      page.input.frame();
      ui.frame({ width: 390, height: 844, scale: 1 }, [], 1 / 60);
      ui.draw(stack.node(ui));
    };
    frame();
    frame();
    const spot = middleOf(ui.boxOf('phone:leave'));
    page.input.window('menu');
    page.finger('pointerdown', 1, spot.x, spot.y);
    frame();
    frame();
    page.finger('pointerup', 1, spot.x, spot.y);
    frame();
    assert.equal(left, 0, "the menu's finger leaves the helm alone");
    page.input.window(null);
    page.input.touch.press(2, spot.x, spot.y, 0, 390, 844, true);
    frame();
    frame();
    assert.equal(left, 1, 'with no window up, the press leaves the helm');
  } finally {
    delete world['matchMedia'];
    delete world['location'];
    page.done();
  }
});

test('a tap at sea while a line of the dialogue waits moves it on and sails nowhere', () => {
  const { canvas, input, finger, wait, done } = phonePage();
  const box = new DialogueBox(new Stack(), () => null);
  try {
    const heard: string[] = [];
    const sea = seaMet(heard);
    seaPointer(canvas, input, {
      atSea: () => true,
      // As the game asks it: the interface under the pointer, or a line waiting.
      overInterface: () => dialogueWaitsNow(),
      sea: () => sea as unknown as Sea,
      map: () => null,
      clicked: () => heard.push('sailed'),
    });
    const cast = {
      speakers: { mate: { name: 'First Mate', voice: 'mate', colour: null } },
      voices: { mate: { pitchHz: 120, spreadHz: 10, muffleHz: 1400, volume: 0.3, syllableS: 0.1 } },
    };
    void box.play([{ who: 'mate', say: 'Up.' }], cast, { auto: false });
    finger('pointerdown', 1, 300, 200);
    wait(0.05);
    finger('pointerup', 1, 300, 200);
    assert.deepEqual(heard, [], 'the sea never hears it');
    assert.ok(input.frame().pressed('continue'), 'the line is moved on');
  } finally {
    box.remove();
    done();
  }
});

test("with the sea's map up a phone has its legend's press beside the way back, both clear of the stick", () => {
  const sea = {
    ...{ fight: null, boarding: { onDeck: false }, aboard: { managing: false }, view: { helmView: true } },
    travelling: null,
  };
  const layer = seaLayer({
    ...{ sea: () => sea as unknown as Sea, mode: () => 'sea', landings: { asking: null } },
  } as unknown as SeaScreenGame);
  for (const [width, height] of [
    [390, 844],
    [667, 375],
    [640, 360],
  ] as const)
    onPhone(() => {
      const ui = laid((each) => ({ width: 'grow', height: 'grow', children: [layer(each)] }), width, height);
      const [legend, away] = [ui.boxOf('phone:legend'), ui.boxOf('phone:map-away')];
      assert.ok(legend && away, `both laid on ${width}x${height}`);
      const zone = stickZoneOf(width, height, false);
      for (const box of [legend, away])
        assert.ok(box.x >= zone.x + zone.width && box.x + box.width <= width && box.y + box.height <= height);
      const apart =
        legend.x + legend.width <= away.x ||
        away.x + away.width <= legend.x ||
        legend.y + legend.height <= away.y ||
        away.y + away.height <= legend.y;
      assert.ok(apart, `apart on ${width}x${height}`);
    });
});

test("the sea's legend press says Hide the legend while the legend shows, as the land's does", () => {
  const sea = {
    ...{ fight: null, boarding: { onDeck: false }, aboard: { managing: false }, view: { helmView: true } },
    travelling: null,
  };
  const layer = seaLayer({
    ...{ sea: () => sea as unknown as Sea, mode: () => 'sea', landings: { asking: null } },
  } as unknown as SeaScreenGame);
  const said = () => {
    let words: string | null = null;
    onPhone(() => {
      const ui = laid((each) => ({ width: 'grow', height: 'grow', children: [layer(each)] }), 390, 844);
      const press = allOf(layer(ui)).find((each) => each.id === 'phone:legend');
      words = press ? wordsIn(press).join(' ') : null;
    });
    return words;
  };
  const legend = new MapLegend();
  // A phone's starts hidden: shown here as a player shows it.
  onPhone(() => (legend.shown ? undefined : legend.toggle()));
  assert.equal(said(), 'Hide the legend', 'the legend showing');
  legend.toggle();
  assert.equal(said(), 'Show the legend', 'the legend hidden');
  legend.toggle();
});

test("the helm's card stands clear of the top's buttons, Large buttons too, upright and sideways, from its first frame", () => {
  const state = {
    ...{ level: 'sealevel', name: 'The Long Patience of Morrow', hull: 'Sloop', heading: 1, wind: null },
    ...{ sailing: false, resumable: true, pace: 1, paceNow: 1, held: false, speed: 4 },
    ...{ bound: "Overlook's harbour, to dock", share: 0.4, line: 'Under way', water: 'The Lantern Sea' },
    ...{ kept: { hull: 1, sail: 1, crew: 1 }, canLeave: true, canManage: true },
  } as ConsoleState;
  const nothing = () => undefined;
  const acts = { level: nothing, map: nothing, voyage: nothing, manage: nothing, leave: nothing };
  const sails = { sailOn: nothing, heaveTo: nothing };
  // An iPhone's notch and home bar, upright and sideways (CSS px).
  const notched = (upright: boolean) =>
    upright ? { top: 47, right: 0, bottom: 34, left: 0 } : { top: 0, right: 47, bottom: 21, left: 47 };
  const none = { top: 0, right: 0, bottom: 0, left: 0 };
  for (const [large, frames, notch] of [
    [false, 4, false],
    [true, 4, false],
    [true, 1, false],
    [true, 1, true],
  ] as const)
    for (const [width, height] of [
      [640, 360],
      [667, 375],
      [780, 360],
      [812, 375],
      [844, 390],
      [390, 844],
    ] as const)
      onPhone(() => {
        const upright = height >= width;
        Object.assign(PHONE, { width, height, upright, large, safe: notch ? notched(upright) : none });
        const phone = new PhoneControls();
        phone.show({ ...NOTHING, where: 'helm', top: { map: false, chat: true, horse: false, leave: null } });
        const helm = (ui: Interface) =>
          phoneHelmNode(ui, new FingerPresses(), state, { ...acts, ...sails, landfall: 'dock', land: nothing });
        const ui = laid(
          (each) => ({ width: 'grow', height: 'grow', children: [helm(each), phone.node(each) ?? {}] }),
          width,
          height,
          frames,
        );
        const card = ui.boxOf('phone:helm');
        const tops = ['menu', 'chat'].map((id) => ui.boxOf(`phone:${id}`));
        assert.ok(card && tops.every(Boolean), `${width}x${height}: all laid`);
        assert.ok(card.y >= 0, `${width}x${height}${large ? ' Large' : ''}: the card whole on the view`);
        // Where the view has room the card says where the ship is bound; only a short one drops that line.
        if (width === 844 || upright) assert.ok(card.height > 60, `${width}x${height}: the whole card`);
        const zone = stickZoneOf(width, height);
        for (const id of ['view', 'plan', 'voyage', 'land', 'manage', 'helm-leave', 'sail-on']) {
          const box = ui.boxOf(`phone:${id}`);
          assert.ok(
            !box || upright || box.x >= zone.x + zone.width || box.y + box.height <= zone.y,
            `${width}x${height}${notch ? ' notched' : ''}: ${id} clear of the stick's zone`,
          );
        }
        if (large && width === 844 && !notch)
          assert.ok(
            (ui.boxOf('phone:plan')?.height ?? 0) > 44,
            `${width}x${height} frame ${frames}: Large where it clears`,
          );
        for (const top of tops)
          assert.ok(
            !top || card.y >= top.y + top.height || card.x >= top.x + top.width || card.x + card.width <= top.x,
            `${width}x${height}${large ? ' Large' : ''}${notch ? ' notched' : ''} frame ${frames}: the card (${JSON.stringify(card)}) on ${JSON.stringify(top)}`,
          );
      });
});

test("a page played as a phone makes the plants' pictures and the map's legend a phone's, and one played as a computer a computer's", () => {
  const page = phonePage();
  const world = globalThis as unknown as Record<string, unknown>;
  const [search, held] = [world.location, FLORA_PLAYED.byPhone];
  try {
    for (const asked of ['?phone=1', ''] as const) {
      Object.assign(world, { matchMedia: () => ({ matches: false }), location: { search: asked } });
      Object.assign(page.canvas, { style: {} });
      startPhone(page.canvas, new Stack(), page.input).step();
      assert.equal(FLORA_PLAYED.byPhone, asked !== '', `asked "${asked}"`);
      assert.equal(LEGEND_PLAYED.byPhone, asked !== '', `the map's legend, asked "${asked}"`);
    }
  } finally {
    Object.assign(world, { location: search });
    FLORA_PLAYED.byPhone = LEGEND_PLAYED.byPhone = held;
    page.done();
  }
});
