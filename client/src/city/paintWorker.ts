// Paints the city's pictures off the page's thread: each takes 20 to 40 ms, and a city wears a hundred or more.
import { paintPicture, type PictureUse } from '../textures/picture.ts';
import { levelsOf, resampled, type LayerLevels } from './layerImage.ts';
import { LAYER_SIZE } from './pictures.ts';
import { asDetail, type DetailKind, liftFaint, liftsFaint, swatchPicture } from '../textures/surfaceList.ts';

/** A picture to paint, for its layer. */
export type PaintJob = {
  readonly layer: number;
  readonly archive: number;
  readonly record: number;
  readonly uses: readonly PictureUse[];
  /** A factor each channel is painted at, or none. */
  readonly tint: readonly [number, number, number] | null;
  /** Painted as a surface's detail about its mean (`asDetail`), its own hues kept or its light alone. */
  readonly detail?: DetailKind;
  /** Lifted where it is faint, as a prop's picture is. */
  readonly lift?: boolean;
};

/** A painted layer's levels, or none where nothing could be painted. */
export type Painted = { readonly layer: number; readonly levels: LayerLevels | null; readonly milliseconds: number };

const scope = globalThis as unknown as {
  addEventListener(type: 'message', listener: (event: MessageEvent<PaintJob>) => void): void;
  postMessage(message: Painted, transfer: Transferable[]): void;
};

scope.addEventListener('message', (event) => {
  const { layer, archive, record, uses, tint, detail, lift } = event.data;
  const started = performance.now();
  const named = new Set(uses);
  // A forged prop's plain swatch wears its material's surface in its colour, not one colour throughout.
  const picture =
    archive <= 1
      ? swatchPicture(archive, record)
      : paintPicture(archive, record, 0, new Map([[`${archive}.${record}`, named]]));
  if (picture && tint)
    for (let texel = 0; texel < picture.rgba.length; texel += 4)
      for (let channel = 0; channel < 3; channel++)
        picture.rgba[texel + channel] = Math.min(255, Math.round(picture.rgba[texel + channel] * tint[channel]));
  if (picture && detail) asDetail(picture.rgba, detail);
  // A prop's picture painted too even to read (a mound's grass, a shelf's timber) is lifted, its colour kept; a
  // swatch is its surface already.
  else if (picture && archive > 1 && liftsFaint(uses, lift)) liftFaint(picture.rgba);
  // A window's panes clear in its alpha, for an open building's to be seen through (pictures.ts CLEAR_GLASS).
  picture?.glass?.forEach((pane, texel) => pane && (picture.rgba[texel * 4 + 3] = 0));
  const levels = picture ? levelsOf(resampled(picture.rgba, picture.width, picture.height), LAYER_SIZE) : null;
  scope.postMessage(
    { layer, levels, milliseconds: performance.now() - started },
    levels ? levels.map((level) => level.buffer) : [],
  );
});
