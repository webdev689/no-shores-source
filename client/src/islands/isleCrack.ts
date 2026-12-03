// A worked rock's crack as the islands draw it on the rock itself (veinCrack.ts): its face is split along the seams of
// a field of cells a few of its own picture's texels across, and a seam opens once the share worked reaches its turn,
// mostly how far it lies from the heart and a little its own. The heart is the point of the rock facing where it was
// struck from, and how far a point lies from it is its turn from there, the rim a quarter turn.
import { CRACK } from '../veinCrack.ts';

/** How many cracked rocks a frame draws at most. */
export const CRACKED_MOST = 4;
/** The islands' frame uniform after its matrix: the seconds and how many rocks are cracked, then each rock's three
 *  vectors. */
export const FRAME_TAIL_FLOATS = 4 + CRACKED_MOST * 12;
/** A rock's picture's texel, metres: the caverns' rock cast over 4 m in Daggerfall's 64 texels a tile. */
export const ROCK_TEXEL_M = 4 / 64;
/** How near the line between two cells a point lies on their seam, in cells. */
const SEAM_CELLS = 0.1;

type Point = readonly [number, number, number];

/** A rock cracked: its middle (world metres) and half its size, the way from it to where it was struck from (a unit
 *  vector), the share its crack has spread (0 to 1), and its pattern (0 to 1). */
export interface CrackedRock {
  readonly middle: Point;
  readonly radius: number;
  readonly face: Point;
  readonly share: number;
  readonly seed: number;
}

/** Lays the frame's tail: the seconds, then each cracked rock measured from `eye`. */
export function layCracks(tail: Float32Array, seconds: number, rocks: readonly CrackedRock[], eye: Point): void {
  const count = Math.min(CRACKED_MOST, rocks.length);
  tail.fill(0);
  [tail[0], tail[1]] = [seconds, count];
  for (let index = 0; index < count; index++) {
    const { middle, radius, face, share, seed } = rocks[index] as CrackedRock;
    const from = [middle[0] - eye[0], middle[1] - eye[1], middle[2] - eye[2]];
    tail.set([...from, radius, ...face, share, seed * 1000, CRACK.cellTexels * ROCK_TEXEL_M, 0, 0], 4 + index * 12);
  }
}

/** The WGSL of the cracks: `cracked_shade`, for a shader whose frame holds `cracked` and their count in `time.y`. */
export const CRACK_WGSL = /* wgsl */ `
struct Cracked {
  // Its middle from the eye and half its size; the way to its heart and the share cracked; its pattern and cell.
  middle: vec4f,
  face: vec4f,
  pattern: vec4f,
};

fn crack_hash(cell: vec3f, salt: f32) -> f32 {
  return fract(sin(dot(cell, vec3f(127.1, 311.7, 74.7)) + salt * 53.3) * 43758.5453);
}

// How much of its colour a point of the rock keeps, standing 'from_eye': ${CRACK.shade} on an open seam, else all.
fn cracked_shade(from_eye: vec3f) -> f32 {
  var kept = 1.0;
  let count = min(u32(frame.time.y), ${CRACKED_MOST}u);
  for (var index = 0u; index < count; index += 1u) {
    let rock = frame.cracked[index];
    let off = from_eye - rock.middle.xyz;
    if (rock.face.w <= 0.0 || length(off) > rock.middle.w * 1.6) {
      continue;
    }
    let at = off / rock.pattern.y;
    let base = floor(at);
    var nearest = 1e9;
    var second = 1e9;
    var first_cell = base;
    var second_cell = base;
    for (var x = -1; x <= 1; x += 1) {
      for (var y = -1; y <= 1; y += 1) {
        for (var z = -1; z <= 1; z += 1) {
          let cell = base + vec3f(f32(x), f32(y), f32(z));
          let salt = rock.pattern.x;
          let feature = cell + vec3f(crack_hash(cell, salt), crack_hash(cell, salt + 1.0), crack_hash(cell, salt + 2.0));
          let gap = distance(at, feature);
          if (gap < nearest) {
            second = nearest;
            second_cell = first_cell;
            nearest = gap;
            first_cell = cell;
          } else if (gap < second) {
            second = gap;
            second_cell = cell;
          }
        }
      }
    }
    if (second - nearest > ${SEAM_CELLS}) {
      continue;
    }
    let own = crack_hash(min(first_cell, second_cell) * 3.0 + max(first_cell, second_cell), rock.pattern.x + 3.0);
    let heart = acos(clamp(dot(normalize(off), rock.face.xyz), -1.0, 1.0)) / 1.5707963;
    if (rock.face.w >= own * ${CRACK.own} + heart * ${CRACK.heart}) {
      kept = ${CRACK.shade};
    }
  }
  return kept;
}
`;
