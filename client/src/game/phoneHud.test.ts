import assert from 'node:assert/strict';
import { test } from 'node:test';
import { vitalsDepth } from '../combat/hudLayout.ts';
import { onPhone } from '../player/fingersForTests.ts';
import { clearOfStick } from '../player/phoneLayout.ts';
import { phoneOver } from './phoneShots.ts';
import { PHONE } from '../player/phone.ts';
import { footControls, laid } from './phoneRig.test.ts';

const meets = (one: { x: number; y: number; width: number; height: number }, other: typeof one) =>
  one.x < other.x + other.width &&
  other.x < one.x + one.width &&
  one.y < other.y + other.height &&
  other.y < one.y + one.height;

test("held sideways the place's name and the column at the left stand under the vitals' buffs, off the stick", () =>
  onPhone(() => {
    const [width, height] = [844, 390];
    for (const left of [false, true]) {
      const ui = laid((drawn) => phoneOver(drawn, { fight: true, dead: false, use: false, left }), width, height);
      for (const id of ['hud:place', 'hud:rail', 'hud:rail-place']) {
        const box = ui.boxOf(id);
        if (!box) continue;
        const where = `${left ? 'left-handed' : 'right-handed'} ${id} at ${box.x}, ${box.y}`;
        assert.ok(box.x >= width / 2 || box.y >= vitalsDepth(false), `${where}: under the buffs' row`);
        assert.ok(clearOfStick(box, width, height), `${where}: off the stick`);
      }
    }
  }));

test("the top's buttons stand clear of the compass and the vitals, sideways on a small phone and at any interface size", () =>
  onPhone(() => {
    for (const [width, height, ratio] of [
      [640, 390, 1],
      [667, 375, 1],
      [844, 390, 1],
      [390, 844, 1],
      [1170, 2532, 3],
      [2532, 1170, 3],
    ] as const) {
      Object.assign(PHONE, { width: width / ratio, height: height / ratio, upright: height >= width });
      const { ui } = footControls(width, height, ratio);
      const tops = ['menu', 'map', 'chat', 'horse', 'leave'].map((id) => ui.boxOf(`phone:${id}`));
      assert.equal(tops.filter(Boolean).length, 5, 'all five stand');
      for (const piece of ['fight-compass', 'fight-vitals']) {
        const box = ui.boxOf(piece);
        assert.ok(box, `${width}x${height}: ${piece} stands`);
        for (const top of tops)
          assert.ok(!top || !meets(top, box), `${width}x${height} at ${ratio}: a top button on the ${piece}`);
      }
    }
  }));
