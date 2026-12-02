// The fishing float, a small model of its own built in code as the chests are (`chestModules.ts`), drawn by the props
// where each line's float lies (`game/fishing/footFishing.ts`): a round body turned on the lathe, its lower half
// white and its cap crimson, and a thin timber quill standing out of its top; and one for each of the rod's skins
// (content/fishing/angler.json), its body, cap and quill in the skin's own. Its foot is the waterline at z = 0, so a
// prop sunk as far as the float is under shows only what rides over the water.
import angler from '../../../content/fishing/angler.json' with { type: 'json' };
import type { BuiltModule } from './chestModules.ts';
import type { ModuleMesh } from './modules.ts';

/** The float's profile from its foot up: each ring's height and radius, metres, and the part it belongs to. */
const PROFILE = [
  [-0.04, 0.0, 'body'],
  [-0.02, 0.035, 'body'],
  [0.01, 0.05, 'body'],
  [0.04, 0.05, 'cap'],
  [0.08, 0.04, 'cap'],
  [0.11, 0.022, 'cap'],
  [0.125, 0.008, 'quill'],
  [0.2, 0.006, 'quill'],
  [0.205, 0.0, 'quill'],
] as const;
/** Each skin's float, its body, cap and quill each a surface of the kit's: the plain rod's first. */
export const FLOAT_LOOKS: Readonly<Record<string, readonly [string, string, string]>> = {
  plain: ['bone', 'crimson', 'timber'],
  driftwood: ['linen', 'straw', 'timber'],
  brass_bound: ['bone', 'gold', 'timber'],
  whalebone: ['bone', 'black', 'bone'],
  lacquered_red: ['crimson', 'black', 'black'],
  gilded: ['gold', 'crimson', 'gold'],
  moonscale: ['bone', 'stormcaller_blue', 'iron'],
};
/** A float's module's name, by its skin's number (0 the plain rod's). */
export const floatName = (skin: number): string =>
  skin > 0 && angler.skins[skin - 1] ? `fishing-float-${angler.skins[skin - 1]?.id}` : 'fishing-float';
/** How many sides the lathe turns it in. */
const SIDES = 12;

/** Every float's module, the plain rod's first, then each skin's in the file's order. */
export function floatModules(): BuiltModule[] {
  return ['plain', ...angler.skins.map((skin) => skin.id)].map((id, skin) =>
    floatModule(floatName(skin), FLOAT_LOOKS[id] ?? ['bone', 'crimson', 'timber']),
  );
}

/** A float's module: its body's bands and quill, each part a surface group, every face's normal its own. */
function floatModule(name: string, looks: readonly [string, string, string]): BuiltModule {
  const parts = ['body', 'cap', 'quill'] as const;
  const meshes: ModuleMesh[] = parts.map((material) => {
    const corners: [number, number, number][] = [];
    const normals: number[] = [];
    for (let ring = 0; ring + 1 < PROFILE.length; ring++) {
      const [low, high] = [PROFILE[ring], PROFILE[ring + 1]];
      if (!low || !high || high[2] !== material) continue;
      for (let side = 0; side < SIDES; side++) {
        const [one, two] = [(side / SIDES) * 2 * Math.PI, ((side + 1) / SIDES) * 2 * Math.PI];
        const ringAt = (radius: number, height: number, angle: number): [number, number, number] => [
          Math.cos(angle) * radius,
          Math.sin(angle) * radius,
          height,
        ];
        const quad = [
          ringAt(low[1], low[0], one),
          ringAt(low[1], low[0], two),
          ringAt(high[1], high[0], two),
          ringAt(high[1], high[0], one),
        ];
        const middle = (one + two) / 2;
        const rise = (low[1] - high[1]) / Math.max(1e-6, Math.hypot(high[0] - low[0], low[1] - high[1]));
        const flat = Math.sqrt(Math.max(0, 1 - rise * rise));
        const normal = [Math.cos(middle) * flat, Math.sin(middle) * flat, rise].map((value) => Math.round(value * 127));
        for (const corner of [0, 1, 2, 0, 2, 3]) {
          corners.push(quad[corner] ?? [0, 0, 0]);
          normals.push(...normal);
        }
      }
    }
    const positions = Float32Array.from(corners.flat());
    const triangles = Uint32Array.from({ length: corners.length }, (unused, index) => index);
    return { positions, normals: Int8Array.from(normals), glows: new Uint8Array(corners.length), triangles };
  });
  const groups = looks.map((material) => ({ mesh: '', material }));
  return { name, size: [0.1, 0.1, 0.245], sockets: [], groups, meshes };
}
