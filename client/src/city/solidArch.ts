// An arch's solid (solidMesh.ts): a block with a round-headed opening through it.
import { type Face, flat, curved, type Surface, SOLID_TEXELS_PER_METRE } from './solidFace.ts';
import { normalised, type Vector } from './mesh.ts';

/** Steps round an arch's head, from its west springing to its east one. */
const ARCH_STEPS = 12;
/** An arch's jambs: the opening is this share of its width. */
const OPENING_WIDTH = 0.8;

/** A block with a round-headed opening through it along y: jambs, the head's spandrels, and the intrados. */
export function arch(half: [number, number], height: number, opening: number, surface: Surface): Face[] {
  const [west, east, north, south] = [-half[0], half[0], -half[1], half[1]];
  const radius = half[0] * OPENING_WIDTH;
  const crown = Math.min(Math.max(opening, 0.05), 0.95) * height;
  const spring = Math.max(0, crown - radius);
  const rise = crown - spring;
  const outerTurn = (x: number): number => Math.atan2((height - spring) / rise, x / radius);
  const turns = [
    ...Array.from({ length: ARCH_STEPS + 1 }, (unused, k) => Math.PI * (1 - k / ARCH_STEPS)),
    outerTurn(west),
    outerTurn(east),
  ]
    .sort((a, b) => b - a)
    .filter((turn, k, all) => k === 0 || Math.abs(turn - all[k - 1]) > 1e-9);
  const inner = (turn: number): [number, number] => [radius * Math.cos(turn), spring + rise * Math.sin(turn)];
  const outer = (turn: number): [number, number] => {
    const [across, up] = [radius * Math.cos(turn), rise * Math.sin(turn)];
    const reach = Math.min(
      across < -1e-12 ? west / across : across > 1e-12 ? east / across : Infinity,
      up > 1e-12 ? (height - spring) / up : Infinity,
    );
    return [across * reach, spring + up * reach];
  };
  const faces: Face[] = [];
  for (const [y, facing] of [
    [north, -1],
    [south, 1],
  ] as const) {
    const normal: Vector = [0, facing, 0];
    if (spring > 0) {
      faces.push(
        flat(
          [
            [west, y, 0],
            [-radius, y, 0],
            [-radius, y, spring],
            [west, y, spring],
          ],
          normal,
          surface,
        ),
      );
      faces.push(
        flat(
          [
            [radius, y, 0],
            [east, y, 0],
            [east, y, spring],
            [radius, y, spring],
          ],
          normal,
          surface,
        ),
      );
    }
    for (let k = 0; k + 1 < turns.length; k++) {
      const [a, b, third, fourth] = [inner(turns[k]), inner(turns[k + 1]), outer(turns[k + 1]), outer(turns[k])];
      faces.push(
        flat(
          [
            [a[0], y, a[1]],
            [b[0], y, b[1]],
            [third[0], y, third[1]],
            [fourth[0], y, fourth[1]],
          ],
          normal,
          surface,
        ),
      );
    }
  }
  faces.push(
    flat(
      [
        [west, north, 0],
        [west, south, 0],
        [west, south, height],
        [west, north, height],
      ],
      [-1, 0, 0],
      surface,
    ),
  );
  faces.push(
    flat(
      [
        [east, north, 0],
        [east, south, 0],
        [east, south, height],
        [east, north, height],
      ],
      [1, 0, 0],
      surface,
    ),
  );
  faces.push(
    flat(
      [
        [west, north, height],
        [east, north, height],
        [east, south, height],
        [west, south, height],
      ],
      [0, 0, 1],
      surface,
    ),
  );
  faces.push(
    flat(
      [
        [west, north, 0],
        [-radius, north, 0],
        [-radius, south, 0],
        [west, south, 0],
      ],
      [0, 0, -1],
      surface,
    ),
  );
  faces.push(
    flat(
      [
        [radius, north, 0],
        [east, north, 0],
        [east, south, 0],
        [radius, south, 0],
      ],
      [0, 0, -1],
      surface,
    ),
  );
  if (spring > 0) {
    faces.push(
      flat(
        [
          [-radius, north, 0],
          [-radius, south, 0],
          [-radius, south, spring],
          [-radius, north, spring],
        ],
        [1, 0, 0],
        surface,
      ),
    );
    faces.push(
      flat(
        [
          [radius, north, 0],
          [radius, south, 0],
          [radius, south, spring],
          [radius, north, spring],
        ],
        [-1, 0, 0],
        surface,
      ),
    );
  }
  const scaleU = SOLID_TEXELS_PER_METRE / surface.width;
  for (let k = 0; k + 1 < turns.length; k++) {
    const [a, b] = [inner(turns[k]), inner(turns[k + 1])];
    const inward = (turn: number): Vector => normalised([-Math.cos(turn) / radius, 0, -Math.sin(turn) / rise]);
    const [uFirst, uSecond] = [(turns[0] - turns[k]) * radius * scaleU, (turns[0] - turns[k + 1]) * radius * scaleU];
    faces.push(
      curved(
        [
          [a[0], north, a[1]],
          [b[0], north, b[1]],
          [b[0], south, b[1]],
          [a[0], south, a[1]],
        ],
        [inward(turns[k]), inward(turns[k + 1]), inward(turns[k + 1]), inward(turns[k])],
        [
          [uFirst, north * scaleU],
          [uSecond, north * scaleU],
          [uSecond, south * scaleU],
          [uFirst, south * scaleU],
        ],
      ),
    );
  }
  return faces;
}
