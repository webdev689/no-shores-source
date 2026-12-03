// A dungeon's light: no sky and no sun. Each light burns in its kind's colour and fades to nothing at its reach,
// flickering as its kind does; a faint light lies everywhere, in the mood of the style of the cell, so a wall past
// every light still reads. The page lights the figures by the same sums the shader lights the walls by (`LIGHT_WGSL`).
import { CLOTH_COLOURS } from '../city/pictures.ts';
import { breath, flicker, LIGHT_MOTION_WGSL } from '../sky/flicker.ts';
import { coldRooms, coldTorch } from './dungeonDread.ts';
import { digOf } from './dungeonDig.ts';
import { fixtureFlames } from './dungeonFixtures.ts';
import { type DungeonLayout, FIXTURE, openAt, SIDE_STEPS, storeysOf, type StyleKey } from './dungeonLayout.ts';
import { torchFlame } from './dungeonMesh.ts';
import { FALLS, ringLight } from './dungeonCollapses.ts';
import { reachOf, type Spaces, spacesOf, STOREY_BITS } from './dungeonSpaces.ts';

type Colour = readonly [number, number, number];
type Point = readonly [number, number, number];

/** How a kind of light burns: its colour at its foot, how far it reaches (m), how deep a flame's flicker it burns
 *  with (0 none), how deep a glow's slow breath (none: it holds; `breath` in ../sky/flicker.ts), whether still
 *  water shows its gleam (unless false), and how much nearer than its reach it ranks among the lights burning (m). */
export interface Burning {
  readonly colour: Colour;
  readonly reach: number;
  readonly flicker: number;
  readonly breath?: number;
  readonly gleams?: boolean;
  readonly seenAcross?: number;
}

/** How much nearer a great space's own lights rank than their reach (m): seen across it from its doorways, they
 *  light its far walls before the torches of corridors out of sight on its storeys. */
const SEEN_ACROSS_M = 24;

/** Each kind of light: a wall's torch, the fixtures (`FIXTURE`, in its order), the open portal, and the landmarks'
 *  glows past the fixtures': a spirit's pale green, daylight down a shaft, water's faint teal and a rune's violet.
 *  Water's glow is the water's own, lying on it, so it lights round it but makes no gleam on it. The dig's cold light
 *  under its canvas (`dungeonDig.ts`) is a pale blue, breathing slowly. A great space's lights reach across it: a great
 *  fire's, a shaft of sunlight's down from its roof, falling water's cold sheen, an engine's seams glowing as embers
 *  do, and a buried city's lit windows, which light only their street. */
export const LIGHT_KINDS = {
  torch: { colour: [1.5, 0.95, 0.5], reach: 8, flicker: 1 },
  brazier: { colour: [1.8, 0.9, 0.4], reach: 9, flicker: 1.2 },
  greatBrazier: { colour: [1.8, 0.9, 0.4], reach: 12, flicker: 1.2 },
  candles: { colour: [1.25, 1.0, 0.68], reach: 4.5, flicker: 0.7 },
  crystals: { colour: [0.45, 1.0, 1.25], reach: 7, flicker: 0, breath: 0.75 },
  lantern: { colour: [1.45, 1.05, 0.6], reach: 8, flicker: 0.35 },
  hearth: { colour: [1.9, 0.8, 0.32], reach: 9.5, flicker: 1.3 },
  fungus: { colour: [0.6, 1.2, 0.5], reach: 5.5, flicker: 0, breath: 0.75 },
  portal: { colour: [0.85, 0.95, 1.4], reach: 8, flicker: 0, breath: 0.75 },
  spirit: { colour: [0.8, 1.25, 0.9], reach: 6, flicker: 0, breath: 0.5 },
  daylight: { colour: [1.1, 1.2, 1.35], reach: 14, flicker: 0 },
  water: { colour: [0.22, 0.55, 0.6], reach: 5, flicker: 0, breath: 0.25, gleams: false },
  rune: { colour: [0.85, 0.4, 1.4], reach: 6, flicker: 0, breath: 1 },
  hum: { colour: [0.13, 0.42, 1.25], reach: 4, flicker: 0, breath: 1 },
  chandelier: { colour: [1.25, 1.0, 0.68], reach: 7, flicker: 0.7 },
  greatFire: { colour: [1.9, 0.95, 0.42], reach: 18, flicker: 1.2, seenAcross: SEEN_ACROSS_M },
  sunbeam: { colour: [1.25, 1.2, 1.05], reach: 22, flicker: 0, breath: 0.15, seenAcross: SEEN_ACROSS_M },
  falls: { colour: [0.35, 0.6, 0.75], reach: 14, flicker: 0, breath: 0.3, seenAcross: SEEN_ACROSS_M },
  engine: { colour: [1.5, 0.5, 0.16], reach: 14, flicker: 0.3, breath: 0.6, seenAcross: SEEN_ACROSS_M },
  window: { colour: [1.45, 1.0, 0.55], reach: 8, flicker: 0.3 },
  relic: { colour: [1.05, 0.95, 0.72], reach: 5, flicker: 0 },
} as const satisfies Record<string, Burning>;

/** A cold torch, or a chandelier come down: no light and no reach. */
export const COLD: Burning = { colour: [0, 0, 0], reach: 0, flicker: 0 };

/** The fixtures' kinds by their number in the layout. */
export const FIXTURE_KINDS: readonly Burning[] = [
  LIGHT_KINDS.brazier,
  LIGHT_KINDS.candles,
  LIGHT_KINDS.crystals,
  LIGHT_KINDS.lantern,
  LIGHT_KINDS.hearth,
  LIGHT_KINDS.fungus,
  LIGHT_KINDS.greatBrazier,
];

/** A landmark's glows by their kind's number (`landmarks.json` `glowKinds`): the fixtures' kinds a landmark burns,
 *  then its own. */
export const GLOW_KINDS: readonly Burning[] = [
  ...FIXTURE_KINDS.slice(0, FIXTURE.greatBrazier),
  LIGHT_KINDS.spirit,
  LIGHT_KINDS.daylight,
  LIGHT_KINDS.water,
  LIGHT_KINDS.rune,
];
/** A great space's sights' glows' kinds, numbered on past the landmarks' (crates/dungeon/src/sights.rs `GREAT_FIRE`
 *  on); a sight's shore glows with the fixtures' crystals or fungus. */
export const SIGHT_GLOW_KINDS: readonly Burning[] = [
  LIGHT_KINDS.greatFire,
  LIGHT_KINDS.sunbeam,
  LIGHT_KINDS.falls,
  LIGHT_KINDS.engine,
  LIGHT_KINDS.window,
];
/** A great fire's glow's kind, and how far over its bowl or basket its light burns (m), as the crate stands it. */
export const GREAT_FIRE = 10;
export const GREAT_FIRE_OVER_M = 0.6;
/** A great fire's flames: how tall they leap and how wide along its bowl they burn (m). */
const GREAT_FLAME_M = { tall: 1.5, wide: 0.7 };

/** The lantern on the post by the dig's ledgers: a lantern's light, reaching less far. */
const LEDGERS_LANTERN: Burning = { ...LIGHT_KINDS.lantern, reach: 5 };

/** The faint light everywhere, by style: the crypt's cold grey-blue, the halls' plain grey, the cells' sickly green,
 *  the sanctum's pale gold, the caverns' deep teal, the mines' dusty brown, the chalk's pale cream and the barrow's
 *  grey-green. */
export const MOODS: Readonly<Record<StyleKey, Colour>> = {
  crypt: [0.17, 0.2, 0.28],
  halls: [0.2, 0.2, 0.22],
  cells: [0.18, 0.24, 0.18],
  sanctum: [0.26, 0.23, 0.17],
  caverns: [0.13, 0.24, 0.26],
  mines: [0.25, 0.2, 0.15],
  chalk: [0.26, 0.25, 0.22],
  barrow: [0.17, 0.22, 0.2],
};

/** A story mission's dig (its last block, in the mines' look) wears a darker mood than the mines' dusty brown: the
 *  floor away from the pit's cold light stays dark, warm only where the Tithe's lantern reaches. */
export const DIG_MOOD: Colour = [0.075, 0.07, 0.065];

/** The faint light everywhere in a look of `layout`: its style's mood, the dig's own in a story mission's mines. */
export function moodOf(layout: Pick<DungeonLayout, 'mission'>, style: StyleKey): Colour {
  return layout.mission?.pit && style === 'mines' ? DIG_MOOD : MOODS[style];
}

/** Set in a cell's word for rock, over its look, and for a great space's, under it; and from JOINS_SHIFT the bits of
 *  the joins the cell lies in (`dungeonSpaces.ts`), a space's join bits moved there from STOREY_BITS. */
export const CELL_ROCK = 1 << 8;
export const CELL_SPACE = 1 << 7;
export const JOINS_SHIFT = 9;
/** How much brighter the faint light lies in a great space than its style's mood, so its far walls and its floor
 *  still read across it past every light. */
export const SPACE_MOOD = 1.6;

/** Whether a cell (its column and row, on a storey) lies in a great space: over its floor room, from the top storey
 *  down to the floor. */
export function inGreatSpace(layout: DungeonLayout, column: number, row: number, storey: number): boolean {
  return (layout.spaces ?? []).some((space) => {
    const room = layout.rooms[space.floor];
    if (!room || storey > (room.storey ?? 0)) return false;
    return column >= room.x && row >= room.y && column < room.x + room.width && row < room.y + room.depth;
  });
}

/** Each cell's word for the shader, storey by storey: its look for its mood, an open cell's own and rock the look of
 *  the first open cell beside it on its storey (east, south, west, north), so a face that lies a little into the rock,
 *  as a cave's wall bulges, takes the mood of its room; `CELL_SPACE` in a great space, rock taking it from that cell
 *  beside it; on rock `CELL_ROCK`, so still water mirrors no flame that rock hides; and its joins' bits. */
export function cellWords(layout: DungeonLayout): Uint32Array {
  const spaces = spacesOf(layout);
  const plane = layout.columns * layout.rows;
  const spaced = (column: number, row: number, storey: number) =>
    inGreatSpace(layout, column, row, storey) ? CELL_SPACE : 0;
  return Uint32Array.from(layout.cellLooks, (look, cell) => {
    const joins = ((spaces.cells.get(cell) ?? 0) / 2 ** STOREY_BITS) * 2 ** JOINS_SHIFT;
    const storey = Math.floor(cell / plane);
    const [column, row] = [cell % layout.columns, Math.floor((cell % plane) / layout.columns)];
    if (look >= 0) return look + spaced(column, row, storey) + joins;
    const open = SIDE_STEPS.find(([east, south]) => openAt(layout, column + east, row + south, storey));
    const beside = open ? storey * plane + (row + open[1]) * layout.columns + column + open[0] : -1;
    const from = open ? spaced(column + open[0], row + open[1], storey) : 0;
    return CELL_ROCK | from | Math.max(0, layout.cellLooks[beside] ?? 0);
  });
}

/** Each seal's colour, its arena's banners' cloth: the Litany's veiled dusk as its runes glow, the Weighing's
 *  lamplighters' gold as its scales, the Ascent's stormcallers' blue of the sky it climbs to and the Holdfast's
 *  crimson, each the city's own dye. */
export const SEAL_CLOTH = {
  litany: CLOTH_COLOURS.veiled_dusk,
  weighing: CLOTH_COLOURS.lamplighter_gold,
  ascent: CLOTH_COLOURS.stormcaller_blue,
  holdfast: CLOTH_COLOURS.crimson,
} as const;

/** A flame's own glow, as the city's braziers glow; a crystal's, a fungus cap's, a lantern's glass and an ember's.
 *  A crystal and a lantern's glass are drawn by their facets, so each peaks at 1: brighter, every facet clips alike. */
export const FLAME: Colour = [1.4, 1.0, 0.5];
export const CRYSTAL_GLOW: Colour = [0.36, 0.86, 1];
export const FUNGUS_GLOW: Colour = [0.75, 1.35, 0.45];
export const LANTERN_GLOW: Colour = [1, 0.77, 0.43];
export const EMBER_GLOW: Colour = [0.9, 0.3, 0.08];
/** Daylight far down an open mouth's way on, dimmed by the distance, so it reads as light beyond and not a hole. */
export const DAYLIGHT_GLOW: Colour = [0.6, 0.66, 0.74];
/** Candle wax, and a vault chest's gold (the heroic chest's, eventPropsShader.ts), each lit as a surface is. */
export const WAX: Colour = [0.86, 0.8, 0.66];
export const GOLD: Colour = [0.85, 0.66, 0.27];
/** The dread's dried blood, bone and grave-cloth, lit as a surface; and eyes in the dark, burning as their colour. */
export const BLOOD: Colour = [0.24, 0.03, 0.025];
export const BONE: Colour = [0.72, 0.68, 0.58];
export const SHROUD: Colour = [0.32, 0.28, 0.22];
export const EYES_GLOW: Colour = [1.1, 0.55, 0.12];
/** A cracked wall's cracks, deep in shadow; and the hidden vault's chest's silver, lit as a surface with a pale sheen
 *  of its own, so it reads past gold by any style's torchlight. */
export const CRACK: Colour = [0.03, 0.026, 0.022];
export const SILVER: Colour = [0.78, 0.84, 0.92];
/** A pot's fired clay, lit as a surface. */
export const CLAY: Colour = [0.6, 0.36, 0.22];
export const SILVER_SHEEN: Colour = [0.16, 0.2, 0.26];
/** The dig's rime, cold blue-white whatever light falls on it (the shader takes the light's strength, not its
 *  colour), its oiled canvas and its rope, lit as a surface; and the cold light under its canvas, burning as its
 *  colour. */
export const FROST: Colour = [0.7, 0.84, 1];
export const CANVAS: Colour = [0.27, 0.24, 0.17];
export const ROPE: Colour = [0.42, 0.33, 0.21];
/** The dig's iron, blackened with use: a pick's head, a shovel's blade, a cart's wheels, a lantern's frame. */
export const SOOT: Colour = [0.1, 0.095, 0.09];
export const HUM_GLOW: Colour = [0.85, 1.15, 1.5];

/** A flame drawn as a fire (../cinema/flameParts.ts): its base, how tall it burns, and for one burning along a
 *  hearth the run of its edge. */
export interface FlameAt {
  readonly at: Point;
  readonly sizeM: number;
  readonly along?: Point;
}

/** A light where it burns, its number among the dungeon's (no two flicker in step), how it burns, the flames it burns
 *  from, drawn as fires seeded by its number, so they flicker with it, the spaces it reaches (`dungeonSpaces.ts`;
 *  everywhere unless named), and for a chandelier's the collapse it is, whose fall puts it out. */
export interface Light {
  readonly at: Point;
  readonly number: number;
  readonly burning: Burning;
  readonly flames?: readonly FlameAt[];
  readonly space?: number;
  readonly collapse?: number;
}

/** Every light a dungeon burns but the portal's: its torches, its fixtures, its landmarks' glows, a mission's dig's
 *  lights, its relics' own and its chandeliers', numbered in that order, a torch, a fixture and a chandelier with the
 *  flames it burns from. */
export function burningOf(layout: DungeonLayout): Light[] {
  const torch = { ...LIGHT_KINDS.torch, reach: layout.torchReach };
  // A cold room's torches light nothing and burn no flame, keeping their numbers so every other light keeps its own.
  const cold = coldRooms(layout);
  const spaces: Spaces | null = storeysOf(layout) > 1 ? spacesOf(layout) : null;
  const space = (where: Point, burning: Burning) =>
    spaces ? { space: reachOf(layout, spaces, where, burning.reach) } : {};
  const placed =
    (kinds: readonly Burning[], first: number) =>
    ([x, y, z, kind]: readonly [number, number, number, number], index: number): Light => {
      const burning = kinds[kind] ?? torch;
      return { at: [x, y, z], number: first + index, burning, ...space([x, y, z], burning) };
    };
  const fixture = placed(FIXTURE_KINDS, layout.torches.length);
  const glow = placed([...GLOW_KINDS, ...SIGHT_GLOW_KINDS], layout.torches.length + layout.fixtures.length);
  const first = layout.torches.length + layout.fixtures.length + layout.glows.length;
  const dug = digLights(layout, first, space);
  const lit = [
    ...layout.torches.map((each, number): Light => {
      const out = coldTorch(layout, cold, each);
      const burning = out ? COLD : torch;
      return {
        at: [each[0], each[1], each[2]],
        number,
        burning,
        flames: out ? [] : [torchFlame(each)],
        ...space([each[0], each[1], each[2]], burning),
      };
    }),
    ...layout.fixtures.map((each, index) => ({ ...fixture(each, index), flames: fixtureFlames(each) })),
    ...layout.glows.map((each, index) => ({
      ...glow(each, index),
      ...(each[3] === GREAT_FIRE ? { flames: [greatFlame(each)] } : {}),
    })),
    ...dug,
    // A relic's own light, soft and steady over it.
    ...(layout.relics ?? []).map(({ glow: over }, index): Light => ({
      at: over,
      number: first + dug.length + index,
      burning: LIGHT_KINDS.relic,
      ...space(over, LIGHT_KINDS.relic),
    })),
  ];
  // A chandelier's light, at its ring's middle, with a flame on each candle: lit as it hangs (`DungeonView`).
  const rings = (layout.collapses ?? []).flatMap((collapse, number) =>
    collapse.kind === FALLS.chandelier ? [{ ...ringLight(collapse), collapse: number }] : [],
  );
  const burning = LIGHT_KINDS.chandelier;
  return [
    ...lit,
    ...rings.map((ring, index) => ({ ...ring, number: lit.length + index, burning, ...space(ring.at, burning) })),
  ];
}

/** The lights as they burn with the chandeliers `down` (by their numbers among the collapses) come down: those out,
 *  lighting nothing and burning no flame, each keeping its number. */
export function quenched(lit: readonly Light[], down: ReadonlySet<number>): Light[] {
  return lit.map((light) =>
    light.collapse !== undefined && down.has(light.collapse) ? { ...light, burning: COLD, flames: [] } : light,
  );
}

/** A great fire's flames, leaping from its bowl or basket under its light, burning along its width. */
export function greatFlame([x, y, z]: readonly number[]): FlameAt {
  const wide = GREAT_FLAME_M.wide;
  return {
    at: [(x ?? 0) - wide / 2, y ?? 0, (z ?? 0) - GREAT_FIRE_OVER_M],
    sizeM: GREAT_FLAME_M.tall,
    along: [wide, 0, 0],
  };
}

/** A story mission's dig's own lights (`dungeonDig.ts`), numbered from `first`: its lanterns, then the cold lights
 *  seeping from under the pit's canvas and down in its hollow, each breathing on its own. */
function digLights(
  layout: DungeonLayout,
  first: number,
  space: (where: Point, burning: Burning) => { space?: number },
): Light[] {
  const dig = digOf(layout);
  if (!dig) return [];
  const lit = [
    ...dig.lamps.map((lamp) => ({ at: lamp, burning: LIGHT_KINDS.lantern })),
    // The ledgers' lantern by the pit reaches less far, so the chamber's floor away from the pit stays dark and the
    // pit's cold light is the strongest there.
    ...(dig.ledgersLamp ? [{ at: dig.ledgersLamp, burning: LEDGERS_LANTERN }] : []),
    ...dig.seeps.map((seep) => ({ at: seep, burning: LIGHT_KINDS.hum })),
  ];
  return lit.map(({ at, burning }, index) => ({ at, number: first + index, burning, ...space(at, burning) }));
}

/**
 * The lights a frame is lit by: the nearest the eye by how far each reaches past it, so a brazier's wide light
 * outranks a candle's at one distance. Kept in order from frame to frame, where it barely changes, and sorted again in
 * place, so a frame allocates nothing.
 */
export class NearestLights {
  private readonly order: Light[];
  /** How far each light reaches past the eye, by its number. */
  private readonly past: Float64Array;
  private readonly portal: Light;
  private readonly chosen: Light[] = [];

  /** `burning` the lights always lit, each its own number, and `portal` the one lit only while it stands open. */
  constructor(burning: readonly Light[], portal: Light) {
    this.order = [...burning, portal];
    this.past = new Float64Array(Math.max(portal.number, ...burning.map((light) => light.number)) + 1);
    this.portal = portal;
  }

  /** The `most` lights nearest `eye` of those that reach a space it sees (`seen`, `dungeonSpaces.ts` `seenFrom`;
   *  every light unless named), the portal among them only while `open`: the same array every frame. */
  nearest(eye: Point, open: boolean, most: number, seen?: number): readonly Light[] {
    const { order, past, chosen } = this;
    for (let index = 0; index < order.length; index++) {
      const { at, number, burning, space } = order[index];
      const east = at[0] - eye[0];
      const south = at[1] - eye[1];
      const up = at[2] - eye[2];
      // A cold torch reaches nothing, so it never takes a lit light's place.
      const reaches = burning.reach > 0 && (seen === undefined || space === undefined || (space & seen) !== 0);
      const ranked = burning.reach + (burning.seenAcross ?? 0);
      past[number] = reaches ? Math.sqrt(east * east + south * south + up * up) - ranked : Infinity;
    }
    if (!open) past[this.portal.number] = Infinity;
    for (let index = 1; index < order.length; index++) {
      const light = order[index];
      let place = index;
      for (; place > 0 && past[order[place - 1].number] > past[light.number]; place--) order[place] = order[place - 1];
      order[place] = light;
    }
    let count = 0;
    while (count < Math.min(most, order.length) && past[order[count].number] < Infinity) count++;
    chosen.length = count;
    for (let index = 0; index < chosen.length; index++) chosen[index] = order[index];
    return chosen;
  }
}

/** How bright a light burns at `time`, by its number: its kind's flicker and breath, a steady one always full. */
export function burns(time: number, number: number, burning: Burning): number {
  return flicker(number, time, burning.flicker) * breath(number, time, burning.breath ?? 0);
}

/** How much of a light reaches `distance` metres off: all of it at the light, none at `reach`. */
export function falloff(distance: number, reach: number): number {
  const share = Math.max(0, 1 - distance / reach);
  return share * share;
}

/** Where summed light, each channel, starts to ease, and what it eases toward and never reaches. */
export const SHOULDER = { knee: 0.8, ceiling: 1.4 } as const;

/** One channel of summed light as it is drawn: as it is up to the knee, and past it eased toward the ceiling, so
 *  where many lights burn together a wall keeps its colour and its picture rather than clipping to flat. */
export function shoulder(light: number): number {
  const over = Math.max(light - SHOULDER.knee, 0);
  return Math.min(light, SHOULDER.knee) + over / (1 + over / (SHOULDER.ceiling - SHOULDER.knee));
}

/** The light at a point at `time`, from the lights that reach its space (`dungeonSpaces.ts` `spaceAt`; every light
 *  unless named) and the faint light of the mood there, eased past its knee: what a figure standing there is lit by. */
export function lightAt(
  lights: readonly Light[],
  point: Point,
  time: number,
  mood: Colour,
  space?: number,
): [number, number, number] {
  const light: [number, number, number] = [...mood];
  for (const { at, number, burning, space: reach } of lights) {
    if (space !== undefined && reach !== undefined && (reach & space) === 0) continue;
    const distance = Math.hypot(at[0] - point[0], at[1] - point[1], at[2] - point[2]);
    const strength = falloff(distance, burning.reach) * burns(time, number, burning);
    for (let channel = 0; channel < 3; channel++)
      light[channel] = (light[channel] ?? 0) + (burning.colour[channel] ?? 0) * strength;
  }
  return [shoulder(light[0]), shoulder(light[1]), shoulder(light[2])];
}

const vector = (colour: Colour) => `vec3f(${colour.map((value) => value.toFixed(3)).join(', ')})`;

/** The same light in WGSL: `lights_at(point, normal, time, mood, span)` sums the lights `span` names of those the view
 *  holds (`reaching`) that reach the point's space (the including shader's `space_at` and `reaches`), each turned
 *  by how squarely it faces the surface, the mood coming from no way at all, and eases the sum as `shoulder` does. */
export const LIGHT_WGSL = /* wgsl */ `
const LIGHT_KNEE = ${SHOULDER.knee.toFixed(3)};
const LIGHT_CEILING = ${SHOULDER.ceiling.toFixed(3)};
const FLAME = ${vector(FLAME)};
const CRYSTAL_GLOW = ${vector(CRYSTAL_GLOW)};
const FUNGUS_GLOW = ${vector(FUNGUS_GLOW)};
const LANTERN_GLOW = ${vector(LANTERN_GLOW)};
const EMBER_GLOW = ${vector(EMBER_GLOW)};
const DAYLIGHT_GLOW = ${vector(DAYLIGHT_GLOW)};
const WAX = ${vector(WAX)};
const GOLD = ${vector(GOLD)};
const BLOOD = ${vector(BLOOD)};
const BONE = ${vector(BONE)};
const SHROUD = ${vector(SHROUD)};
const EYES_GLOW = ${vector(EYES_GLOW)};
const CRACK = ${vector(CRACK)};
const SILVER = ${vector(SILVER)};
const CLAY = ${vector(CLAY)};
const LITANY = ${vector(SEAL_CLOTH.litany)};
const WEIGHING = ${vector(SEAL_CLOTH.weighing)};
const ASCENT = ${vector(SEAL_CLOTH.ascent)};
const HOLDFAST = ${vector(SEAL_CLOTH.holdfast)};
const SILVER_SHEEN = ${vector(SILVER_SHEEN)};
const FROST = ${vector(FROST)};
const CANVAS = ${vector(CANVAS)};
const ROPE = ${vector(ROPE)};
const SOOT = ${vector(SOOT)};
const HUM_GLOW = ${vector(HUM_GLOW)};
const PORTAL_LIGHT = ${vector(LIGHT_KINDS.portal.colour)};

struct Light {
  // where it burns, and its number
  place: vec4f,
  // its colour, and its reach
  colour: vec4f,
  // how deep it flickers, how deep it breathes, and how much of a gleam still water shows of it
  shape: vec3f,
  // the spaces it reaches (0: everywhere), a lane of its own: a float's bits read back may flush a small mask to 0
  space: u32,
};

${LIGHT_MOTION_WGSL}

// How bright a light burns at \`time\`: its kind's flicker and breath, seeded by its number.
fn burns(lamp: Light, time: f32) -> f32 {
  return light_flicker(lamp.place.w, time, lamp.shape.x) * light_breath(lamp.place.w, time, lamp.shape.y);
}

fn shoulder(light: f32) -> f32 {
  return min(light, LIGHT_KNEE) + max(light - LIGHT_KNEE, 0.0) / (1.0 + max(light - LIGHT_KNEE, 0.0) / (LIGHT_CEILING - LIGHT_KNEE));
}

fn lights_at(point: vec3f, normal: vec3f, time: f32, mood: vec3f, span: vec3u) -> vec3f {
  var light = mood;
  let space = space_at(point, normal);
  for (var order = 0u; order < span.y; order++) {
    let lamp = lights[reaching_light(span, order)];
    if !reaches(lamp, space) { continue; }
    let towards = lamp.place.xyz - point;
    let distance = length(towards);
    let share = max(0.0, 1.0 - distance / max(lamp.colour.w, 1e-3));
    // Half the light wraps round, so a face turned a little away from a light still catches some.
    let facing = 0.5 + 0.5 * dot(normal, towards / max(distance, 1e-3));
    light += lamp.colour.rgb * share * share * facing * burns(lamp, time);
  }
  return vec3f(shoulder(light.r), shoulder(light.g), shoulder(light.b));
}
`;
