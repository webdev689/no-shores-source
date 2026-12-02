// A phone's motion: under reduced motion the lesson's ring holds still and lit, the gestures' marks stand at their full
// size and only fade, and the held map appears without rising; the story's lesson prompts breathe no lower than 80% on
// a phone; and the gestures' three marks read apart, each one picture made once and scaled.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PLAYED, Screen } from '../cinema/screen.ts';
import { HeldMap } from '../heldmap/heldMap.ts';
import { LEGEND_PLAYED } from '../heldmap/mapLegend.ts';
import { NO_TOUCH, type TouchRead } from '../player/touch.ts';
import { Stack } from '../ui/stack.ts';
import { fakeInterface, laidOf } from '../ui/uiForTests.ts';
import type { PhoneNow } from './phoneControls.ts';
import { GESTURE, GestureMarks, MARK_INK } from './phoneGestures.ts';
import { footControls, onPhone } from './phoneRig.test.ts';

/** Runs `run` with the page asking for reduced motion (`motionReduced`), or not. */
function withMotion(reduced: boolean, run: () => void): void {
  const page = globalThis as { matchMedia?: unknown };
  const was = page.matchMedia;
  page.matchMedia = (query: string) => ({ matches: reduced && query.includes('reduced-motion') });
  try {
    run();
  } finally {
    page.matchMedia = was;
  }
}

/** Runs `run` with `performance.now` at the clock it is given. */
function clocked(run: (set: (ms: number) => void) => void): void {
  const was = performance.now.bind(performance);
  let clock = 0;
  (performance as { now: () => number }).now = () => clock;
  try {
    run((millis) => (clock = millis));
  } finally {
    (performance as { now: () => number }).now = was;
  }
}

test("under reduced motion the lesson's ring holds still and lit; otherwise it breathes", () =>
  onPhone(() =>
    clocked((set) => {
      for (const reduced of [true, false])
        withMotion(reduced, () => {
          const { ui, phone, relay } = footControls(390, 844);
          const now = (phone as unknown as { now: PhoneNow }).now;
          phone.show({ ...now, taught: 'heal' });
          const seen = [0, 350, 700, 1050].map((millis) => {
            set(millis);
            relay();
            relay();
            return ui.laid.find((each) => each.node.id === 'phone:taught')?.node.opacity ?? -1;
          });
          if (reduced) assert.deepEqual(seen, [1, 1, 1, 1]);
          else assert.ok(Math.min(...seen) < 0.8, `it breathes: ${seen.join(', ')}`);
        });
    }),
  ));

/** The marks laid for one frame of touches `read` at `now`, then each frame after at `after`: their keys and sides. */
function marksOf(marks: GestureMarks, read: Partial<TouchRead>, times: readonly number[]) {
  return times.map((now, index) => {
    marks.frame(index === 0 ? { ...NO_TOUCH, ...read } : NO_TOUCH, 'foot', now);
    return marks.nodes(1).map((node) => ({
      key: node.picture?.key ?? '',
      width: Number(node.width),
      opacity: node.opacity ?? 1,
    }));
  });
}

test("under reduced motion a tap's ring stands at its full size and only fades; otherwise it widens", () => {
  for (const reduced of [true, false])
    withMotion(reduced, () => {
      const frames = marksOf(new GestureMarks(), { tap: { x: 100, y: 100 } }, [0, 0.1, 0.2]);
      const widths = frames.map(([ring]) => ring?.width ?? 0);
      const fades = frames.map(([ring]) => ring?.opacity ?? 0);
      if (reduced) assert.deepEqual(widths, [GESTURE.tapTo, GESTURE.tapTo, GESTURE.tapTo]);
      else assert.ok(widths[0]! < widths[2]!, `it widens: ${widths.join(', ')}`);
      assert.ok(fades[0]! > fades[1]! && fades[1]! > fades[2]!, 'it fades');
      // One picture, scaled: its key never names a size.
      assert.equal(new Set(frames.map(([ring]) => ring?.key)).size, 1);
    });
});

test('a tap, a hold and a swipe leave three marks told apart, each one picture at every size', () =>
  withMotion(false, () => {
    const tap = marksOf(new GestureMarks(), { tap: { x: 100, y: 100 } }, [0])[0] ?? [];
    const swipe = marksOf(new GestureMarks(), { swipe: { x: 1, y: 0 }, from: { x: 50, y: 50 } }, [0])[0] ?? [];
    const marks = new GestureMarks();
    const held = [0, 0.04, 0.08, 0.2].map((now) => {
      marks.frame({ ...NO_TOUCH, holding: true, from: { x: 200, y: 200 } }, 'foot', now);
      return marks.nodes(1).map((node) => ({ key: node.picture?.key ?? '', width: Number(node.width) }));
    });
    const keys = [tap, swipe, held.at(-1) ?? []].map((each) => each.map((mark) => mark.key).join('+'));
    assert.equal(new Set(keys).size, 3, keys.join(' | '));
    // The hold's ring stands at its side while its fill rises from the middle.
    const fills = held.map((frame) => frame.find((mark) => mark.key.endsWith('fill'))?.width ?? 0);
    assert.ok(
      fills.every((fill, index) => index === 0 || fill >= (fills[index - 1] ?? 0)),
      fills.join(', '),
    );
    assert.ok((fills.at(-1) ?? 0) > (fills[0] ?? 0) * 3, 'it fills');
    assert.equal(new Set(held.flat().map((mark) => mark.key)).size, 2, 'ring and fill, at every size');
    // The swipe's head stands at full strength as it is made, bright over its dark edge.
    assert.equal(swipe[0]?.key, 'phone swipe');
    assert.equal(MARK_INK.streak, '#fffaf0');
  }));

test("under reduced motion a phone's held map appears without rising; a computer's as before", () => {
  const advance = (HeldMap.prototype as unknown as { advance: (dt: number) => number | null }).advance;
  const was = LEGEND_PLAYED.byPhone;
  try {
    for (const [reduced, phone] of [
      [true, true],
      [false, true],
      [true, false],
    ])
      withMotion(reduced, () => {
        LEGEND_PLAYED.byPhone = phone;
        const map = { phase: { kind: 'opening', t: 0 }, press: null, lowered: () => undefined };
        const lift = advance.call(map, 1 / 60);
        if (reduced && phone) assert.deepEqual([lift, map.phase.kind], [1, 'open']);
        else assert.ok((lift ?? 1) < 0.5, `it rises: ${lift}`);
      });
  } finally {
    LEGEND_PLAYED.byPhone = was;
  }
});

test("on a phone the story's lesson prompt breathes no lower than 80%; a computer's as before", () => {
  const was = { ...PLAYED };
  try {
    for (const phone of [true, false])
      withMotion(false, () => {
        PLAYED.byPhone = phone;
        const stack = new Stack();
        const clock = { now: 0 };
        const screen = new Screen(stack, { style: { touchAction: '' } } as never, () => clock.now);
        const { ui } = fakeInterface(390, 844);
        screen.showPrompt('Hold anywhere to aim the guns');
        let least = 1;
        for (let now = 2; now < 4.5; now += 0.05) {
          clock.now = now;
          const words = laidOf(stack.node(ui), 390, 844).filter((each) => each.node.text);
          for (const each of words) least = Math.min(least, each.fade);
        }
        if (phone) assert.ok(least >= 0.8 - 1e-9, `${least}`);
        else assert.ok(least < 0.4, `${least}`);
      });
  } finally {
    Object.assign(PLAYED, was);
  }
});
