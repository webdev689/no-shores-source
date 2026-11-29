import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Space, footprintOf, placedRefusal } from './decorLaw.ts';
import { DecorDraft } from './decorDraft.ts';
import { HUNG_AT_M, type Holding, liftedBy, mintId, nudgeStep, sizedBy, standAt, turnedBy } from './decorPlace.ts';

const room: Space = { floor: [0, 0, 8, 6], height: 5.2, cap: 72, clear: [] };
const held: Holding = { turn: 0, size: 1, lift: 0, nudge: [0, 0], grid: true };

test('the grid snaps a piece to a quarter metre out in the room, and off, it stands to the centimetre', () => {
  const placed = standAt(room, 'chair', [3.13, 2.88], held);
  assert.deepEqual([placed.x, placed.y], [3.25, 3]);
  const free = standAt(room, 'chair', [3.13, 2.88], { ...held, grid: false });
  assert.deepEqual([free.x, free.y], [3.13, 2.88]);
});

test('near a wall a piece stands with its side on it, the grid snapping it along the wall and never into it', () => {
  const placed = standAt(room, 'wardrobe', [3.1, 0.2], held);
  const [, north] = footprintOf({ ...placed });
  assert.ok(Math.abs(north) < 0.006, 'its side lies on the north wall');
  assert.equal(placed.x, 3, 'along the wall, on the grid');
  assert.equal(placedRefusal(room, { ...placed, id: 'aaaaaaaa' }), null, 'and the law takes it');
  const corner = standAt(room, 'crate', [7.9, 5.9], held);
  const [, , east, south] = footprintOf(corner);
  assert.ok(Math.abs(east - 8) < 0.006 && Math.abs(south - 6) < 0.006, 'into a corner, flush with both walls');
});

test('a piece that hangs goes onto the nearest wall, facing out of it, at the height it is lifted to', () => {
  const sconce = standAt(room, 'sconce', [0.4, 3.1], { ...held, lift: HUNG_AT_M });
  assert.deepEqual([sconce.x, sconce.y, sconce.turn, sconce.z], [0, 3, 270, 1.6], 'on the west wall');
  const [west] = footprintOf(sconce);
  assert.ok(Math.abs(west) < 1e-9, 'its back on the wall, reaching into the room');
  const banner = standAt(room, 'banner-overlook', [4.1, 5.8], { ...held, lift: 0.5 });
  assert.deepEqual([banner.y, banner.turn], [6, 180], 'on the south wall');
  assert.equal(placedRefusal(room, { ...banner, id: 'aaaaaaaa' }), null);
});

test('a turn wraps, a size steps by a tenth within half to twice, and a lift keeps to its bounds', () => {
  assert.equal(turnedBy(350, 15), 5);
  assert.equal(turnedBy(0, -1), 359);
  assert.equal(sizedBy(1, true), 1.1);
  assert.equal(sizedBy(1, false), 0.91);
  assert.equal(sizedBy(1.95, true), 2);
  assert.equal(sizedBy(0.52, false), 0.5);
  assert.equal(liftedBy(2.98, 0.05), 3);
  assert.equal(liftedBy(-0.99, -0.05), -1);
  assert.equal(liftedBy(0.1, 0.01), 0.11);
});

test("a nudge steps along the floor's axis nearest the way the player looks", () => {
  assert.deepEqual(nudgeStep(0, 'forward', 0.05), [0, -0.05], 'facing north, forward is north');
  assert.deepEqual(nudgeStep(0, 'right', 0.05), [0.05, 0]);
  assert.deepEqual(nudgeStep(Math.PI / 2, 'forward', 0.01), [0.01, 0], 'facing east');
  assert.deepEqual(nudgeStep(Math.PI / 2 + 0.3, 'left', 0.05), [0, -0.05]);
  const nudged = standAt(room, 'chair', [3, 3], { ...held, nudge: [0.05, -0.05], grid: false });
  assert.deepEqual([nudged.x, nudged.y], [3.05, 2.95]);
});

test('an id is eight letters or digits', () => {
  let seed = 0;
  assert.match(
    mintId(() => (seed = (seed + 0.37) % 1)),
    /^[a-z0-9]{8}$/,
  );
});

test('the draft: several edits of a piece are its last state, one put and taken down is none, Discard undoes', () => {
  const draft = new DecorDraft([{ id: 'keptkept', piece: 'chair', x: 1, y: 1, z: 0, turn: 0, size: 1, paid: 28 }]);
  assert.deepEqual(draft.changes(), []);
  draft.put({ id: 'newpiece', piece: 'crate', x: 2, y: 2, z: 0, turn: 0, size: 1 });
  draft.put({ id: 'newpiece', piece: 'crate', x: 3, y: 2, z: 0, turn: 90, size: 1 });
  draft.put({ id: 'passing1', piece: 'bed', x: 4, y: 3, z: 0, turn: 0, size: 1 });
  draft.drop('passing1');
  draft.drop('keptkept');
  assert.deepEqual(draft.changes(), [
    { put: { id: 'newpiece', piece: 'crate', x: 3, y: 2, z: 0, turn: 90, size: 1 } },
    { drop: 'keptkept' },
  ]);
  const settled = draft.settled(room);
  assert.ok(settled && !('refusal' in settled));
  assert.deepEqual([settled.pay, settled.back], [28, 14], "the crate's 28 paid, half the chair's back");
  draft.discard();
  assert.deepEqual(draft.changes(), [], 'Discard puts it back as the space stands');
  assert.deepEqual(
    draft.pieces.map((placed) => placed.id),
    ['keptkept'],
  );
});

test('a copy is bought whatever its piece was, and stands where it does until moved', () => {
  const draft = new DecorDraft([
    { id: 'ownedone', piece: 'bed', x: 2, y: 3, z: 0, turn: 0, size: 1, paid: 0, owned: true },
  ]);
  const copy = draft.duplicate('ownedone', 'copycopy');
  assert.deepEqual([copy?.x, copy?.owned, copy?.paid], [2, undefined, 68]);
  const settled = draft.settled(room);
  assert.ok(settled && !('refusal' in settled));
  assert.deepEqual([settled.pay, settled.takes], [68, {}]);
});

test('a piece that hangs aimed at a corner stands clear of the side wall by half its width, where the law takes it', () => {
  const rack = standAt(room, 'weapon-rack-wall', [0.2, 0.1], { ...held, lift: 0 });
  assert.equal(placedRefusal(room, { ...rack, id: 'aaaaaaaa' }), null, `at ${rack.x}, ${rack.y}`);
  assert.ok(Math.abs(footprintOf(rack)[0]) < 0.006 || Math.abs(footprintOf(rack)[1]) < 0.006, 'in the corner');
});
