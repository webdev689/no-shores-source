import { type Dress, RACES, type Race, plainDress } from '../../player/dressing.ts';

/** The hair a look chooses: a style, its colour, a man's beard or none, and the brows' shape, all in that colour. */
type Hair = { readonly style: string; readonly colour: string; readonly beard: string | null; readonly brows: string };

/** The look a player chose at the helm: a body, a race, a human's skin tone and hair. It is kept in this browser
 *  and nowhere else. An Anole has no hair, beard or brows. */
export interface Look {
  readonly body: 'male' | 'female';
  readonly race: Race;
  readonly tone: number;
  readonly hair: Hair | null;
}

/** Where this browser keeps the look. */
const KEY = 'noshores.look';

/** Each body's hair styles, as the forge draws them; a shaved head (`bald`) draws none. */
const HAIR_STYLES: Readonly<Record<Look['body'], readonly string[]>> = {
  male: ['crop', 'shoulder', 'tied', 'bald', 'topknot', 'warrior', 'crest'],
  female: ['long', 'short', 'braid', 'tails', 'crown', 'bun', 'sidebraid', 'ponytail'],
};
/** The beards a man may choose beside none. */
export const BEARDS: readonly string[] = ['stubble', 'moustache', 'full'];
/** The brows' shapes; the first is worn by a look kept before brows were chosen. */
export const BROWS: readonly string[] = ['thin', 'thick', 'furrowed'];
/** The hair colours a player may choose: the forge's natural ones, darkest to lightest. */
export const HAIR_COLOURS: readonly string[] = ['black', 'brown', 'auburn', 'red', 'blond', 'grey', 'white'];

/** The look before any is chosen: a human of middle tone with cropped brown hair, no beard and thin brows. */
export const FIRST_LOOK: Look = {
  body: 'male',
  race: 'human',
  tone: 0.5,
  hair: { style: 'crop', colour: 'brown', beard: null, brows: 'thin' },
};

export const hairStylesOf = (body: Look['body']): readonly string[] => HAIR_STYLES[body];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The kept look, if one is kept whole: a broken or stale one is none, so the helm starts afresh. One kept before
 *  beards and brows were chosen wears none and the first brows. */
export function keptLook(kept: Pick<Storage, 'getItem'>): Look | null {
  let value: unknown;
  try {
    value = JSON.parse(kept.getItem(KEY) ?? '');
  } catch {
    return null;
  }
  if (!isRecord(value)) return null;
  const { body, race, tone, hair } = value;
  if (body !== 'male' && body !== 'female') return null;
  if (typeof race !== 'string' || !Object.hasOwn(RACES, race)) return null;
  if (typeof tone !== 'number' || !(tone >= 0 && tone <= 1)) return null;
  if (hair === null) return race === 'anole' ? { body, race, tone, hair } : null;
  if (!isRecord(hair) || race === 'anole') return null;
  const { style, colour, beard = null, brows = BROWS[0] } = hair;
  if (typeof style !== 'string' || !HAIR_STYLES[body].includes(style)) return null;
  if (typeof colour !== 'string' || !HAIR_COLOURS.includes(colour)) return null;
  if (!(beard === null || (body === 'male' && typeof beard === 'string' && BEARDS.includes(beard)))) return null;
  if (typeof brows !== 'string' || !BROWS.includes(brows)) return null;
  return { body, race: race as Race, tone, hair: { style, colour, beard, brows } };
}

export function keepLook(kept: Pick<Storage, 'setItem'>, look: Look): void {
  try {
    kept.setItem(KEY, JSON.stringify(look));
  } catch {
    // A browser that keeps nothing (full, or private) asks for the look again next time.
  }
}

/** Forgets the kept look, so the helm starts afresh for a new character. */
export function forgetLook(kept: Pick<Storage, 'removeItem'>): void {
  try {
    kept.removeItem(KEY);
  } catch {
    // A browser that keeps nothing has nothing to forget.
  }
}

/** The look on another body: the hair keeps its colour and brows and takes that body's first style, and no beard. */
export function withBody(look: Look, body: Look['body']): Look {
  if (body === look.body) return look;
  const style = HAIR_STYLES[body][0] ?? 'crop';
  return { ...look, body, hair: look.hair && { ...look.hair, style, beard: null } };
}

/** The look as another race: an Anole loses its hair, and leaving one grows the body's first style back. The tone
 *  stays, so a player who looks at a Felid and comes back to a Human finds the tone they chose. */
export function withRace(look: Look, race: Race): Look {
  if (race === 'anole') return { ...look, race, hair: null };
  const hair = look.hair ?? {
    style: HAIR_STYLES[look.body][0] ?? 'crop',
    colour: FIRST_LOOK.hair?.colour ?? 'brown',
    beard: null,
    brows: BROWS[0] ?? 'thin',
  };
  return { ...look, race, hair };
}

/** A human's skin tone, 0 (lightest) to 1 (deepest); the other races wear their own skins, so theirs is not changed. */
export function withTone(look: Look, tone: number): Look {
  return look.race === 'human' ? { ...look, tone: Math.max(0, Math.min(1, tone)) } : look;
}

/** The look with this hair, beard and brows, when the body and race can wear them. */
export function withHair(look: Look, hair: Hair): Look {
  const fits =
    look.race !== 'anole' &&
    HAIR_STYLES[look.body].includes(hair.style) &&
    HAIR_COLOURS.includes(hair.colour) &&
    (hair.beard === null || (look.body === 'male' && BEARDS.includes(hair.beard))) &&
    BROWS.includes(hair.brows);
  return fits ? { ...look, hair } : look;
}

/** The game's everyday dress for the look: the plain shirt, breeches and boots, the sword at the hip. */
export function plainDressOf(look: Look): Dress {
  const plain = plainDress(look.race, look.tone);
  return { ...plain, body: look.body, outfit: { ...plain.outfit, hair: look.hair } };
}

/** A dress with nothing in the hands: the player wakes on the wreck without their sword and shield. */
export const unarmed = (dress: Dress): Dress => ({ ...dress, outfit: { ...dress.outfit, right: null, left: null } });

/** What the sea leaves the player once Thule throws them over, from the deep to the shore: the plain clothes a player
 *  with nothing wears in Overlook, nothing in the hands and no sword at the hip. */
export const seaTakenDress = (look: Look): Dress => unarmed(plainDressOf(look));

/** The prologue's dress: steel armour but no helm, so the face shows, the sword sheathed and the kite shield slung. */
export function armouredDress(look: Look): Dress {
  const plain = plainDressOf(look);
  return {
    ...plain,
    outfit: {
      ...plain.outfit,
      armour: { pauldrons: 'steel', cuirass: 'steel', gauntlets: 'steel', greaves: 'steel', boots: 'steel' },
      // The steel boots stand in for the plain ones.
      garments: plain.outfit.garments.filter((garment) => garment !== 'boots'),
      right: 'sword_steel',
      left: 'shield_kite_steel',
      // Put away, as the game holds its arms out of a fight: the sword sheathed at the hip, the shield slung on the
      // back. A swing draws them.
      drawn: false,
    },
  };
}
