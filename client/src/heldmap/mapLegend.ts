// Whether the held map's legend shows, its table on land and its key at sea, kept in this browser: hidden, as a player
// asked, nothing of the map lies under it. Every map's legend is the one choice, so a press beside the map says it.
const LEGEND_KEY = 'noshores.mapLegend';

/** Whether the legend shows, as last chosen; null until first read. */
let shownNow: boolean | null = null;

/** Whether the held map's legend shows: it does unless it was left hidden. */
export const legendShown = (): boolean => (shownNow ??= kept());

export class MapLegend {
  /** Whether it shows: it does unless it was left hidden. */
  get shown(): boolean {
    return legendShown();
  }

  /** Shows it, or hides it, and keeps that for the next map. */
  toggle(): void {
    shownNow = !legendShown();
    try {
      localStorage.setItem(LEGEND_KEY, shownNow ? 'shown' : 'hidden');
    } catch {
      // A browser that keeps nothing still hides it until the page closes.
    }
  }
}

function kept(): boolean {
  try {
    return localStorage.getItem(LEGEND_KEY) !== 'hidden';
  } catch {
    return true;
  }
}
