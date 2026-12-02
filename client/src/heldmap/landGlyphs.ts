// The land map's icon glyphs, in the game's own devices: each keeper's coin in their sign's board colour with the
// device their sign carries (a star for the Mage, a key for the vaults, an anvil, a helm, open shears, a horseshoe, a
// ship's wheel, candles: tools/modules/adorn.py), the Postmaster's a sealed letter on the slate of his vest, the
// Cabinetmaker's a chair on timber, each
// faction's with its banner's emblem, the bounty board's sign, a mark for each site the land's map shows (where players
// land, gates, doors, the passages' mouths, dungeons, public events, foes, beacons, resources), and the passages'
// lamps and deals, a deal by its kind on the passages' ringed disc. Each is painted about the origin in units,
// `GLYPH_HALF` either side.
import type { Point2 } from '../overworld/ground.ts';
import { INK } from './mapKey.ts';
import { LIGHT_INK, type Painter, PARCHMENT, ROUTE } from './mapLetters.ts';

export type KeeperGlyph =
  | 'mage'
  | 'vault'
  | 'weaponsmith'
  | 'armorsmith'
  | 'tailor'
  | 'tack'
  | 'harbourmaster'
  | 'chandler'
  | 'mail'
  | 'cabinetmaker'
  | 'angler'
  | 'stormcallers'
  | 'lamplighters'
  | 'veiled';
export type MissionGlyph =
  'kindle' | 'hold' | 'hunt' | 'reckoning' | 'gauntlet' | 'ambush' | 'sever' | 'strongbox' | 'reliquary';
export type SiteGlyph =
  | 'board'
  | 'landing'
  | 'event'
  | 'gate'
  | 'door'
  | 'passage'
  | 'dungeon'
  | 'foes'
  | 'beacon'
  | 'lamp'
  | 'litLamp'
  | MissionGlyph;
export type ResourceGlyph = 'resource';
export type LandGlyph = KeeperGlyph | SiteGlyph | ResourceGlyph;

/** The glyphs in the groups the table keys them by, each group in its order: the keepers and what else stands in a
 *  town, the factions, the ways in and through (where players land, gates, doors, the passages' mouths, dungeons),
 *  what is met on the land, and the passages' lamps and deals. */
export const GLYPH_GROUPS: readonly (readonly LandGlyph[])[] = [
  [
    'mage',
    'vault',
    'weaponsmith',
    'armorsmith',
    'tailor',
    'tack',
    'harbourmaster',
    'mail',
    'cabinetmaker',
    'angler',
    'chandler',
    'board',
  ],
  ['stormcallers', 'lamplighters', 'veiled'],
  ['landing', 'gate', 'door', 'passage', 'dungeon'],
  ['event', 'beacon', 'foes', 'resource'],
  ['lamp', 'litLamp', 'kindle', 'hold', 'hunt', 'reckoning', 'gauntlet', 'ambush', 'sever', 'strongbox', 'reliquary'],
];
/** Every glyph in the order the table lists them. */
export const GLYPHS: readonly LandGlyph[] = GLYPH_GROUPS.flat();
export const isGlyph = (name: string): name is LandGlyph => (GLYPHS as readonly string[]).includes(name);

/** Units either side of a glyph's middle, and of a resource's smaller one. */
export const GLYPH_HALF = 8;
const RESOURCE_HALF = 5.5;
/** The devices' fill: the signs' gold, and bone. */
const GOLD = '#ecd389';
const BONE = '#efe6cf';

/** The cloths' colours (city/pictures.ts's CLOTH_COLOURS) a third of the way toward the ink, as a wash of each reads
 *  on the parchment: crimson, verdant, linen (a sixth), and the factions' dyes (the Lamplighters' gold a third and
 *  more). shortcut: worked out once, as this layer may not read the city's; work them out again if a cloth changes. */
const CLOTH = {
  crimson: '#75201c',
  verdant: '#35572e',
  linen: '#b6a98c',
  stormcallers: '#5d789f',
  lamplighters: '#ac6e2f',
  veiled: '#48333a',
} as const;

/** Each keeper's coin: its sign's board (a faction's, its banner's cloth) and the device's colour on it. */
const COINS: Readonly<Record<KeeperGlyph, readonly [coin: string, device: string]>> = {
  mage: [INK, GOLD],
  vault: [CLOTH.crimson, GOLD],
  weaponsmith: [INK, GOLD],
  armorsmith: [CLOTH.crimson, GOLD],
  tailor: [CLOTH.verdant, BONE],
  tack: [CLOTH.linen, INK],
  harbourmaster: [CLOTH.verdant, GOLD],
  chandler: ['#6e4d2c', BONE],
  // He keeps no stall, so no sign's board: the blue of his vest (keepers.ts) a third of the way toward the ink.
  mail: ['#3b4a5c', BONE],
  // He keeps no stall either: the timber of his counter.
  cabinetmaker: ['#5a3d22', GOLD],
  angler: ['#2e5a6a', BONE],
  stormcallers: [CLOTH.stormcallers, BONE],
  lamplighters: [CLOTH.lamplighters, PARCHMENT],
  veiled: [CLOTH.veiled, BONE],
};

/** An outline from the modules' devices (x across, z up, about a metre high), as units with y down, `units` a metre,
 *  its middle at `middle`. */
const outline = (points: readonly (readonly [number, number])[], units: number, middle: Point2 = [0, 0]): Point2[] =>
  points.map(([x, z]) => [middle[0] + x * units, middle[1] - z * units]);

/** A star of `points` points, `outer` and `inner` from its middle (adorn.py's `star`). */
const star = (points: number, outer: number, inner: number): [number, number][] =>
  Array.from({ length: points * 2 }, (unused, step) => {
    const radius = step % 2 === 0 ? outer : inner;
    return [radius * Math.sin((Math.PI * step) / points), radius * Math.cos((Math.PI * step) / points)];
  });

// The devices' outlines, as adorn.py lays them.
// prettier-ignore
const ANVIL: readonly [number, number][] = [
  [-0.36, 0.08], [0.3, 0.08], [0.3, 0.0], [0.12, -0.04], [0.08, -0.14], [0.2, -0.2], [0.2, -0.24], [-0.2, -0.24],
  [-0.2, -0.2], [-0.08, -0.14], [-0.12, -0.04], [-0.22, 0.0],
];
// prettier-ignore
const HELM: readonly [number, number][] = [
  [-0.2, -0.26], [0.2, -0.26], [0.21, 0.08], [0.14, 0.22], [0.0, 0.28], [-0.14, 0.22], [-0.21, 0.08],
];
// prettier-ignore
const BOLT: readonly [number, number][] = [
  [-0.1, 0.42], [0.12, 0.42], [0.0, 0.08], [0.14, 0.1], [-0.12, -0.42], [-0.02, -0.06], [-0.16, -0.08],
];
// prettier-ignore
const FLAME: readonly [number, number][] = [
  [0.0, 0.5], [0.09, 0.32], [0.12, 0.18], [0.08, 0.08], [0.0, 0.05], [-0.08, 0.08], [-0.12, 0.18], [-0.06, 0.28],
  [-0.04, 0.22],
];
// prettier-ignore
const LAMP: readonly [number, number][] = [
  [-0.26, 0.0], [0.26, 0.0], [0.16, -0.14], [0.05, -0.16], [0.05, -0.3], [0.16, -0.34], [-0.16, -0.34], [-0.05, -0.3],
  [-0.05, -0.16], [-0.16, -0.14],
];
// prettier-ignore
const BEACON: readonly [number, number][] = [
  [-0.2, -0.5], [0.2, -0.5], [0.13, 0.12], [0.17, 0.14], [0.17, 0.2], [0.12, 0.2], [0.12, 0.3], [0.16, 0.3],
  [0.0, 0.42], [-0.16, 0.3], [-0.12, 0.3], [-0.12, 0.2], [-0.17, 0.2], [-0.17, 0.14], [-0.13, 0.12],
];
/** A waxing moon: the outer arc one way, an offset inner arc back (adorn.py's `crescent`). */
const CRESCENT: readonly [number, number][] = [
  ...Array.from({ length: 15 }, (unused, step): [number, number] => {
    const angle = ((70 + (220 * step) / 14) * Math.PI) / 180;
    return [Math.cos(angle) * 0.5, Math.sin(angle) * 0.5];
  }),
  ...Array.from({ length: 11 }, (unused, step): [number, number] => {
    const angle = ((260 - (160 * step) / 10) * Math.PI) / 180;
    return [0.16 + Math.cos(angle) * 0.41, Math.sin(angle) * 0.41];
  }),
];

/** Paints `glyph` about the origin, units. */
export function paintGlyph(painter: Painter, glyph: LandGlyph): void {
  painter.save();
  painter.lineJoin = 'round';
  if (glyph in COINS) {
    const [coin, device] = COINS[glyph as KeeperGlyph];
    badge(painter, 'coin', coin);
    painter.fillStyle = device;
    painter.strokeStyle = device;
    KEEPER_DEVICES[glyph as KeeperGlyph](painter, coin);
  } else if (glyph === 'resource') {
    painter.fillStyle = PARCHMENT;
    painter.strokeStyle = LIGHT_INK;
    painter.lineWidth = 1.1;
    painter.beginPath();
    painter.arc(0, 0, RESOURCE_HALF, 0, 2 * Math.PI);
    painter.fill();
    painter.stroke();
    painter.fillStyle = LIGHT_INK;
    resourceDevice(painter);
  } else SITE_DEVICES[glyph as SiteGlyph](painter);
  painter.restore();
}

/** A glyph's ground: a coin, a square plate or a diamond, filled, its rim ringed in the parchment inside. */
function badge(painter: Painter, shape: 'coin' | 'square' | 'diamond', fill: string): void {
  const trace = (half: number) => {
    painter.beginPath();
    if (shape === 'coin') painter.arc(0, 0, half, 0, 2 * Math.PI);
    else if (shape === 'square') painter.rect(-half * 0.86, -half * 0.86, half * 1.72, half * 1.72);
    else
      polygon(painter, [
        [0, -half],
        [half, 0],
        [0, half],
        [-half, 0],
      ]);
  };
  painter.fillStyle = fill;
  trace(GLYPH_HALF);
  painter.fill();
  painter.lineWidth = 1.2;
  painter.strokeStyle = PARCHMENT;
  trace(GLYPH_HALF);
  painter.stroke();
  painter.lineWidth = 0.6;
  painter.strokeStyle = 'rgba(238, 222, 190, 0.55)';
  trace(GLYPH_HALF - 1.7);
  painter.stroke();
}

/** A closed path through `points`, begun anew. */
function polygon(painter: Painter, points: readonly Point2[]): void {
  points.forEach(([x, y], index) => (index === 0 ? painter.moveTo(x, y) : painter.lineTo(x, y)));
  painter.closePath();
}

const filled = (painter: Painter, points: readonly Point2[]) => {
  painter.beginPath();
  polygon(painter, points);
  painter.fill();
};

const line = (painter: Painter, width: number, ...points: Point2[]) => {
  painter.lineWidth = width;
  painter.beginPath();
  points.forEach(([x, y], index) => (index === 0 ? painter.moveTo(x, y) : painter.lineTo(x, y)));
  painter.stroke();
};

const ring = (painter: Painter, middle: Point2, radius: number, width: number) => {
  painter.lineWidth = width;
  painter.beginPath();
  painter.arc(middle[0], middle[1], radius, 0, 2 * Math.PI);
  painter.stroke();
};

const disc = (painter: Painter, middle: Point2, radius: number) => {
  painter.beginPath();
  painter.arc(middle[0], middle[1], radius, 0, 2 * Math.PI);
  painter.fill();
};

/** Each keeper's device on their coin, in the device's colour set; `coin` is the coin's, for what is cut through. */
const KEEPER_DEVICES: Readonly<Record<KeeperGlyph, (painter: Painter, coin: string) => void>> = {
  mage: (painter) => filled(painter, outline(star(8, 0.3, 0.12), 16)),
  vault: (painter) => {
    ring(painter, [-1.9, -1.9], 1.6, 1.3);
    line(painter, 1.3, [-0.8, -0.8], [3.4, 3.4]);
    line(painter, 1.2, [2.0, 2.0], [3.3, 0.7]);
    line(painter, 1.2, [3.2, 3.2], [4.3, 2.1]);
  },
  weaponsmith: (painter) => filled(painter, outline(ANVIL, 12, [0.4, -1])),
  armorsmith: (painter, coin) => {
    filled(painter, outline(HELM, 14, [0, -0.2]));
    painter.fillStyle = coin;
    painter.fillRect(-2.6, -1.2, 5.2, 0.9);
    painter.fillRect(-0.4, -1.2, 0.8, 3.4);
  },
  tailor: (painter) => {
    for (const side of [-1, 1]) {
      filled(painter, [
        [side * 0.2, 1.2],
        [side * -0.6, 1.0],
        [side * -2.6, -4.2],
      ]);
      line(painter, 1, [0, 1.2], [side * 1.3, 2.4]);
      ring(painter, [side * 1.9, 3.1], 1.0, 1);
    }
  },
  tack: (painter) => {
    const angles = Array.from({ length: 15 }, (unused, step) => ((140 + (260 * step) / 14) * Math.PI) / 180);
    const band = [
      ...angles.map((angle): Point2 => [Math.cos(angle) * 4.2, -Math.sin(angle) * 4.2 + 0.4]),
      ...[...angles].reverse().map((angle): Point2 => [Math.cos(angle) * 2.6, -Math.sin(angle) * 2.6 + 0.4]),
    ];
    filled(painter, band);
  },
  mail: (painter, coin) => {
    filled(painter, [
      [-4.4, -3],
      [4.4, -3],
      [4.4, 3],
      [-4.4, 3],
    ]);
    painter.strokeStyle = coin;
    line(painter, 0.9, [-4.4, -3], [0, 0.6], [4.4, -3]);
    painter.fillStyle = CLOTH.crimson;
    disc(painter, [0, 0.6], 1.4);
  },
  cabinetmaker: (painter) => {
    line(painter, 1, [-2, -4.2], [-2, 3.8]);
    line(painter, 1, [-2, 0.4], [2.6, 0.4], [2.6, 3.8]);
  },
  // A fish-hook: its shank from the eye, its bend and its barbed point.
  angler: (painter) => {
    ring(painter, [0, -3.6], 0.9, 0.8);
    line(painter, 1.1, [0, -2.7], [0, 1.6]);
    const bend = Array.from({ length: 9 }, (unused, step): Point2 => {
      const angle = (Math.PI * step) / 8;
      return [-1.7 + Math.cos(angle) * 1.7, 1.6 + Math.sin(angle) * 1.9];
    });
    line(painter, 1.1, ...bend, [-3.4, -0.4]);
    line(painter, 0.9, [-3.4, -0.4], [-2.2, 0.6]);
  },
  harbourmaster: (painter) => {
    ring(painter, [0, 0], 3.0, 1.1);
    for (let spoke = 0; spoke < 8; spoke++) {
      const angle = (Math.PI * 2 * spoke) / 8;
      line(painter, 0.8, [0, 0], [Math.cos(angle) * 4.6, Math.sin(angle) * 4.6]);
    }
    disc(painter, [0, 0], 1.0);
  },
  chandler: (painter) => {
    painter.fillRect(-4, 3, 8, 1);
    for (const [x, tall] of [
      [-2.4, 3.2],
      [0, 5.2],
      [2.4, 3.2],
    ] as const) {
      painter.fillRect(x - 0.6, 3 - tall, 1.2, tall);
      filled(painter, [
        [x, 3 - tall - 2.2],
        [x + 0.7, 3 - tall - 0.7],
        [x, 3 - tall - 0.3],
        [x - 0.7, 3 - tall - 0.7],
      ]);
    }
  },
  stormcallers: (painter) => filled(painter, outline(BOLT, 11.5)),
  lamplighters: (painter) => {
    filled(painter, outline(FLAME, 9, [0, 0.6]));
    filled(painter, outline(LAMP, 9, [0, 0.6]));
  },
  veiled: (painter) => {
    filled(painter, outline(CRESCENT, 9.5));
    filled(painter, outline(star(4, 0.12, 0.04), 12, [1.3, 0]));
  },
};

/** Each site's mark: where players land, a public event, a gate and a sealed door, a passage's mouth and a dungeon's
 *  entrance, foes, a beacon, and a passage's lamps. */
const SITE_DEVICES: Readonly<Record<SiteGlyph, (painter: Painter) => void>> = {
  landing: (painter) => {
    painter.fillStyle = PARCHMENT;
    painter.strokeStyle = INK;
    painter.beginPath();
    painter.arc(0, 0, GLYPH_HALF - 0.5, 0, 2 * Math.PI);
    painter.fill();
    ring(painter, [0, 0], GLYPH_HALF - 0.5, 1.4);
    line(painter, 1.5, [-3.5, -3.2], [0, 0.2], [3.5, -3.2]);
    line(painter, 1.5, [-3.5, 0.6], [0, 4.0], [3.5, 0.6]);
  },
  // The bounty board's own "!" on its gold diamond, as it stands over the board in the town.
  board: (painter) => {
    badge(painter, 'diamond', GOLD);
    painter.fillStyle = INK;
    filled(painter, [
      [-0.9, -4.6],
      [0.9, -4.6],
      [0.5, 1.2],
      [-0.5, 1.2],
    ]);
    disc(painter, [0, 3.2], 1.0);
  },
  // A pennant on its pole, in the route's red-brown diamond: where a public event is fought.
  event: (painter) => {
    badge(painter, 'diamond', ROUTE);
    painter.strokeStyle = PARCHMENT;
    painter.fillStyle = PARCHMENT;
    line(painter, 1.2, [-2, 4.4], [-2, -4.4]);
    filled(painter, [
      [-2, -4.4],
      [3.6, -2.5],
      [-2, -0.6],
    ]);
  },
  gate: (painter) => {
    badge(painter, 'square', INK);
    painter.strokeStyle = PARCHMENT;
    painter.lineWidth = 1.3;
    painter.beginPath();
    painter.moveTo(-2.8, 4.4);
    painter.lineTo(-2.8, -0.6);
    painter.arc(0, -0.6, 2.8, Math.PI, 0);
    painter.lineTo(2.8, 4.4);
    painter.stroke();
  },
  door: (painter) => {
    badge(painter, 'square', INK);
    painter.fillStyle = PARCHMENT;
    painter.beginPath();
    painter.moveTo(-2.8, 4.4);
    painter.lineTo(-2.8, -0.6);
    painter.arc(0, -0.6, 2.8, Math.PI, 0);
    painter.lineTo(2.8, 4.4);
    painter.closePath();
    painter.fill();
    painter.fillStyle = INK;
    painter.fillRect(-3.4, 0.6, 6.8, 1.3);
  },
  // Steps going down on the passages' ringed disc: the way down into them.
  passage: (painter) =>
    mission(painter, () => {
      painter.strokeStyle = INK;
      line(painter, 1.3, [-4, -2.6], [-1.4, -2.6], [-1.4, 0], [1.2, 0], [1.2, 2.6], [4, 2.6]);
    }),
  // A bone skull, as the dungeons' tiers are counted in skulls.
  dungeon: (painter) => {
    painter.fillStyle = BONE;
    painter.strokeStyle = INK;
    painter.lineWidth = 1.3;
    painter.beginPath();
    painter.arc(0, -1.4, 5.4, Math.PI * 0.8, Math.PI * 0.2);
    painter.lineTo(3, 2.6);
    painter.lineTo(3, 5.6);
    painter.lineTo(-3, 5.6);
    painter.lineTo(-3, 2.6);
    painter.closePath();
    painter.fill();
    painter.stroke();
    painter.fillStyle = INK;
    for (const side of [-1, 1]) disc(painter, [side * 2.1, -0.9], 1.5);
    filled(painter, [
      [0, 1.2],
      [0.9, 2.6],
      [-0.9, 2.6],
    ]);
    for (const x of [-1.3, 0, 1.3]) line(painter, 0.8, [x, 4], [x, 5.6]);
  },
  lamp: (painter) => lamp(painter, false),
  litLamp: (painter) => lamp(painter, true),
  foes: (painter) => {
    for (const width of [3.2, 1.5]) {
      painter.strokeStyle = width > 2 ? PARCHMENT : ROUTE;
      for (const side of [-1, 1]) {
        line(painter, width, [side * -5, -5], [side * 4, 4]);
        line(painter, width, [side * -1.8, 4.6], [side * 4.6, -1.8]);
      }
    }
  },
  kindle: (painter) => mission(painter, () => filled(painter, outline(FLAME, 13, [0, 3.2]))),
  hold: (painter) => mission(painter, () => ring(painter, [0, 0], 2.8, 1.3)),
  hunt: (painter) =>
    mission(painter, () => {
      for (const [x, y] of [
        [0, -1],
        [0, 1],
        [-1, 0],
        [1, 0],
      ] as const)
        line(painter, 1.3, [x * 1.4, y * 1.4], [x * 4, y * 4]);
    }),
  // Three to bring down: three heads.
  reckoning: (painter) =>
    mission(painter, () => {
      for (const head of [
        [0, -2.4],
        [-2.6, 2],
        [2.6, 2],
      ] as const)
        disc(painter, head, 1.6);
    }),
  gauntlet: (painter) =>
    mission(painter, () =>
      filled(painter, [
        [-3, -3.6],
        [3, -3.6],
        [0.4, 0],
        [3, 3.6],
        [-3, 3.6],
        [-0.4, 0],
      ]),
    ),
  // Waves to beat: three of them.
  ambush: (painter) =>
    mission(painter, () => {
      const wave = (y: number) =>
        Array.from({ length: 9 }, (unused, step): Point2 => [-3.8 + step * 0.95, y - Math.sin(step * 0.785) * 0.8]);
      for (const y of [-2.8, 0, 2.8]) line(painter, 1.1, ...wave(y));
    }),
  // Three tally posts, struck through: broken.
  sever: (painter) =>
    mission(painter, () => {
      for (const x of [-2.2, 0, 2.2]) line(painter, 1.2, [x, -3], [x, 3]);
      line(painter, 1.2, [-3.8, 2.4], [3.8, -2.4]);
    }),
  // A vault: a strongbox, its lid's seam and its lock.
  strongbox: (painter) =>
    mission(painter, () => {
      painter.fillRect(-3.6, -2.2, 7.2, 5.4);
      painter.fillStyle = PARCHMENT;
      painter.fillRect(-3.6, -0.5, 7.2, 0.8);
      disc(painter, [0, 1.7], 0.8);
    }),
  // A reliquary: a casket under a peaked lid, a gem on it.
  reliquary: (painter) =>
    mission(painter, () => {
      filled(painter, [
        [-3.4, 3.4],
        [3.4, 3.4],
        [3.4, -0.4],
        [0, -3.8],
        [-3.4, -0.4],
      ]);
      painter.fillStyle = PARCHMENT;
      filled(painter, [
        [0, -0.2],
        [1.1, 1.1],
        [0, 2.4],
        [-1.1, 1.1],
      ]);
    }),
  beacon: (painter) => {
    painter.fillStyle = PARCHMENT;
    filled(
      painter,
      outline(BEACON, 15.5, [0, 0.6]).map(([x, y]): Point2 => [x * 1.25, y * 1.1]),
    );
    painter.fillStyle = INK;
    filled(painter, outline(BEACON, 15.5, [0, 0.6]));
    painter.strokeStyle = ROUTE;
    for (const side of [-1, 0, 1])
      line(painter, 1, [side * 1.6, -7.4 + Math.abs(side)], [side * 3, -9 + Math.abs(side)]);
  },
};

/** A passages' mark: a parchment disc ringed in the route's red-brown, its kind's device inside. */
function mission(painter: Painter, device: () => void): void {
  painter.fillStyle = PARCHMENT;
  disc(painter, [0, 0], GLYPH_HALF - 0.5);
  painter.strokeStyle = ROUTE;
  painter.fillStyle = ROUTE;
  ring(painter, [0, 0], 6.2, 1.4);
  device();
}

/** A passage's lamp: its lamp in the ink on a parchment disc ringed in the ink; lit, its flame burns gold over it. */
function lamp(painter: Painter, lit: boolean): void {
  painter.fillStyle = PARCHMENT;
  disc(painter, [0, 0], GLYPH_HALF - 0.5);
  painter.strokeStyle = INK;
  ring(painter, [0, 0], GLYPH_HALF - 0.5, 1.3);
  painter.fillStyle = INK;
  filled(painter, outline(LAMP, 9, [0, 1.6]));
  if (!lit) return;
  painter.fillStyle = GOLD;
  filled(painter, outline(FLAME, 9, [0, 1.6]));
}

/** A resource node's device on its small ring: a cut stone, its facets in the parchment, whatever the island gives. */
function resourceDevice(painter: Painter): void {
  filled(painter, [
    [0, -3.4],
    [3, -1],
    [1.8, 2.9],
    [-1.8, 2.9],
    [-3, -1],
  ]);
  painter.strokeStyle = PARCHMENT;
  line(painter, 0.6, [-3, -1], [3, -1]);
  line(painter, 0.6, [0, -3.4], [-0.9, -1]);
  line(painter, 0.6, [0, -3.4], [0.9, -1]);
  line(painter, 0.6, [-0.9, -1], [0, 2.9]);
  line(painter, 0.6, [0.9, -1], [0, 2.9]);
}
