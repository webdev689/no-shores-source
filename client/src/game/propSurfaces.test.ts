import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { type ForgedTables, paintPicture, pictureUses } from '../textures/picture.ts';
import { DRAWN_MATERIALS } from './eventPropsPack.ts';
import { PROP_SURFACES, PROPS_SHADER } from './eventPropsShader.ts';
import { PARTS } from '../islands/isleModules.ts';
import { DRAW_SHADER, PART_SURFACES } from '../islands/isleShader.ts';
import { PLAIN_SURFACES } from '../city/plainColours.ts';
import { CLOTH_COLOURS, pictureBook } from '../city/pictures.ts';
import props from '../../../content/forged/props.json' with { type: 'json' };
import buildings from '../../../content/fixtures/forgedBuildings.json' with { type: 'json' };
import roomkit from '../../../content/forged/roomkit.json' with { type: 'json' };
import { PALETTE_RGB } from '../textures/palette.ts';
import {
  asDetail,
  DETAIL_CONTRAST,
  liftFaint,
  liftsFaint,
  QUIET_CONTRAST,
  DETAIL_MIDDLE,
  detailOf,
  SURFACE_TEXELS_PER_METRE,
  surfaceTexelsPerMetre,
  swatchPicture,
  swatchSurface,
} from '../textures/surfaceList.ts';
import { TEXELS_PER_METRE } from '../models/parts.ts';
import type { ForgedModel } from '../models/model.ts';
import { LAYER_BITS, MODEL_FLOATS, modelBuffers } from '../city/cityModels.ts';
import { propModel } from '../models/props.ts';
import type { PropTable } from '../models/tables.ts';
import { paintSurface } from '../textures/recipes/surfaces.ts';
import { wallSeed } from '../textures/recipes/walls.ts';
import { PLAIN_SURFACES as DUNGEON_SURFACES } from './dungeonShaders.ts';
import { SURFACE_NAMES, SURFACE_PICTURES, SURFACES, surfaceLayer } from '../city/surfaces.ts';

const digest = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex').slice(0, 16);

/** Texels a metre, across and down, each of a model's triangles wearing `archive`.`record` lays a picture `width` by
 *  `height` at by the uv its buffers are laid with, of those facing along an axis: how fast its u and its v change
 *  along the face, at the picture's own size. */
function laidAt(model: ForgedModel, archive: number, record: number, width: number, height: number): number[][] {
  const worn = (pictured: number, numbered: number): number => Number(pictured === archive && numbered === record);
  const { vertices, indices } = modelBuffers([model], worn);
  const [floats, words] = [new Float32Array(vertices), new Uint32Array(vertices)];
  const floatsAt = (vertex: number, from: number, count: number): number[] =>
    Array.from({ length: count }, (_unused, axis) => floats[vertex * MODEL_FLOATS + from + axis]);
  const dot = (one: number[], two: number[]): number => one[0] * two[0] + one[1] * two[1] + one[2] * two[2];
  const laid: number[][] = [];
  for (let k = 0; k < indices.length; k += 3) {
    const corners = [0, 1, 2].map((corner) => indices[k + corner]);
    if ((words[corners[0] * MODEL_FLOATS + 8] & LAYER_BITS) !== 1) continue;
    // a sloped face is laid on the plane it looks along most, so stretched along its slope
    if (!floatsAt(corners[0], 3, 3).some((axis) => Math.abs(axis) > 0.999)) continue;
    const [first, second, third] = corners.map((vertex) => floatsAt(vertex, 0, 3));
    const one = second.map((value, axis) => value - first[axis]);
    const two = third.map((value, axis) => value - first[axis]);
    const [oneOne, oneTwo, twoTwo] = [dot(one, one), dot(one, two), dot(two, two)];
    const det = oneOne * twoTwo - oneTwo * oneTwo;
    if (det < 1e-9) continue;
    // the gradient of a uv coordinate over the face, from its change along the two edges
    const rate = (coordinate: number): number => {
      const [alongOne, alongTwo] = corners
        .slice(1)
        .map((vertex) => floatsAt(vertex, 6, 2)[coordinate] - floatsAt(corners[0], 6, 2)[coordinate]);
      const alpha = (alongOne * twoTwo - alongTwo * oneTwo) / det;
      const beta = (alongTwo * oneOne - alongOne * oneTwo) / det;
      const gradient = one.map((value, axis) => alpha * value + beta * two[axis]);
      return Math.sqrt(dot(gradient, gradient));
    };
    laid.push([rate(0) * width, rate(1) * height]);
  }
  return laid;
}

/** The props' own surfaces, archive 1025, as the painter gives them in Node: the first 16 hex digits of the SHA-256 of
 *  each record's RGBA. */
const OWN_SURFACES: readonly string[] = [
  'iron 8b22de78404146e3',
  'bone 3dcbfcdbc852e184',
  'weave d76f0ce1e6b40c8c',
  'wax e34e382ac44f454b',
  'clay 097124474931fe7b',
  'bark 2b29eab10b844345',
  'lime da31fe34751a93d4',
  'dressed 04c731fa273d4cbb',
];

test('the props’ own surfaces are painted the same bytes each time: iron to bark, lime plaster and dressed stone', () => {
  const painted = OWN_SURFACES.map((pinned, record) => {
    const picture = paintPicture(1025, record, 0, new Map());
    assert.ok(picture, `1025.${record} is painted`);
    assert.deepEqual([picture.width, picture.height], [64, 64]);
    return `${pinned.split(' ')[0]} ${digest(picture.rgba)}`;
  });
  assert.deepEqual(painted, OWN_SURFACES);
});

/** A record of the props' own surfaces as its recipe lays it for the painter, before it is finished. */
const laidOut = (record: number) =>
  paintSurface({
    archive: 1025,
    record,
    frame: 0,
    frames: 1,
    width: 64,
    height: 64,
    seed: wallSeed(1025, record),
    uses: new Set(),
  });

test('the iron’s and the dressed stone’s pits are laid in the dimmed turn of their material', () => {
  for (const [record, material] of [
    [0, 'iron:dim'],
    [7, 'stone:dim'],
  ] as const) {
    const { surf, mats } = laidOut(record);
    const dim = mats.index[material];
    assert.ok(dim !== undefined, `1025.${record} has ${material}`);
    assert.ok(
      surf.material.some((each) => each === dim),
      `1025.${record}'s pits wear ${material}`,
    );
  }
});

test('the bark’s ridges are whole however its furrows wander, its picture tiling with no sliver at its edge', () => {
  const { surf, mats } = laidOut(5);
  const deep = mats.index['bark:dim'];
  for (let y = 0; y < surf.height; y++) {
    const ridge = (x: number): boolean => {
      const i = y * surf.width + (x % surf.width);
      return surf.material[i] !== deep && surf.relief[i] > 0.5;
    };
    const start = Array.from({ length: surf.width }, (_unused, x) => x).find((x) => !ridge(x)) ?? 0;
    let run = 0;
    for (let x = start + 1; x <= start + surf.width; x++)
      if (ridge(x)) run++;
      else {
        assert.ok(run === 0 || run >= 3, `row ${y}: a ridge ${run} texels across, a sliver, ends at ${x % surf.width}`);
        run = 0;
      }
  }
});

/** The least a surface's texels stray from its mean, as a share of it, once a detail: under it a prop would look
 *  flat. */
const FLOOR = DETAIL_CONTRAST * 0.95;

test('every surface, painted and made a detail, keeps its mean as the prop’s colour and is never flat', () => {
  for (const [index, picture] of SURFACE_PICTURES.entries()) {
    const name = SURFACE_NAMES[index];
    const painted = paintPicture(
      picture.archive,
      picture.record,
      0,
      new Map([[`${picture.archive}.${picture.record}`, new Set(picture.uses)]]),
    );
    assert.ok(painted, `${name} is painted`);
    asDetail(painted.rgba, picture.detail);
    const texels = painted.width * painted.height;
    if (picture.detail !== 'colour')
      for (let texel = 0; texel < texels; texel++)
        assert.ok(painted.rgba[texel * 4] === painted.rgba[texel * 4 + 2], `${name} keeps its light alone, no hue`);
    let spread = 0;
    for (let channel = 0; channel < 3; channel++) {
      let sum = 0;
      for (let texel = 0; texel < texels; texel++) sum += painted.rgba[texel * 4 + channel] / DETAIL_MIDDLE;
      const mean = sum / texels;
      assert.ok(Math.abs(mean - 1) < 0.06, `${name}: its mean is the prop's colour, not ${mean.toFixed(3)}`);
      for (let texel = 0; texel < texels; texel++)
        spread += (painted.rgba[texel * 4 + channel] / DETAIL_MIDDLE - mean) ** 2;
    }
    const deviation = Math.sqrt(spread / (texels * 3));
    if (picture.detail === 'quiet')
      assert.ok(Math.abs(deviation - QUIET_CONTRAST) < 0.01, `${name}: quiet, not ${deviation.toFixed(3)}`);
    else assert.ok(deviation >= FLOOR, `${name}: ${deviation.toFixed(3)} from its mean is flat`);
  }
});

test('a detail lifts a faint picture to the least contrast and leaves a strong one as it is', () => {
  const faint = Uint8Array.from({ length: 64 * 4 }, (_unused, k) => (k % 4 === 3 ? 255 : 100 + ((k >> 2) % 2) * 4));
  asDetail(faint);
  assert.deepEqual([faint[0], faint[4]], [Math.round(DETAIL_MIDDLE * 0.8), Math.round(DETAIL_MIDDLE * 1.2)]);
  const strong = Uint8Array.from({ length: 64 * 4 }, (_unused, k) => (k % 4 === 3 ? 255 : 50 + ((k >> 2) % 2) * 100));
  asDetail(strong);
  assert.deepEqual([strong[0], strong[4]], [Math.round(DETAIL_MIDDLE * 0.5), Math.round(DETAIL_MIDDLE * 1.5)]);
});

/** What is its own light or its own surface, and so wears none: the crystal, a flame, still water, stained glass and
 *  the ghost-light; an island's rock (the caverns' rock cast on it) and its ember. */
const OWN_LIGHT = new Set(['crystal', 'glow', 'water', 'glass', 'ghostlight']);
const OWN_ROCK = new Set(['rock', 'rockAlt', 'ember']);

test('every material the events’ and outposts’ props are drawn in wears its surface, as the shader reads it', () => {
  const table = /const SURFACE_OF = array<u32, \d+>\(([^)]*)\)/.exec(PROPS_SHADER)?.[1]?.split(', ') ?? [];
  assert.equal(table.length, DRAWN_MATERIALS.length);
  DRAWN_MATERIALS.forEach((material, index) => {
    const surface = PROP_SURFACES[material];
    if (OWN_LIGHT.has(material)) return assert.equal(table[index], 'NO_SURFACE', material);
    assert.ok(surface, `${material} wears a surface`);
    assert.equal(table[index], `${surfaceLayer(surface)}u`, material);
  });
});

test('every part of the islands’ modules wears its surface but the rock and the ember', () => {
  const table = /const SURFACE_OF = array<u32, \d+>\(([^)]*)\)/.exec(DRAW_SHADER)?.[1]?.split(', ') ?? [];
  assert.equal(table.length, PARTS.length);
  PARTS.forEach((part, index) => {
    const surface = PART_SURFACES[part];
    if (OWN_ROCK.has(part)) return assert.equal(table[index], 'NO_SURFACE', part);
    assert.ok(surface, `${part} wears a surface`);
    assert.equal(table[index], `${surfaceLayer(surface)}u`, part);
  });
});

test('the city’s plain colours wear their surfaces: gilt, wrought iron, bone, and every cloth its weave', () => {
  assert.deepEqual(
    PLAIN_SURFACES,
    Object.fromEntries([
      ['gold', 'gilt'],
      ['iron', 'iron'],
      ['bone', 'bone'],
      ...Object.keys(CLOTH_COLOURS).map((cloth) => [cloth, 'weave']),
    ]),
  );
  assert.equal(SURFACES.weave[0], 1025);
});

test('every forged prop’s plain swatch is painted as its material in its own colour, never one colour throughout', () => {
  const swatches = new Map<string, string>();
  for (const [id, prop] of Object.entries(props as Readonly<Record<string, { looks?: readonly number[][] }>>))
    for (const [archive, record] of prop.looks ?? []) if (archive <= 1) swatches.set(`${archive}.${record}`, id);
  assert.ok(swatches.size > 10, `${swatches.size} swatches`);
  let measured = 0;
  for (const [swatch, id] of swatches) {
    const [archive, record] = swatch.split('.').map(Number);
    const picture = swatchPicture(archive, record);
    assert.ok(picture, `${id}'s ${swatch} is painted`);
    const index = (archive === 1 ? 128 : 0) + record;
    const surface = swatchSurface(archive, record);
    const own = [0, 1, 2].map((channel) => PALETTE_RGB[index * 3 + channel]);
    const texels = picture.width * picture.height;
    let sum = 0;
    let square = 0;
    for (let texel = 0; texel < texels; texel++) {
      const light = picture.rgba[texel * 4] + picture.rgba[texel * 4 + 1] + picture.rgba[texel * 4 + 2];
      sum += light;
      square += light * light;
      // a stone's own flecks never stain the swatch: each texel is the swatch's colour, lighter or darker
      if (detailOf(surface) !== 'colour')
        for (const [one, other] of [
          [0, 1],
          [1, 2],
        ])
          assert.ok(
            Math.abs(picture.rgba[texel * 4 + one] * own[other] - picture.rgba[texel * 4 + other] * own[one]) <=
              Math.max(own[one], own[other]),
            `${id}'s ${swatch} (${surface}) keeps its own hue, not ${picture.rgba.slice(texel * 4, texel * 4 + 3).join(',')}`,
          );
    }
    const model = propModel(props as unknown as PropTable, Number(id));
    assert.ok(model, `${id} is forged`);
    const perMetre = surfaceTexelsPerMetre(surface);
    const faces = laidAt(model, archive, record, picture.width, picture.height);
    measured += faces.length;
    for (const [across, down] of faces)
      assert.ok(
        Math.abs(across - perMetre) < 0.5 && Math.abs(down - perMetre) < 0.5,
        `${id}'s ${swatch} (${surface}) lies at ${across.toFixed(1)} x ${down.toFixed(1)} texels a metre, not ${perMetre}`,
      );
    const mean = sum / texels;
    const light = own[0] + own[1] + own[2];
    assert.ok(
      Math.abs(mean - light) < light * 0.08,
      `${id}'s ${swatch}: its colour kept, ${mean.toFixed(0)} for ${light}`,
    );
    const deviation = Math.sqrt(Math.max(0, square / texels - mean * mean)) / mean;
    assert.ok(deviation >= FLOOR * 0.8, `${id}'s ${swatch} (${surface}) is flat: ${deviation}`);
  }
  assert.ok(measured > 20, `${measured} faces measured`);
  assert.deepEqual(
    ['0.77', '0.94', '0.118', '1.42'].map((swatch) =>
      swatchSurface(...(swatch.split('.').map(Number) as [number, number])),
    ),
    ['timber', 'iron', 'stone', 'weave'],
  );
});

test('a surface is laid as the forged props lay their pictures, and the dungeons’ plain pieces wear theirs', () => {
  assert.equal(SURFACE_TEXELS_PER_METRE, TEXELS_PER_METRE);
  assert.deepEqual(DUNGEON_SURFACES, {
    wax: 'wax',
    gold: 'gilt',
    silver: 'gilt',
    blood: 'earth',
    bone: 'bone',
    shroud: 'weave',
    clay: 'clay',
    litany: 'weave',
    weighing: 'weave',
    ascent: 'weave',
    holdfast: 'weave',
  });
});

test('a prop’s faint picture is lifted about its own colour, and one that reads already is left as it is', () => {
  const grass = paintPicture(302, 2, 0, new Map());
  assert.ok(grass);
  const before = grass.rgba.slice();
  liftFaint(grass.rgba);
  const meanOf = (rgba: Uint8Array, channel: number): number =>
    rgba.reduce((sum, value, k) => (k % 4 === channel ? sum + value : sum), 0) / (rgba.length / 4);
  for (let channel = 0; channel < 3; channel++)
    assert.ok(Math.abs(meanOf(grass.rgba, channel) - meanOf(before, channel)) < 3, `channel ${channel} keeps its mean`);
  assert.notDeepEqual(grass.rgba, before, 'the grass, sd 8 of 57, lifted');
  const ironwork = paintPicture(1025, 0, 0, new Map());
  assert.ok(ironwork);
  const kept = ironwork.rgba.slice();
  liftFaint(ironwork.rgba);
  assert.deepEqual(ironwork.rgba, kept, 'the iron reads already');
});

test('a city’s stalls wear their timber lifted where faint, and the walls that wear the same picture keep it as painted', () => {
  const book = pictureBook(
    { climate: 'temperate', season: 'summer' },
    [{ archive: 364, record: 1, weight: 5, uses: new Set(['wall']) }],
    [2],
    () => ['wall'],
  );
  const timber = book.pictures[book.materials.timber];
  const wall = book.pictures[book.layerOf(364, 1)];
  assert.ok(timber && wall);
  assert.deepEqual([timber.archive, timber.record, timber.lift], [364, 1, true]);
  assert.notEqual(book.materials.timber, book.layerOf(364, 1), 'a layer of their own');
  assert.equal(wall.lift, undefined);
});

test('a picture only props wear is lifted where faint, and one a building’s walls or roof wear too stays as painted', () => {
  const uses = pictureUses({ buildings, props, roomkit } as unknown as ForgedTables);
  // the desert's turn of the picture the fixture's building 107 and the props 43500 to 43517 share, under a fifth from
  // its mean as painted: the rule, on a pairing the game's own buildings (the town's own sets) never make
  const book = pictureBook(
    { climate: 'desert', season: 'summer' },
    [{ archive: 112, record: 1, weight: 5, uses: new Set(['prop']) }],
    [2],
    (archive, record) => [...(uses.get(`${archive}.${record}`) ?? [])],
  );
  const shared = book.pictures[book.layerOf(112, 1)];
  assert.ok(shared && shared.uses.includes('wall') && shared.uses.includes('prop'), 'worn by walls and props alike');
  assert.equal(liftsFaint(shared.uses, shared.lift), false, 'the walls keep it as painted');
  const propsAlone = [...uses].find(([, named]) => [...named].every((use) => use === 'prop'));
  assert.ok(propsAlone, 'a picture only props wear');
  assert.equal(liftsFaint([...propsAlone[1]]), true, `${propsAlone[0]} lifted`);
  const timber = book.pictures[book.materials.timber];
  assert.ok(timber && liftsFaint(timber.uses, timber.lift), 'a stall’s timber lifted, a layer of its own');
});
