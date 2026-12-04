// A worked rock's crack: its seed, from where the rock stands, so the same rock cracks the same way every blow and
// every visit and each rock of every island its own way, and the measures the islands' shader splits it by
// (islands/isleCrack.ts): seams of a field of cells, each opening once the share worked reaches its turn, mostly its
// distance from the heart and a little its own. It stands outside the layers, as elementGlow.ts does, for the act that
// opens it (game/skills) and the islands that draw it to take.

/** A crack's cell, in the picture's own texels; what an open seam keeps of the texel's colour; and how much a seam's
 *  turn is its own and how much its distance from the heart. */
export const CRACK = { cellTexels: 7, shade: 0.3, own: 0.35, heart: 0.75 } as const;

/** A rock's crack pattern, 0 to 1, from its key: the same for the same rock. */
export function crackSeed(key: string): number {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index++) hash = Math.imul(hash ^ key.charCodeAt(index), 16777619);
  return (hash >>> 0) / 4294967296;
}

/** The crack pattern of the rock whose middle is `middle`, by where it stands. */
export const rockCrackSeed = (middle: readonly [number, number, number]): number =>
  crackSeed(`${middle[0]},${middle[1]}`);
