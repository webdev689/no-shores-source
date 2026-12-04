import { builtFile } from '../../../server/builtForTests.ts';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { startCombatRules } from '../rules/combatRules.ts';
import { DRAWN_MATERIALS, STRIDE } from './eventPropsPack.ts';
import {
  PYLON,
  PYLON_MODULE,
  RISE_S,
  SPACING_M,
  curtainLight,
  pylonModule,
  pylonsRound,
  ringGround,
  ringMarks,
  ringPylons,
} from './bossRingLook.ts';
import { BossRingView } from './bossRingView.ts';

const RELEASE = '../../../target/wasm32-unknown-unknown/release/';
const combat = startCombatRules(
  new WebAssembly.Module(await readFile(builtFile(new URL(`${RELEASE}room_wasm.wasm`, import.meta.url)))),
);
const RING = [100, 200, 28] as const;
const flat = () => 3;
const EYE = [100, 260, 5] as const;

test('the pylon is packed as the props take a module: basalt stone and an orb of ghost-light glowing whole', () => {
  const { vertices, indices, size } = pylonModule();
  const view = new DataView(vertices);
  const count = vertices.byteLength / STRIDE;
  assert.ok(count > 0 && indices.length % 3 === 0 && indices.every((index) => index < count));
  const materials = new Set<string>();
  for (let vertex = 0; vertex < count; vertex++) {
    const material = DRAWN_MATERIALS[view.getUint8(vertex * STRIDE + 16)] ?? 'none';
    materials.add(material);
    const glow = view.getInt8(vertex * STRIDE + 15);
    assert.equal(glow, material === 'ghostlight' ? 127 : 0, `${material} glows ${glow}`);
  }
  assert.deepEqual([...materials].sort(), ['basalt', 'ghostlight']);
  assert.deepEqual(size, [PYLON.plinth[0] * 2, PYLON.plinth[0] * 2, PYLON.horns.tip[1]]);
});

test('the pylon’s stone faces look away from its upright, and its orb’s from the orb’s middle', () => {
  const { vertices, indices } = pylonModule();
  const view = new DataView(vertices);
  const corner = (index: number) => [0, 1, 2].map((axis) => view.getFloat32(index * STRIDE + axis * 4, true));
  const orb = (index: number) => DRAWN_MATERIALS[view.getUint8(index * STRIDE + 16)] === 'ghostlight';
  // The horns stand over the collar's rim: each curls in, so its inner side looks at the upright.
  const hornsFrom = PYLON.collar.to + PYLON.collar.rim;
  let checked = 0;
  for (let face = 0; face < indices.length; face += 3) {
    const corners = [indices[face], indices[face + 1], indices[face + 2]].map((index) => index ?? 0);
    const [one, two, three] = corners.map(corner);
    if (!one || !two || !three) continue;
    const edge = [0, 1, 2].map((axis) => (two[axis] ?? 0) - (one[axis] ?? 0));
    const other = [0, 1, 2].map((axis) => (three[axis] ?? 0) - (one[axis] ?? 0));
    const normal = [
      (edge[1] ?? 0) * (other[2] ?? 0) - (edge[2] ?? 0) * (other[1] ?? 0),
      (edge[2] ?? 0) * (other[0] ?? 0) - (edge[0] ?? 0) * (other[2] ?? 0),
      (edge[0] ?? 0) * (other[1] ?? 0) - (edge[1] ?? 0) * (other[0] ?? 0),
    ];
    const middle = [0, 1, 2].map((axis) => ((one[axis] ?? 0) + (two[axis] ?? 0) + (three[axis] ?? 0)) / 3);
    const fromOrb = orb(corners[0] ?? 0);
    if (!fromOrb && (middle[2] ?? 0) >= hornsFrom - 1e-6) continue;
    const away = fromOrb
      ? [middle[0] ?? 0, middle[1] ?? 0, (middle[2] ?? 0) - PYLON.orb.at]
      : [middle[0] ?? 0, middle[1] ?? 0, 0];
    const facing = normal.reduce((sum, each, axis) => sum + each * (away[axis] ?? 0), 0);
    // A flat cap's normal is upright: across, it has no say.
    if (!fromOrb && Math.hypot(normal[0] ?? 0, normal[1] ?? 0) < 1e-6) continue;
    assert.ok(facing >= -1e-9, `a face at ${middle.map((each) => each.toFixed(2)).join(', ')} looks in`);
    checked++;
  }
  assert.ok(checked > 100, `${checked} faces checked`);
});

test('a ring of 28 m stands 15 pylons round it, their plinths clear of its line, turned to face out, risen as it is', () => {
  const pylons = ringPylons(RING, 0.5, ringGround(RING, flat));
  assert.equal(pylons.length, pylonsRound(28));
  assert.equal(pylons.length, Math.round((2 * Math.PI * 28) / SPACING_M));
  for (const pylon of pylons) {
    const [east, south] = [pylon.at[0] - 100, pylon.at[1] - 200];
    const out = Math.hypot(east, south);
    // A body held inside stops 0.35 m short of the line: the plinth's inner face stands on the line or past it.
    assert.ok(out - PYLON.plinth[0] >= 28 - 1e-9 && out < 29, `${out} m out`);
    const facing = (Math.atan2(east, -south) + 2 * Math.PI) % (2 * Math.PI);
    assert.ok(Math.abs(facing - pylon.turn) < 1e-9, `turned ${pylon.turn}, facing out ${facing}`);
    assert.equal(pylon.at[2], 3, 'on the ground under it');
    assert.deepEqual([pylon.module, pylon.rise, pylon.glow], [PYLON_MODULE, 0.5, 1]);
  }
});

test('the curtain is drawn on the ring’s own line, gone at its foot and top, never faint between, never past its strongest', () => {
  const marks: number[] = [];
  ringMarks(marks, RING, 1, 12.5, EYE, ringGround(RING, flat));
  assert.ok(marks.length > 0 && marks.length % 7 === 0);
  const columns = Math.round((2 * Math.PI * 28) / 2);
  for (let corner = 0; corner < columns * 5 * 6; corner++) {
    const [x = 0, y = 0, z = 0, , , , alpha = 0] = marks.slice(corner * 7, corner * 7 + 7);
    assert.ok(Math.abs(Math.hypot(x - 100, y - 200) - 28) < 1e-9, 'on the line the room walls');
    assert.ok(z >= 3 && z <= 3 + PYLON.curtain + 1e-9 && alpha >= 0 && alpha <= 0.6 + 1e-9);
  }
  assert.equal(curtainLight(4, 0, 1), 0, 'none at its foot');
  assert.ok(Math.abs(curtainLight(4, 1, 1)) < 1e-12, 'none at its top');
  for (let along = 0; along < 176; along += 0.5)
    for (const seconds of [0, 3.7, 11])
      assert.ok(curtainLight(along, 0.5, seconds) >= 0.3, `seen as a wall face on, ${along} m round at ${seconds} s`);
  const none: number[] = [];
  ringMarks(none, RING, 0, 12.5, EYE, ringGround(RING, flat));
  assert.equal(none.length, 0, 'nothing while it is down');
});

test('the ring rises over RISE_S as the room raises it, and sinks where it stood once it falls', () => {
  const view = new BossRingView();
  const marks: number[] = [];
  assert.deepEqual(view.frame(null, 10, marks, EYE, flat), []);
  view.frame(RING, 10, marks, EYE, flat);
  const halfway = view.frame(RING, 10 + RISE_S / 2, marks, EYE, flat);
  assert.ok(Math.abs((halfway[0]?.rise ?? 0) - 0.5) < 1e-9, 'half up halfway');
  const up = view.frame(RING, 10 + RISE_S * 2, marks, EYE, flat);
  assert.equal(up[0]?.rise, 1);
  const sinking = view.frame(null, 10 + RISE_S * 2.5, marks, EYE, flat);
  assert.ok(Math.abs((sinking[0]?.rise ?? 0) - 0.5) < 1e-9 && sinking[0]?.at[0] === up[0]?.at[0], 'where it stood');
  assert.deepEqual(view.frame(null, 10 + RISE_S * 4, marks, EYE, flat), [], 'gone once sunk');
});

/** A node's window of land at 0 m, as the land's worker cuts one. */
function land(): string {
  const grid = (value: number) => ({
    width: 4,
    height: 4,
    left_m: -2000,
    top_m: -2000,
    cell_m: 1000,
    first_column: 0,
    first_row: 0,
    data: Array<number>(16).fill(value),
  });
  const ground = { land: grid(0), lake_level: Array<number>(16).fill(-5000), rivers: [], roads: [], towns: [] };
  return JSON.stringify({ ...ground, coast: grid(5000), across: grid(-50), pads: [], seed: 7 });
}

test('the page’s rules take a ring on a node’s land, and none on open ground', () => {
  assert.equal(combat.setGround(land()), true);
  assert.equal(combat.setRing(RING), true, 'a node’s land takes one');
  assert.equal(combat.setRing(null), true, 'and lets it fall');
  assert.equal(combat.setGround(null), true);
  assert.equal(combat.setRing(RING), false, 'open ground takes no ring');
});
