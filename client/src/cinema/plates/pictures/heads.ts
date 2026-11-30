// A person's head as the plates draw it (figures.ts draws the rest): a skull on its neck, the face to the eye or
// turned, its hair or hood or hat; near, its brows, sockets, nose and mouth, and against the light the face in shadow.
import { between, darker, INK, type Ink2D, type Point, type Random, wash } from '../inkKit.ts';
import { contour, ellipseArc, lay, rim, strokes } from '../inkForm.ts';
import { smoothed } from '../shapes.ts';
import type { PersonAsked } from './figures.ts';
import { knockOut } from './scenery.ts';

/** Where the head stands on a body `tall`: its middle, the neck under it, its size, which way the body is turned
 *  (-1 left, 0 to the eye or away, 1 right) and which side lies away from the light. */
export interface HeadAt {
  readonly head: Point;
  readonly neck: Point;
  readonly headSize: number;
  readonly tall: number;
  readonly side: number;
  readonly away: number;
}

/** Draws the head of the person `asked` where `placed` says. */
export function drawHead(context: Ink2D, placed: HeadAt, asked: PersonAsked, random: Random): void {
  const { head, neck, headSize, tall, side, away } = placed;
  const { facing, dress = 'coat', cloth = [92, 78, 62], ink = INK, light, skin = [184, 156, 126] } = asked;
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
  // Against the light, the face lies in its own shadow.
  wash(context, skull, asked.rim ? darker(skin, 0.45) : skin, random, { alpha: 0.9, layers: 1, grains: 0, edge: 0.4 });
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
    // Near and seen from behind, the ears stand out from the skull's sides, the one away from the light in shadow.
    if (back && tall > 150)
      for (const way of [-1, 1]) {
        const middle: Point = [head[0] + way * headSize * 0.8, head[1] + headSize * 0.15];
        const ear = ellipseArc(middle, headSize * 0.2, headSize * 0.32, 0, Math.PI * 2, 12);
        knockOut(context, ear);
        wash(context, ear, darker(skin, way === away ? 0.5 : 0), random, {
          alpha: 0.95,
          layers: 1,
          grains: 0,
          edge: 0,
        });
        const fold = ellipseArc(
          middle,
          headSize * 0.1,
          headSize * 0.2,
          Math.PI * (way > 0 ? -0.5 : 0.5),
          Math.PI * (way > 0 ? 0.5 : 1.5),
          6,
        );
        strokes(context, [fold], Math.max(0.5, headSize * 0.05), { colour: ink, alpha: 0.75 });
        contour(context, ear, Math.max(0.6, tall * 0.006), light, random, { colour: ink });
        if (asked.rim) rim(context, ear, Math.max(0.6, tall * 0.004), light, asked.rim, 0.75);
      }
    wash(context, hair, [44, 34, 26], random, { alpha: 0.9, layers: 1, grains: 0, edge: 0.3 });
    if (back && tall > 150) {
      // The hair in strands from under the crown down to the nape, ragged at its ends, lit along the side to the light.
      const strands: Point[][] = [];
      for (let strand = 0; strand < 22; strand++) {
        const across = -0.78 + (strand / 21) * 1.56;
        const x = head[0] + across * headSize;
        const top = head[1] - headSize * 0.5;
        const low = head[1] + headSize * (0.95 - Math.abs(across) * 0.4 + between(random, -0.08, 0.12));
        strands.push(
          smoothed(
            [
              [x, top],
              [x + across * headSize * 0.1, (top + low) / 2],
              [x + across * headSize * 0.05 + between(random, -0.06, 0.06) * headSize, low],
            ],
            2,
            true,
          ),
        );
      }
      strokes(context, strands, Math.max(0.6, headSize * 0.045), { colour: [12, 9, 7], alpha: 0.85 });
      if (asked.rim)
        strokes(
          context,
          strands.filter((_strand, index) => (away > 0 ? index < 5 : index > 16)),
          Math.max(0.5, headSize * 0.025),
          { colour: asked.rim, alpha: 0.55, mode: 'screen' },
        );
    }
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
  if (facing === 'back' && dress !== 'cloak' && tall > 150) {
    // Near and from behind, the coat's collar turned up round the nape: a band of the cloth standing from the
    // shoulders, its top folded over, creased where it bends round, its side to the light catching it.
    const collar: Point[] = smoothed(
      [
        [neck[0] - tall * 0.075, neck[1] + tall * 0.04],
        [neck[0] - tall * 0.05, neck[1] - tall * 0.008],
        [neck[0], neck[1] - tall * 0.024],
        [neck[0] + tall * 0.05, neck[1] - tall * 0.008],
        [neck[0] + tall * 0.075, neck[1] + tall * 0.04],
        [neck[0], neck[1] + tall * 0.05],
      ],
      1,
    );
    knockOut(context, collar);
    wash(context, collar, darker(cloth, 0.1), random, { alpha: 0.97, layers: 1, grains: 1, edge: 0.3 });
    const turned: Point[] = smoothed(
      [
        [neck[0] - tall * 0.068, neck[1] + tall * 0.022],
        [neck[0], neck[1] - tall * 0.002],
        [neck[0] + tall * 0.068, neck[1] + tall * 0.022],
      ],
      2,
      true,
    );
    const creases: Point[][] = [-0.035, 0.012, 0.045].map((across): Point[] => [
      [neck[0] + across * tall, neck[1] - tall * 0.004],
      [neck[0] + across * tall * 1.15, neck[1] + tall * 0.03],
    ]);
    strokes(context, [turned], Math.max(0.6, tall * 0.006), { colour: ink, alpha: 0.85 });
    strokes(context, creases, Math.max(0.5, tall * 0.004), { colour: ink, alpha: 0.6 });
    lay(context, collar, random, {
      angle: 1.2,
      spacing: Math.max(1.2, tall * 0.006),
      colour: ink,
      alpha: 0.5,
      density: (x) => Math.max(0, Math.min(1, 0.3 + (away * (x - neck[0])) / (tall * 0.08))),
    });
    contour(context, collar, Math.max(0.6, tall * 0.008), light, random, { colour: ink });
    if (asked.rim) rim(context, collar, Math.max(0.5, tall * 0.004), light, asked.rim, 0.7);
  }
}
