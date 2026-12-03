import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { TONES } from '../../plus/tones.ts';
import { type Box, colourOf } from '../../ui/quads.ts';
import type { UiRenderer } from '../../ui/uiRenderer.ts';
import type { Node } from '../../ui/node.ts';
import { ACT_METER_ID, actDrawing, actNode, actShape, onView, ringDots } from './actMeter.ts';
import type { ShownAct } from './skillAct.ts';

const LENS = { fov: (50 * Math.PI) / 180, height: 720 };
const BOX = { x: 0, y: 0, width: 220, height: 224 };

/** Draws `act`'s meter on a renderer that keeps each quad's box and colour. */
function drawn(act: ShownAct): [Box, number[]][] {
  const added: [Box, number[]][] = [];
  const ui = {
    quads: { add: (box: Box, colour: number[]) => added.push([box, [...colour]]) },
  } as unknown as UiRenderer;
  actDrawing(actShape(act, LENS))(ui, BOX, 1, BOX, 1);
  return added;
}

const wordsOf = (node: Node | null): string[] =>
  (node?.children ?? []).flatMap((child) => (child && typeof child.text?.words === 'string' ? [child.text.words] : []));
const chop = (inBand: boolean): ShownAct => ({ kind: 'chop', ring: 2, band: 0.12, inBand, progress: 0.4, cue: null });
const sameColour = (colour: number[], css: string) =>
  colourOf(css).every((part, index) => Math.abs(part - (colour[index] ?? 0)) < 1e-6);

test("a bearing off the crosshair stands where the lens puts it: 5 degrees right about 68 pixels at 50 degrees' field", () => {
  assert.deepEqual(onView(0, 0, LENS), [0, 0]);
  const [right, up] = onView(5, 2.5, LENS);
  assert.equal(right, Math.round(Math.tan((5 * Math.PI) / 180) * (360 / Math.tan((25 * Math.PI) / 180))));
  assert.ok(right > 60 && right < 75 && up < 0, 'right of the crosshair, and above it');
});

test('the ring is drawn whole in dots from its top clockwise, or as far round as a hold has come', () => {
  const ring = ringDots(20);
  assert.equal(ring.length, 32);
  assert.deepEqual(ring[0], [0, -20]);
  assert.deepEqual(ring[8], [20, 0]);
  assert.equal(ringDots(20, 0.5).length, 16);
  assert.equal(ringDots(20, 0).length, 0);
});

test("each act's meter draws on the HUD without throwing; the chop's ring lights while it stands in the band", () => {
  const lit = (act: ShownAct) => drawn(act).filter(([, colour]) => sameColour(colour, TONES.brassHi)).length;
  assert.ok(lit(chop(true)) > lit(chop(false)), 'the ring in brass while a chop would cut clean');
  const points = [0, 1, 2, 3, 4].map((step) => ({ yaw: step - 2, pitch: 0 }));
  const glint: ShownAct = { kind: 'glint', points, glint: 2, progress: 0.2, cue: 'Clean' };
  const shape = actShape(glint, LENS);
  assert.deepEqual(shape.kind === 'glint' && shape.glint, [0, 0], 'aimed at the glint, it stands on the crosshair');
  assert.ok(drawn(glint).length > 0);
  const reap = (bruised: boolean): ShownAct => ({
    kind: 'reap',
    bruised,
    progress: 0.5,
    cue: bruised ? 'Bruised' : null,
  });
  assert.ok(drawn(reap(false)).some(([, colour]) => sameColour(colour, TONES.brassHi)));
  assert.ok(!drawn(reap(true)).some(([, colour]) => sameColour(colour, TONES.brassHi)), 'a bruised reap fills red');
});

test('the meter stands over the crosshair, its verb and its cue under it, and is gone with no act', () => {
  assert.equal(actNode(null, LENS), null);
  const node = actNode({ ...chop(false), cue: 'Clean' }, LENS);
  assert.equal(node?.id, ACT_METER_ID);
  assert.deepEqual(node?.float, { to: 'screen', at: [0.5, 0.5], anchor: [0.5, 0.5] });
  assert.deepEqual(wordsOf(node), ['Chop', 'Clean']);
  assert.deepEqual(wordsOf(actNode({ kind: 'reap', bruised: true, progress: 1, cue: 'Bruised' }, LENS)), [
    'Reap',
    'Bruised',
  ]);
  const glint = actNode({ kind: 'glint', points: [], glint: -1, progress: 1, cue: null }, LENS);
  assert.deepEqual(wordsOf(glint), ['Strike']);
});
