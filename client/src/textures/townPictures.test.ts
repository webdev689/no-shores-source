import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { SNOW_FADE_M } from '../groundGrain.ts';
import { SNOWED_SETS, snowedArchive } from './climate.ts';
import { PALETTE_RGB } from './palette.ts';
import { paintPicture, pictureSize, summerOf, windowFrameOf, type Picture } from './picture.ts';
import { testUses as uses, townBuildings } from './fixtures.test.ts';

const digest = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex').slice(0, 16);
const colourAt = (bytes: Uint8Array, offset: number): number =>
  (bytes[offset] << 16) | (bytes[offset + 1] << 8) | bytes[offset + 2];
/** The palette's colours but index 0, a record's clear texel. */
const drawable = new Set(Array.from({ length: 255 }, (_index, k) => colourAt(PALETTE_RGB, (k + 1) * 3)));

const painted = new Map<string, Picture>();
/** A picture, painted once for all the tests here. */
function paint(archive: number, record: number): Picture {
  const key = `${archive}.${record}`;
  const picture = painted.get(key) ?? paintPicture(archive, record, 0, uses);
  assert.ok(picture, `${key} is painted`);
  painted.set(key, picture);
  return picture;
}

/** Every picture the town's buildings wear, and the roofs' snowed twins, as `archive.record`. */
const worn = new Set<string>();
for (const building of Object.values(townBuildings()))
  for (const look of [...building.walls, ...building.roofs, building.glass, building.doorLook])
    if (look) worn.add(`${look[0]}.${look[1]}`);
const town = [...worn]
  .map((key) => key.split('.').map(Number))
  .flatMap(([archive, record]) => {
    const twin = snowedArchive(archive, 0, 0);
    return twin === archive
      ? [[archive, record]]
      : [
          [archive, record],
          [twin, record],
        ];
  })
  .sort((a, b) => a[0] - b[0] || a[1] - b[1]);

/** [archive, record, the first 16 hex digits of the SHA-256 of the picture's RGBA and of its glass]: every picture the
 *  town wears and the roofs' snowed twins, as the painter gives them in Node. */
// prettier-ignore
const TOWN_PICTURES: readonly (readonly [number, number, string, string | null])[] = [
  [1060, 0, '769ec573cfa0ade6', null], [1060, 1, 'fd7c5238bfe970c3', null],
  [1060, 3, 'ea0bdda318c5ea24', 'a6a450dd46a1c662'], [1061, 0, 'e36b84b36331a510', null],
  [1061, 1, 'a9eb63080e07558d', null], [1061, 3, 'e6179983bb3c8370', '01cd1e613be39b7d'],
  [1063, 0, '173c393792bc4fdc', null],
  [1063, 1, '8b91dea5a8b7e841', null], [1063, 3, '5e6c1fd95d31216b', 'a6a450dd46a1c662'],
  [1064, 0, '6121aaf1aebc11d6', null], [1064, 1, '92fd24b178eb9381', null],
  [1064, 3, '132a90253d266932', 'a6a450dd46a1c662'], [1065, 0, '9dbb3b952d507310', null],
  [1065, 1, 'b0c98bbfb7c7f9cb', null], [1065, 3, '309992b90febe0ab', '5397b2db9e5ab619'],
  [1066, 0, '95f589e26a6c8c22', null], [1066, 1, '815dfa718b3293b2', null],
  [1066, 3, '275bed7d3d12154d', '01cd1e613be39b7d'], [1067, 0, '08847ca59a9e291c', null],
  [1067, 1, '981a3a23bda473f7', null], [1067, 3, '7388265026e3172e', 'd1fa7eeb736d96a6'],
  [1069, 0, '3dcefb4aea17582e', null], [1069, 1, 'bf4ff9044bd9c67e', null],
  [1069, 2, 'c8755c1cce7bd0b3', null], [1069, 3, 'd91bfc1b25a6c2f0', null],
  [1074, 0, 'd9857e6cd4cfefc2', null], [1074, 1, '5a524c2eae5f93a8', null],
  [1074, 2, 'a61f0cc22644fcd3', null], [1074, 3, '99c76557603bf4ff', null],
  [1569, 0, '5671025363061cbe', null], [1569, 1, '56a65f8636490e1c', null],
  [1569, 2, 'fd60af4e9cc032fe', null], [1569, 3, '517c3987331d14b4', null],
];

test("the town wears 29 pictures, and the roofs' 4 snowed twins", () => {
  assert.equal(town.length, 33, `${town.length} pictures: the wall sets' 21, 4 roofs, 4 doors and the roofs' 4 twins`);
});

// one test an archive, each a fraction of a second
for (const archive of new Set(town.map(([set]) => set)))
  test(`archive ${archive} is pinned: each record its size, opaque, in the palette, the same bytes`, () => {
    const records = town.filter(([set]) => set === archive);
    const pins = records.map(([, record]) => {
      const picture = paint(archive, record);
      const size = pictureSize(archive, record);
      assert.deepEqual([picture.width, picture.height], [size?.width, size?.height], `${archive}.${record}'s size`);
      for (let offset = 0; offset < picture.rgba.length; offset += 4) {
        assert.equal(picture.rgba[offset + 3], 255, `${archive}.${record} is opaque`);
        assert.ok(drawable.has(colourAt(picture.rgba, offset)), `${archive}.${record} keeps to the palette`);
      }
      return [archive, record, digest(picture.rgba), picture.glass ? digest(picture.glass) : null] as const;
    });
    assert.deepEqual(
      pins,
      TOWN_PICTURES.filter(([set]) => set === archive),
    );
  });

test("each town window's glass stands inside its frame", () => {
  let checked = 0;
  for (const [archive, record] of town) {
    const picture = paint(archive, record);
    const window = record === 3 && (summerOf(archive) ?? archive) <= 1067;
    assert.equal(picture.glass !== null, window, `${archive}.${record}: glazed only where it is a wall set's window`);
    if (!picture.glass) continue;
    const box = windowFrameOf(archive, record);
    assert.ok(box, `${archive}.${record} has a window`);
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
    picture.glass.forEach((pane, texel) => {
      if (!pane) return;
      const [x, y] = [texel % picture.width, Math.floor(texel / picture.width)];
      [left, top, right, bottom] = [
        Math.min(left, x),
        Math.min(top, y),
        Math.max(right, x + 1),
        Math.max(bottom, y + 1),
      ];
    });
    const inside = [left - box[0], top - box[1], box[2] - right, box[3] - bottom];
    assert.ok(
      inside.every((margin) => margin >= 0 && margin <= 2),
      `${archive}.${record}: glass in ${box.join(',')}`,
    );
    checked++;
  }
  assert.equal(checked, 7, 'the seven wall sets');
});

test("the roofs' snowed twin is the roofs with snow over nearly all of them, the walls and doors take none", () => {
  assert.deepEqual(SNOWED_SETS, [1069], 'the roofs alone');
  const twin = snowedArchive(1069, 0, 0);
  assert.equal(twin, 1569, 'in a range of its own');
  assert.equal(summerOf(twin), 1069, `${twin} is 1069 snowed`);
  for (const record of [0, 1, 2, 3]) {
    assert.deepEqual(pictureSize(twin, record), pictureSize(1069, record), `${twin}.${record} keeps 1069's size`);
    const [from, to] = [paint(1069, record), paint(twin, record)];
    let n = 0;
    let lift = 0;
    for (let offset = 0; offset < from.rgba.length; offset += 4)
      if (colourAt(from.rgba, offset) !== colourAt(to.rgba, offset)) {
        n++;
        for (let channel = 0; channel < 3; channel++)
          lift += (to.rgba[offset + channel] - from.rgba[offset + channel]) / 3;
      }
    const share = n / (from.rgba.length / 4);
    assert.ok(share > 0.6, `${twin}.${record}: snow over ${share.toFixed(3)} of it`);
    assert.ok(lift / n > 20, `${twin}.${record}: lighter where the snow lies (${(lift / n).toFixed(1)})`);
  }
  assert.ok(uses.get('1569.0')?.has('roof'), 'the uses carry the roofs to their twin, as to a winter turn');
  for (const set of [1060, 1061, 1063, 1064, 1065, 1066, 1067, 1074]) {
    assert.equal(snowedArchive(set, 3000, 1200), set, `${set} keeps itself on snowy ground`);
    assert.equal(pictureSize(set + 500, 0), null, `${set} has no twin`);
  }
  assert.equal(snowedArchive(312, 0, 0), 312, "nor Daggerfall's sets");
});

test("a town's roofs take their snowed twin where their ground lies at least half under the land's snow", () => {
  // The land fades its snow in over the SNOW_FADE_M below its snow line (smoothstep), so it is half at the middle.
  const half = 1200 - SNOW_FADE_M / 2;
  assert.equal(snowedArchive(1069, half - 0.01, 1200), 1069, 'below half its snow');
  assert.equal(snowedArchive(1069, half, 1200), 1569, 'at half');
  assert.equal(snowedArchive(1069, 3000, 1200), 1569, 'high above the line');
  assert.equal(snowedArchive(1060, 3000, 1200), 1060, 'a wall set on snowy ground keeps itself');
  assert.equal(snowedArchive(1069, 9000, Infinity), 1069, "where the land's snow line is never reached");
});

test("the wall sets' unworn third record is catalogued nowhere and paints nothing", () => {
  for (const set of [1060, 1061, 1063, 1064, 1065, 1066, 1067]) {
    assert.ok(![...worn].includes(`${set}.2`), `no building wears ${set}.2`);
    assert.equal(pictureSize(set, 2), null);
    assert.equal(paintPicture(set, 2, 0, uses), null);
    assert.ok(pictureSize(set, 3), `${set}'s window stays record 3`);
  }
});

test("the town's slate roof reads a dark blue-grey, lighter than near-black and darker than a plastered wall", () => {
  const mean = (archive: number, record: number) => {
    const { rgba } = paint(archive, record);
    const sum = [0, 0, 0];
    for (let offset = 0; offset < rgba.length; offset += 4)
      for (let channel = 0; channel < 3; channel++) sum[channel] += rgba[offset + channel]!;
    return sum.map((value) => value / (rgba.length / 4));
  };
  const [slate, plaster] = [mean(1069, 0), mean(1060, 0)];
  const [red, green, blue] = slate as [number, number, number];
  assert.ok(
    Math.min(red, green, blue) > 70 && Math.max(red, green, blue) < 110,
    `slate's mean ${slate.map(Math.round)}`,
  );
  assert.ok(blue >= red && blue - red < 15, `grey, a little blue: ${slate.map(Math.round)}`);
  assert.ok(
    plaster.every((value, channel) => value > (slate[channel] ?? 0) + 20),
    'darker than plaster',
  );
});
