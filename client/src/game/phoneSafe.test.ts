import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keptOffPhone, THREAT } from '../combat/phoneThreats.ts';
import { PHONE } from '../player/phone.ts';
import { inStickZone, stickHome, stickZoneOf, TOUCH } from '../player/touch.ts';
import type { Laid } from '../ui/node.ts';
import { wordsOf } from '../ui/uiForTests.ts';
import type { Sea } from './sea.ts';
import { windowNode } from './prologue/creation.ts';
import { phoneOver } from './phoneShots.ts';
import { seaLayer, type SeaScreenGame } from './seaScreen.ts';
import { footControls, laid, onPhone } from './phoneRig.test.ts';

/** An iPhone's safe area held upright (its notch and its home bar) and sideways (the notch and the corners at both
 *  sides, the home bar at the foot). */
const PHONES = [
  { width: 390, height: 844, safe: { top: 47, right: 0, bottom: 34, left: 0 } },
  { width: 844, height: 390, safe: { top: 0, right: 47, bottom: 21, left: 47 } },
] as const;

/** What `laid` draws in the safe area's insets on a view `width` by `height`: words, a press, a picture or a painted
 *  box. A fill across the whole view (a window's scrim, the dark of death) may cover the screen, as the world does. */
function underInsets(laid: readonly Laid[], phone: (typeof PHONES)[number]): string[] {
  const { width, height, safe } = phone;
  return laid.flatMap((each) => {
    const { x, y, width: across, height: down } = each.box;
    const node = each.node;
    const shown = node.press || node.text || node.picture || node.role || node.fill || node.draw;
    const whole = across >= width - 1 && down >= height - 1;
    if (!shown || whole || across <= 0 || down <= 0) return [];
    const out =
      x < safe.left - 0.5 ||
      y < safe.top - 0.5 ||
      x + across > width - safe.right + 0.5 ||
      y + down > height - safe.bottom + 0.5;
    return out ? [`${node.id ?? wordsOf([each])[0] ?? '(unnamed)'} at ${x},${y} ${across}x${down}`] : [];
  });
}

test("a phone's controls and display stand inside the safe area, upright and sideways, either hand", () =>
  onPhone(() => {
    // At rest: a row sliding in or out stands where it comes from.
    const media = globalThis.matchMedia;
    globalThis.matchMedia = ((query: string) => ({ matches: query.includes('reduce') })) as typeof matchMedia;
    for (const phone of PHONES)
      for (const left of [false, true])
        for (const moment of [
          { fight: true, dead: false, use: true, left },
          { fight: false, dead: false, use: true, left },
          { fight: true, dead: false, use: false, left, large: true },
          { fight: true, dead: true, use: false, left },
        ]) {
          PHONE.safe = { ...phone.safe };
          try {
            const ui = laid((drawn) => phoneOver(drawn, moment), phone.width, phone.height);
            assert.deepEqual(
              underInsets(ui.laid, phone),
              [],
              `${phone.width}x${phone.height} ${JSON.stringify(moment)}`,
            );
          } finally {
            PHONE.safe = { top: 0, right: 0, bottom: 0, left: 0 };
          }
        }
    globalThis.matchMedia = media;
  }));

test("the stick's zone ends over the home bar, and its ring stands inside the safe area", () =>
  onPhone(() => {
    for (const phone of PHONES)
      for (const left of [false, true]) {
        PHONE.safe = { ...phone.safe };
        try {
          const { width, height, safe } = phone;
          const zone = stickZoneOf(width, height, left);
          const [x, y] = [zone.x + zone.width / 2, height - safe.bottom / 2];
          assert.ok(!inStickZone(x, y, width, height, left), `${width}x${height}: a swipe up from the foot is home's`);
          assert.ok(inStickZone(x, height - safe.bottom - 2, width, height, left), 'just over it is the stick');
          const home = stickHome(width, height, left);
          const ring = { x: home.x - TOUCH.reach, y: home.y - TOUCH.reach, right: home.x + TOUCH.reach };
          assert.ok(ring.x >= safe.left && ring.right <= width - safe.right, `${width}x${height}: the ring's sides`);
          assert.ok(home.y + TOUCH.reach <= height - safe.bottom, `${width}x${height}: the ring's foot`);
        } finally {
          PHONE.safe = { top: 0, right: 0, bottom: 0, left: 0 };
        }
      }
  }));

test("at sea with the map up a phone's buttons by the thumb stand inside the safe area, either hand", () =>
  onPhone(() => {
    const sea = {
      ...{ fight: null, boarding: { onDeck: false }, aboard: { managing: false }, view: { helmView: true } },
      travelling: null,
    };
    const layer = seaLayer({
      ...{ sea: () => sea as unknown as Sea, mode: () => 'sea', landings: { asking: null } },
    } as unknown as SeaScreenGame);
    for (const phone of PHONES)
      for (const left of [false, true]) {
        Object.assign(PHONE, { safe: { ...phone.safe }, left });
        try {
          const ui = laid(
            (each) => ({ width: 'grow', height: 'grow', children: [layer(each)] }),
            phone.width,
            phone.height,
          );
          assert.ok(ui.boxOf('phone:legend'), "the legend's press laid");
          assert.deepEqual(underInsets(ui.laid, phone), [], `${phone.width}x${phone.height}, left hand ${left}`);
        } finally {
          Object.assign(PHONE, { safe: { top: 0, right: 0, bottom: 0, left: 0 }, left: false });
        }
      }
  }));

test("the story's making of a character stands its window inside a phone's safe area, upright and sideways", () =>
  onPhone(() => {
    for (const phone of PHONES) {
      PHONE.safe = { ...phone.safe };
      try {
        const body = [{ text: { words: 'Choose a face' } }];
        const ui = laid(
          (each) => ({ width: 'grow', height: 'grow', children: [windowNode(each, 'Your character', body)] }),
          phone.width,
          phone.height,
        );
        assert.ok(ui.boxOf('creation'), 'laid');
        assert.deepEqual(underInsets(ui.laid, phone), [], `${phone.width}x${phone.height}`);
      } finally {
        PHONE.safe = { top: 0, right: 0, bottom: 0, left: 0 };
      }
    }
  }));

test("the safe area's insets, CSS pixels, stand as many of the interface's pixels as a CSS pixel takes", () =>
  onPhone(() => {
    for (const phone of PHONES) {
      const { width, height, safe } = phone;
      // Two of the interface's pixels a CSS pixel: the view and its insets twice the CSS pixels.
      Object.assign(PHONE, { width, height, upright: height >= width, safe: { ...safe }, inward: 2 });
      try {
        const { ui } = footControls(width * 2, height * 2, 2);
        const doubled = {
          ...{ width: width * 2, height: height * 2 },
          safe: { top: safe.top * 2, right: safe.right * 2, bottom: safe.bottom * 2, left: safe.left * 2 },
        };
        assert.deepEqual(underInsets(ui.laid, doubled as unknown as (typeof PHONES)[number]), [], `${width}x${height}`);
      } finally {
        Object.assign(PHONE, { safe: { top: 0, right: 0, bottom: 0, left: 0 }, inward: 1 });
      }
    }
  }));

test("a fight's marks at the view's edge (foes unseen, parry rings) keep inside the safe area, either hand", () =>
  onPhone(() => {
    for (const phone of PHONES)
      for (const left of [false, true]) {
        const { width, height, safe } = phone;
        Object.assign(PHONE, { width, height, upright: height >= width, safe: { ...safe }, left });
        try {
          // Every tenth of the way round the view's edge, where `edgeArrow` stands a mark `THREAT.inset` in.
          const inset = THREAT.inset;
          const round = Array.from({ length: 11 }, (_unused, step) => step / 10).flatMap((share) => [
            { x: inset + share * (width - 2 * inset), y: inset },
            { x: inset + share * (width - 2 * inset), y: height - inset },
            { x: inset, y: inset + share * (height - 2 * inset) },
            { x: width - inset, y: inset + share * (height - 2 * inset) },
          ]);
          const half = THREAT.threat / 2;
          const out = round.flatMap((spot) => {
            const kept = keptOffPhone(spot, width, height, THREAT.threat);
            const inside =
              kept.x - half >= safe.left &&
              kept.x + half <= width - safe.right &&
              kept.y - half >= safe.top &&
              kept.y + half <= height - safe.bottom;
            return inside ? [] : [`${spot.x},${spot.y} kept at ${kept.x},${kept.y}`];
          });
          assert.deepEqual(out, [], `${width}x${height}, left hand ${left}`);
        } finally {
          Object.assign(PHONE, { safe: { top: 0, right: 0, bottom: 0, left: 0 }, left: false });
        }
      }
  }));
