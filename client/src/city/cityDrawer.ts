// What a city's view is handed and reports: the scene's shot each frame, the drawer the scene draws, and what the last
// frame drew.
import type { ShadowMap } from '../shadow.ts';

/** What the scene hands a drawer each frame: the eye in world metres, and how it looks. */
export interface CityShot {
  readonly eye: readonly [number, number, number];
  readonly yaw: number;
  readonly pitch: number;
  readonly fov: number;
  readonly near: number;
  readonly far: number;
}

/** Anything drawn into the scene's pass, as the game's scene takes it. */
export interface CityDrawer {
  drawInto(pass: GPURenderPassEncoder, fromEye: Float32Array, shot: CityShot, time: number, shadow?: ShadowMap): void;
}

/** What the last frame drew. */
export type CityFrame = { triangles: number; draws: number; nearCells: number; buildMs: number };
