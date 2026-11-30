// A port's buildings as the plates draw them, never as plain boxes: a house seen at an angle, its gable end to the eye
// and its long side running back toward the plate's vanishing point, built of stone in courses, of timber framing over
// plaster, or of planks; tiled roofs with their chimneys; windows shuttered, dark or lit by a fire within; doors, signs
// on their brackets, hoist beams with their loads. A round tower, coursed round its curve. And what a burning port is
// made of: flames inside windows and out of roofs, and smoke in great billows lit from below.
import {
  between,
  type Colour,
  css,
  darker,
  INK,
  type Ink2D,
  PARCHMENT,
  type Point,
  type Random,
  wash,
} from '../inkKit.ts';
import { contour, courses, ellipseArc, follow, lay, planks, rowsBetween, strokes, tiles, within } from '../inkForm.ts';
import { FIRE, FLAME, flames } from './fire.ts';
import { knockOut } from './scenery.ts';

export const LIT_WINDOW: Colour = [232, 160, 74];

/** The point `share` of the way from `from` to `to`. */
const toward = (from: Point, to: Point, share: number): Point => [
  from[0] + (to[0] - from[0]) * share,
  from[1] + (to[1] - from[1]) * share,
];

/** A point on the face with corners `a` (top near), `b` (top far), `cornerC` (foot far), `cornerD` (foot near), at
 *  `uShare` across and `vShare` down. */
const onFace = (face: readonly Point[], uShare: number, vShare: number): Point => {
  const [a, b, cornerC, cornerD] = face as [Point, Point, Point, Point];
  const top = toward(a, b, uShare);
  const foot = toward(cornerD, cornerC, uShare);
  return toward(top, foot, vShare);
};

export interface BuildingAsked {
  /** The foot of its gable end's near corner, the gable end's width and the walls' height, pixels. */
  readonly foot: Point;
  readonly wide: number;
  readonly tall: number;
  /** Where its long side runs back toward, and how far along to it the side reaches, 0 to 1. */
  readonly vanish: Point;
  readonly depth: number;
  /** Which side of the gable end the long side shows on: 1 right, -1 left. */
  readonly side: 1 | -1;
  readonly build?: 'stone' | 'timber' | 'plank';
  readonly windows?: 'dark' | 'lit' | 'burning' | 'shuttered';
  readonly wall?: Colour;
  readonly roof?: 'tile' | 'broken' | 'none';
  readonly light: Point;
  readonly ink?: Colour;
  /** A sign hung from a bracket, a hoist beam with its load, chimneys. */
  readonly sign?: boolean;
  readonly hoist?: boolean;
  readonly chimneys?: number;
}

export interface DrawnBuilding {
  readonly outline: Point[];
  readonly windows: Point[];
  readonly ridge: [Point, Point];
}

/** A window on a face: its opening, its frame, shutters or the fire within. */
function windowOn(
  context: Ink2D,
  face: readonly Point[],
  uShare: number,
  vShare: number,
  size: [number, number],
  kind: NonNullable<BuildingAsked['windows']>,
  ink: Colour,
  random: Random,
): Point {
  const [halfU, halfV] = size;
  const quad = [
    onFace(face, uShare - halfU, vShare - halfV),
    onFace(face, uShare + halfU, vShare - halfV),
    onFace(face, uShare + halfU, vShare + halfV),
    onFace(face, uShare - halfU, vShare + halfV),
  ];
  const middle = onFace(face, uShare, vShare);
  const lit = kind === 'lit' ? random() < 0.55 : kind === 'burning' ? random() < 0.8 : false;
  context.save();
  context.globalCompositeOperation = 'source-over';
  context.fillStyle = lit ? css(kind === 'burning' ? FIRE : LIT_WINDOW, 0.95) : css(darker(ink, 0.2), 0.92);
  context.beginPath();
  for (const [index, point] of quad.entries()) context[index ? 'lineTo' : 'moveTo'](point[0], point[1]);
  context.closePath();
  context.fill();
  if (lit) {
    context.fillStyle = css(FLAME, 0.9);
    const inner = [
      onFace(face, uShare - halfU * 0.5, vShare),
      onFace(face, uShare + halfU * 0.5, vShare),
      onFace(face, uShare + halfU * 0.5, vShare + halfV * 0.8),
      onFace(face, uShare - halfU * 0.5, vShare + halfV * 0.8),
    ];
    context.beginPath();
    for (const [index, point] of inner.entries()) context[index ? 'lineTo' : 'moveTo'](point[0], point[1]);
    context.closePath();
    context.fill();
  }
  context.restore();
  const [a, b, cornerC, cornerD] = quad as [Point, Point, Point, Point];
  const wide = Math.hypot(b[0] - a[0], b[1] - a[1]);
  // The mullion and transom, the sill under, the lintel over.
  strokes(
    context,
    [
      [toward(a, b, 0.5), toward(cornerD, cornerC, 0.5)],
      [toward(a, cornerD, 0.45), toward(b, cornerC, 0.45)],
    ],
    Math.max(0.5, wide * 0.08),
    {
      colour: ink,
      alpha: 0.85,
    },
  );
  strokes(context, [[a, b, cornerC, cornerD, a]], Math.max(0.6, wide * 0.1), { colour: ink, alpha: 0.95 });
  strokes(context, [[toward(cornerD, cornerC, -0.15), toward(cornerD, cornerC, 1.15)]], Math.max(0.8, wide * 0.16), {
    colour: ink,
    alpha: 0.9,
  });
  if (kind === 'shuttered' && random() < 0.6) {
    // One shutter swung open, its boards hatched.
    const hinge = random() < 0.5;
    const [near, far] = hinge ? [a, cornerD] : [b, cornerC];
    const out = hinge ? -wide * 0.9 : wide * 0.9;
    const shutter: Point[] = [near, [near[0] + out, near[1] + wide * 0.08], [far[0] + out, far[1] + wide * 0.02], far];
    knockOut(context, shutter);
    wash(context, shutter, [120, 96, 66], random, { alpha: 0.8, layers: 1, grains: 0, edge: 0.3 });
    follow(context, rowsBetween([near, far], [shutter[1] as Point, shutter[2] as Point], 4), random, {
      width: Math.max(0.4, wide * 0.06),
      colour: ink,
    });
  }
  if (lit && kind === 'burning') {
    // Flame licking up out of the window over its lintel, the wall above it scorched.
    flames(context, toward(a, b, 0.5), wide * 1.1, wide * between(random, 1.2, 2.6), random);
  }
  return middle;
}

/** A building, gable end on with its long side running back: answers its outline, its windows and its ridge. */
export function building(context: Ink2D, asked: BuildingAsked, random: Random): DrawnBuilding {
  const { foot, wide, tall, vanish, depth, side, build = 'stone', windows = 'dark', roof = 'tile', light } = asked;
  const { ink = INK, wall = build === 'timber' ? [196, 178, 140] : [168, 140, 104] } = asked;
  const left = side > 0 ? foot[0] : foot[0] - wide;
  const right = left + wide;
  const top = foot[1] - tall;
  const peakHigh = wide * 0.62;
  const front: Point[] = [
    [left, top],
    [right, top],
    [right, foot[1]],
    [left, foot[1]],
  ];
  const gable: Point[] = [
    [left - wide * 0.04, top],
    [(left + right) / 2, top - peakHigh],
    [right + wide * 0.04, top],
  ];
  const nearX = side > 0 ? right : left;
  const sideFace: Point[] = [
    [nearX, top],
    toward([nearX, top], vanish, depth),
    toward([nearX, foot[1]], vanish, depth),
    [nearX, foot[1]],
  ];
  const peak = gable[1] as Point;
  const ridgeEnd = toward(peak, vanish, depth);
  const eaveNear: Point = side > 0 ? (gable[2] as Point) : (gable[0] as Point);
  const roofSide: Point[] = [peak, ridgeEnd, toward(eaveNear, vanish, depth), eaveNear];
  const outline: Point[] =
    side > 0
      ? [front[3] as Point, front[0] as Point, peak, ridgeEnd, sideFace[1] as Point, sideFace[2] as Point]
      : [sideFace[2] as Point, sideFace[1] as Point, ridgeEnd, peak, front[1] as Point, front[2] as Point];
  knockOut(context, [...front, ...gable]);
  knockOut(context, sideFace);
  if (roof !== 'none') knockOut(context, roofSide);
  const frontAll: Point[] = [
    front[3] as Point,
    front[0] as Point,
    ...gable.slice(1, 2),
    front[1] as Point,
    front[2] as Point,
  ];
  // Walls washed, the side away from the light darker, grime rising from the foot.
  const lightOnFront =
    Math.abs(light[0] - (left + right) / 2) < Math.abs(light[0] - nearX) + wide * 0.2 || (light[0] - nearX) * side < 0;
  for (const [face, lit] of [
    [frontAll, lightOnFront],
    [sideFace, !lightOnFront],
  ] as const) {
    wash(context, face, wall, random, { alpha: 0.97, layers: 1, grains: 4, edge: 0.5 });
    wash(context, face, darker(wall, 0.5), random, {
      alpha: 0.45,
      layers: 1,
      grains: 0,
      edge: 0,
      fade: [
        [0, foot[1]],
        [0, top],
      ],
    });
    const unit = Math.max(1, wide * 0.03);
    if (build === 'stone') courses(context, face, Math.max(2.5, wide * 0.045), random, { colour: ink, alpha: 0.5 });
    else if (build === 'plank')
      planks(context, face, Math.max(2.5, wide * 0.05), Math.PI / 2, random, { colour: ink, alpha: 0.55 });
    if (!lit)
      lay(context, face, random, {
        angle: 1.1,
        spacing: Math.max(1.8, unit * 0.9),
        colour: ink,
        alpha: 0.75,
        cross: [2.2],
      });
    else
      lay(context, face, random, {
        angle: 1.25,
        spacing: Math.max(2, unit * 1.3),
        colour: ink,
        alpha: 0.4,
        density: (_atX, y) => Math.max(0, (y - top) / tall) * 0.8,
      });
  }
  if (build === 'timber') {
    // The framing: posts, a rail at each floor, braces across, all in heavy ink over the plaster.
    const frame: Point[][] = [];
    for (const face of [frontAll.length > 4 ? front : front, sideFace]) {
      for (let post = 0; post <= 4; post++) frame.push([onFace(face, post / 4, 0), onFace(face, post / 4, 1)]);
      for (const rail of [0, 0.36, 0.7, 1]) frame.push([onFace(face, 0, rail), onFace(face, 1, rail)]);
      for (let bay = 0; bay < 4; bay += 2)
        frame.push(
          [onFace(face, bay / 4, 0.36), onFace(face, (bay + 1) / 4, 0.7)],
          [onFace(face, (bay + 2) / 4, 0.36), onFace(face, (bay + 1) / 4, 0.7)],
        );
    }
    strokes(context, frame, Math.max(1, wide * 0.022), { colour: darker(ink, 0), alpha: 0.85 });
  }
  // The windows, floor over floor, on both faces; the door at the gable end's foot.
  const found: Point[] = [];
  const floors = Math.max(2, Math.round(tall / (wide * 0.42)));
  for (let floor = 0; floor < floors; floor++) {
    const vShare = 0.14 + (floor / floors) * 0.82;
    if (floor === floors - 1) continue;
    for (const uShare of [0.25, 0.75])
      found.push(windowOn(context, front, uShare, vShare, [0.085, 0.07], windows, ink, random));
    for (let bay = 0; bay < 3; bay++)
      if (random() < 0.8)
        found.push(windowOn(context, sideFace, 0.18 + bay * 0.3, vShare, [0.07, 0.07], windows, ink, random));
  }
  const door: Point[] = [
    onFace(front, 0.38, 0.72),
    onFace(front, 0.62, 0.72),
    onFace(front, 0.62, 1),
    onFace(front, 0.38, 1),
  ];
  knockOut(context, door);
  wash(context, door, [52, 36, 24], random, { alpha: 0.95, layers: 1, grains: 0, edge: 0 });
  planks(context, door, Math.max(2, wide * 0.04), Math.PI / 2, random, { colour: INK, alpha: 0.7 });
  // The roof: its gable's barge boards, its long side tiled back toward the ridge's end, or broken to its rafters.
  if (roof === 'tile') {
    wash(context, roofSide, [96, 74, 56], random, { alpha: 0.85, layers: 2, grains: 3, edge: 0.4 });
    tiles(
      context,
      roofSide,
      Math.max(2.5, wide * 0.05),
      (ridgeEnd[1] - peak[1]) / Math.max(1, ridgeEnd[0] - peak[0]),
      random,
      ink,
    );
    lay(context, roofSide, random, { angle: 0.4, spacing: Math.max(2, wide * 0.03), colour: ink, alpha: 0.35 });
  } else if (roof === 'broken') {
    // Rafters standing bare against the sky, a few still tiled.
    const rafters: Point[][] = [];
    for (let rafter = 0; rafter <= 8; rafter++) {
      const share = rafter / 8;
      const high = toward(peak, ridgeEnd, share);
      const low = toward(eaveNear, toward(eaveNear, vanish, depth), share);
      rafters.push([low, toward(low, high, between(random, 0.5, 1))]);
    }
    strokes(context, rafters, Math.max(1, wide * 0.025), { colour: ink, alpha: 0.95 });
  }
  strokes(context, [gable], Math.max(1.2, wide * 0.035), { colour: ink, alpha: 0.95 });
  if (roof !== 'none') strokes(context, [[peak, ridgeEnd]], Math.max(1, wide * 0.03), { colour: ink, alpha: 0.95 });
  // Chimneys on the ridge, each with its pot.
  for (let chimney = 0; chimney < (asked.chimneys ?? 1); chimney++) {
    const spot = toward(peak, ridgeEnd, between(random, 0.25, 0.85));
    const size = wide * 0.1;
    const stack: Point[] = [
      [spot[0] - size / 2, spot[1] + size * 0.3],
      [spot[0] - size / 2, spot[1] - size * 1.6],
      [spot[0] + size / 2, spot[1] - size * 1.6],
      [spot[0] + size / 2, spot[1] + size * 0.3],
    ];
    knockOut(context, stack);
    wash(context, stack, [90, 70, 52], random, { alpha: 0.9, layers: 1, grains: 0, edge: 0.3 });
    courses(context, stack, Math.max(2, size * 0.3), random, { colour: ink, long: 1.4 });
    strokes(
      context,
      [
        [...stack, stack[0] as Point],
        [
          [spot[0] - size * 0.7, spot[1] - size * 1.6],
          [spot[0] + size * 0.7, spot[1] - size * 1.6],
        ],
      ],
      Math.max(0.8, size * 0.12),
      { colour: ink },
    );
  }
  if (asked.hoist) {
    // A beam out from under the gable's peak, its pulley, the rope down to a bale slung on it.
    const beamFrom: Point = [peak[0], peak[1] + peakHigh * 0.55];
    const beamTo: Point = [beamFrom[0] - side * wide * 0.4, beamFrom[1]];
    strokes(context, [[beamFrom, beamTo]], Math.max(1.2, wide * 0.035), { colour: ink });
    const load = tall * between(random, 0.3, 0.6);
    strokes(context, [[beamTo, [beamTo[0], beamTo[1] + load]]], Math.max(0.5, wide * 0.008), { colour: ink });
    const bale: Point[] = [
      [beamTo[0] - wide * 0.08, beamTo[1] + load],
      [beamTo[0] + wide * 0.08, beamTo[1] + load],
      [beamTo[0] + wide * 0.07, beamTo[1] + load + wide * 0.13],
      [beamTo[0] - wide * 0.07, beamTo[1] + load + wide * 0.13],
    ];
    knockOut(context, bale);
    wash(context, bale, [150, 120, 80], random, { alpha: 0.85, layers: 1, grains: 0, edge: 0.4 });
    lay(context, bale, random, {
      angle: 0.8,
      spacing: Math.max(1.5, wide * 0.015),
      colour: ink,
      alpha: 0.6,
      cross: [2.3],
    });
    strokes(
      context,
      [
        [...bale, bale[0] as Point],
        [bale[0] as Point, bale[2] as Point],
      ],
      Math.max(0.6, wide * 0.012),
      { colour: ink },
    );
  }
  if (asked.sign) {
    // A bracket out from the corner and a board swinging from it, a mark painted on.
    const corner = onFace(front, side > 0 ? 0 : 1, 0.55);
    const out = -side * wide * 0.35;
    strokes(
      context,
      [
        [corner, [corner[0] + out, corner[1]]],
        [
          [corner[0], corner[1] + wide * 0.12],
          [corner[0] + out * 0.6, corner[1]],
        ],
      ],
      Math.max(0.8, wide * 0.018),
      { colour: ink },
    );
    const board: Point[] = [
      [corner[0] + out * 0.35, corner[1] + wide * 0.05],
      [corner[0] + out * 0.95, corner[1] + wide * 0.05],
      [corner[0] + out * 0.95, corner[1] + wide * 0.25],
      [corner[0] + out * 0.35, corner[1] + wide * 0.25],
    ];
    knockOut(context, board);
    wash(context, board, [130, 100, 66], random, { alpha: 0.85, layers: 1, grains: 0, edge: 0.4 });
    const mark: Point = [corner[0] + out * 0.65, corner[1] + wide * 0.15];
    strokes(
      context,
      [
        [
          [mark[0] - wide * 0.06, mark[1]],
          [mark[0] + wide * 0.06, mark[1]],
        ],
        [
          [mark[0], mark[1] - wide * 0.06],
          [mark[0], mark[1] + wide * 0.06],
        ],
      ],
      Math.max(0.6, wide * 0.015),
      { colour: ink },
    );
    strokes(context, [[...board, board[0] as Point]], Math.max(0.6, wide * 0.014), { colour: ink });
  }
  contour(context, outline, Math.max(1, wide * 0.025), light, random, { colour: ink });
  return { outline, windows: found, ridge: [peak, ridgeEnd] };
}

/** A round tower from its foot's middle, `wide` across and `tall`: coursed round its curve, the side from the light in
 *  hatching that follows the round, slit windows, and a roof (a cone, or battlements). Answers its top's middle. */
export function tower(
  context: Ink2D,
  foot: Point,
  wide: number,
  tall: number,
  light: Point,
  random: Random,
  asked: {
    roof?: 'cone' | 'battlement' | 'none';
    wall?: Colour;
    ink?: Colour;
    windows?: 'dark' | 'lit' | 'burning';
    slits?: number;
  } = {},
): Point {
  const { roof = 'cone', wall = [170, 146, 110], ink = INK, windows = 'dark' } = asked;
  const half = wide / 2;
  const squash = 0.18;
  const top: Point = [foot[0], foot[1] - tall];
  const body: Point[] = [
    ...ellipseArc(foot, half, half * squash, 0, Math.PI),
    ...ellipseArc(top, half, half * squash, Math.PI, 0),
  ];
  knockOut(context, body);
  wash(context, body, wall, random, { alpha: 0.97, layers: 1, grains: 3, edge: 0.4 });
  const away = light[0] < foot[0] ? 1 : -1;
  const shade = (x: number) => Math.max(0, Math.min(1, 0.5 + (away * (x - foot[0])) / wide) ** 1.5);
  // Courses round the curve, and the joints between blocks on each.
  const rounds: Point[][] = [];
  const joints: Point[][] = [];
  const course = Math.max(2.5, wide * 0.06);
  for (let y = foot[1]; y > top[1]; y -= course) {
    rounds.push(ellipseArc([foot[0], y], half, half * squash, 0, Math.PI, 18));
    const stagger = Math.round((foot[1] - y) / course) % 2 ? 0.5 : 0;
    for (let block = stagger; block < 7; block++) {
      const angle = Math.PI - (block / 7) * Math.PI;
      const x = foot[0] + Math.cos(angle) * half;
      const sink = Math.sin(angle) * half * squash;
      joints.push([
        [x, y + sink],
        [x, y + sink - course],
      ]);
    }
  }
  within(context, body, () => {
    strokes(context, rounds, Math.max(0.5, course * 0.09), { colour: ink, alpha: 0.55 });
    strokes(context, joints, Math.max(0.5, course * 0.08), { colour: ink, alpha: 0.45 });
  });
  // String courses round it, each a heavy band with the light along its top.
  const bands: Point[][] = [];
  // Only on the wall: a tower shorter than a band's spacing has none, never one floating over its top.
  for (let band = 1; band < Math.round(tall / (wide * 0.9)) && band * wide * 0.9 < tall - wide * 0.1; band++)
    bands.push(ellipseArc([foot[0], foot[1] - band * wide * 0.9], half * 1.04, half * squash * 1.04, 0, Math.PI, 18));
  strokes(context, bands, Math.max(1, wide * 0.035), { colour: ink, alpha: 0.9 });
  // The round's shadow: vertical hatching closing up toward the dark side, crossed where it is darkest.
  const verticals: Point[][] = [];
  for (let x = foot[0] - half; x <= foot[0] + half; x += Math.max(1.4, wide * 0.012)) {
    const angle = Math.acos(Math.max(-1, Math.min(1, (x - foot[0]) / half)));
    const sink = Math.sin(angle) * half * squash;
    verticals.push([
      [x, foot[1] + sink],
      [x, top[1] + sink],
    ]);
  }
  follow(context, verticals, random, {
    width: Math.max(0.5, wide * 0.006),
    colour: ink,
    alpha: 0.7,
    density: (x) => shade(x),
  });
  follow(context, rounds, random, {
    width: Math.max(0.5, wide * 0.006),
    colour: ink,
    alpha: 0.6,
    density: (x) => shade(x) * shade(x),
  });
  const slits = asked.slits ?? Math.max(1, Math.round(tall / wide));
  for (let slit = 0; slit < slits; slit++) {
    const y = top[1] + tall * (0.15 + (slit % 3) * 0.27) + between(random, -0.03, 0.03) * tall;
    const x =
      foot[0] +
      (slits > 3
        ? ((Math.floor(slit / 3) + (slit % 3) * 0.33) / Math.ceil(slits / 3) - 0.45) * 1.2
        : between(random, -0.3, 0.2)) *
        half;
    const lit = windows !== 'dark' && random() < 0.75;
    context.save();
    context.fillStyle = css(lit ? (windows === 'burning' ? FIRE : LIT_WINDOW) : ink, 0.95);
    context.fillRect(x - wide * 0.018, y, wide * 0.036, wide * 0.12);
    context.restore();
    if (windows === 'burning' && lit) flames(context, [x, y], wide * 0.12, wide * 0.4, random);
  }
  if (roof === 'cone') {
    const cone: Point[] = [
      [foot[0] - half * 1.12, top[1] + half * 0.05],
      [foot[0] + between(random, -0.05, 0.05) * wide, top[1] - wide * 1.1],
      [foot[0] + half * 1.12, top[1] + half * 0.05],
    ];
    knockOut(context, cone);
    wash(context, cone, [80, 62, 48], random, { alpha: 0.9, layers: 2, grains: 2, edge: 0.4 });
    const apex = cone[1] as Point;
    const slats: Point[][] = [];
    for (let share = 0.05; share < 1; share += 0.07)
      slats.push([
        apex,
        [
          cone[0][0] + (cone[2][0] - cone[0][0]) * share,
          top[1] + half * 0.05 + Math.sin(share * Math.PI) * half * squash,
        ],
      ]);
    follow(context, slats, random, { width: Math.max(0.5, wide * 0.008), colour: ink, density: (x) => 0.4 + shade(x) });
    contour(context, cone, Math.max(0.8, wide * 0.02), light, random, { colour: ink });
  } else if (roof === 'battlement') {
    const merlons: Point[][] = [];
    for (let merlon = 0; merlon < 5; merlon++) {
      const x = foot[0] - half + (merlon + 0.15) * (wide / 5);
      merlons.push([
        [x, top[1]],
        [x, top[1] - wide * 0.14],
        [x + wide * 0.12, top[1] - wide * 0.14],
        [x + wide * 0.12, top[1]],
      ]);
    }
    for (const merlon of merlons) {
      knockOut(context, merlon);
      wash(context, merlon, wall, random, { alpha: 0.85, layers: 1, grains: 0, edge: 0.3 });
    }
    strokes(context, merlons, Math.max(0.8, wide * 0.018), { colour: ink });
  }
  contour(context, body, Math.max(1, wide * 0.022), light, random, { colour: ink });
  return top;
}

/** The stone paving of a street or quay over `shape`, setts in rows receding, darker in their joints. */
export function setts(
  context: Ink2D,
  shape: readonly Point[],
  row: number,
  random: Random,
  colour: Colour = PARCHMENT,
) {
  wash(context, shape, darker(colour, 0.35), random, { alpha: 0.7, layers: 2, grains: 4, edge: 0.3 });
  courses(context, shape, row, random, { colour: INK, alpha: 0.55, long: 1.3 });
}
