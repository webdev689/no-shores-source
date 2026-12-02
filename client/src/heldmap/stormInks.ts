// The storms within 30 km of the ship as the held map shades them (`farStorms.ts` gathers them from the rules' storm
// field): each a wash of grey ink over the sea, hatched with slanting strokes of rain and ringed by a broken line, as a
// chart marks foul weather. The map decides nothing of where a storm stands.
import type { Point2 } from '../overworld/ground.ts';
import type { Painter } from './mapLetters.ts';

/** A storm on the map: its middle and its radius, ink pixels. */
export interface StormInk {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

/** A storm as the sea's map is told of it: its middle and radius, world metres. */
export interface StormMark {
  readonly at: Point2;
  readonly radiusM: number;
}

/** The slate ink foul weather is marked in. */
const STORM_INK = '#4a5563';
/** How far apart its rain's strokes run, ink pixels at the lettering's scale 1. */
const STROKE_APART = 7;

/** The storms among `storms` that touch the map, in its ink (`inkOf`, world metres to ink pixels). */
export function stormInks(
  storms: readonly StormMark[],
  inkOf: (x: number, y: number) => readonly [number, number],
  ink: { readonly width: number; readonly height: number },
): StormInk[] {
  return storms.flatMap(({ at, radiusM }) => {
    const [x, y] = inkOf(at[0], at[1]);
    const radius = Math.abs(inkOf(at[0] + radiusM, at[1])[0] - x);
    const touches = x + radius >= 0 && y + radius >= 0 && x - radius <= ink.width && y - radius <= ink.height;
    return touches && radius > 0.5 ? [{ x: Math.round(x * 4) / 4, y: Math.round(y * 4) / 4, radius }] : [];
  });
}

/** Paints each storm under the lettering: its wash, its rain's strokes slanting down to the right, and its ring. */
export function paintStorms(painter: Painter, storms: readonly StormInk[], scale: number): void {
  for (const { x, y, radius } of storms) {
    painter.save();
    painter.beginPath();
    painter.arc(x, y, radius, 0, Math.PI * 2);
    painter.fillStyle = 'rgba(74, 85, 99, 0.22)';
    painter.fill();
    painter.clip();
    painter.beginPath();
    const apart = STROKE_APART * scale;
    for (let across = -radius * 2; across <= radius * 2; across += apart) {
      painter.moveTo(x + across - radius, y - radius);
      painter.lineTo(x + across - radius * 0.6, y + radius);
    }
    painter.strokeStyle = 'rgba(74, 85, 99, 0.45)';
    painter.lineWidth = 1.2 * scale;
    painter.stroke();
    painter.restore();
    painter.beginPath();
    painter.arc(x, y, radius, 0, Math.PI * 2);
    painter.setLineDash([5 * scale, 4 * scale]);
    painter.strokeStyle = STORM_INK;
    painter.lineWidth = 1.5 * scale;
    painter.stroke();
    painter.setLineDash([]);
  }
}
