// The fishing float, a small model of its own built in code as the chests are (`chestModules.ts`), drawn by the props
// where each line's float lies (`game/fishing/footFishing.ts`): a round body turned on the lathe, its lower half
// white and its cap crimson, and a thin timber quill standing out of its top. Its foot is the waterline at z = 0, so
// a prop sunk as far as the float is under shows only what rides over the water.
import type { BuiltModule } from './chestModules.ts';
import type { ModuleMesh } from './modules.ts';

/** The float's profile from its foot up: each ring's height and radius, metres, and the part it belongs to. */
const PROFILE = [
  [-0.04, 0.0, 'bone'],
  [-0.02, 0.035, 'bone'],
  [0.01, 0.05, 'bone'],
  [0.04, 0.05, 'crimson'],
  [0.08, 0.04, 'crimson'],
  [0.11, 0.022, 'crimson'],
  [0.125, 0.008, 'timber'],
  [0.2, 0.006, 'timber'],
  [0.205, 0.0, 'timber'],
] as const;
/** How many sides the lathe turns it in. */
const SIDES = 12;

/** The float's module: its body's bands and quill, each material a surface group, every face's normal its own. */
export function floatModule(): BuiltModule {
  const materials = ['bone', 'crimson', 'timber'] as const;
  const meshes: ModuleMesh[] = materials.map((material) => {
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
  const groups = materials.map((material) => ({ mesh: '', material }));
  return { name: 'fishing-float', size: [0.1, 0.1, 0.245], sockets: [], groups, meshes };
}
