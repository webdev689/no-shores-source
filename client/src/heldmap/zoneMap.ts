// A patrol zone's map as its landing zones are chosen on it from the island's tiles: the held map on land, its sheet
// (`landSheetOf`) painted as the gauntlets hold it (`paintLand`) on the same parchment, lying flat in the panel; with
// no table and none of its marks but the landing zones, each named where it stands, the lit one ringed in the route's
// red-brown (`zoneRing`) as the held map rings what a quest asks of the player.
import type { ForgeStore } from '../forge/store.ts';
import type { Strip } from '../forge/compose.ts';
import type { Point2 } from '../overworld/ground.ts';
import { INK_INSET, type Rect, SHEET, SPRITE, type View } from './heldMapLaw.ts';
import { GLYPH_HALF } from './landGlyphs.ts';
import { paintLand } from './landLetters.ts';
import type { LandSheet } from './landSheet.ts';
import { letterScale } from './mapLayout.ts';
import { PARCHMENT, type Painter, ROUTE } from './mapLetters.ts';

/** The forge's painting the parchment is cut from, as the held map reads it with the gauntlets (heldMap.ts). */
const PARCHMENT_PATH = '@art/held-map-forge-sheet.png';
/** The parchment's width over its height. */
export const PARCHMENT_WIDE = ((SHEET.x1 - SHEET.x0) * SPRITE.width) / ((SHEET.y1 - SHEET.y0) * SPRITE.height);
/** The share of the map's width and height left round the zone's ring, so its edge stands clear of the torn one. */
const ROUND_RING = 0.05;
/** The lit zone's ring round its glyph's middle, and its line, units. */
const LIT_RING = GLYPH_HALF + 4;
const LIT_LINE = 1.8;

/** A landing zone where the zone's sheet has it: its name and its point, the sheet's metres. */
export interface SheetZone {
  readonly name: string;
  readonly at: Point2;
}

/** What a painter of the zone's map does past the held map's own: lays the parchment, or its tone, under the ink. */
export type ZonePainter = Painter &
  Pick<OffscreenCanvasRenderingContext2D, 'drawImage' | 'fillRect'> & {
    globalCompositeOperation: GlobalCompositeOperation;
  };

/** The parchment from `store`, cut from the forge's painting at its sheet: null until it has come, or where the forge
 *  has none. Asked for once. */
export function parchmentOf(store: Pick<ForgeStore, 'strip'>): () => OffscreenCanvas | null {
  let cut: OffscreenCanvas | null = null;
  let asked = false;
  return () => {
    if (!asked) {
      asked = true;
      store
        .strip(PARCHMENT_PATH)
        .then((strip) => void (cut = strip && cutSheet(strip)))
        .catch((why: unknown) => console.warn('the held map’s parchment could not be read:', why));
    }
    return cut;
  };
}

/** The parchment cut from the forge's painting `strip`, at its own pixels. */
function cutSheet(strip: Strip): OffscreenCanvas | null {
  const whole = new OffscreenCanvas(strip.width, strip.height);
  const [x, y] = [Math.round(SHEET.x0 * strip.width), Math.round(SHEET.y0 * strip.height)];
  const [width, height] = [Math.round(SHEET.x1 * strip.width) - x, Math.round(SHEET.y1 * strip.height) - y];
  const sheet = new OffscreenCanvas(width, height);
  const [painted, cut] = [whole.getContext('2d'), sheet.getContext('2d')];
  if (!painted || !cut) return null;
  painted.putImageData(new ImageData(new Uint8ClampedArray(strip.data), strip.width, strip.height), 0, 0);
  cut.drawImage(whole, x, y, width, height, 0, 0, width, height);
  return sheet;
}

/** The map on a parchment `width` by `height`, its torn edge left bare as the held map leaves it. */
export function zoneInk(width: number, height: number): Rect {
  const [x, y] = [INK_INSET * width, INK_INSET * height];
  return { x, y, width: width - 2 * x, height: height - 2 * y };
}

/** The view of `sheet` holding its ring whole in `ink`, a little room round it, its middle in the map's; the whole
 *  sheet where it has no ring. */
export function zoneView(sheet: LandSheet, ink: { readonly width: number; readonly height: number }): View {
  const corners: readonly Point2[] =
    sheet.ring.length > 2
      ? sheet.ring
      : [
          [0, 0],
          [sheet.width, sheet.height],
        ];
  const [eastings, southings] = [corners.map((point) => point[0]), corners.map((point) => point[1])];
  const [west, north] = [Math.min(...eastings), Math.min(...southings)];
  const [east, south] = [Math.max(...eastings), Math.max(...southings)];
  const room = 1 - 2 * ROUND_RING;
  const scale = Math.min(
    (ink.width * room) / Math.max(east - west, 1),
    (ink.height * room) / Math.max(south - north, 1),
  );
  const [middleX, middleY] = [(west + east) / 2, (north + south) / 2];
  return { left: middleX - ink.width / 2 / scale, top: middleY - ink.height / 2 / scale, scale };
}

/** The zone's sheet as its landing map shows it: its landing zones its only marks and names, each named beside its
 *  mark. */
export function zoneSheet(sheet: LandSheet, zones: readonly SheetZone[]): LandSheet {
  return {
    ...sheet,
    places: zones.map((zone) => ({ name: zone.name, at: zone.at, near: true })),
    marks: zones.map((zone) => ({ glyph: 'landing', at: zone.at, word: 'Landing zone' })),
  };
}

/** Where a point of the sheet (its metres) stands on the parchment, from its top-left. */
export function onParchment(view: View, ink: Rect, [x, y]: Point2): Point2 {
  return [ink.x + (x - view.left) * view.scale, ink.y + (y - view.top) * view.scale];
}

/** Paints the zone's map, `size` pixels for a parchment `css` wide and high: `sheet` with only `zones`, as the held
 *  map paints the land with its table hidden, and under it all the parchment (the tone of its paper before the forge's
 *  has come). */
export function paintZoneMap(
  painter: ZonePainter,
  size: { readonly width: number; readonly height: number },
  css: { readonly width: number; readonly height: number },
  [sheet, zones]: readonly [LandSheet, readonly SheetZone[]],
  parchment: OffscreenCanvas | null,
): void {
  const dpr = size.width / css.width;
  const ink = zoneInk(css.width, css.height);
  const view = zoneView(sheet, ink);
  const painting = { view, ink, scale: letterScale(ink), covers: [], table: null, player: null, legend: false };
  paintLand(painter, size, ink, dpr, { ...painting, sheet: zoneSheet(sheet, zones) });
  // The parchment goes under the ink, as the held map lays its words over it.
  painter.setTransform(1, 0, 0, 1, 0, 0);
  painter.globalCompositeOperation = 'destination-over';
  if (parchment) painter.drawImage(parchment, 0, 0, size.width, size.height);
  else {
    painter.fillStyle = PARCHMENT;
    painter.fillRect(0, 0, size.width, size.height);
  }
  painter.globalCompositeOperation = 'source-over';
}

/** The ring round the lit zone on a map `ink` high, a picture of its own laid over the map so lighting another zone
 *  paints the map no more: its side, pixels, and how to paint it on a picture `width` pixels across. */
export function zoneRing(ink: { readonly height: number }): {
  readonly side: number;
  readonly paint: (painter: Painter, width: number) => void;
} {
  const scale = letterScale(ink);
  const [radius, line] = [LIT_RING * scale, LIT_LINE * scale];
  const side = Math.ceil(2 * (radius + line));
  const paint = (painter: Painter, width: number) => {
    const dpr = width / side;
    painter.setTransform(dpr, 0, 0, dpr, 0, 0);
    painter.beginPath();
    painter.arc(side / 2, side / 2, radius, 0, 2 * Math.PI);
    painter.strokeStyle = ROUTE;
    painter.lineWidth = line;
    painter.stroke();
  };
  return { side, paint };
}
