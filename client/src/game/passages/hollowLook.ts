// How a passage's hollow looks beyond what its room lays: its floor's ground by its form and name, and the meadow of
// the islands' kit's grass and shrubs grown over that floor. Neither stands anything solid, so the page alone draws
// them and the room's ground and blocks are as it lays them.
import { RING_M } from './passagePieces.ts';
import { type GroundLook, groundLook } from '../../islands/isleGround.ts';
import { GROVE_GROUND, GROVE_GROWTH } from '../explore/forestIsle.ts';
import { CLEAR_OF_ARRIVAL_M, growMeadow } from '../explore/openGround.ts';
import type { IslePlacement } from '../../islands/islePlan.ts';
import type { PassagePlan } from '../../rules/passageRules.ts';

type Colour = readonly [number, number, number];
/** The islands' own ground materials (`isleShader.ts`'s parts and the ground's sand and seabed) a hollow's floor
 *  wears, and a chalk hollow's walls. */
const CHALK: Colour = [0.82, 0.8, 0.72];
const CHALK_ROCK: Colour = [0.74, 0.72, 0.64];
const SAND: Colour = [0.8, 0.72, 0.54];
const SEA_FLOOR: Colour = [0.66, 0.64, 0.55];
const STONE: Colour = [0.6, 0.58, 0.53];
const STONE_ALT: Colour = [0.5, 0.48, 0.45];
const EARTH: Colour = [0.46, 0.37, 0.25];
const TURF: Colour = [0.4, 0.44, 0.28];
/** A floor of one ground however high it lies, its walls' rock the kit's unless said. */
const look = (floor: Colour, more: { readonly paved?: boolean; readonly rock?: Colour } = {}): GroundLook => ({
  inland: floor,
  high: floor,
  snowM: 1e4,
  ...more,
});

/** A hollow's ground by its form, and by its name where that says a ground (`crates/passage/src/names.rs` names):
 *  a hollow the land's own grass, or chalk under chalk walls; a ravine stony earth; shelves turf, or bare rock; a
 *  court flagstones; a strand sand, or a shell bed's dry sea floor; a grove leaf litter. */
export function hollowGround(form: string, name: string, climate: string): GroundLook {
  const says = name.toLowerCase();
  switch (form) {
    case 'ravine':
      return look(EARTH);
    case 'shelves':
      return says.includes('rock') ? look(STONE_ALT) : look(TURF);
    case 'court':
      return look(STONE, { paved: true });
    case 'strand':
      return says.includes('shell') ? look(SEA_FLOOR) : look(SAND);
    case 'grove':
      return GROVE_GROUND;
    default:
      return says.includes('chalk') ? look(CHALK, { rock: CHALK_ROCK }) : groundLook(climate);
  }
}

/** The meadow's grass and shrubs a square metre, by the hollow's form and its name where that says a ground: a grove
 *  thickest, bare rock, chalk and a court thin, a strand barest. */
export function growthOf(form: string, name: string): { readonly grass: number; readonly shrubs: number } {
  const says = name.toLowerCase();
  if (form === 'grove') return GROVE_GROWTH;
  if (form === 'strand') return { grass: says.includes('shell') ? 0.01 : 0.02, shrubs: 0.002 };
  if (form === 'court') return { grass: 0.06, shrubs: 0.003 };
  if (form === 'ravine') return { grass: 0.12, shrubs: 0.01 };
  if (says.includes('rock') || says.includes('chalk')) return { grass: 0.08, shrubs: 0.004 };
  return { grass: 0.3, shrubs: 0.012 };
}

/** How far the meadow keeps from each piece, metres; from a Hold's ring's middle, its whole levelled circle, so its
 *  stones lie in a clearing. */
const CLEAR_OF_PIECES_M = 2;
const CLEAR_OF_RING_M = RING_M + 1;

/** The kit's grass and shrubs grown over a hollow's floor inside its ring, clear of the arrival and the pieces, on its
 *  heights, as thick as its form grows them (`growthOf`): drawn from the zone's number, the same each time. None
 *  under ground. */
export function meadow(plan: PassagePlan, heights: Float64Array, climate: string): IslePlacement[] {
  if (plan.ground.kind !== 'open' || plan.zone.ground.kind !== 'open') return [];
  return growMeadow(
    {
      drawnFrom: plan.zone.number,
      ring: plan.ground.ring,
      // Clear too of the rocks, ruins and wrecks the room stands, so nothing grows through them.
      blocks: plan.ground.blocks,
      growth: growthOf(plan.zone.ground.form, plan.zone.name),
      grows: (spot) =>
        Math.hypot(spot[0] - plan.sites.arrive[0], spot[1] - plan.sites.arrive[1]) >= CLEAR_OF_ARRIVAL_M &&
        plan.pieces.every(
          (piece) =>
            Math.hypot(spot[0] - piece.at[0], spot[1] - piece.at[1]) >=
            (piece.kind === 'ring' ? CLEAR_OF_RING_M : CLEAR_OF_PIECES_M),
        ),
    },
    heights,
    climate,
  );
}
