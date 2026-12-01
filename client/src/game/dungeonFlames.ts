// A dungeon piece's open flames, found by the city's modules' own finder (../city/moduleFlames.ts `flamesIn`) among
// the triangles of its `glow`: a candle's, a chandelier's, a brazier's or a hearth's tongues burn the game's own fire
// in their place, sized to them (dungeonView.ts), while a lantern's or a lamp's glass, an open mouth's far plane and
// the coals (`ember`) keep their glow. Read from the published meshes as they come, so no pack is built again for it.
import kits from '../../../content/dungeon/kits.json' with { type: 'json' };
import { type FlamesFound, flamesIn } from '../city/moduleFlames.ts';
import type { ModuleMesh } from './dungeonModules.ts';

// The kits' parts, read here and not from dungeonModules.ts, which lays pieces by these flames.
const GLOW = kits.parts.indexOf('glow');

const found = new WeakMap<ModuleMesh, FlamesFound>();

/** `module`'s flames (each in its own frame) and the triangles they stand in, worked out once a piece. */
export function pieceFlames(module: ModuleMesh): FlamesFound {
  const known = found.get(module);
  if (known) return known;
  const { positions, indices, parts } = module;
  const result = flamesIn(positions, indices, (triangle) => parts[indices[triangle * 3] ?? 0] === GLOW);
  found.set(module, result);
  return result;
}
