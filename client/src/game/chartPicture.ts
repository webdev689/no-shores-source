// A chart opened: the picture of the island it marks, drawn as the held map's own chart is (its parchment and its
// iron-gall ink, mapKey.ts and mapLetters.ts), the coast its seed builds through the room module (`plan_json`, the same
// island the sea stands) with the shallows hatched round it, the X where its cache is buried in the route's red, a
// compass rose and the words. Old maps lie: a wrong chart's picture is drawn as a true one's.
import { FACE, INK } from '../heldmap/mapKey.ts';
import { LIGHT_INK, PARCHMENT, ROUTE } from '../heldmap/mapLetters.ts';
import { type IslePlan, readIslePlan } from '../islands/islePlan.ts';
import type { IslePlanner } from './isles.ts';

/** The picture's side, its units, and how far from its middle the coast's farthest reach is drawn. */
const SIDE = 200;
const COAST_REACH = 68;
/** The climate a chart's island is built in for its picture: its coast is its seed's alone, whatever the climate. */
const CHART_CLIMATE = 'woodland';
/** What a chart says of what it marks. */
export const CHART_WORDS = 'A buried cache';

const pictures = new Map<string, string | null>();
let planner: IslePlanner | null = null;

/** Builds charts' islands with the page's planner (`Isles`), the first one given. */
export function chartPlanner(next: IslePlanner): void {
  planner ??= next;
}

/** A chart's picture as SVG text, by its island's seed; null while its island is still being built, or with no planner
 *  (the page alone, before the sea). Asked once a seed. */
export function chartSvg(seed: string): string | null {
  if (pictures.has(seed)) return pictures.get(seed) ?? null;
  pictures.set(seed, null);
  void planner?.(seed, CHART_CLIMATE, [0, 0])
    .then((built) => {
      if (built) pictures.set(seed, drawChart(readIslePlan(built.json), seed));
    })
    .catch((error: unknown) => console.warn(`chart ${seed} could not be drawn:`, error));
  return null;
}

/** A number in [0, 1) from the seed and a salt, for the stains and the rose's lean: the same each time. */
function seeded(seed: string, salt: number): number {
  let hash = 2166136261 ^ salt;
  for (const letter of seed) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  return ((hash >>> 0) % 10_000) / 10_000;
}

/** The chart's picture as SVG text: `plan`'s coast in its own frame (x east, y south) scaled to fit, the X at its
 *  cache. */
export function drawChart(plan: Pick<IslePlan, 'ring' | 'cache' | 'reach'>, seed: string): string {
  const scale = COAST_REACH / Math.max(1, plan.reach);
  const middle = SIDE / 2;
  const onChart = ([x, y]: readonly [number, number]) => [middle + x * scale, middle - 6 + y * scale] as const;
  const coast = plan.ring
    .map((point) =>
      onChart(point)
        .map((value) => value.toFixed(1))
        .join(','),
    )
    .join(' ');
  const [crossX, crossY] = onChart(plan.cache);
  const hatch = Array.from({ length: 19 }, (unused, line) => {
    const y = 10 + line * 10;
    return `<line x1="8" y1="${y}" x2="${SIDE - 8}" y2="${y + 2}" />`;
  }).join('');
  const stains = [0, 1, 2]
    .map((salt) => {
      const [x, y, radius] = [
        seeded(seed, salt) * SIDE,
        seeded(seed, salt + 9) * SIDE,
        10 + seeded(seed, salt + 19) * 22,
      ];
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius.toFixed(1)}" fill="#c9ad7a" opacity="0.22" />`;
    })
    .join('');
  const lean = (seeded(seed, 31) - 0.5) * 20;
  const cross = (size: number) =>
    `<path d="M${crossX - size} ${crossY - size}L${crossX + size} ${crossY + size}M${crossX + size} ${crossY - size}` +
    `L${crossX - size} ${crossY + size}" />`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIDE} ${SIDE}">` +
    `<defs><radialGradient id="age"><stop offset="0.6" stop-color="${PARCHMENT}" />` +
    `<stop offset="1" stop-color="#c4a574" /></radialGradient></defs>` +
    `<rect width="${SIDE}" height="${SIDE}" fill="url(#age)" />${stains}` +
    `<g stroke="${LIGHT_INK}" stroke-width="0.4" opacity="0.45">${hatch}</g>` +
    `<polygon points="${coast}" fill="${PARCHMENT}" stroke="${PARCHMENT}" stroke-width="9" />` +
    `<polygon points="${coast}" fill="#e6d1a2" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round" />` +
    `<g stroke="${ROUTE}" stroke-width="3" stroke-linecap="round">${cross(5)}</g>` +
    `<g transform="translate(170 32) rotate(${lean.toFixed(1)})" stroke="${INK}" fill="${INK}" stroke-width="0.8">` +
    `<path d="M0 -16L3 0L0 16L-3 0Z" fill="none" /><path d="M0 -16L3 0L-3 0Z" />` +
    `<path d="M-12 0L12 0" /><text y="-19" font-size="8" text-anchor="middle" stroke="none">N</text></g>` +
    `<text x="${middle}" y="${SIDE - 12}" font-family="${FACE}" font-size="11" text-anchor="middle" fill="${INK}">` +
    `${CHART_WORDS}</text>` +
    `<rect x="3" y="3" width="${SIDE - 6}" height="${SIDE - 6}" fill="none" stroke="${INK}" stroke-width="1" />` +
    `</svg>`
  );
}
