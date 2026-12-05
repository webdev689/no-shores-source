/** Catmull-Rom through `start`..`end` at `fraction`, `previous` and `next` the samples either side. */
function catmull(previous: number, start: number, end: number, next: number, fraction: number): number {
  return (
    start +
    0.5 *
      fraction *
      (end -
        previous +
        fraction * (2 * previous - 5 * start + 4 * end - next + fraction * (3 * (start - end) + next - previous)))
  );
}

/** A grid's sample at (across, down), the edge samples repeating past it. */
function sampleAt(values: ArrayLike<number>, width: number, height: number, across: number, down: number): number {
  return values[Math.min(height - 1, Math.max(0, down)) * width + Math.min(width - 1, Math.max(0, across))] ?? 0;
}

/** The spline along row `down` of a grid at `fraction` past `column`. */
function alongRow(
  values: ArrayLike<number>,
  width: number,
  height: number,
  column: number,
  down: number,
  fraction: number,
): number {
  return catmull(
    sampleAt(values, width, height, column - 1, down),
    sampleAt(values, width, height, column, down),
    sampleAt(values, width, height, column + 1, down),
    sampleAt(values, width, height, column + 2, down),
    fraction,
  );
}

/**
 * The value of a grid of samples, row by row, at (gridX, gridY) in samples from sample (0, 0), along Catmull-Rom
 * splines through them: the land crate's own cubic, and the curve the GPU draws the 1 km land along. Edge samples
 * repeat. It makes nothing: the scatter reads the ground thousands of times a tile.
 */
export function splineAt(
  values: ArrayLike<number>,
  width: number,
  height: number,
  gridX: number,
  gridY: number,
): number {
  const column = Math.floor(gridX);
  const row = Math.floor(gridY);
  const across = gridX - column;
  return catmull(
    alongRow(values, width, height, column, row - 1, across),
    alongRow(values, width, height, column, row, across),
    alongRow(values, width, height, column, row + 1, across),
    alongRow(values, width, height, column, row + 2, across),
    gridY - row,
  );
}

/**
 * As `splineAt`, held between the lowest and the highest of the four samples round the point: the close-up's ground,
 * as the GPU's spline_at draws it. The exact ground steps sheer at a city's pads (a terrace, a plaza), and a cubic
 * through a step overshoots it by about 7 %, a ridge metres high along every pad's edge; held, the pad stays level to
 * its last sample and the ground falls from there.
 */
export function heldSplineAt(
  values: ArrayLike<number>,
  width: number,
  height: number,
  gridX: number,
  gridY: number,
): number {
  const column = Math.floor(gridX);
  const row = Math.floor(gridY);
  const northWest = sampleAt(values, width, height, column, row);
  const northEast = sampleAt(values, width, height, column + 1, row);
  const southWest = sampleAt(values, width, height, column, row + 1);
  const southEast = sampleAt(values, width, height, column + 1, row + 1);
  const value = splineAt(values, width, height, gridX, gridY);
  return Math.min(
    Math.max(value, Math.min(northWest, northEast, southWest, southEast)),
    Math.max(northWest, northEast, southWest, southEast),
  );
}
