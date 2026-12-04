// A place drawn alone's still water (a forest block's pond) over a picture drawn headless, as the game's scene draws
// it: the water's pass with no sea (`WaterView`), its sky, haze and surface over the land drawn first. The game never
// imports it.
import { type Gpu, TEXTURE_USAGE } from '../../gpu.ts';
import type { ShadowMap } from '../../shadow.ts';
import type { ShoreField } from '../../water/shore.ts';
import { dropPatchWater, type PatchWater, WaterView } from '../../water/waterView.ts';
import { frameOf, type Shot } from '../camera.ts';

/** How far the clear air lets the eye see, metres: the game's scene's least. */
const CLEAR_AIR_M = 16_000;

export class StillShots {
  private readonly view: WaterView;
  private readonly patch: PatchWater;
  /** The land's picture, resolved here for the water to see through; and a 1 × 1 grid for the land beyond, none. */
  readonly land: GPUTexture;
  private readonly none: GPUTexture;

  constructor(gpu: Gpu, field: ShoreField, [width, height]: readonly [number, number]) {
    this.view = new WaterView(gpu);
    this.patch = this.view.patchWater(field, [0, 0]);
    const binding = TEXTURE_USAGE.textureBinding;
    this.land = gpu.device.createTexture({
      size: [width, height],
      format: gpu.format,
      usage: TEXTURE_USAGE.renderAttachment | binding,
    });
    this.none = gpu.device.createTexture({ size: [1, 1], format: 'r32float', usage: binding });
  }

  /** The water drawn into `target` over the land: its depth a float a pixel (`flat`), and the multisampled colour and
   *  depth the land was drawn into, which the water's pass draws into in turn. */
  encode(
    encoder: GPUCommandEncoder,
    shot: Shot,
    { fromEye, time, ground, shadow }: { fromEye: Float32Array; time: number; ground: number; shadow: ShadowMap },
    drawn: { readonly flat: GPUTexture; readonly multisampled: GPUTexture; readonly multidepth: GPUTexture },
    target: GPUTexture,
  ): void {
    const above = Math.max(1, shot.eye[2] - ground);
    this.view.encode(encoder, {
      camera: { ...frameOf(shot), fromEye, tanHalfView: Math.tan(shot.fov / 2) },
      size: [target.width, target.height],
      time,
      seconds: 0.1,
      exaggeration: 1,
      fogM: Math.max(CLEAR_AIR_M, above * 60),
      world: [0, 0],
      swell: undefined,
      coarse: { wide: this.none, lakes: this.none, cellM: 1_000 },
      patch: this.patch,
      eyeWater: null,
      eyeAboveM: above,
      focus: [shot.eye[0], shot.eye[1]],
      hulls: [],
      shadow,
      drawn: { colour: this.land, depth: drawn.flat, multisampled: drawn.multisampled, multidepth: drawn.multidepth },
      target: target.createView(),
      sea: false,
    });
  }

  destroy(): void {
    this.view.destroy();
    dropPatchWater(this.patch);
    this.land.destroy();
    this.none.destroy();
  }
}
