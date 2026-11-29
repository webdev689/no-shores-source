// People as the plates draw them: never a peg, but a body with a head on its neck, shoulders, arms with hands at
// their ends, a coat or a skirt hanging in folds, legs and feet; turned to the eye, away, or to either side; the side
// from the light in hatching that runs down the cloth. Small on a quay, they are a few strokes that still read as
// people; near, a face is there, its eyes in shadow.
import { between, type Colour, darker, INK, type Ink2D, type Point, type Random, wash } from '../inkKit.ts';
import { contour, ellipseArc, follow, lay, rim, rowsBetween, strokes } from '../inkForm.ts';
import { smoothed } from '../shapes.ts';
import { knockOut } from './scenery.ts';

export type Facing = 'front' | 'back' | 'left' | 'right';

export interface PersonAsked {
  /** The point between its feet, and its height, pixels. */
  readonly foot: Point;
  readonly tall: number;
  readonly facing: Facing;
  /** What it wears: a long coat to the shins, a short jacket, a skirt, a cloak with its hood up. */
  readonly dress?: 'coat' | 'jacket' | 'skirt' | 'cloak';
  /** What its arms do: hang, one raised to haul or point, both carrying a load before it. */
  readonly arms?: 'hang' | 'raise' | 'carry';
  readonly cloth?: Colour;
  readonly ink?: Colour;
  readonly light: Point;
  /** How far it leans, radians, and whether it wears a hat. */
  readonly lean?: number;
  readonly hat?: boolean;
  /** Its skin: a face and hands in the light, or dark against one. */
  readonly skin?: Colour;
  /** The light's rim along the edges turned to it, when it stands against the light; a glint in its eyes; an arm not
   *  drawn (0 its left, 1 its right), where something else has taken its place. */
  readonly rim?: Colour;
  readonly eyes?: Colour;
  readonly without?: 0 | 1;
}

export interface DrawnPerson {
  readonly head: Point;
  readonly headSize: number;
  readonly shoulders: [Point, Point];
  readonly hands: [Point, Point];
  readonly hips: Point;
  readonly body: Point[];
}

/** A tapered limb from `from` to `to` through `bend`, `thick` at its root: answers its outline. */
export function limb(from: Point, bend: Point, to: Point, thick: number): Point[] {
  const spine = smoothed([from, bend, to], 2, true);
  const left: Point[] = [];
  const right: Point[] = [];
  for (const [index, point] of spine.entries()) {
    const next = spine[Math.min(spine.length - 1, index + 1)] as Point;
    const before = spine[Math.max(0, index - 1)] as Point;
    const [stepX, stepY] = [next[0] - before[0], next[1] - before[1]];
    const length = Math.hypot(stepX, stepY) || 1;
    const half = (thick / 2) * (1 - (index / spine.length) * 0.4);
    left.push([point[0] - (stepY / length) * half, point[1] + (stepX / length) * half]);
    right.push([point[0] + (stepY / length) * half, point[1] - (stepX / length) * half]);
  }
  return [...left, ...right.reverse()];
}

/** Draws a person; answers where its head, shoulders, hands and hips are, and its body's outline. */
export function person(context: Ink2D, asked: PersonAsked, random: Random): DrawnPerson {
  const {
    foot,
    tall,
    facing,
    dress = 'coat',
    arms = 'hang',
    cloth = [92, 78, 62],
    ink = INK,
    light,
    skin = [184, 156, 126],
  } = asked;
  const lean = asked.lean ?? between(random, -0.04, 0.04);
  const side = facing === 'left' ? -1 : facing === 'right' ? 1 : 0;
  const broad = side === 0 ? 1 : 0.72;
  const up = (share: number, across = 0): Point => [
    foot[0] + across * tall + Math.sin(lean) * tall * share,
    foot[1] - tall * share,
  ];
  const headSize = tall * 0.068;
  const head = up(0.9, side * 0.012);
  const neck = up(0.82);
  const shoulderHalf = tall * 0.13 * broad;
  const shoulders: [Point, Point] = [
    [neck[0] - shoulderHalf, neck[1] + tall * 0.035],
    [neck[0] + shoulderHalf, neck[1] + tall * 0.035],
  ];
  const hips = up(0.5);
  const hemDrop = dress === 'jacket' ? 0.4 : dress === 'cloak' ? 0.1 : 0.2;
  const hemHalf =
    tall * (dress === 'jacket' ? 0.125 : dress === 'cloak' ? 0.18 : dress === 'skirt' ? 0.17 : 0.145) * broad;
  const hem = up(hemDrop);
  // The legs under the hem, the feet turned the way it faces.
  const legs: Point[][] = [];
  for (const way of [-1, 1]) {
    const hip: Point = [hips[0] + way * tall * 0.05 * broad, hips[1]];
    const ankle: Point = [foot[0] + way * tall * 0.045 * broad, foot[1] - tall * 0.03];
    const knee: Point = [(hip[0] + ankle[0]) / 2 + side * tall * 0.01, (hip[1] + ankle[1]) / 2];
    legs.push(limb(hip, knee, ankle, tall * 0.075));
    const toe: Point = [ankle[0] + (side === 0 ? way * tall * 0.02 : side * tall * 0.07), foot[1]];
    legs.push([
      [ankle[0] - tall * 0.03, ankle[1]],
      [ankle[0] + tall * 0.03, ankle[1]],
      [toe[0] + tall * 0.02, foot[1]],
      [ankle[0] - tall * 0.035, foot[1]],
    ]);
  }
  for (const leg of legs) {
    knockOut(context, leg);
    wash(context, leg, darker(cloth, 0.4), random, { alpha: 1, layers: 1, grains: 0, edge: 0.3 });
  }
  // The body: shoulders to the hem, the cloth widening as it falls.
  const body: Point[] = smoothed(
    [
      [shoulders[0][0] - tall * 0.01, shoulders[0][1] + tall * 0.01],
      [shoulders[0][0] + tall * 0.03, shoulders[0][1] - tall * 0.02],
      [neck[0], neck[1] - (dress === 'cloak' ? tall * 0.1 : 0)],
      [shoulders[1][0] - tall * 0.03, shoulders[1][1] - tall * 0.02],
      [shoulders[1][0] + tall * 0.01, shoulders[1][1] + tall * 0.01],
      [hips[0] + tall * 0.125 * broad, hips[1]],
      [hem[0] + hemHalf, hem[1]],
      [hem[0] + hemHalf * 0.3, hem[1] + tall * 0.012],
      [hem[0] - hemHalf * 0.3, hem[1] - tall * 0.005],
      [hem[0] - hemHalf, hem[1]],
      [hips[0] - tall * 0.125 * broad, hips[1]],
    ],
    1,
  );
  knockOut(context, body);
  wash(context, body, cloth, random, { alpha: 0.97, layers: 1, grains: 2, edge: 0.5 });
  const away = light[0] < foot[0] ? 1 : -1;
  const shade = (x: number) => Math.max(0, Math.min(1, 0.45 + (away * (x - foot[0])) / (tall * 0.25)));
  // The body's round: a wash deepening from the lit side across to the far one, and toward the hem.
  wash(context, body, darker(cloth, 0.65), random, {
    alpha: 0.85,
    layers: 1,
    grains: 0,
    edge: 0,
    fade: [
      [foot[0] + away * hemHalf * 1.1, foot[1]],
      [foot[0] - away * hemHalf * 0.4, foot[1]],
    ],
  });
  if (tall > 60 && dress !== 'cloak' && facing !== 'back') {
    // The collar turned back from the neck, the coat's front edge, its buttons.
    const collar: Point[] = [
      [neck[0] - tall * 0.05, neck[1] + tall * 0.02],
      [neck[0], neck[1] + tall * 0.12],
      [neck[0] + tall * 0.05, neck[1] + tall * 0.02],
    ];
    strokes(
      context,
      [
        collar,
        [
          [neck[0], neck[1] + tall * 0.12],
          [hem[0] + side * hemHalf * 0.2, hem[1]],
        ],
      ],
      Math.max(0.6, tall * 0.007),
      {
        colour: ink,
        alpha: 0.9,
      },
    );
    const buttons: Point[][] = [];
    for (let button = 0; button < 4; button++) {
      const y = neck[1] + tall * (0.16 + button * 0.07);
      buttons.push([
        [neck[0] + tall * 0.015, y],
        [neck[0] + tall * 0.018, y + tall * 0.004],
      ]);
    }
    strokes(context, buttons, Math.max(1, tall * 0.012), { colour: ink, alpha: 0.95 });
  }
  // Folds down the cloth from the shoulders to the hem, closing up on the side from the light.
  const folds = rowsBetween(
    [shoulders[0], neck, shoulders[1]],
    [[hem[0] - hemHalf, hem[1]], hem, [hem[0] + hemHalf, hem[1]]],
    9,
  ).slice(1);
  const downs: Point[][] = [];
  for (let fold = 0; fold <= 10; fold++) {
    const share = fold / 10;
    downs.push(
      Array.from({ length: 10 }, (_none, step): Point => {
        const down = step / 9;
        const half = shoulderHalf + (hemHalf - shoulderHalf) * down;
        const top = neck[1] + tall * 0.03;
        return [neck[0] + (share - 0.5) * 2 * half * 0.95, top + (hem[1] - top) * down];
      }),
    );
  }
  follow(context, downs, random, {
    width: Math.max(0.5, tall * 0.006),
    colour: ink,
    alpha: 0.85,
    density: (x) => 0.25 + shade(x) * 0.75,
  });
  lay(context, body, random, {
    angle: 1.25,
    spacing: Math.max(1.3, tall * 0.008),
    colour: ink,
    alpha: 0.6,
    density: (x, y) => shade(x) * (0.5 + ((y - neck[1]) / (hem[1] - neck[1])) * 0.5),
    cross: [2.4],
  });
  // The deep folds: long S-curves of shadow hanging from the shoulders and the belt to the hem.
  if (tall > 60) {
    const deep: Point[][] = [];
    for (let fold = 0; fold < 4; fold++) {
      const start = between(random, -0.7, 0.7);
      deep.push(
        Array.from({ length: 8 }, (_none, step): Point => {
          const down = step / 7;
          const half = shoulderHalf + (hemHalf - shoulderHalf) * (0.4 + down * 0.6);
          return [neck[0] + (start + Math.sin(down * 3 + fold) * 0.08) * half, hips[1] + (hem[1] - hips[1]) * down];
        }),
      );
    }
    strokes(context, deep, Math.max(0.8, tall * 0.012), { colour: ink, alpha: 0.7 });
  }
  if (tall > 60)
    follow(context, folds, random, {
      width: Math.max(0.4, tall * 0.004),
      colour: ink,
      alpha: 0.4,
      density: (x) => shade(x) * 0.6,
    });
  if (dress !== 'cloak')
    strokes(context, [[up(0.52, -0.09 * broad), up(0.5, 0.09 * broad)]], Math.max(0.8, tall * 0.014), {
      colour: ink,
      alpha: 0.85,
    });
  // The arms and hands.
  const hands: [Point, Point] = [shoulders[0], shoulders[1]];
  for (const [index, shoulder] of shoulders.entries()) {
    const way = index ? 1 : -1;
    const raised = arms === 'raise' && index === (side >= 0 ? 1 : 0);
    const hand: Point = raised
      ? [shoulder[0] + way * tall * 0.08, shoulder[1] - tall * 0.22]
      : arms === 'carry'
        ? [hips[0] + way * tall * 0.05 + side * tall * 0.09, hips[1] - tall * 0.04]
        : [shoulder[0] + way * tall * 0.03 + side * tall * 0.02, hips[1] + tall * 0.02];
    const elbow: Point = raised
      ? [shoulder[0] + way * tall * 0.1, shoulder[1] - tall * 0.06]
      : [shoulder[0] + way * tall * 0.035 + side * tall * 0.03, (shoulder[1] + hand[1]) / 2 + tall * 0.02];
    hands[index] = hand;
    if (asked.without === index) continue;
    // An arm on the far side of a body turned away is hidden by it.
    if (side !== 0 && way !== side && !raised) continue;
    const arm = limb(shoulder, elbow, hand, tall * 0.068);
    knockOut(context, arm);
    wash(context, arm, darker(cloth, way === away ? 0.25 : 0), random, {
      alpha: 0.92,
      layers: 1,
      grains: 0,
      edge: 0.4,
    });
    if (tall > 40)
      follow(context, rowsBetween([shoulder, elbow], [elbow, hand], 3), random, {
        width: Math.max(0.4, tall * 0.004),
        colour: ink,
        alpha: 0.5,
      });
    contour(context, arm, Math.max(0.6, tall * 0.008), light, random, { colour: ink });
    if (asked.rim) rim(context, arm, Math.max(0.5, tall * 0.0035), light, asked.rim, 0.6);
    // The hand: a palm and, near enough to see, its fingers and thumb.
    const palm = ellipseArc(hand, tall * 0.022, tall * 0.03, 0, Math.PI * 2, 12);
    knockOut(context, palm);
    wash(context, palm, skin, random, { alpha: 0.9, layers: 1, grains: 0, edge: 0.3 });
    if (tall > 80) {
      const fingers: Point[][] = [];
      for (let finger = -1.5; finger <= 1.5; finger++)
        fingers.push([
          [hand[0] + finger * tall * 0.008, hand[1] + tall * 0.015],
          [hand[0] + finger * tall * 0.01, hand[1] + tall * 0.042],
        ]);
      fingers.push([
        [hand[0] - way * tall * 0.015, hand[1]],
        [hand[0] - way * tall * 0.03, hand[1] + tall * 0.02],
      ]);
      strokes(context, fingers, Math.max(0.6, tall * 0.009), {
        colour: darker(skin, 0.15),
        alpha: 0.9,
        mode: 'source-over',
      });
      strokes(context, fingers, Math.max(0.3, tall * 0.002), { colour: ink, alpha: 0.7 });
    }
    contour(context, palm, Math.max(0.5, tall * 0.005), light, random, { colour: ink });
  }
  contour(context, body, Math.max(0.7, tall * 0.011), light, random, { colour: ink });
  for (const leg of legs) contour(context, leg, Math.max(0.5, tall * 0.008), light, random, { colour: ink });
  if (asked.rim) rim(context, body, Math.max(0.6, tall * 0.004), light, asked.rim, 0.6);
  // The head: a skull on its neck, the face to the eye or turned, its hair or hood or hat.
  const neckShape: Point[] = [
    [neck[0] - tall * 0.022, neck[1] + tall * 0.03],
    [head[0] - tall * 0.02, head[1] + headSize * 0.6],
    [head[0] + tall * 0.02, head[1] + headSize * 0.6],
    [neck[0] + tall * 0.022, neck[1] + tall * 0.03],
  ];
  knockOut(context, neckShape);
  wash(context, neckShape, darker(skin, 0.4), random, { alpha: 0.9, layers: 1, grains: 0, edge: 0 });
  // The skull an egg, broad at the brow and narrowing to the jaw and chin.
  const skull = ellipseArc(head, headSize * 0.82, headSize, 0, Math.PI * 2, 26).map(([x, y]): Point => {
    const below = Math.max(0, (y - head[1]) / headSize);
    return [head[0] + (x - head[0]) * (1 - below * 0.28), y + below * headSize * 0.12];
  });
  knockOut(context, skull);
  wash(context, skull, skin, random, { alpha: 0.9, layers: 1, grains: 0, edge: 0.4 });
  // The face's far side in shadow: a wash across from the lit cheek, hatching over the darkest of it.
  wash(context, skull, darker(skin, 0.6), random, {
    alpha: 0.9,
    layers: 1,
    grains: 0,
    edge: 0,
    fade: [
      [head[0] + away * headSize, head[1]],
      [head[0] - away * headSize * 0.2, head[1]],
    ],
  });
  lay(context, skull, random, {
    angle: 1.2,
    spacing: Math.max(1.2, headSize * 0.12),
    colour: ink,
    alpha: 0.6,
    density: (x) => Math.max(0, Math.min(1, 0.4 + (away * (x - head[0])) / headSize)),
  });
  if (dress === 'cloak') {
    const hood = smoothed(
      [
        [head[0] - headSize * 1.25, head[1] + headSize * 1.5],
        [head[0] - headSize * 1.15, head[1] - headSize * 0.6],
        [head[0], head[1] - headSize * 1.45],
        [head[0] + headSize * 1.15, head[1] - headSize * 0.6],
        [head[0] + headSize * 1.25, head[1] + headSize * 1.5],
        [head[0] + headSize * 0.75, head[1] + headSize * 0.9],
        [head[0] + headSize * 0.7, head[1] - headSize * 0.4],
        [head[0] - headSize * 0.7, head[1] - headSize * 0.4],
        [head[0] - headSize * 0.75, head[1] + headSize * 0.9],
      ],
      1,
    );
    wash(context, hood, darker(cloth, 0.2), random, { alpha: 0.95, layers: 1, grains: 0, edge: 0.4 });
    contour(context, hood, Math.max(0.6, tall * 0.009), light, random, { colour: ink });
  } else {
    // Hair over the crown and down the back of the head.
    const back = facing === 'back' ? 1 : 0;
    const hair: Point[] = back
      ? ellipseArc(head, headSize * 0.86, headSize * 1.04, 0, Math.PI * 2, 18)
      : [
          ...ellipseArc(head, headSize * 0.86, headSize * 1.04, Math.PI * 1.02, Math.PI * 1.98, 12),
          [head[0] + headSize * 0.85 - side * headSize * 0.6, head[1] + headSize * (0.1 + back * 0.6)],
          [head[0] - side * headSize * 0.3, head[1] - headSize * (0.35 - back * 0.9)],
          [head[0] - headSize * 0.85 - side * headSize * 0.6, head[1] + headSize * (0.1 + back * 0.6)],
        ];
    wash(context, hair, [44, 34, 26], random, { alpha: 0.9, layers: 1, grains: 0, edge: 0.3 });
    if (asked.hat) {
      const brim: Point[] = ellipseArc(
        [head[0], head[1] - headSize * 0.55],
        headSize * 1.5,
        headSize * 0.3,
        0,
        Math.PI * 2,
        18,
      );
      const crown: Point[] = [
        [head[0] - headSize * 0.8, head[1] - headSize * 0.6],
        [head[0] - headSize * 0.7, head[1] - headSize * 1.5],
        [head[0] + headSize * 0.7, head[1] - headSize * 1.5],
        [head[0] + headSize * 0.8, head[1] - headSize * 0.6],
      ];
      for (const part of [brim, crown]) {
        knockOut(context, part);
        wash(context, part, darker(cloth, 0.45), random, { alpha: 0.95, layers: 1, grains: 0, edge: 0.3 });
      }
      strokes(context, [[...brim, brim[0] as Point], crown], Math.max(0.5, tall * 0.006), { colour: ink });
    }
  }
  if (facing !== 'back' && tall > 50) {
    // The face: brows, the eyes in their hollows, the nose's shadow, the mouth.
    const eyeY = head[1] + headSize * 0.05;
    const eyes: Point[] =
      side === 0
        ? [
            [head[0] - headSize * 0.34, eyeY],
            [head[0] + headSize * 0.34, eyeY],
          ]
        : [[head[0] + side * headSize * 0.45, eyeY]];
    for (const eye of eyes) {
      const hollow = ellipseArc(eye, headSize * 0.2, headSize * 0.12, 0, Math.PI * 2, 10);
      wash(context, hollow, [40, 28, 22], random, { alpha: 0.9, layers: 1, grains: 0, edge: 0.2 });
      if (asked.eyes)
        strokes(
          context,
          [
            [
              [eye[0] - headSize * 0.03, eye[1]],
              [eye[0] + headSize * 0.03, eye[1]],
            ],
          ],
          headSize * 0.08,
          {
            colour: asked.eyes,
            alpha: 0.95,
            mode: 'source-over',
          },
        );
    }
    const nose: Point = [head[0] + side * headSize * 0.8, head[1] + headSize * 0.35];
    strokes(
      context,
      [
        [
          [head[0] + side * headSize * 0.62, eyeY],
          nose,
          [nose[0] - side * headSize * 0.25 - (side === 0 ? headSize * 0.12 : 0), nose[1] + headSize * 0.05],
        ],
        [
          [head[0] - headSize * 0.22 + side * headSize * 0.4, head[1] + headSize * 0.62],
          [head[0] + headSize * 0.22 + side * headSize * 0.5, head[1] + headSize * 0.6],
        ],
      ],
      Math.max(0.5, headSize * 0.07),
      { colour: ink, alpha: 0.85 },
    );
  }
  if (facing === 'front' && tall > 150) {
    // Backlit, the whole face lies in its own shadow: hatched over, crossed down its far side.
    if (asked.rim)
      lay(context, skull, random, {
        angle: 0.9,
        spacing: Math.max(1.2, headSize * 0.09),
        colour: ink,
        alpha: 0.55,
        density: (x) => Math.min(1, 0.55 + (away * (x - head[0])) / headSize),
        cross: [2.3],
      });
    // Near enough to read: brows over the sockets, the nose's bridge and its nostrils, the mouth a little open, the
    // shadow under each cheekbone, the hair in strands.
    const marks: Point[][] = [];
    for (const way of [-1, 1]) {
      const eye: Point = [head[0] + way * headSize * 0.34, head[1] + headSize * 0.05];
      marks.push(
        ellipseArc(
          [eye[0], eye[1] - headSize * 0.16],
          headSize * 0.24,
          headSize * 0.08,
          Math.PI * 1.1,
          Math.PI * 1.9,
          6,
        ),
      );
      marks.push(
        ellipseArc(
          [eye[0] + way * headSize * 0.05, eye[1] + headSize * 0.42],
          headSize * 0.2,
          headSize * 0.1,
          Math.PI * (way > 0 ? 0.1 : 0.5),
          Math.PI * (way > 0 ? 0.5 : 0.9),
          5,
        ),
      );
    }
    marks.push([
      [head[0] + headSize * 0.04, head[1] + headSize * 0.02],
      [head[0] + headSize * 0.08, head[1] + headSize * 0.36],
    ]);
    strokes(context, marks, Math.max(0.6, headSize * 0.06), { colour: ink, alpha: 0.8 });
    const nostrils: Point[][] = [-1, 1].map((way): Point[] => [
      [head[0] + way * headSize * 0.08, head[1] + headSize * 0.42],
      [head[0] + way * headSize * 0.12, head[1] + headSize * 0.44],
    ]);
    strokes(context, nostrils, Math.max(0.8, headSize * 0.07), { colour: [20, 14, 12], alpha: 0.95 });
    const mouth = ellipseArc(
      [head[0], head[1] + headSize * 0.66],
      headSize * 0.17,
      headSize * 0.04,
      0,
      Math.PI * 2,
      10,
    );
    wash(context, mouth, [18, 12, 10], random, { alpha: 0.95, layers: 1, grains: 0, edge: 0 });
    const strands: Point[][] = [];
    for (let strand = 0; strand < 14; strand++) {
      const start = Math.PI * (1.05 + (strand / 13) * 0.9);
      const from: Point = [head[0] + Math.cos(start) * headSize * 0.8, head[1] + Math.sin(start) * headSize];
      const out = Math.cos(start) > 0 ? 1 : -1;
      strands.push([from, [from[0] + out * headSize * 0.12, from[1] + headSize * between(random, 0.3, 0.7)]]);
    }
    strokes(context, strands, Math.max(0.6, headSize * 0.05), { colour: [28, 22, 18], alpha: 0.9 });
  }
  contour(context, skull, Math.max(0.6, tall * 0.009), light, random, { colour: ink });
  if (asked.rim) rim(context, skull, Math.max(0.5, tall * 0.0035), light, asked.rim, 0.6);
  return { head, headSize, shoulders, hands, hips, body };
}

/** A small figure on a quay, far enough off to be a few marks: a head, a body in its coat, legs, perhaps a load on its
 *  shoulder. */
export function walker(context: Ink2D, foot: Point, tall: number, random: Random, ink: Colour = INK): void {
  const lean = between(random, -0.12, 0.12);
  const head: Point = [foot[0] + lean * tall * 0.8, foot[1] - tall * 0.9];
  const marks: Point[][] = [
    [
      [foot[0] - tall * 0.07, foot[1]],
      [foot[0] + lean * tall * 0.3, foot[1] - tall * 0.42],
    ],
    [
      [foot[0] + tall * 0.08, foot[1]],
      [foot[0] + lean * tall * 0.3, foot[1] - tall * 0.42],
    ],
  ];
  strokes(context, marks, Math.max(0.6, tall * 0.07), { colour: ink, alpha: 0.9 });
  const coat: Point[] = [
    [head[0] - tall * 0.09, head[1] + tall * 0.12],
    [head[0] + tall * 0.09, head[1] + tall * 0.12],
    [foot[0] + lean * tall * 0.25 + tall * 0.11, foot[1] - tall * 0.3],
    [foot[0] + lean * tall * 0.25 - tall * 0.11, foot[1] - tall * 0.3],
  ];
  wash(context, coat, ink, random, { alpha: 0.9, layers: 1, grains: 0, edge: 0 });
  wash(context, ellipseArc(head, tall * 0.065, tall * 0.08, 0, Math.PI * 2, 10), ink, random, {
    alpha: 0.95,
    layers: 1,
    grains: 0,
    edge: 0,
  });
  if (random() < 0.35) {
    const sack: Point[] = ellipseArc(
      [head[0] + tall * 0.1, head[1] + tall * 0.06],
      tall * 0.12,
      tall * 0.08,
      0,
      Math.PI * 2,
      10,
    );
    wash(context, sack, [120, 100, 74], random, { alpha: 0.95, layers: 1, grains: 0, edge: 0.5 });
  }
}
