// The unique pieces the Angler trades for fish, built as `uniqueLooks.ts` builds the rest: a Storm Marlin and a Ghost
// Carp mounted, a net hung with floats on its drying frame, a tackle chest, a ship in a bottle and a jar of Lantern
// Squid. Each stands on the floor, as every unique piece does; a fish's body is two tapered runs back to back, its
// fins thin slabs, so it reads side on as a fish does.
import type { Built, Point } from '../builtModule.ts';
import type { Material } from '../eventPropsPack.ts';

/** A thin fin through four corners round, `thick` deep along y. */
function fin(built: Built, material: Material, corners: readonly Point[], thick = 0.012): void {
  const shifted = (shift: number) => corners.map(([x, y, z]) => [x, y + shift, z] as Point);
  built.hull(material, shifted(-thick / 2), shifted(thick / 2));
}

/** A fish side on along x, its head toward +x: its widest at `middle`, tapering to its snout at `head` and to the root
 *  of its tail at `tail`, `thick` through; its belly a pale run under it, and an eye by its snout. */
function fishBody(
  built: Built,
  [back, belly]: readonly [Material, Material],
  middle: Point,
  head: Point,
  tail: Point,
  thick: number,
): void {
  built.run(back, middle, head, thick, thick * 0.3);
  built.run(back, middle, tail, thick, thick * 0.25);
  const under = (point: Point, share: number): Point => [point[0], point[1], point[2] - thick * share];
  built.run(belly, under(middle, 0.45), under(head, 0.1), thick * 0.7, thick * 0.2);
  built.run(belly, under(middle, 0.45), under(tail, 0.1), thick * 0.7, thick * 0.15);
  const eye: Point = [head[0] - (head[0] - middle[0]) * 0.22, head[1] + thick * 0.55, head[2] + thick * 0.15];
  built.ball('black', eye, thick * 0.16, 0);
}

/** How each of the Angler's pieces is built, by its id. */
export const ANGLER_BUILDS: Readonly<Record<string, (built: Built) => void>> = {
  'mounted-storm-marlin'(built) {
    // A timber plinth with a gilt plate, and an iron rod rising to the fish's belly.
    built.box('timber', [-0.5, -0.28, 0], [0.5, 0.28, 0.12]);
    built.box('timber', [-0.44, -0.24, 0.12], [0.44, 0.24, 0.18]);
    built.box('gold', [-0.16, 0.24, 0.05], [0.16, 0.26, 0.15]);
    built.run('iron', [0, 0, 0.18], [0.05, 0, 0.7], 0.025, 0.02);
    // The marlin leaping, its head high: storm-blue over a pale belly, its bill to the sky.
    fishBody(built, ['stormcaller_blue', 'bone'], [0.05, 0, 0.82], [0.6, 0, 1.05], [-0.58, 0, 0.98], 0.17);
    built.run('stormcaller_blue', [0.6, 0, 1.05], [1.08, 0, 1.28], 0.035, 0.006);
    // Its tall sail along its back, and the forked tail, each lobe swept back from the tail's root.
    fin(built, 'veiled_dusk', [
      [0.45, 0, 1.08],
      [0.25, 0, 1.5],
      [-0.25, 0, 1.3],
      [-0.4, 0, 1.0],
    ]);
    fin(built, 'stormcaller_blue', [
      [-0.56, 0, 1.0],
      [-0.92, 0, 1.5],
      [-0.82, 0, 1.18],
      [-0.6, 0, 0.98],
    ]);
    fin(built, 'stormcaller_blue', [
      [-0.58, 0, 0.97],
      [-0.84, 0, 0.86],
      [-1.02, 0, 0.6],
      [-0.62, 0, 0.93],
    ]);
    // A pectoral fin swept back from behind the head.
    fin(built, 'veiled_dusk', [
      [0.36, 0.1, 0.86],
      [0.14, 0.1, 0.82],
      [0.05, 0.1, 0.68],
      [0.3, 0.1, 0.8],
    ]);
  },
  'mounted-ghost-carp'(built) {
    // A post on a square foot, and an oak board on it, gilt along its top and foot.
    built.box('timber', [-0.3, -0.2, 0], [0.3, 0.2, 0.06]);
    built.frustum('timber', 4, [0.05, 0.04], [0.06, 0.66], false);
    built.box('timber', [-0.43, -0.06, 0.62], [0.43, 0.0, 1.28]);
    built.box('gold', [-0.44, -0.07, 1.24], [0.44, 0.01, 1.29]);
    built.box('gold', [-0.44, -0.07, 0.6], [0.44, 0.01, 0.65]);
    // The carp, pale as bone, on the board's face: a deep body, its back fin and its broad tail.
    fishBody(built, ['bone', 'linen'], [0.02, 0.07, 0.95], [0.3, 0.07, 0.96], [-0.22, 0.07, 0.94], 0.11);
    fin(built, 'bone', [
      [0.14, 0.07, 1.04],
      [0.04, 0.07, 1.14],
      [-0.12, 0.07, 1.08],
      [-0.16, 0.07, 1.0],
    ]);
    fin(built, 'linen', [
      [-0.21, 0.07, 0.95],
      [-0.38, 0.07, 1.1],
      [-0.36, 0.07, 0.8],
      [-0.21, 0.07, 0.93],
    ]);
    // Its barbels, hanging from the snout.
    for (const side of [-1, 1])
      built.run('bone', [0.3, 0.07 + side * 0.02, 0.93], [0.36, 0.08 + side * 0.03, 0.86], 0.008, 0.004);
  },
  'float-net'(built) {
    // The drying frame: two uprights on feet and a bar across their tops.
    for (const side of [-1, 1]) {
      built.box('timber', [side * 0.75 - 0.05, -0.25, 0], [side * 0.75 + 0.05, 0.25, 0.08]);
      built.box('timber', [side * 0.75 - 0.035, -0.035, 0.08], [side * 0.75 + 0.035, 0.035, 1.8]);
    }
    built.box('timber', [-0.8, -0.04, 1.7], [0.8, 0.04, 1.78]);
    // The net hung from the bar in a sagging mesh of rope, bellied toward the front at its foot.
    const meshAt = (across: number, down: number): Point => [across, 0.05 + down * down * 0.08, 1.68 - down * 1.3];
    for (let strand = 0; strand <= 8; strand++) {
      const across = -0.64 + strand * 0.16;
      built.run('straw', meshAt(across, 0), meshAt(across + 0.03, 1), 0.007, 0.007);
    }
    for (let row = 1; row <= 7; row++) {
      const down = row / 7.5;
      built.run('straw', meshAt(-0.66, down), meshAt(0.66, down), 0.007, 0.007);
    }
    // Green glass floats caught in the mesh, and a line of cork floats along its head.
    for (const [across, down] of [
      [-0.4, 0.35],
      [0.24, 0.5],
      [-0.08, 0.72],
      [0.48, 0.82],
      [-0.5, 0.9],
    ] as const)
      built.ball('glass', [across, meshAt(across, down)[1] + 0.03, meshAt(across, down)[2]], 0.07, 0);
    for (let cork = 0; cork < 6; cork++) {
      const across = -0.55 + cork * 0.22;
      built.box('timber', [across - 0.035, 0.03, 1.6], [across + 0.035, 0.09, 1.66]);
    }
  },
  'tackle-chest'(built) {
    // The chest, its lid a little wider, bound in iron bands and capped in brass at its corners.
    built.box('timber', [-0.42, -0.22, 0], [0.42, 0.22, 0.36]);
    built.box('timber', [-0.44, -0.24, 0.36], [0.44, 0.24, 0.46]);
    for (const across of [-0.28, 0.28]) {
      built.box('iron', [across - 0.025, -0.235, 0], [across + 0.025, 0.235, 0.36]);
      built.box('iron', [across - 0.025, -0.25, 0.36], [across + 0.025, 0.25, 0.465]);
    }
    for (const [x, y] of [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ] as const)
      built.box('gold', [x * 0.42 - 0.03, y * 0.22 - 0.03, 0.38], [x * 0.42 + 0.03, y * 0.22 + 0.03, 0.47]);
    // A brass lock at its front, and iron handles at its ends.
    built.box('gold', [-0.05, 0.22, 0.26], [0.05, 0.245, 0.38]);
    for (const side of [-1, 1]) built.box('iron', [side * 0.43 - 0.02, -0.08, 0.22], [side * 0.43 + 0.02, 0.08, 0.26]);
    // On its lid, a coil of line and a rod laid along it.
    built.frustum('straw', 10, [0.09, 0.09], [0.465, 0.51], true, [-0.2, 0.04]);
    built.frustum('timber', 10, [0.03, 0.03], [0.465, 0.515], true, [-0.2, 0.04]);
    built.run('timber', [0.4, -0.12, 0.48], [-0.4, -0.06, 0.49], 0.014, 0.007);
    built.run('black', [0.4, -0.12, 0.48], [0.25, -0.11, 0.48], 0.02, 0.02);
    built.frustum('iron', 6, [0.03, 0.03], [0.475, 0.5], true, [0.2, -0.11]);
  },
  'ship-in-a-bottle'(built) {
    // The cradle: two timber blocks the bottle lies across.
    for (const across of [-0.2, 0.2]) built.box('timber', [across - 0.04, -0.14, 0], [across + 0.04, 0.14, 0.1]);
    // The bottle lying along x: its round foot and its glass ribs, narrowing to its neck and cork.
    const [axis, radius] = [0.24, 0.13];
    const ring = (x: number, reach: number, sides = 8): Point[] =>
      Array.from({ length: sides }, (_unused, side) => {
        const turn = ((side + 0.5) / sides) * 2 * Math.PI;
        return [x, Math.cos(turn) * reach, axis + Math.sin(turn) * reach];
      });
    const [foot, shoulder, neck] = [ring(-0.32, radius), ring(0.18, radius), ring(0.31, 0.04)];
    for (let side = 0; side < 8; side++)
      built.face('glass', [[-0.32, 0, axis], foot[side]!, foot[(side + 1) % 8]!], [-0.2, 0, axis]);
    for (let rib = 0; rib < 8; rib++) {
      built.run('glass', foot[rib]!, shoulder[rib]!, 0.008, 0.008);
      built.run('glass', shoulder[rib]!, neck[rib]!, 0.008, 0.006);
    }
    built.run('timber', [0.3, 0, axis], [0.39, 0, axis], 0.035, 0.03);
    // The ship within: its black hull, three masts and their white sails.
    built.run('black', [-0.14, 0, axis - 0.07], [0.12, 0, axis - 0.06], 0.035, 0.015);
    built.run('black', [-0.14, 0, axis - 0.07], [-0.2, 0, axis - 0.05], 0.035, 0.02);
    for (const [across, high] of [
      [-0.12, 0.1],
      [-0.03, 0.12],
      [0.06, 0.1],
    ] as const) {
      built.run('timber', [across, 0, axis - 0.05], [across, 0, axis + high], 0.005, 0.004);
      built.box('linen', [across - 0.035, -0.004, axis - 0.02], [across + 0.035, 0.004, axis + high - 0.02]);
    }
  },
  'lantern-squid-jar'(built) {
    // A low stand of three timber legs under a round top, each on a pad clear of the floor.
    for (let leg = 0; leg < 3; leg++) {
      const turn = Math.PI / 2 + (leg / 3) * 2 * Math.PI;
      const [x, y] = [Math.cos(turn), Math.sin(turn)];
      built.frustum('timber', 4, [0.035, 0.03], [0, 0.03], true, [0.21 * x, 0.21 * y]);
      built.run('timber', [0.21 * x, 0.21 * y, 0.03], [0.14 * x, 0.14 * y, 0.3], 0.022, 0.02);
    }
    built.frustum('timber', 10, [0.21, 0.21], [0.3, 0.35], true);
    // The jar: its brine glowing the squid's blue, held in iron bands, a waxed cloth over its mouth.
    built.frustum('ghostlight', 10, [0.14, 0.19], [0.35, 0.5], true);
    built.frustum('ghostlight', 10, [0.19, 0.17], [0.5, 0.78], true);
    built.frustum('iron', 10, [0.2, 0.2], [0.36, 0.39], true);
    built.frustum('iron', 10, [0.185, 0.185], [0.74, 0.77], true);
    built.frustum('linen', 10, [0.14, 0.15], [0.78, 0.86], true);
    built.frustum('straw', 10, [0.15, 0.15], [0.8, 0.82], true);
    // The squid pressed against the glass, each a pale mantle and its trailing arms.
    for (const [turn, high] of [
      [0.6, 0.6],
      [2.4, 0.48],
      [4.3, 0.66],
    ] as const) {
      const [x, y] = [Math.cos(turn) * 0.195, Math.sin(turn) * 0.195];
      built.run('bone', [x, y, high + 0.06], [x, y, high - 0.04], 0.018, 0.026);
      built.run('bone', [x, y, high - 0.04], [x * 0.98, y * 0.98, high - 0.11], 0.016, 0.004);
    }
  },
};

/** Where the jar's light burns, in its own frame: its brine glows as a lamp does. */
export const ANGLER_LAMPS = { 'lantern-squid-jar': [[0, 0, 0.6]] } as const;
