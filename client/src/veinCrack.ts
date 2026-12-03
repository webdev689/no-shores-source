// A worked rock cracks from its heart, as the renderer will draw it on the rock's picture. Its picture is split along
// the seams of a field of cells a few of its own texels across; a seam opens once the share worked reaches its turn,
// and its turn is mostly how far it lies from the heart and a little its own, so the first blow's crack is a star at
// the middle and each blow after spreads it outward, most of it one network with a few short dashes apart. The same
// rock cracks the same way every blow, and two rocks differently. It stands outside the layers, as elementGlow.ts
// does, for the act that opens it (game/skills) and the islands that draw it (islands/isleCrack.ts) to take.

/** A crack's cell, in the picture's own texels; what an open seam keeps of the texel's colour; and how much a seam's
 *  turn is its own and how much its distance from the heart. */
export const CRACK = { cellTexels: 7, shade: 0.3, own: 0.35, heart: 0.75 } as const;

/** How far a point of the picture (`across` and `down`, 0 to 1) lies from its heart: 0 at the middle, about 1 at
 *  the rim. */
export const heartOf = (across: number, down: number): number => Math.hypot(across - 0.5, down - 0.5) * 1.6;

/** Whether a seam whose own turn is `own` (0 to 1), `heart` from the heart, has opened at `share` worked. */
export const seamOpen = (share: number, own: number, heart: number): boolean =>
  share > 0 && share >= own * CRACK.own + heart * CRACK.heart;

/** A rock's crack pattern, 0 to 1, from its key: the same for the same rock. */
export function crackSeed(key: string): number {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index++) hash = Math.imul(hash ^ key.charCodeAt(index), 16777619);
  return (hash >>> 0) / 4294967296;
}
