// A boss's ring as the room's snapshot sends it, while it stands round its fight.

/** A boss's ring as the snapshot sends it, its middle's x and y and its radius; none for any other count. */
export function ringOf(numbers: Float64Array | null): readonly [number, number, number] | null {
  const [x, y, radius] = numbers ?? [];
  return numbers?.length === 3 && x !== undefined && y !== undefined && radius !== undefined ? [x, y, radius] : null;
}
