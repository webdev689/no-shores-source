import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type HouseOpening, houseOpenings } from './dungeonVistas.ts';

/** Whether two openings stand over each other on one face. */
function over(one: HouseOpening, two: HouseOpening): boolean {
  return (
    one.side === two.side &&
    Math.abs(one.along - two.along) < (one.wide + two.wide) / 2 &&
    one.bottom < two.top &&
    two.bottom < one.top
  );
}

/** A glow where the rules burn one (crates/dungeon/src/vista.rs): a face's middle, 0.3 m out, at 0.6 of the house's
 *  height. */
function glowOn(rect: readonly [number, number, number, number], side: number, floor: number, top: number): number[] {
  const [west, north, east, south] = rect;
  const z = floor + (top - floor) * 0.6;
  const middles = [
    [east + 0.3, (north + south) / 2],
    [(west + east) / 2, south + 0.3],
    [west - 0.3, (north + south) / 2],
    [(west + east) / 2, north - 0.3],
  ];
  return [...middles[side]!, z, 14];
}

test('a short house lit on its doorways face lights its doorway, no window standing over it', () => {
  const rect = [0, 0, 6, 4] as const;
  const openings = houseOpenings(rect, 0, 3, 1, [glowOn(rect, 1, 0, 4)]);
  const doorway = openings.find((each) => each.door)!;
  assert.ok(doorway.lit, 'the lamp within shows through the doorway');
  assert.equal(openings.filter((each) => each.lit && !each.door).length, 0);
});

test('no opening of a house stands over another on its face, whatever its size and wherever it is lit', () => {
  let laid = 0;
  for (const wide of [3.2, 4, 4.8, 5.6]) {
    for (const deep of [3.2, 4.4, 5.6]) {
      for (const tall of [4, 4.4, 5, 6, 8]) {
        for (const door of [0, 1]) {
          const rect = [10, 20, 10 + wide, 20 + deep] as const;
          const eaves = tall - Math.min(Math.min(wide, deep) * 0.45, tall * 0.35);
          const lit = [0, 1, 2, 3].map((side) => glowOn(rect, side, 1, 1 + tall));
          const openings = houseOpenings(rect, 1, 1 + eaves, door, lit);
          laid += openings.length;
          for (const [nth, one] of openings.entries()) {
            for (const two of openings.slice(nth + 1)) assert.ok(!over(one, two), `${wide} by ${deep}, ${tall} m`);
          }
        }
      }
    }
  }
  assert.ok(laid > 500, `${laid} openings`);
});
