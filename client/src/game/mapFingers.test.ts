import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { HeldMap } from '../heldmap/heldMap.ts';
import { wheelFactor } from '../heldmap/heldMapLaw.ts';
import { PHONE } from '../player/phone.ts';
import { DUNGEON_MAP } from './dungeonMap/dungeonMap.ts';
import { listenToMap } from './dungeonMap/mapPointer.ts';
import { Pinch, fingersOnMaps, pinchPixels } from './mapFingers.ts';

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
