import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { HeldMap } from '../heldmap/heldMap.ts';
import { SHEET, stageOf, wheelFactor } from '../heldmap/heldMapLaw.ts';
import { handsCover } from '../heldmap/mapLayout.ts';
import { PHONE } from '../player/phone.ts';
import { mapBand, topButtonsOf } from '../player/phoneLayout.ts';
import { stickHome, stickZoneOf, TOUCH, TouchPad } from '../player/touch.ts';
import { DUNGEON_MAP } from './dungeonMap/dungeonMap.ts';
import { listenToMap } from './dungeonMap/mapPointer.ts';
import { Stack } from '../ui/stack.ts';
import { fakeInterface } from '../ui/uiForTests.ts';
import { glyphDrawn } from '../ui/glyphs.ts';
import { QuadList } from '../ui/quads.ts';
import { widthOf } from '../ui/text.ts';
import { Interface } from '../ui/ui.ts';
import type { UiRenderer } from '../ui/uiRenderer.ts';
import { LEGEND_PRESS, Pinch, fingersOnMaps, legendLayer, pinchPixels } from './mapFingers.ts';

/** A pointer's event as a page sends it: a finger's unless `type` says. */
function pointer(name: string, id: number, x: number, y: number, type = 'touch'): Event {
  return Object.assign(new Event(name, { cancelable: true }), {
    pointerId: id,
    pointerType: type,
    offsetX: x,
    offsetY: y,
    button: 0,
  });
}

/** A canvas that dispatches to its listeners, the map's heard by `listen` first, as a browser hears a capturing
 *  listener at its target before the rest; with what heard each event after the map's. */
function canvasOf(listen: (canvas: HTMLCanvasElement) => void) {
  const canvas = new EventTarget() as EventTarget & { setPointerCapture: () => void; clientHeight: number };
  canvas.setPointerCapture = () => undefined;
  canvas.clientHeight = 844;
  listen(canvas as unknown as HTMLCanvasElement);
  const behind: string[] = [];
  for (const name of ['pointerdown', 'pointermove', 'pointerup'])
    canvas.addEventListener(name, (event) =>
      behind.push(`${name} ${(event as unknown as { pointerId: number }).pointerId}`),
    );
  return { canvas: canvas as unknown as HTMLCanvasElement, behind };
}

/** A held map that says what it was asked. */
function heldMap() {
  const asked: string[] = [];
  const map = {
    shown: true,
    pointerDown: (x: number, y: number) => asked.push(`down ${x},${y}`),
    pointerMove: (x: number, y: number) => asked.push(`move ${x},${y}`),
    pointerUp: (x: number, y: number) => asked.push(`up ${x},${y}`),
    pointerCancel: () => asked.push('cancel'),
    wheel: (x: number, y: number, deltaY: number, mode: number) =>
      asked.push(`zoom ${x},${y} ${wheelFactor(deltaY, mode, 0).toFixed(2)}`),
  };
  return { map: map as unknown as HeldMap, asked };
}

test('a pinch says how many times further apart two fingers are, about their middle; one finger none', () => {
  const pinch = new Pinch();
  pinch.down(1, 100, 100);
  assert.equal(pinch.move(1, 110, 100), null);
  pinch.down(2, 210, 100);
  assert.deepEqual(pinch.move(2, 310, 100), { factor: 2, x: 210, y: 100 });
  pinch.up(1);
  assert.equal(pinch.count, 1);
  assert.ok(Math.abs(wheelFactor(pinchPixels(1.5), 0, 0) - 1.5) < 1e-9, 'the wheel zooms by the pinch');
});

test("on land a phone's finger drags the held map and taps it as a click, nothing behind it hearing", () => {
  PHONE.on = true;
  try {
    const { map, asked } = heldMap();
    const { canvas, behind } = canvasOf((each) =>
      fingersOnMaps(
        each,
        () => map,
        () => true,
        () => false,
        new Stack(),
      ),
    );
    canvas.dispatchEvent(pointer('pointerdown', 1, 50, 600));
    canvas.dispatchEvent(pointer('pointermove', 1, 80, 600));
    canvas.dispatchEvent(pointer('pointerup', 1, 80, 600));
    assert.deepEqual(asked, ['down 50,600', 'move 80,600', 'up 80,600']);
    assert.deepEqual(behind, [], 'the stick under the map never hears its finger');
  } finally {
    PHONE.on = false;
  }
});

test('two fingers pinch the held map closer about their middle, and neither pans nor taps it', () => {
  PHONE.on = true;
  try {
    const { map, asked } = heldMap();
    const { canvas } = canvasOf((each) =>
      fingersOnMaps(
        each,
        () => map,
        () => true,
        () => false,
        new Stack(),
      ),
    );
    canvas.dispatchEvent(pointer('pointerdown', 1, 100, 300));
    canvas.dispatchEvent(pointer('pointerdown', 2, 200, 300));
    canvas.dispatchEvent(pointer('pointermove', 2, 300, 300));
    canvas.dispatchEvent(pointer('pointerup', 2, 300, 300));
    canvas.dispatchEvent(pointer('pointerup', 1, 100, 300));
    assert.deepEqual(asked, ['down 100,300', 'cancel', 'zoom 200,300 2.00']);
  } finally {
    PHONE.on = false;
  }
});

test("at sea the map's one finger is the sea's; a finger down before the map rose is let go to the controls", () => {
  PHONE.on = true;
  try {
    const { map, asked } = heldMap();
    let shown = false;
    const { canvas, behind } = canvasOf((each) =>
      fingersOnMaps(
        each,
        () => (shown ? map : null),
        () => false,
        () => false,
        new Stack(),
      ),
    );
    canvas.dispatchEvent(pointer('pointerdown', 9, 40, 800));
    shown = true;
    canvas.dispatchEvent(pointer('pointerdown', 1, 100, 300));
    canvas.dispatchEvent(pointer('pointerup', 1, 100, 300));
    canvas.dispatchEvent(pointer('pointerup', 9, 40, 800));
    assert.deepEqual(asked, []);
    assert.deepEqual(behind, ['pointerdown 9', 'pointerdown 1', 'pointerup 1', 'pointerup 9']);
  } finally {
    PHONE.on = false;
  }
});

test("the PC's pointer on the held map is never taken here", () => {
  const { map, asked } = heldMap();
  const { canvas, behind } = canvasOf((each) =>
    fingersOnMaps(
      each,
      () => map,
      () => true,
      () => false,
      new Stack(),
    ),
  );
  canvas.dispatchEvent(pointer('pointerdown', 1, 50, 60, 'mouse'));
  assert.deepEqual([asked, behind], [[], ['pointerdown 1']]);
});

test("two fingers pinch the dungeon's map; a thumb down before it opened is the controls' to the lift", () => {
  const asked: string[] = [];
  const map = DUNGEON_MAP as unknown as Record<string, unknown>;
  const kept = { open: map.open, pointerDown: map.pointerDown, pointerUp: map.pointerUp, wheel: map.wheel };
  try {
    Object.defineProperty(map, 'open', { value: false, configurable: true, writable: true });
    map.pointerDown = (x: number, y: number) => asked.push(`down ${x},${y}`);
    map.pointerUp = () => asked.push('up');
    map.wheel = (x: number, y: number, factor: number) => asked.push(`zoom ${x},${y} ${factor}`);
    const { canvas, behind } = canvasOf(listenToMap);
    canvas.dispatchEvent(pointer('pointerdown', 9, 40, 800));
    map.open = true;
    canvas.dispatchEvent(pointer('pointerdown', 1, 100, 300));
    canvas.dispatchEvent(pointer('pointerdown', 2, 200, 300));
    canvas.dispatchEvent(pointer('pointermove', 2, 300, 300));
    canvas.dispatchEvent(pointer('pointerup', 9, 40, 800));
    assert.deepEqual(asked, ['down 100,300', 'up', 'zoom 200,300 2']);
    assert.deepEqual(behind, ['pointerdown 9', 'pointerup 9']);
  } finally {
    Object.defineProperty(map, 'open', { value: kept.open, configurable: true, writable: true });
    Object.assign(map, { pointerDown: kept.pointerDown, pointerUp: kept.pointerUp, wheel: kept.wheel });
  }
});

test('a finger on the drawn interface over the map is left to it, so its buttons press', () => {
  PHONE.on = true;
  try {
    const { map, asked } = heldMap();
    const { canvas, behind } = canvasOf((each) =>
      fingersOnMaps(
        each,
        () => map,
        () => true,
        (x) => x > 300,
        new Stack(),
      ),
    );
    canvas.dispatchEvent(pointer('pointerdown', 1, 340, 40));
    canvas.dispatchEvent(pointer('pointerup', 1, 340, 40));
    assert.deepEqual([asked, behind], [[], ['pointerdown 1', 'pointerup 1']]);
  } finally {
    PHONE.on = false;
  }
});

test("on a phone a press under the held map shows or hides its legend; the PC's has none", () => {
  const legend = { shown: true, toggle: () => (legend.shown = !legend.shown) };
  const held = { shown: true, legend } as unknown as HeldMap;
  const layer = legendLayer(() => held);
  const { ui, step } = fakeInterface(390, 844);
  step(() => ({ width: 'grow', height: 'grow', children: [layer(ui)] }));
  assert.equal(ui.boxOf(LEGEND_PRESS), null, 'none on the PC');
  // As the game lays a phone's presses.
  [PHONE.on, PHONE.upright, ui.thumbs] = [true, true, 44];
  try {
    step(() => ({ width: 'grow', height: 'grow', children: [layer(ui)] }));
    const box = ui.boxOf(LEGEND_PRESS);
    assert.ok(box && box.height >= 44 && box.x + box.width <= 390 && box.y + box.height <= 844 * 0.58 + 60);
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    step(
      () => ({ width: 'grow', height: 'grow', children: [layer(ui)] }),
      [
        { kind: 'pointer', x, y },
        { kind: 'down', x, y, button: 0 },
        { kind: 'up', x, y, button: 0 },
      ],
    );
    assert.equal(legend.shown, false, 'the legend hidden');
  } finally {
    PHONE.on = false;
  }
});

test("at sea with the map up a finger in the stick's zone is the map's, as the stick steers nothing under it", () => {
  PHONE.on = true;
  try {
    const { map, asked } = heldMap();
    const { canvas, behind } = canvasOf((each) =>
      fingersOnMaps(
        each,
        () => map,
        () => false,
        () => false,
        new Stack(),
      ),
    );
    Object.assign(canvas, { clientWidth: 390, clientHeight: 844 });
    canvas.dispatchEvent(pointer('pointerdown', 9, 60, 600));
    canvas.dispatchEvent(pointer('pointermove', 9, 90, 600));
    canvas.dispatchEvent(pointer('pointerup', 9, 90, 600));
    assert.deepEqual(asked, ['down 60,600', 'move 90,600', 'up 90,600'], 'the parchment there pans and picks');
    assert.deepEqual(behind, [], 'the stick never hears it');
  } finally {
    PHONE.on = false;
  }
});

test("at sea a pinch lifted first finger first leaves that finger's lift to the touch controls: the next tap is a tap", () => {
  PHONE.on = true;
  try {
    const { map } = heldMap();
    const { canvas } = canvasOf((each) =>
      fingersOnMaps(
        each,
        () => map,
        () => false,
        () => false,
        new Stack(),
      ),
    );
    Object.assign(canvas, { clientWidth: 390, clientHeight: 844 });
    // The touch controls behind the map, as the input hears them.
    const pad = new TouchPad();
    let now = 0;
    const heard = (event: Event) => event as unknown as { pointerId: number; offsetX: number; offsetY: number };
    canvas.addEventListener('pointerdown', (event) => {
      const { pointerId, offsetX, offsetY } = heard(event);
      pad.press(pointerId, offsetX, offsetY, now, 390, 844, false);
    });
    canvas.addEventListener('pointerup', (event) => {
      const { pointerId, offsetX, offsetY } = heard(event);
      pad.lift(pointerId, offsetX, offsetY, now);
    });
    canvas.dispatchEvent(pointer('pointerdown', 1, 200, 300));
    canvas.dispatchEvent(pointer('pointerdown', 2, 300, 300));
    now = 0.5;
    canvas.dispatchEvent(pointer('pointerup', 1, 200, 300));
    canvas.dispatchEvent(pointer('pointerup', 2, 300, 300));
    pad.read(now);
    canvas.dispatchEvent(pointer('pointerdown', 3, 250, 400));
    now = 0.55;
    canvas.dispatchEvent(pointer('pointerup', 3, 250, 400));
    assert.deepEqual(pad.read(now).tap, { x: 250, y: 400 }, 'no finger is kept down for ever');
  } finally {
    PHONE.on = false;
  }
});

test("on a phone a finger on the drawn interface over the dungeon's map is left to it, so its Map button shuts it", () => {
  const asked: string[] = [];
  const map = DUNGEON_MAP as unknown as Record<string, unknown>;
  const kept = { open: map.open, pointerDown: map.pointerDown };
  PHONE.on = true;
  try {
    Object.defineProperty(map, 'open', { value: true, configurable: true, writable: true });
    map.pointerDown = (x: number, y: number) => asked.push(`down ${x},${y}`);
    const { canvas, behind } = canvasOf((each) => listenToMap(each, (x) => x > 300));
    canvas.dispatchEvent(pointer('pointerdown', 1, 340, 40));
    canvas.dispatchEvent(pointer('pointerup', 1, 340, 40));
    assert.deepEqual([asked, behind], [[], ['pointerdown 1', 'pointerup 1']]);
    canvas.dispatchEvent(pointer('pointerdown', 2, 100, 300));
    assert.deepEqual(asked, ['down 100,300'], "a finger off the interface is still the map's");
  } finally {
    PHONE.on = false;
    Object.defineProperty(map, 'open', { value: kept.open, configurable: true, writable: true });
    map.pointerDown = kept.pointerDown;
  }
});

test("on a phone the legend's press stands under the map on the side away from the stick, for either hand", () => {
  const legend = { shown: false, toggle: () => (legend.shown = !legend.shown) };
  const held = { shown: true, legend } as unknown as HeldMap;
  const layer = legendLayer(() => held);
  const { ui, step } = fakeInterface(390, 844);
  [PHONE.on, PHONE.upright, ui.thumbs] = [true, true, 44];
  try {
    for (const left of [false, true]) {
      PHONE.left = left;
      step(() => ({ width: 'grow', height: 'grow', children: [layer(ui)] }));
      const box = ui.boxOf(LEGEND_PRESS);
      const zone = stickZoneOf(390, 844, left);
      assert.ok(box, `laid (left hand: ${left})`);
      const apart = box.x >= zone.x + zone.width || box.x + box.width <= zone.x || box.y + box.height <= zone.y;
      assert.ok(apart, `clear of the stick's zone (left hand: ${left}): ${JSON.stringify(box)}`);
      assert.ok(box.x >= 0 && box.x + box.width <= 390, 'on the view');
    }
  } finally {
    [PHONE.on, PHONE.left] = [false, false];
  }
});

test("a phone held upright stands the held map between its top buttons and its stick; sideways or a PC's, as ever", () => {
  assert.equal(mapBand(390, 844), null, "a PC's has none");
  PHONE.on = true;
  try {
    const band = mapBand(390, 844);
    assert.ok(band, 'upright on a phone');
    const buttonsFoot = Math.max(...topButtonsOf(390, 844, 4).map((box) => box.y + box.height));
    assert.ok(band.head >= buttonsFoot, `under the top buttons (${buttonsFoot})`);
    const ring = stickHome(390, 844).y - TOUCH.reach;
    assert.ok(band.foot < ring - 44, `over the stick's ring (${ring}), with room for the legend's press`);
    assert.ok(band.foot - band.head > 0.45 * 844, 'standing over most of the view');
    assert.equal(mapBand(844, 390), null, 'none sideways');
  } finally {
    PHONE.on = false;
  }
});

test("held sideways the legend's press stands beside the map, inside a notched phone's safe area", () => {
  const legend = { shown: false, toggle: () => (legend.shown = !legend.shown) };
  const held = { shown: true, legend } as unknown as HeldMap;
  const layer = legendLayer(() => held);
  const { ui, step } = fakeInterface(844, 390);
  const safe = { top: 0, right: 47, bottom: 21, left: 47 };
  Object.assign(PHONE, { on: true, upright: false, width: 844, height: 390, safe });
  ui.thumbs = 44;
  try {
    for (const left of [false, true]) {
      PHONE.left = left;
      step(() => ({ width: 'grow', height: 'grow', children: [layer(ui)] }));
      const box = ui.boxOf(LEGEND_PRESS);
      assert.ok(box, 'laid');
      const inside =
        box.x >= safe.left && box.x + box.width <= 844 - safe.right && box.y + box.height <= 390 - safe.bottom;
      assert.ok(inside, `inside the safe area (left hand: ${left}): ${JSON.stringify(box)}`);
      const zone = stickZoneOf(844, 390, left);
      const apart = box.x >= zone.x + zone.width || box.x + box.width <= zone.x || box.y + box.height <= zone.y;
      assert.ok(apart, `clear of the stick's zone (left hand: ${left})`);
      // Over the gauntlet that side, never on its fingers or the arm under them: above where its fingers cover the
      // parchment by a gap, and beside the parchment, not on it.
      const { sprite } = stageOf({ width: 844, height: 390 });
      const fingers = handsCover(sprite, { x: 0, y: 0, width: 0, height: 0 })[left ? 0 : 1];
      assert.ok(fingers && box.y + box.height <= fingers.y - 12, `over the fingers (left hand: ${left})`);
      const [sheetLeft, sheetRight] = [sprite.x + SHEET.x0 * sprite.width, sprite.x + SHEET.x1 * sprite.width];
      assert.ok(left ? box.x + box.width <= sheetLeft : box.x >= sheetRight, `beside the parchment (left: ${left})`);
    }
  } finally {
    Object.assign(PHONE, { on: false, left: false, safe: { top: 0, right: 0, bottom: 0, left: 0 } });
  }
});

test("the legend's press is one width shown or hidden, though its words' letters differ", () => {
  const legend = { shown: true, toggle: () => (legend.shown = !legend.shown) };
  const held = { shown: true, legend } as unknown as HeldMap;
  const layer = legendLayer(() => held);
  // A face whose S is wider than its H, as a real face's letters differ.
  const face = { glyph: (code: number) => glyphDrawn({ rows: ['##', '##'], advance: code === 83 ? 1200 : 600 }) };
  const renderer = {
    face,
    quads: new QuadList(),
    tileTexels: () => null,
    glyphTexels: () => null,
    picture: () => undefined,
    measure: (words: string, size: number) => widthOf(face, words, size),
  } as unknown as UiRenderer;
  const ui = new Interface(renderer);
  ui.speak = () => undefined;
  [PHONE.on, PHONE.upright, ui.thumbs] = [true, true, 44];
  try {
    const widthNow = () => {
      for (let frame = 0; frame < 2; frame++) {
        ui.frame({ width: 390, height: 844, scale: 1 }, [], 1 / 60);
        ui.draw({ width: 'grow', height: 'grow', children: [layer(ui)] });
      }
      return ui.boxOf(LEGEND_PRESS)?.width;
    };
    const shown = widthNow();
    legend.toggle();
    const hiddenWidth = widthNow();
    assert.equal(hiddenWidth, shown);
  } finally {
    PHONE.on = false;
  }
});
