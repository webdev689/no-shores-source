// The first person under an Anima, from the forge's own first-person pictures. Aloft in a Tempest, the right casting
// hand alone is held low in the right of the view and aimed, Storm's light round it: loosed as each orb leaves it,
// gathering, then gathered, on the orbs' beat. Calling down the sun, both casting hands rise into the fire pouring down
// onto them, hold there and lower. Holding the Shadow Lashes, both fists stand up glowing in dusk; through a crack its
// hand's fist is thrown up and brought down in its own third of the view, the other lowered a little, and the lashes
// are drawn from each fist out into the world (`combat/animaDrawers.ts`), so each fist says where it lies on the
// screen.
import { type FrameSource, type Wielded, type Worn, castPicture, weaponPicture } from './fpFrames.ts';
import { CAST_SEQUENCE, CAST_STEP, atOwnPlace, castPlace } from './fpPlaces.ts';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from './fpMotion.ts';
import type { Hand } from './handsLaw.ts';
import type { Picture } from './fpFrames.ts';
import type { ScreenQuad } from './firstPersonView.ts';
import type { GlowElement } from '../elementGlow.ts';

/** What an Anima holds the first person to: aloft, `share` through an orb's beat; or the lashes, at rest or cracking
 *  from the left fist or the right, at one of its four frames (the figure's own, `player/animaPoses.ts`). */
export type FpAnima =
  | { readonly kind: 'hover'; readonly share: number }
  | { readonly kind: 'lashes'; readonly crack: { readonly left: boolean; readonly frame: number } | null };

/** A cracking fist thrown out no further in than its own third of the view, the left's or the right's, so the foe at
 *  the crosshair stays in sight and the lash crosses into the middle from it. */
function inOwnThird(left: boolean, drop: number) {
  const own = atOwnPlace(left, drop);
  return (picture: Picture) => {
    const placed = own(picture);
    const middle = placed.x + placed.width / 2;
    const out = left ? Math.min(0, DESIGN_WIDTH / 3 - middle) : Math.max(0, (DESIGN_WIDTH * 2) / 3 - middle);
    return { ...placed, x: placed.x + out };
  };
}

/** Where on a hand's picture an Anima leaves it: a share across, then down, as drawn unmirrored; or the edge of a
 *  fist its knuckles lead with, read off the picture itself (`knuckleOn`), whatever set's gauntlets it is drawn in. */
export type Knuckle = readonly [number, number] | 'top' | 'left';

/** A picture the first person wants, as `firstPerson.ts` keeps them; a fist's `knuckle` is where on its picture a
 *  lash leaves it, and the aimed hand's where its storm crackles. */
export interface AnimaWanted {
  readonly key: string;
  readonly ask: () => Promise<Picture | null>;
  readonly place: (picture: Picture) => Omit<ScreenQuad, 'texture'>;
  readonly hand?: Hand;
  readonly knuckle?: Knuckle;
}

/** The call to the sun's records and how long each shows (seconds): both hands raised into the fire, held and
 *  lowered over the cast's half second. */
const CALL_SEQUENCE = [0, 1, 2, 2, 2, 2, 2, 1, 0] as const;
const CALL_STEP = 0.056;

/** The casting hands' records for a cast, the Sunwell's call (`calling`) its own, and how long each shows. */
export function castSteps(calling: boolean | undefined): {
  readonly records: readonly number[];
  readonly step: number;
} {
  return calling ? { records: CALL_SEQUENCE, step: CALL_STEP } : { records: CAST_SEQUENCE, step: CAST_STEP };
}

/** Aloft, the aimed hand stands this far past the view's right edge (design pixels), whatever its record, and its top
 *  no higher than this far under the crosshair at the view's middle, so the centre stays clear for aiming. */
const ALOFT_RIGHT = 32;
const ALOFT_CLEAR = 34;

/** The aimed hand placed aloft: sized as a casting hand is, lower and further right, its top well under the crosshair
 *  and its edge in the same place through the beat. */
function aloftPlace(record: number, element: string) {
  const cast = castPlace(record, element, true);
  return (picture: Picture) => {
    const placed = cast(picture);
    const x = DESIGN_WIDTH - placed.width + ALOFT_RIGHT;
    return { ...placed, x, y: Math.max(placed.y, DESIGN_HEIGHT / 2 + ALOFT_CLEAR) };
  };
}

/** The aimed hand's record through an orb's beat: loosed as the orb leaves, gathering, then gathered. */
export const hoverRecord = (share: number): number => (share < 0.12 ? 5 : share < 0.6 ? 3 : 4);

const FISTS: Wielded = { kind: 'fists', metal: null, make: null, bow: null };
/** The fists' record at rest, and the punch a crack throws: the fist up overhead and brought down, its frames by the
 *  crack's four. */
const FIST_REST = 0;
const FIST_CRACK = 5;
const CRACK_FIST_FRAMES = [1, 2, 3, 4] as const;
/** While one fist cracks, the other lowers by this share of its own height. */
const OTHER_LOWERS = 0.12;
/** The edge of a fist's picture its knuckles lead with: its top at rest and up through a crack, its side as the
 *  crack's last frame throws it out. */
const CRACK_KNUCKLES: readonly Knuckle[] = ['top', 'top', 'top', 'left'];
/** The opaque rows or columns at a fist's edge whose middle its knuckles are. */
const KNUCKLE_ROWS = 4;
/** Where the storm crackles in the aimed hand's picture, by its record, as measured on the forge's pictures: in the
 *  light gathered at the palm, and at the fingers as an orb is loosed. */
const PALMS: Readonly<Record<number, readonly [number, number]>> = { 3: [0.74, 0.62], 4: [0.7, 0.66], 5: [0.42, 0.45] };

/** The first person's pictures under an Anima, `drop` design pixels down by the bob; none while none holds it. */
export function animaWanted(
  anima: FpAnima | null | undefined,
  source: FrameSource,
  worn: Worn,
  drop: number,
  light: { readonly element: string; readonly glow: GlowElement | null },
): AnimaWanted[] | null {
  if (!anima) return null;
  if (anima.kind === 'hover') {
    const record = hoverRecord(anima.share);
    const { element, glow } = light;
    return [
      {
        key: `cast|${element}|${glow}|${record}|${worn.hands}`,
        ask: () => castPicture(source, element, record, worn.hands, glow),
        place: aloftPlace(record, element),
        hand: 'right',
        knuckle: PALMS[record] ?? PALMS[3],
      },
    ];
  }
  return (['right', 'left'] as const).map((hand) => {
    const left = hand === 'left';
    const cracking = anima.crack?.left === left ? anima.crack : null;
    const [record, frame] = cracking
      ? [FIST_CRACK, CRACK_FIST_FRAMES[cracking.frame] ?? CRACK_FIST_FRAMES[0]]
      : [FIST_REST, 0];
    const knuckle = cracking ? (CRACK_KNUCKLES[cracking.frame] ?? 'top') : 'top';
    const lower = anima.crack && !cracking ? OTHER_LOWERS : 0;
    return {
      key: `weapon|fists|lash|${worn.hands}|${worn.feet}|${record}-${frame}|${left}|${hand}`,
      ask: () => weaponPicture(source, FISTS, worn, record, frame, left, left),
      place: cracking ? inOwnThird(left, drop) : atOwnPlace(left, drop, lower),
      hand,
      knuckle,
    };
  });
}

const knuckles = {
  top: new WeakMap<Picture, readonly [number, number]>(),
  left: new WeakMap<Picture, readonly [number, number]>(),
};

/** Where a fist's knuckles are on its picture, as a share across and down: the middle of its opaque pixels in the
 *  rows (or columns) at its `edge`, a little in. Read once a picture. */
export function knuckleOn(picture: Picture, edge: Knuckle): readonly [number, number] {
  if (typeof edge !== 'string') return edge;
  const known = knuckles[edge].get(picture);
  if (known) return known;
  const { width, height, pixels } = picture;
  const opaque = (x: number, y: number) => (pixels[(y * width + x) * 4 + 3] ?? 0) > 0;
  const [rows, across] = edge === 'top' ? [height, width] : [width, height];
  const lit = (line: number, step: number) => (edge === 'top' ? opaque(step, line) : opaque(line, step));
  let first = -1;
  for (let line = 0; line < rows && first < 0; line++)
    for (let step = 0; step < across; step++) if (lit(line, step)) first = line;
  let [sum, count] = [0, 0];
  for (let line = Math.max(0, first); line < Math.min(rows, first + KNUCKLE_ROWS); line++)
    for (let step = 0; step < across; step++) if (lit(line, step)) [sum, count] = [sum + step, count + 1];
  const middle = count > 0 ? sum / count / across : 0.5;
  const into = (Math.max(0, first) + KNUCKLE_ROWS / 2) / rows;
  const found = edge === 'top' ? ([middle, into] as const) : ([into, middle] as const);
  knuckles[edge].set(picture, found);
  return found;
}

/** Where on the design screen a fist's lash leaves it, as its picture lies at `quad`: at its knuckle, mirrored with a
 *  left fist. */
export function knuckleAt(quad: Omit<ScreenQuad, 'texture'>, knuckle: readonly [number, number]): [number, number] {
  const across = quad.flip ? 1 - knuckle[0] : knuckle[0];
  return [quad.x + quad.width * across, quad.y + quad.height * knuckle[1]];
}
