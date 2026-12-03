// The forge's layers of the Fishing Rod in each of its skins (content/fishing/angler.json), 0 the plain rod: in first
// person (fprod.py's `Rod<Skin>`) and on the figure (props3p.py's `prop_rod_<skin>`), where a skin's layer the forge
// has not drawn yet falls back to the plain rod's.
import angler from '../../../content/fishing/angler.json' with { type: 'json' };

/** A skin's id by its number; none for the plain rod or a number the file does not hold. */
export const rodSkinId = (number: number | undefined): string | null =>
  (number ?? 0) > 0 ? (angler.skins[(number ?? 0) - 1]?.id ?? null) : null;

/** A skin's id as the forge names a layer of it: `brass_bound` as `BrassBound`. */
const forgeWord = (id: string): string =>
  id
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');

/** The forge's first-person layers of the rod in a skin, the one to draw first: `RodDriftwood`, then `Rod`. */
export function heldRodLayers(number: number | undefined): string[] {
  const id = rodSkinId(number);
  return id ? [`Rod${forgeWord(id)}`, 'Rod'] : ['Rod'];
}

/** The figure's layer of the rod in a skin, by its id (none the plain rod): `prop_rod`, `prop_rod_driftwood`. */
export const figureRodLayer = (id: string | null | undefined): string => (id ? `prop_rod_${id}` : 'prop_rod');

/** Whether a figure's layer is one of the rod's, in any skin. */
export const isRodLayer = (layer: string): boolean => layer === 'prop_rod' || layer.startsWith('prop_rod_');

/** Whether an id is a skin of the file's: what a dress another page sends may name. */
export const isRodSkin = (id: unknown): boolean => angler.skins.some((skin) => skin.id === id);

/** The figure's layer of the rod bowed under a fish in a skin (none the plain rod): `prop_rod_bent_driftwood`. */
const bentRodLayer = (id: string | null | undefined): string => (id ? `prop_rod_bent_${id}` : 'prop_rod_bent');

/** What a move carries in hand, of all the forge draws in it (`carried`), with the rod in the skin `id` alone, straight
 *  and bowed under a fish: its own layers where the forge draws them, else the plain rod's. */
export function carriedWithRod(carried: readonly string[], id: string | null | undefined): string[] {
  const [own, bent] = [figureRodLayer(id), bentRodLayer(id)];
  const rods = [carried.includes(own) ? own : 'prop_rod', carried.includes(bent) ? bent : 'prop_rod_bent'];
  return carried.filter((layer) => !isRodLayer(layer) || rods.includes(layer));
}
