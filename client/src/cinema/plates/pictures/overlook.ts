// Overlook from the water at night, the end of the reel and its warmest picture: the headland rising out of a dark sea
// on its cliffs, the town's lit windows climbing its slopes in terraces, and over it all on a stepped base of great
// courses the round citadel with the fire in its crown, some three hundred metres over the sea. The fire's light is
// laid across the water toward the eye in a road of gold; one ship comes in along it, black against it, to port.
// Near the eye, wet rocks and the swell breaking on them.
import { between, darker, dryBrush, INK, type Ink2D, type Point, randomOf, scrape, spatter, wash } from '../inkKit.ts';
import { contour, courses, ellipseArc, follow, lay, lightPool, solid, strokes } from '../inkForm.ts';
import { paper } from '../inkPaper.ts';
import { ridge, smoothed } from '../shapes.ts';
import type { PlateLayers } from './layers.ts';
import { cloudBank, inkedEdges, knockOut, lightOver, nightOver } from './scenery.ts';
import { drawShip } from './ships.ts';
import { flames } from './fire.ts';
import { terraces } from './headlandTown.ts';
import { tower } from './town.ts';

const GOLD: [number, number, number] = [240, 190, 110];

export function drawOverlook(layers: PlateLayers, width: number, height: number, seed: number): void {
  let context: Ink2D = layers.far;
  const random = randomOf(seed);
  const unit = Math.min(width, height);
  const sea = height * 0.74;
  const fire: Point = [width * 0.62, height * 0.19];
  paper(context, width, height, random, { age: 0.6 });
  // The night sky, slate going to ink at the top, clouds lit from beneath near the fire.
  wash(
    context,
    [
      [-9, -9],
      [width + 9, -9],
      [width + 9, sea + 9],
      [-9, sea + 9],
    ],
    [46, 50, 60],
    random,
    { alpha: 0.95, layers: 1, grains: 2, edge: 0 },
  );
  wash(
    context,
    [
      [-9, -9],
      [width + 9, -9],
      [width + 9, sea],
      [-9, sea],
    ],
    INK,
    random,
    {
      alpha: 0.6,
      layers: 1,
      grains: 0,
      edge: 0,
      fade: [
        [0, 0],
        [0, sea * 0.8],
      ],
    },
  );
  lightPool(context, fire, unit * 0.9, GOLD, 0.45);
  // Banks of night cloud, lit from beneath where the fire reaches them, long thin streaks of mist between.
  for (let bank = 0; bank < 9; bank++) {
    const y = between(random, 0.08, 0.42) * height;
    const long = width * between(random, 0.16, 0.32);
    const x = between(random, -0.1, 1.05 - long / width) * width;
    cloudBank(context, [x, y], long, height * between(random, 0.03, 0.07), [30, 30, 36], fire, GOLD, random);
  }
  // The fire's glow on the cloud over it, warm where the banks hang nearest the crown.
  lightPool(context, [fire[0], fire[1] - height * 0.02], unit * 0.55, [226, 146, 76], 0.32, 0.55);
  for (let streak = 0; streak < 10; streak++) {
    const y = between(random, 0.1, 0.5) * height;
    const x = between(random, -0.1, 0.9) * width;
    const line: Point[] = Array.from({ length: 7 }, (_none, step): Point => [
      Math.min(width * 1.1, x + step * width * 0.04),
      y + Math.sin(step + streak) * height * 0.003,
    ]);
    dryBrush(context, line, height * 0.008, random, { colour: [24, 24, 30], alpha: 0.6, dryness: 0.7 });
  }
  const stars: Point[][] = [];
  for (let star = 0; star < 70; star++) {
    const [x, y] = [random() * width, random() * height * 0.4];
    if (Math.hypot(x - fire[0], y - fire[1]) < unit * 0.4) continue;
    stars.push([
      [x, y],
      [x + 0.5, y + 0.5],
    ]);
  }
  strokes(context, stars, unit * 0.002, { colour: [220, 220, 210], alpha: 0.7, mode: 'screen' });
  // The far coast either side, low and black.
  const coast = ridge([-9, sea - height * 0.03], [width * 0.4, sea - height * 0.01], 18, height * 0.015, seed);
  wash(context, [...coast, [width * 0.4, sea], [-9, sea]], [18, 18, 22], random, {
    alpha: 1,
    layers: 1,
    grains: 0,
    edge: 0,
  });
  // The sea: black, swells catching starlight, and the road of gold laid from under the fire toward the eye.
  wash(
    context,
    [
      [-9, sea],
      [width + 9, sea],
      [width + 9, height + 9],
      [-9, height + 9],
    ],
    [16, 18, 24],
    random,
    { alpha: 1, layers: 1, grains: 2, edge: 0 },
  );
  const swells: Point[][] = [];
  const gold: Point[][] = [];
  for (let swell = 0; swell < 420; swell++) {
    const depth = Math.pow(random(), 1.2);
    const y = sea + depth * (height - sea);
    const spread = width * (0.025 + depth * 0.2);
    const onRoad = random() < 0.65;
    const x = onRoad ? fire[0] + between(random, -1, 1) * spread : random() * width;
    const long = unit * between(random, 0.008, 0.05) * (0.3 + depth);
    (onRoad ? gold : swells).push([
      [x, y],
      [x + long * 0.5, y - unit * 0.0015],
      [x + long, y],
    ]);
  }
  strokes(context, swells, unit * 0.0022, { colour: [70, 76, 90], alpha: 0.6, mode: 'screen' });
  strokes(context, gold, unit * 0.003, { colour: GOLD, alpha: 0.85, mode: 'screen' });
  context = layers.middle;
  // The headland: cliffs out of the sea, hatched down their faces, its slope stepping up to the citadel's base.
  const headland: Point[] = smoothed(
    [
      [width * 0.28, sea + height * 0.01],
      [width * 0.31, sea - height * 0.1],
      [width * 0.34, sea - height * 0.11],
      [width * 0.4, height * 0.51],
      [width * 0.47, height * 0.46],
      [width * 0.77, height * 0.46],
      [width * 0.85, height * 0.52],
      [width * 0.9, sea - height * 0.13],
      [width * 0.94, sea - height * 0.12],
      [width * 0.97, sea - height * 0.03],
      [width + 9, sea - height * 0.03],
      [width + 9, sea + height * 0.01],
    ],
    2,
    true,
  );
  const land: Point[] = [...headland, [width * 0.3, sea + height * 0.01]];
  solid(context, land, [30, 28, 30]);
  wash(context, land, [60, 56, 56], random, { alpha: 0.4, layers: 1, grains: 4, edge: 0 });
  // The cliff faces: hatching down them, crossed where they are deepest, a lit edge on the side toward the fire.
  const drops: Point[][] = [];
  for (let x = width * 0.3; x < width; x += unit * 0.006) {
    const rim = headland.find((point) => point[0] >= x);
    if (!rim) continue;
    drops.push([
      [x, rim[1] + height * 0.02],
      [x + between(random, -1, 1) * unit * 0.01, sea],
    ]);
  }
  follow(context, drops, random, { width: unit * 0.002, alpha: 0.8, density: () => 0.6 });
  // The cliffs' ledges, lit along their tops where the fire reaches them.
  for (let ledge = 0; ledge < 14; ledge++) {
    const x = width * between(random, 0.3, 0.95);
    const y = sea - height * between(random, 0.01, 0.1);
    scrape(
      context,
      [
        [x, y],
        [x + unit * between(random, 0.02, 0.06), y + unit * 0.004],
      ],
      unit * 0.002,
      random,
      darker(GOLD, 0.45),
    );
  }
  // The stepped base's middle, under the fire.
  const middle = fire[0];
  terraces(context, [width * 0.34, width * 0.9, sea - height * 0.1, height * 0.47], middle, fire, unit, random);
  // The stepped base: three great courses, each narrower, each its masonry drawn, the face from the light dark.
  for (const [step, wide, top, tall] of [
    [0, 0.34, 0.49, 0.04],
    [1, 0.27, 0.45, 0.04],
    [2, 0.2, 0.41, 0.04],
  ] as const) {
    const block: Point[] = [
      [middle - (width * wide) / 2, height * (top + tall)],
      [middle - (width * wide) / 2, height * top],
      [middle + (width * wide) / 2, height * top],
      [middle + (width * wide) / 2, height * (top + tall)],
    ];
    // The course's top, seen a little from below as a thin lit band.
    const ledge: Point[] = [
      [middle - (width * wide) / 2, height * top],
      [middle - (width * wide) / 2 + width * 0.01, height * (top - 0.008)],
      [middle + (width * wide) / 2 - width * 0.01, height * (top - 0.008)],
      [middle + (width * wide) / 2, height * top],
    ];
    knockOut(context, ledge);
    wash(context, ledge, [120, 100, 74], random, { alpha: 1, layers: 1, grains: 0, edge: 0.3 });
    knockOut(context, block);
    wash(context, block, [74, 66, 58], random, { alpha: 1, layers: 1, grains: 3, edge: 0.3 });
    courses(context, block, height * 0.012, random, { long: 2.4, alpha: 0.75 });
    lay(context, block, random, {
      angle: 1.2,
      spacing: unit * 0.003,
      alpha: 0.6,
      density: (x) => Math.min(1, Math.abs(x - middle) / (width * wide * 0.5)) * 0.9,
      cross: [2.4],
    });
    // The top of each course catching the fire.
    scrape(
      context,
      [
        [middle - (width * wide) / 2, height * top],
        [middle + (width * wide) / 2, height * top],
      ],
      unit * 0.003,
      random,
      GOLD,
    );
    // Its gate and a stair on the lowest.
    if (step === 0) {
      const gate: Point[] = [
        ...ellipseArc([middle, height * (top + 0.02)], width * 0.018, height * 0.02, Math.PI, Math.PI * 2, 10),
        [middle + width * 0.018, height * (top + tall)],
        [middle - width * 0.018, height * (top + tall)],
      ];
      wash(context, gate, [20, 16, 14], random, { alpha: 1, layers: 1, grains: 0, edge: 0 });
      lightPool(context, [middle, height * (top + 0.035)], unit * 0.04, GOLD, 0.4);
    }
    contour(context, block, unit * 0.003, fire, random);
  }
  // The citadel: a round tower, massive, galleried, its windows lit, the fire in its crown.
  const crown = tower(context, [middle, height * 0.41], width * 0.13, height * 0.19, fire, random, {
    roof: 'battlement',
    wall: [82, 72, 62],
    windows: 'lit',
    slits: 7,
  });
  // The citadel's dress: buttresses up its round, a gallery of arches near its crown on a row of corbels, the light
  // of the fire running down its lit edges.
  const [towerWide, towerFoot] = [width * 0.13, height * 0.41];
  const buttresses: Point[][] = [];
  for (const share of [-0.78, -0.32, 0.32, 0.78]) {
    const x = middle + share * towerWide * 0.5;
    const sink = Math.sqrt(1 - share * share) * towerWide * 0.5 * 0.18;
    buttresses.push([
      [x, towerFoot + sink],
      [x, crown[1] + height * 0.04 + sink],
    ]);
  }
  strokes(context, buttresses, towerWide * 0.05, { colour: [40, 34, 30], alpha: 0.85 });
  strokes(
    context,
    buttresses.map((line) => line.map(([x, y]): Point => [x - towerWide * 0.022, y])),
    towerWide * 0.008,
    { colour: GOLD, alpha: 0.55, mode: 'screen' },
  );
  const gallery = crown[1] + height * 0.025;
  const corbels: Point[][] = [];
  const arches: Point[][] = [];
  for (let bay = 0; bay < 11; bay++) {
    const angle = Math.PI - ((bay + 0.5) / 11) * Math.PI;
    const x = middle + Math.cos(angle) * towerWide * 0.5;
    const sink = Math.sin(angle) * towerWide * 0.5 * 0.18;
    corbels.push([
      [x, gallery + sink + height * 0.012],
      [x, gallery + sink + height * 0.022],
    ]);
    arches.push(
      ellipseArc([x, gallery + sink - height * 0.004], towerWide * 0.018, height * 0.012, Math.PI, Math.PI * 2, 6),
    );
  }
  strokes(
    context,
    // Short of the round's very edges, so the pen never flicks out past the wall there.
    [
      ellipseArc(
        [middle, gallery + height * 0.012],
        towerWide * 0.51,
        towerWide * 0.1,
        Math.PI * 0.04,
        Math.PI * 0.96,
        24,
      ),
    ],
    height * 0.006,
    { colour: [36, 30, 26], alpha: 0.95 },
  );
  strokes(context, corbels, towerWide * 0.02, { colour: [30, 26, 22], alpha: 0.95, cap: 'butt' });
  strokes(context, arches, towerWide * 0.012, { colour: [250, 200, 120], alpha: 0.85, mode: 'screen' });
  const lantern: Point[] = [
    ...ellipseArc([middle, crown[1]], width * 0.042, height * 0.008, 0, Math.PI),
    ...ellipseArc([middle, crown[1] - height * 0.04], width * 0.042, height * 0.008, Math.PI, 0),
  ];
  knockOut(context, lantern);
  wash(context, lantern, [60, 44, 30], random, { alpha: 1, layers: 1, grains: 0, edge: 0 });
  // The fire chamber's pillars, the flames between them.
  const pillars: Point[][] = [];
  for (let pillar = -3; pillar <= 3; pillar++)
    pillars.push([
      [middle + pillar * width * 0.012, crown[1]],
      [middle + pillar * width * 0.012, crown[1] - height * 0.045],
    ]);
  // The chamber full of the fire's light between the pillars, then the fire itself burning up out of it, over the
  // pillars and their cap, seen whole against the cloud.
  lightPool(context, [fire[0], crown[1] - height * 0.03], unit * 0.05, [255, 244, 214], 0.9);
  wash(context, lantern, [250, 200, 120], random, { alpha: 0.7, layers: 1, grains: 0, edge: 0 });
  strokes(context, pillars, width * 0.004, { colour: [24, 20, 18], alpha: 1, mode: 'source-over' });
  // The pillars' cap: a flat slab of stone round the chamber's top, filled, so no pen stroke curls at its ends; its
  // underside lit by the fire.
  const capAt = crown[1] - height * 0.047;
  const cap: Point[] = [
    ...ellipseArc([middle, capAt + height * 0.004], width * 0.046, height * 0.008, 0, Math.PI, 12),
    ...ellipseArc([middle, capAt - height * 0.003], width * 0.046, height * 0.008, Math.PI, Math.PI * 2, 12),
  ];
  solid(context, cap, [24, 20, 18]);
  strokes(
    context,
    [ellipseArc([middle, capAt + height * 0.004], width * 0.044, height * 0.008, Math.PI * 0.15, Math.PI * 0.85, 10)],
    width * 0.0015,
    { colour: GOLD, alpha: 0.6, mode: 'screen' },
  );
  flames(context, [middle, crown[1] - height * 0.042], width * 0.08, height * 0.07, random);
  // The ship coming in along the road of gold, black against it, her lantern lit.
  context = layers.near;
  drawShip(
    context,
    {
      at: [width * 0.5, height * 0.83],
      length: unit * 0.25,
      facing: 1,
      masts: 3,
      sails: 'dark',
      ink: [14, 12, 12],
      hull: [14, 12, 12],
      light: fire,
      lantern: 'lit',
      rise: 1.15,
      unit,
    },
    random,
  );
  const glints: Point[][] = [];
  for (let line = 0; line < 30; line++) {
    const y = height * 0.835 + line * unit * 0.004;
    const x = width * 0.5 + between(random, -1, 1) * unit * 0.12;
    glints.push([
      [x, y],
      [x + unit * between(random, 0.01, 0.04), y],
    ]);
  }
  strokes(context, glints, unit * 0.003, { colour: [14, 12, 12], alpha: 0.85 });
  // Rocks near the eye at the left: boulders heaped, each its own planes, wet, the fire caught on their tops.
  const boulders: [number, number, number][] = [
    [0.02, 0.86, 0.2],
    [0.13, 0.95, 0.16],
    [0.24, 1.0, 0.12],
    [-0.04, 1.0, 0.22],
  ];
  for (const [x, y, size] of boulders) {
    const spot: Point = [width * x, height * y];
    const rim: Point[] = Array.from({ length: 7 }, (_none, corner): Point => {
      const angle = Math.PI + (corner / 6) * Math.PI;
      return [
        spot[0] + Math.cos(angle) * unit * size * between(random, 0.8, 1.15),
        spot[1] + Math.sin(angle) * unit * size * between(random, 0.5, 0.8),
      ];
    });
    const rock: Point[] = [
      ...rim,
      [spot[0] + unit * size, spot[1] + unit * 0.15],
      [spot[0] - unit * size, spot[1] + unit * 0.15],
    ];
    solid(context, rock, [20, 18, 20]);
    // Its planes: the top toward the fire lit, the rest hatched down into the dark.
    lay(context, rock, random, {
      angle: 1.0,
      spacing: unit * 0.004,
      colour: [80, 72, 70],
      alpha: 0.45,
      density: (_px, pointY) => Math.max(0, 1 - (pointY - (spot[1] - unit * size * 0.6)) / (unit * size)),
    });
    strokes(context, [rim.slice(2, 6)], unit * 0.004, { colour: darker(GOLD, 0.35), alpha: 0.7, mode: 'screen' });
    contour(context, rock, unit * 0.004, fire, random);
  }
  // The swell breaking along the rocks' foot: spray in fine dots.
  context.save();
  context.globalCompositeOperation = 'screen';
  context.fillStyle = 'rgba(190,190,186,0.5)';
  context.beginPath();
  for (let fleck = 0; fleck < 260; fleck++) {
    const along = random();
    const x = width * (0.04 + along * 0.3);
    const y = height * (0.8 + along * 0.18) + between(random, -1, 1) * unit * 0.03;
    const size = unit * between(random, 0.0008, 0.003);
    context.moveTo(x + size, y);
    context.arc(x, y, size, 0, Math.PI * 2);
  }
  context.fill();
  context.restore();
  nightOver(layers, width, height, [fire[0], height * 0.45], width * 0.8, 0.7);
  lightOver(layers, fire, unit * 0.5, GOLD, 0.5);
  inkedEdges(context, width, height, random, 0.9);
  spatter(context, width, height, random, 7, INK);
}
