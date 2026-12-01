import assert from 'node:assert/strict';
import { test } from 'node:test';
import props from '../../../../content/forged/props.json' with { type: 'json' };
import unique from '../../../../content/decor/unique.json' with { type: 'json' };
import type { PropTable } from '../../models/tables.ts';
import { codedLamps, codedModule } from '../codedModules.ts';
import { DRAWN_MATERIALS, STRIDE } from '../eventPropsPack.ts';
import { PROP_SURFACES } from '../eventPropsShader.ts';
import { cataloguePiece } from './catalogue.ts';
import { HOME } from './dwellings.ts';
import { codeDwellings, forgedName, pieceProp } from './dwellingLooks.ts';
import { UNIQUE_LAMPS, uniqueModel } from './uniqueLooks.ts';

// The page's window, which the placer listens on, is none under Node.
Object.assign(globalThis, { addEventListener: () => undefined, removeEventListener: () => undefined });
const { DwellingHere } = await import('./dwellingHere.ts');
const { wallsOf } = await import('./dwellingKeep.ts');

/** What is its own light and so wears no surface: the crystal, a flame, stained glass, the ghost-light. */
const OWN_LIGHT = new Set(['crystal', 'glow', 'glass', 'ghostlight']);

/** A module's corners read back: each its point and its material. */
function cornersOf(vertices: ArrayBuffer): { at: [number, number, number]; material: string }[] {
  const view = new DataView(vertices);
  return Array.from({ length: vertices.byteLength / STRIDE }, (_unused, corner) => ({
    at: [0, 1, 2].map((axis) => view.getFloat32(corner * STRIDE + axis * 4, true)) as [number, number, number],
    material: DRAWN_MATERIALS[view.getUint8(corner * STRIDE + 16)] ?? '',
  }));
}

test('every unique piece is a model of its own: within its size, filling it, standing on 0, in the props’ surfaces', () => {
  const seen = new Set<string>();
  for (const piece of unique.pieces) {
    const made = uniqueModel(piece.id);
    assert.ok(made, `${piece.id} has a model`);
    const corners = cornersOf(made.vertices);
    const [across, deep, high] = piece.size as [number, number, number];
    const reach = [0, 1, 2].map((axis) => corners.map((corner) => corner.at[axis] ?? 0));
    const [eastings = [], southings = [], heights = []] = reach;
    assert.ok(Math.max(...eastings.map(Math.abs)) <= across / 2 + 0.005, `${piece.id} within its width`);
    assert.ok(Math.max(...southings.map(Math.abs)) <= deep / 2 + 0.005, `${piece.id} within its depth`);
    assert.ok(Math.max(...heights) <= high + 0.005, `${piece.id} under its height`);
    assert.ok(Math.abs(Math.min(...heights)) < 0.001, `${piece.id} stands on 0`);
    // Reads at its size: as high as three quarters of its height, and as broad (a tripod is narrower one way).
    const shares = [
      Math.max(...eastings) - Math.min(...eastings),
      Math.max(...southings) - Math.min(...southings),
      Math.max(...heights),
    ].map((side, axis) => side / (piece.size[axis] ?? 1));
    const [wide = 0, along = 0, tall = 0] = shares;
    assert.ok(tall >= 0.75 && Math.max(wide, along) >= 0.75 && Math.min(wide, along) >= 0.6, `${piece.id} ${shares}`);
    for (const { material } of corners)
      assert.ok(PROP_SURFACES[material as never] || OWN_LIGHT.has(material), `${piece.id} wears ${material}`);
    // Every face wound out along its own normal, as the drawer culls.
    const view = new DataView(made.vertices);
    for (let k = 0; k < made.indices.length; k += 3) {
      const [one, two, three] = [0, 1, 2].map((nth) => corners[made.indices[k + nth] ?? 0]!.at);
      const [first, second] = [0, 1].map((side) => [0, 1, 2].map((axis) => [two, three][side]![axis]! - one![axis]!));
      const cross = [
        first![1]! * second![2]! - first![2]! * second![1]!,
        first![2]! * second![0]! - first![0]! * second![2]!,
        first![0]! * second![1]! - first![1]! * second![0]!,
      ];
      const stored = [0, 1, 2].map((axis) => view.getInt8((made.indices[k] ?? 0) * STRIDE + 12 + axis));
      const facing = cross.reduce((sum, part, axis) => sum + part * (stored[axis] ?? 0), 0);
      assert.ok(facing >= 0, `${piece.id} triangle ${k / 3} faces out`);
    }
    // The crystal's triangles last, so the light pass draws them alone.
    const triangles = Array.from(made.indices);
    triangles.forEach((corner, index) =>
      assert.equal(corners[corner]?.material === 'crystal', index >= made.crystalFrom, `${piece.id} crystal last`),
    );
    assert.ok(triangles.length / 3 < 1500, `${piece.id} is small: ${triangles.length / 3} triangles`);
    const shape = Array.from(new Uint8Array(made.vertices)).join();
    assert.ok(!seen.has(shape), `${piece.id} is a shape of its own`);
    seen.add(shape);
  }
});

/** A home of Ada's with `pieces` kept in it, as its host says: the room and every course its walk was given. */
function homeKeeping(pieces: readonly object[]) {
  const courses: { minX: number; maxX: number; top: number; bottom: number }[][] = [];
  const here = new DwellingHere(
    { kind: 'home', key: 'west-3', room: 'home-west-3', name: 'your home', back: { sea: true }, buy: false },
    {
      say: () => undefined,
      course: (blocks) => courses.push([...blocks]),
      tell: () => undefined,
      leave: () => undefined,
    },
  );
  const dwelling = { kind: 'home', key: 'west-3', owner: 'Ada', owned: true, mine: true, entry: 'private' };
  here.heard(JSON.stringify({ dwelling: { ...dwelling, price: 12_000, pieces, purse: { aurem: 0, furniture: {} } } }));
  return { here, courses };
}

const LANTERN = { id: 'keptlamp', piece: 'dawn-lantern', x: 3, y: 3, z: 0, turn: 90, size: 1.5, paid: 0 };

test('a unique piece kept in a home is drawn by its model, its ghost too, and its fire lit', () => {
  codeDwellings(props as unknown as PropTable);
  const drawn = homeKeeping([LANTERN])
    .here.props()
    .find((prop) => prop.module === forgedName('dawn-lantern'));
  assert.ok(drawn, 'drawn in the room');
  const made = codedModule(drawn.module)?.();
  assert.deepEqual(made && new Uint8Array(made.vertices), new Uint8Array(uniqueModel('dawn-lantern')!.vertices));
  assert.equal(codedLamps([drawn]).length, UNIQUE_LAMPS['dawn-lantern']?.length, 'its lamp lights the room');
  const ghost = pieceProp({ ...LANTERN, piece: 'seal-stone' }, [0, 1, 0]);
  assert.ok(ghost.tint && codedModule(ghost.module), 'the placer’s ghost is its model, washed in its tint');
});

// A piece stands in the walk by its catalogue entry; the unique pieces join the catalogue with what a character finds
// (the furniture economy), and this holds them to it from then.
test(
  'a unique piece kept in a home stands solid in the walk, its footprint sized, to its top',
  { skip: !cataloguePiece('dawn-lantern') && 'the unique pieces are not in the catalogue yet' },
  () => {
    const blocks = homeKeeping([LANTERN]).courses.at(-1) ?? [];
    assert.equal(blocks.length, wallsOf(HOME).length + 1, 'it stands as a block');
    const block = blocks.find((each) => each.top === 1.8 * 1.5);
    assert.ok(block && block.bottom === 0 && block.maxX - block.minX > 0.7, 'its footprint, sized, to its top');
  },
);
