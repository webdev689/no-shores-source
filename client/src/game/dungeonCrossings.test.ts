// A Crossing as the page draws it from the room's bits: each lever's section upright on its hinge till thrown, then
// swinging down across its gap with its chains running out, its lever thrown first; a wheel turning as its water rises
// with the floats on it, level with the doorways only once the room stands them; one open when first heard drawn open;
// each heard, none raising dust or shaking the view; and what each lays met by the camera and the shots.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import bank from '../../../content/audio/sounds.json' with { type: 'json' };
import { layBreakDust } from '../combat/breakDust.ts';
import {
  BREAK_CUES,
  BREAKABLE,
  type BreakableShown,
  breakableMoving,
  BreaksSeen,
  breakablesMesh,
  CRUMBLE_S,
} from './dungeonBreakables.ts';
import { dustOf, tremorAt } from './dungeonCollapses.ts';
import { CROSSING, CROSSING_HELD_M, CROSSING_RISE_S, floodWaters } from './dungeonCrossings.ts';
import { SPECTACLE, spectacleQuads } from './dungeonSpectacle.ts';
import { askLayout, type Box, type DungeonLayout, seenBlocks, SIDE_STEPS, type StyleKey } from './dungeonLayout.ts';
import type { SpaceLayout } from './dungeonPieces.ts';
import { COLOUR, IRON } from './dungeonMesh.ts';
import { seenCourse } from './footGround.ts';
import type { Opened } from './footPlace.ts';
import type { NodeInfo } from './worldData.ts';
import type { Block } from '../rules/movementRules.ts';

const roomModule = (() => {
  try {
    return new WebAssembly.Module(readFileSync('client/public/room.wasm'));
  } catch {
    return null;
  }
})();
const STYLES: readonly StyleKey[] = ['crypt', 'halls', 'cells', 'sanctum', 'caverns', 'mines', 'chalk', 'barrow'];
const WOOD = [77, 3] as const;
const NEAR = 1e-3;

type Point = readonly [number, number, number];
type Found = { readonly layout: DungeonLayout; readonly space: SpaceLayout; readonly number: number };

/** The first laid Crossing that opens by `kind` (0 a drawbridge, 1 a flood) in one of `styles`. */
function crossingOf(kind: number, styles: readonly StyleKey[] = STYLES): Found {
  for (let seed = 1; seed < 80; seed += 1)
    for (const style of styles) {
      const layout = askLayout(roomModule!, { seed, style, name: '' });
      const number = (layout.spaces ?? []).findIndex((space) => space.crossing?.kind === kind);
      const space = layout.spaces?.[number];
      if (space) return { layout, space, number };
    }
  throw new Error(`no Crossing of kind ${kind}`);
}

/** Each breakable of a Crossing, as its space's are laid, by its number among the breakables. */
function piecesOf({ layout, number }: Found): number[] {
  const laid = layout.breakables ?? [];
  return laid.flatMap(([kind, , space], index) => (kind >= CROSSING.lever && space === number ? [index] : []));
}

/** Every corner of the breakables drawn as `shown`, in a picture of archive `archive` (and record `record`, if
 *  named), or in any. */
function pointsIn(layout: DungeonLayout, shown: readonly BreakableShown[], archive?: number, record?: number) {
  const model = breakablesMesh(layout, shown, [], WOOD);
  const points: Point[] = [];
  for (const part of model.parts) {
    if ((archive ?? part.archive) !== part.archive || (record ?? part.record) !== part.record) continue;
    for (const corner of model.indices.subarray(part.start, part.start + part.count))
      points.push([model.positions[corner * 3]!, model.positions[corner * 3 + 1]!, model.positions[corner * 3 + 2]!]);
  }
  return points;
}
const highest = (points: readonly Point[]) => Math.max(...points.map((point) => point[2]));

/** A breakable as drawn, `fallen` of the way worked (null standing). */
function shownOf(layout: DungeonLayout, index: number, fallen: number | null): BreakableShown {
  const [kind, solid, prop] = (layout.breakables ?? [])[index]!;
  return prop === undefined ? { kind, solid, index, fallen } : { kind, solid, index, fallen, prop };
}

const bitsOf = (indices: readonly number[]) => {
  const bits: number[] = [];
  for (const index of indices) bits[index >> 3] = (bits[index >> 3] ?? 0) | (1 << (index & 7));
  return Array.from(bits, (byte) => byte ?? 0);
};

test("a Crossing's levers, or its wheel and then its flood, are breakables after every other, naming its space", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  for (const found of [crossingOf(0), crossingOf(1)]) {
    const { layout, space, number } = found;
    const laid = layout.breakables ?? [];
    const first = laid.findIndex(([kind]) => kind >= CROSSING.lever);
    assert.ok(
      laid.slice(first).every(([kind]) => kind >= CROSSING.lever),
      'after every other',
    );
    const pieces = piecesOf(found).map((index) => laid[index]!);
    const crossing = space.crossing!;
    if (crossing.kind === 0) {
      assert.deepEqual(
        pieces.map(([kind]) => kind),
        crossing.levers.map(() => CROSSING.lever),
      );
      assert.deepEqual(
        pieces.map(([, box]) => box),
        crossing.levers,
        'a lever on each section’s platform',
      );
      assert.equal(crossing.opens.length, crossing.hinges.length);
    } else {
      assert.deepEqual(
        pieces.map(([kind]) => kind),
        [CROSSING.wheel, CROSSING.flood],
      );
      assert.deepEqual(pieces[0]?.[1], crossing.levers[0], 'its wheel');
    }
    assert.ok(pieces.every(([, , space]) => space === number));
  }
});

test('a section stands on its hinge till its lever is thrown, then swings down over its crumble across its gap', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const found = crossingOf(0, ['crypt', 'halls', 'cells', 'caverns', 'mines', 'chalk']);
  const { layout, space } = found;
  const crossing = space.crossing!;
  const lever = piecesOf(found)[0]!;
  const section = crossing.opens[0]!;
  const top = section[5];
  const seen = new BreaksSeen();
  const laid = layout.breakables ?? [];
  assert.deepEqual(seen.frame(laid, [], 0).broke, [], 'nothing heard while all stands');
  const thrown = seen.frame(laid, bitsOf([lever]), 1);
  assert.deepEqual(
    thrown.broke.map(({ cue }) => cue),
    [BREAK_CUES[BREAKABLE.lever]],
    'heard as it is thrown',
  );
  const when = (clock: number) => seen.frame(laid, bitsOf([lever]), clock).shown[lever]!;
  assert.equal(when(1 + CRUMBLE_S / 2).fallen, 0.5);
  const deck = (shown: BreakableShown) => pointsIn(layout, [shown], ...WOOD);
  const upright = deck(shownOf(layout, lever, null));
  assert.ok(Math.abs(highest(upright) - (top + Math.max(section[2] - section[0], section[3] - section[1]))) < 0.2);
  const halfway = highest(deck(when(1 + CRUMBLE_S / 2)));
  assert.ok(halfway > top + 1 && halfway < highest(upright) - 1, 'swinging down');
  const lowered = deck(when(1 + CRUMBLE_S));
  assert.ok(highest(lowered) < top + NEAR, 'lying level with the doorways');
  for (const axis of [0, 1]) {
    const along = lowered.map((point) => point[axis]!);
    assert.ok(Math.min(...along) > section[axis]! - 0.05 && Math.max(...along) < section[axis + 2]! + 0.05);
    assert.ok(Math.max(...along) - Math.min(...along) > section[axis + 2]! - section[axis]! - 0.1, 'across its gap');
  }
  // Its chains pay out as it falls: more links between its posts and its far end.
  const links = (shown: BreakableShown) => pointsIn(layout, [shown], ...IRON).length;
  assert.ok(links(when(1 + CRUMBLE_S)) > links(shownOf(layout, lever, null)));
});

test('a lever leans back from its gap while it stands and over toward it once thrown, before its section is down', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const found = crossingOf(0);
  const { layout, space } = found;
  const crossing = space.crossing!;
  const lever = piecesOf(found)[0]!;
  const [west, north, east, south, bottom] = crossing.levers[0]!;
  const way = SIDE_STEPS[(crossing.hinges[0]! + 2) % 4]!;
  const middle = [(west + east) / 2, (north + south) / 2];
  // The handle's iron over its post, its lean along the way the section reaches.
  const lean = (fallen: number | null) => {
    const handle = pointsIn(layout, [shownOf(layout, lever, fallen)], ...IRON).filter((point) => {
      const [out, aside] = [point[0] - middle[0]!, point[1] - middle[1]!];
      const [along, across] = [out * way[0] + aside * way[1], out * -way[1] + aside * way[0]];
      return Math.abs(across) < 0.1 && Math.abs(along) < 0.7 && point[2] > bottom + 1.1 && point[2] < bottom + 2;
    });
    assert.ok(handle.length > 0, 'its handle');
    return Math.max(...handle.map((point) => (point[0] - middle[0]!) * way[0] + (point[1] - middle[1]!) * way[1]));
  };
  assert.ok(lean(null) < 0, 'back while it stands');
  assert.ok(lean(0.25) > 0.3, 'over within a quarter of its crumble');
});

test("a drawbridge's sections are stone in the sanctum and the barrow", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const found = crossingOf(0, ['sanctum', 'barrow']);
  const lever = piecesOf(found)[0]!;
  const shown = shownOf(found.layout, lever, 1);
  assert.equal(pointsIn(found.layout, [shown], ...WOOD).length, 0, 'no timber');
  assert.ok(highest(pointsIn(found.layout, [shown])) > found.space.crossing!.opens[0]![5] + 4, 'its posts over it');
});

test('a turned wheel turns over twelve seconds as its water rises with its floats, level with the doorways once risen', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const found = crossingOf(1);
  const { layout, space } = found;
  const crossing = space.crossing!;
  const [wheel, flood] = piecesOf(found) as [number, number];
  const laid = layout.breakables ?? [];
  const seen = new BreaksSeen();
  seen.frame(laid, [], 0);
  const turned = seen.frame(laid, bitsOf([wheel]), 1);
  assert.deepEqual(
    turned.broke.map(({ cue }) => cue),
    [BREAK_CUES[BREAKABLE.wheel]],
  );
  const half = seen.frame(laid, bitsOf([wheel]), 1 + CROSSING_RISE_S / 2).shown;
  assert.equal(half[wheel]?.fallen, 0.5, 'half turned');
  const risenTop = crossing.opens[0]![5];
  // Its wheel and its flood as drawn among every breakable `shown`.
  const pair = (shown: readonly BreakableShown[]) => [shown[wheel]!, shown[flood]!];
  const water = (shown: readonly BreakableShown[]) => pointsIn(layout, pair(shown), COLOUR.water);
  // The first float's top, over its footprint.
  const [west, north, east, south] = crossing.opens[0]!;
  const floatsTop = (shown: readonly BreakableShown[]) =>
    highest(
      pointsIn(layout, pair(shown)).filter(
        ([x, y]) => x > west - NEAR && x < east + NEAR && y > north - NEAR && y < south + NEAR,
      ),
    );
  const standing = laid.map((_unused, index) => shownOf(layout, index, null));
  assert.ok(Math.abs(floatsTop(standing) - (crossing.low + 0.4)) < NEAR, 'resting on the lake');
  assert.equal(water(standing).length, 0, 'no water over the lake while it stands');
  // Till the room stands them, the floats rise to a step under the doorways.
  const halfway = crossing.low + (risenTop - CROSSING_HELD_M - 0.4 - crossing.low) / 2 + 0.4;
  assert.ok(Math.abs(floatsTop(half) - halfway) < NEAR, 'half risen');
  assert.ok(water(half).every((point) => Math.abs(point[2] - (halfway - 0.4)) < NEAR) && water(half).length > 0);
  // Its flood moves while its wheel turns, so the view builds its water each frame with what moves, not what rests.
  assert.ok(breakableMoving(half[flood]!, half), 'its flood rises as its wheel turns');
  assert.ok(!breakableMoving(standing[flood]!, standing), 'and stands still before');
  seen.frame(laid, bitsOf([wheel, flood]), 1 + CROSSING_RISE_S);
  const risen = seen.frame(laid, bitsOf([wheel, flood]), 1 + CROSSING_RISE_S + CRUMBLE_S).shown;
  assert.ok(Math.abs(floatsTop(risen) - risenTop) < NEAR, 'level with the doorways');
  // Its wheel turns as it rises: its iron lies elsewhere half turned.
  const iron = (fallen: number | null) => pointsIn(layout, [shownOf(layout, wheel, fallen)], ...IRON).join(';');
  assert.notEqual(iron(0.5), iron(null));
});

test('a Crossing open when first heard is drawn open, heard by its own recording, and raises no dust nor tremor', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const published = bank.sounds as Record<string, unknown>;
  for (const kind of Object.values(CROSSING)) assert.ok(published[BREAK_CUES[kind] ?? ''], `kind ${kind}`);
  for (const found of [crossingOf(0), crossingOf(1)]) {
    const pieces = piecesOf(found);
    const { shown, broke } = new BreaksSeen().frame(found.layout.breakables ?? [], bitsOf(pieces), 5);
    assert.deepEqual(broke, [], 'none heard breaking');
    assert.ok(
      pieces.every((index) => shown[index]?.fallen === 1),
      'all open',
    );
    const working = pieces.map((index) => shownOf(found.layout, index, 0.5));
    const out: number[] = [];
    layBreakDust(out, [0, 0, 0], working);
    assert.equal(out.length, 0, 'no dust');
    assert.deepEqual(dustOf(found.layout, working), working);
    assert.equal(
      tremorAt(found.layout, working, [working[0]!.solid[0], working[0]!.solid[1], working[0]!.solid[4]]),
      0,
    );
  }
});

/** Every float's top of a flood drawn as `shown`, over the first float's footprint. */
function floatsTopOf(found: Found, shown: readonly BreakableShown[]): number {
  const [west, north, east, south] = found.space.crossing!.opens[0]!;
  const over = pointsIn(found.layout, shown).filter(
    ([x, y]) => x > west - NEAR && x < east + NEAR && y > north - NEAR && y < south + NEAR,
  );
  return highest(over);
}

test("a flood's floats stand level with the doorways only once the room says, for one who comes late as for one there", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const found = crossingOf(1);
  const [wheel, flood] = piecesOf(found) as [number, number];
  const laid = found.layout.breakables ?? [];
  const risenTop = found.space.crossing!.opens[0]![5];
  const pair = (shown: readonly BreakableShown[]) => [shown[wheel]!, shown[flood]!];
  // Joined after the wheel was turned, before the flood rose: the water rises from then, as the room raises it.
  const seen = new BreaksSeen();
  const joined = seen.frame(laid, bitsOf([wheel]), 5);
  assert.deepEqual(joined.broke, [], 'never heard turning');
  assert.equal(joined.shown[wheel]?.fallen, 0, 'turning from now');
  const turned = seen.frame(laid, bitsOf([wheel]), 5 + CROSSING_RISE_S * 2).shown;
  assert.equal(turned[wheel]?.fallen, 1);
  assert.ok(Math.abs(floatsTopOf(found, pair(turned)) - (risenTop - CROSSING_HELD_M)) < NEAR, 'a step under them');
  assert.ok(!breakableMoving(turned[flood]!, turned), 'and still');
  // The room stands them: the last step surges up as a breakable crumbles, from where it was drawn, never jumped.
  const stood = seen.frame(laid, bitsOf([wheel, flood]), 6 + CROSSING_RISE_S * 2).shown;
  assert.ok(Math.abs(floatsTopOf(found, pair(stood)) - (risenTop - CROSSING_HELD_M)) < NEAR, 'from a step under');
  const surging = seen.frame(laid, bitsOf([wheel, flood]), 6 + CROSSING_RISE_S * 2 + CRUMBLE_S / 2).shown;
  const halfStep = risenTop - CROSSING_HELD_M / 2;
  assert.ok(Math.abs(floatsTopOf(found, pair(surging)) - halfStep) < NEAR, 'half its last step up');
  assert.ok(breakableMoving(surging[flood]!, surging), 'and moving');
  const risen = seen.frame(laid, bitsOf([wheel, flood]), 6 + CROSSING_RISE_S * 2 + CRUMBLE_S).shown;
  assert.ok(Math.abs(floatsTopOf(found, pair(risen)) - risenTop) < NEAR, 'level with them once the room stands them');
  // One there turns its wheel: the floats are not level with the doorways till the flood's bit comes.
  const there = new BreaksSeen();
  there.frame(laid, [], 0);
  there.frame(laid, bitsOf([wheel]), 1);
  const waiting = there.frame(laid, bitsOf([wheel]), 1 + CROSSING_RISE_S).shown;
  assert.ok(floatsTopOf(found, pair(waiting)) < risenTop - CROSSING_HELD_M + NEAR, 'not before');
});

test('a risen flood surges its last step and then is built with what rests', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const found = crossingOf(1);
  const [wheel, flood] = piecesOf(found) as [number, number];
  const shown = (wheelFallen: number, floodFallen: number | null) => {
    const all = (found.layout.breakables ?? []).map((_unused, index) => shownOf(found.layout, index, null));
    all[wheel] = shownOf(found.layout, wheel, wheelFallen);
    all[flood] = shownOf(found.layout, flood, floodFallen);
    return all;
  };
  const waterOf = (all: readonly BreakableShown[]) => pointsIn(found.layout, [all[wheel]!, all[flood]!], COLOUR.water);
  const full = shown(1, 1);
  assert.ok(!breakableMoving(full[flood]!, full), 'still once risen');
  for (const wheelFallen of [1, 0.5]) {
    const surging = shown(wheelFallen, 0.2);
    assert.ok(breakableMoving(surging[flood]!, surging), `surging, its wheel ${wheelFallen} turned`);
    assert.notDeepEqual(waterOf(surging), waterOf(full), 'not yet risen');
    const risen = shown(wheelFallen, 1);
    assert.ok(!breakableMoving(risen[flood]!, risen), `still, its wheel ${wheelFallen} turned`);
    assert.deepEqual(waterOf(risen), waterOf(full), 'its water risen');
  }
  const rising = shown(0.5, null);
  assert.ok(breakableMoving(rising[flood]!, rising), 'rising while its wheel turns');
});

test("the camera and the shots meet a section lowered and floats risen while the bits stand them, as the room's shots do", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const holds = (seen: readonly Block[], [minX, minY, maxX, maxY, bottom, top]: Box) =>
    seen.some(
      (block) =>
        block.minX === minX &&
        block.minY === minY &&
        block.maxX === maxX &&
        block.maxY === maxY &&
        block.bottom === bottom &&
        block.top === top,
    );
  for (const found of [crossingOf(0), crossingOf(1)]) {
    const { layout, space } = found;
    const opens = space.crossing!.opens;
    const pieces = piecesOf(found);
    let seen: readonly Block[] = [];
    // As a dungeon's `Foot` opens it (footEntries.ts): its boxes `seenBlocks`, its layout the room-wasm door's.
    const opened = { boxes: seenBlocks(layout), dungeon: { layout } } as unknown as Opened;
    const course = seenCourse(opened, {} as NodeInfo, (blocks) => (seen = blocks));
    assert.ok(
      opens.every((box) => !holds(seen, box)),
      'none while it stands closed',
    );
    if (space.crossing!.kind === 0) {
      course.setBroken(bitsOf([pieces[0]!]));
      assert.ok(holds(seen, opens[0]!), 'the first section once its lever is thrown');
      assert.ok(
        opens.slice(1).every((box) => !holds(seen, box)),
        'the rest still raised',
      );
    } else {
      course.setBroken(bitsOf([pieces[0]!]));
      assert.ok(
        opens.every((box) => !holds(seen, box)),
        'no float while the water rises',
      );
      course.setBroken(bitsOf(pieces));
      assert.ok(
        opens.every((box) => holds(seen, box)),
        'every float once risen',
      );
    }
    course.setBroken([]);
    assert.ok(
      opens.every((box) => !holds(seen, box)),
      'none once it stands again',
    );
  }
});

test("a flood's water as drawn ends its space's shaft of light on it and lifts its waterfall's rings and mist to it", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const found = crossingOf(1);
  const { layout, number } = found;
  const [wheel, flood] = piecesOf(found) as [number, number];
  const laid = layout.breakables ?? [];
  const seen = new BreaksSeen();
  seen.frame(laid, [], 0);
  seen.frame(laid, bitsOf([wheel]), 1);
  const half = seen.frame(laid, bitsOf([wheel]), 1 + CROSSING_RISE_S / 2).shown;
  const water = floodWaters(layout, half)[number]!;
  const drawn = pointsIn(layout, [half[wheel]!, half[flood]!], COLOUR.water);
  assert.ok(drawn.length > 0 && drawn.every((point) => Math.abs(point[2] - water) < NEAR), 'the water drawn');
  const standing = laid.map((_unused, index) => shownOf(layout, index, null));
  assert.equal(floodWaters(layout, standing)[number], found.space.crossing!.low, 'its low water while it stands');
  assert.equal(floodWaters(layout, standing)[number + 1], undefined, 'none where no flood stands');
  const eye = [0, 0, 0] as const;
  const beam = { kind: 'beam', at: [10, 10], radius: 2, top: 7.2, foot: -24, space: number } as const;
  const [shaft, pool] = spectacleQuads([beam], eye, floodWaters(layout, half));
  assert.ok(Math.abs(shaft![2]! - water) < NEAR && Math.abs(pool![2]! - water - 0.03) < NEAR, 'the shaft ends on it');
  assert.equal(spectacleQuads([beam], eye)[0]![2], -24, 'and on the floor with no water');
  const falls = {
    kind: 'falls',
    way: [0, -1],
    from: [9, 0],
    to: [11, 0],
    top: 6,
    foot: -24,
    pool: [10, 2.4, 2.4],
    space: number,
  } as const;
  const lowest = (quads: number[][], kind: number) =>
    Math.min(
      ...quads.filter((quad) => quad[3] === kind).flatMap((quad) => [0, 1, 2, 3].map((nth) => quad[nth * 8 + 2]!)),
    );
  const flooded = spectacleQuads([falls], eye, floodWaters(layout, half));
  assert.ok(Math.abs(lowest(flooded, SPECTACLE.rings) - water - 0.02) < NEAR, 'its rings on the water');
  assert.ok(lowest(flooded, SPECTACLE.mist) > water - 2.3, 'its mist about the water');
  assert.ok(lowest(flooded, SPECTACLE.sheet) < -23.9, 'its sheet still falls whole, the water hiding its foot');
  assert.ok(
    Math.abs(lowest(spectacleQuads([falls], eye), SPECTACLE.rings) + 24 - 0.14) < NEAR,
    'its pool with no water',
  );
});
