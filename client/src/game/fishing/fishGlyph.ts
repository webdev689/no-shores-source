// A fish's picture as an SVG glyph, baked from its own Blender model (`combat/fishPictures.ts`): shown in the notice
// a catch brings, the Compendium's Fish tab and the Angler's page.
import { FISH_PICTURES } from '../../combat/fishPictures.ts';
import { pictureSvg } from '../gearGlyphs.ts';

/** A fish's glyph by its number in content/fishing/fish.json; an empty one past the last. */
export function fishSvg(kind: number): string {
  const picture = FISH_PICTURES[kind];
  return picture ? pictureSvg(picture.rows, picture.colours) : pictureSvg([], []);
}
