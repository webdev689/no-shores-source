// The lines of the captain's chart of an island (game/prologue/chart.ts draws it): its coast as it is, and an older
// chart's coast falling short of the land past its town. The story's pictures draw the same old coast (cinema/plates).

/** A point, world metres east and south. */
type Point2 = readonly [number, number];

/** How far the old chart draws the island past its town, as a share of how far it runs, along the way from the town
 *  to the island's middle: the land is longer than the chart. */
export const OLD_CHART_SHARE = 0.84;

/** The chart's lines, in world metres: the coast, the old chart's coast, and the course. */
export interface ChartLines {
  readonly coast: readonly Point2[];
  readonly old: readonly Point2[];
  readonly course: readonly [Point2, Point2];
}

/** The chart of an island whose coast is `outline`: its coast as it is; the old chart's, drawn short of it past the
 *  town, as it agrees on the town's side; and the course from the storm to the anchorage. */
export function chartLines(outline: readonly Point2[], town: Point2, storm: Point2, anchorage: Point2): ChartLines {
  const count = Math.max(1, outline.length);
  const middle = outline.reduce<Point2>((sum, point) => [sum[0] + point[0] / count, sum[1] + point[1] / count], [0, 0]);
  const length = Math.hypot(middle[0] - town[0], middle[1] - town[1]) || 1;
  const way = [(middle[0] - town[0]) / length, (middle[1] - town[1]) / length] as const;
  const old = outline.map(([x, y]): Point2 => {
    const along = Math.max(0, (x - town[0]) * way[0] + (y - town[1]) * way[1]);
    const short = along * (1 - OLD_CHART_SHARE);
    return [x - way[0] * short, y - way[1] * short];
  });
  return { coast: outline, old, course: [storm, anchorage] };
}
