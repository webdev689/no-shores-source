// The first person under an Anima, from the forge's own first-person pictures. Aloft in a Tempest, the right casting
// hand alone is held up and aimed, Storm's light round it: loosed as each orb leaves it, gathering, then gathered, on
// the orbs' beat. Calling down the sun, both casting hands rise into the fire pouring down onto them, hold there and
// lower. Holding the Shadow Lashes, both fists stand up glowing in dusk; through a crack its hand's fist is thrown up
// and brought down, the other lowered a little, and the lashes are drawn from each fist out into the world
// (`combat/animaDrawers.ts`), so each fist says where it lies on the screen.
import { type FrameSource, type Wielded, type Worn, castPicture, weaponPicture } from './fpFrames.ts';
import { CAST_SEQUENCE, CAST_STEP, atOwnPlace, castPlace } from './fpPlaces.ts';
import type { Hand } from './handsLaw.ts';
import type { Picture } from './fpFrames.ts';
import type { ScreenQuad } from './firstPersonView.ts';
import type { GlowElement } from '../elementGlow.ts';

/** What an Anima holds the first person to: aloft, `share` through an orb's beat; or the lashes, at rest or cracking
 *  from the left fist or the right, at one of its four frames (the figure's own, `player/animaPoses.ts`). */
export type FpAnima =
  | { readonly kind: 'hover'; readonly share: number }
  | { readonly kind: 'lashes'; readonly crack: { readonly left: boolean; readonly frame: number } | null };

/** A picture the first person wants, as `firstPerson.ts` keeps them; a fist's `knuckle` is where on its picture (its
 *  share across, then down, as drawn unmirrored) a lash leaves it, and the aimed hand's where its storm crackles. */
export interface AnimaWanted {
  readonly key: string;
  readonly ask: () => Promise<Picture | null>;
  readonly place: (picture: Picture) => Omit<ScreenQuad, 'texture'>;
  readonly hand?: Hand;
  readonly knuckle?: readonly [number, number];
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
/** Where a lash leaves a fist's picture, at its knuckles, as measured on the forge's pictures (share across, then
 *  down): at rest, and through a crack's four frames, the last thrown out to the side. */
const KNUCKLE_REST: readonly [number, number] = [0.25, 0.14];
const CRACK_KNUCKLES: readonly (readonly [number, number])[] = [
  [0.74, 0.46],
  [0.65, 0.14],
  [0.54, 0.1],
  [0.08, 0.72],
];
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
        place: castPlace(record, element, true),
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
    const knuckle = cracking ? (CRACK_KNUCKLES[cracking.frame] ?? KNUCKLE_REST) : KNUCKLE_REST;
    const lower = anima.crack && !cracking ? OTHER_LOWERS : 0;
    return {
      key: `weapon|fists|lash|${worn.hands}|${worn.feet}|${record}-${frame}|${left}|${hand}`,
      ask: () => weaponPicture(source, FISTS, worn, record, frame, left, left),
      place: atOwnPlace(left, drop, lower),
      hand,
      knuckle,
    };
  });
}

/** Where on the design screen a fist's lash leaves it, as its picture lies at `quad`: at its knuckle, mirrored with a
 *  left fist. */
export function knuckleAt(quad: Omit<ScreenQuad, 'texture'>, knuckle: readonly [number, number]): [number, number] {
  const across = quad.flip ? 1 - knuckle[0] : knuckle[0];
  return [quad.x + quad.width * across, quad.y + quad.height * knuckle[1]];
}
