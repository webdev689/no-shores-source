import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Node } from './node.ts';
import { fakeInterface } from './uiForTests.ts';

const GREY = 128 / 255;

/** The world dimmed behind a grey window 200 by 100 at 100, 100 holding a press, as a screen lays them; or nothing. */
const screen = (open: boolean): Node => ({
  children: !open
    ? []
    : [
        { id: 'scrim', width: 400, height: 300, solid: true, fill: 'rgba(0,0,0,0.5)', float: { to: 'screen', z: 1 } },
        {
          id: 'window',
          modal: true,
          fill: '#808080',
          width: 200,
          height: 100,
          float: { to: 'screen', x: 100, y: 100, z: 2 },
          children: [{ id: 'press', press: true, width: 'grow', height: 'grow' }],
        },
      ],
});

/** Each quad drawn last frame: its colour, and the top and bottom of its clip. */
function quadsOf(ui: ReturnType<typeof fakeInterface>['ui']) {
  const floats = ui.renderer.quads.data;
  return Array.from({ length: ui.renderer.quads.count }, (_unused, quad) => {
    const start = quad * 20;
    return {
      red: floats[start + 8] ?? 0,
      alpha: floats[start + 11] ?? 0,
      top: floats[start + 13],
      bottom: floats[start + 15],
    };
  });
}

const near = (actual: number | undefined, expected: number, what: string) =>
  assert.ok(Math.abs((actual ?? Number.NaN) - expected) < 1e-3, `${what}: ${actual} for ${expected}`);

test('a window unfolds from a seam across its middle over 0.24 s in eight steps, lit bright, its dimming fading in', () => {
  const { ui, step } = fakeInterface(400, 300);
  step(screen(true), [], 0);
  assert.equal(quadsOf(ui).length, 0, 'at first nothing: the seam shut, the dimming not begun');
  step(screen(true), [], 0.12);
  const [scrim, shown] = quadsOf(ui);
  assert.ok(scrim && shown, 'halfway, the dimming and the window');
  assert.ok(scrim.alpha > 0 && scrim.alpha < 0.5, 'the dimming partway in');
  // Half open: from the middle (150) a band 74 tall, 24 past the window's height at its whole.
  near(shown.top, 113, 'the band top');
  near(shown.bottom, 187, 'the band bottom');
  assert.ok(shown.red > GREY * 1.1, 'lit brighter than its paint');
  step(screen(true), [], 0.2);
  const [dimmed, whole] = quadsOf(ui);
  near(dimmed?.alpha, 0.5, 'the dimming whole');
  near(whole?.red, GREY, 'drawn as painted');
  near(whole?.top, 0, 'no longer cut to a band, but to the view');
});

test('once a window goes, its afterimage folds away over 0.18 s, drawn but never laid, so nothing in it is pressed', () => {
  const { ui, step } = fakeInterface(400, 300);
  step(screen(true), [], 0);
  step(screen(true), [], 1);
  step(screen(false));
  assert.equal(quadsOf(ui).length, 2, 'the frame it goes, it is drawn whole');
  assert.equal(ui.boxOf('press'), null, 'but not laid');
  step(screen(false), [], 0.08);
  const [, folding] = quadsOf(ui);
  assert.ok(folding && (folding.top ?? 0) > 100 && (folding.bottom ?? 0) < 200, 'folding toward its seam');
  assert.ok(folding.red > GREY, 'lit as it folds');
  step(screen(false), [], 0.1);
  assert.equal(quadsOf(ui).length, 0, 'gone after 0.18 s');
});

test('with motion reduced a window is never cut to a band: it fades in over 0.12 s and out over 0.1 s', (context) => {
  const matchMedia = globalThis.matchMedia;
  context.after(() => {
    globalThis.matchMedia = matchMedia;
  });
  globalThis.matchMedia = (() => ({ matches: true })) as unknown as typeof globalThis.matchMedia;
  const { ui, step } = fakeInterface(400, 300);
  step(screen(true), [], 0);
  step(screen(true), [], 0.06);
  const [, coming] = quadsOf(ui);
  assert.ok(coming, 'the window');
  near(coming.top, 0, 'whole');
  near(coming.red, GREY, 'never lit');
  assert.ok(coming.alpha > 0 && coming.alpha < 1, 'fading in');
  step(screen(true), [], 0.06);
  near(quadsOf(ui)[1]?.alpha, 1, 'in after 0.12 s');
  step(screen(false), [], 1);
  step(screen(false), [], 0.05);
  const [, fading] = quadsOf(ui);
  assert.ok(fading && fading.alpha > 0 && fading.alpha < 1 && fading.top === 0, 'fading out whole');
  step(screen(false), [], 0.05);
  assert.equal(quadsOf(ui).length, 0, 'gone after 0.1 s');
});

test('a window gone for a frame and back, as the menu is between two tabs, stands as far open as it was', () => {
  const { ui, step } = fakeInterface(400, 300);
  step(screen(true), [], 0);
  step(screen(true), [], 1);
  step(screen(false));
  step(screen(true));
  const [dimmed, shown] = quadsOf(ui);
  near(dimmed?.alpha, 0.5, 'the dimming whole');
  near(shown?.red, GREY, 'not lit again');
  near(shown?.top, 0, 'not cut to a band again');
  // Gone for a frame while half open, it opens on from there rather than from its seam.
  step(screen(false), [], 1);
  step(screen(true));
  step(screen(true), [], 0.12);
  step(screen(false));
  step(screen(true));
  assert.ok((quadsOf(ui)[1]?.top ?? 0) < 113, 'past half open');
});

test('a window shut as it unfolds folds from as far as it had come, never first standing whole', () => {
  const { ui, step } = fakeInterface(400, 300);
  step(screen(true), [], 0);
  step(screen(true), [], 0.12);
  const [scrim, half] = quadsOf(ui);
  step(screen(false));
  const [scrimGoing, going] = quadsOf(ui);
  near(going?.top, half?.top ?? 0, 'the band top as it was');
  near(going?.bottom, half?.bottom ?? 0, 'the band bottom as it was');
  near(going?.alpha, half?.alpha ?? 0, 'as faded as it was');
  near(scrimGoing?.alpha, scrim?.alpha ?? 0, 'its dimming as it was');
});

test("the dimming that holds its window, as a player's menu's does, fades in with it", () => {
  const { ui, step } = fakeInterface(400, 300);
  const held: Node = {
    children: [
      {
        width: 400,
        height: 300,
        solid: true,
        fill: 'rgba(0,0,0,0.5)',
        float: { to: 'screen' },
        children: [{ id: 'panel', modal: true, fill: '#808080', width: 200, height: 100 }],
      },
    ],
  };
  step(held, [], 0);
  step(held, [], 0.06);
  const [dimming] = quadsOf(ui);
  assert.ok(dimming && dimming.alpha > 0 && dimming.alpha < 0.5, 'partway in');
});

test('a screen filling the view that says it does not unfold is drawn whole from its first frame', () => {
  const { ui, step } = fakeInterface(400, 300);
  const full: Node = {
    children: [
      { id: 'full', modal: true, unfolds: false, fill: '#808080', width: 400, height: 300, float: { to: 'screen' } },
    ],
  };
  step(full, [], 0);
  const [whole] = quadsOf(ui);
  near(whole?.red, GREY, 'never lit');
  near(whole?.alpha, 1, 'never faded');
  near(whole?.top, 0, 'never cut to a band');
});
