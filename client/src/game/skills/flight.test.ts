import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { Vec3 } from './contact.ts';
import { CHIPS, DUST, GRAVITY, chipsFor, landing, pieceAt, shedChips, thrown } from './flight.ts';

const near = (actual: number, expected: number, epsilon = 1e-9) => Math.abs(actual - expected) <= epsilon;

/** The same random numbers every run. */
function seeded(seed = 7): () => number {
  let state = seed;
  return () => ((state = (state * 16807) % 2147483647) - 1) / 2147483646;
}

test('a piece flies its arc, comes down on the floor, lies a while, sinks away and is gone', () => {
  const piece = thrown('log', [0, 0, 2], [1, 0, 0], 0, 3, 1);
  assert.ok(near(piece.lands, Math.sqrt(4 / GRAVITY)), 'dropped two metres');
  assert.deepEqual(pieceAt(piece, 0), { at: [0, 0, 2], sunk: 0 });
  const halfway = pieceAt(piece, piece.lands / 2)!;
  assert.ok(near(halfway.at[2], 2 - (GRAVITY * (piece.lands / 2) ** 2) / 2), 'falling');
  const down = pieceAt(piece, piece.lands + 1)!;
  assert.deepEqual([down.at[2], down.sunk], [0, 0], 'lying on the floor');
  assert.ok(near(down.at[0], piece.lands), 'where it came down, not sliding on');
  assert.ok(near(pieceAt(piece, piece.lands + 3.5)!.sunk, 0.5), 'half sunk');
  assert.equal(pieceAt(piece, piece.lands + 4), null, 'gone');
  const up = landing([0, 0, 0], [0, 0, 3], 0);
  assert.ok(near(up.seconds, 6 / GRAVITY), 'thrown up from the floor: back down');
  const over = landing([0, 0, 1], [0, 0, 20], 0);
  assert.deepEqual([over.seconds, over.at > 1], [1.5, true], 'never more than a second and a half aloft');
});

test('dust rises, slowing as it thins, and is gone in its time', () => {
  const puff = thrown('dust', [0, 0, 0], [0, 0, DUST.rise], 0, 0, 1);
  const early = pieceAt(puff, 0.5)!;
  const late = pieceAt(puff, 2)!;
  assert.ok(early.at[2] > 0 && late.at[2] > early.at[2], 'rising');
  assert.ok(late.at[2] - pieceAt(puff, 1.5)!.at[2] < early.at[2], 'slowing');
  assert.ok(late.sunk > early.sunk, 'thinning');
  assert.equal(pieceAt(puff, DUST.seconds), null);
});

test("a blow's chips leave the face toward the striker, fly out toward them and fall at the work's foot", () => {
  assert.deepEqual([chipsFor(false, false), chipsFor(false, true), chipsFor(true, false)], [3, 5, 7]);
  const struck: Vec3 = [0, -3, 1.2];
  const chips = shedChips(struck, [0, 0, 1.6], 5, 0, seeded());
  assert.equal(chips.length, 5);
  for (const chip of chips) {
    assert.equal(chip.kind, 'chip');
    assert.ok(chip.from[1] > struck[1] + CHIPS.face - 0.01, 'on the side facing the striker');
    assert.ok(chip.velocity[1] > 0 && chip.velocity[2] >= CHIPS.up[0], 'out toward the striker and up');
    const lying = pieceAt(chip, chip.lands + 0.1)!;
    assert.equal(lying.at[2], 0, 'on the floor');
  }
  assert.deepEqual(shedChips(struck, [0, -3, 1.6], 1, 0, () => 0.5)[0]!.velocity[1] < 0, true, 'overhead: north');
});
