// Whether the held map's legend shows, its table on land and its key at sea, kept in this browser: hidden, as a player
// asked, nothing of the map lies under it. Every map's legend is the one choice, so a press beside the map says it.
// Until a player chooses, a phone's starts hidden, as on a phone's parchment it would cover much of the map.
const LEGEND_KEY = 'noshores.mapLegend';

/** Whether the game plays as a phone, as the phone's own frame says it (`startPhone`). */
export const LEGEND_PLAYED = { byPhone: false };

/** The player's choice, as last made: null until one is made, undefined until first read. */
let chosen: boolean | null | undefined;

/** Whether the held map's legend shows: as the player chose, else unless the game plays as a phone. */
export const legendShown = (): boolean => (chosen === undefined ? (chosen = kept()) : chosen) ?? !LEGEND_PLAYED.byPhone;

export class MapLegend {
  /** Whether it shows (`legendShown`). */
  get shown(): boolean {
    return legendShown();
  }

  /** Shows it, or hides it, and keeps that for the next map. */
  toggle(): void {
    chosen = !legendShown();
    try {
      localStorage.setItem(LEGEND_KEY, chosen ? 'shown' : 'hidden');
    } catch {
      // A browser that keeps nothing still keeps the choice until the page closes.
    }
  }
}

function kept(): boolean | null {
  try {
    const choice = localStorage.getItem(LEGEND_KEY);
    return choice === null ? null : choice !== 'hidden';
  } catch {
    return null;
  }
}
