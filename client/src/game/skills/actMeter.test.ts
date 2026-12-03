import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { FILLS, TONES } from '../../plus/tones.ts';
import { type Box, colourOf } from '../../ui/quads.ts';
import type { UiRenderer } from '../../ui/uiRenderer.ts';
import type { Node } from '../../ui/node.ts';
import { ACT_METER_ID, actDrawing, actNode, actShape, ringDots } from './actMeter.ts';
import { FLASH_S, type ShownAct } from './skillAct.ts';

const BOX = { x: 0, y: 0, width: 220, height: 96 };

/** Draws `act`'s meter on a renderer that keeps each quad's box and colour. */
function drawn(act: ShownAct): [Box, number[]][] {
  const added: [Box, number[]][] = [];
  const ui = {
    quads: { add: (box: Box, colour: number[]) => added.push([box, [...colour]]) },
  } as unknown as UiRenderer;
  actDrawing(actShape(act))(ui, BOX, 1, BOX, 1);
  return added;
}

const wordsOf = (node: Node | null): string[] =>
  (node?.children ?? []).flatMap((child) => (child && typeof child.text?.words === 'string' ? [child.text.words] : []));
const chop = (ring: 'off' | 'work' | 'in', lit = 0): ShownAct => ({
  kind: 'chop',
  ring,
  pips: 5,
  lit,
  flash: null,
  hint: null,
});
const reap = (bruised: boolean): ShownAct => ({ kind: 'reap', bruised, pips: 4, lit: 2, flash: null, hint: null });
const sameColour = (colour: number[], css: string) =>
  colourOf(css).every((part, index) => Math.abs(part - (colour[index] ?? 0)) < 1e-6);
const quadsOf = (act: ShownAct, css: string) => drawn(act).filter(([, colour]) => sameColour(colour, css)).length;

test('a ring is drawn in dots from its top clockwise, or as far round as asked', () => {
  const ring = ringDots(20);
  assert.equal(ring.length, 32);
  assert.deepEqual(ring[0], [0, -20]);
  assert.deepEqual(ring[8], [20, 0]);
  assert.equal(ringDots(20, 0.5).length, 16);
  assert.equal(ringDots(20, 0).length, 0);
});

test('the ring is faint on the work and brass where a blow lands clean; none off the work or for a reap', () => {
  assert.equal(actShape(chop('off')).ring, null);
  assert.equal(actShape(reap(false)).ring, null);
  assert.deepEqual(actShape(chop('in')).ring, { colour: TONES.brassHi, dot: 3 });
  assert.equal(actShape(chop('work')).ring?.dot, 2);
  assert.ok(quadsOf(chop('in'), TONES.brassHi) >= 32 && quadsOf(chop('work'), TONES.brassHi) === 0);
});

test('the count stands as pips under the crosshair, those done lit, a bruised reap in blood', () => {
  const pips = actShape(chop('off', 2)).pips;
  assert.deepEqual(
    pips.map((pip) => pip.at),
    [
      [-20, 23],
      [-10, 23],
      [0, 23],
      [10, 23],
      [20, 23],
    ],
  );
  assert.deepEqual(
    pips.map((pip) => pip.colour),
    [TONES.brass, TONES.brass, TONES.groundTrack, TONES.groundTrack, TONES.groundTrack],
  );
  assert.equal(actShape(reap(true)).pips[0]?.colour, FILLS.red);
  assert.equal(actShape(reap(false)).pips[0]?.colour, TONES.brass);
  assert.equal(quadsOf(reap(true), FILLS.red), 2);
});

test('a flash rings out from the crosshair and fades as it goes, brass for a clean blow and pale for the rest', () => {
  const flash = (tone: 'clean' | 'plain' | 'miss', age: number) => actShape({ ...chop('off'), flash: { tone, age } });
  const fresh = flash('clean', 0).flash!;
  const late = flash('clean', FLASH_S / 2).flash!;
  assert.ok(late.radius > fresh.radius && late.fade < fresh.fade, 'growing and fading');
  assert.deepEqual([fresh.colour, fresh.fade], [TONES.brassHi, 1]);
  assert.equal(flash('plain', 0).flash?.colour, TONES.ink);
  assert.notEqual(flash('miss', 0).flash?.colour, TONES.ink);
  assert.equal(flash('clean', FLASH_S).flash?.fade, 0);
  assert.equal(actShape(chop('off')).flash, null);
});

test('the meter stands over the crosshair, its hint under it, and is gone with no act', () => {
  assert.equal(actNode(null), null);
  const node = actNode({ ...chop('work'), hint: 'Chop into the cut for a clean fell' });
  assert.equal(node?.id, ACT_METER_ID);
  assert.deepEqual(node?.float, { to: 'screen', at: [0.5, 0.5], anchor: [0.5, 0.5] });
  assert.equal(node?.through, true, 'clicks go through it');
  assert.deepEqual(wordsOf(node), ['Chop into the cut for a clean fell']);
  assert.deepEqual(wordsOf(actNode(reap(true))), [], 'no hint, no line');
});
