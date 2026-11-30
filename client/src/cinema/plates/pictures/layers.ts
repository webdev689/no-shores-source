// A plate is drawn as three layers, each a canvas of its own over the one behind: the far (the paper, the sky, what
// lies far off), the middle (what the plate is of) and the near (what stands nearest the eye, and the spatter on the
// glass of it all). The compositor moves each at its own rate as the view pans, so the picture has depth.
import type { Ink2D } from '../inkKit.ts';

export interface PlateLayers {
  readonly far: Ink2D;
  readonly middle: Ink2D;
  readonly near: Ink2D;
}
