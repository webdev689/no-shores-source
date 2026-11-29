import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EMBER_FRAMES,
  EMBLEMS,
  type Emblem,
  FINE_CELLS,
  PLATE_CELLS,
  SIGN_CELLS,
  WORDS_LUMINANCE,
  emblemFrame,
  emblemOf,
  emblemPixels,
} from './emblemArt.ts';
import { luminance, textured } from './emblemGround.ts';
import { Cell, SIGN_ICONS, embers, signCells } from './emblemSign.ts';
import { TITLES, sealEmblem } from './titles.ts';

/** Every emblem and every title's seal, as each is drawn. */
const ALL: readonly Emblem[] = [...EMBLEMS, ...TITLES.map(sealEmblem)];
const SIZES = [SIGN_CELLS, FINE_CELLS] as const;
const SHAPES = [
  ['sign', SIGN_CELLS],
  ['plate', PLATE_CELLS],
  ['band', 160],
  ['banner', 140],
] as const;

test('every emblem and seal names an icon drawn 32 cells square, a texture, and two ground colours', () => {
  const textures = new Set(['waves', 'stars', 'grain', 'weave', 'planks', 'stone', 'scales', 'rays', 'mist']);
  for (const emblem of ALL) {
    const rows = SIGN_ICONS[emblem.art.icon];
    assert.ok(rows, `${emblem.id}'s icon ${emblem.art.icon} is drawn`);
    assert.ok(rows.length === 32 && rows.every((row) => row.length === 32 && /^[.#+xo]+$/.test(row)), emblem.id);
    assert.ok(
      textures.has(emblem.art.texture) || ['stripes', 'chevrons'].includes(emblem.art.texture),
      `${emblem.id}: ${emblem.art.texture}`,
    );
    // Somewhere in a banner its texture marks the ground.
    assert.ok(
      Array.from({ length: 48 * 96 }, (unused, cell) =>
        textured(emblem.art.texture, cell % 96, Math.floor(cell / 96), 2, 48),
      ).some((mark) => mark !== 0),
      `${emblem.id}'s texture shows`,
    );
    assert.equal(emblem.art.ground.length, 2, `${emblem.id} falls from one colour to another`);
  }
});

test('each draws whole at each shape and size, no cell left empty, its icon inside its sign', () => {
  for (const emblem of ALL)
    for (const size of SIZES) {
      for (const [shape, cells] of SHAPES) {
        const pixels = emblemPixels(emblem, shape, cells, size);
        assert.equal(pixels.length, cells * (size / SIGN_CELLS) * size * 4, `${emblem.id} ${shape} ${size}`);
        for (let place = 3; place < pixels.length; place += 4)
          assert.equal(pixels[place], 255, `${emblem.id} ${shape} opaque`);
      }
      const sign = signCells(emblem.art.icon, size);
      const marked = sign.flatMap((cell, place) => (cell === Cell.None ? [] : [place]));
      const inked = sign.filter((cell) => cell === Cell.Ink || cell === Cell.Accent).length;
      assert.ok(inked > size * size * 0.07, `${emblem.id}'s icon at ${size} fills its sign (${inked})`);
      // Within the frame, a cell clear of it all round.
      for (const place of marked) {
        const [x, y] = [place % size, Math.floor(place / size)];
        assert.ok(x > 1 && y > 1 && x < size - 2 && y < size - 2, `${emblem.id} at ${size}: ${x}, ${y} inside`);
      }
      // Lit from the upper left: it has an outline, a cast shadow, and both lit and shaded cells.
      assert.ok(sign.includes(Cell.Outline) && sign.includes(Cell.Cast), `${emblem.id} outlined and casting`);
    }
});

test('the small sign is folded from the same icon, keeping every block a mark stands in two cells of', () => {
  for (const [name, rows] of Object.entries(SIGN_ICONS)) {
    const small = signCells(name, SIGN_CELLS);
    const big = signCells(name, FINE_CELLS);
    const count = (cells: readonly number[]) => cells.filter((cell) => cell >= Cell.Ink && cell <= Cell.Glint).length;
    // Four small cells to a fine one, give or take the lines kept whole and the gaps kept open.
    const [fine, folded] = [count(big), count(small)];
    assert.ok(folded * 4 >= fine * 0.8 && folded * 4 <= fine * 1.9, `${name}: ${folded} small for ${fine} fine`);
    // Every dark line drawn in the icon is still there.
    if (rows.some((row) => row.includes('x'))) assert.ok(small.includes(Cell.Line), `${name} keeps its lines`);
  }
});

test("a nameplate's left square is its sign's own ground, so the two join without a seam", () => {
  for (const emblem of ALL.filter((each) => !each.art.motion))
    for (const size of SIZES) {
      const plateWidth = PLATE_CELLS * (size / SIGN_CELLS);
      const [sign, plate] = [emblemPixels(emblem, 'sign', SIGN_CELLS, size), emblemPixels(emblem, 'plate', 120, size)];
      for (let y = 2; y < size - 2; y++)
        for (let x = 2; x < size - 2; x++)
          assert.deepEqual(
            [...plate.subarray((y * plateWidth + x) * 4, (y * plateWidth + x) * 4 + 4)],
            [...sign.subarray((y * size + x) * 4, (y * size + x) * 4 + 4)],
            `${emblem.id} at ${x}, ${y}`,
          );
    }
});

test("the ground behind an emblem's words is dark enough for the game's light words to read at 4.5 to 1", () => {
  const words = luminance([242, 239, 230]);
  assert.ok((words + 0.05) / (WORDS_LUMINANCE + 0.05) >= 4.5, 'the cap itself holds 4.5 to 1');
  for (const emblem of ALL)
    for (const size of SIZES)
      for (const shape of ['plate', 'banner'] as const) {
        const width = 160 * (size / SIGN_CELLS);
        const pixels = emblemPixels(emblem, shape, 160, size);
        const sparks = emblem.art.motion ? embers(0, width, size) : new Map();
        let worst = Number.POSITIVE_INFINITY;
        // Where the words stand: past the sign, inside the frame.
        for (let y = 2; y < size - 2; y++)
          for (let x = size; x < width - 2; x++) {
            if (sparks.has(y * width + x)) continue;
            const place = (y * width + x) * 4;
            const ground = luminance([pixels[place] ?? 0, pixels[place + 1] ?? 0, pixels[place + 2] ?? 0]);
            worst = Math.min(worst, (words + 0.05) / (ground + 0.05));
          }
        assert.ok(worst >= 4.5, `${emblem.id} ${shape} at ${size}: ${worst.toFixed(2)} to 1`);
      }
});

test('the Hard Breach emblem moves: its frames differ, loop back to the first, and stand still when motion is reduced', () => {
  const vale = emblemOf('forged_in_the_vale');
  assert.equal(vale.art.motion, 'embers');
  for (const size of SIZES) {
    const frames = Array.from({ length: EMBER_FRAMES + 1 }, (unused, frame) =>
      emblemPixels(vale, 'banner', 200, size, frame),
    );
    for (let frame = 1; frame <= EMBER_FRAMES; frame++)
      assert.notDeepEqual(frames[frame], frames[frame - 1], `frame ${frame} at ${size} moves on`);
    assert.deepEqual(frames[EMBER_FRAMES], frames[0], 'the loop closes on its first frame');
    // Its embers are red sparks: frame 0 holds cells the still emblem does not, warm ones.
    const still = emblemPixels({ ...vale, art: { ...vale.art, motion: undefined } }, 'banner', 200, size);
    const first = frames[0] ?? new Uint8ClampedArray();
    const warm = Array.from({ length: first.length / 4 }, (unused, cell) => cell * 4).filter(
      (place) => first[place] !== still[place] && (first[place] ?? 0) > (first[place + 2] ?? 0) + 60,
    );
    assert.ok(warm.length >= 20, `${warm.length} ember cells at ${size}`);
  }
  assert.equal(emblemFrame(vale, 0), 0);
  assert.equal(emblemFrame(vale, 1 / 8 + 0.01), 1, 'eight frames a second');
  assert.equal(emblemFrame(vale, EMBER_FRAMES / 8 + 0.01), 0, 'and round again');
  assert.equal(emblemFrame(vale, 0.5, true), 0, 'reduced motion holds the first');
  assert.equal(emblemFrame(emblemOf('captain'), 0.5), 0, 'an emblem that does not move has one frame');
});

test('an emblem is found by its number or id, and an unknown one is the starting plain sail', () => {
  assert.equal(emblemOf(0).id, 'plain_sail');
  assert.equal(emblemOf('captain').name, 'Captain');
  assert.equal(emblemOf('no_such').id, 'plain_sail');
  assert.equal(emblemOf(null).id, 'plain_sail');
});

test("the menu's banner is drawn to the width asked for, framed all round, so none of it is cut off", () => {
  const emblem = EMBLEMS[0];
  assert.ok(emblem);
  for (const size of SIZES) {
    const cells = 613;
    const width = cells * (size / SIGN_CELLS);
    const banner = emblemPixels(emblem, 'banner', cells, size);
    assert.equal(banner.length, width * size * 4);
    const right = (y: number) => [...banner.subarray((y * width + width - 1) * 4, (y * width + width) * 4)];
    const inner = (y: number) => [...banner.subarray((y * width + width - 3) * 4, (y * width + width - 2) * 4)];
    assert.notDeepEqual(right(size / 2), inner(size / 2), 'its frame stands at its own end');
  }
});
