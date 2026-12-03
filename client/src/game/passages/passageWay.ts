// The way between passage zones, as the design says it plays: the character walks into the mouth they take; the
// camera pulls out off them over 1.5 s into the island seen whole (framed as an island's side is, `frameSide`), the
// letterbox closing in, and drifts in over it while the way being taken is drawn over 2 s from one zone's place to the
// next and the room changes behind it. Once the place has come the view dips to black, comes up in it (above ground
// from a low framing settling into the foot's own camera over 1.5 s, under ground in the foot's own), and the
// character walks in over 1.5 s as the letterbox opens. Inputs are held throughout; the walks are the room's. A lamp's
// Home plays the same, back to the patrol zone. Over the island every point is the world's.
import { lookAt, type RailShot, railShot } from '../../cinema/rail.ts';
import { frameSide, SIDE } from '../../overworld/islandView.ts';
import { eyeFor, FIELD_OF_VIEW, poseOf, projectPoint, type Viewport } from '../../overworld/overworldCamera.ts';
import type { Point2, Vec3 } from '../../overworld/ground.ts';

/** The way's beats, seconds; the leave walks at most so long, and ends sooner at the mouth. */
export const LEAVE_S = 1.5;
export const RISE_S = 1.5;
export const DRAW_S = 2;
export const DOWN_S = 1.5;
export const WALK_S = 1.5;
/** The dip to black over the island once the place has come, and the rise out of it in the place, seconds. */
export const DIP_S = 0.3;
export const UP_S = 0.45;
/** How far the camera drifts in toward the island's middle while it holds over it, a share of its distance, and how
 *  long it takes to come most of that way, seconds: little enough that every place framed stays clear of the bars. */
export const DRIFT = 0.035;
const DRIFT_S = 5;
/** When the place gone to is named under the way, from the draw's start, how long its name takes to come in, and how
 *  long to go once the place has come up, seconds. */
const TITLE_AT_S = 0.35;
const TITLE_IN_S = 0.5;
const TITLE_OUT_S = 1;
/** How many dots a leg of the way is drawn as, the next zone's place the last. */
export const LEG_DOTS = 10;
/** How far each bar of the letterbox reaches into the view, a share of its height; how far over the lower bar the
 *  place's name stands and how much room it takes over that, CSS pixels: the island is framed clear of all three. */
export const BARS_SHARE = 0.075;
export const TITLE_OVER_PX = 28;
export const TITLE_ROOM_PX = 110;
/** How far past the islands' framing the camera over a wide web is drawn back at most, and by what step. */
const BACK_MOST = 16;
const BACK_STEP = 1.1;
/** The low framing the way comes down from above ground: how far back along the arrival's bearing and up from it the
 *  camera stands, and how far ahead of it the camera looks, metres: in front of the way in (3.5 m behind a hollow's
 *  arrival), the place's floor filling the view and its far walls along the top, never the sky past them. */
export const LOW = { backM: 3, upM: 10, aheadM: 12 } as const;

const DRAWN_AT = RISE_S + DRAW_S;
const DIPPED_AT = DRAWN_AT + DIP_S;

export type WayBeat = 'rise' | 'draw' | 'dip' | 'down' | 'walk' | 'done';

/** What the way is played from: the camera as it stood in the zone left, the places of the way so far (the patrol
 *  zone's first, then each zone passed), the place of the zone gone to (the patrol zone's for Home), every place on
 *  the island to frame (every zone of the web and the patrol zone), where the character stands on arriving (in the
 *  place's own frame, and its bearing, clockwise from north), whether the place is open to the sky (false under
 *  ground), and the picture's shape. */
export interface WayAsk {
  readonly from: { readonly eye: Vec3; readonly look: Vec3; readonly fov: number };
  readonly come: readonly Point2[];
  readonly to: Point2;
  readonly framed: readonly Point2[];
  readonly arrive: { readonly at: Vec3; readonly facing: number };
  readonly open: boolean;
  readonly viewport: Viewport;
  readonly heightAt?: (x: number, y: number) => number;
}

/** A dot of the way: where it is on the island, and whether it is of the leg being taken. */
export interface WayDot {
  readonly at: Vec3;
  readonly taking: boolean;
}

/** The way at one moment: its beat, the camera (over the island; from the way down, the low framing the foot's own
 *  settles from), whether the place gone to is drawn, how far the camera has settled into the foot's own (0 to 1),
 *  whether the character walks in, the dots shown, and whether the player's inputs are held. */
export interface WayFrame {
  readonly beat: WayBeat;
  readonly shot: RailShot;
  readonly inPlace: boolean;
  readonly settled: number;
  readonly walking: boolean;
  readonly dots: readonly WayDot[];
  readonly held: boolean;
  /** The leg being taken: how much of it is drawn (0 to 1) and its leading point, none before the draw or in place. */
  readonly drawn: number;
  readonly head: Vec3 | null;
  /** How far the letterbox has closed (0 open to 1), the view has dipped to black, and the place's name has come in. */
  readonly bars: number;
  readonly dark: number;
  readonly titled: number;
  /** Seconds the camera has held over the island, the clock the way's marks pulse by. */
  readonly over: number;
}

/** The way's rails worked out once: up from the zone left and held over the island, and the low framing it comes down
 *  from. */
export interface Way {
  readonly ask: WayAsk;
  readonly over: { readonly eye: Vec3; readonly look: Vec3 };
  readonly low: RailShot;
  readonly come: readonly Vec3[];
  /** The leg being taken, from the place left (`start`) a dot at a time to the place gone to. */
  readonly start: Vec3;
  readonly leg: readonly Vec3[];
}

/** The bearing's unit step on the map, x east and y south. */
const along = (facing: number): Point2 => [Math.sin(facing), -Math.cos(facing)];

/** The low framing over the arrival, looking down at the ground ahead of it. */
function lowOver(arrive: WayAsk['arrive'], fov: number): RailShot {
  const [east, south] = along(arrive.facing);
  const { at } = arrive;
  const eye: Vec3 = [at[0] - east * LOW.backM, at[1] - south * LOW.backM, at[2] + LOW.upM];
  const look: Vec3 = [at[0] + east * LOW.aheadM, at[1] + south * LOW.aheadM, at[2]];
  return railShot([{ at: 0, eye, look, fov }], 0, fov);
}

/** How long the way comes down: above ground the down beat, under ground none. */
const downOf = (way: Way): number => (way.ask.open ? DOWN_S : 0);

/** How long the way plays, the leave aside. */
export const wayLength = (way: Way): number => DIPPED_AT + downOf(way) + WALK_S;

/** Lays the way's rails: the island framed from the side of the zone left, as an island's side is framed from the
 *  ship, so every place of the web stands inside the picture. */
export function wayOf(ask: WayAsk): Way {
  const ground = (point: Point2): Vec3 => [point[0], point[1], ask.heightAt?.(point[0], point[1]) ?? 0];
  const leaving = ask.come[ask.come.length - 1] ?? ask.to;
  const nodes = [...ask.framed, ...ask.come, ask.to].map((point) => ({ at: ground(point) }));
  const over = framedClear(leaving, nodes, ask);
  const dotted = (from: Point2, to: Point2): Vec3[] =>
    Array.from({ length: LEG_DOTS }, (unused, dot) => {
      const share = (dot + 1) / LEG_DOTS;
      return ground([from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share]);
    });
  const come = ask.come.flatMap((point, index) => {
    const before = ask.come[index - 1];
    return before ? dotted(before, point) : [ground(point)];
  });
  const low = lowOver(ask.arrive, ask.from.fov);
  return { ask, over, low, come, start: ground(leaving), leg: dotted(leaving, ask.to) };
}

/** The camera over the island, its places framed in the band of the view between the upper bar and the place's name
 *  over the lower: framed as the islands are (`frameSide`) for a lens only as tall as that band, drawn back along its
 *  line of sight past the islands' highest where a web as wide as a continent's still overfills it, then turned down
 *  until the band's middle stands where the view's middle would. */
function framedClear(
  leaving: Point2,
  nodes: readonly { readonly at: Vec3 }[],
  ask: WayAsk,
): { readonly eye: Vec3; readonly look: Vec3 } {
  const { width, height } = ask.viewport;
  const tall = Math.max(1, height);
  const top = tall * BARS_SHARE;
  const bottom = Math.max(top + tall * 0.3, tall * (1 - BARS_SHARE) - TITLE_OVER_PX - TITLE_ROOM_PX);
  const share = (bottom - top) / tall;
  const half = Math.tan(FIELD_OF_VIEW / 2);
  const band = 2 * Math.atan(share * half);
  const rig = frameSide(leaving, nodes, width / tall / share, ask.heightAt, band);
  const shot = eyeFor(rig.focus, rig.yaw, rig.tilt, rig.height);
  const lens = { width: (1000 * width) / tall / share, height: 1000 };
  const backed = (times: number): Vec3 => blend(rig.focus, shot.eye, times);
  const fits = (times: number) => {
    const pose = poseOf({ eye: backed(times), forward: shot.forward }, band);
    return nodes.every((node) => {
      const shown = projectPoint(pose, lens, node.at);
      const [across, down] = [Math.abs(shown.x - lens.width / 2), Math.abs(shown.y - lens.height / 2)];
      return shown.front && across <= (SIDE.fill * lens.width) / 2 && down <= (SIDE.fill * lens.height) / 2;
    });
  };
  let times = 1;
  while (!fits(times) && times < BACK_MOST) times *= BACK_STEP;
  const eye = backed(times);
  // Turned down by the angle that brings a point at the band's middle to the view's.
  const lift = Math.atan((((tall - top - bottom) / 2) * half) / (tall / 2));
  const toward = awayFrom(rig.focus, eye);
  const level = Math.hypot(toward[0], toward[1]);
  const reach = lengthOf(toward);
  if (level < 1e-6) return { eye, look: rig.focus };
  const pitch = Math.max(-Math.PI / 2 + 0.02, Math.atan2(toward[2], level) - lift);
  const look: Vec3 = [
    eye[0] + (toward[0] / level) * Math.cos(pitch) * reach,
    eye[1] + (toward[1] / level) * Math.cos(pitch) * reach,
    eye[2] + Math.sin(pitch) * reach,
  ];
  return { eye, look };
}

/** Eased in and out, 0 to 1, held at its ends past them. */
const eased = (share: number): number => {
  const held = Math.min(1, Math.max(0, share));
  return held * held * (3 - 2 * held);
};

const blend = (from: Vec3, to: Vec3, share: number): Vec3 => [
  from[0] + (to[0] - from[0]) * share,
  from[1] + (to[1] - from[1]) * share,
  from[2] + (to[2] - from[2]) * share,
];
const lengthOf = (vector: Vec3): number => Math.hypot(vector[0], vector[1], vector[2]);
const awayFrom = (eye: Vec3, look: Vec3): Vec3 => [eye[0] - look[0], eye[1] - look[1], eye[2] - look[2]];

/** The camera `seconds` into the rise: pulled out from the foot's camera as a lens zooms out, its distance from what
 *  it looks at growing by the same factor each moment, so it lingers over the character before the island opens out
 *  under it, turning over to the island's framing as it goes. */
function risen(way: Way, seconds: number): RailShot {
  const { from } = way.ask;
  const share = eased(seconds / RISE_S);
  if (share <= 0) return railShot([{ at: 0, eye: from.eye, look: from.look, fov: from.fov }], 0, from.fov);
  const [near, far] = [awayFrom(from.eye, from.look), awayFrom(way.over.eye, way.over.look)];
  const [nearM, farM] = [Math.max(1e-3, lengthOf(near)), Math.max(1e-3, lengthOf(far))];
  const distance = nearM * (farM / nearM) ** share;
  const zoomed = Math.abs(farM - nearM) < 1e-6 ? share : (distance - nearM) / (farM - nearM);
  const look = blend(from.look, way.over.look, zoomed);
  const turned = blend(
    [near[0] / nearM, near[1] / nearM, near[2] / nearM],
    [far[0] / farM, far[1] / farM, far[2] / farM],
    share,
  );
  const across = Math.max(1e-6, lengthOf(turned));
  const eye: Vec3 = [
    look[0] + (turned[0] / across) * distance,
    look[1] + (turned[1] / across) * distance,
    look[2] + (turned[2] / across) * distance,
  ];
  return { eye: [eye[0], eye[1], eye[2]], ...lookAt(eye, look), fov: from.fov + (FIELD_OF_VIEW - from.fov) * share };
}

/** The camera held over the island `over` seconds, drifted in toward the island's middle. */
function overhead(way: Way, over: number): RailShot {
  const eye = blend(way.over.eye, way.over.look, DRIFT * (1 - Math.exp(-over / DRIFT_S)));
  return { eye: [eye[0], eye[1], eye[2]], ...lookAt(eye, way.over.look), fov: FIELD_OF_VIEW };
}

/** The leg's leading point `drawn` (0 to 1) of the way along it. */
function headOf(way: Way, drawn: number): Vec3 {
  const points = [way.start, ...way.leg];
  const along = Math.min(1, Math.max(0, drawn)) * (points.length - 1);
  const step = Math.min(points.length - 2, Math.floor(along));
  const [from, to] = [points[step] ?? way.start, points[step + 1] ?? way.start];
  return blend(from, to, along - step);
}

/** The way `seconds` in, its clock having been held `waited` seconds over the island for the place to come. */
export function wayAt(way: Way, seconds: number, waited = 0): WayFrame {
  const shown = (taken: number): WayDot[] => [
    ...way.come.map((point) => ({ at: point, taking: false })),
    ...way.leg.slice(0, taken).map((point) => ({ at: point, taking: true })),
  ];
  const over = Math.max(0, seconds - RISE_S) + waited;
  const island = { inPlace: false, settled: 0, walking: false, held: true, dark: 0, over } as const;
  if (seconds < RISE_S) {
    const rising = { drawn: 0, head: null, bars: eased(seconds / RISE_S), titled: 0 };
    return { ...island, ...rising, beat: 'rise', shot: risen(way, seconds), dots: shown(0) };
  }
  const shot = overhead(way, over);
  const titled = eased((seconds - RISE_S - TITLE_AT_S) / TITLE_IN_S);
  // The draw holds its last moment too: `wayClock` waits there while the place gone to is not ready.
  if (seconds <= DRAWN_AT) {
    const drawn = (seconds - RISE_S) / DRAW_S;
    const taken = Math.ceil(drawn * LEG_DOTS);
    const drawing = { drawn, head: headOf(way, drawn), bars: 1, titled };
    return { ...island, ...drawing, beat: 'draw', shot, dots: shown(taken) };
  }
  if (seconds < DIPPED_AT) {
    const dipping = { drawn: 1, head: headOf(way, 1), bars: 1, titled, dark: eased((seconds - DRAWN_AT) / DIP_S) };
    return { ...island, ...dipping, beat: 'dip', shot, dots: shown(LEG_DOTS) };
  }
  const dark = 1 - eased((seconds - DIPPED_AT) / UP_S);
  // The name stands over the dip and lingers into the place as it comes up, fading as the camera comes down.
  const named = 1 - eased((seconds - DIPPED_AT) / TITLE_OUT_S);
  const place = { shot: way.low, inPlace: true, dots: [], held: true, drawn: 1, head: null, titled: named, dark, over };
  const walkAt = DIPPED_AT + downOf(way);
  if (seconds < walkAt) {
    const settled = eased((seconds - DIPPED_AT) / DOWN_S);
    return { ...place, beat: 'down', settled, walking: false, bars: 1 };
  }
  const beat = seconds >= wayLength(way) ? 'done' : 'walk';
  const bars = 1 - eased((seconds - walkAt) / WALK_S);
  return { ...place, beat, settled: 1, walking: beat === 'walk', held: beat !== 'done', bars };
}

/** The way's camera settled `share` (0 to 1) of the way into the foot's own `own`, its yaw the shorter way round: at 1
 *  it is the foot's own, so the way hands the camera over where it stands. */
export function settledShot(
  shot: RailShot,
  own: Pick<RailShot, 'yaw' | 'pitch' | 'fov'> & { readonly eye: readonly [number, number, number] },
  share: number,
): RailShot {
  const blend = (from: number, to: number) => from + (to - from) * share;
  const turn = Math.atan2(Math.sin(own.yaw - shot.yaw), Math.cos(own.yaw - shot.yaw));
  return {
    eye: [blend(shot.eye[0], own.eye[0]), blend(shot.eye[1], own.eye[1]), blend(shot.eye[2], own.eye[2])],
    yaw: shot.yaw + turn * share,
    pitch: blend(shot.pitch, own.pitch),
    fov: blend(shot.fov, own.fov),
  };
}

/** The way's clock moved on by `elapsed`: it waits over the island, the leg drawn, until the place gone to is ready. */
export function wayClock(seconds: number, elapsed: number, ready: boolean): number {
  const moved = seconds + elapsed;
  return ready ? moved : Math.min(moved, Math.max(seconds, DRAWN_AT));
}

/** Where each dot stands on a picture of `viewport` shot from `shot`, those behind the eye left out. */
export function dotsOnScreen(
  shot: RailShot,
  viewport: Viewport,
  dots: readonly WayDot[],
): { readonly x: number; readonly y: number; readonly taking: boolean }[] {
  const forward: Vec3 = [
    Math.sin(shot.yaw) * Math.cos(shot.pitch),
    -Math.cos(shot.yaw) * Math.cos(shot.pitch),
    -Math.sin(shot.pitch),
  ];
  const pose = poseOf({ eye: shot.eye, forward }, shot.fov);
  return dots.flatMap((dot) => {
    const point = projectPoint(pose, viewport, dot.at);
    return point.front ? [{ x: point.x, y: point.y, taking: dot.taking }] : [];
  });
}
