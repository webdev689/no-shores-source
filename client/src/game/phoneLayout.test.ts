import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeRenderer } from '../combat/nodes.test.ts';
import { layToasts } from './toasts.ts';
import {
  ANIMA_ROUND,
  GAP,
  ROUND,
  arcOf,
  arcScale,
  bandOf,
  clearOfStick,
  feedOf,
  promptOf,
  railOf,
  toastsOf,
  topButtonsOf,
} from '../player/phoneLayout.ts';
import { stickHome, TOUCH } from '../player/touch.ts';
import { onPhone } from '../player/fingersForTests.ts';
import { PHONE } from '../player/phone.ts';

const SIZES = [
  [390, 844],
  [360, 640],
  [844, 390],
] as const;

type Box = { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
const meets = (one: Box, other: Box) =>
  one.x < other.x + other.width &&
  other.x < one.x + one.width &&
  one.y < other.y + other.height &&
  other.y < one.y + one.height;
const onView = (box: Box, width: number, height: number) =>
  box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height;
const around = (middle: { x: number; y: number }, side: number): Box => ({
  x: middle.x - side / 2,
  y: middle.y - side / 2,
  width: side,
  height: side,
});

test("the arc's buttons and the top's stand on the view, clear of the stick's zone and a gap apart, Large too", () =>
  onPhone(() => {
    for (const large of [false, true])
      for (const [width, height] of SIZES) {
        PHONE.large = large;
        const where = `${width}x${height}${large ? ' Large' : ''}`;
        const arc = arcOf(width, height);
        const size = arcScale(width, height);
        const discs = [
          { ...arc.anima, side: ANIMA_ROUND * size },
          ...arc.round.map((spot) => ({ ...spot, side: ROUND * size })),
        ];
        const round = discs.map((disc) => around(disc, disc.side));
        const top = topButtonsOf(width, height, 5);
        for (const box of [...round, ...top]) {
          assert.ok(onView(box, width, height), `${where}: on the view`);
          assert.ok(clearOfStick(box, width, height), `${where}: clear of the stick`);
        }
        // The discs are pressed inside their round (`FingerPresses`): a gap apart round to round.
        for (const one of discs)
          for (const other of discs)
            if (one !== other)
              assert.ok(
                Math.hypot(one.x - other.x, one.y - other.y) >= (one.side + other.side) / 2 + GAP - 1,
                `${where}: the arc's discs a gap apart`,
              );
        for (const box of top)
          for (const other of [...top, ...round])
            if (box !== other) {
              const grown = {
                x: box.x - GAP + 1,
                y: box.y - GAP + 1,
                width: box.width + 2 * GAP - 2,
                height: box.height + 2 * GAP - 2,
              };
              assert.ok(!meets(grown, other), `${where}: the top's buttons a gap apart`);
            }
        const home = stickHome(width, height);
        assert.ok(!meets(around(home, TOUCH.reach * 2), arc.box), `${where}: the stick's ring clear of the arc`);
      }
    assert.ok(arcScale(390, 844, true) > 1.1 && arcScale(844, 390, true) >= 1.2, 'Large grows where it has room');
  }));

test("the toasts, the feed, a notice's band and the use prompt keep out of the stick's zone and the arc", () => {
  const { face } = fakeRenderer();
  const said = ['Tithe Warden is enraged', 'Saved', 'The Quartermaster has work for you at the harbour'];
  for (const [width, height] of SIZES) {
    const arc = arcOf(width, height).box;
    const place = toastsOf(width, height, 180);
    const toasts = layToasts(
      face,
      said.map((text) => ({ text, since: 0 })),
      { width, height },
      1,
      true,
      place,
    );
    for (const { box } of toasts) {
      assert.ok(onView(box, width, height), `${width}x${height}: a toast on the view`);
      assert.ok(clearOfStick(box, width, height), `${width}x${height}: a toast clear of the stick`);
      assert.ok(!meets(box, arc), `${width}x${height}: a toast clear of the arc`);
    }
    const band = bandOf(width, height, 84);
    assert.ok(onView(band, width, height) && clearOfStick(band, width, height) && !meets(band, arc));
    const rail = railOf(width, height);
    const railBox = { x: width - rail.right - rail.width, y: rail.top, width: rail.width, height: 1 };
    assert.ok(band.x + band.width <= railBox.x || height >= width, 'sideways the band keeps left of the rail');
    const prompt = promptOf(width, height);
    const promptBox = {
      x: prompt.middle - prompt.most / 2,
      y: height - prompt.foot - 56,
      width: prompt.most,
      height: 56,
    };
    assert.ok(onView(promptBox, width, height) && clearOfStick(promptBox, width, height), 'the prompt clear');
    assert.ok(!meets(promptBox, arc), 'the prompt clear of the arc');
    const feed = feedOf(width, height);
    const feedFoot = { x: width - feed.right - 120, y: height - feed.foot - 30, width: 120, height: 30 };
    assert.ok(clearOfStick(feedFoot, width, height) && !meets(feedFoot, arc), 'the feed clear');
  }
});

test("a notice's band keeps clear of the use prompt, upright and sideways", () => {
  for (const [width, height] of SIZES) {
    const prompt = promptOf(width, height);
    const promptBox = {
      x: prompt.middle - prompt.most / 2,
      y: height - prompt.foot - 56,
      width: prompt.most,
      height: 56,
    };
    assert.ok(!meets(bandOf(width, height, 84), promptBox), `${width}x${height}: the band clear of the prompt`);
  }
});

test("a phone's toasts stand under a notch, even with no column over them, as when the player lies dead", () =>
  onPhone(() => {
    for (const [width, height, safe] of [
      [390, 844, { top: 47, right: 0, bottom: 34, left: 0 }],
      [844, 390, { top: 0, right: 47, bottom: 21, left: 47 }],
    ] as const) {
      Object.assign(PHONE, { width, height, upright: height >= width, safe, inward: 1 });
      const { face } = fakeRenderer();
      const place = toastsOf(width, height, 0);
      const [toast] = layToasts(
        face,
        [{ text: 'Tithe Warden is enraged', since: 0 }],
        { width, height },
        1,
        true,
        place,
      );
      assert.ok(
        toast && toast.box.y >= safe.top,
        `${width}x${height}: the toast at ${toast?.box.y}, under ${safe.top}`,
      );
    }
  }));
