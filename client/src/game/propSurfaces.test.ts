import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { paintPicture } from '../textures/picture.ts';
import { DRAWN_MATERIALS } from './eventPropsPack.ts';
import { PROP_SURFACES, PROPS_SHADER } from './eventPropsShader.ts';
import { PARTS } from '../islands/isleModules.ts';
import { DRAW_SHADER, PART_SURFACES } from '../islands/isleShader.ts';
import { MODEL_SHADER } from '../city/cityShaders.ts';
import { CLOTH_COLOURS, COLOUR_LAYERS, pictureBook } from '../city/pictures.ts';
import props from '../../../content/forged/props.json' with { type: 'json' };
import { PALETTE_RGB } from '../textures/palette.ts';
import {
  asDetail,
  DETAIL_CONTRAST,
  liftFaint,
  QUIET_CONTRAST,
  DETAIL_MIDDLE,
  SURFACE_TEXELS_PER_METRE,
  swatchPicture,
  swatchSurface,
} from '../textures/surfaceList.ts';
import { TEXELS_PER_METRE } from '../models/parts.ts';
import { DUNGEON_SHADER } from './dungeonShaders.ts';
import { SURFACE_NAMES, SURFACE_PICTURES, SURFACES, surfaceLayer } from '../city/surfaces.ts';

const digest = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex').slice(0, 16);

/** The props' own surfaces, archive 1025, as the painter gives them in Node: the first 16 hex digits of the SHA-256 of
 *  each record's RGBA. */
const OWN_SURFACES: readonly string[] = [
  'iron 7b265b454c1f3a39',
  'bone 3dcbfcdbc852e184',
  'weave d76f0ce1e6b40c8c',
  'wax e34e382ac44f454b',
  'clay 097124474931fe7b',
  'bark 071da781e24aa348',
  'lime da31fe34751a93d4',
  'dressed 45d3094b16f56991',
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
  assert.ok(/surface_cast\(layer, in\.local \* scale/.test(PROPS_SHADER), 'cast on the module as it is scaled');
});

test('every part of the islands’ modules wears its surface but the rock and the ember, laid by the kit’s uv', () => {
  const table = /const SURFACE_OF = array<u32, \d+>\(([^)]*)\)/.exec(DRAW_SHADER)?.[1]?.split(', ') ?? [];
  assert.equal(table.length, PARTS.length);
  PARTS.forEach((part, index) => {
    const surface = PART_SURFACES[part];
    if (OWN_ROCK.has(part)) return assert.equal(table[index], 'NO_SURFACE', part);
    assert.ok(surface, `${part} wears a surface`);
    assert.equal(table[index], `${surfaceLayer(surface)}u`, part);
  });
  assert.ok(DRAW_SHADER.includes('surface_metric(layer, surface.uv'));
});

test('the city’s plain colours wear their surfaces: gilt, wrought iron, bone, and every cloth its weave', () => {
  const colourOf = /fn colour_of[^]*?\n}\n/.exec(MODEL_SHADER)?.[0] ?? '';
  const caseOf = (layer: number): string => new RegExp(`case ${layer}u: \\{[^\\n]*`).exec(colourOf)?.[0] ?? '';
  const block = (name: string): string =>
    /case [A-Z]+: \{[^]*?\n {4}\}/g.exec(colourOf.slice(colourOf.indexOf(`case ${name}:`)))?.[0] ?? '';
  assert.ok(block('GOLD').includes('plain_surface(GILT)'));
  assert.ok(block('IRON').includes('plain_surface(WROUGHT)'));
  assert.ok(block('BONE').includes('plain_surface(BONE_SURFACE)'));
  for (const cloth of Object.keys(CLOTH_COLOURS) as (keyof typeof CLOTH_COLOURS)[])
    assert.ok(caseOf(COLOUR_LAYERS[cloth]).includes('plain_surface(WEAVE)'), cloth);
  assert.equal(SURFACES.weave[0], 1025);
});

test('every forged prop’s plain swatch is painted as its material in its own colour, never one colour throughout', () => {
  const swatches = new Map<string, string>();
  for (const [id, prop] of Object.entries(props as Readonly<Record<string, { looks?: readonly number[][] }>>))
    for (const [archive, record] of prop.looks ?? []) if (archive <= 1) swatches.set(`${archive}.${record}`, id);
  assert.ok(swatches.size > 10, `${swatches.size} swatches`);
  for (const [swatch, id] of swatches) {
    const [archive, record] = swatch.split('.').map(Number);
    const picture = swatchPicture(archive, record);
    assert.ok(picture, `${id}'s ${swatch} is painted`);
    const index = (archive === 1 ? 128 : 0) + record;
    const texels = picture.width * picture.height;
    let sum = 0;
    let square = 0;
    for (let texel = 0; texel < texels; texel++) {
      const light = picture.rgba[texel * 4] + picture.rgba[texel * 4 + 1] + picture.rgba[texel * 4 + 2];
      sum += light;
      square += light * light;
    }
    const mean = sum / texels;
    const own = PALETTE_RGB[index * 3] + PALETTE_RGB[index * 3 + 1] + PALETTE_RGB[index * 3 + 2];
    assert.ok(Math.abs(mean - own) < own * 0.08, `${id}'s ${swatch}: its colour kept, ${mean.toFixed(0)} for ${own}`);
    const deviation = Math.sqrt(Math.max(0, square / texels - mean * mean)) / mean;
    assert.ok(deviation >= FLOOR * 0.8, `${id}'s ${swatch} (${swatchSurface(archive, record)}) is flat: ${deviation}`);
  }
  assert.deepEqual(
    ['0.77', '0.94', '0.118', '1.42'].map((swatch) =>
      swatchSurface(...(swatch.split('.').map(Number) as [number, number])),
    ),
    ['timber', 'iron', 'stone', 'weave'],
  );
});

test('a surface is laid as the forged props lay their pictures, and the dungeons’ plain pieces wear theirs', () => {
  assert.equal(SURFACE_TEXELS_PER_METRE, TEXELS_PER_METRE);
  for (const [layer, surface] of [
    ['WAX', 'WAX'],
    ['GOLD', 'GILT'],
    ['BLOOD', 'BLOOD'],
    ['BONE', 'BONE'],
    ['SHROUD', 'SHROUD'],
    ['CLAY', 'CLAY'],
  ])
    assert.ok(
      DUNGEON_SHADER.includes(
        `if layer == ${layer}_LAYER {\n    return vec4f(${layer} * surface_cast(${surface}_SURFACE`,
      ),
      layer,
    );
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
