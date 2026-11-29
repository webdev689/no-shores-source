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
  zoneRing,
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

test('the landing map is painted as the held map paints the land, with no table, the parchment under it at its own pixels', () => {
  /** How each fill of the whole picture laid itself over what was there, and the transform it was laid in. */
  const under: { readonly mode: string; readonly transform: unknown }[] = [];
  const sheetOf = (parchment: OffscreenCanvas | null) => {
    const recorded = recorder();
    const size = { width: CSS.width * 2, height: CSS.height * 2 };
    const painter = recorded.painter as ZonePainter;
    let transform: unknown = null;
    const heard = new Proxy(painter, {
      get: (target, key) => {
        if (key === 'setTransform')
          return (...args: Parameters<ZonePainter['setTransform']>) => {
            transform = args;
            target.setTransform(...args);
          };
        if (key !== 'drawImage' && key !== 'fillRect') return target[key as keyof ZonePainter];
        return (...args: unknown[]) => {
          under.push({ mode: String(target.globalCompositeOperation), transform });
          (target[key] as (...given: unknown[]) => void)(...args);
        };
      },
      set: (target, key, value) => Reflect.set(target, key, value),
    });
    paintZoneMap(heard, size, CSS, [SHEET, ZONES], parchment);
    return { ...recorded, size };
  };
  const { calls, texts, size } = sheetOf(null);
  const words = texts();
  for (const zone of ZONES) assert.ok(words.includes(zone.name), `${zone.name} is lettered`);
  for (const word of ['Saltgrass Downs', 'Saltgrass', 'Moorhold', 'Landing zone', 'Track', 'Foes'])
    assert.ok(!words.includes(word), `no ${word}: no table and no other place`);
  // Under it all, its paper's tone before the parchment has come, and the parchment once it has, each over the whole
  // picture at its own pixels.
  const last = calls.at(-1);
  assert.deepEqual([last?.name, last?.fillStyle, last?.args], ['fillRect', PARCHMENT, [0, 0, size.width, size.height]]);
  const parchment = {} as OffscreenCanvas;
  const laid = sheetOf(parchment).calls.at(-1);
  assert.deepEqual([laid?.name, laid?.args], ['drawImage', [parchment, 0, 0, size.width, size.height]]);
  const plain = [1, 0, 0, 1, 0, 0];
  assert.deepEqual(under, [
    { mode: 'destination-over', transform: plain },
    { mode: 'destination-over', transform: plain },
  ]);
});

test('the lit zone’s ring is a picture of its own, ringed in the route’s red-brown round its middle', () => {
  const ink = zoneInk(CSS.width, CSS.height);
  const ring = zoneRing(ink);
  const { painter, calls } = recorder();
  ring.paint(painter, ring.side * 2);
  const [arc] = calls.filter((call) => call.name === 'arc');
  assert.deepEqual(arc?.args.slice(0, 2), [ring.side / 2, ring.side / 2], 'at its middle');
  assert.ok(Number(arc?.args[2]) < ring.side / 2, 'whole inside it');
  assert.deepEqual(calls.find((call) => call.name === 'setTransform')?.args, [2, 0, 0, 2, 0, 0], 'at its own pixels');
  assert.equal(calls.find((call) => call.name === 'stroke')?.strokeStyle, ROUTE);
});
