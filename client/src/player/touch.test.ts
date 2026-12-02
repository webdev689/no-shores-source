import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inStickZone, TOUCH, TouchPad } from './touch.ts';

const [WIDTH, HEIGHT] = [390, 844];

/** A pad with a finger `id` down at `x`, `y` at time 0, the interface taking it where `taken`. */
function down(x: number, y: number, id = 1, taken = false) {
  const pad = new TouchPad();
  pad.press(id, x, y, 0, WIDTH, HEIGHT, taken);
  return pad;
}

test('a thumb low on the left is the stick, and its lean is up and right as the screen shows it', () => {
  assert.ok(inStickZone(60, 700, WIDTH, HEIGHT));
  assert.ok(!inStickZone(300, 700, WIDTH, HEIGHT), 'the right side is the other thumb');
  assert.ok(!inStickZone(60, 200, WIDTH, HEIGHT), 'the top is no stick');
  assert.ok(inStickZone(100, 300, HEIGHT, WIDTH), 'sideways the stick stands left and lower');
  const pad = down(100, 700);
  pad.move(1, 100 + TOUCH.reach / 2, 700 - TOUCH.reach / 2, 0.05);
  const read = pad.read(0.05);
  assert.ok(Math.abs(read.stick.x - 0.5) < 1e-9 && Math.abs(read.stick.y - 0.5) < 1e-9);
  assert.equal(read.running, false);
  assert.equal(read.down, null, 'a stick thumb is no gesture');
});

test('a thumb past the rim runs and brings the ring after it', () => {
  const pad = down(100, 700);
  pad.move(1, 100, 700 - TOUCH.reach * 3, 0.1);
  const read = pad.read(0.1);
  assert.deepEqual(read.stick, { x: 0, y: 1 });
  assert.ok(read.running);
  assert.equal(read.ring?.y, 700 - TOUCH.reach * 2, 'the ring follows, one reach behind the thumb');
});

test('a thumb landing at the edge lands at rest, its knob in the ring kept on the view, and leans from there', () => {
  for (const [x, y] of [
    [20, 800],
    [10, 834],
  ] as const) {
    const pad = down(x, y);
    const read = pad.read(0.02);
    assert.deepEqual(read.stick, { x: 0, y: 0 }, `a thumb at ${x}, ${y} leans nowhere`);
    assert.equal(read.running, false);
    assert.deepEqual([read.ring?.knobX, read.ring?.knobY], [read.ring?.x, read.ring?.y], 'the knob in the middle');
    pad.move(1, x + TOUCH.reach / 2, y, 0.05);
    const leant = pad.read(0.05);
    assert.ok(Math.abs(leant.stick.x - 0.5) < 1e-9 && Math.abs(leant.stick.y) < 1e-9, 'half a reach right');
    const toEdge = down(x, y);
    toEdge.move(1, 0, y, 0.05);
    const edge = toEdge.read(0.05);
    assert.ok(edge.stick.x < -0.99 && edge.running, `drawn to the edge it leans and runs left: ${edge.stick.x}`);
    toEdge.move(1, 0, HEIGHT, 0.1);
    assert.ok(toEdge.read(0.1).stick.y < -0.6, 'and down, to the foot');
  }
});

test('a thumb landing beside the edge and wobbling a few pixels toward it stays at rest', () => {
  for (const [x, y, east, south] of [
    [8, 800, -1, 0],
    [9, 700, -1, 0],
    [100, HEIGHT - 8, 0, 1],
    [8, HEIGHT - 8, -1, 1],
  ] as const)
    for (const wobble of [1, 2, 3]) {
      const pad = down(x, y);
      pad.read(0.02);
      pad.move(1, x + east * wobble, y + south * wobble, 0.05);
      assert.deepEqual(pad.read(0.05).stick, { x: 0, y: 0 }, `${wobble} px toward the edge from ${x}, ${y}`);
    }
});

test('a lean within the rest is none', () => {
  const pad = down(100, 700);
  pad.move(1, 103, 700, 0.05);
  assert.deepEqual(pad.read(0.05).stick, { x: 0, y: 0 });
});

test('a quick touch on the right is a tap where it lifts', () => {
  const pad = down(300, 400);
  assert.deepEqual(pad.read(0.01).down, { x: 300, y: 400 });
  pad.lift(1, 302, 401, TOUCH.tapS - 0.02);
  const read = pad.read(TOUCH.tapS);
  assert.deepEqual(read.tap, { x: 302, y: 401 });
  assert.equal(read.holdBegan, false);
  assert.equal(pad.read(0.5).tap, null, 'a tap is read once');
});

test('a finger held past a tap holds until it lifts, and its hold begins as a frame reads it', () => {
  const pad = down(300, 400);
  assert.equal(pad.read(TOUCH.tapS / 2).holding, false);
  const held = pad.read(TOUCH.tapS + 0.01);
  assert.ok(held.holding && held.holdBegan);
  assert.ok(!pad.read(0.4).holdBegan, 'begun once');
  pad.lift(1, 300, 400, 0.6);
  const lifted = pad.read(0.61);
  assert.ok(lifted.holdEnded && !lifted.holding && lifted.tap === null);
});

test('a hold no frame read before it lifted still begins and ends', () => {
  const pad = down(300, 400);
  pad.lift(1, 300, 400, TOUCH.tapS + 0.05);
  const read = pad.read(TOUCH.tapS + 0.06);
  assert.ok(read.holdBegan && read.holdEnded && read.tap === null);
});

test('a quick drag is a swipe its way, standing in for the stick a moment, and no tap', () => {
  const pad = down(300, 400);
  pad.move(1, 300 + TOUCH.swipe, 400, 0.1);
  const read = pad.read(0.1);
  assert.deepEqual(read.swipe, { x: 1, y: -0 });
  assert.deepEqual(read.stick, { x: 1, y: -0 }, 'the swipe walks its way for the dodge');
  assert.equal(read.running, false);
  pad.lift(1, 300 + TOUCH.swipe * 2, 400, 0.15);
  const after = pad.read(0.1 + TOUCH.swipeHeld + 0.01);
  assert.equal(after.tap, null);
  assert.deepEqual(after.stick, { x: 0, y: 0 }, 'the swipe no longer walks');
});

test('a hold swiped ends its hold; a slow drag is no swipe', () => {
  const pad = down(300, 400);
  pad.read(TOUCH.tapS + 0.01);
  pad.move(1, 300, 400 - TOUCH.swipe, 0.3);
  const read = pad.read(0.3);
  assert.ok(read.holdEnded && !read.holding);
  assert.deepEqual(read.swipe, { x: 0, y: 1 }, 'up the screen');
  const slow = down(300, 400);
  slow.move(1, 300 + TOUCH.swipe, 400, TOUCH.swipeS + 0.1);
  assert.equal(slow.read(TOUCH.swipeS + 0.1).swipe, null);
});

test('a finger the interface takes, a second gesture and one the browser takes back do nothing', () => {
  const taken = down(300, 400, 1, true);
  taken.lift(1, 300, 400, 0.05);
  assert.equal(taken.read(0.06).tap, null);
  const two = down(300, 400);
  two.press(2, 320, 420, 0, WIDTH, HEIGHT, false);
  two.lift(2, 320, 420, 0.05);
  assert.equal(two.read(0.06).tap, null, 'only the first finger off the stick gestures');
  const cancelled = down(300, 400);
  cancelled.read(TOUCH.tapS + 0.01);
  cancelled.cancel(1);
  const read = cancelled.read(0.3);
  assert.ok(read.holdEnded && read.lifted === null && read.tap === null);
});

test('a drag is read once a frame, up the screen positive', () => {
  const pad = down(300, 400);
  pad.read(0.01);
  pad.move(1, 305, 390, TOUCH.swipeS + 0.1);
  assert.deepEqual(pad.read(TOUCH.swipeS + 0.1).drag, { x: 5, y: 10 });
  assert.deepEqual(pad.read(TOUCH.swipeS + 0.2).drag, { x: 0, y: -0 });
});

test("a finger the interface takes is a drawn button's: fresh until a frame reads it, a quick tap still heard", () => {
  const pad = down(300, 700, 1, true);
  assert.deepEqual(pad.taken(), [{ id: 1, x: 300, y: 700, fresh: true }]);
  assert.equal(pad.read(0.05).down, null, 'a taken finger is no gesture');
  assert.deepEqual(pad.taken(), [{ id: 1, x: 300, y: 700, fresh: false }], 'held on, it is no longer fresh');
  pad.lift(1, 300, 700, 0.1);
  assert.deepEqual(
    pad.taken(),
    [{ id: 1, x: 300, y: 700, fresh: false, lifted: true }],
    'lifted, it holds nothing, told lifted so its button is let go by a lift',
  );
  pad.read(0.15);
  pad.press(2, 340, 760, 0.2, WIDTH, HEIGHT, true);
  pad.lift(2, 340, 760, 0.21);
  assert.deepEqual(
    pad.taken(),
    [{ id: 2, x: 340, y: 760, fresh: true, lifted: false }],
    'down and up between two frames, still a press',
  );
  pad.read(0.22);
  assert.deepEqual(pad.taken(), []);
});
