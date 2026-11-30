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
  clearOfWords,
  emberRoom,
  emblemFrame,
  emblemOf,
  emblemPixels,
} from './emblemArt.ts';
import { luminance, textured } from './emblemGround.ts';
import { Mark, SCENES } from './emblemScenes.ts';
import { Cell, SIGN_ICONS, embers, signCells } from './emblemSign.ts';
import { SMALL_ICONS } from './emblemSmall.ts';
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
        let opaque = true;
        for (let place = 3; place < pixels.length; place += 4) opaque &&= pixels[place] === 255;
        assert.ok(opaque, `${emblem.id} ${shape} opaque`);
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
    if (SMALL_ICONS[name]) continue;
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

/** The cells of a 16-square drawing a stroke a cell thin stands in: marked, with no mark beside it either way across
 *  or down, so it touches others only at its corners. */
function thinCells(cells: readonly Cell[], side: number): number {
  const inked = (x: number, y: number) => {
    const cell = x < 0 || y < 0 || x >= side || y >= side ? Cell.None : cells[y * side + x];
    return cell === Cell.Ink || cell === Cell.Accent;
  };
  let thin = 0;
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++)
      if (inked(x, y) && !inked(x - 1, y) && !inked(x + 1, y) && (!inked(x, y - 1) || !inked(x, y + 1))) thin++;
  return thin;
}

test('the small signs whose lines would fold to a cell are drawn for themselves, every stroke two cells wide', () => {
  for (const [name, rows] of Object.entries(SMALL_ICONS)) {
    assert.ok(SIGN_ICONS[name], `${name} is an icon`);
    assert.ok(rows.length === 16 && rows.every((row) => row.length === 16 && /^[.#+xo]+$/.test(row)), name);
    const small = signCells(name, SIGN_CELLS);
    const placed = small.flatMap((cell, place) => (cell === Cell.None ? [] : [place]));
    // Drawn whole: the 16-square drawing stands in the sign centred, not folded.
    const marks = rows.join('').replace(/\./g, '').length;
    assert.ok(placed.length >= marks, `${name} stands whole`);
    assert.equal(thinCells(small, SIGN_CELLS), 0, `${name} has no stroke a cell thin`);
  }
  // The four the critique named: the spyglass, the oars, the swords and the fort.
  for (const name of ['spyglass', 'oar', 'cutlasses', 'aqueduct']) assert.ok(SMALL_ICONS[name], name);
});

/** An emblem as drawn with no scene and no motion: the ground its scene lies over. */
const plain = (emblem: Emblem): Emblem => ({ ...emblem, art: { ...emblem.art, scene: undefined, motion: undefined } });
/** The same emblem still, with its scene. */
const still = (emblem: Emblem): Emblem => ({ ...emblem, art: { ...emblem.art, motion: undefined } });
const lum = (pixels: Uint8ClampedArray, place: number) =>
  luminance([pixels[place] ?? 0, pixels[place + 1] ?? 0, pixels[place + 2] ?? 0]);

/** How a scene marks each emblem's drawing, against the same drawn without it: the share of its cells it marks, the
 *  most any mark moves a cell's light either way, and the most it lifts a cell where the words stand. Every emblem
 *  and seal as a banner and as a plate, at one size each and the other size for the next one, to keep it quick. */
const measured = once(() =>
  ALL.flatMap((emblem, index) =>
    [
      ['banner', 300, index % 2 ? SIGN_CELLS : FINE_CELLS],
      ['plate', PLATE_CELLS, index % 2 ? FINE_CELLS : SIGN_CELLS],
    ].map(([shape, cells, size]) => {
      const [form, long, high] = [shape as 'plate' | 'banner', cells as number, size as 24 | 48];
      const [seen, bare] = [
        emblemPixels(still(emblem), form, long, high),
        emblemPixels(plain(emblem), form, long, high),
      ];
      const unit = high / SIGN_CELLS;
      const width = long * unit;
      const [from, to] = clearOfWords(form, long);
      let [changed, strongest, lifted] = [0, 1, 1];
      for (let place = 0; place < seen.length; place += 4) {
        if (seen[place] === bare[place] && seen[place + 1] === bare[place + 1] && seen[place + 2] === bare[place + 2])
          continue;
        changed++;
        const lift = (lum(seen, place) + 0.05) / (lum(bare, place) + 0.05);
        strongest = Math.max(strongest, lift, 1 / lift);
        const x = (place / 4) % width;
        if (x >= high && !(x / unit >= from && x / unit < to)) lifted = Math.max(lifted, lift);
      }
      return { name: `${emblem.id} ${form} at ${high}`, share: changed / (seen.length / 4), strongest, lifted };
    }),
  ),
);

/** A value made the first time it is asked for. */
function once<T>(make: () => T): () => T {
  let made: { readonly value: T } | null = null;
  return () => (made ??= { value: make() }).value;
}

test('every emblem and seal has a scene of its own, shown faint across its plate and banner at each size', () => {
  const named = ALL.map((emblem) => emblem.art.scene ?? '');
  assert.equal(new Set(named).size, ALL.length, 'no two share a scene');
  for (const emblem of ALL)
    assert.ok(SCENES[emblem.art.scene ?? ''], `${emblem.id}'s scene ${emblem.art.scene} is drawn`);
  for (const { name, share, strongest } of measured()) {
    // Shown: a good part of it is marked; subtle: no mark is more than a soft step from the ground under it.
    assert.ok(share > 0.03, `${name}: its scene marks ${(share * 100).toFixed(1)}%`);
    assert.ok(strongest < 3.2, `${name}: a mark ${strongest.toFixed(2)} times the ground`);
  }
});

test('no two scenes are the same picture', () => {
  const marks = Object.entries(SCENES).map(([name, scene]) => {
    const grid: number[] = [];
    for (let down = 0; down < 24; down++) for (let across = -100; across < 60; across++) grid.push(scene(across, down));
    return [name, grid] as const;
  });
  // Compared on their figures, the cells either marks with more than the sea's plain water.
  const figure = (mark: number | undefined) => mark !== undefined && mark !== Mark.None && mark !== Mark.Water;
  for (const [index, [name, grid]] of marks.entries())
    for (const [other, those] of marks.slice(index + 1)) {
      const shared = grid.flatMap((mark, cell) => (figure(mark) || figure(those[cell]) ? [cell] : []));
      const differ = shared.filter((cell) => grid[cell] !== those[cell]).length / shared.length;
      assert.ok(differ > 0.3, `${name} and ${other} differ in ${(differ * 100).toFixed(1)}% of their figures`);
    }
});

test('where the words stand, a scene only shades the ground or lights it faintly: no bright marks', () => {
  for (const { name, lifted } of measured())
    assert.ok(lifted < 1.5, `${name}: lit ${lifted.toFixed(2)} times by its scene`);
  // The menu's banner has room clear of the words; a plate and character select's short banner have none.
  assert.deepEqual(clearOfWords('banner', 300), [98, 246]);
  assert.deepEqual(clearOfWords('banner', 130), [0, 0]);
  assert.deepEqual(clearOfWords('plate', PLATE_CELLS), [0, 0]);
  assert.deepEqual(clearOfWords('band', 320), [0, 0]);
});

test('the embers keep clear of the words and the icon, every frame, at each size', () => {
  const vale = emblemOf('forged_in_the_vale');
  for (const size of SIZES)
    for (const cells of [140, 300]) {
      const unit = size / SIGN_CELLS;
      const width = cells * unit;
      const bare = emblemPixels(still(vale), 'banner', cells, size);
      const icon = signCells(vale.art.icon, size);
      let sparks = 0;
      for (let frame = 0; frame < EMBER_FRAMES; frame++) {
        const drawn = emblemPixels(vale, 'banner', cells, size, frame);
        for (let place = 0; place < drawn.length; place += 4) {
          if (drawn[place] === bare[place] && drawn[place + 1] === bare[place + 1]) continue;
          sparks++;
          const [x, y] = [(place / 4) % width, Math.floor(place / 4 / width)];
          assert.ok(
            emberRoom('banner', cells, x / unit, y / unit),
            `frame ${frame} at ${size}: an ember at ${x}, ${y}`,
          );
          assert.ok(
            x >= size || icon[y * size + x] === Cell.None,
            `frame ${frame}: an ember on the icon at ${x}, ${y}`,
          );
        }
      }
      assert.ok(sparks > 40, `${sparks} ember cells over the loop at ${cells} cells and ${size}`);
    }
});

test("a band's end runs on past it with no seam: its last columns are the colour filled on beyond it", () => {
  for (const emblem of ALL.filter((each, index) => index % 3 === 0))
    for (const size of SIZES) {
      const width = 320 * (size / SIGN_CELLS);
      const band = emblemPixels(still(emblem), 'band', 320, size);
      for (let y = 2; y < size - 2; y++) {
        const end = lum(band, (y * width + width - 1) * 4);
        // The last eighth of the band against its last column, row by row, averaged across the dither.
        let sum = 0;
        for (let x = width - width / 8; x < width; x++) sum += lum(band, (y * width + x) * 4);
        const mean = sum / (width / 8);
        assert.ok(
          Math.abs(mean - end) < 0.02,
          `${emblem.id} at ${size}, row ${y}: ${mean.toFixed(3)} to ${end.toFixed(3)}`,
        );
      }
    }
});
