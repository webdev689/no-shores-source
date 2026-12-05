import assert from 'node:assert/strict';
import { test } from 'node:test';
import manifest from '../../../../content/modules/modules.json' with { type: 'json' };
import props from '../../../../content/forged/props.json' with { type: 'json' };
import { CATALOGUE, cataloguePiece } from './catalogue.ts';
import {
  type Asked,
  BATCH_MOST,
  type Placed,
  type Space,
  capOf,
  decorPrice,
  footprintOf,
  placedRefusal,
  settleBatch,
} from './decorLaw.ts';
import { PROP_ROLES } from '../../models/propRoles.ts';

const room: Space = { floor: [0, 0, 8, 6], height: 5.2, cap: 3, clear: [[3.2, 0, 4.8, 1.2]] };
const asked = (id: string, piece = 'chair', more: Partial<Asked> = {}): Asked => ({
  id,
  piece,
  x: 2,
  y: 3,
  z: 0,
  turn: 0,
  size: 1,
  ...more,
});
const standing = (id: string, piece: string, more: Partial<Placed> = {}): Placed => ({ ...asked(id, piece), ...more });

test("every catalogue piece's size is its module's or its forged model's own, and a forged one is furniture", () => {
  const modules = new Map(manifest.modules.map((module) => [module.name, module]));
  const table = props as Record<string, { min: number[]; max: number[] }>;
  for (const piece of CATALOGUE) {
    if (piece.module) {
      const module = modules.get(piece.module);
      assert.ok(module, `${piece.id} draws a module the manifest holds`);
      module.size.forEach((side, axis) => assert.ok(Math.abs(side - (piece.size[axis] ?? 0)) < 0.001, piece.id));
      const hangs = module.sockets.some((socket) => socket.name === 'wall');
      assert.equal(piece.hangs === true, hangs, `${piece.id} hangs exactly when its module hangs from a wall`);
    } else {
      const measure = table[String(piece.forged)];
      assert.ok(measure && PROP_ROLES.has(piece.forged ?? 0), `${piece.id} is a forged piece a family builds`);
      const [low, high] = [measure.min, measure.max];
      const sides = [0, 2, 1].map((axis) => (high[axis] ?? 0) - (low[axis] ?? 0));
      sides.forEach((side, axis) => assert.ok(Math.abs(side - (piece.size[axis] ?? 0)) < 0.001, piece.id));
    }
    assert.ok([0, 1, 2].includes(piece.rank), `${piece.id} is plain, fine or grand`);
  }
  assert.equal(new Set(CATALOGUE.map((piece) => piece.id)).size, CATALOGUE.length, 'one id a piece');
});

test('a piece costs 50 Aurem a metre of its reach at its size, never under 25 nor over 500', () => {
  const chair = cataloguePiece('chair');
  assert.equal(decorPrice(chair), 28, 'a chair reaching 0.56 m');
  assert.equal(decorPrice(chair, 2), 56, 'twice the size, twice the price');
  assert.equal(decorPrice(cataloguePiece('crate'), 0.5), 25, 'never under the least');
  assert.equal(decorPrice(cataloguePiece('woodpile'), 2), 262);
  assert.equal(decorPrice(cataloguePiece('table-banquet'), 2), 212);
  assert.ok(
    CATALOGUE.every((piece) => decorPrice(piece, 2) <= 500),
    'never over the most',
  );
});

test('a piece stands on the floor to the centimetre, turned by the degree, sized half to twice, under the ceiling', () => {
  assert.equal(placedRefusal(room, asked('aaaaaaaa')), null);
  assert.equal(placedRefusal(room, asked('aaaaaaaa', 'no-such')), 'No such piece.');
  assert.equal(placedRefusal(room, asked('aaaaaaaa', 'chair', { turn: 7.5 })), 'Turn it by the degree.');
  assert.equal(placedRefusal(room, asked('aaaaaaaa', 'chair', { turn: 360 })), 'Turn it by the degree.');
  assert.equal(placedRefusal(room, asked('aaaaaaaa', 'chair', { size: 2.5 })), 'It may be half its size to twice it.');
  assert.equal(placedRefusal(room, asked('aaaaaaaa', 'chair', { x: 2.005 })), 'Place it to the centimetre.');
  assert.equal(placedRefusal(room, asked('aaaaaaaa', 'chair', { z: 3.01 })), 'That is too high or too low.');
  const statue = asked('aaaaaaaa', 'statue-keeper');
  assert.equal(placedRefusal(room, statue), 'It would go through the ceiling.', 'a 5.7 m statue under 5.2 m');
  assert.equal(placedRefusal(room, { ...statue, size: 0.9 }), null, 'made smaller, it stands');
});

test('a piece stands against a wall, a hair into it at most, never through, and never in the way kept clear', () => {
  const [, , east] = footprintOf(asked('aaaaaaaa', 'wardrobe', { x: 7, turn: 90 }));
  assert.ok(Math.abs(east - 7.475) < 1e-9, 'turned a quarter, a wardrobe is as deep across as it was deep');
  assert.equal(placedRefusal(room, asked('aaaaaaaa', 'wardrobe', { x: 7.52, turn: 90 })), null, 'its back flush');
  assert.equal(
    placedRefusal(room, asked('aaaaaaaa', 'wardrobe', { x: 7.6, turn: 90 })),
    'It would go through the wall.',
  );
  assert.equal(placedRefusal(room, asked('aaaaaaaa', 'chair', { x: 4, y: 0.8 })), 'Keep the way clear.');
});

test('a batch goes through whole: placed, moved, sized and taken down together, taking and giving back held pieces', () => {
  const before = [standing('keptkept', 'chair'), standing('goneaway', 'table')];
  const settled = settleBatch(room, before, [
    { put: asked('newpiece', 'crate', { x: 6 }) },
    { put: { ...asked('keptkept'), x: 1.5, size: 2 } },
    { drop: 'goneaway' },
  ]);
  assert.ok(!('refusal' in settled), 'it goes through');
  assert.deepEqual([settled.takes, settled.gives, settled.uses], [{ crate: 1 }, { table: 1 }, []], 'sizing moves none');
  assert.deepEqual(
    settled.after.map((placed) => [placed.id, placed.x, placed.size]),
    [
      ['keptkept', 1.5, 2],
      ['newpiece', 6, 1],
    ],
  );
});

test("one change refused refuses the batch and leaves what stands as it was, and a batch keeps to the space's cap", () => {
  const before = [standing('keptkept', 'chair')];
  const refused = settleBatch(room, before, [
    { put: asked('newpiece', 'crate') },
    { put: asked('blocking', 'chair', { x: 4, y: 0.6 }) },
  ]);
  assert.deepEqual(refused, { refusal: 'Keep the way clear.' });
  assert.equal(before.length, 1, 'nothing standing is changed');
  const many = ['aaaaaaa1', 'aaaaaaa2', 'aaaaaaa3'].map((id) => ({ put: asked(id, 'crate') }));
  assert.deepEqual(settleBatch(room, before, many), { refusal: 'This space holds 3 pieces.' });
  assert.ok(!('refusal' in settleBatch(room, before, [...many.slice(0, 2), { drop: 'keptkept' }])), 'the final count');
  assert.deepEqual(settleBatch(room, before, [{ drop: 'nosuchid' }]), { refusal: 'That piece is gone already.' });
  assert.deepEqual(settleBatch(room, before, [{ drop: 'keptkept' }, { drop: 'keptkept' }]), {
    refusal: 'Each piece changes once a batch.',
  });
  assert.deepEqual(settleBatch(room, before, [{ put: asked('keptkept', 'crate') }]), {
    refusal: 'A piece stays what it is.',
  });
  assert.deepEqual(settleBatch(room, before, [{ put: asked('BAD ID!!') }]), { refusal: 'That piece is not known.' });
  const flood = Array.from({ length: BATCH_MOST + 1 }, (_unused, index) => ({
    drop: `x${String(index).padStart(7, '0')}`,
  }));
  assert.deepEqual(settleBatch({ ...room, cap: 100 }, [], flood), { refusal: 'Confirm at most 64 changes at once.' });
  assert.deepEqual(settleBatch(room, before, []), { refusal: 'Nothing to confirm.' });
});

test('a held piece is taken from its owner when placed and goes back to them taken down', () => {
  const settled = settleBatch(
    room,
    [standing('ownedone', 'bed')],
    [
      { put: asked('ownedtwo', 'bed', { x: 5 }) },
      { drop: 'ownedone' },
      { put: { ...asked('ownedtwo', 'bed'), size: 1.5 } },
    ],
  );
  assert.deepEqual(settled, { refusal: 'Each piece changes once a batch.' });
  const placed = settleBatch(
    room,
    [standing('ownedone', 'bed')],
    [{ put: asked('ownedtwo', 'bed', { x: 5 }) }, { drop: 'ownedone' }],
  );
  assert.ok(!('refusal' in placed));
  assert.deepEqual([placed.takes, placed.gives], [{ bed: 1 }, { bed: 1 }]);
  const kept = { ...asked('withpaid', 'bed'), paid: 90, owned: false } as Placed;
  const stripped = settleBatch(room, [], [{ put: kept }]);
  assert.ok(!('refusal' in stripped));
  assert.deepEqual(Object.keys(stripped.after[0] ?? {}).sort(), ['id', 'piece', 'size', 'turn', 'x', 'y', 'z']);
});

test('a unique piece placed anew is asked of what its owner found, once, and costs and gives back nothing', () => {
  const lamp = 'lightning-rod-lamp';
  assert.ok(cataloguePiece(lamp), 'the unique pieces stand as the catalogue does');
  const placed = settleBatch(
    { ...room, height: 6 },
    [standing('lampkept', lamp, { x: 6 })],
    [{ put: asked('lampone1', lamp) }, { put: asked('lamptwo2', lamp, { x: 4, y: 4 }) }, { drop: 'lampkept' }],
  );
  assert.ok(!('refusal' in placed));
  assert.deepEqual([placed.takes, placed.gives, placed.uses], [{}, {}, [lamp]]);
  const moved = settleBatch(room, [standing('lampkept', lamp)], [{ put: asked('lampkept', lamp, { x: 3 }) }]);
  assert.ok(!('refusal' in moved));
  assert.deepEqual(moved.uses, [], 'one moved is asked of nothing');
});

test('a space holds one and a half pieces a square metre of its floor, never under 40', () => {
  assert.equal(capOf([0, 0, 8, 6]), 72, 'a home of 48 m²');
  assert.equal(capOf([-5, -3.2, 5, 3.2]), 96, "the cabin's 64 m²");
  assert.equal(capOf([0, 0, 4, 4]), 40);
});

test("a piece upstairs stands on the upper storey's floor, under its ceiling, never over its stairwell", () => {
  const upper = { level: 2.95, floor: [0, -0.5, 8, 6] as const, height: 2.5, clear: [[1, 5, 5, 6]] as const };
  const house: Space = { floor: [0, 0, 8, 6], height: 2.7, cap: 40, clear: [], upper };
  assert.equal(placedRefusal(house, asked('aaaaaaaa', 'chair', { z: 2.95 })), null, 'a chair on the upper floor');
  assert.equal(placedRefusal(house, asked('aaaaaaaa', 'chair', { z: 2.95, y: 0 })), null, 'out over the jetty');
  assert.equal(placedRefusal(house, asked('aaaaaaaa', 'chair', { y: 0 })), 'It would go through the wall.');
  assert.equal(placedRefusal(house, asked('aaaaaaaa', 'chair', { z: 2.95, x: 3, y: 5.5 })), 'Keep the way clear.');
  assert.equal(placedRefusal(house, asked('aaaaaaaa', 'chair', { z: 5.96 })), 'That is too high or too low.');
  assert.equal(placedRefusal(house, asked('aaaaaaaa', 'wardrobe', { z: 1.5 })), 'It would go through the ceiling.');
  // Under the ground's ceiling a piece is the ground storey's, lifted, never the upper's sunk through its floor.
  assert.equal(placedRefusal(house, asked('aaaaaaaa', 'chair', { z: 2 })), 'It would go through the ceiling.');
  assert.equal(placedRefusal(house, asked('aaaaaaaa', 'crate', { z: 2, y: 0 })), 'It would go through the wall.');
  assert.equal(placedRefusal(house, asked('aaaaaaaa', 'chair', { z: 2.65 })), 'It would go through the ceiling.');
  const statue = asked('aaaaaaaa', 'statue-keeper', { z: 2.95, size: 0.5 });
  assert.equal(placedRefusal(house, statue), 'It would go through the ceiling.', 'a 2.85 m statue under 2.5 m');
  assert.equal(capOf([0, 0, 8, 6], upper.floor), 150, 'both storeys, 48 m² and 52 m²');
});
