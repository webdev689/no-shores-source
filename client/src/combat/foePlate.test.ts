import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Action, FighterView } from '../rules/fighters.ts';
import { FoePlate, type MarkedFoe, graceTrackOf, plateTier, THIRDS, wardOf } from './foePlate.ts';
import { ELEMENTS } from '../player/gear.ts';
import { FILLS } from '../plus/tones.ts';
import { pieceAt } from '../plus/barLoss.ts';
import { faded } from './barDraw.ts';
import { coloursDrawn, fakeRenderer, laidOf, wordsIn, written } from './nodes.test.ts';
import { drawLaid } from '../ui/drawLaid.ts';
import { QUAD_FLOATS } from '../ui/quads.ts';

const view: FighterView = {
  x: 0,
  y: 0,
  z: 0,
  facing: 0,
  mode: 'ground',
  crouched: false,
  aim: 0,
  side: 'foes',
  arms: 0,
  health: 100,
  healthMax: 100,
  grace: 100,
  graceMax: 100,
  target: null,
  action: { kind: 'idle' },
};
const windUp = (iron: boolean, feint = false): Action => ({
  kind: 'telegraph',
  shape: 'sweep',
  elapsed: 4,
  windup: 40,
  origin: [0, 0, 0],
  bearing: 0,
  ahead: 2,
  iron,
  feintAt: feint ? 20 : null,
});
const rat = (id: number, changes: Partial<FighterView> = {}): MarkedFoe => ({
  id,
  name: 'Runner',
  view: { ...view, ...changes },
  rank: 2,
  faction: 'The Grey Tithe',
  phase: 1,
  alert: 2,
  factionNumber: 1,
  level: 7,
});

test('the Grace track: nothing to say while whole, draining as blows land, iron red, Felled, open after a miss', () => {
  assert.deepEqual(graceTrackOf(view), { state: 'empty', fill: 1, word: '' });
  assert.deepEqual(graceTrackOf({ ...view, action: windUp(false) }), { state: 'worn', fill: 1, word: '' });
  assert.deepEqual(graceTrackOf({ ...view, grace: 40 }), { state: 'worn', fill: 0.4, word: '' }, 'Grace worn');
  assert.equal(graceTrackOf({ ...view, grace: 140 }).fill, 1, 'never past whole');
  assert.deepEqual(graceTrackOf({ ...view, grace: 60, action: windUp(true) }), {
    state: 'iron',
    fill: 0.6,
    word: 'Iron',
  });
  const felled = { kind: 'staggered', left: 30, cause: 'felled' } as const;
  assert.deepEqual(graceTrackOf({ ...view, grace: 0, action: felled }), {
    state: 'staggered',
    fill: 0,
    word: 'Felled',
  });
  const parried = { kind: 'staggered', left: 30, cause: 'parried' } as const;
  assert.deepEqual(graceTrackOf({ ...view, action: parried }), { state: 'staggered', fill: 1, word: 'Staggered' });
  const charged = { kind: 'staggered', left: 30, cause: 'charged' } as const;
  assert.deepEqual(graceTrackOf({ ...view, action: charged }), { state: 'staggered', fill: 1, word: 'Charged' });
  assert.deepEqual(graceTrackOf({ ...view, action: { kind: 'overreach', left: 30 } }), {
    state: 'open',
    fill: 1,
    word: 'Open',
  });
  assert.deepEqual(
    graceTrackOf({ ...view, grace: 50, action: windUp(false, true) }),
    { state: 'worn', fill: 0.5, word: '' },
    'a feint tells no more on the track than on the ground',
  );
  assert.deepEqual(graceTrackOf({ ...view, grace: 0, graceMax: 0 }), { state: 'empty', fill: 1, word: '' }, 'no Grace');
});

/** How many pieces a plate's health has falling. */
const falling = (plate: FoePlate) => plate.health.pieces.filter((piece) => pieceAt(piece.age, 'left')).length;
/** The plate laid as it stands over a figure, and the colours it draws. */
const overhead = (plate: FoePlate) => plate.node({ kind: 'overhead', width: 0 });
const drawn = (plate: FoePlate, kind: 'overhead' | 'target' = 'overhead') => {
  const made = plate.node({ kind, width: 340 });
  return made ? coloursDrawn(made) : new Set<string>();
};

/** How wide the flash's ring stands round the target plate's Grace track (its quads in the flash's cream). */
function flashRingWide(plate: FoePlate): number {
  const renderer = fakeRenderer();
  const made = plate.node({ kind: 'target', width: 340 });
  assert.ok(made);
  const state = { clock: 0, field: () => null, focused: () => false, state: () => 'rest' as const };
  drawLaid(renderer, laidOf(made), 1, { ...state, fieldScroll: new Map() });
  const data = renderer.quads.data;
  let [left, right] = [Infinity, -Infinity];
  for (let index = 0; index < renderer.quads.count; index++) {
    const quad = data.subarray(index * QUAD_FLOATS, (index + 1) * QUAD_FLOATS);
    const [x = 0, , width = 0, , , , , , red = 0, green = 0, blue = 0] = quad;
    if (Math.round(red * 255) !== 255 || Math.round(green * 255) !== 248 || Math.round(blue * 255) !== 220) continue;
    [left, right] = [Math.min(left, x), Math.max(right, x + width)];
  }
  return right - left;
}

test('the track breaks and flashes as its foe is Felled, never as the plate turns onto one already Felled', () => {
  const plate = new FoePlate({ grace: true, remembers: 'whole' });
  const felled = { grace: 0, action: { kind: 'staggered', left: 30, cause: 'felled' } } as const;
  plate.show(rat(1, { grace: 20, action: windUp(false) }), 0);
  assert.deepEqual(plate.graceShown, { state: 'worn', breaking: false });
  plate.show(rat(1, felled), 1 / 60);
  assert.deepEqual(plate.graceShown, { state: 'staggered', breaking: true }, 'this foe was Felled');
  const pieces = plate.graceMeter?.pieces.filter((piece) => pieceAt(piece.age, 'left')) ?? [];
  assert.equal(pieces.length, 2, 'its Grace breaks into pieces that fall');
  assert.ok(flashRingWide(plate) > 300, 'its flash rings the whole track, not the empty fill at its left end');
  plate.show(rat(2, felled), 1 / 60);
  assert.deepEqual(plate.graceShown, { state: 'staggered', breaking: false }, 'turned onto one already Felled');
  plate.show(rat(2), 1 / 60);
  assert.deepEqual(plate.graceShown, { state: 'empty', breaking: false }, 'whole again as the stagger ends: not drawn');
  // Shown, then off the plate for a frame while another fells it, then turned back to: no break it did not see.
  const present = new Set([1, 2]);
  plate.keep(present);
  plate.show(rat(1, { grace: 20 }), 1 / 60);
  plate.keep(present);
  plate.keep(present);
  plate.show(rat(1, felled), 1 / 60);
  assert.deepEqual(plate.graceShown, { state: 'staggered', breaking: false }, 'turned back to one Felled unseen');
});

test('the plate remembers each foe’s health: one turned back to loses from where its bar stood, a new one as whole', () => {
  const plate = new FoePlate({ remembers: 'whole' });
  const lost = () => Math.round(plate.health.shown.at * 100);
  plate.show(rat(1, { health: 70 }), 0);
  assert.equal(lost(), 100, 'first shown after its first blow: taken as whole, so the blow reads');
  assert.equal(falling(plate), 1, 'and breaks off a piece');
  for (let frame = 0; frame < 120; frame++) plate.show(rat(1, { health: 70 }), 1 / 60);
  plate.show(rat(2, { health: 85 }), 1 / 60);
  for (let frame = 0; frame < 120; frame++) plate.show(rat(2, { health: 85 }), 1 / 60);
  plate.show(rat(1, { health: 40 }), 1 / 60);
  assert.equal(lost(), 70, 'the first again: its loss starts where its own bar stood, not the other’s');
  plate.keep(new Set([2]));
  for (let frame = 0; frame < 120; frame++) plate.show(rat(2, { health: 85 }), 1 / 60);
  plate.show(rat(1, { health: 40 }), 1 / 60);
  assert.equal(lost(), 100, 'gone and come again, a foe is forgotten: its number may be another’s');
});

test('the Grace track remembers each foe as the health does: a foe first shown reads its first blow from whole', () => {
  const plate = new FoePlate({ grace: true, remembers: 'whole' });
  const lost = () => Math.round((plate.graceMeter?.shown.at ?? 0) * 100);
  plate.show(rat(1, { grace: 70 }), 0);
  assert.equal(lost(), 100, 'first shown after its first blow: taken as whole, so the blow reads');
  for (let frame = 0; frame < 120; frame++) plate.show(rat(1, { grace: 70 }), 1 / 60);
  plate.show(rat(2, { grace: 85 }), 1 / 60);
  for (let frame = 0; frame < 120; frame++) plate.show(rat(2, { grace: 85 }), 1 / 60);
  plate.show(rat(1, { grace: 40 }), 1 / 60);
  assert.equal(lost(), 70, 'the first again: its loss starts where its own track stood');
  plate.keep(new Set([2]));
  plate.show(rat(2, { grace: 85 }), 1 / 60);
  plate.show(rat(1, { grace: 40 }), 1 / 60);
  assert.equal(lost(), 100, 'gone and come again, a foe is forgotten');
});

test('a plate over a figure neither remembers nor breaks off pieces: it reads its foe as it first finds it', () => {
  const plate = new FoePlate();
  plate.show(rat(1, { health: 70 }), 0);
  assert.equal(plate.health.shown.at, 0.7);
  assert.equal(plate.health.pieces.length, 0);
});

test('the boss bar, which comes before any blow, takes a Boss it first shows as found, never as a phantom loss', () => {
  const plate = new FoePlate({ remembers: 'found' });
  plate.show(rat(9, { health: 54 }), 0);
  assert.equal(plate.health.shown.at, 0.54);
  assert.equal(falling(plate), 0);
  plate.show(rat(9, { health: 40 }), 1 / 60);
  assert.equal(falling(plate), 1, 'a blow seen still breaks off');
});

test('a shield’s ward stands over its foe’s health from the bar’s left end, its share of the whole health, in its element; gone once broken', () => {
  const plate = new FoePlate({ grace: true, remembers: 'whole' });
  const shielded = (left: number) => ({ ...rat(1), shield: { element: 2, left, most: 50 } });
  const ward = written(faded(ELEMENTS[2]?.colour ?? '', 0.9));
  plate.show(shielded(50), 1 / 60);
  assert.ok(drawn(plate, 'target').has(ward), 'drawn in Volt');
  assert.deepEqual(wardOf(shielded(50)), { share: 0.5, element: 2 });
  assert.deepEqual(wardOf(shielded(20)), { share: 0.2, element: 2 }, 'as it wears');
  // A blow the shield holds whole takes no Grace in the room, and the track under the ward says nothing.
  assert.equal(graceTrackOf(shielded(20).view).state, 'empty');
  plate.show(shielded(0), 1 / 60);
  assert.equal(drawn(plate, 'target').has(ward), false, 'broken');
  plate.show(rat(2), 1 / 60);
  assert.equal(drawn(plate, 'target').has(ward), false, 'a foe with none');
});

test('the plate’s square shows its foe’s level, not its faction’s emblem; a foe of no level leaves it empty', () => {
  const plate = new FoePlate();
  plate.show(rat(1), 0);
  assert.equal(wordsIn(overhead(plate))[0], '7');
  plate.show({ ...rat(2), level: 12 }, 1 / 60);
  assert.equal(wordsIn(overhead(plate))[0], '12', 'turned onto another foe');
  plate.show({ ...rat(3), level: 0 }, 1 / 60);
  assert.equal(wordsIn(overhead(plate))[0], 'Runner', 'its square empty');
});

test('an ally on the players’ side shows a green health bar; a foe its rank’s band', () => {
  const plate = new FoePlate();
  plate.show({ ...rat(1), rank: 1 }, 0);
  assert.ok(drawn(plate).has(written(FILLS.red)));
  plate.show({ ...rat(2, { side: 'players' }), rank: 1 }, 1 / 60);
  assert.ok(drawn(plate).has(written(FILLS.green)));
  assert.equal(drawn(plate).has(written(FILLS.red)), false);
});

test('a plate’s tier goes with its foe’s rank, and only an Elite’s and up over a figure is marked in thirds', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(plateTier), ['minor', 'major', 'elite', 'elite', 'elite']);
  const third = written(faded('#e2dccd', 0.6));
  const plate = new FoePlate();
  plate.show({ ...rat(1), rank: 1 }, 0);
  assert.equal(overhead(plate)?.width, 140, 'a Minor’s width');
  assert.equal(drawn(plate).has(third), false);
  plate.show({ ...rat(2), rank: 3 }, 1 / 60);
  assert.equal(overhead(plate)?.width, 176, 'turned onto an Elite');
  assert.ok(drawn(plate).has(third));
  assert.equal(drawn(plate, 'target').has(third), false, 'never on the target’s plate');
  assert.deepEqual(THIRDS, [1 / 3, 2 / 3]);
});

test('a shield’s ward fades with its plate, as a plate leaving the cone does', () => {
  const plate = new FoePlate();
  plate.show({ ...rat(1), shield: { element: 2, left: 50, most: 50 } }, 0);
  const made = plate.node({ kind: 'overhead', width: 0 });
  assert.ok(made);
  const colours = coloursDrawn({ width: 'grow', height: 'grow', children: [{ ...made, opacity: 0.5 }] });
  assert.ok(colours.has(written(faded(ELEMENTS[2]?.colour ?? '', 0.45))), 'at 0.9 of the plate’s half');
});
