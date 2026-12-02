import { hash } from './emblemGround.ts';

/**
 * The faint scene behind each emblem's nameplate and banner, tied to its icon and where it is had: drawn cell by cell
 * as marks that only shade or lighten the ground a little (`emblemArt.ts`), so the words and the icon stand out most.
 * Each scene is laid round its focal point: `across` counts the small drawing's cells from it (less than 0 to its
 * left), `down` the cells from the top (0 to 24); in the fine drawing both step by half a cell, so it has twice the
 * detail. A bright mark is drawn bright only clear of the words; elsewhere it stands as a faint light.
 */

/** What a scene puts at a cell: nothing; a far or a near silhouette; the sea's darker water; a faint light in the
 *  accent or a faint warm one; and the two bright ones, a light in the ink and a fire's glow. */
export const Mark = { None: 0, Far: 1, Near: 2, Water: 3, Lit: 4, Haze: 5, Bright: 6, Fire: 7 } as const;
export type Mark = (typeof Mark)[keyof typeof Mark];

/** Whether a mark is one of the bright two, kept out of the words' places. */
export const bright = (mark: Mark): boolean => mark === Mark.Bright || mark === Mark.Fire;

type Scene = (across: number, down: number) => Mark;

/** The row the sea meets the sky on. */
const HORIZON = 16;

const { None, Far, Near, Water, Lit, Haze, Bright, Fire } = Mark;

/** A rounded rise `high` cells tall and `wide` across at its foot, centred on `centre`: how far up from its foot it
 *  stands at `across`. */
const rise = (across: number, centre: number, wide: number, high: number): number =>
  Math.max(0, high * (1 - ((across - centre) / (wide / 2)) ** 2));

/** A sharp peak: how far up it stands at `across`. */
const peak = (across: number, centre: number, slope: number, high: number): number =>
  Math.max(0, high - Math.abs(across - centre) * slope);

/** A checker of half the cells, so a glow is dithered rather than filled. */
const dither2 = (across: number, down: number): boolean => (Math.floor(across * 2) + Math.floor(down * 2)) % 2 === 0;

/** Whether `across`, `down` is within a box from `left` to `right` and `top` to `foot`. */
const box = (across: number, down: number, left: number, right: number, top: number, foot: number): boolean =>
  across >= left && across < right && down >= top && down < foot;

/** The sea below `from`: darker water, with faint swell lit in short dashes on alternate rows, laid by `seed`. */
function sea(across: number, down: number, from: number, seed: number): Mark {
  if (down < from) return None;
  const row = Math.floor(down);
  return row % 2 === 0 && hash(Math.floor((across + row * 3) / 5), row, seed) > 0.62 ? Lit : Water;
}

/** A light's path down the water under `centre`, glinting on alternate rows, narrowing toward the viewer's foot. */
const path = (across: number, down: number, centre: number, wide: number): boolean =>
  down >= HORIZON &&
  Math.floor(down) % 2 === 1 &&
  Math.abs(across - centre) < wide - (down - HORIZON) * 0.35 &&
  hash(Math.floor(across), Math.floor(down), 5) > 0.3;

/** A ship under sail, `size` cells to a unit, its waterline at `base` and its middle at `centre`. */
function ship(across: number, down: number, centre: number, base: number, size: number): boolean {
  const x = (across - centre) / size;
  const y = (base - down) / size;
  if (y < 0) return false;
  // The hull, narrower toward its keel, its stern raised.
  if (y < 1.4) return Math.abs(x) < 3.2 + y * 0.6 || (x > 2.6 && x < 4.4 && y < 2.2);
  // Two masts, each a cell wide whatever the size, and their sails, square and stacked, a gap between.
  const masts = [-1.3, 1.5];
  for (const mast of masts) {
    if (Math.abs(across - (centre + mast * size)) < 0.5 && y < 8.4) return true;
    const aside = Math.abs(x - mast);
    if (y > 2.4 && y < 4.6 && aside < 1.7) return true;
    if (y > 5 && y < 7 && aside < 1.3) return true;
  }
  // A jib from the bow.
  return x < -3.2 && x > -5.6 && y > 1.4 && y < 1.4 + (x + 5.6) * 1.6;
}

/** A ship's deck seen along it: its rail along the foot, the rail's stanchions, planks under. */
function deck(across: number, down: number, rail: number): Mark {
  if (down >= rail + 2.5) return Math.floor(down) % 2 === 0 ? Near : Far;
  if (down >= rail && down < rail + 1) return Near;
  if (down >= rail && Math.abs((((across % 6) + 6) % 6) - 3) < 0.5) return Near;
  return None;
}

/** A mast at `centre`, its yards across at `yards` rows, `wide` each, rising from `foot` to `top`. */
function rigged(
  across: number,
  down: number,
  centre: number,
  top: number,
  foot: number,
  yards: readonly number[],
  wide: number,
) {
  if (Math.abs(across - centre) < 0.6 && down >= top && down < foot) return true;
  return yards.some((row, i) => down >= row && down < row + 0.6 && Math.abs(across - centre) < wide - i * 1.5);
}

/** A line from `fromX`, `fromY` to `toX`, `toY`, half a cell either side. */
function line(across: number, down: number, fromX: number, fromY: number, toX: number, toY: number): boolean {
  const [run, fall] = [toX - fromX, toY - fromY];
  const t = Math.max(0, Math.min(1, ((across - fromX) * run + (down - fromY) * fall) / (run * run + fall * fall)));
  return Math.hypot(across - (fromX + t * run), down - (fromY + t * fall)) < 0.5;
}

/** Every scene by its name, as an emblem's art names it. */
export const SCENES: Readonly<Record<string, Scene>> = {
  // The plain sail: a lone sail far out on a calm sea, a low cloud bank behind it.
  'far-sail'(across, down) {
    if (ship(across, down, 0, HORIZON, 0.6)) return Near;
    if (down > 9 && down < 11 && Math.abs(across - 20) < 26 - (down - 9) * 6) return Far;
    if (path(across, down, 0, 4)) return Bright;
    return sea(across, down, HORIZON, 21);
  },
  // The Founder: a harbour at first light, its quay, the masts of moored ships, the dawn warm along the horizon.
  'harbour-dawn'(across, down) {
    if (down >= 17 && down < 19 && across > -40) return Near;
    for (const centre of [-20, -4, 12]) if (ship(across, down, centre, 17, 0.75)) return Far;
    if (
      box(across, down, 28, 40, 11, 17) ||
      (peak(across, 34, 1.2, 4) > 0 && down >= 7 && down < 11 && down >= 11 - peak(across, 34, 1.2, 4))
    )
      return Near;
    if (down > HORIZON - 2 && down < HORIZON - 1 && Math.abs(across - 4) < 10) return Fire;
    if (down >= HORIZON - 5 && down < HORIZON - 1 && Math.floor(down) % 2 === 0) return Haze;
    return down >= 19 ? sea(across, down, 19, 22) : None;
  },
  // Deckhand: a plain deck, a single mast with its sail furled, a coil of rope.
  'deck-plain'(across, down) {
    if (rigged(across, down, 0, 3, 20, [7], 6)) return Far;
    if (down > 7.6 && down < 9 && Math.abs(across) < 5) return Far;
    if (Math.hypot(across - 12, (down - 18.5) * 1.6) < 2.6 && Math.hypot(across - 12, (down - 18.5) * 1.6) > 1.2)
      return Near;
    return deck(across, down, 19);
  },
  // Boatswain: the deck rigged, two masts, the shrouds' ratlines, a sail set.
  'deck-rigged'(across, down) {
    for (const centre of [-16, 10]) {
      if (rigged(across, down, centre, 2, 20, [5, 10], 8)) return Far;
      if (down > 5.6 && down < 10 && Math.abs(across - centre) < 7.4 - (down - 5.6) * 0.2) return Lit;
      for (const side of [-1, 1]) if (line(across, down, centre, 3, centre + side * 9, 19)) return Far;
      if (
        down > 11 &&
        down < 19 &&
        Math.abs(across - centre) < 9 &&
        Math.floor(down) % 3 === 0 &&
        Math.abs(across - centre) > (19 - down) * 0.3
      )
        return Far;
    }
    return deck(across, down, 19);
  },
  // First Mate: the quarterdeck's balustrade, tall masts in full rig, and the sea beyond with isles to be spied.
  'deck-grand'(across, down) {
    if (down >= 18 && (down < 19 || Math.abs((((across % 3) + 3) % 3) - 1.5) < 0.7)) return Near;
    for (const centre of [-24, 2, 26]) {
      if (rigged(across, down, centre, 1, 18, [4, 8, 12], 7)) return Far;
      for (const side of [-1, 1]) if (line(across, down, centre, 2, centre + side * 7, 17)) return Far;
    }
    if (HORIZON - down > 0 && HORIZON - down < rise(across, 14, 20, 3) + rise(across, -12, 12, 2)) return Far;
    return sea(across, down, HORIZON, 23);
  },
  // Captain: one ship out on the horizon.
  'fleet-one'(across, down) {
    if (ship(across, down, 0, HORIZON, 1)) return Near;
    if (down > 4 && down < 6 && across > -30 && across < 10) return Far;
    return sea(across, down, HORIZON, 24);
  },
  // Commodore: three ships in line under the first stars.
  'fleet-three'(across, down) {
    for (const [centre, size] of [
      [-26, 0.6],
      [0, 0.85],
      [24, 0.6],
    ] as const)
      if (ship(across, down, centre, HORIZON, size)) return Near;
    if (down < 9 && hash(Math.floor(across), Math.floor(down), 17) > 0.985) return Bright;
    return sea(across, down, HORIZON, 25);
  },
  // Admiral: the fleet entire, a long line of ships under their pennants.
  'fleet-armada'(across, down) {
    for (let centre = -48; centre <= 48; centre += 12) {
      const size = 0.5 + (1 - Math.abs(centre) / 60) * 0.5;
      if (ship(across, down, centre, HORIZON, size)) return Math.abs(centre) < 14 ? Near : Far;
      if (
        down >= HORIZON - 9 * size &&
        down < HORIZON - 8.4 * size &&
        across > centre - 1.3 * size &&
        across < centre + 2 * size
      )
        return Lit;
    }
    return sea(across, down, HORIZON, 26);
  },
  // Saltmere: Overlook's headland and its round lighthouse-citadel on a stepped base, the beam out over the sea.
  overlook(across, down) {
    const head = rise(across, 8, 44, 6);
    if (down >= HORIZON - head && down < HORIZON) return Near;
    if (box(across, down, 2, 14, HORIZON - 9, HORIZON - 5) || box(across, down, 4, 12, HORIZON - 12, HORIZON - 9))
      return Near;
    if (box(across, down, 6, 10, HORIZON - 15, HORIZON - 12)) return Near;
    if (box(across, down, 6.5, 9.5, HORIZON - 16, HORIZON - 15)) return Bright;
    if (
      down > 0.5 &&
      down < HORIZON - 12 &&
      across < 6 &&
      across > -30 &&
      Math.abs(down - (HORIZON - 15.5) + (6 - across) * 0.12) < 0.6
    )
      return Lit;
    return sea(across, down, HORIZON, 27);
  },
  // Cairnwatch: the aqueduct striding along the coast on its arches, its cistern keep at its head.
  aqueduct(across, down) {
    const top = 8;
    if (box(across, down, 18, 28, 3, HORIZON)) return box(across, down, 21, 23, 6, 8) ? Bright : Near;
    if (box(across, down, 17, 29, 2, 3) && Math.floor(across) % 2 === 0) return Near;
    if (across < 18 && across > -60 && down >= top && down < HORIZON) {
      const bay = ((across % 8) + 8) % 8;
      const arch = down > top + 2.2 && Math.hypot(bay - 4, Math.max(0, top + 5 - down)) < 3;
      return down < top + 1.4 || !arch ? Far : None;
    }
    if (HORIZON - down > 0 && HORIZON - down < rise(across, 0, 90, 2)) return Far;
    return sea(across, down, HORIZON, 28);
  },
  // Elmhaven: the great hall's six roofed tiers and gilded spire, among the elms.
  'elm-hall'(across, down) {
    for (let tier = 0; tier < 6; tier++) {
      const half = 10 - tier * 1.5;
      const foot = 20 - tier * 2.2;
      if (down >= foot - 2.2 && down < foot && Math.abs(across) < half - (foot - down) * 0.9) return Near;
    }
    if (Math.abs(across) < 0.6 && down >= 2 && down < 7) return Near;
    if (Math.abs(across) < 0.6 && down >= 1 && down < 2) return Bright;
    for (const centre of [-26, -17, 17, 27, 36])
      if (
        Math.hypot(across - centre, (down - 15) * 1.2) < 4.4 + hash(centre, 1, 2) * 2 ||
        (Math.abs(across - centre) < 0.6 && down >= 15 && down < 20)
      )
        return Far;
    return down >= 20 ? Far : None;
  },
  // Sunspire: the ziggurat's five tiers, its golden dome and needle spire, in a heat haze.
  ziggurat(across, down) {
    for (let tier = 0; tier < 5; tier++)
      if (box(across, down, -14 + tier * 2.4, 14 - tier * 2.4, 18 - tier * 2, 20 - tier * 2)) return Near;
    if (Math.hypot(across, (down - 10) * 1.3) < 4 && down < 10.5) return Lit;
    if (Math.abs(across) < 0.6 && down >= 1 && down < 7) return Near;
    if (down >= 20) return Far;
    return down > 11 &&
      down < 18 &&
      Math.floor(down) % 3 === 0 &&
      Math.abs(across) > 14 &&
      hash(Math.floor(across / 6), down, 4) > 0.4
      ? Haze
      : None;
  },
  // Goldreach: nine round towers walled about a keep and its tall conical roof, the fields of grain before them.
  'granary-ring'(across, down) {
    if (Math.abs(across) < 4 && down >= 9 && down < 16) return Near;
    if (down >= 2 && down < 9 && Math.abs(across) < (down - 2) * 0.62) return Near;
    for (let centre = -24; centre <= 24; centre += 6) {
      if (Math.abs(across - centre) < 1.6 && down >= 10 && down < 16) return Near;
      if (Math.abs(across - centre) < (down - 8) * 1.1 && down >= 8 && down < 10) return Near;
    }
    if (Math.abs(across) < 25 && down >= 12 && down < 16) return Far;
    if (down >= 16) return Math.floor(down) % 2 === 0 && (((across + down * 2) % 4) + 4) % 4 < 1 ? Haze : Far;
    return None;
  },
  // Mistfall: the stepped temple of nine steps, its stair and shrine, banks of mist drifting across.
  'mist-temple'(across, down) {
    const mist = down > 6 && Math.floor(down) % 4 === 1 && Math.sin(across / 7 + down) > 0.2;
    if (mist) return Lit;
    for (let step = 0; step < 9; step++)
      if (box(across, down, -18 + step * 1.8, 18 - step * 1.8, 19 - step * 1.4, 20.4 - step * 1.4))
        return Math.abs(across) < 2 ? Far : Near;
    if (box(across, down, -2.5, 2.5, 4.4, 7.4)) return Near;
    if (box(across, down, -1, 1, 5.4, 7.4)) return Bright;
    return down >= 20 ? sea(across, down, 20, 29) : None;
  },
  // Windmere: the ring of standing stones round its altar, and windmill towers on the ridge facing the sea wind.
  windmills(across, down) {
    if (down >= HORIZON && down < HORIZON + 2 && Math.abs(across) < 50) return Far;
    for (const centre of [-30, -14, 14, 30]) {
      if (Math.abs(across - centre) < 1.8 - (down - 9) * -0.05 && down >= 8 && down < HORIZON) return Near;
      const [run, fall] = [across - centre, down - 8];
      const angle = Math.atan2(fall, run) + centre;
      if (Math.hypot(run, fall) < 6 && Math.abs(Math.sin(angle * 2)) < 0.18) return Far;
    }
    for (let centre = -8; centre <= 8; centre += 4)
      if (box(across, down, centre - 0.8, centre + 0.8, HORIZON - 4, HORIZON)) return Near;
    if (down < 8 && Math.floor(down) % 3 === 1 && Math.sin(across / 9 - down) > 0.6) return Lit;
    return sea(across, down, HORIZON + 2, 30);
  },
  // Fenhallow: the bell tower leaning toward the sea from its stone plinth, the reeds, the still fen holding it.
  'fen-tower'(across, down) {
    const lean = (HORIZON - down) * 0.09;
    if (box(across, down, -6, 6, HORIZON - 2, HORIZON)) return Near;
    if (down >= 2 && down < HORIZON - 2 && Math.abs(across - lean) < 2.6)
      return box(across - lean, down, -1, 1, 4, 6) ? Bright : Near;
    if (down >= 1 && down < 2 && Math.abs(across - 1.3) < 1.6) return Near;
    if (
      down >= HORIZON &&
      down < HORIZON + 6 &&
      Math.abs(across + (down - HORIZON) * 0.09) < 2.4 &&
      Math.floor(down) % 2 === 0
    )
      return Far;
    const reed = hash(Math.floor(across), 0, 8);
    if (
      down < HORIZON &&
      down >= HORIZON - 2 - reed * 4 &&
      reed > 0.55 &&
      Math.abs(across) > 8 &&
      Math.abs(across) < 20
    )
      return Far;
    return down >= HORIZON ? Water : None;
  },
  // Rimeholt: the two whalebone tusks rising from the sea wall to meet over the harbour mouth, ice peaks beyond.
  'tusk-gate'(across, down) {
    // Each tusk an arc from its foot on the wall up to the other's tip, thinning as it rises.
    for (const side of [-1, 1]) {
      const curve = Math.hypot(across + side * 1.5, down - 17);
      if (Math.abs(curve - 12.4) < 0.6 + (down - 5) * 0.08 && down < 17 && side * across > -1) return Near;
    }
    if (down >= 17 && down < 19 && Math.abs(across) > 3 && Math.abs(across) < 18) return Near;
    if (down >= 17 - Math.max(peak(across, -30, 0.8, 9), peak(across, 34, 0.7, 11)) && down < 17)
      return down < 17 - Math.max(peak(across, -30, 0.8, 9), peak(across, 34, 0.7, 11)) + 1.2 ? Lit : Far;
    if (down >= 19 && Math.floor(down) % 2 === 0 && hash(Math.floor(across / 4), Math.floor(down), 6) > 0.7) return Lit;
    return sea(across, down, 17, 31);
  },
  // Stewardfall: the Drowned Vale, its spires standing under still water, light falling through it.
  'vale-drowned'(across, down) {
    if (down >= 5 && down < 5.8) return Lit;
    for (const [centre, high] of [
      [-20, 9],
      [-6, 15],
      [8, 12],
      [22, 8],
    ] as const) {
      const top = 23 - high;
      if (down >= top && Math.abs(across - centre) < Math.min(2.6, (down - top) * 0.45 + 0.5))
        return down > 5 ? Near : Far;
    }
    const shaft = across - down * 0.5;
    if (down > 5.8 && Math.abs(across) < 28 && ((shaft % 13) + 13) % 13 < 1.2 && Math.floor(down) % 2 === 0) return Lit;
    return down > 5.8 ? Water : None;
  },
  // Forged in the Vale: the same spires, burning, their feet in fire and smoke rising.
  'vale-burning'(across, down) {
    for (const [centre, high] of [
      [-20, 9],
      [-6, 15],
      [8, 12],
      [22, 8],
    ] as const) {
      const top = 23 - high;
      if (down >= top && Math.abs(across - centre) < Math.min(2.6, (down - top) * 0.45 + 0.5)) return Near;
      if (
        down < top &&
        down > top - 8 &&
        Math.abs(across - centre - Math.sin(down / 2) * 1.5) < 1.6 + (top - down) * 0.2
      )
        return Far;
    }
    if (down >= 20) {
      // Tongues of flame three cells wide, each peaked in its middle, of their own heights.
      const tongue =
        (1 + hash(Math.floor(across / 3), 0, 14) * 2.5) * (1 - Math.abs(((((across / 3) % 1) + 1) % 1) - 0.5) * 2);
      if (down >= 23 - tongue && Math.abs(across) < 34) return Fire;
      // A dithered glow a cell over each tongue, only where it burns, so no strip of it runs under the words.
      return down >= 22 - tongue && Math.abs(across) < 34 && dither2(across, down) ? Haze : None;
    }
    return None;
  },
  // Sealbreaker: an Elite Dungeon's great doors, sealed by a ring at their meeting, pillars either side.
  'sealed-doors'(across, down) {
    if (box(across, down, -14, -10, 3, 23) || box(across, down, 10, 14, 3, 23)) return Near;
    if (box(across, down, -16, 16, 1.5, 3)) return Near;
    if (box(across, down, -9, 9, 5, 23)) {
      if (Math.abs(across) < 0.6) return Near;
      const ring = Math.hypot(across, down - 13);
      if (ring > 3 && ring < 4.2) return Bright;
      return (Math.floor(down) % 5 === 0 && Math.abs(across) > 1) || Math.abs(Math.abs(across) - 5) < 0.4 ? Far : None;
    }
    return down >= 23 ? Far : None;
  },
  // Lightless: a lightless deep, the dark falling away under a far cave mouth, a few motes drifting.
  abyss(across, down) {
    const roof = 4 + rise(across, -10, 40, 3) + rise(across, 22, 30, 4);
    // The cave's rock, its edge caught by a last faint light, so it reads on the darkest ground.
    if (down < roof) return down >= roof - 0.6 ? Lit : Near;
    const floor = 22 - rise(across, 6, 50, 5);
    if (down > floor) return down <= floor + 0.6 ? Lit : Near;
    if (down > roof + 2 && down < floor - 2 && hash(Math.floor(across), Math.floor(down), 12) > 0.992) return Bright;
    return Math.abs(across - 6) < 6 && down > roof && down < floor ? Water : Far;
  },
  // Stormcallers: the storm, its clouds, its rain slanting down, a fork of lightning far off.
  storm(across, down) {
    if (down < 7 && Math.sin(across / 6) * 1.5 + Math.sin(across / 2.5) > down - 5.5) return Near;
    if (line(across, down, 6, 6, 3, 11) || line(across, down, 3, 11, 7, 12) || line(across, down, 7, 12, 4, 18))
      return Bright;
    if (
      (((across + down * 0.6) % 5) + 5) % 5 < 0.6 &&
      down > 7 &&
      hash(Math.floor((across + down * 0.6) / 5), Math.floor(down / 3), 9) > 0.5
    )
      return Lit;
    return sea(across, down, 18, 32);
  },
  // Lamplighters: a row of lamps on their posts along a quay at dusk, each a small warm light.
  'lamp-quay'(across, down) {
    if (down >= 18 && down < 20) return Near;
    for (let centre = -36; centre <= 36; centre += 12) {
      if (Math.abs(across - centre) < 0.6 && down >= 9 && down < 18) return Near;
      if (box(across, down, centre - 1.2, centre + 1.2, 7, 9)) return Fire;
      if (Math.hypot(across - centre, down - 8) < 2.6 && dither2(across, down)) return Haze;
    }
    return down >= 20 ? sea(across, down, 20, 33) : None;
  },
  // The Veiled: veils hanging in folds, swaying, a mist between them.
  veil(across, down) {
    const fold = Math.sin(across / 2.2 + Math.sin(down / 4) * 1.4);
    const hem = 18 + Math.sin(across / 5) * 2;
    if (down < hem && Math.abs(across) < 40) return fold > 0.55 ? Lit : fold < -0.6 ? Near : Far;
    return down > hem + 2 && Math.sin(across / 8 + down) > 0.7 ? Lit : None;
  },
  // Deep Kraken: its arms rising from the sea round a ship.
  'kraken-rise'(across, down) {
    if (ship(across, down, 2, HORIZON, 0.7)) return Near;
    for (const [centre, high, bend] of [
      [-14, 12, 1],
      [-6, 7, -1],
      [16, 13, -1],
      [24, 8, 1],
    ] as const) {
      const up = HORIZON - down;
      if (up < 0 || up > high) continue;
      const curl = Math.sin((up / high) * Math.PI * 1.2) * 3 * bend;
      if (Math.abs(across - centre - curl) < 1.8 - (up / high) * 1.1) return Near;
    }
    return sea(across, down, HORIZON, 34);
  },
  // Trident: great curling waves, their crests breaking.
  'curling-waves'(across, down) {
    const wave = ((across % 24) + 24) % 24;
    const crest = 9 + Math.abs(wave - 12) * 0.6;
    if (down >= crest && down < crest + 1 && wave < 16) return Lit;
    const curl = Math.hypot(wave - 15, down - 11);
    if (curl < 3.2 && curl > 1.8 && down < 12) return Lit;
    if (down >= crest) return down < crest + 4 ? Far : Water;
    return None;
  },
  // Red Sky: banded red clouds at dusk over the sea, a ship's silhouette against them.
  'red-clouds'(across, down) {
    if (ship(across, down, 0, HORIZON, 0.8)) return Near;
    for (const row of [4, 8, 12])
      if (down >= row && down < row + 1.4 && Math.sin(across / (6 + row / 2) + row) > -0.1) return Haze;
    return sea(across, down, HORIZON, 35);
  },
  // Moonwake: a ship's wake silvered by the moon above, a long path of light behind it.
  'moon-wake'(across, down) {
    if (ship(across, down, 10, HORIZON + 2, 0.8)) return Near;
    if (
      down >= HORIZON + 1 &&
      Math.abs(down - (HORIZON + 1.5 + (6 - across) * 0.18)) < 0.6 + (6 - across) * 0.04 &&
      across < 6 &&
      across > -40
    )
      return Math.floor(across) % 3 === 0 ? Bright : Lit;
    return sea(across, down, HORIZON, 36);
  },
  // Crossed Cutlasses: a fighting deck, barrels and a gun at its rail, a hanging lantern.
  'fighting-deck'(across, down) {
    if (box(across, down, -18, -12, 11, 17) || box(across, down, 20, 25, 12, 17)) return Far;
    if (box(across, down, 2, 12, 13, 15) || Math.hypot(across - 4, down - 16) < 1.6) return Near;
    if (Math.abs(across + 26) < 0.6 && down < 17) return Far;
    if (box(across, down, -30, -22, 3, 4)) return Far;
    if (box(across, down, -27, -25, 5, 7)) return Bright;
    return deck(across, down, 17);
  },
  // Bone Mark: a black flag streaming from a masthead, the hull under it.
  'black-flag'(across, down) {
    if (ship(across, down, -16, 21, 0.6)) return Near;
    if (Math.abs(across) < 0.6 && down >= 1 && down < 21) return Near;
    const wave = Math.sin(across / 3) * 1.2;
    if (across > 0 && across < 18 && down > 2 + wave && down < 11 + wave - across * 0.1)
      return Math.floor(across / 3) % 2 === 0 ? Near : Far;
    // A dusk in the accent behind them, so the black reads against it.
    if (down >= 21) return Water;
    const dusk = 1 - Math.abs(across - 4) / 30 - Math.max(0, 8 - down) * 0.12;
    return down > 3 && dither2(across, down) && hash(Math.floor(across), Math.floor(down * 2), 15) < dusk * 1.6
      ? Lit
      : None;
  },
  // The Deep's seal: shafts of light falling into the fathoms, a whale's shape passing far below.
  fathoms(across, down) {
    if (
      Math.hypot((across - 12) / 2.6, down - 17) < 3.4 ||
      line(across, down, 20, 17, 26, 14) ||
      line(across, down, 20, 17, 26, 20)
    )
      return Far;
    for (const centre of [-24, -8, 6]) if (Math.abs(across - centre - down * 0.6) < 1.4 - down * 0.04) return Lit;
    return down > 12 ? Water : None;
  },
  // The Drowned Vale's seal: the vale's spires standing broken in its drained bed, the old waterline on them.
  'vale-broken'(across, down) {
    for (const [centre, high] of [
      [-22, 6],
      [-8, 12],
      [6, 9],
      [20, 13],
    ] as const) {
      const top = 22 - high;
      const broken = down < top + 1.5 && across - centre > 0;
      if (down >= top && Math.abs(across - centre) < 2.4 && !broken) return down > 15 && down < 16 ? Lit : Near;
    }
    if (down >= 22) return Far;
    return down > 15 && down < 16 ? Lit : None;
  },
  // Saltmere's seal: the coast's watch fires along its cliffs, each on its own height.
  'watch-fires'(across, down) {
    const cliff = HORIZON - 3 - Math.abs(Math.sin(across / 9)) * 4;
    if (down >= cliff && down < HORIZON + 1) return Near;
    for (let centre = -36; centre <= 36; centre += 18) {
      const top = HORIZON - 3 - Math.abs(Math.sin(centre / 9)) * 4;
      if (box(across, down, centre - 1, centre + 1, top - 3, top)) return Near;
      if (box(across, down, centre - 0.8, centre + 0.8, top - 4.5, top - 3)) return Fire;
      if (Math.hypot(across - centre, down - top + 4) < 2.6 && dither2(across, down)) return Haze;
    }
    return sea(across, down, HORIZON + 1, 37);
  },
  // The Angler's Mark: a quay at dawn, a rod out from it over the water, its line down to the float, the sun rising.
  'anglers-dawn'(across, down) {
    if (box(across, down, -40, -10, HORIZON - 1, 25) || box(across, down, -14, -12, HORIZON - 1, 22)) return Near;
    if (line(across, down, -12, HORIZON - 2, 6, 4)) return Near;
    if (line(across, down, 6, 4, 9, HORIZON + 3)) return Far;
    if (box(across, down, 8.5, 9.5, HORIZON + 2.5, HORIZON + 3.5)) return Bright;
    if (down < HORIZON && Math.hypot(across - 18, down - HORIZON) < 4) return Bright;
    if (down < HORIZON && Math.hypot(across - 18, down - HORIZON) < 7 && dither2(across, down)) return Haze;
    if (path(across, down, 18, 4)) return Lit;
    return sea(across, down, HORIZON, 38);
  },
  // The Angler's seal, Every Water: a shore, open sea and a school's broken water far out, fish leaping from it.
  'every-water'(across, down) {
    if (down >= HORIZON - 2 + rise(across, -34, 20, 3) * -1 && across < -26 && down < HORIZON + 1) return Near;
    for (const [centre, high] of [
      [-6, 3],
      [4, 5],
      [14, 2],
    ] as const)
      if (Math.abs(Math.hypot(across - centre, (down - HORIZON) * 1.6) - high) < 0.55 && down < HORIZON) return Near;
    if (down >= HORIZON && down < HORIZON + 3 && Math.abs(across - 4) < 14 && dither2(across, down)) return Lit;
    return sea(across, down, HORIZON, 39);
  },
};
