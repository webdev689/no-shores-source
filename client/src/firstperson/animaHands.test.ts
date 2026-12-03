import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { type DyeTable, PaletteSnap, type Rgb } from '../forge/dyes.ts';
import { animaWanted, castSteps, hoverRecord, knuckleAt, knuckleOn } from './animaHands.ts';
import { FramePainter, type FrameSource, type Picture } from './fpFrames.ts';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from './fpMotion.ts';

const band: Rgb[] = Array.from({ length: 16 }, (_unused, step) => [step * 16, step * 16, step * 16]);
const dyes: DyeTable = { palette: band, clothing: {}, armour: { Steel: band, Iron: band } };
const asked: string[] = [];
const source: FrameSource = {
  frames: {},
  dyes,
  painter: new FramePainter(dyes, new PaletteSnap(dyes.palette)),
  strip: (path: string) => {
    asked.push(path);
    return Promise.resolve(null);
  },
};
const worn = { hands: null, feet: null };
const light = { element: 'shock', glow: 2 } as const;
const picture = (width: number, height: number): Picture =>
  ({ width, height, at: [10, 20], pixels: new Uint8Array(width * height * 4) }) as unknown as Picture;

test("the Sunwell's call holds both hands raised into the fire; any other cast plays the cast's own records", () => {
  const call = castSteps(true);
  assert.deepEqual(call.records, [0, 1, 2, 2, 2, 2, 2, 1, 0]);
  assert.ok(Math.abs(call.records.length * call.step - 0.5) < 0.01, "over the cast's half second");
  assert.deepEqual(castSteps(false).records, [0, 1, 2, 3, 4, 5, 0]);
  assert.deepEqual(castSteps(undefined), castSteps(false));
});

test("aloft, the right casting hand alone is aimed in Storm's light, loosing, gathering and gathered on the beat", () => {
  assert.deepEqual([0, 0.1, 0.3, 0.59, 0.6, 0.99].map(hoverRecord), [5, 5, 3, 3, 4, 4]);
  const wanted = animaWanted({ kind: 'hover', share: 0.3 }, source, worn, 0, light);
  assert.equal(wanted?.length, 1, 'one hand');
  const [hand] = wanted ?? [];
  assert.equal(hand?.key, 'cast|shock|2|3|null');
  const placed = hand?.place(picture(135, 200));
  assert.equal(placed?.flip, true, 'the right, mirrored at the right edge');
  assert.ok((placed?.x ?? 0) > DESIGN_WIDTH / 2);
  assert.equal(hand?.hand, 'right', 'the aimed hand says where it is, so the storm crackles there');
  assert.deepEqual(hand?.knuckle, [0.74, 0.62], "at the light gathered at its palm, measured on the forge's picture");
  assert.equal(animaWanted(null, source, worn, 0, light), null, 'none while no Anima holds the hands');
});

test('aloft, the aimed hand sits a little lower and further right than a cast, still in view', () => {
  // A hand drawn as tall as the view, as the forge's gathered hand nearly is: placed as a cast, it reaches the top.
  for (const share of [0.05, 0.3, 0.8]) {
    const [hand] = animaWanted({ kind: 'hover', share }, source, worn, 0, light) ?? [];
    const placed = hand?.place(picture(135, 200));
    assert.ok((placed?.y ?? 0) >= 20, `lowered: its top at ${placed?.y}`);
    assert.ok((placed?.y ?? DESIGN_HEIGHT) <= 30, `the hand kept in view: its top at ${placed?.y} of ${DESIGN_HEIGHT}`);
    // Sized as a cast is (135 wide is 144 of the view's 320), 8 further right.
    assert.equal(placed?.x, DESIGN_WIDTH - 144 + 8, 'further right than a cast');
  }
});

test('holding the lashes, both fists stand up glowing; a crack throws its own fist and lowers the other', () => {
  const rest = animaWanted({ kind: 'lashes', crack: null }, source, worn, 0, light) ?? [];
  assert.deepEqual(
    rest.map((fist) => fist.hand),
    ['right', 'left'],
  );
  assert.ok(rest.every((fist) => fist.key.includes('|0-0|') && fist.knuckle));
  const cracking = animaWanted({ kind: 'lashes', crack: { left: true, frame: 2 } }, source, worn, 0, light) ?? [];
  const [right, left] = cracking;
  assert.ok(left?.key.includes('|5-3|'), `the left thrown, cracked out as it lands: ${left?.key}`);
  assert.ok(right?.key.includes('|0-0|'), 'the right at rest');
  // Each fist's knuckles are read off its own picture, whatever set's gauntlets it is drawn in.
  assert.deepEqual([left?.knuckle, right?.knuckle], ['top', 'top']);
  const thrown = animaWanted({ kind: 'lashes', crack: { left: false, frame: 3 } }, source, worn, 0, light) ?? [];
  assert.equal(thrown[0]?.knuckle, 'left', 'thrown out to the side, its knuckles lead with its side');
  const lowered = right?.place(picture(60, 80));
  const still = rest[0]?.place(picture(60, 80));
  assert.ok((lowered?.y ?? 0) > (still?.y ?? 0), 'and lowered while the other cracks');
});

test('a lash leaves its fist at the knuckles, mirrored with the left fist', () => {
  const quad = { x: 100, y: 120, width: 60, height: 80, flip: false };
  assert.deepEqual(knuckleAt(quad, [0.25, 0.1]), [115, 128]);
  assert.deepEqual(knuckleAt({ ...quad, flip: true }, [0.25, 0.1]), [145, 128]);
});

test("a fist's knuckles are read off its own picture: the middle of its topmost opaque rows, or its side's", () => {
  // A 10 by 10 fist whose top is lit across columns 6 to 8 from row 2, and whose side from column 1 at rows 6 to 8.
  const pixels = new Uint8Array(400);
  const lit = (x: number, y: number) => (pixels[(y * 10 + x) * 4 + 3] = 255);
  for (let y = 2; y < 10; y++) for (let x = 6; x <= 8; x++) lit(x, y);
  for (let x = 1; x < 6; x++) for (let y = 6; y <= 8; y++) lit(x, y);
  const fist = { width: 10, height: 10, pixels, at: [0, 0] } as unknown as Picture;
  assert.deepEqual(knuckleOn(fist, 'top'), [0.7, 0.4]);
  const side = { ...fist } as Picture;
  assert.deepEqual(knuckleOn(side, 'left'), [0.3, 0.7]);
  assert.deepEqual(knuckleOn(fist, [0.74, 0.62]), [0.74, 0.62], 'a palm measured on its picture stands as it is');
});
