import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { LandSheet } from './landSheet.ts';
import { PARCHMENT, ROUTE } from './mapLetters.ts';
import { recorder } from './painterForTests.ts';
import {
  onParchment,
  paintZoneMap,
  PARCHMENT_WIDE,
  type ZonePainter,
  zoneInk,
  zoneSheet,
  zoneView,
} from './zoneMap.ts';

/** A patrol zone's sheet as the held map reads it: a ring 1000 m by 600 m inside a sheet 40 m larger each way, its
 *  places named, its sites marked, and its three landing zones. */
const SHEET: LandSheet = {
  name: 'Saltgrass Downs',
  origin: [5000, 8000],
  width: 1080,
  height: 680,
  sea: [],
  coast: [],
  relief: [],
  index: [],
  rivers: [],
  grounds: [],
  walks: [],
  paths: [
    {
      track: true,
      width: 4.5,
      points: [
        [100, 340],
        [980, 340],
      ],
    },
  ],
  standing: [],
  low: [],
  overhead: [],
  plants: [],
  ring: [
    [40, 40],
    [1040, 40],
    [1040, 640],
    [40, 640],
  ],
  places: [
    { name: 'Saltgrass', at: [500, 300] },
    { name: 'Moorhold', at: [800, 200] },
  ],
  marks: [
    { glyph: 'foes', at: [800, 200], word: 'Foes' },
    { glyph: 'beacon', at: [520, 320], word: 'Patrol beacon' },
    { glyph: 'landing', at: [1000, 350], word: 'Landing zone' },
  ],
  landings: [
    { name: 'Shingle Landing', at: [1000, 350] },
    { name: 'The Sunken Gate', at: [300, 100] },
    { name: 'Hollow Coven', at: [300, 600] },
  ],
};
const ZONES = SHEET.landings ?? [];
const CSS = { width: 900, height: Math.round(900 / PARCHMENT_WIDE) };

test('the landing map keeps of the held map’s marks and names only the landing zones, each named by its mark', () => {
  const shown = zoneSheet(SHEET, ZONES);
  assert.deepEqual(
    shown.marks.map((mark) => [mark.glyph, ...mark.at]),
    ZONES.map((zone) => ['landing', ...zone.at]),
  );
  assert.deepEqual(
    shown.places,
    ZONES.map((zone) => ({ name: zone.name, at: zone.at, near: true })),
  );
  assert.deepEqual(shown.paths, SHEET.paths, 'the land itself is the held map’s');
});

test('the map holds the zone’s ring whole inside the parchment’s torn edge, with room round it', () => {
  const ink = zoneInk(CSS.width, CSS.height);
  assert.ok(ink.x > 20 && ink.y > 10 && ink.x + ink.width < CSS.width && ink.y + ink.height < CSS.height);
  const view = zoneView(SHEET, ink);
  const placed = SHEET.ring.map((corner) => onParchment(view, ink, corner));
  for (const [x, y] of placed) {
    assert.ok(x >= ink.x + 0.04 * ink.width && x <= ink.x + 0.96 * ink.width, `${x} across`);
    assert.ok(y >= ink.y + 0.04 * ink.height && y <= ink.y + 0.96 * ink.height, `${y} down`);
  }
  const across = Math.max(...placed.map(([x]) => x)) - Math.min(...placed.map(([x]) => x));
  const down = Math.max(...placed.map(([, y]) => y)) - Math.min(...placed.map(([, y]) => y));
  assert.ok(across > 0.85 * ink.width || down > 0.85 * ink.height, 'and as large as it fits');
});

test('the landing map is painted as the held map paints the land, with no table, the lit zone ringed, the parchment under it', () => {
  /** What was painted, and how each fill of the whole picture laid itself over what was there. */
  const under: string[] = [];
  const sheetOf = (parchment: OffscreenCanvas | null) => {
    const recorded = recorder();
    const size = { width: CSS.width * 2, height: CSS.height * 2 };
    const painter = recorded.painter as ZonePainter;
    const heard = new Proxy(painter, {
      get: (target, key) =>
        key === 'drawImage' || key === 'fillRect'
          ? (...args: unknown[]) => {
              under.push(String(target.globalCompositeOperation));
              (target[key] as (...given: unknown[]) => void)(...args);
            }
          : target[key as keyof ZonePainter],
      set: (target, key, value) => Reflect.set(target, key, value),
    });
    paintZoneMap(heard, size, CSS, [SHEET, ZONES], 1, parchment);
    return recorded;
  };
  const { calls, texts } = sheetOf(null);
  const words = texts();
  for (const zone of ZONES) assert.ok(words.includes(zone.name), `${zone.name} is lettered`);
  for (const word of ['Saltgrass Downs', 'Saltgrass', 'Moorhold', 'Landing zone', 'Track', 'Foes'])
    assert.ok(!words.includes(word), `no ${word}: no table and no other place`);
  // The lit zone is ringed in the route's red-brown, at its place on the parchment.
  const ink = zoneInk(CSS.width, CSS.height);
  const [x, y] = onParchment(zoneView(SHEET, ink), ink, ZONES[1]?.at ?? [0, 0]);
  const ring = calls.find(
    (call) =>
      call.name === 'arc' && Math.abs(Number(call.args[0]) - x) < 1e-6 && Math.abs(Number(call.args[1]) - y) < 1e-6,
  );
  assert.ok(ring, 'a ring at the lit zone');
  const stroked = calls.slice(calls.indexOf(ring)).find((call) => call.name === 'stroke');
  assert.equal(stroked?.strokeStyle, ROUTE);
  // Under it all, its paper's tone before the parchment has come, and the parchment once it has.
  const last = calls.at(-1);
  assert.equal(last?.name, 'fillRect');
  assert.equal(last?.fillStyle, PARCHMENT);
  const parchment = {} as OffscreenCanvas;
  const laid = sheetOf(parchment).calls.at(-1);
  assert.equal(laid?.name, 'drawImage');
  assert.equal(laid?.args[0], parchment);
  assert.deepEqual(under, ['destination-over', 'destination-over'], 'each laid under the ink, never over it');
});
