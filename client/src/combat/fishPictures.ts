// Every fish's picture, in the order of content/fishing/fish.json: the shores' twelve, then those off the deck and of
// every water, each baked from its own Blender model (`tools/item-pictures/fish_models.py`).
import type { PixelPicture } from './dropPictures.ts';
import { SEA_FISH_PICTURES } from './seaFishPictures.ts';
import { SHORE_FISH_PICTURES } from './shoreFishPictures.ts';

export const FISH_PICTURES: readonly PixelPicture[] = [...SHORE_FISH_PICTURES, ...SEA_FISH_PICTURES];
