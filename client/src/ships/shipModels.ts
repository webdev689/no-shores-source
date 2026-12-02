// Every hull's model on the GPU, fetched from R2 the first time a ship of that hull is drawn and kept, and a frame's
// ships drawn by them: each in its own hull, its side's colours and its rig, a slot of its model each. A hull still
// coming is drawn as the Sloop, so a ship is never a footprint with nothing over it. Each ship's lanterns light what
// stands round them, as the land's lamps do, and glow through a soft halo.
import type { ShadowMap } from '../shadow.ts';
import { sphereSeen, viewPlanes } from '../frustum.ts';
import type { Gpu } from '../gpu.ts';
import { CITY_LAMPS, type LampPlace, lampsLit } from '../sky/lamps.ts';
import { SKY_NOW } from '../sky/skyDriver.ts';
import type { Mark } from './effects.ts';
import { PuffView } from './puffView.ts';
import { shipAxes } from './shipAxes.ts';
import type { ShipLook } from './dress.ts';
import { derelictOf, loadDerelict } from './derelictHulls.ts';
import { hullName, hullPaint, hullSails, SLOOP_HULL } from './hulls.ts';
import type { SailRig } from './sails.ts';
import type { ShipCrew } from './shipCrew.ts';
import { HULL_LANTERNS, lampAlpha, lanternsLit } from './lanterns.ts';
import { HULL_LINES } from './hullLines.ts';
import { loadShip } from './shipMesh.ts';
import { standIn } from '../standIns.ts';
import { type ShipCamera, type ShipPlace, SHIP_SLOTS, ShipView } from './shipView.ts';

/** A ship as a frame draws it: its hull's number, its place, its rig (none for no canvas or flag) and its look; and
 *  who is seen aboard it, for every ship but the player's own (whose people are drawn as its own). */
export interface DrawnShip {
  readonly hull: number;
  readonly place: ShipPlace;
  readonly rig: SailRig | null;
  readonly look: ShipLook;
  readonly crew?: ShipCrew;
}

/** Opens a hull's model by its number. */
export type OpenHull = (hull: number) => Promise<ShipView>;

/** A hull's model from R2 by its manifest entry, on the device, `slots` ships of it a frame; its mesh gives the water
 *  its hull's line too (`HULL_LINES`). */
export function openHull(gpu: Gpu, slots = SHIP_SLOTS, load = loadShip, loadWreck = loadDerelict): OpenHull {
  return async (hull) => {
    // A derelict is drawn bare, its canvas gone and its lanterns out, its paint its hull's.
    const derelict = derelictOf(hull);
    if (derelict) {
      const mesh = await loadWreck(derelict.name);
      HULL_LINES.take(hull, mesh);
      return ShipView.open(gpu, mesh, [], hullPaint(derelict.was), slots, []);
    }
    const mesh = await load(hullName(hull));
    HULL_LINES.take(hull, mesh);
    return ShipView.open(gpu, mesh, hullSails(hull), hullPaint(hull), slots, HULL_LANTERNS[hullName(hull)]);
  };
}

/** The name a hull's model is kept by: a ship's hull's, or a derelict's own. */
function modelName(hull: number): string {
  const derelict = derelictOf(hull);
  return derelict ? `derelict-${derelict.name}` : hullName(hull);
}

/** A failed fetch is tried again from a frame this long after it failed, milliseconds, doubling each time to the
 *  most. */
export const RETRY_MS = { first: 5_000, most: 60_000 } as const;

/** A ship's lantern's light: as far as a carried lantern's reaches, its colour a shielded flame's. */
export const LANTERN_LIGHT = { reachM: 13, light: [1.0, 0.74, 0.44] } as const;
/** A ship settled this far into the sea, metres, is sinking: its lanterns are out. A storm's swell heaves a ship
 *  afloat less. */
export const SINKING_M = 3;
/** The soft halo round a lantern's glass, metres across it, and how bright it is by day and at night. */
const HALO = { radiusM: 0.55, day: 0.25, night: 0.7 } as const;

/** A lamp place kept from frame to frame, moved as its source moves. */
interface Kept {
  at: [number, number, number];
  reachM: number;
  light: [number, number, number];
  seed: number;
  readonly motion: 'lantern';
}

/** A ship's seed, its lanterns' glass and light flicker by: its hull and its slot of that hull's model, so no two
 *  ships drawn in a frame flicker in step. */
export function shipSeed(hull: number, slot: number): number {
  return hull * SHIP_SLOTS + slot + 1;
}

/** Where a lantern (`lantern`, in its ship's frame) burns for a ship drawn at `place`, in the place's metres. */
export function lanternAt(
  place: ShipPlace,
  lantern: readonly [number, number, number],
  into: [number, number, number] = [0, 0, 0],
): [number, number, number] {
  const [ahead, starboard, up] = shipAxes(place.heading, place.pitch, place.roll);
  const scale = place.scale ?? 1;
  const middle = [place.x, place.y, place.z] as const;
  for (let axis = 0; axis < 3; axis++)
    into[axis] =
      (middle[axis] ?? 0) +
      scale * ((ahead[axis] ?? 0) * lantern[0] + (starboard[axis] ?? 0) * lantern[1] + (up[axis] ?? 0) * lantern[2]);
  return into;
}

/** The hulls' models, each fetched once, by hull number. */
export class ShipModels {
  private readonly open: OpenHull;
  private readonly fail: (error: unknown) => void;
  private readonly now: () => number;
  private readonly ready = new Map<string, ShipView>();
  private readonly fetching = new Map<string, Promise<ShipView>>();
  /** A hull whose fetch failed: when a frame may try again, how long it waited, and whether it has been said. */
  private readonly failed = new Map<string, { at: number; waitMs: number; said: boolean }>();
  /** Hulls a caller of `load` waits on. */
  private readonly loading = new Set<string>();
  /** The lamps this frame's lanterns light, kept and moved; and what the sky's lamps were last told with them. */
  private readonly lanterns: Kept[] = [];
  private lanternCount = 0;
  private lit: LampPlace[] = [];
  /** The lanterns' halos, made with the first model's device. */
  private halo: PuffView | null = null;
  private readonly halos: Mark[] = [];

  constructor(open: OpenHull, fail: (error: unknown) => void = console.error, now = () => performance.now()) {
    [this.open, this.fail, this.now] = [open, fail, now];
  }

  /** A hull's model once it has come; asking for it first fetches it, and again after a failure once its wait is
   *  over. A frame's failure is said once. */
  model(hull: number): ShipView | null {
    const name = modelName(hull);
    const ready = this.ready.get(name);
    if (ready) return ready;
    const failed = this.failed.get(name);
    if (!this.fetching.has(name) && (!failed || this.now() >= failed.at))
      this.fetch(hull).catch((error: unknown) => {
        const said = this.failed.get(name);
        if (!said || said.said) return;
        said.said = true;
        // A caller of `load` who waited on the same fetch says it.
        if (!this.loading.has(name)) this.fail(error);
      });
    return null;
  }

  /** The hull a ship is drawn as: its own once it has come, the Sloop while it is coming. */
  shown(hull: number): number {
    if (this.model(hull)) return hull;
    if (this.fetching.has(modelName(hull))) standIn('hulls');
    return SLOOP_HULL;
  }

  /** A hull's model, fetched now if it has not come (a number with no model of its own is the Sloop's); its failure
   *  is the caller's to say. */
  load(hull: number): Promise<ShipView> {
    const name = modelName(hull);
    const ready = this.ready.get(name);
    if (ready) return Promise.resolve(ready);
    const fetching = this.fetching.get(name) ?? this.fetch(hull);
    this.loading.add(name);
    // Its failure is said by the caller, so no frame says it again.
    fetching.then(
      () => this.loading.delete(name),
      () => {
        this.loading.delete(name);
        const said = this.failed.get(name);
        if (said) said.said = true;
      },
    );
    return fetching;
  }

  private fetch(hull: number): Promise<ShipView> {
    const name = modelName(hull);
    const fetching = this.open(hull).then(
      (view) => {
        [this.fetching, this.failed].forEach((each) => each.delete(name));
        this.ready.set(name, view);
        return view;
      },
      (error: unknown) => {
        this.fetching.delete(name);
        const last = this.failed.get(name);
        const waitMs = last ? Math.min(RETRY_MS.most, last.waitMs * 2) : RETRY_MS.first;
        this.failed.set(name, { at: this.now() + waitMs, waitMs, said: last?.said ?? false });
        throw error;
      },
    );
    this.fetching.set(name, fetching);
    return fetching;
  }

  /** Hangs a frame's lanterns where `ships` lie as the frame draws them, seen from `eye`, and lights the sky's lamps
   *  with them and `more` (a sea fight's flashes and fires, in the same metres), before the frame reads its lamps: a
   *  lamp hung a frame late trails a moving ship by its way in that frame, and wavers as the frames' lengths do. Their
   *  lights reach round them whether or not the ship is in view: a ship astern lights the water ahead. A ship sinking
   *  has them out, and one running dark (the Grey Tithe's, a merchant fleeing) never lights them. */
  hang(ships: readonly DrawnShip[], eye: readonly [number, number, number], more: readonly LampPlace[] = []): void {
    this.lanternCount = 0;
    this.halos.length = 0;
    this.each(ships, (model, ship, slot) => {
      if (!this.halo && model.lamps.length > 0) this.halo = new PuffView(model.gpu);
      if (ship.place.z <= -SINKING_M || !lanternsLit(ship.look)) return;
      const seed = shipSeed(ship.hull, slot);
      for (const lantern of model.lamps) this.light(ship, lantern, seed, eye);
    });
    this.shine(more);
  }

  /** Draws a frame's ships, each by its hull's model once it has come, the ships of one hull in its slots in turn, in
   *  the sun's shadows when a map is given, their lanterns' glass alight at `seconds` where given. A ship out of view
   *  is not drawn but keeps its slot, so every other ship stays in the slot its shadow was cast from. The lanterns'
   *  halos are the frame's `hang`'s. */
  draw(
    pass: GPURenderPassEncoder,
    ships: readonly DrawnShip[],
    camera: ShipCamera,
    shadow?: ShadowMap,
    seconds: number | null = null,
  ): void {
    const planes = viewPlanes(camera.fromEye);
    this.each(ships, (model, ship, slot) => {
      const lit = seconds !== null && ship.place.z > -SINKING_M && lanternsLit(ship.look) ? seconds : null;
      const bounds = model.boundsAt(ship.place, camera.eye, ship.rig);
      if (!bounds || sphereSeen(planes, ...bounds))
        model.drawInto(pass, ship.place, camera, slot, ship.look, ship.rig, shadow, lit, shipSeed(ship.hull, slot));
    });
    this.halo?.set(this.halos, camera);
  }

  /** Lights `lantern` of `ship` this frame: its lamp, moved to where it burns, flickering as a lantern by the ship's
   *  `seed` as its glass does, and its halo. */
  private light(
    ship: DrawnShip,
    lantern: readonly [number, number, number],
    seed: number,
    eye: readonly [number, number, number],
  ): void {
    const kept = (this.lanterns[this.lanternCount] ??= {
      at: [0, 0, 0],
      reachM: LANTERN_LIGHT.reachM,
      light: [...LANTERN_LIGHT.light],
      seed: 0,
      motion: 'lantern',
    });
    this.lanternCount += 1;
    lanternAt(ship.place, lantern, kept.at);
    kept.reachM = LANTERN_LIGHT.reachM * (ship.place.scale ?? 1);
    kept.seed = seed;
    const lit = lampsLit(SKY_NOW.current.look.daylight);
    // Far off at night its far point (`shipLights.ts`) takes over from its halo as it fades in, never both whole.
    const far = lampAlpha(Math.hypot(kept.at[0] - eye[0], kept.at[1] - eye[1], kept.at[2] - eye[2])) * lit;
    const glow = (HALO.day + (HALO.night - HALO.day) * lit) * (1 - far);
    if (glow <= 0) return;
    this.halos.push({
      x: kept.at[0],
      y: kept.at[1],
      z: kept.at[2],
      radius: HALO.radiusM * (ship.place.scale ?? 1),
      colour: LANTERN_LIGHT.light,
      blend: 'glow',
      alpha: glow,
    });
  }

  /** Lights the sky's lamps with this frame's lanterns and `more`, in place of the last frame's: the land's lamps are
   *  told only when the list itself changes, its places moved where they stand. */
  private shine(more: readonly LampPlace[]): void {
    const count = this.lanternCount + more.length;
    const same =
      count === this.lit.length &&
      this.lit.every((lamp, index) =>
        index < this.lanternCount ? lamp === this.lanterns[index] : lamp === more[index - this.lanternCount],
      );
    if (same) return;
    this.lit = [...this.lanterns.slice(0, this.lanternCount), ...more];
    CITY_LAMPS.set(this, this.lit);
  }

  /** The lanterns' halos over the finished picture, after the water, hidden where `depth` stands nearer: soft round
   *  the glass, which stands in front of their middle. */
  overWater(encoder: GPUCommandEncoder, target: GPUTextureView, depth: GPUTexture): void {
    this.halo?.drawOver(encoder, target, depth);
  }

  /** The lanterns' glow into the light layer's pass. */
  lightInto(pass: GPURenderPassEncoder): void {
    this.halo?.drawLight(pass);
  }

  /** Draws a frame's ships' shadows into the cascade of the sun's map being drawn, each in the slot `draw` gives it. */
  castInto(pass: GPURenderPassEncoder, ships: readonly DrawnShip[], camera: ShipCamera, shadow: ShadowMap): void {
    this.each(ships, (model, ship, slot) =>
      model.castInto(pass, ship.place, camera, slot, ship.rig, shadow, ship.look),
    );
  }

  private each(ships: readonly DrawnShip[], drawn: (model: ShipView, ship: DrawnShip, slot: number) => void): void {
    const used = new Map<string, number>();
    for (const ship of ships) {
      const model = this.model(ship.hull);
      if (!model) continue;
      const name = modelName(ship.hull);
      const slot = used.get(name) ?? 0;
      used.set(name, slot + 1);
      drawn(model, ship, slot);
    }
  }
}
