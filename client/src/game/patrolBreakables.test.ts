import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { type NodeLayout } from '../layout/layouts.ts';
import { planOfLayouts } from '../layout/layoutPlan.ts';
import { breakablesOf, SMASHING } from '../layout/smashing.ts';
import { type ForgedModel, meshBuilder } from '../models/model.ts';
import { builders } from '../../../server/landForTests.ts';
import { startLand } from '../rules/landRules.ts';
import { type Controls, startMovementRules } from '../rules/movementRules.ts';
import { BREAKABLE, BreaksSeen, CRUMBLE_S } from './dungeonBreakables.ts';
import { windowRect } from './nodes.ts';
import { hearing } from './footRoom.ts';
import { breakingProps, heardFrame, layBreakables } from './patrolBreakables.ts';
import { heardBreaks } from './patrolBreaksHeard.ts';
import type { Cards } from '../player/cards.ts';

const built = (name: string) =>
  readFile(new URL(`../../../target/wasm32-unknown-unknown/release/${name}.wasm`, import.meta.url)).catch(() => {
    throw new Error(`${name}.wasm is not built: run \`npm run wasm\` first`);
  });
const content = (path: string) => readFile(new URL(`../../../content/world/${path}`, import.meta.url), 'utf8');

/** Continent 1 laid out by the land's own door, as the land's worker lays it for the page: its patrol zone, and the
 *  course the page stands its predictions on there. */
const [land, movement] = await Promise.all([
  built('land_wasm').then(startLand),
  built('movement_wasm').then(startMovementRules),
]);
const texts = await builders();
land.open(
  await content('layout.json'),
  'continent-1',
  await content('land/continent-1.json'),
  true,
  texts.townText,
  texts.buildersText,
);
const downs = (JSON.parse(land.layouts()) as NodeLayout[]).find((layout) => layout.id === 'saltgrass-downs');
assert.ok(downs, 'the Saltgrass Downs is laid out');
const rect = windowRect(downs.ring);
const boxes = land.boxes(...rect);
const breakables = breakablesOf(downs);

const keyOf = (box: readonly number[]) => box.join(',');

test("a patrol's layout names its breakables in the course the page stands on, and its city leaves its breaking props out", () => {
  assert.ok(breakables.filter((each) => each.kind === BREAKABLE.wood).length >= 40, 'light props');
  assert.ok(breakables.filter((each) => each.kind !== BREAKABLE.wood).length >= 10, 'pots, urns and barrels');
  const course = new Set(boxes.map((box) => keyOf([box.minX, box.minY, box.maxX, box.maxY, box.top, box.bottom])));
  for (const each of breakables) {
    assert.ok(
      each.boxes.every((box) => course.has(keyOf(box))),
      'each of its boxes is one of the course, to the bit',
    );
    if (each.prop !== undefined) assert.ok(downs.props[each.prop], 'a prop of the layout');
  }
  const whole = planOfLayouts([downs])?.pieces?.length ?? 0;
  const apart = planOfLayouts([downs], true)?.pieces?.length ?? 0;
  assert.equal(whole - apart, breakingProps(downs).size, 'the city draws every prop but those that break');
});

test("a patrol's barrel stands drawn in its box, walls the page's walk, and smashed lies low at its foot and lets it by", () => {
  const number = breakables.findIndex((each) => each.kind === BREAKABLE.barrel);
  const barrel = breakables[number];
  assert.ok(barrel, 'a barrel stands');
  const [minX, minY, maxX, maxY, bottom, top] = barrel.at;
  // Drawn about a point beside it, as the page draws about the eye: 32-bit positions hold only a quarter metre this far
  // out from [0, 0].
  const origin = [Math.floor(minX), Math.floor(minY)] as const;
  const laid = breakables.map((each) => [each.kind, each.at] as const);
  const seen = new BreaksSeen();
  const bits = Array.from({ length: Math.ceil(breakables.length / 8) }, () => 0);
  const drawn = (clock: number, standing: boolean) => {
    const mesh = meshBuilder();
    const shown = seen.frame(laid, bits, clock).shown.filter((each) => each.index === number);
    layBreakables(mesh, downs, shown, { models: [], clay: [312, 1], wood: [364, 1] }, origin, standing);
    return mesh.model().positions;
  };
  const standing = drawn(0, true);
  assert.ok(standing.length > 0, 'drawn standing');
  for (let vertex = 0; vertex < standing.length; vertex += 3) {
    const [x = 0, y = 0, z = 0] = [
      standing[vertex] + origin[0],
      standing[vertex + 1] + origin[1],
      standing[vertex + 2],
    ];
    assert.ok(x > minX - 0.05 && x < maxX + 0.05 && y > minY - 0.05 && y < maxY + 0.05, 'within its box');
    assert.ok(z >= bottom - 0.01 && z <= top + 0.01);
  }
  bits[number >> 3] = (bits[number >> 3] ?? 0) | (1 << (number & 7));
  assert.equal(drawn(1, true).length, 0, 'smashed, it stands no more');
  const lying = drawn(1 + CRUMBLE_S + 0.1, false);
  assert.ok(lying.length > 0, 'its staves drawn where it fell');
  for (let vertex = 0; vertex < lying.length; vertex += 3) {
    const [x = 0, y = 0, z = 0] = [lying[vertex] + origin[0], lying[vertex + 1] + origin[1], lying[vertex + 2]];
    const across = Math.hypot(Math.max(minX - x, 0, x - maxX), Math.max(minY - y, 0, y - maxY));
    assert.ok(
      across < 1.5 && z < bottom + 0.2,
      `low at its foot: ${across.toFixed(2)} m out, ${(z - bottom).toFixed(2)} up`,
    );
  }
  // The page's own walk, on the course the land lays, toward its middle from 2 m off its open side.
  const middle = [(minX + maxX) / 2, (minY + maxY) / 2] as const;
  movement.setCourse(boxes);
  movement.setGround(land.window(...rect));
  movement.setBreakables?.(breakables.map((each) => each.boxes));
  // How near its middle a body walking at it from 2 m off one side comes.
  const nearest = (yaw: number, from: readonly [number, number]) => {
    const controls: Controls = { forward: 1, sideways: 0, yaw, run: false, jump: false, crouch: false, mounted: false };
    let body = movement.standing(from[0], from[1]);
    let near = Infinity;
    for (let tick = 0; tick < 60; tick++) {
      body = movement.step(body, controls);
      near = Math.min(near, Math.hypot(body.x - middle[0], body.y - middle[1]));
    }
    return near;
  };
  const sides = [
    [Math.PI, [middle[0], middle[1] - 2]],
    [0, [middle[0], middle[1] + 2]],
    [Math.PI / 2, [middle[0] - 2, middle[1]]],
    [-Math.PI / 2, [middle[0] + 2, middle[1]]],
  ] as const;
  const walked = sides.map(([yaw, from]) => {
    movement.setBroken?.([]);
    const standingNear = nearest(yaw, from);
    movement.setBroken?.(bits);
    return [standingNear, nearest(yaw, from)] as const;
  });
  // From its open side: walled while it stands, walked over once the bits say it is smashed.
  assert.ok(
    walked.some(([standingNear, smashedNear]) => standingNear > 0.4 && smashedNear < 0.2),
    `walled, then walked over, from a side: ${JSON.stringify(walked)}`,
  );
  movement.setBreakables?.([]);
});

test("the page's props that smash are the room's", () => {
  const written = JSON.parse(
    readFileSync(new URL('../../../target/protocol/room-numbers.json', import.meta.url), 'utf8'),
  ) as { smashing: number[] };
  assert.deepEqual(
    [...SMASHING].sort((one, other) => one - other),
    written.smashing,
  );
});

test("a patrol joined again stands its breakables until its room's first word, which is heard whole, never as breaking", () => {
  const number = breakables.findIndex((each) => each.kind === BREAKABLE.barrel);
  const laid = breakables.map((each) => [each.kind, each.at] as const);
  const bits = (broken: boolean) =>
    Array.from({ length: Math.ceil(breakables.length / 8) }, (_unused, byte) =>
      broken && byte === number >> 3 ? 1 << (number & 7) : 0,
    );
  const place = { id: downs.id, kind: 'patrol' };
  const seen = new BreaksSeen();
  hearing({} as Cards, undefined, place);
  heardBreaks(place, bits(false));
  assert.equal(heardFrame(seen, laid, downs.id, 0).shown[number]?.fallen, null, 'standing as heard');
  // Away, another player smashes it; the player joins its room again.
  hearing({} as Cards, undefined, place);
  const before = heardFrame(seen, laid, downs.id, 1);
  assert.equal(before.shown[number]?.fallen, null, 'standing until the room is heard');
  heardBreaks(place, bits(true));
  const first = heardFrame(seen, laid, downs.id, 2);
  assert.equal(first.shown[number]?.fallen, 1, 'lying smashed at once');
  assert.deepEqual(first.broke, [], 'never heard breaking');
});

test("a patrol's smashed pieces lie on its ground where they land, never under it", () => {
  const ground = (x: number, y: number) => land.sample([[x, y]]).heights[0] ?? 0;
  const laid = breakables.map((each) =>
    each.prop === undefined ? ([each.kind, each.at] as const) : ([each.kind, each.at, each.prop] as const),
  );
  const bits = Array.from({ length: Math.ceil(breakables.length / 8) }, () => 0xff);
  const seen = new BreaksSeen();
  seen.frame(
    laid,
    bits.map(() => 0),
    0,
  );
  const lying = seen.frame(laid, bits, 1).shown.map((each) => ({ ...each, fallen: 1 }));
  for (const kind of [BREAKABLE.wood, BREAKABLE.clay, BREAKABLE.barrel]) {
    const shown = lying.filter((each) => each.kind === kind).slice(0, 4);
    const mesh = meshBuilder();
    // Each prop's first part's picture, as its forged model's would be.
    const models = downs.props.map(() => ({ parts: [{ archive: 364, record: 1 }] }) as unknown as ForgedModel);
    layBreakables(mesh, downs, shown, { models, clay: [312, 1], wood: [364, 1] }, [0, 0], false, ground);
    const positions = mesh.model().positions;
    assert.ok(positions.length > 0, `kind ${kind}: its pieces drawn`);
    let under = 0;
    for (let vertex = 0; vertex < positions.length; vertex += 3) {
      const [x = 0, y = 0, z = 0] = [positions[vertex], positions[vertex + 1], positions[vertex + 2]];
      under = Math.max(under, ground(x, y) - z);
    }
    assert.ok(under < 0.03, `kind ${kind}: a piece lies ${under.toFixed(3)} m under the ground`);
  }
});
