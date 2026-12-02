// The unique pieces the sea gives, built as `uniqueLooks.ts` builds the rest: the sea strike's Flagship's Stern
// Lantern, the great lantern off Captain Brannoc Thule's Frigate, stood on a timber post as it was taken from her
// stern rail.
import type { Built } from '../builtModule.ts';

/** The lantern's six-sided cage: its glass's foot and head, metres up, and how far out its corners stand there. */
const GLASS = { low: 0.72, high: 1.16, foot: 0.2, head: 0.25 } as const;

/** How each of the sea's pieces is built, by its id. */
export const SEA_BUILDS: Readonly<Record<string, (built: Built) => void>> = {
  'stern-lantern'(built) {
    // The stand: a square timber foot, its post, and a gilt collar the lantern's base sits in.
    built.box('timber', [-0.31, -0.31, 0], [0.31, 0.31, 0.08]);
    built.frustum('timber', 4, [0.24, 0.2], [0.08, 0.14], true);
    built.frustum('timber', 8, [0.065, 0.055], [0.14, 0.58], false);
    built.frustum('gold', 8, [0.1, 0.15], [0.58, 0.64], true);
    built.frustum('gold', 6, [0.21, 0.23], [0.64, GLASS.low], true);
    // Its amber glass, lit, widening as a stern lantern's does, between six gilt ribs.
    built.frustum('glow', 6, [GLASS.foot, GLASS.head], [GLASS.low, GLASS.high], true);
    for (let rib = 0; rib < 6; rib++) {
      const turn = (rib / 6) * 2 * Math.PI;
      const corner = (out: number, up: number) => [out * Math.cos(turn), out * Math.sin(turn), up] as const;
      built.run(
        'gold',
        [...corner(GLASS.foot + 0.012, GLASS.low)],
        [...corner(GLASS.head + 0.012, GLASS.high)],
        0.022,
        0.018,
      );
    }
    built.frustum('gold', 6, [0.205, 0.205], [0.92, 0.95], true);
    // Its crown: a gilt ring, a fluted dome, the chimney and a finial.
    built.frustum('gold', 6, [0.27, 0.3], [GLASS.high, 1.2], true);
    built.frustum('gold', 6, [0.3, 0.08], [1.2, 1.37], true);
    built.frustum('iron', 6, [0.055, 0.045], [1.37, 1.44], true);
    built.ball('gold', [0, 0, 1.47], 0.03, 0);
  },
};

/** Where each of the sea's pieces' lamps burn, in its own frame: the stern lantern's in its glass. */
export const SEA_LAMPS = { 'stern-lantern': [[0, 0, 0.94]] } as const;
